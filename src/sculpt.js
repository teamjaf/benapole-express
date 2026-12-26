/* Turns a list of soft blobs into one smooth mesh (signed distance + surface nets). */
import * as THREE from 'three';
export const cap = (a, b, r1, r2, c) => ({ t: 0, a, b, r1, r2: r2 ?? r1, c });
export const ell = (p, r, c, rz = 0, rx = 0) => ({ t: 1, p, r, c, rz, rx });
function dist(q, x, y, z) {
  if (q.t === 0) { const [ax, ay, az] = q.a, bx = q.b[0] - ax, by = q.b[1] - ay, bz = q.b[2] - az, px = x - ax, py = y - ay, pz = z - az, h = Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz + 1e-9))); return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - (q.r1 + (q.r2 - q.r1) * h); }
  let px = x - q.p[0], py = y - q.p[1], pz = z - q.p[2]; if (q.rz) { const c = Math.cos(q.rz), s = Math.sin(q.rz); [px, py] = [c * px + s * py, c * py - s * px]; } if (q.rx) { const c = Math.cos(q.rx), s = Math.sin(q.rx); [py, pz] = [c * py + s * pz, c * pz - s * py]; }
  const [a, b, c] = q.r, k0 = Math.hypot(px / a, py / b, pz / c), k1 = Math.hypot(px / (a * a), py / (b * b), pz / (c * c)); return k1 < 1e-6 ? -Math.min(a, b, c) : k0 * (k0 - 1) / k1;
}
export const detail = { k: 1 };
export function sculpt(prims, { res = 0.03, k = 0.04, paint } = {}) {
  res *= detail.k;
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const q of prims) { const pts = q.t ? [[q.p, Math.max(...q.r)]] : [[q.a, q.r1], [q.b, q.r2]]; for (const [p, r] of pts) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i] - r); hi[i] = Math.max(hi[i], p[i] + r); } q.col = new THREE.Color(q.c); }
  const n = lo.map((v, i) => Math.ceil((hi[i] - v + res * 5) / res) + 1), o = lo.map(v => v - res * 2.5), F = new Float32Array(n[0] * n[1] * n[2]);
  const f = (x, y, z) => { let d = 1e9; for (const q of prims) { const e = dist(q, x, y, z), h = Math.max(0, k - Math.abs(d - e)) / k; d = Math.min(d, e) - h * h * k * 0.25; } return d; };
  const X = 1, Y = n[0], Z = n[0] * n[1]; let p = 0; for (let c = 0; c < n[2]; c++) for (let b = 0; b < n[1]; b++) for (let a = 0; a < n[0]; a++) F[p++] = f(o[0] + a * res, o[1] + b * res, o[2] + c * res);
  const id = new Int32Array(F.length).fill(-1), P = [], N = [], C = [], I = [], cor = [0, X, Y, X + Y, Z, X + Z, Y + Z, X + Y + Z], ed = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]], col = new THREE.Color();
  for (let c = 0; c < n[2] - 1; c++) for (let b = 0; b < n[1] - 1; b++) for (let a = 0; a < n[0] - 1; a++) {
    const i = a + b * Y + c * Z; let m = 0; for (let q = 0; q < 8; q++) if (F[i + cor[q]] < 0) m |= 1 << q; if (!m || m === 255) continue;
    let sx = 0, sy = 0, sz = 0, w = 0; for (const [u, v] of ed) { const fu = F[i + cor[u]], fv = F[i + cor[v]]; if (fu < 0 === fv < 0) continue; const t = fu / (fu - fv); sx += (u & 1) + ((v & 1) - (u & 1)) * t; sy += (u >> 1 & 1) + ((v >> 1 & 1) - (u >> 1 & 1)) * t; sz += (u >> 2) + ((v >> 2) - (u >> 2)) * t; w++; }
    const x = o[0] + (a + sx / w) * res, y = o[1] + (b + sy / w) * res, z = o[2] + (c + sz / w) * res, e = res * 0.5; id[i] = P.length / 3; P.push(x, y, z); let nx = f(x + e, y, z) - f(x - e, y, z), ny = f(x, y + e, z) - f(x, y - e, z), nz = f(x, y, z + e) - f(x, y, z - e), l = Math.hypot(nx, ny, nz) || 1; N.push(nx / l, ny / l, nz / l);
    let bd = 1e9, bq = prims[0]; for (const q of prims) { const d = dist(q, x, y, z); if (d < bd) { bd = d; bq = q; } } col.copy(bq.col); if (paint) paint(col, bq, x, y, z); C.push(col.r, col.g, col.b);
  }
  for (let c = 1; c < n[2] - 1; c++) for (let b = 1; b < n[1] - 1; b++) for (let a = 1; a < n[0] - 1; a++) {
    const i = a + b * Y + c * Z, s = F[i] < 0; for (const [d, u, v] of [[X, Y, Z], [Y, Z, X], [Z, X, Y]]) { if (F[i + d] < 0 === s) continue; const q = [id[i], id[i - u], id[i - u - v], id[i - v]]; if (s) I.push(q[0], q[1], q[2], q[0], q[2], q[3]); else I.push(q[0], q[2], q[1], q[0], q[3], q[2]); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return g;
}
