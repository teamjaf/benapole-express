/* Ties rules, world, camera, sound and screens together. */
import * as THREE from 'three';
import * as Road from './road.js';
import * as W from './world.js';
import * as K from './models.js';
import { detail } from './sculpt.js';
import { makeTown } from './town.js';
import { makeFx } from './fx.js';
import { Sim, C } from './sim.js';
import * as People from './people.js';
import { loadVehicles } from './vehicles.js';
const $ = id => document.getElementById(id), S = window.Sound, touch = matchMedia('(pointer: coarse)').matches, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const Q = touch ? { msaa: 2, bloomPass: false, taps: 5, rays: 10, leaf: 0.5, grass: 6500, grassFar: 75, bloom: 5000, far: 200, shadow: 2048, pr: 1.25 } : { msaa: 4, bloomPass: true, taps: 10, rays: 24, leaf: 1, grass: 26000, grassFar: 150, bloom: 14000, far: 620, shadow: 4096, pr: 1.5 };
if (touch) { document.body.classList.add('touch'); detail.k = 1.35; }
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, k) => a + (b - a) * k, pick = a => a[Math.random() * a.length | 0], V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
let renderer, scene, cam, fx, sky, sunTo, culls, gate, arch, boat, van, court, party = [], sim, role = 'h', level = clamp(+(localStorage.getItem('bnp-level') ?? 1) || 0, 0, 2), mode = 'load', t = 0, last = 0, count = 0, endT = 0, shake = 0, hurtT = 0, mood = 'happy', moodT = 0, throwH = 0, throwJ = 0, blur = 0, orbit = 0, ready = {};
const ents = new Map(), pops = [], says = {}, tap = { h: {}, j: {} }, held = {}, camP = V(), camL = V(), tmp = V(), tmp2 = V();
const setMode = m => { mode = m; document.body.dataset.mode = m === 'ending' ? 'none' : m; };

