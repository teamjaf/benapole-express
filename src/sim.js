/* Rules of the chase. No drawing here, so it can be tested in Node.
   s = metres along the road, x = metres right of centre. side: +1 Janata drive ahead, -1 they chase from behind. */
import { GOAL, BORDER, kappa } from './road.js';
export const C = { EGG: 0.38, MISHTI: 0.95, SHIELD: 9, SHIELD_T: 2.3, CHAPPAL: 4, CHOP_T: 3.2, GAP: 0 };
export const DMG = { egg: 7, chappal: 11, cow: 13, goat: 7, cng: 12, rickshaw: 10, truck: 17, bus: 18, pothole: 6, michil: 20 };
export const BOX = { cow: [0.75, 1.2], goat: [0.4, 0.6], cng: [0.75, 1.4], rickshaw: [0.65, 1.3], truck: [1.2, 3.6], bus: [1.25, 5], pothole: [0.7, 0.7] };
const LEVELS = [{ react: 0.36, err: 0.3, fire: 2.5, aim: 1.7, see: 32 }, { react: 0.22, err: 0.12, fire: 1.75, aim: 1.0, see: 44 }, { react: 0.12, err: 0.03, fire: 1.05, aim: 0.55, see: 60 }];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
function rng(a) { return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export class Sim {
  constructor({ seed = 1, side = 1, ai = {}, start = 0 } = {}) {
    this.r = rng(seed); this.side = side; this.t = 0; this.v = 12; this.slow = 1; this.id = 0; this.winner = null; this.crossed = start > BORDER; this.ev = [];
    this.h = { s: start, x: -1.5, vx: 0, steer: 0, hp: 100, power: 25, a: 0, b: 0, shield: 0, chop: 0, inv: 0, y: 0 };
    this.j = { s: start + side * 20, gap: 20, x: 1.5, vx: 0, steer: 0, power: 15, a: 0, b: 0, stun: 0, inv: 0 };
    const lv = l => l == null ? null : { ...LEVELS[l], think: 0, want: 0, act: {} }; this.ai = { h: lv(ai.h), j: lv(ai.j) };
    this.obs = []; this.shots = []; this.picks = []; this.michil = null; this.nextObs = start + 60; this.nextPick = start + 130;
    this.st = { thrown: 0, hit: 0, mishti: 0, bumps: 0, tea: 0, near: 0, stuns: 0 };
  }
  get progress() { return clamp(this.h.s / GOAL, 0, 1); }
  emit(type, o) { this.ev.push({ type, ...o }); }
  drain() { const e = this.ev; this.ev = []; return e; }
  step(dt, input = {}) {
    if (this.winner) return; this.t += dt; const { h, j } = this;
    const ih = this.ai.h ? this.thinkH(dt) : input.h || {}, ij = this.ai.j ? this.thinkJ(dt) : input.j || {};
    this.slow = Math.min(1, this.slow + dt * 0.55); const off = Math.abs(h.x) > 4.6 && h.chop <= 0;
    this.v += ((23 + 6 * this.progress) * this.slow * (h.chop > 0 ? 1.5 : 1) * (off ? 0.82 : 1) - this.v) * Math.min(1, dt * 2.4); h.s += this.v * dt;
    for (const q of [h, j]) { q.a = Math.max(0, q.a - dt); q.b = Math.max(0, q.b - dt); q.inv = Math.max(0, q.inv - dt); q.power = Math.min(100, q.power + dt * 3.2); }
    const was = h.chop > 0; h.shield = Math.max(0, h.shield - dt); h.chop = Math.max(0, h.chop - dt); if (was && h.chop === 0) { h.inv = 1; this.emit('land', {}); }
    j.stun = Math.max(0, j.stun - dt); this.drive(h, ih, dt, 1); this.drive(j, j.stun > 0 ? {} : ij, dt, 1.08);
    const gapWant = j.stun > 0 ? (this.side > 0 ? 15 : 28) : clamp((this.side > 0 ? 21 : 17) - (ij.gas || 0) * 5, 12, 30); j.gap += (gapWant - j.gap) * Math.min(1, dt * 0.9); j.s = h.s + this.side * j.gap;
    h.y += ((h.chop > 0 ? 5.2 * Math.min(1, h.chop * 1.6) : 0) - h.y) * Math.min(1, dt * 4);
    if (ih.a && h.a <= 0) { h.a = C.MISHTI; this.st.mishti++; this.shoot('mishti', h, j, 0.62); }
    if (ih.b && h.b <= 0) { h.b = C.SHIELD; h.shield = C.SHIELD_T; this.emit('shield', {}); }
    if (ih.c && h.power >= 100 && h.chop <= 0) { h.power = 0; h.chop = C.CHOP_T; this.emit('chopper', {}); }
    if (j.stun <= 0) {
      if (ij.a && j.a <= 0) { j.a = C.EGG; this.st.thrown++; this.shoot('egg', j, h, 0.85); }
      if (ij.b && j.b <= 0) { j.b = C.CHAPPAL; this.shoot('chappal', j, h, 1.15); }
      if (ij.c && j.power >= 100 && h.s < GOAL - 190) { j.power = 0; const s = h.s + 150; this.michil = { s, gap: (this.r() - 0.5) * 6, done: false, seed: this.r() }; this.obs = this.obs.filter(o => Math.abs(o.s - s) > 26); this.nextObs = Math.max(this.nextObs, s + 26); this.emit('michil', {}); }
    }
    this.spawn(); this.hits(dt);
    if (!this.crossed && h.s >= BORDER) { this.crossed = true; this.emit('border', {}); }
    if (h.hp <= 0) { h.hp = 0; this.winner = 'j'; this.emit('win', { who: 'j' }); } else if (h.s >= GOAL) { this.winner = 'h'; this.emit('win', { who: 'h' }); }
  }
  drive(q, i, dt, k) {
    q.steer += (clamp(i.steer || 0, -1, 1) - q.steer) * Math.min(1, dt * 9);
    const drift = q === this.h && this.h.chop > 0 ? 0 : -kappa(q.s) * this.v * this.v * 0.19;
    q.vx += (q.steer * 7.4 * k + drift - q.vx) * Math.min(1, dt * 6.5); q.x += q.vx * dt; if (Math.abs(q.x) > 5) { q.x = clamp(q.x, -5, 5); q.vx *= 0.3; }
  }
  /* Players get a little aim help; the computer aims with some error. */
  shoot(kind, a, b, T) {
    const ai = a === this.h ? this.ai.h : this.ai.j; let tx = ai ? b.x + b.vx * T * 0.5 + (this.r() - 0.5) * 2 * ai.aim : a.x + clamp(b.x + b.vx * T * 0.45 - a.x, -1.9, 1.9);
    this.shots.push({ id: ++this.id, kind, by: a === this.h ? 'h' : 'j', u: 0, T, x0: a.x, tx: clamp(tx, -5, 5), s: a.s, x: a.x, y: 2.4, off: 0 }); this.emit('throw', { kind });
  }
  spawn() {
    const h = this.h, ahead = h.s + 210;
    while (this.nextObs < ahead) {
      const s = this.nextObs; this.nextObs += (34 - 11 * this.progress) * (0.7 + this.r() * 0.6); if (s > GOAL - 45 || Math.abs(s - BORDER) < 30) continue;
      const k = ['cng', 'rickshaw', 'truck', 'cow', 'cow', 'goat', 'bus', 'pothole', 'cng', 'rickshaw'][this.r() * 10 | 0], o = { id: ++this.id, kind: k, s, x: 0, v: 0, vx: 0, dir: 1, seed: this.r(), hit: 0, jh: 0 };
      if (k === 'cow') { o.x = (this.r() - 0.5) * 8; o.vx = (this.r() - 0.5) * 0.5; } else if (k === 'goat') { o.x = (this.r() < 0.5 ? -1 : 1) * 5.5; o.vx = -Math.sign(o.x) * (0.7 + this.r()); } else if (k === 'pothole') o.x = (this.r() - 0.5) * 8;
      else { const on = this.r() < 0.45; o.dir = on ? -1 : 1; o.x = (on ? 1 : -1) * (2.7 + this.r() * 0.9); o.v = o.dir * { cng: 10, rickshaw: 4, truck: on ? 8 : 13, bus: on ? 9 : 14 }[k]; if (on) o.s += 45; }
      this.obs.push(o);
    }
    if (this.nextPick < ahead) { const s = this.nextPick; this.nextPick += 120 + this.r() * 70; if (s < GOAL - 60) this.picks.push({ id: ++this.id, kind: this.r() < 0.45 ? 'tea' : 'flower', s, x: (this.r() - 0.5) * 7 }); }
  }
  hurt(kind, o = {}) { this.h.hp -= DMG[kind]; this.emit('hurt', { kind, ...o }); }
  stun(kind) { const j = this.j; if (j.stun > 0 || j.inv > 0) return false; j.stun = 1.25; j.inv = 2.6; this.st.stuns++; this.emit('stun', { kind }); return true; }
  hits(dt) {
    const { h, j } = this, air = h.chop > 0 || h.y > 1.6;
    for (const o of this.obs) {
      o.s += o.v * dt; o.x += o.vx * dt; if (o.kind === 'goat' && Math.abs(o.x) > 6) o.vx = 0; const [w, l] = BOX[o.kind];
      if (!o.hit && !air && h.inv <= 0 && Math.abs(o.x - h.x) < w + 0.95 && Math.abs(o.s - h.s) < l + 2.7) { o.hit = 1; h.inv = 1.1; this.slow = 0.42; h.vx += Math.sign(h.x - o.x || 1) * 5; o.vx = Math.sign(o.x - h.x || 1) * (o.kind === 'cow' || o.kind === 'pothole' ? 0 : 1.6); this.st.bumps++; this.hurt(o.kind, { s: o.s, x: o.x }); }
      else if (!o.hit && !o.near && !air && o.kind !== 'pothole' && o.s < h.s) { o.near = 1; if (Math.abs(o.x - h.x) < w + 1.75) { this.st.near++; h.power = Math.min(100, h.power + 6); this.emit('near', { kind: o.kind }); } }
      if (!o.jh && Math.abs(o.x - j.x) < w + 0.8 && Math.abs(o.s - j.s) < l + 2) { o.jh = 1; if (this.stun(o.kind)) j.vx += Math.sign(j.x - o.x || 1) * 4; }
    }
    const m = this.michil; if (m && !m.done && h.s > m.s - 2.5) { m.done = true; if (!air && Math.abs(h.x - m.gap) > 1.15) { this.slow = 0.3; h.inv = 1.2; this.hurt('michil', { s: m.s, x: h.x }); } else this.emit('through', {}); }
    if (m && m.s < Math.min(h.s, j.s) - 30) this.michil = null;
    for (const p of this.picks) for (const q of [h, j]) if (!p.gone && !(q === h ? air : j.stun > 0) && Math.abs(p.s - q.s) < 2.4 && Math.abs(p.x - q.x) < 1.6) { p.gone = 1; const who = q === h ? 'h' : 'j'; if (p.kind === 'tea' && q === h) { h.hp = Math.min(100, h.hp + 12); this.st.tea++; } else q.power = Math.min(100, q.power + 25); this.emit('pick', { kind: p.kind, who }); }
    for (const t of this.shots) {
      t.u += dt / t.T; const a = t.by === 'h' ? h : j, b = t.by === 'h' ? j : h, u = t.u; t.s = a.s + (b.s - a.s) * u; if (t.kind === 'chappal') t.tx += clamp(h.x - t.tx, -1.7 * dt, 1.7 * dt); t.x = t.x0 + (t.tx - t.x0) * u; t.y = 2.4 + (1.6 - 2.4) * u + 4 * (t.kind === 'chappal' ? 2.2 : 1.3) * u * (1 - u);
      for (const o of this.obs) if (!t.gone && u > 0.12 && u < 0.9 && t.kind !== 'chappal' && ['truck', 'bus', 'cow', 'cng', 'rickshaw'].includes(o.kind) && Math.abs(o.x - t.x) < BOX[o.kind][0] && Math.abs(o.s - t.s) < BOX[o.kind][1] && t.y < { truck: 3, bus: 3.1, cow: 1.5, cng: 1.8, rickshaw: 2 }[o.kind]) { t.gone = 1; this.emit('splat', { kind: t.kind, on: o.kind, s: t.s, x: t.x, y: t.y }); }
      if (!t.gone && t.by === 'h') for (const e of this.shots) if (!e.gone && !t.gone && e.by === 'j' && Math.abs(e.s - t.s) < 1.6 && Math.abs(e.x - t.x) < 0.75) { e.gone = t.gone = 1; h.power = Math.min(100, h.power + 5); this.emit('clash', { s: t.s, x: t.x, y: t.y }); }
      if (t.gone || u < 1) continue; t.gone = 1;
      if (t.by === 'h') { if (Math.abs(t.tx - j.x) < 1.3 && this.stun(t.kind)) h.power = Math.min(100, h.power + 10); else this.emit('splat', { kind: t.kind, on: 'road', s: j.s, x: t.tx, y: 0.1 }); }
      else if (air || Math.abs(t.tx - h.x) > 1.5) this.emit('splat', { kind: t.kind, on: 'road', s: h.s, x: t.tx, y: 0.1 });
      else if (h.shield > 0) { this.emit('reflect', {}); this.add = { id: ++this.id, kind: 'egg', by: 'h', u: 0, T: 0.55, x0: h.x, tx: j.x, s: h.s, x: h.x, y: 2.4 }; }
      else { if (t.kind === 'egg') this.st.hit++; j.power = Math.min(100, j.power + 6); this.hurt(t.kind, { s: h.s, x: h.x }); }
    }
    if (this.add) { this.shots.push(this.add); this.add = null; } const back = Math.min(h.s, j.s) - 25;
    this.obs = this.obs.filter(o => o.s > back); this.picks = this.picks.filter(p => !p.gone && p.s > back); this.shots = this.shots.filter(t => !t.gone);
  }
  risk(x, q, see, shots) {
    let c = 0; for (const o of this.obs) { if (o.hit && q === this.h) continue; const ds = o.s - q.s, cl = this.v - o.v, [w, l] = BOX[o.kind]; if (ds < -l - 3 || ds > see * (o.v < 0 ? 1.35 : 1)) continue; const eta = Math.max(0, (ds - l - 2.5) / Math.max(4, cl)), d = Math.abs(o.x + o.vx * eta - x) - w - 1.25; if (d < 0.5) c += DMG[o.kind] * (1.4 - Math.min(1.2, eta)) * Math.min(1, 0.6 - d); }
    if (shots) { for (const t of this.shots) if (t.by === 'j' && t.u > 0.42) { const d = Math.abs(t.tx - x) - 1.6; if (d < 0) c += DMG[t.kind] * -d * 1.1; } const m = this.michil; if (m && !m.done && m.s - q.s < 110) c += Math.max(0, Math.abs(x - m.gap) - 0.6) * 9; } return c;
  }
  choose(q, A, extra, shots) { let best = q.x, bv = 1e9; for (let x = -4.2; x <= 4.21; x += 0.6) { let c = this.risk(x, q, A.see, shots) + extra(x) + Math.abs(x - q.x) * 0.55; const mid = (x + q.x) / 2; c += this.risk(mid, q, 11, false) * 0.5; if (c < bv) { bv = c; best = x; } } return best; }
  pilot(q, A, dt) { return clamp((A.want - q.x) * 1.5 - q.vx * 0.16 + kappa(q.s) * this.v * this.v * 0.04, -1, 1); }
  thinkH(dt) {
    const A = this.ai.h, h = this.h; A.think -= dt; A.act = {};
    if (A.think <= 0) { A.think = A.react * (0.7 + this.r() * 0.6); if (this.r() > A.err) A.want = this.choose(h, A, x => -this.picks.reduce((c, p) => c + (p.s > h.s && p.s < h.s + 55 && Math.abs(p.x - x) < 1 ? 4 : 0), 0) + Math.abs(x) * 0.2, true);
      const inc = this.shots.some(t => t.by === 'j' && t.u > 0.3 && Math.abs(t.tx - h.x) < 1.5), here = this.risk(h.x, h, 24, true); A.act = { a: inc ? this.r() < 0.5 : Math.abs(this.j.x - h.x) < 3 && this.r() < 0.35 / A.fire, b: inc && this.r() < 0.45, c: here > 9 || this.r() < 0.04 }; }
    return { steer: this.pilot(h, A, dt), ...A.act };
  }
  thinkJ(dt) {
    const A = this.ai.j, j = this.j, h = this.h; A.think -= dt; A.act = {};
    if (A.think <= 0) { A.think = A.react * (0.7 + this.r() * 0.6); if (this.r() > A.err) A.want = this.choose(j, A, x => Math.abs(x - h.x) * 0.5, false); A.act = { a: this.r() < 0.62 * A.react / 0.22 / A.fire, b: this.r() < 0.1 * A.react / 0.22 / A.fire, c: this.r() < 0.12 }; }
    return { steer: this.pilot(j, A, dt), gas: 0, ...A.act };
  }
}
