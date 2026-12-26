/* The road is a curve measured in metres: s runs along it, x is metres right of the centre line. */
export const GOAL = 2500, HALF = 5.4, BORDER = 620, FIELDS = 1350, TOWN = 1980;
const S0 = -260, N = 3700;
const px = new Float32Array(N), pz = new Float32Array(N), hd = new Float32Array(N), py = new Float32Array(N);
const calm = s => Math.min(1, Math.max(0, (s + 20) / 160)) * (1 - Math.exp(-Math.pow((s - BORDER) / 90, 2)) * 0.85) * (1 - Math.min(1, Math.max(0, (s - GOAL + 180) / 160)) * 0.8);
for (let i = 1; i < N; i++) {
  const s = S0 + i, c = calm(s);
  hd[i] = hd[i - 1] + c * (0.0052 * Math.sin(s * 0.0151) + 0.0034 * Math.sin(s * 0.0333 + 1.2) + 0.0009 * Math.sin(s * 0.071)) - hd[i - 1] * 0.0011;
  px[i] = px[i - 1] + Math.sin(hd[i]); pz[i] = pz[i - 1] - Math.cos(hd[i]);
  py[i] = 1.1 + 0.9 * Math.sin(s * 0.011) + 0.5 * Math.sin(s * 0.027 + 2);
}
const at = (a, s) => { const f = Math.min(N - 1.001, Math.max(0, s - S0)), i = f | 0; return a[i] + (a[i + 1] - a[i]) * (f - i); };
export const heading = s => at(hd, s);
export const kappa = s => (at(hd, s + 2) - at(hd, s - 2)) / 4;
export const roadY = s => at(py, s);
export const slope = s => (at(py, s + 3) - at(py, s - 3)) / 6;
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/* Ground height: flat shoulder, then down the bank to the paddies. */
export function groundY(s, x) {
  const a = Math.abs(x), y = roadY(s);
  if (a <= HALF) return y;
  return y - smooth(HALF, 7.6, a) * 0.12 - smooth(7.6, 15, a) * (y + 0.95);
}
export function pos(s, x, y, out) {
  const h = heading(s); out.x = at(px, s) + Math.cos(h) * x; out.z = at(pz, s) + Math.sin(h) * x; out.y = y; return out;
}
export function put(o, s, x, lift = 0, yaw = 0) {
  pos(s, x, (Math.abs(x) > HALF ? groundY(s, x) : roadY(s)) + lift, o.position); o.rotation.set(0, -heading(s) + yaw, 0); return o;
}
export const zAt = s => at(pz, s), xAt = s => at(px, s);