/* ---------- build ---------- */
async function build() {
  const cv = $('view'); try { renderer = new THREE.WebGLRenderer({ canvas: cv, powerPreference: 'high-performance' }); } catch { $('lt').innerHTML = 'This browser cannot show 3D. <a href="classic/" style="color:inherit">Play the 2D version</a>'; return; }
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(60, 1, 0.2, 5000);
  const bar = v => { $('lb').style.transform = `scaleX(${v})`; }, step = async (s, v) => { $('lt').textContent = s; bar(v); await new Promise(r => setTimeout(r, 30)); };
  await Promise.all([W.loadAll(v => bar(v * 0.35)), People.loadPeople(v => bar(0.35 + v * 0.15)), loadVehicles()]); await step('Planting rain trees', 0.55); sky = W.makeSky(renderer, scene); sunTo = W.makeSun(scene, Q.shadow); W.makeGround(scene); W.makeRoad(scene); K.initMats(); culls = W.makePlants(scene, Q);
  await step('Boiling eggs', 0.7); boat = K.boat(); van = K.van(); scene.add(boat, van); await step('Opening the border', 0.82); const town = makeTown(scene, Q); culls.push(...town.culls); gate = town.gate; arch = town.finish;
  court = K.traffic('rickshaw', 0.9); const sg = K.canvasTex(512, 150, (g, w, h) => { g.fillStyle = '#fff4dc'; g.fillRect(0, 0, w, h); K.text(g, 'আদালত এক্সপ্রেস', w / 2, h / 2, 68, '#a01030', w * 0.94); }), sm = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.55), new THREE.MeshStandardMaterial({ map: sg })); sm.position.set(0, 2.35, 0.55); court.add(sm); const sb = sm.clone(); sb.rotation.y = Math.PI; sb.position.z = 0.53; court.add(sb); court.visible = false; scene.add(court);
  for (let i = 0; i < 16; i++) { const c = K.crowdMan(i); c.visible = false; scene.add(c); party.push(c); }
  for (const o of [boat, van, court]) blob(o, o === court ? 1.3 : 2.1, o === court ? 2.2 : 5); makeParticles(); await step('Warming up', 0.93);
  for (const k of ['cow', 'goat', 'cng', 'rickshaw', 'truck', 'bus', 'pothole', 'tea', 'flower']) K.traffic(k, 0), K.traffic(k, 0.9);
  fx = makeFx(renderer, scene, cam, Q); fit(); addEventListener('resize', fit); menu(); warm(); await step('Ready', 1); requestAnimationFrame(frame);
}
/* Draw everything once behind the loading screen so nothing stutters on first sight. */
function warm() { const g = new THREE.Group(); ['cow', 'goat', 'cng', 'rickshaw', 'truck', 'bus', 'pothole', 'tea', 'flower'].forEach((k, i) => { for (const s of [0, 0.9]) { const m = K.traffic(k, s); m.position.set(i * 3 - 12, 0, s * 12); g.add(m); } }); g.add(K.eggM(), K.sweet(), K.chappalM()); const f = K.flag(1, 'in'); g.add(f); Road.put(g, sim.h.s + 30, 0); scene.add(g); g.traverse(o => { o.frustumCulled = false; }); boat.heli.visible = boat.umb.visible = court.visible = true; camera(0.016); fx.render(0.016); scene.remove(g); boat.heli.visible = boat.umb.visible = court.visible = false; }
let res = 1; function fit() { const w = innerWidth, h = innerHeight, p = Math.min(devicePixelRatio || 1, Q.pr) * res; renderer.setPixelRatio(p); renderer.setSize(w, h, false); fx.size(w, h, p); cam.aspect = w / h; cam.updateProjectionMatrix(); }
let blobM; function blob(o, w, l) { if (!blobM) { const t = K.canvasTex(128, 128, g => { const q = g.createRadialGradient(64, 64, 8, 64, 64, 64); q.addColorStop(0, 'rgba(0,0,0,.72)'); q.addColorStop(0.55, 'rgba(0,0,0,.45)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }); blobM = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }); } const m = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.5, l * 1.45).rotateX(-Math.PI / 2), blobM); m.position.y = 0.05; o.add(m); o.blob = m; return o; }

/* ---------- particles ---------- */
let bits, puffs, puffMat; const BN = 260, bitL = [], puffL = []; let bi = 0, pi = 0;
function makeParticles() {
  bits = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.075, 1), new THREE.MeshStandardMaterial({ roughness: 0.35 }), BN); bits.frustumCulled = false; bits.castShadow = true; const c = new THREE.Color(1, 1, 1); for (let i = 0; i < BN; i++) { bitL.push({ p: V(), v: V(), t: 1, life: 0, k: 1 }); bits.setColorAt(i, c); } scene.add(bits);
  const tx = K.canvasTex(128, 128, g => { for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 20 * Math.sqrt(i / 16), q = g.createRadialGradient(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 0, 64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 34); q.addColorStop(0, 'rgba(255,255,255,.18)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); } });
  puffs = new THREE.Group(); for (let i = 0; i < 46; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, depthWrite: false })); s.visible = false; puffs.add(s); puffL.push({ s, v: V(), t: 1, life: 0, k: 1 }); } scene.add(puffs);
}
const YOLK = [[1, 0.95, 0.8], [1, 0.95, 0.8], [1, 0.55, 0.03]], SWEET = [[0.35, 0.12, 0.03], [0.75, 0.4, 0.12]], PETAL = [[0.8, 0.03, 0.18], [1, 0.45, 0.02], [1, 0.75, 0.05], [0.05, 0.5, 0.4], [1, 1, 1]], col = new THREE.Color();
function burst(p, n, cols, sp = 4, up = 2.5, base = null, k = 1) { for (let i = 0; i < n; i++) { const b = bitL[bi], a = Math.random() * 6.3, q = sp * (0.3 + Math.random() * 0.7); b.p.copy(p); b.v.set(Math.cos(a) * q, up * (0.4 + Math.random()), Math.sin(a) * q); if (base) b.v.add(base); b.t = 0; b.life = 0.7 + Math.random() * 0.8; b.k = k * (0.5 + Math.random()); bits.setColorAt(bi, col.setRGB(...pick(cols))); bi = (bi + 1) % BN; } bits.instanceColor.needsUpdate = true; }
function puff(p, c, size, life, v) { const q = puffL[pi]; pi = (pi + 1) % puffL.length; q.s.position.copy(p); q.v.copy(v || V(0, 0.8, 0)); q.t = 0; q.life = life; q.k = size; q.s.material.color.setRGB(c[0] * 0.55, c[1] * 0.5, c[2] * 0.48); q.s.visible = true; }
const M4 = new THREE.Object3D(); function particles(dt) {
  for (let i = 0; i < BN; i++) { const b = bitL[i]; b.t += dt; if (b.t < b.life) { b.v.y -= 11 * dt; b.p.addScaledVector(b.v, dt); M4.position.copy(b.p); M4.scale.setScalar(b.k * Math.min(1, (b.life - b.t) * 4)); } else M4.scale.setScalar(0); M4.updateMatrix(); bits.setMatrixAt(i, M4.matrix); } bits.instanceMatrix.needsUpdate = true;
  for (const q of puffL) if (q.s.visible) { q.t += dt; const u = q.t / q.life; if (u >= 1) { q.s.visible = false; continue; } q.s.position.addScaledVector(q.v, dt); q.s.scale.setScalar(q.k * (0.5 + u * 1.8)); q.s.material.opacity = (1 - u) * 0.55 * Math.min(1, u * 5); }
}
const wpos = (s, x, y, o = V()) => Road.pos(s, x, Road.roadY(s) + y, o), fwd = s => { const h = Road.heading(s); return V(Math.sin(h), 0, -Math.cos(h)); };

/* ---------- words ---------- */
const LINES = {
  hurt: ['এই! কে মারলো ডিম?!', 'আমার শাড়ি!!', 'ডানে! না, বামে!', 'আমার চশমা কই?', 'এটা জামদানি ছিল!', 'রাস্তা এত লম্বা কেন?'], bump: ['ব্রেক! ব্রেক!', 'আস্তে চালাও ভাই!', 'এটা নৌকা না গাড়ি?!'], near: ['একটুর জন্য!', 'বাপরে!', 'চোখ বন্ধ করছিলাম!'], border: ['আমি আসতেছিইই!'], chopper: ['আবার হেলিকপ্টার?!', 'উপর দিয়া যাই!'], shield: ['ছাতা খোলো!'], mishti: ['মিষ্টি খাও, শান্ত হও!'],
  jhit: ['একদম মাঝখানে!', 'আরেক ডজন দে!', 'ডিমের দাম উসুল!', 'আপা, ভিসা দেখান!'], jstun: ['আরে... মিষ্টি তো ভালো!', 'দাঁড়ান, খেয়ে নিই'], jbump: ['গরু সামনে, মামা!', 'আরে ব্রেক!'], michil: ['রাস্তা বন্ধ! মিছিল আসতেছে!'], idle: ['রিটার্ন টিকেট আছে তো?', 'আদালত ওইদিকে, আপা!', 'ডিম রেডি!'], hwin: ['পৌঁছে গেছি! চা দাও!'], jwin: ['চলেন আপা, কোর্টে!'], hlose: ['উকিল ডাকো...'],
};
function el(c, s) { const e = document.createElement('div'); e.className = c; e.textContent = s; $('world').append(e); return e; }
function say(w, list, force) { const o = says[w]; if (o && o.t > 0.8 && !force) return; if (o) o.e.remove(); says[w] = { e: el('say', pick(list)), t: 2 }; S.play(w === 'h' ? 'apa' : 'janata'); }
function pop(s, at, c = '#ffc233', k = 1) { if (pops.length > 6) pops.shift().e.remove(); const e = el('pop', s); e.style.color = c; pops.push({ e, at, lift: at ? pops.filter(p => p.at === at && p.t < 0.7).length * 44 : 0, t: 0, k, r: (Math.random() - 0.5) * 14 }); }
function screen(p) { tmp2.copy(p).project(cam); return tmp2.z > 1 ? null : [(tmp2.x * 0.5 + 0.5) * innerWidth, (-tmp2.y * 0.5 + 0.5) * innerHeight]; }
function words(dt) {
  for (const w of ['h', 'j']) { const o = says[w]; if (w === 'h') words.h = null; if (!o) continue; o.t -= dt; if (o.t <= 0) { o.e.remove(); delete says[w]; continue; } const p = w === 'h' ? boat.localToWorld(tmp.set(0, 4.9, -0.3)) : van.localToWorld(tmp.set(0, 3.7, 1)), q = screen(p); if (!q) { o.e.style.opacity = 0; continue; } const b = o.e.offsetWidth / 2; o.e.style.opacity = 1; if (w === 'h') words.h = [q[0], q[1], b]; else if (words.h && Math.abs(q[0] - words.h[0]) < b + words.h[2] && Math.abs(q[1] - words.h[1]) < 48) q[1] = words.h[1] - 52; o.e.style.transform = `translate(${clamp(q[0], b + 8, innerWidth - b - 8)}px,${clamp(q[1], 70, innerHeight - 40)}px) translate(-50%,-120%) scale(${Math.min(1, (2 - o.t) * 8, o.t * 8)})`; }
  for (let i = pops.length; i--;) { const p = pops[i]; p.t += dt; if (p.t > 1.1) { p.e.remove(); pops.splice(i, 1); continue; } const q = typeof p.at === 'function' ? screen(p.at()) : [innerWidth / 2, innerHeight * 0.3]; if (!q) { p.e.style.opacity = 0; continue; } p.e.style.opacity = Math.min(1, (1.1 - p.t) * 4); p.e.style.transform = `translate(${q[0]}px,${q[1] + 30 + p.lift - p.t * 46}px) translate(-50%,-50%) rotate(${p.r}deg) scale(${p.k * Math.min(1, p.t * 9) * (1 + Math.max(0, 0.2 - p.t) * 1.6)})`; }
}
const atBoat = () => boat.localToWorld(V(0, 2.6, 0)), atVan = () => van.localToWorld(V(0, 2.6, 1));

/* ---------- events ---------- */
function eggOnBoat() {
  if (boat.splats.length > 16) boat.splats.shift().removeFromParent(); const on = Math.random() < 0.3, g = new THREE.Group(), sh = new THREE.Shape(), n = 14, R = on ? 0.09 + Math.random() * 0.05 : 0.18 + Math.random() * 0.14; for (let i = 0; i <= n; i++) { const a = i / n * 6.283, r = R * (i % 2 ? 0.72 : 1.05 + Math.random() * 0.3); sh[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  const w = new THREE.Mesh(new THREE.ShapeGeometry(sh), eggOnBoat.w ||= new THREE.MeshStandardMaterial({ color: 0xfff6e2, roughness: 0.2, side: THREE.DoubleSide })), y = new THREE.Mesh(new THREE.SphereGeometry(R * 0.4, 12, 8), eggOnBoat.y ||= new THREE.MeshStandardMaterial({ color: 0xffa010, roughness: 0.15 })); y.scale.z = 0.45; g.add(w, y);
  if (on) { const a = Math.random() * 6.283, y = 0.25 + Math.random() * 0.6, q = 0.335 - y * 0.13; g.position.set(Math.sin(a) * q, y, Math.cos(a) * q); g.rotation.y = a; boat.apa.add(g); }
  else { const s = Math.random() < 0.5 ? -1 : 1, z = -1.8 + Math.random() * 4.2, e = Math.abs(z / 3.8), b = 1.12 * Math.pow(1 - Math.pow(e, 2.6), 0.62); g.position.set(s * (b + 0.035), 1.3 + Math.random() * 0.15, z); g.rotation.y = s * Math.PI / 2 - s * Math.sign(z) * e * 0.35; boat.body.add(g); } boat.splats.push(g);
}
function lens() { const e = $('lens'); e.style.left = (Math.random() < 0.5 ? 4 + Math.random() * 12 : 64 + Math.random() * 12) + '%'; e.style.top = 8 + Math.random() * 30 + '%'; e.animate([{ opacity: 1, transform: 'scale(.3) rotate(0deg)' }, { opacity: 1, transform: 'scale(1.1)', offset: 0.08 }, { opacity: 0.95, transform: 'translateY(4%) scale(1,1.05)', offset: 0.5 }, { opacity: 0, transform: 'translateY(34%) scale(.95,1.3)' }], { duration: 1500, easing: 'ease-in' }); }
function on(e) {
  const v = fwd(sim.h.s).multiplyScalar(sim.v * 0.8);
  switch (e.type) {
    case 'throw': if (e.kind === 'mishti') { throwH = 0.32; S.play('throwMishti'); } else { throwJ = 0.32; S.play(e.kind === 'egg' ? 'throwEgg' : 'throwChappal'); if (e.kind === 'chappal') pop('চপ্পল!', atVan, '#8fe0ff', 0.7); } break;
    case 'hurt': { const soft = e.kind === 'egg' || e.kind === 'chappal'; S.play(soft ? e.kind : 'crash'); shake = soft ? 0.25 : 0.7; hurtT = soft ? 0.55 : 1; mood = soft ? 'shock' : 'angry'; moodT = 1.3; const p = atBoat(); burst(p, soft ? 26 : 16, e.kind === 'egg' ? YOLK : [[1, 0.8, 0.2], [0.6, 0.45, 0.3]], 4, 3.5, v); if (e.kind === 'egg') { eggOnBoat(); if (role === 'h' && mode === 'play' && Math.random() < 0.45) lens(); }
      if (!soft || !pops.some(p => p.at === atBoat && p.t < 0.75)) pop(e.kind === 'egg' ? pick(['থপাস!', 'ফটাস!', 'প্যাচাৎ!']) : e.kind === 'chappal' ? 'ঠাস!' : e.kind === 'michil' ? 'মিছিলে আটকা!' : pick(['ধুম!', 'ধড়াম!']), atBoat, soft ? '#ffc233' : '#ff7a4a', (soft ? 1 : 1.35) * (role === 'h' ? 1 : 0.7)); ({ cow: () => S.play('moo'), goat: () => S.play('baa'), rickshaw: () => S.play('bell'), cng: () => S.play('beep'), truck: () => S.play('honk'), bus: () => S.play('honk'), michil: () => S.play('boo') })[e.kind]?.(); if (!soft) for (let i = 0; i < 7; i++) puff(wpos(sim.h.s + 2, sim.h.x + (Math.random() - 0.5) * 3, 0.5), [0.72, 0.6, 0.46], 2, 1.1, v.clone().multiplyScalar(0.5));
      if (Math.random() < 0.5) say('h', soft ? LINES.hurt : LINES.bump); else if (soft && Math.random() < 0.45) say('j', LINES.jhit); break; }
    case 'stun': { const m = e.kind === 'mishti'; S.play('boing'); burst(atVan(), 18, m ? SWEET : YOLK, 3.5, 3, v); pop(m ? 'আহা, মিষ্টি!' : 'উফ!', atVan, '#ff9ecb', 0.9); say('j', m ? LINES.jstun : LINES.jbump); if (m && Math.random() < 0.4) say('h', LINES.mishti); if (role === 'j') shake = 0.4; break; }
    case 'clash': S.play('clash'); burst(wpos(e.s, e.x, e.y), 16, [...YOLK, ...SWEET], 3, 2, v); break;
    case 'splat': if (e.on !== 'road' || e.kind !== 'chappal') { S.play('egg'); burst(wpos(e.s, e.x, e.y), 12, e.kind === 'mishti' ? SWEET : YOLK, 2.6, 2.2); } if (e.on === 'cow') S.play('moo'); if (e.on === 'rickshaw') S.play('bell'); break;
    case 'reflect': S.play('reflect'); pop('ফেরত!', atBoat, '#ff9ecb', 0.85); break;
    case 'near': S.play('lane'); pop('একটুর জন্য! +৬', atBoat, '#a8ffd0', 0.62); if (e.kind === 'truck' || e.kind === 'bus') S.play('honk'); if (Math.random() < 0.2) say('h', LINES.near); break;
    case 'shield': S.play('shield'); if (Math.random() < 0.6) say('h', LINES.shield); break;
    case 'chopper': S.play('chopper'); say('h', LINES.chopper, true); break;
    case 'land': S.play('land'); shake = 0.5; for (let i = 0; i < 9; i++) puff(wpos(sim.h.s, sim.h.x + (Math.random() - 0.5) * 4, 0.3), [0.75, 0.63, 0.48], 2.4, 1.2, v.clone().multiplyScalar(0.5)); break;
    case 'michil': S.play('michil'); say('j', LINES.michil, true); pop('মিছিল!', 0, '#ff5c5c', 1.7); break;
    case 'through': S.play('cheer'); pop('ফাঁক গলে বের!', atBoat, '#a8ffd0', 0.9); break;
    case 'pick': S.play(e.kind); burst(e.who === 'h' ? atBoat() : atVan(), 16, PETAL, 3, 3, v); pop(e.kind === 'tea' && e.who === 'h' ? 'চা! +১২' : 'পাওয়ার!', e.who === 'h' ? atBoat : atVan, '#a8ffd0', 0.8); break;
    case 'border': S.play('honk'); S.play('cheer'); pop('সীমান্ত পার!', 0, '#ffc233', 1.9); say('h', LINES.border, true); break;
    case 'win': finish(e.who); break;
  }
}
function finish(w) {
  hud(); setMode('ending'); endT = 0; orbit = 0; S.stopMusic(); sim.michil && clearMichil();
  if (w === 'h') { S.play('fanfare'); S.play('cheer'); mood = 'happy'; pop('পৌঁছে গেছে!', 0, '#ffc233', 2); say('h', LINES.hwin, true); } else { S.play('trombone'); mood = 'angry'; moodT = 99; shake = 0.8; pop('ইঞ্জিন শেষ!', 0, '#ff7a4a', 1.9); say('h', LINES.hlose, true); setTimeout(() => { if (mode === 'ending' || mode === 'over') { S.play('gavel'); S.play('cheer'); say('j', LINES.jwin, true); } }, 2100); }
}

/* ---------- moving things ---------- */
let march = []; const rod = () => new K.Kit().rod([0.02, 1.2, -0.42], [0, 2.2, 0.03], 0.018, '#8a5a30').mesh(); function clearMichil() { march.forEach(m => People.free(m.o)); march = []; }
function drawMichil(dt) {
  const m = sim.michil; if (!m) { if (march.length) clearMichil(); return; }
  if (march.id !== m) { clearMichil(); march.id = m; const signs = ['মানি না!', 'রাস্তা বন্ধ', 'ভিসা কই?', 'আদালত ওইদিকে']; for (let x = -7; x <= 7; x += 0.92) if (Math.abs(x - m.gap) > 2) { const o = K.crowdMan(march.length + 3); if (march.length % 3 === 1) { const b = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.62), new THREE.MeshStandardMaterial({ roughness: 0.8, map: K.canvasTex(384, 160, (g, w, h) => { g.fillStyle = '#fff4dc'; g.fillRect(0, 0, w, h); K.text(g, signs[(march.length / 3 | 0) % 4], w / 2, h / 2, 74, '#a01030', w * 0.92); }) })); b.position.set(0, 2.45, 0.02); b.rotation.y = Math.PI; const b2 = new THREE.Mesh(b.geometry, b.material); b2.position.set(0, 2.45, 0.04); o.add(b, b2, rod()); o.extra = o.children.slice(-3); o.sign = 1; } else o.sign = 0; scene.add(o); march.push({ o, x, x0: x, p: Math.random() * 6 }); } }
  for (const q of march) { if (m.done && sim.h.chop <= 0) q.x += Math.sign(q.x0 - sim.h.x || 1) * dt * (Math.abs(q.x0) < 6 ? 6 : 1); const hop = Math.abs(Math.sin(t * 7 + q.p)); Road.put(q.o, m.s, clamp(q.x, -9, 9), 0.03 + hop * (m.done ? 0.7 : 0.14), Math.PI); q.o.walk = 0.7; q.o.arm.rotation.x = q.o.sign ? 1.75 : 2.5 + Math.sin(t * 9 + q.p) * 0.45; if (q.o.sign) q.o.arm2.rotation.x = 1.75; }
}
function sync(list, make, place) { for (const o of list) { let e = ents.get(o.id); if (!e) { e = { m: make(o) }; scene.add(e.m); ents.set(o.id, e); } e.live = t; place(o, e.m); } }
function things(dt) {
  sync(sim.obs, o => { const m = K.traffic(o.kind, o.seed); if (o.kind !== 'pothole') { const [w, l] = { cow: [1.1, 2.4], goat: [0.6, 1.2], cng: [1.5, 2.9], rickshaw: [1.3, 2.6], truck: [2.5, 7.2], bus: [2.6, 10] }[o.kind]; blob(m, w, l); } return m; }, (o, m) => {
    const yaw = o.kind === 'cow' ? (o.vx > 0 ? -1.2 : 1.2) : o.kind === 'goat' ? (o.vx > 0 ? -1.4 : 1.4) : o.dir < 0 ? Math.PI : 0; Road.put(m, o.s, o.x, 0.03, yaw + (o.hit && o.kind !== 'pothole' && o.kind !== 'cow' ? Math.sin(t * 16) * 0.12 : 0)); if (o.kind === 'goat' && o.vx) m.position.y += Math.abs(Math.sin(t * 11)) * 0.2; for (const [w, r] of m.wheels) w.rotation.x -= Math.abs(o.v) / r * dt; });
  sync(sim.picks, o => K.traffic(o.kind), (o, m) => { Road.put(m, o.s, o.x, 1.25 + Math.sin(t * 4 + o.id) * 0.16, t * 2.2); m.scale.setScalar(1.25); });
  sync(sim.shots, o => o.kind === 'mishti' ? K.sweet() : o.kind === 'chappal' ? K.chappalM() : K.eggM(), (o, m) => { wpos(o.s, o.x, o.y, m.position); m.scale.setScalar(o.kind === 'chappal' ? 2.6 : 2.1); m.rotation.set(t * 13 + o.id, t * 9, 0); });
  for (const [id, e] of ents) if (e.live !== t) { scene.remove(e.m); ents.delete(id); }
}
function vehicles(dt) {
  People.animate(t, cam);
  const { h, j } = sim, lost = sim.winner === 'j', won = sim.winner === 'h', v = lost || won ? endV : sim.v;
  Road.put(boat, h.s, h.x, 0.03 + h.y, -h.vx * 0.035); const jolt = Math.sin(t * 21) * 0.012 * Math.min(1, v / 20); boat.body.position.y = jolt + (h.inv > 0 && !sim.winner ? Math.abs(Math.sin(t * 18)) * 0.13 : 0); boat.body.rotation.z = h.vx * 0.028 + (lost ? 0.07 : 0); boat.body.rotation.x = Road.slope(h.s) + (lost ? 0.05 : 0) - (sim.slow < 0.7 && !sim.winner ? 0.04 : 0); boat.blob.position.y = 0.05 - h.y; boat.blob.scale.setScalar(1 + h.y * 0.08);
  Road.put(van, j.s, j.x, 0.03, -j.vx * 0.035); van.body.rotation.z = j.vx * 0.022 + (j.stun > 0 ? Math.sin(t * 20) * 0.05 : 0); van.body.rotation.x = Road.slope(j.s); van.body.position.y = Math.sin(t * 19 + 1) * 0.012;
  for (const [w, r] of boat.wheels) w.rotation.x -= v / r * dt * (h.chop > 0 ? 0.3 : 1); for (const [w, r] of van.wheels) w.rotation.x -= v / r * dt;
  const face = sim.side > 0 ? 0 : Math.PI, A = boat.apa; let want = moodT > 0 && sim.side > 0 ? Math.PI : face; if (won || lost || mode === 'menu' || mode === 'how') { const c = boat.worldToLocal(tmp.copy(cam.position)); want = Math.atan2(-c.x, -c.z); } let d = want - A.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); A.rotation.y += d * Math.min(1, dt * 8); moodT -= dt; A.mood(moodT > 0 ? mood : 'happy', t); A.head.rotation.z = Math.sin(t * 2.3) * 0.06 + (moodT > 0 ? Math.sin(t * 24) * 0.07 : 0); A.position.y = 1.6 + (won ? Math.abs(Math.sin(t * 6)) * 0.22 : 0);
  A.arm.rotation.set(0.25, 0, h.shield > 0 ? 2.9 : 2.15 + Math.sin(t * (won ? 11 : 6)) * 0.38); boat.umb.visible = h.shield > 0; boat.umb.rotation.y = t * 7; boat.umb.position.y = 3.75 - Math.max(0, h.shield - C.SHIELD_T + 0.15) * 4; boat.heli.visible = h.y > 0.25; boat.heli.rotor.rotation.y = t * 34; boat.heli.position.y = 5.3; boat.heli.rotation.z = -h.vx * 0.02;
  throwH = Math.max(0, throwH - dt); throwJ = Math.max(0, throwJ - dt); boat.fan.rotation.y = face; boat.fan.arm.rotation.x = throwH > 0 ? 3.4 - (0.32 - throwH) * 8 : 2.5 + Math.sin(t * 4) * 0.2; van.crew.forEach((c, i) => { c.rotation.y = sim.side > 0 ? Math.PI : 0; const dance = lost || j.stun > 0; c.position.y = 0.97 + (dance ? Math.abs(Math.sin(t * 9 + i)) * 0.16 : 0); c.arm.rotation.x = i === 0 && throwJ > 0 ? 3.5 - (0.32 - throwJ) * 8 : 2.45 + Math.sin(t * 7 + i * 2) * 0.4; });
  if (Math.abs(h.x) > 4.4 && h.y < 0.5 && v > 5 && Math.random() < dt * 26) puff(wpos(h.s - 2.4, h.x + Math.sign(h.x) * 0.9, 0.3), [0.62, 0.46, 0.32], 0.9, 0.8, fwd(h.s).multiplyScalar(v * 0.72)); if (lost && Math.random() < dt * 9) puff(boat.localToWorld(V((Math.random() - 0.5) * 0.8, 1.6, -2.4)), [0.16, 0.15, 0.16], 1.9, 2.4, V(0.4, 2.1, 0.3));
  if (gate) { const near = Math.abs(h.s - Road.BORDER) < 140; if (near) gate.guards.forEach((g, i) => { g.arm.rotation.x = 2.4; g.arm.rotation.z = -0.5; }); if (Math.abs(h.s - Road.GOAL) < 260) arch.crowd.forEach((c, i) => { c.position.y = Math.abs(Math.sin(t * 7 + i)) * 0.18; c.arm.rotation.x = 2.6 + Math.sin(t * 8 + i) * 0.4; }); }
}
let endV = 0; function ending(dt) {
  endT += dt; const { h, j } = sim, lost = sim.winner === 'j'; if (endT <= dt * 1.5) endV = sim.v; endV *= Math.exp(-dt * (lost ? 1.7 : 0.95)); h.s += endV * dt; j.gap = Math.max(lost ? 13 : 15, j.gap - dt * 5); j.s = h.s + sim.side * j.gap; h.vx *= 0.93; j.vx *= 0.93; h.x += (0 - h.x) * dt * 0.8; h.chop = h.shield = 0; h.y *= Math.exp(-dt * 3); sim.obs = sim.obs.filter(o => Math.abs(o.s - h.s) > 34 && Math.abs(o.s - j.s) > 20); sim.shots = []; sim.picks = [];
  if (lost) { court.visible = endT > 0.8; const k = Math.min(1, Math.max(0, (endT - 0.8) / 2.6)), e = 1 - Math.pow(1 - k, 2.2); Road.put(court, h.s + 30 - e * 26.5, 2.9, 0.03, Math.PI); for (const [w, r] of court.wheels) w.rotation.x -= (1 - k) * 22 / r * dt; }
  party.forEach((c, i) => { c.visible = endT > 0.5; const a = i / 16 * 6.283, far = Math.max(0, 1 - (endT - 0.5) / 2.2), R = 4.6 + (i % 3) * 0.8; if (lost || endV < 14) Road.put(c, h.s + Math.cos(a) * (R + 2.6), h.x + Math.sin(a) * R + Math.sign(Math.sin(a) || 1) * far * 9, 0.03 + Math.abs(Math.sin(t * 7.5 + i)) * 0.24, 0); else c.visible = false; c.lookAt(boat.position.x, c.position.y, boat.position.z); c.rotateY(Math.PI); c.arm.rotation.x = 2.6 + Math.sin(t * 9 + i) * 0.45; });
  if (Math.random() < dt * (lost ? 4 : 10)) burst(wpos(h.s + (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 12, 6 + Math.random() * 2), 16, PETAL, 2.6, 2, null, 0.42); if (!lost && Math.random() < dt * 1.1) S.play('firework'); if (mode === 'ending' && endT > 4.6) results();
}

/* ---------- camera ---------- */
let shot = 0; function camera(dt) {
  const { h, j } = sim; let P, L, f = 60, k = 9; orbit += dt * 0.22;
  if (mode === 'menu' || mode === 'load' || mode === 'how') { const n = Math.floor(t / 8) % 4, cut = n !== shot; shot = n; const u = (t % 8) / 8; [P, L, f] = [[wpos(h.s + 8.5 - u * 2, h.x + 4.6, 1.5), wpos(h.s, h.x + 1.6, 2.1), 46], [wpos(h.s - 9, h.x - 3.4 + u, 2.6), wpos(h.s + 9, h.x + 2.2, 1.7), 58], [wpos(h.s + 1.5, h.x - 6.6, 1.3 + u), wpos(h.s + 1.5, h.x + 1, 2), 52], [wpos(j.s + 8, j.x - 3.5, 2.2), wpos(j.s, j.x + 1.6, 1.7), 48]][n]; if (cut) k = 1e3; }
  else if (sim.winner) { const a = 2.5 + orbit * 1.1; P = wpos(h.s - Math.cos(a) * 9.5, h.x + Math.sin(a) * 8.2, 3.5); L = wpos(h.s + 0.6, h.x, 2.3); f = 52; k = 2.6; }
  else if (role === 'h') { P = wpos(h.s - 9.2, h.x * 0.82 + 0.8, 5.0 + h.y * 0.75); L = wpos(h.s + 13, h.x * 0.62, 1.7 + h.y * 0.55); f = 58 + Math.min(16, sim.v * 0.42); }
  else { P = wpos(j.s - 8.6, j.x * 0.8 + 0.5, 4.7); L = wpos(j.s + 17, (j.x + h.x) * 0.36, 1.7 + h.y * 0.3); f = 56 + Math.min(14, sim.v * 0.4); }
  if (innerWidth < innerHeight) f = Math.min(92, f * 1.42);
  const e = 1 - Math.exp(-dt * k); if (k > 100 || camP.distanceToSquared(P) > 2500) { camP.copy(P); camL.copy(L); } else { const mv = sim.winner || mode !== 'play' ? 0 : 1; camP.lerp(P, mv ? 1 - Math.exp(-dt * 16) : 1 - Math.exp(-dt * (sim.winner ? 2.6 : 14))); camL.lerp(L, 1 - Math.exp(-dt * (sim.winner ? 3 : 14))); }
  cam.position.copy(camP); shake *= Math.exp(-dt * 5); if (!calm) { cam.position.x += Math.sin(t * 61) * shake * 0.3; cam.position.y += Math.sin(t * 47) * shake * 0.3 + Math.sin(t * 13) * 0.008; } cam.lookAt(camL); const me = role === 'h' ? h : j; if (mode === 'play') cam.rotateZ(-me.vx * 0.0075); cam.fov += (f - cam.fov) * Math.min(1, e + 0.02); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  const foc = screen(boat.position); if (foc) fx.u.focus.value.set(foc[0] / innerWidth, 1 - foc[1] / innerHeight + 0.12); const want = sim.winner || calm ? 0 : mode === 'play' ? clamp((sim.v - 12) / 60, 0, 0.42) * 0.34 : 0.06; blur += (want - blur) * Math.min(1, dt * 3); fx.u.blur.value = blur;
  hurtT = Math.max(0, hurtT - dt * 2); fx.u.hurt.value = role === 'h' && mode === 'play' ? hurtT : 0; const dusk = clamp((sim.progress - 0.6) / 0.4, 0, 1); fx.u.dusk.value = dusk; sky.uniforms.dusk.value = dusk; fx.u.dim.value = mode === 'paused' ? 0.35 : 0;
  sunTo(wpos(h.s + (sim.winner ? 0 : 34), 0, 0, tmp)); const cs = h.s + 40; for (const c of culls) c.m.visible = !c.near || Math.abs(c.s - cs) < c.near + 40;
}

/* ---------- loop ---------- */
let acc = 0, n = 0, slowN = 0; function frame(now) {
  requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; const dt = Math.min(0.05, raw || 0.016); if (document.hidden) return;
  if (raw < 0.2) { acc += raw; if (++n >= 45) { const ms = acc / n * 1000; acc = n = 0; if (ms > 23 && res > 0.5) { if (++slowN > 1) { res = Math.max(0.5, res * 0.85); slowN = 0; fit(); } } else slowN = 0; } }
  if (mode !== 'paused') update(dt); camera(mode === 'paused' ? 0 : dt); if (mode !== 'paused') words(dt); fx.render(dt);
}
function update(dt) {
  t += dt; W.wind.value = t;
  if (mode === 'play') { if (count > 0) { const a = Math.ceil(count); count -= dt; if (count <= 0) { S.play('go'); S.startMusic(); pop('চলো!', 0, '#ffc233', 2.2); } else if (Math.ceil(count) !== a) { S.play('count'); pop(['', '১', '২', '৩'][Math.ceil(count)], 0, '#fff4dc', 2.4); } sim.h.s += 9 * dt; sim.j.s = sim.h.s + sim.side * sim.j.gap; tap.h = {}; tap.j = {}; }
    else { sim.step(dt, { h: read('h'), j: read('j') }); S.setTempo(104 + sim.progress * 22 + (sim.h.hp < 30 ? 10 : 0)); if (Math.random() < dt * 0.08) say('j', LINES.idle); for (const e of sim.drain()) on(e); } if (mode === 'play') hud(); }
  else if (mode === 'ending' || mode === 'over') ending(dt);
  else { sim.step(dt); sim.drain(); if (sim.winner) menuSim(); }
  S.engine(clamp((sim.winner ? endV : sim.v) / 40, 0, 1), mode === 'play' || mode === 'ending'); vehicles(dt); things(dt); drawMichil(dt); particles(dt);
}
const bar = (id, v) => { $(id).style.transform = `scaleX(${v})`; };
function hud() {
  const { h } = sim; bar('hp', h.hp / 100); $('hpn').textContent = Math.ceil(h.hp); $('hp').closest('.prestige').classList.toggle('low', h.hp < 30); bar('trip', sim.progress); $('pin').style.left = sim.progress * 100 + '%'; $('kmh').textContent = Math.round((count > 0 ? 9 : sim.v) * 3.6);
  for (const b of document.querySelectorAll('.act[data-k]')) { const w = b.dataset.s, s = sim[w], k = b.dataset.k; if (k === 'a') b.style.setProperty('--cd', 0); else if (k === 'b') b.style.setProperty('--cd', s.b / (w === 'h' ? C.SHIELD : C.CHAPPAL)); else { const f = s.power >= 100; b.style.setProperty('--cd', 1 - s.power / 100); b.classList.toggle('on', f); if (f && !ready[w]) S.play('ready'); ready[w] = f; } }
}

/* ---------- controls ---------- */
const SOLO = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', Space: 'a', KeyE: 'b', KeyX: 'b', KeyQ: 'c', KeyC: 'c' };
const DUO = { KeyA: 'h.l', KeyD: 'h.r', KeyW: 'h.a', KeyS: 'h.b', KeyQ: 'h.c', ArrowLeft: 'j.l', ArrowRight: 'j.r', ArrowUp: 'j.a', ArrowDown: 'j.b', Enter: 'j.c' };
const MOVES = { h: [['a', 'মিষ্টি', 'Throw mishti. It knocks eggs out of the air and distracts the Janata.'], ['b', 'ছাতা', 'Umbrella. Bounces eggs back.'], ['c', 'হেলিকপ্টার', 'Helicopter. Fly over everything once it is charged.']], j: [['a', 'ডিম', 'Throw eggs. Line up behind her and hold to keep throwing.'], ['b', 'চপ্পল', 'Flying chappal. It follows her.'], ['c', 'মিছিল', 'Michil. A march fills the road and leaves one gap.']] };
const KEYS = { solo: { m: '← →', a: 'Space', b: 'E', c: 'Q' }, h: { m: 'A D', a: 'W', b: 'S', c: 'Q' }, j: { m: '← →', a: '↑', b: '↓', c: 'Enter' } };
const cmd = c => { if (role === 'duo') { const m = DUO[c]; return m && m.split('.'); } const m = SOLO[c]; return m && [role, m]; };
function read(w) { const k = held[w] ||= {}, q = tap[w]; tap[w] = {}; return { steer: (k.r ? 1 : 0) - (k.l ? 1 : 0), gas: (k.u ? 1 : 0) - (k.d ? 1 : 0), a: k.a || q.a, b: q.b, c: q.c }; }
addEventListener('keydown', e => { if (e.code === 'Escape' || e.code === 'KeyP') { if (mode === 'play') pause(); else if (mode === 'paused') resume(); return; } if (e.code === 'KeyM') return mute(S.toggle()); if (mode !== 'play') return; const m = cmd(e.code); if (!m) return; e.preventDefault(); if (e.repeat) return; (held[m[0]] ||= {})[m[1]] = true; tap[m[0]][m[1]] = true; });
addEventListener('keyup', e => { const m = cmd(e.code); if (m && held[m[0]]) held[m[0]][m[1]] = false; });
const release = () => { for (const k in held) delete held[k]; }; addEventListener('blur', release);
function pads() {
  const box = $('pads'); box.textContent = ''; const btn = (w, k, html, label) => { const b = document.createElement('button'); b.type = 'button'; b.tabIndex = -1; b.className = 'act'; b.innerHTML = html; b.setAttribute('aria-label', label); b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); (held[w] ||= {})[k] = true; tap[w][k] = true; }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, () => { if (held[w]) held[w][k] = false; }); return b; };
  for (const w of role === 'duo' ? ['h', 'j'] : [role]) { const p = document.createElement('div'); p.className = 'pad' + (role === 'duo' && w === 'h' ? ' left' : ''); for (const [k, bn, txt] of MOVES[w]) { const b = btn(w, k, `${bn}<kbd>${KEYS[role === 'duo' ? w : 'solo'][k]}</kbd>`, txt); b.dataset.s = w; b.dataset.k = k; p.append(b); } box.append(p); }
  if (role !== 'duo') { const p = document.createElement('div'); p.className = 'pad steer'; p.append(btn(role, 'l', '<svg viewBox="0 0 20 20"><path d="M14 2 4 10l10 8z"/></svg>', 'Steer left'), btn(role, 'r', '<svg viewBox="0 0 20 20"><path d="M6 2l10 8-10 8z"/></svg>', 'Steer right')); box.append(p); }
}

