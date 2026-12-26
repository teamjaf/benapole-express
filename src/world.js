/* Sky, light, fog, ground, road surface, trees and grass. */
import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as Road from './road.js';

export const SUN = new THREE.Vector3(-0.5, 0.27, -0.82).normalize();
const v3 = v => `vec3(${v.x.toFixed(5)},${v.y.toFixed(5)},${v.z.toFixed(5)})`;
export const wind = { value: 0 };

/* Aerial haze that glows towards the sun. Patches every fogged material at once. */
THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n varying float vFogDepth; varying vec3 vFogDir;\n#endif';
THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\n vFogDepth = -mvPosition.z; vFogDir = (vec4(mvPosition.xyz, 0.0) * viewMatrix).xyz;\n#endif';
THREE.ShaderChunk.fog_pars_fragment = '#ifdef USE_FOG\n uniform vec3 fogColor; varying float vFogDepth; varying vec3 vFogDir; uniform float fogDensity;\n#endif';
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
  float fgl = length(vFogDir); vec3 fgd = vFogDir / fgl;
  float fgs = pow(max(0.0, dot(fgd, ${v3(SUN)})), 5.0);
  float fgf = 1.0 - exp(-pow(fgl * fogDensity, 1.35));
  gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(fogColor, vec3(1.05, 0.64, 0.33), fgs), fgf * 0.94);
#endif`;

export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const loader = new THREE.TextureLoader();
export const tex = {};
async function load(name, file, color, rep = true) {
  const t = await loader.loadAsync('assets/tex/' + file); if (color) t.colorSpace = THREE.SRGBColorSpace;
  if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; tex[name] = t;
}
/* These scans sit on black, so brightness becomes the cut-out. */
async function cutout(name, file, lo, hi) {
  const im = await loader.loadAsync('assets/tex/' + file), c = document.createElement('canvas'), n = c.width = c.height = 1024, g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(im.image, 0, 0, n, n); const d = g.getImageData(0, 0, n, n), p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    const m = Math.max(p[i], p[i + 1], p[i + 2]), a = Math.min(1, Math.max(0, (m - lo) / (hi - lo)));
    if (a < 0.9) { p[i] = 88; p[i + 1] = 108; p[i + 2] = 48; } p[i + 3] = a * 255;
  }
  g.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; tex[name] = t;
}
export async function loadAll(tick) {
  const jobs = [
    load('road', 'asphalt_02_diff_1k.jpg', true), load('roadN', 'asphalt_02_nor_gl_1k.jpg'), load('roadR', 'asphalt_02_rough_1k.jpg'),
    load('grass', 'leafy_grass_diff_1k.jpg', true), load('grassN', 'leafy_grass_nor_gl_1k.jpg'), load('mud', 'brown_mud_03_diff_1k.jpg', true), load('mudN', 'brown_mud_03_nor_gl_1k.jpg'),
    load('bark', 'bark_brown_02_diff_1k.jpg', true), load('barkN', 'bark_brown_02_nor_gl_1k.jpg'), load('tin', 'corrugated_iron_diff_1k.jpg', true), load('tinN', 'corrugated_iron_nor_gl_1k.jpg'),
    load('barkP', '../veh/bark.webp', true).then(() => { tex.barkP.wrapS = tex.barkP.wrapT = THREE.MirroredRepeatWrapping; }), load('wall', 'painted_plaster_wall_diff_1k.jpg', true), load('wallN', 'painted_plaster_wall_nor_gl_1k.jpg'),
    cutout('leaf', 'jacaranda_tree_leaves_diff_1k.jpg', 26, 60), cutout('blade', 'grass_diff.jpg', 22, 60),
    new HDRLoader().loadAsync('assets/sky.hdr').then(t => { t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.wrapS = THREE.RepeatWrapping; tex.sky = t; }),
  ];
  let n = 0; await Promise.all(jobs.map(j => j.then(() => tick(++n / jobs.length))));
}

