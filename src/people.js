/* Realistic people: Microsoft Rocketbox bodies (MIT), re-dressed for the Jashore road. Everyone faces -z and stands on y = 0. */
import * as THREE from 'three';
const DIR = 'assets/people/', V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), X = V(1), Z = V(0, 0, 1), Y = V(0, 1), Q = () => new THREE.Quaternion(), qa = Q(), qb = Q(), sm = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
const plaid = (a, b, c) => ['plaid', a, b, c], sari = (a, b, c) => ['sari', a, b, c];
/* body, colours and extra cloth for each character */
const LOOK = {
  panjabi: { m: 'Male_Adult_15' }, orange: { m: 'Male_Adult_15' }, jacket: { m: 'Male_Adult_17' }, red: { m: 'Male_Adult_20', band: 1 }, curly: { m: 'Male_Adult_04', gamcha: plaid('#b3202a', '#f0e4cc', '#7c1018') },
  shirt: { m: 'Male_Adult_08' }, puller: { m: 'Male_Adult_08', lungi: plaid('#25406f', '#c9d4e4', '#111d38'), gamcha: plaid('#c22c22', '#f3e6cf', '#e0a020') }, green: { m: 'Male_Adult_20', lungi: plaid('#6d2433', '#d9b98a', '#2c0e18'), band: 1 }, worker: { m: 'Wood_Male_01', lungi: plaid('#2f5a4a', '#d8d2b0', '#12302a'), gamcha: plaid('#c24a1c', '#f6e7c8', '#8a1f14') },
  saree: { m: 'Female_Adult_03', saree: sari('#a01238', '#d9a733', '#f0d9b0') }, saree2: { m: 'Female_Adult_03', saree: sari('#cf6f1c', '#7a1230', '#ffe2a6') }, salwar: { m: 'Female_Adult_06' }, hijab: { m: 'Female_Adult_06' }, bsf: { m: 'Police_Male_01' }, bgb: { m: 'Police_Male_01' },
};
const MOB = ['red', 'panjabi', 'saree', 'puller', 'jacket', 'salwar', 'green', 'shirt', 'orange', 'saree2', 'worker', 'curly', 'hijab'];
let J, B; const model = {}, mats = {}, live = [];
export async function loadPeople(done = () => {}) {
  J = await (await fetch(DIR + 'people.json')).json(); B = Object.fromEntries(J.bones.map((b, i) => [b, i])); const tl = new THREE.TextureLoader(), names = Object.keys(J.people), looks = Object.keys(LOOK), total = names.length * 2 + looks.length; let n = 0; const tick = () => done(++n / total);
  const pic = async (f, srgb) => { const t = await tl.loadAsync(DIR + f + '.webp'); t.flipY = false; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; tick(); return t; }, nor = {};
  await Promise.all([...names.map(async k => { model[k] = unpack(J.people[k], await (await fetch(DIR + k + '.bin')).arrayBuffer()); tick(); }), ...names.map(async k => { nor[k] = await pic(k + '_n'); })]);
  await Promise.all(looks.map(async k => { const m = LOOK[k].m, hair = J.people[m].hair; mats[k] = new THREE.MeshStandardMaterial({ map: await pic(k, true), normalMap: nor[m], roughness: 0.76, ...(hair ? { alphaTest: 0.42, side: THREE.DoubleSide } : {}) }); }));
}
function unpack(p, buf) {
  const d = new DataView(buf), out = { p, geo: {} };
  for (const q of p.parts) {
    const n = q.vn, P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), I = new Uint16Array(n * 4), W = new Float32Array(n * 4), ix = new Uint16Array(q.in);
    for (let i = 0; i < n; i++) { const b = (q.v0 + i) * 24; for (let k = 0; k < 3; k++) { P[i * 3 + k] = d.getInt16(b + k * 2, true) / 12000; N[i * 3 + k] = d.getInt8(b + 8 + k) / 127; } for (let k = 0; k < 2; k++) U[i * 2 + k] = d.getUint16(b + 12 + k * 2, true) / 65535; for (let k = 0; k < 4; k++) { I[i * 4 + k] = d.getUint8(b + 16 + k); W[i * 4 + k] = d.getUint8(b + 20 + k) / 255; } }
    for (let i = 0; i < q.in; i++) ix[i] = d.getUint16(p.nv * 24 + (q.i0 + i) * 2, true);
    const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['skinWeight', W, 4]]) g.setAttribute(k, new THREE.BufferAttribute(a, s)); g.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.boundingSphere = new THREE.Sphere(V(0, 0.95, 0), 1.7); out.geo[q.name] = g;
  }
  /* legs hidden by a lungi or saree are left out so they never poke through */
  const w = out.geo.lungi || out.geo.saree; if (w) { const g = out.geo.body, y = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, top = p.joints[0][1] + (out.geo.lungi ? -0.05 : 0.04), bot = out.geo.lungi ? 0.2 : 0.12, hid = i => { let a = 0; for (let k = 0; k < 4; k++) if (si.getComponent(i, k) >= 7 && si.getComponent(i, k) <= 14) a += sw.getComponent(i, k); return a < 0.3 && y.getY(i) < top && y.getY(i) > bot; }, I = []; for (let i = 0; i < g.index.count; i += 3) { const [a, b, c] = [0, 1, 2].map(k => g.index.getX(i + k)); if (!(hid(a) && hid(b) && hid(c))) I.push(a, b, c); } const c = g.clone(); c.setIndex(I); c.boundingSphere = g.boundingSphere; out.geo.cut = c; }
  out.geo.band = band(out); return out;
}
/* a cloth band tied round the forehead */
function band(m) {
  const y = m.p.joints[B.Head][1] + 0.135, a = m.geo.body.attributes.position, n = 36, R = []; let cz = 0, c = 0; for (let i = 0; i < a.count; i++) if (Math.abs(a.getY(i) - y) < 0.02) { cz += a.getZ(i); c++; } cz /= c || 1;
  for (let s = 0; s < n; s++) { const t = s / n * 6.28318, dx = Math.sin(t), dz = -Math.cos(t); let h = 0.07; for (let i = 0; i < a.count; i++) if (Math.abs(a.getY(i) - y) < 0.022) h = Math.max(h, a.getX(i) * dx + (a.getZ(i) - cz) * dz); R.push(Math.min(h, 0.125)); }
  const P = [], U = [], I = []; for (let r = 0; r < 4; r++) for (let s = 0; s <= n; s++) { const t = s / n * 6.28318, q = R[s % n] + (r === 0 || r === 3 ? 0.001 : 0.008); P.push(Math.sin(t) * q, y + (r / 3 - 0.5) * 0.042 + Math.cos(t) * 0.006, cz - Math.cos(t) * q); U.push(s / n, r / 3); } for (let r = 0; r < 3; r++) for (let s = 0; s < n; s++) { const p = r * (n + 1) + s, q = p + n + 1; I.push(p, q, p + 1, p + 1, q, q + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); const h = B.Head, k = P.length / 3, si = new Uint16Array(k * 4).fill(h), sw = new Float32Array(k * 4); for (let i = 0; i < k; i++) sw[i * 4] = 1; g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.boundingSphere = new THREE.Sphere(V(0, 0.95, 0), 1.7); return g;
}
/* woven cloth, drawn once per colour set */
const cloths = {}; function cloth(def, part) {
  const id = def.join() + part; if (cloths[id]) return cloths[id]; const [kind, a, b, c] = def, w = 512, h = 512, cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'); g.fillStyle = a; g.fillRect(0, 0, w, h);
  if (kind === 'plaid') { const n = part === 'gamcha' ? 5 : 16, rows = part === 'gamcha' ? 26 : 9; for (let i = 0; i < n; i++) { const x = i * w / n; g.globalAlpha = 0.55; g.fillStyle = c; g.fillRect(x, 0, w / n * 0.42, h); g.globalAlpha = 0.8; g.fillStyle = b; g.fillRect(x + w / n * 0.6, 0, Math.max(2, w / n * 0.07), h); g.fillRect(x + w / n * 0.8, 0, 2, h); } for (let i = 0; i < rows; i++) { const y = i * h / rows; g.globalAlpha = 0.45; g.fillStyle = c; g.fillRect(0, y, w, h / rows * 0.42); g.globalAlpha = 0.7; g.fillStyle = b; g.fillRect(0, y + h / rows * 0.6, w, Math.max(2, h / rows * 0.07)); g.fillRect(0, y + h / rows * 0.8, w, 1.5); } }
  else { const skirt = part === 'saree'; g.fillStyle = c; for (let y = 0; y < 22; y++) for (let x = 0; x < (skirt ? 26 : 8); x++) { const px = (x + (y % 2) / 2 + 0.25) * w / (skirt ? 26 : 8), py = (y + 0.5) * h / 22; g.globalAlpha = 0.75; g.beginPath(); g.ellipse(px, py, skirt ? 3 : 8, skirt ? 4.5 : 3.5, 0, 0, 7); g.fill(); } g.globalAlpha = 1; const edge = (x, y, W, H) => { g.fillStyle = b; g.fillRect(x, y, W, H); g.fillStyle = c; for (let i = 0; i < 40; i++) W > H ? g.fillRect(i * W / 40, y + H * 0.3, W / 80, H * 0.4) : g.fillRect(x + W * 0.3, i * H / 40, W * 0.4, H / 80); }; if (skirt) edge(0, h * 0.925, w, h * 0.075); else { edge(0, 0, w * 0.11, h); edge(w * 0.89, 0, w * 0.11, h); edge(0, h * 0.95, w, h * 0.05); } }
  g.globalAlpha = 0.09; for (let i = 0; i < w; i += 2) { g.fillStyle = i % 4 ? '#000' : '#fff'; g.fillRect(i, 0, 1, h); g.fillRect(0, i, w, 1); } g.globalAlpha = 1; const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 4; t.wrapS = t.wrapT = THREE.RepeatWrapping; return cloths[id] = new THREE.MeshStandardMaterial({ map: t, roughness: 0.88, side: THREE.DoubleSide });
}
const bandM = () => cloths.band ||= (() => { const cv = document.createElement('canvas'); cv.width = 512; cv.height = 32; const g = cv.getContext('2d'); g.fillStyle = '#0a5a40'; g.fillRect(0, 0, 512, 32); for (const x of [0, 512]) { g.fillStyle = '#d5203a'; g.beginPath(); g.ellipse(x, 16, 13, 11, 0, 0, 7); g.fill(); } const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshStandardMaterial({ map: t, roughness: 0.85, side: THREE.DoubleSide }); })();

/* ---------- a moving person ---------- */
export function human(look, o = {}) {
  const L = LOOK[look], m = model[L.m], g = new THREE.Group(), bones = m.p.joints.map(() => new THREE.Bone()); m.p.joints.forEach((j, i) => { const p = J.parent[i], q = p < 0 ? [0, 0, 0] : m.p.joints[p]; bones[i].position.set(j[0] - q[0], j[1] - q[1], j[2] - q[2]); if (p >= 0) bones[p].add(bones[i]); });
  const sk = new THREE.Skeleton(bones, m.p.joints.map(j => new THREE.Matrix4().makeTranslation(-j[0], -j[1], -j[2]))); g.add(bones[0]); const put = (k, mat) => { const s = new THREE.SkinnedMesh(m.geo[k], mat); s.bind(sk, new THREE.Matrix4()); s.boundingSphere = m.geo[k].boundingSphere; s.castShadow = s.receiveShadow = true; g.add(s); };
  put(L.lungi || L.saree ? 'cut' : 'body', mats[look]); if (L.lungi) put('lungi', cloth(L.lungi, 'lungi')); if (L.saree) { put('saree', cloth(L.saree, 'saree')); put('pallu', cloth(L.saree, 'pallu')); } if (L.gamcha) put('gamcha', cloth(L.gamcha, 'gamcha')); if (L.band || o.band) put('band', bandM());
  g.bones = bones; g.look = look; g.hip = m.p.joints[0][1]; g.arm = new THREE.Object3D(); g.arm.rotation.set(0.1, 0, 0); g.arm2 = new THREE.Object3D(); g.arm2.rotation.set(0.1, 0, 0); g.hand = new THREE.Group(); g.hand.position.set(0.05, -0.08, -0.04); bones[B.RHand].add(g.hand); g.walk = 0; g.pace = 7; g.shout = o.shout ? 1 : 0; g.elbow = 0.25; g.ph = Math.random() * 6.28; g.kind = 'human'; return g;
}
const hinge = [V(0.69, 0.72, 0).normalize(), V(0.69, -0.72, 0).normalize()], E = new THREE.Euler();
function pose(g, t, sit = 0) {
  const b = g.bones, p = g.ph, w = g.walk, c = t * g.pace + p, br = Math.sin(t * 1.7 + p), up = Math.max(0, Math.cos(g.arm.rotation.x - Math.PI));
  const arm = (a, side, n) => { E.set(a.rotation.x + (w && a.rotation.x < 1 ? Math.sin(c + (side > 0 ? Math.PI : 0)) * 0.55 * w : 0), 0, a.rotation.z * side); qa.setFromEuler(E); b[B[n + 'Arm']].quaternion.copy(qa).multiply(qb.setFromAxisAngle(Z, -0.66 * side)); b[B[n + 'Fore']].quaternion.setFromAxisAngle(hinge[side > 0 ? 0 : 1], a.elbow ?? (a.rotation.x > 1 ? 0.35 + 0.3 * Math.sin(t * 8 + p) : g.elbow + 0.25 * w)); };
  arm(g.arm, 1, 'R'); arm(g.arm2, -1, 'L'); const lift = sm(1.2, 2.7, g.arm.rotation.x); b[B.RArm0].quaternion.setFromAxisAngle(Z, lift * 0.32); b[B.LArm0].quaternion.setFromAxisAngle(Z, -sm(1.2, 2.7, g.arm2.rotation.x) * 0.32);
  const lean = 0.03 * br * 0.4 - 0.07 * w; b[B.Spine].quaternion.setFromEuler(E.set(lean, Math.sin(c) * 0.1 * w, Math.sin(c) * 0.03 * w)); b[B.Spine1].quaternion.setFromEuler(E.set(0.012 * br, 0, Math.sin(t * 0.7 + p) * 0.018)); b[B.Spine2].quaternion.setFromEuler(E.set(0, -Math.sin(c) * 0.13 * w - lift * 0.1, 0)); b[B.Neck].quaternion.setFromEuler(E.set(0.04, 0.12 * Math.sin(t * 0.43 + p), 0)); b[B.Head].quaternion.setFromEuler(E.set(0.03 * br + g.shout * 0.1, (g.turn || 0) * 0.6 + 0.16 * Math.sin(t * 0.43 + p), 0.04 * Math.sin(t * 0.9 + p)));
  b[B.Jaw].quaternion.setFromAxisAngle(X, -g.shout * (0.1 + 0.16 * Math.max(0, Math.sin(t * 9 + p)))); const y0 = g.hip;
  for (const [n, s] of [['R', 0], ['L', Math.PI]]) { const k = c + s, th = sit || Math.sin(k) * 0.5 * w, kn = sit ? -(g.kneeA ?? sit) : -(0.08 * w + Math.max(0, Math.sin(k + 1.35)) * 0.95 * w); b[B[n + 'Thigh']].quaternion.setFromEuler(E.set(th, 0, (n === 'R' ? 1 : -1) * (sit ? 0.1 : 0.02))); b[B[n + 'Calf']].quaternion.setFromAxisAngle(X, kn); b[B[n + 'Foot']].quaternion.setFromAxisAngle(X, sit ? sit - (g.kneeA ?? sit) : -(th + kn) * 0.55); }
  b[0].position.y = y0 - 0.035 * w * Math.abs(Math.sin(c)) - (sit ? y0 - 0.78 : 0);
}
/* called once a frame: only people who can be seen move */
export function animate(t, cam) { const v = V(); for (let i = 0; i < live.length; i++) { const g = live[i]; let o = g, on = true; while (o.parent) { if (!o.visible) { on = false; break; } o = o.parent; } if (!on || !o.isScene) continue; v.setFromMatrixPosition(g.matrixWorld); if (v.distanceToSquared(cam.position) < 14000) pose(g, t, g.sit); } }
export function add(look, o) { const g = human(look, o); live.push(g); pose(g, 0); return g; }
/* march and party members are reused instead of rebuilt */
const spare = []; export const free = g => { g.removeFromParent(); (g.extra || []).forEach(e => e.removeFromParent()); g.extra = []; spare.push(g); };
export const crowdMan = i => { const k = MOB[((i % MOB.length) + MOB.length) % MOB.length], j = spare.findIndex(g => g.look === k); return j >= 0 ? spare.splice(j, 1)[0] : add(k, { shout: 1, band: i % 5 === 2 }); };
export const guard = bd => add(bd ? 'bgb' : 'bsf');
/* ---------- a person frozen in a pose: one plain mesh per cloth, cheap to copy ---------- */
const still = {}; export function statue(look, how = 'stand') {
  const id = look + how; if (!still[id]) {
    const g = human(look); g.ph = 1; const P = { stand: () => {}, talk: () => { g.arm.rotation.x = 1.0; g.arm.elbow = 1.1; g.shout = 0.6; }, bag: () => { g.arm.rotation.x = 0.05; g.elbow = 0.08; }, akimbo: () => { g.arm.rotation.set(-0.35, 0, 0.55); g.arm.elbow = 1.35; g.arm2.rotation.set(-0.35, 0, 0.55); g.arm2.elbow = 1.35; }, step: () => { g.walk = 0.85; }, step2: () => { g.walk = 0.85; g.ph = 4.2; }, sit: () => { g.sit = 1.45; g.arm.rotation.x = g.arm2.rotation.x = 0.45; g.elbow = 0.75; }, drive: () => { g.sit = 1.4; g.arm.rotation.x = g.arm2.rotation.x = 0.95; g.elbow = 0.6; }, ride: () => { g.sit = 1.05; g.kneeA = 1.2; g.arm.rotation.x = g.arm2.rotation.x = 1.0; g.elbow = 0.3; } }; P[how](); pose(g, how === 'talk' ? 0.2 : 0, g.sit); g.updateMatrixWorld(true); g.children.forEach(s => s.skeleton?.update());
    const out = new THREE.Group(), v = V(), w = V(); for (const s of g.children) if (s.isSkinnedMesh) { const q = s.geometry, n = q.attributes.position.count, A = new Float32Array(n * 3), N = new Float32Array(n * 3); for (let i = 0; i < n; i++) { v.fromBufferAttribute(q.attributes.position, i); s.applyBoneTransform(i, v); w.fromBufferAttribute(q.attributes.position, i).addScaledVector(V().fromBufferAttribute(q.attributes.normal, i), 0.01); s.applyBoneTransform(i, w); w.sub(v).normalize(); v.toArray(A, i * 3); w.toArray(N, i * 3); } const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.BufferAttribute(A, 3)); e.setAttribute('normal', new THREE.BufferAttribute(N, 3)); e.setAttribute('uv', q.attributes.uv); e.setIndex(q.index); const m = new THREE.Mesh(e, s.material); m.castShadow = m.receiveShadow = true; out.add(m); } still[id] = out;
  } return still[id].clone();
}
export const looks = () => Object.keys(LOOK);
