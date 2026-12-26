/* Game rules only: no drawing, no sound, no DOM. Runs in the browser and in Node. */
(function (root) {
  const LANES = [425, 475, 525, 575];
  const C = {
    W: 1280, HX: 250, JX: 985, GOAL: 29000, BORDER: 0.25,
    EGG_CD: 0.36, CHAPPAL_CD: 3.5, MISHTI_CD: 1.1, SHIELD_CD: 9, SHIELD_T: 2.2, CHOPPER_T: 2.8,
  };
  const DMG = { egg: 10, chappal: 14, cow: 13, goat: 8, cng: 13, rickshaw: 11, truck: 16, pothole: 7, michil: 20 };
  const OWN_SPEED = { cow: 25, goat: -30, cng: 120, rickshaw: 70, truck: 90, pothole: 0, michil: 40 };
  const HALF = { cow: 48, goat: 30, cng: 52, rickshaw: 58, truck: 92, pothole: 34, michil: 46 };
  const LEVELS = [
    { react: 0.42, err: 0.3, fire: 2.0 },
    { react: 0.26, err: 0.13, fire: 1.35 },
    { react: 0.15, err: 0.04, fire: 1.0 },
  ];

  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  class Sim {
    /* ai: {h: level|null, j: level|null}; null means a person is playing that side */
    constructor({ seed = Date.now(), ai = {} } = {}) {
      this.r = rng(seed);
      this.t = 0; this.dist = 0; this.speed = 0; this.slow = 1;
      this.h = { x: C.HX, lane: 1, y: LANES[1], hp: 100, power: 20, cdA: 0, cdB: 0, shield: 0, chop: 0, inv: 0 };
      this.j = { x: C.JX, lane: 2, y: LANES[2], power: 10, cdA: 0, cdB: 0, stun: 0, inv: 0 };
      this.ai = {
        h: ai.h == null ? null : { ...LEVELS[ai.h], think: 0 },
        j: ai.j == null ? null : { ...LEVELS[ai.j], think: 0 },
      };
      this.obs = []; this.shots = []; this.picks = []; this.warns = [];
      this.nextObs = 2.2; this.nextPick = 5;
      this.crossed = false; this.winner = null;
      this.stats = { eggsThrown: 0, eggsHit: 0, mishti: 0, stuns: 0, bumps: 0, tea: 0, michil: 0, chopper: 0 };
      this.events = []; this.id = 0;
    }
    get progress() { return Math.min(1, this.dist / C.GOAL); }
    emit(type, data) { this.events.push({ type, ...data }); }
    drain() { const e = this.events; this.events = []; return e; }

    step(dt, input = {}) {
      if (this.winner) return;
      this.t += dt;
      const { h, j } = this;
      const ih = this.ai.h ? this.thinkH(dt) : input.h || {};
      const ij = this.ai.j ? this.thinkJ(dt) : input.j || {};

      this.slow = Math.min(1, this.slow + dt * 0.7);
      const target = (330 + 70 * this.progress) * this.slow * (h.chop > 0 ? 1.75 : 1);
      this.speed += (target - this.speed) * Math.min(1, dt * 5);
      this.dist += this.speed * dt;

      for (const s of [h, j]) {
        s.cdA = Math.max(0, s.cdA - dt); s.cdB = Math.max(0, s.cdB - dt); s.inv = Math.max(0, s.inv - dt);
        s.power = Math.min(100, s.power + dt * 3);
      }
      const wasChop = h.chop > 0;
      h.shield = Math.max(0, h.shield - dt);
      h.chop = Math.max(0, h.chop - dt);
      if (wasChop && h.chop === 0) { h.inv = 0.8; this.emit('land', { x: h.x, y: h.y }); }
      j.stun = Math.max(0, j.stun - dt);

      this.move(h, ih, 'h');
      if (j.stun <= 0) this.move(j, ij, 'j');
      for (const s of [h, j]) {
        const d = LANES[s.lane] - s.y;
        s.y += Math.sign(d) * Math.min(Math.abs(d), 340 * dt);
      }

      if (ih.a && h.cdA <= 0) {
        h.cdA = C.MISHTI_CD; this.stats.mishti++;
        this.shots.push({ id: ++this.id, kind: 'mishti', x: h.x + 60, y: h.y, vx: 640, side: 'h' });
        this.emit('throwMishti', { x: h.x, y: h.y });
      }
      if (ih.b && h.cdB <= 0) { h.cdB = C.SHIELD_CD; h.shield = C.SHIELD_T; this.emit('shield', { x: h.x, y: h.y }); }
      if (ih.c && h.power >= 100 && h.chop <= 0) {
        h.power = 0; h.chop = C.CHOPPER_T; this.stats.chopper++;
        this.emit('chopper', { x: h.x, y: h.y });
      }
      if (j.stun <= 0) {
        if (ij.a && j.cdA <= 0) {
          j.cdA = C.EGG_CD; this.stats.eggsThrown++;
          this.shots.push({ id: ++this.id, kind: 'egg', x: j.x - 80, y: j.y, vx: -599, side: 'j' });
          this.emit('throwEgg', { x: j.x, y: j.y });
        }
        if (ij.b && j.cdB <= 0) {
          j.cdB = C.CHAPPAL_CD;
          this.shots.push({ id: ++this.id, kind: 'chappal', x: j.x - 80, y: j.y, vx: -430, side: 'j' });
          this.emit('throwChappal', { x: j.x, y: j.y });
        }
        if (ij.c && j.power >= 100) {
          j.power = 0; this.stats.michil++;
          const gap = Math.floor(this.r() * 4);
          this.obs = this.obs.filter(o => o.x < C.JX);
          this.warns = [];
          this.nextObs = Math.max(this.nextObs, 2.4);
          LANES.forEach((y, lane) => { if (lane !== gap) this.addObs('michil', lane, 1390); });
          this.emit('michil', { x: 1100, y: 420 });
        }
      }

      this.spawn(dt);
      this.collide(dt);

      if (!this.crossed && this.progress >= C.BORDER) { this.crossed = true; this.emit('border', {}); }
      if (h.hp <= 0) { h.hp = 0; this.winner = 'j'; this.emit('win', { winner: 'j' }); }
      else if (this.dist >= C.GOAL) { this.winner = 'h'; this.emit('win', { winner: 'h' }); }
    }

    move(s, i, who) {
      const d = (i.down ? 1 : 0) - (i.up ? 1 : 0);
      if (!d) return;
      const l = Math.max(0, Math.min(3, s.lane + d));
      if (l !== s.lane) { s.lane = l; this.emit('lane', { who }); }
    }
    addObs(kind, lane, x) {
      this.obs.push({ id: ++this.id, kind, lane, x, y: LANES[lane], hw: HALF[kind], v: OWN_SPEED[kind], hit: false, jhit: false, seed: this.r() });
    }
    spawn(dt) {
      this.nextObs -= dt; this.nextPick -= dt;
      if (this.nextObs <= 0) {
        this.nextObs = (1.75 - 0.7 * this.progress) * (0.75 + this.r() * 0.5);
        const kinds = ['cow', 'cow', 'goat', 'cng', 'rickshaw', 'truck', 'pothole', 'goat'];
        this.warns.push({ t: 0.8, lane: Math.floor(this.r() * 4), kind: kinds[Math.floor(this.r() * kinds.length)] });
      }
      for (const w of this.warns) { w.t -= dt; if (w.t <= 0) this.addObs(w.kind, w.lane, 1400); }
      this.warns = this.warns.filter(w => w.t > 0);
      if (this.nextPick <= 0) {
        this.nextPick = 5 + this.r() * 3;
        const lane = Math.floor(this.r() * 4);
        this.picks.push({ id: ++this.id, kind: this.r() < 0.45 ? 'tea' : 'flower', lane, x: 1360, y: LANES[lane] });
      }
    }
    hurt(kind, x, y) {
      const h = this.h;
      h.hp -= DMG[kind];
      this.emit('hurt', { kind, x, y, dmg: DMG[kind] });
    }
    stunJ(kind) {
      const j = this.j;
      if (j.inv > 0 || j.stun > 0) return false;
      j.stun = 1.1; j.inv = 2.2; this.stats.stuns++;
      this.emit('stun', { kind, x: j.x, y: j.y });
      return true;
    }
    collide(dt) {
      const { h, j } = this;
      const air = h.chop > 0;
      for (const o of this.obs) {
        o.x -= (this.speed - o.v) * dt;
        const bump = (s, reach) => Math.abs(o.x - s.x) < o.hw + reach && Math.abs(o.y - s.y) < 24;
        if (!o.hit && !air && h.inv <= 0 && bump(h, 62)) {
          o.hit = true; h.inv = 0.9; this.slow = 0.45; this.stats.bumps++;
          this.hurt(o.kind, o.x, o.y);
        }
        if (o.kind !== 'michil' && !o.jhit && bump(j, 60)) { o.jhit = true; this.stunJ(o.kind); }
      }
      for (const p of this.picks) {
        p.x -= this.speed * dt;
        for (const s of [j, h]) {
          if (p.gone || (s === h && air) || (s === j && j.stun > 0)) continue;
          if (Math.abs(p.x - s.x) < 72 && Math.abs(p.y - s.y) < 24) {
            p.gone = true;
            if (p.kind === 'tea' && s === h) { h.hp = Math.min(100, h.hp + 8); this.stats.tea++; }
            else s.power = Math.min(100, s.power + 25);
            this.emit('pick', { kind: p.kind, who: s === h ? 'h' : 'j', x: s.x, y: s.y });
          }
        }
      }
      for (const s of this.shots) {
        s.x += s.vx * dt;
        if (s.kind === 'chappal') { const d = h.y - s.y; s.y += Math.sign(d) * Math.min(Math.abs(d), 75 * dt); }
        for (const o of this.obs) {
          if (s.gone || o.kind === 'pothole' || o.gone || s.kind === 'chappal') continue;
          if (o.kind === 'michil' && s.side === 'j') continue;
          if (Math.abs(o.x - s.x) < o.hw * 0.7 && Math.abs(o.y - s.y) < 22) {
            s.gone = true;
            this.emit('splat', { kind: s.kind, on: o.kind, x: s.x, y: s.y });
            if (s.kind === 'mishti' && (o.kind === 'michil' || o.kind === 'goat')) { o.gone = true; this.emit('eaten', { kind: o.kind, x: o.x, y: o.y }); }
          }
        }
        if (s.gone) continue;
        if (s.side === 'h') {
          for (const e of this.shots) {
            if (!e.gone && !s.gone && e.side === 'j' && Math.abs(e.x - s.x) < 34 && Math.abs(e.y - s.y) < 24) {
              e.gone = s.gone = true; h.power = Math.min(100, h.power + 4);
              this.emit('clash', { x: s.x, y: s.y });
            }
          }
          if (!s.gone && Math.abs(s.x - j.x) < 75 && Math.abs(s.y - j.y) < 24) {
            s.gone = true;
            if (this.stunJ(s.kind)) h.power = Math.min(100, h.power + 10);
          }
        } else if (!air && Math.abs(s.x - h.x) < 70 && Math.abs(s.y - h.y) < 24) {
          if (h.shield > 0) {
            s.side = 'h'; s.vx = 700; s.kind = 'egg'; this.emit('reflect', { x: s.x, y: s.y });
          } else {
            s.gone = true;
            if (s.kind === 'egg') this.stats.eggsHit++;
            j.power = Math.min(100, j.power + 6);
            this.hurt(s.kind, s.x, s.y);
          }
        }
      }
      this.obs = this.obs.filter(o => !o.gone && o.x > -200);
      this.picks = this.picks.filter(p => !p.gone && p.x > -80);
      this.shots = this.shots.filter(s => !s.gone && s.x > -60 && s.x < 1340);
    }

    danger(lane, x, horizon, forH) {
      const y = LANES[lane]; let d = 0;
      for (const o of this.obs) {
        if (o.lane !== lane || o.hit || (!forH && o.kind === 'michil')) continue;
        const gap = o.x - x, eta = (gap - o.hw - 60) / Math.max(80, this.speed - o.v);
        if (gap > -(o.hw + 50) && eta < horizon) d += DMG[o.kind] * (1.4 - Math.max(0, eta) / horizon);
      }
      if (forH) for (const s of this.shots) {
        if (s.side !== 'j' || Math.abs(s.y - y) > 26) continue;
        const eta = (s.x - x - 60) / -s.vx;
        if (eta > -0.1 && eta < 0.9) d += DMG[s.kind] * (1.3 - Math.max(0, eta));
      }
      return d;
    }
    pickLane(s, score) {
      let best = s.lane, bv = -1e9;
      for (let l = 0; l < 4; l++) {
        const v = score(l) - Math.abs(l - s.lane) * 1.2;
        if (v > bv) { bv = v; best = l; }
      }
      return best;
    }
    thinkH(dt) {
      const a = this.ai.h, h = this.h, out = {};
      a.think -= dt;
      if (a.think > 0) return out;
      a.think = a.react * (0.7 + this.r() * 0.6);
      if (this.r() < a.err) return out;
      const lure = l => this.picks.some(p => p.lane === l && p.x > h.x && p.x < h.x + 600) ? 5 : 0;
      const want = this.pickLane(h, l => {
        let v = lure(l) - this.danger(l, h.x, 1.4, true);
        const step = Math.sign(l - h.lane);
        for (let k = h.lane + step; step && k !== l; k += step) v -= this.danger(k, h.x, 0.5, true) * 0.6;
        return v;
      });
      if (want < h.lane) out.up = true; else if (want > h.lane) out.down = true;
      const here = this.danger(h.lane, h.x, 0.7, true);
      const incoming = this.shots.some(s => s.side === 'j' && Math.abs(s.y - h.y) < 26 && s.x - h.x < 420 && s.x > h.x);
      const wall = this.obs.some(o => o.kind === 'michil' && o.lane === h.lane && o.x > h.x);
      out.a = incoming || wall || (Math.abs(this.j.y - h.y) < 20 && this.r() < 0.8 / a.fire);
      out.b = incoming && here > 6 && this.r() < 0.6;
      out.c = here > 8 || this.r() < 0.06;
      return out;
    }
    thinkJ(dt) {
      const a = this.ai.j, j = this.j, h = this.h, out = {};
      a.think -= dt;
      if (a.think > 0) return out;
      a.think = a.react * (0.7 + this.r() * 0.6);
      if (this.r() < a.err) return out;
      const coming = l => this.warns.some(w => w.lane === l) ? 9 : 0;
      const want = this.pickLane(j, l => {
        const mishti = this.shots.some(s => s.side === 'h' && s.x < j.x && s.x > j.x - 330 && Math.abs(s.y - LANES[l]) < 24) ? 7 : 0;
        return -this.danger(l, j.x, 1, false) * 1.5 - coming(l) - mishti - Math.abs(l - h.lane) * 3.2;
      });
      if (want < j.lane) out.up = true; else if (want > j.lane) out.down = true;
      const near = Math.abs(j.lane - h.lane);
      out.a = near <= 1 && this.r() < (near ? 0.5 : 1) / a.fire;
      out.b = this.r() < 0.3 / a.fire;
      out.c = this.r() < 0.25;
      return out;
    }
  }
  const api = { Sim, LANES, C };
  if (typeof module !== 'undefined') module.exports = api; else root.GameSim = api;
})(typeof window !== 'undefined' ? window : globalThis);