export function makeSky(renderer, scene) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false, uniforms: { m: { value: tex.sky }, disc: { value: 0 }, dusk: { value: 0 } },
    vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `uniform sampler2D m; uniform float disc, dusk; varying vec3 d; const vec3 S = ${v3(SUN)};
      void main(){ vec3 n = normalize(d); float el = max(n.y, 0.0), a = atan(n.z, n.x) - atan(S.z, S.x) + 0.658;
        vec2 uv = vec2(a / 6.2831853 + 0.5, 0.5 + (0.012 + el * 0.44));
        vec3 h = texture2D(m, uv).rgb; float l = dot(h, vec3(0.3, 0.55, 0.15)); float sd = max(0.0, dot(n, S));
        vec3 base = mix(vec3(0.80, 0.60, 0.44), vec3(0.075, 0.21, 0.50), smoothstep(-0.02, 0.42, el));
        base = mix(base, vec3(1.15, 0.62, 0.28), pow(sd, 5.0) * 0.7);
        float bl = 0.0; for (int i = 0; i < 8; i++) { float q = float(i) * 0.785; bl += dot(texture2D(m, uv + vec2(cos(q) * 0.05, sin(q) * 0.028)).rgb, vec3(0.3, 0.55, 0.15)); } float dt = l / (bl / 8.0) - 1.0; float cl = smoothstep(-0.10, 0.16, dt), dk = smoothstep(0.02, -0.22, dt);
        vec3 cloud = mix(vec3(0.34, 0.31, 0.40), vec3(1.02, 0.80, 0.62), cl) * (0.8 + 0.75 * pow(sd, 4.0));
        vec3 c = mix(base, cloud, max(cl * 0.55, dk * 0.55) * smoothstep(0.01, 0.12, el));
        c = mix(c, c * vec3(1.05, 0.62, 0.62), dusk);
        c += vec3(1.0, 0.55, 0.22) * (pow(sd, 90.0) * 0.9 + pow(sd, 12.0) * 0.16);
        c += disc * vec3(1.0, 0.82, 0.55) * smoothstep(0.99925, 0.9997, sd) * 16.0;
        if (n.y < 0.0) c = mix(c, vec3(0.26, 0.24, 0.14), smoothstep(0.0, -0.12, n.y));
        gl_FragColor = vec4(c, 1.0); }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), mat); dome.frustumCulled = false; dome.renderOrder = -10;
  const s2 = new THREE.Scene(); s2.add(dome); const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(s2, 0, 0.1, 10).texture; scene.environmentIntensity = 0.74; mat.uniforms.disc.value = 1; scene.add(dome);
  scene.fog = new THREE.FogExp2(new THREE.Color(0.47, 0.46, 0.47), 0.0019);
  return mat;
}
export function makeSun(scene, size) {
  const l = new THREE.DirectionalLight(new THREE.Color(1, 0.73, 0.43), 6.2); l.castShadow = true; l.shadow.mapSize.set(size, size);
  Object.assign(l.shadow.camera, { left: -62, right: 62, top: 62, bottom: -62, near: 1, far: 260 }); l.shadow.bias = -0.00025; l.shadow.normalBias = 0.022; l.shadow.radius = 2.2; scene.add(l, l.target);
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), q = 124 / size;
  X.crossVectors(new THREE.Vector3(0, 1, 0), SUN).normalize(); Y.crossVectors(SUN, X);
  return p => { const a = Math.round(p.dot(X) / q) * q, b = Math.round(p.dot(Y) / q) * q, c = p.dot(SUN); l.target.position.set(0, 0, 0).addScaledVector(X, a).addScaledVector(Y, b).addScaledVector(SUN, c); l.position.copy(l.target.position).addScaledVector(SUN, 130); };
}

/* ---------- ground ---------- */
const GLSL_NOISE = `float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
 float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }`;
export function makeGround(scene) {
  const mat = new THREE.MeshStandardMaterial({ map: tex.grass, normalMap: tex.grassN, roughness: 1 });
  mat.onBeforeCompile = sh => {
    sh.uniforms.mud = { value: tex.mud }; sh.uniforms.zs = { value: new THREE.Vector3(Road.zAt(Road.BORDER), Road.zAt(Road.FIELDS), Road.zAt(Road.TOWN)) }; sh.uniforms.tm = wind;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float lat; varying float vLat; varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLat = lat; vW = (modelMatrix * vec4(position, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vLat; varying vec3 vW; uniform sampler2D mud; uniform vec3 zs; uniform float tm; float gWater; float gRough; ${GLSL_NOISE}`)
      .replace('#include <map_fragment>', `
        vec2 w = vW.xz; vec2 q = mat2(0.94, 0.34, -0.34, 0.94) * w; float row = floor(q.y / 23.0); q.x += h21(vec2(row, 3.0)) * 40.0;
        vec2 cs = vec2(37.0, 23.0), id = floor(q / cs), f = fract(q / cs) * cs; float ed = min(min(f.x, cs.x - f.x), min(f.y, cs.y - f.y));
        float r = h21(id + 7.0), n1 = vn(w * 0.35), n2 = vn(w * 0.06);
        vec3 g = mix(texture2D(map, w * 0.21).rgb, texture2D(map, w * 0.047 + 0.37).rgb, 0.4);
        vec3 grass = g * mix(vec3(0.72, 0.92, 0.46), vec3(1.12, 1.05, 0.55), n2);
        float zF = 1.0 - smoothstep(zs.y - 40.0, zs.y + 40.0, vW.z);
        vec3 crop = grass * mix(vec3(0.75, 1.15, 0.6), vec3(1.15, 1.2, 0.6), h21(id + 1.0)); gWater = 0.0; gRough = 0.95;
        float stripe = 0.5 + 0.5 * sin(f.y * 5.2 + n1 * 0.7);
        if (zF > 0.5 && r < 0.72) { vec3 bl = r < 0.26 ? vec3(0.95, 0.52, 0.02) : r < 0.42 ? vec3(0.75, 0.05, 0.07) : r < 0.55 ? vec3(0.85, 0.82, 0.75) : vec3(0.92, 0.72, 0.03); crop = mix(grass * 0.7, bl * (0.65 + 0.5 * n1), stripe * 0.85 * smoothstep(0.15, 0.6, vn(w * 2.3))); }
        else if (r > 0.80) { gWater = smoothstep(0.7, 1.3, ed) * smoothstep(0.2, 0.42, n1 + 0.22); crop = mix(crop, vec3(0.045, 0.05, 0.04), gWater); }
        else if (r > 0.66 && zF < 0.5) crop = mix(grass, vec3(0.62, 0.45, 0.04), 0.6 * smoothstep(0.2, 0.65, vn(w * 1.7)));
        crop = mix(grass * 0.8, crop, smoothstep(0.5, 1.1, ed));
        vec3 md = texture2D(mud, w * 0.19).rgb * vec3(1.35, 1.12, 0.85);
        float nearR = 1.0 - smoothstep(12.0, 16.5, vLat); vec3 c = mix(crop, grass, nearR); gWater *= 1.0 - nearR;
        float m = 1.0 - smoothstep(6.0, 8.4, vLat + (n1 - 0.5) * 2.6 + (vn(w * 1.6) - 0.5) * 1.2); c = mix(c, md, m);
        diffuseColor.rgb = c; gRough = mix(0.96, 0.05, gWater);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor *= mix(0.15, 1.0, gWater); material.specularF90 = mix(0.08, 1.0, gWater);')
      .replace('#include <normal_fragment_maps>', `vec3 nT = texture2D(normalMap, vW.xz * 0.21).xyz * 2.0 - 1.0; vec3 nW = normalize(vec3(nT.x, 1.6, nT.y));
        vec3 rip = normalize(vec3((vn(vW.xz * 1.3 + tm * 0.5) - 0.5) * 0.05, 1.0, (vn(vW.xz * 1.5 - tm * 0.4) - 0.5) * 0.05)); nW = normalize(mix(nW, rip, gWater)); normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz);`);
  };
  const stations = [-75, -48, -32, -22, -17, -15, -13, -11, -9.4, -7.6, -6.4, -5.2, 5.2, 6.4, 7.6, 9.4, 11, 13, 15, 17, 22, 32, 48, 75], step = 5, per = 24, q = new THREE.Vector3();
  for (let c = -48; c * step < 3150; c += per) {
    const P = [], La = [], U = [], I = [], M = stations.length;
    for (let i = 0; i <= per; i++) for (const x of stations) { const s = (c + i) * step; Road.pos(s, x, Road.groundY(s, x), q); P.push(q.x, q.y, q.z); La.push(Math.abs(x)); U.push(q.x, q.z); }
    for (let i = 0; i < per; i++) for (let k = 0; k < M - 1; k++) { if (stations[k] === -5.2) continue; const a = i * M + k, b = a + 1, d = a + M, e = d + 1; I.push(a, b, d, b, e, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('lat', new THREE.Float32BufferAttribute(La, 1)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; scene.add(m);
  }
  const far = new THREE.PlaneGeometry(9000, 9000, 60, 60).rotateX(-Math.PI / 2); far.setAttribute('lat', new THREE.Float32BufferAttribute(new Float32Array(far.attributes.position.count).fill(99), 1));
  const fm = new THREE.Mesh(far, mat); fm.position.set(0, -1.02, -1400); fm.receiveShadow = true; scene.add(fm);
}

function markings() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 2048; const g = c.getContext('2d'), r = rng(5), X = x => (x / 10.8 + 0.5) * 512;
  g.fillStyle = 'rgba(20,18,20,.5)'; for (const [x, y, w, h] of [[-3.4, 300, 1.8, 330], [1.2, 1250, 2.2, 260], [3.2, 80, 1.2, 190]]) { g.beginPath(); g.roundRect(X(x), y, w * 47, h, 12); g.fill(); }
  g.strokeStyle = 'rgba(12,10,12,.75)'; g.lineWidth = 3; for (let k = 0; k < 9; k++) { let x = r() * 512, y = r() * 1800; g.beginPath(); g.moveTo(x, y); for (let i = 0; i < 22; i++) { x += (r() - 0.5) * 26; y += r() * 26; g.lineTo(x, y); } g.stroke(); }
  g.fillStyle = 'rgba(16,14,16,.16)'; for (const x of [-3.5, -1.5, 1.5, 3.5]) g.fillRect(X(x) - 22, 0, 44, 2048);
  g.fillStyle = 'rgba(236,228,208,.86)'; for (let y = 60; y < 2048; y += 512) g.fillRect(X(0) - 4, y, 8, 250); for (const x of [-4.95, 4.95]) g.fillRect(X(x) - 3, 0, 6, 2048);
  g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(0,0,0,${r() * 0.6})`; g.fillRect(r() * 512, r() * 2048, 1 + r() * 7, 1 + r() * 5); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapT = THREE.RepeatWrapping; t.anisotropy = 12; return t;
}
export function makeRoad(scene) {
  const mat = new THREE.MeshStandardMaterial({ map: tex.road, normalMap: tex.roadN, roughnessMap: tex.roadR, roughness: 0.92, normalScale: new THREE.Vector2(1.3, 1.3), color: new THREE.Color(0.62, 0.6, 0.62) });
  const mk = new THREE.MeshStandardMaterial({ map: markings(), transparent: true, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false }), q = new THREE.Vector3();
  for (let c = -240; c < 3150; c += 120) {
    const P = [], U = [], V = [], I = [], xs = [-5.4, -5, -2.5, 0, 2.5, 5, 5.4], M = xs.length;
    for (let i = 0; i <= 40; i++) for (const x of xs) { const s = c + i * 3; Road.pos(s, x, Road.roadY(s) + 0.03 - Math.abs(x) * 0.012, q); P.push(q.x, q.y, q.z); U.push(x / 3.6, s / 3.6); V.push(x / 10.8 + 0.5, s / 43); }
    for (let i = 0; i < 40; i++) for (let k = 0; k < M - 1; k++) { const a = i * M + k; I.push(a, a + 1, a + M, a + 1, a + M + 1, a + M); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
    const g2 = g.clone(); g2.setAttribute('uv', new THREE.Float32BufferAttribute(V, 2));
    for (const [a, b] of [[g, mat], [g2, mk]]) { const m = new THREE.Mesh(a, b); m.receiveShadow = true; scene.add(m); }
  }
}

/* ---------- plants ---------- */
export function leafMat(map, { sway = 0.12, alpha = 0.42, glow = 0.75, color = 0xffffff, side = THREE.DoubleSide, clear = false } = {}) {
  const m = new THREE.MeshStandardMaterial({ map, alphaTest: alpha, side, roughness: 0.72, color });
  m.onBeforeCompile = sh => {
    sh.uniforms.tm = wind;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float tm;').replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 ip = instanceMatrix[3].xyz;
      #else
        vec3 ip = modelMatrix[3].xyz;
      #endif
      float hh = max(0.0, position.y); float ph = ip.x * 0.7 + ip.z * 0.4 + position.x * 0.8 + position.z;
      transformed.x += (sin(tm * 1.9 + ph) + 0.4 * sin(tm * 4.7 + ph * 2.0)) * ${sway.toFixed(3)} * min(1.0, hh * 0.4); transformed.z += cos(tm * 1.5 + ph) * ${(sway * 0.7).toFixed(3)} * min(1.0, hh * 0.4);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <alphatest_fragment>', `#include <alphatest_fragment>
        ${clear ? 'if (length(vViewPosition) < 5.0 + 9.0 * fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.99, 78.23))) * 43758.5)) discard;' : ''}`).replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n#ifdef DOUBLE_SIDED\n normal = normalize(vNormal);\n#endif')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor = vec3(0.008); material.specularF90 = 0.06;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec3 sv = normalize((viewMatrix * vec4(${v3(SUN)}, 0.0)).xyz); float back = pow(max(0.0, dot(normalize(-vViewPosition), sv)), 2.0) * 0.8 + 0.2;
        totalEmissiveRadiance += diffuseColor.rgb * vec3(1.25, 1.12, 0.42) * back * ${glow.toFixed(2)};`);
  };
  return m;
}
function tube(pts, radii, seg = 7, vs = 0.5) {
  const P = [], N = [], U = [], I = [], up = new THREE.Vector3(0.3, 0.1, 1).normalize(), t = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(); let len = 0;
  pts.forEach((p, i) => { t.subVectors(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)]).normalize(); a.crossVectors(up, t).normalize(); b.crossVectors(t, a); if (i) len += p.distanceTo(pts[i - 1]);
    for (let k = 0; k <= seg; k++) { const w = k / seg * Math.PI * 2, n = a.clone().multiplyScalar(Math.cos(w)).addScaledVector(b, Math.sin(w)); P.push(p.x + n.x * radii[i], p.y + n.y * radii[i], p.z + n.z * radii[i]); N.push(n.x, n.y, n.z); U.push(k / seg * 2, len * vs); }
    if (i) for (let k = 0; k < seg; k++) { const q = (i - 1) * (seg + 1) + k; I.push(q, q + 1, q + seg + 1, q + 1, q + seg + 2, q + seg + 1); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
}
const SPRIG = [[0.30, 0.55, 0.98, 0.99], [0.0, 0.30, 0.43, 0.70], [0.24, 0.0, 0.78, 0.42]];
function rainTree(seed, density = 1) {
  const r = rng(seed), wood = [], ends = [], V = (x, y, z) => new THREE.Vector3(x, y, z);
  const grow = (p, d, len, rad, lvl) => {
    const pts = [p.clone()], rs = [rad], n = lvl ? 4 : 5, q = p.clone(), dir = d.clone();
    for (let i = 1; i <= n; i++) { dir.x += (r() - 0.5) * 0.35; dir.z += (r() - 0.5) * 0.35; dir.y += lvl > 1 ? 0.02 : lvl ? 0.05 : 0.1; dir.normalize(); q.addScaledVector(dir, len / n); pts.push(q.clone()); rs.push(rad * (1 - 0.45 * i / n)); }
    wood.push(tube(pts, rs, lvl === 0 ? 11 : lvl === 1 ? 7 : 4, 0.35));
    if (lvl >= 2) ends.push(pts[2], pts[4]);
    if (lvl < 3) { const k = lvl === 0 ? 5 : 3, base = r() * 6.28; for (let i = 0; i < k; i++) { const a = base + i * 6.283 / k + (r() - 0.5) * 0.7, out = lvl === 0 ? 1.05 : 0.8; grow(q, V(dir.x * 0.4 + Math.cos(a) * out, 0.62 - lvl * 0.13 + r() * 0.25, dir.z * 0.4 + Math.sin(a) * out).normalize(), [0, 4.4, 3.2, 2.1][lvl + 1] * (0.8 + r() * 0.4), rs[n] * (lvl ? 0.62 : 0.66), lvl + 1); } }
  };
  grow(V(0, -0.5, 0), V((r() - 0.5) * 0.3, 1, (r() - 0.5) * 0.3).normalize(), 4.6, 0.55 + r() * 0.2, 0);
  const P = [], N = [], U = [], I = [], C = [], cen = V(0, 6, 0), m = new THREE.Matrix4(), e = new THREE.Euler(), n = V(), p = V();
  for (const end of ends) for (let k = 0; k < Math.round(9 * density); k++) {
    const o = V((r() - 0.5) * 3.2, (r() - 0.42) * 2.7, (r() - 0.5) * 3.2).add(end), sz = 0.85 + r() * 0.7, s = SPRIG[r() * 3 | 0], b = P.length / 3; e.set((r() - 0.5) * 1.7 - Math.PI / 2, r() * 6.28, (r() - 0.5) * 1.4, 'YXZ'); m.makeRotationFromEuler(e); n.subVectors(o, cen); n.y *= 1.3; n.normalize();
    const shade = 0.55 + 0.6 * Math.min(1, Math.max(0, (o.y - 5.5) / 5)) * (0.75 + r() * 0.4);
    for (const [x, y, u, w] of [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]]) { p.set(x * sz * 1.15, y * sz * 0.72, 0).applyMatrix4(m).add(o); P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); U.push(s[0] + (s[2] - s[0]) * u, s[1] + (s[3] - s[1]) * w); C.push(shade * 1.05, shade, shade * 0.8); }
    I.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I);
  return { wood: mergeGeometries(wood), leaves: g };
}
function frondTex(kind) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 512; const g = c.getContext('2d'), r = rng(kind.length);
  if (kind === 'banana') { const q = g.createLinearGradient(0, 0, 128, 0); q.addColorStop(0, '#6b8538'); q.addColorStop(0.48, '#879f4c'); q.addColorStop(0.5, '#cfdc8a'); q.addColorStop(0.52, '#879f4c'); q.addColorStop(1, '#667f34'); g.fillStyle = q; g.beginPath(); g.moveTo(64, 0); g.bezierCurveTo(140, 90, 132, 400, 70, 512); g.lineTo(58, 512); g.bezierCurveTo(-4, 400, -12, 90, 64, 0); g.fill(); g.strokeStyle = 'rgba(50,80,20,.35)'; for (let y = 20; y < 500; y += 7) { g.beginPath(); g.moveTo(64, y); g.lineTo(0, y - 16); g.moveTo(64, y); g.lineTo(128, y - 16); g.stroke(); } g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 9; i++) { const y = 60 + r() * 380, s = r() < 0.5 ? 0 : 128; g.beginPath(); g.moveTo(64 + (s - 64) * 0.2, y); g.lineTo(s, y - 26); g.lineTo(s, y - 16 + r() * 8); g.fill(); } }
  else for (let y = 500; y > 6; y -= 5.5) { const w = Math.min(1, (512 - y) / 60 + 0.25) * Math.min(1, y / 150 + 0.18) * 62; for (const s of [-1, 1]) { g.strokeStyle = `hsl(${70 + r() * 16},${30 + r() * 12}%,${24 + r() * 14}%)`; g.lineWidth = 3.4; g.beginPath(); g.moveTo(64, y); g.quadraticCurveTo(64 + s * w * 0.6, y - 12, 64 + s * w, y - 26 - r() * 10); g.stroke(); } g.fillStyle = '#a9a45a'; g.fillRect(62, y - 6, 4, 7); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
/* A drooping leaf strip folded slightly along its middle. */
function frond(len, wid, rise, droop, yaw, y0, fold = 0.25) {
  const P = [], N = [], U = [], I = [], n = 7, c = Math.cos(yaw), s = Math.sin(yaw);
  for (let i = 0; i <= n; i++) { const t = i / n, d = len * t * (1 - 0.12 * t), y = y0 + rise * t * len - droop * t * t * len; for (let k = -1; k <= 1; k++) { const x = k * wid / 2, yy = y - Math.abs(k) * wid * fold; P.push(c * d - s * x, yy, s * d + c * x); const nx = (-rise + 2 * droop * t) * 0.6; N.push(c * nx, 1, s * nx); U.push(k * 0.5 + 0.5, 0.02 + t * 0.97); } }
  for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) { const a = i * 3 + k; I.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
}
function palm(seed, h) {
  const r = rng(seed), pts = [], rs = [], lx = (r() - 0.5) * 2.2, lz = (r() - 0.5) * 2.2, f = []; for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(new THREE.Vector3(lx * t * t, h * t - 0.4, lz * t * t)); rs.push(0.24 - 0.09 * t + (i ? 0 : 0.1)); }
  for (let i = 0; i < 22; i++) { const t = i / 22; f.push(frond(2.7 + r() * 0.9, 1.15, 1.25 - t * 1.35, 0.75 + t * 0.35, i * 2.4 + r() * 0.3, 0).translate(lx, h - 0.45, lz)); }
  return { wood: tube(pts, rs, 8, 0.6), leaves: mergeGeometries(f) };
}
function banana(seed) { const r = rng(seed), f = [], w = []; for (let k = 0; k < 3; k++) { const ox = (r() - 0.5) * 1.8, oz = (r() - 0.5) * 1.8, h = 1.5 + r() * 1.1; w.push(tube([0, 0.5, 1].map(t => new THREE.Vector3(ox, h * t - 0.2, oz)), [0.17, 0.14, 0.09], 7)); for (let i = 0; i < 8; i++) f.push(frond(1.7 + r() * 0.7, 0.62, 1.5 - i * 0.14, 0.9 + r() * 0.4, i * 2.4 + r(), 0, 0.12).translate(ox, h - 0.3, oz)); } return { wood: mergeGeometries(w), leaves: mergeGeometries(f) }; }
function clump(boxes, w, h, n = 3) {
  const P = [], N = [], U = [], I = []; for (let i = 0; i < n; i++) { const a = i * Math.PI / n + 0.3, c = Math.cos(a) * w / 2, s = Math.sin(a) * w / 2, b = boxes[i % boxes.length], k = P.length / 3; for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { P.push(c * x, y * h - 0.04, s * x); N.push(0, 1, 0); U.push(x < 0 ? b[0] : b[2], y ? b[3] : b[1]); } I.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
}
/* Instances are split into stretches of road so off-screen ones are skipped. */
export function scatter(scene, geo, mat, items, { cast = true, receive = true, span = 160, near = null } = {}) {
  const bins = new Map(), o = new THREE.Object3D(), col = new THREE.Color(), out = []; for (const it of items) { const k = Math.floor(it.s / span); (bins.get(k) || bins.set(k, []).get(k)).push(it); }
  for (const [k, list] of bins) {
    const m = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((it, i) => { Road.pos(it.s, it.x, Road.groundY(it.s, it.x) + (it.y || 0), o.position); o.rotation.set(it.tilt || 0, it.r || 0, 0); const q = it.k || 1; o.scale.set(q, q * (it.ky || 1), q); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (it.c) m.setColorAt(i, col.setRGB(...it.c)); });
    m.castShadow = cast; m.receiveShadow = receive; m.computeBoundingSphere(); scene.add(m); out.push({ m, s: (k + 0.5) * span, near });
  } return out;
}
export function makePlants(scene, Q) {
  const r = rng(77), bark = new THREE.MeshStandardMaterial({ map: tex.bark, normalMap: tex.barkN, roughness: 0.95, color: new THREE.Color(1.1, 0.92, 0.78) }), palmBark = new THREE.MeshStandardMaterial({ map: tex.bark, normalMap: tex.barkN, roughness: 1, color: new THREE.Color(1.3, 1.15, 1) }), culls = [];
  const lm = leafMat(tex.leaf, { sway: 0.1, clear: true }); lm.vertexColors = true; const pm = leafMat(frondTex('palm'), { sway: 0.16, glow: 0.6, clear: true }), bm = leafMat(frondTex('banana'), { sway: 0.1, glow: 0.8 });
  const free = (s, x) => (s < Road.BORDER - 70 || s > Road.BORDER + 58 || Math.abs(x) > 24) && Math.abs(s - Road.GOAL) > 26 && s < 3050 && !(s > Road.TOWN && Math.abs(x) < 26);
  const add = (v, mat, w, items, near) => { const it = items.filter(i => free(i.s, i.x)); culls.push(...scatter(scene, v.wood, w, it, { near }), ...scatter(scene, v.leaves, mat, it, { near })); };
  /* the old rain trees that line Jashore Road */
  for (let v = 0; v < 3; v++) { const items = []; for (let s = -150 + v * 13; s < 3000; s += 39) for (const side of [-1, 1]) { const dense = s > Road.BORDER && s < Road.FIELDS; if (r() > (dense ? 0.86 : s < Road.BORDER ? 0.3 : 0.16)) continue; const k = 0.82 + r() * 0.42, t = 0.85 + r() * 0.3; items.push({ s: s + r() * 12, x: side * (8.8 + r() * 2.4), r: r() * 6.3, k, c: [t, t, t * 0.95] }); } add(rainTree(11 + v * 7, Q.leaf), lm, bark, items, 420); }
  /* the giants at the crossing, with bark from a photograph taken there */
  { const rb = new THREE.MeshStandardMaterial({ map: tex.barkP, normalMap: tex.barkN, roughness: 1, color: new THREE.Color(1.9, 1.7, 1.5) }); [[[-62, -11.5], [-41, 13.2], [31, -14]], [[-52, -9.6], [-30, 11.6], [46, 12.5], [-20, -14.5]], [[-24, 12.4], [21, 11.8], [50, -12]]].forEach((l, v) => { const t = rainTree(11 + v * 7, Q.leaf), it = l.map(([d, x], i) => ({ s: Road.BORDER + d, x, r: i * 2.1 + v, k: 1.28 + (i % 2) * 0.14, y: 0.6, c: [0.95, 0.97, 0.9] })); culls.push(...scatter(scene, t.wood, rb, it, { near: 420 }), ...scatter(scene, t.leaves, lm, it, { near: 420 })); }); }
  for (let v = 0; v < 3; v++) { const items = []; for (let s = -180; s < 3000; s += 34) for (const side of [-1, 1]) if (r() < 0.42) items.push({ s: s + r() * 30, x: side * (10 + Math.pow(r(), 1.5) * 55), r: r() * 6.3, k: 0.85 + r() * 0.4 }); add(palm(3 + v, 6.5 + v * 1.6), pm, palmBark, items, 420); }
  for (let v = 0; v < 2; v++) { const items = []; for (let s = -100; s < 2950; s += 21) for (const side of [-1, 1]) if (r() < 0.3) items.push({ s: s + r() * 20, x: side * (9.6 + r() * 12), r: r() * 6.3, k: 0.9 + r() * 0.5 }); add(banana(5 + v), bm, palmBark, items, 260); }
  /* distant groves that close off the horizon */
  const grove = []; for (let i = 0; i < Q.far; i++) { const s = -200 + r() * 3300, side = r() < 0.5 ? -1 : 1; grove.push({ s, x: side * (60 + r() * 14), r: r() * 6.3, k: 0.7 + r() * 0.7, y: -1.5, c: [0.8, 0.85, 0.8] }); }
  const far = rainTree(41, 0.45); culls.push(...scatter(scene, far.leaves, lm, grove, { cast: false, near: 700 }));
  const ring = new THREE.InstancedMesh(far.leaves, lm, Q.far >> 1), o = new THREE.Object3D(); for (let i = 0; i < Q.far >> 1; i++) { const side = i % 2 ? 1 : -1, s = r() * 3400 - 200; Road.pos(s, 0, 0, o.position); o.position.x += side * (130 + r() * 190); o.position.y = -3; o.rotation.y = r() * 6; o.scale.setScalar(0.9 + r() * 0.9); o.updateMatrix(); ring.setMatrixAt(i, o.matrix); ring.setColorAt(i, new THREE.Color(0.75, 0.85, 0.85)); } ring.frustumCulled = false; scene.add(ring);
  /* grass */
  const B = [[0.20, 0.115, 0.48, 0.25], [0.58, 0.14, 0.80, 0.24], [0.23, 0.01, 0.50, 0.115], [0.57, 0.01, 0.80, 0.115], [0.02, 0.01, 0.20, 0.13]], gm = leafMat(tex.blade, { sway: 0.13, alpha: 0.35, glow: 0.6 });
  for (let v = 0; v < 2; v++) { const items = [], g = clump(v ? [B[3], B[4], B[1]] : [B[0], B[1], B[2]], 1.5, 0.72); for (let i = 0; i < Q.grass; i++) { const s = -60 + r() * 2900, side = r() < 0.5 ? -1 : 1, d = Math.pow(r(), 1.7), x = side * (6.3 + d * 13), t = 0.8 + r() * 0.75; if (s > Road.BORDER - 67 && s < Road.BORDER + 55 && Math.abs(x) < 21) continue; if (s > Road.TOWN && Math.abs(x) < 16 && r() < 0.8) continue; items.push({ s, x, r: r() * 6.3, k: 0.5 + r() * 0.75, ky: 0.75 + r() * 0.8, c: [t * 1.12, t * 1.16, t * 0.62] }); } culls.push(...scatter(scene, g, gm, items, { cast: false, span: 60, near: Q.grassFar })); }
  /* crops standing in the fields: young rice, mustard, and Godkhali flowers */
  const crop = [], bloom = []; for (let i = 0; i < Q.grass * 0.9; i++) { const s = -60 + r() * 2900, side = r() < 0.5 ? -1 : 1, x = side * (16 + r() * 26); if (s > Road.TOWN) continue; const fl = s > Road.FIELDS; crop.push({ s, x, r: r() * 6.3, k: 0.4 + r() * 0.4, ky: 1.15, c: fl ? [0.8, 0.9, 0.5] : [1.0, 1.2, 0.6] }); }
  culls.push(...scatter(scene, clump([B[0], B[2], B[1]], 1.6, 0.7), gm, crop, { cast: false, span: 60, near: Q.grassFar * 1.3 }));
  for (let i = 0; i < Q.bloom; i++) { const s = Road.FIELDS + r() * (Road.TOWN - Road.FIELDS - 20), side = r() < 0.5 ? -1 : 1, d = Math.round((13 + Math.pow(r(), 1.4) * 30) / 0.8) * 0.8, pal = [[1.0, 0.42, 0.01], [0.75, 0.03, 0.05], [1.0, 0.68, 0.02], [0.9, 0.85, 0.8]][(Math.floor(s / 46) + (side > 0 ? 2 : 0) + Math.floor(d / 14)) & 3]; bloom.push({ s, x: side * d, y: 0.42 + r() * 0.18, r: r() * 6, k: 0.8 + r() * 0.8, c: pal }); }
  const bg = new THREE.IcosahedronGeometry(0.115, 0); bg.scale(1, 0.62, 1); culls.push(...scatter(scene, bg, new THREE.MeshStandardMaterial({ roughness: 0.8, emissive: 0x221100 }), bloom, { cast: false, span: 60, near: 170 }));
  return culls;
}