/* ---------- screens ---------- */
function reset(o) { sim = new Sim(o); clearMichil(); for (const e of ents.values()) scene.remove(e.m); ents.clear(); boat.splats.forEach(s => s.removeFromParent()); boat.splats.length = 0; for (const k in says) { says[k].e.remove(); delete says[k]; } pops.splice(0).forEach(p => p.e.remove()); party.forEach(p => { p.visible = false; }); court.visible = false; moodT = shake = hurtT = endT = 0; ready = {}; tap.h = {}; tap.j = {}; release(); camP.set(1e5, 0, 0); }
function menuSim() { reset({ seed: Math.random() * 1e9 | 0, side: Math.random() < 0.5 ? 1 : -1, ai: { h: 2, j: 1 }, start: pick([60, 760, 900, 1400, 1500]) }); sim.v = 22; }
function menu() { S.stopMusic(); setMode('menu'); menuSim(); }
function how(r) {
  role = r; S.init(); S.play('honk'); setMode('how'); $('howT').textContent = r === 'h' ? 'Bring her through' : r === 'j' ? 'Stop the boat' : 'Two players, one keyboard'; const box = $('howB'); box.textContent = '';
  for (const w of r === 'duo' ? ['h', 'j'] : [r]) { const tb = document.createElement('table'), K2 = KEYS[r === 'duo' ? w : 'solo'], row = (k, a) => { const tr = tb.insertRow(), q = document.createElement('kbd'); q.textContent = k; tr.insertCell().append(q); tr.insertCell().textContent = a; }; if (r === 'duo') tb.createCaption().textContent = w === 'h' ? 'Apa’s driver' : 'Janata'; row(touch ? '◀ ▶' : K2.m, 'Steer. Bends push you outwards.'); if (r === 'j' && !touch) row('↑ ↓', 'Move closer or fall back.'); for (const [k, bn, a] of MOVES[w]) row(touch ? bn : K2[k], a); box.append(tb); } $('go').focus();
}
function start() { reset({ seed: Math.random() * 1e9 | 0, side: role === 'h' ? 1 : -1, ai: role === 'h' ? { j: level } : role === 'j' ? { h: level } : {} }); setMode('play'); pads(); count = 3; S.init(); S.play('count'); pop('৩', 0, '#fff4dc', 2.4); document.activeElement?.blur(); hud(); if (touch && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().then(() => screen_lock()).catch(() => {}); }
const screen_lock = () => window.screen.orientation?.lock?.('landscape').catch(() => {});
function pause() { setMode('paused'); release(); S.suspend(); $('resume').focus(); }
function resume() { S.resume(); setMode('play'); document.activeElement?.blur(); }
function results() {
  setMode('over'); const w = sim.winner, s = sim.st, me = role === 'duo' || role === w; $('endT').textContent = w === 'h' ? 'The nouka made it to Jashore' : 'Next stop: court'; let p = w === 'h' ? 'Apa asks for tea. The jamdani asks for a dry cleaner.' : 'The engine is full of omelette. A rickshaw is here to take Apa to the judge.'; if (!me) p += role === 'h' ? ' You ran out of prestige.' : ' You ran out of road.';
  if (me && role !== 'duo') { const k = 'bnp3-' + role, v = role === 'h' ? Math.ceil(sim.h.hp) : Math.round(sim.t), o = +localStorage.getItem(k) || 0, b = !o || (role === 'h' ? v > o : v < o); if (b) localStorage.setItem(k, v); p += role === 'h' ? ` Best prestige left: ${b ? v : o}.` : ` Fastest stop: ${b ? v : o} seconds.`; } $('endP').textContent = p;
  const dl = $('endS'); dl.textContent = ''; for (const [a, b] of [['Eggs landed', `${s.hit}/${s.thrown}`], ['Near misses', s.near], ['Crashes', s.bumps], ['Mishti thrown', s.mishti], ['Seconds', Math.round(sim.t)]]) { const d = document.createElement('div'), x = document.createElement('dt'), y = document.createElement('dd'); x.textContent = a; y.textContent = b; d.append(y, x); dl.append(d); } $('swap').hidden = role === 'duo'; $('again').focus();
}
const mute = m => { $('mute').textContent = m ? 'Sound off' : 'Sound on'; }, setLevel = n => { level = n; localStorage.setItem('bnp-level', n); document.querySelectorAll('[data-level]').forEach(b => b.setAttribute('aria-checked', +b.dataset.level === n)); };
document.querySelectorAll('[data-role]').forEach(b => { b.onclick = () => how(b.dataset.role); }); document.querySelectorAll('[data-level]').forEach(b => { b.onclick = () => { setLevel(+b.dataset.level); S.init(); S.play('click'); }; }); document.querySelectorAll('.toMenu').forEach(b => { b.onclick = () => { S.resume(); menu(); }; });
$('duo').onclick = () => how('duo'); $('go').onclick = $('again').onclick = start; $('resume').onclick = resume; $('pause').onclick = pause; $('swap').onclick = () => how(role === 'h' ? 'j' : 'h'); $('mute').onclick = e => { mute(S.toggle()); e.currentTarget.blur(); };
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') pause(); }); addEventListener('contextmenu', e => e.preventDefault()); setLevel(level); mute(S.muted);
window.__game = { get sim() { return sim; }, get mode() { return mode; }, get res() { return res; }, info: () => renderer.info.render };
build().catch(e => { console.error(e); $('lt').textContent = 'The road did not load. Check the connection and refresh.'; });
