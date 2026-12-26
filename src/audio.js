/* Every sound is synthesised here with Web Audio: no files to load. */
(function () {
  let ctx, master, music, sfx, noiseBuf, timer, step = 0, nextT = 0, tempo = 104, playing = false;
  let muted = localStorage.getItem('bnp-muted') === '1';
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.8;
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp); comp.connect(ctx.destination);
    music = ctx.createGain(); music.gain.value = 0.27; music.connect(master);
    sfx = ctx.createGain(); sfx.gain.value = 0.85; sfx.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  function env(t, a, peak, d, out) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    g.connect(out || sfx);
    return g;
  }
  function tone(f0, f1, dur, { type = 'sine', vol = 0.3, at = 0, a = 0.005, out } = {}) {
    const t = ctx.currentTime + at, o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    o.connect(env(t, a, vol, dur, out)); o.start(t); o.stop(t + a + dur + 0.05);
  }
  function noise(dur, { f = 1000, f1 = f, q = 1, type = 'lowpass', vol = 0.3, at = 0, a = 0.004, out } = {}) {
    const t = ctx.currentTime + at, s = ctx.createBufferSource(), b = ctx.createBiquadFilter();
    s.buffer = noiseBuf; s.loop = true;
    b.type = type; b.Q.value = q;
    b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f1, t + dur);
    s.connect(b); b.connect(env(t, a, vol, dur, out));
    s.start(t, Math.random() * 0.5); s.stop(t + a + dur + 0.05);
  }
  /* A buzzy source through two mouth-shaped filters: animals and nonsense speech. */
  function mouth(pitches, dur, vowels, { vol = 0.5, at = 0, type = 'sawtooth', vib = 0 } = {}) {
    const t = ctx.currentTime + at, o = ctx.createOscillator(), g = env(t, 0.03, vol, dur);
    o.type = type;
    pitches.forEach((p, i) => o.frequency.linearRampToValueAtTime(p, t + dur * i / Math.max(1, pitches.length - 1)));
    o.frequency.setValueAtTime(pitches[0], t);
    if (vib) {
      const l = ctx.createOscillator(), lg = ctx.createGain();
      l.frequency.value = vib; lg.gain.value = pitches[0] * 0.13;
      l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + dur + 0.1);
    }
    for (const k of [0, 1]) {
      const b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.Q.value = 6;
      vowels.forEach((v, i) => b.frequency.linearRampToValueAtTime(v[k], t + dur * i / Math.max(1, vowels.length - 1)));
      b.frequency.setValueAtTime(vowels[0][k], t);
      o.connect(b); b.connect(g);
    }
    o.start(t); o.stop(t + dur + 0.1);
  }
  const V = { a: [800, 1250], e: [480, 2100], i: [300, 2500], o: [480, 850], u: [330, 700] };

  function babble(base, n, vol = 0.55) {
    const vs = Object.values(V);
    for (let i = 0, at = 0; i < n; i++) {
      const d = 0.08 + Math.random() * 0.09, p = base * (0.85 + Math.random() * 0.45);
      mouth([p, p * (0.85 + Math.random() * 0.35)], d, [vs[Math.random() * 5 | 0], vs[Math.random() * 5 | 0]], { at, vol });
      at += d + 0.035;
    }
  }
  function crowd(dur, vol, up) {
    noise(dur, { f: up ? 700 : 500, f1: up ? 1500 : 330, q: 0.7, type: 'bandpass', vol, a: 0.15 });
    for (let i = 0; i < 9; i++) {
      const p = 190 + Math.random() * 260;
      mouth(up ? [p, p * 1.35, p * 1.2] : [p, p * 0.7], dur * 0.6, up ? [V.e, V.a] : [V.u, V.u], { at: Math.random() * dur * 0.4, vol: vol * 0.4 });
    }
  }

  const FX = {
    click: () => { tone(900, 1300, 0.05, { type: 'triangle', vol: 0.25 }); },
    lane: () => tone(300, 480, 0.07, { type: 'triangle', vol: 0.12 }),
    throwEgg: () => { noise(0.16, { f: 700, f1: 2600, q: 2, type: 'bandpass', vol: 0.3 }); },
    throwChappal: () => { for (let i = 0; i < 5; i++) noise(0.07, { f: 900 + i * 160, q: 3, type: 'bandpass', vol: 0.35, at: i * 0.09 }); },
    throwMishti: () => tone(420, 1100, 0.12, { vol: 0.22 }),
    egg: () => { noise(0.2, { f: 3200, f1: 240, vol: 0.75 }); tone(260, 60, 0.16, { vol: 0.5 }); tone(900, 200, 0.07, { type: 'square', vol: 0.08, at: 0.05 }); },
    chappal: () => { noise(0.06, { f: 2600, q: 0.8, type: 'bandpass', vol: 1.1 }); tone(210, 90, 0.09, { type: 'square', vol: 0.25 }); noise(0.05, { f: 1500, type: 'bandpass', vol: 0.4, at: 0.13 }); },
    crash: () => { noise(0.35, { f: 1600, f1: 120, vol: 0.8 }); [523, 740, 1190].forEach((f, i) => tone(f, f * 0.93, 0.3, { type: 'square', vol: 0.07, at: i * 0.04 })); tone(130, 40, 0.3, { vol: 0.6 }); },
    boing: () => { for (let i = 0; i < 4; i++) tone(170 + i * 50, 430 - i * 40, 0.09, { type: 'triangle', vol: 0.32 - i * 0.06, at: i * 0.09 }); },
    clash: () => { tone(1300, 300, 0.12, { type: 'triangle', vol: 0.3 }); noise(0.1, { f: 2400, vol: 0.35 }); },
    moo: () => mouth([145, 165, 150, 105], 0.95, [V.u, V.o, V.u], { vol: 0.9 }),
    baa: () => mouth([390, 370, 340], 0.6, [V.e, V.a], { vol: 0.6, vib: 11 }),
    bell: () => { for (let i = 0; i < 4; i++) { tone(2350, 2300, 0.22, { vol: 0.14, at: i * 0.075 }); tone(3560, 3500, 0.14, { vol: 0.07, at: i * 0.075 }); } },
    honk: () => { [330, 415, 494, 659, 494, 659].forEach((f, i) => { for (const m of [1, 1.26]) tone(f * m, f * m, 0.1, { type: 'sawtooth', vol: 0.11, at: i * 0.115, a: 0.01 }); }); },
    beep: () => { for (const f of [410, 515]) for (const at of [0, 0.16]) tone(f, f, 0.1, { type: 'square', vol: 0.1, at }); },
    shield: () => { noise(0.2, { f: 400, f1: 3000, type: 'bandpass', vol: 0.45 }); tone(500, 1000, 0.18, { type: 'triangle', vol: 0.2 }); },
    reflect: () => { tone(700, 1700, 0.16, { type: 'triangle', vol: 0.35 }); },
    chopper: () => { for (let i = 0; i < 34; i++) { noise(0.05, { f: 260, vol: 0.75, at: i * 0.083 }); } tone(170, 260, 2.6, { type: 'sawtooth', vol: 0.05, a: 0.3 }); },
    land: () => { tone(160, 50, 0.2, { vol: 0.6 }); noise(0.2, { f: 700, f1: 150, vol: 0.5 }); },
    tea: () => { for (let i = 0; i < 3; i++) noise(0.12, { f: 1800, f1: 3800, q: 4, type: 'bandpass', vol: 0.35, at: i * 0.1 }); mouth([240, 190], 0.35, [V.a, V.a], { at: 0.35, vol: 0.5 }); },
    flower: () => [72, 76, 79, 84].forEach((n, i) => tone(hz(n), hz(n), 0.16, { type: 'triangle', vol: 0.2, at: i * 0.055 })),
    ready: () => [79, 84, 88].forEach((n, i) => tone(hz(n), hz(n), 0.12, { type: 'square', vol: 0.07, at: i * 0.08 })),
    michil: () => { crowd(1.6, 0.4, true); tone(520, 1060, 0.4, { type: 'sawtooth', vol: 0.07 }); for (let i = 0; i < 6; i++) dhol(ctx.currentTime + i * 0.16, i % 2, 0.7, sfx); },
    cheer: () => crowd(1.5, 0.35, true),
    boo: () => crowd(1.3, 0.35, false),
    apa: () => babble(285, 5 + Math.random() * 4),
    janata: () => babble(165, 4 + Math.random() * 4),
    count: () => tone(520, 520, 0.14, { type: 'square', vol: 0.14 }),
    go: () => FX.honk(),
    trombone: () => [[233, 225], [220, 212], [208, 200], [196, 140]].forEach(([a, b], i) => tone(a, b, i === 3 ? 1 : 0.28, { type: 'sawtooth', vol: 0.22, at: i * 0.34, a: 0.03 })),
    fanfare: () => [67, 72, 76, 79, 76, 79, 84].forEach((n, i) => { for (const o of [0, -12]) tone(hz(n + o), hz(n + o), i === 6 ? 0.8 : 0.16, { type: 'sawtooth', vol: 0.12, at: i * 0.15, a: 0.02 }); }),
    gavel: () => [0, 0.28, 0.56].forEach(at => { noise(0.05, { f: 1200, vol: 0.9, at }); tone(320, 130, 0.08, { type: 'square', vol: 0.3, at }); }),
    firework: () => { tone(400, 1900, 0.4, { vol: 0.08 }); noise(0.5, { f: 3000, f1: 200, vol: 0.5, at: 0.42 }); },
  };

  /* Music: a kaharwa-style dhol groove, plucked dotara bass and an original flute line. */
  function dhol(t, high, vol, out) {
    const o = ctx.createOscillator(), at = t - ctx.currentTime;
    o.frequency.setValueAtTime(high ? 430 : 145, t);
    o.frequency.exponentialRampToValueAtTime(high ? 300 : 58, t + 0.13);
    o.connect(env(t, 0.003, vol, high ? 0.09 : 0.24, out)); o.start(t); o.stop(t + 0.4);
    noise(0.03, { f: high ? 3400 : 900, type: 'bandpass', vol: vol * 0.45, at: Math.max(0, at), out });
  }
  const LOW = [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 0, 0], HIGH = [0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 1];
  const BASS = [48, 0, 55, 0, 60, 0, 55, 0, 53, 0, 60, 0, 55, 0, 50, 0];
  const TUNE = [
    67, 0, 69, 72, 0, 72, 74, 0, 72, 69, 67, 0, 64, 0, 0, 0, 65, 0, 67, 69, 0, 67, 65, 64, 62, 0, 64, 0, 60, 0, 0, 0,
    72, 0, 74, 76, 0, 76, 74, 72, 74, 0, 72, 69, 67, 0, 0, 0, 69, 72, 69, 67, 65, 0, 64, 62, 64, 0, 62, 0, 60, 0, 0, 0,
  ];
  function tick() {
    while (nextT < ctx.currentTime + 0.14) {
      const s = step % 16, bar = Math.floor(step / 16), swing = step % 2 ? 0.018 : 0;
      const t = nextT + swing;
      if (LOW[s]) dhol(t, 0, 0.75, music);
      if (HIGH[s]) dhol(t, 1, 0.36, music);
      const at = Math.max(0, t - ctx.currentTime);
      if (s % 4 === 2) noise(0.04, { f: 7500, type: 'highpass', vol: 0.12, at, out: music });
      const b = BASS[s] && BASS[s] + (bar % 4 === 3 ? 2 : 0);
      if (b) tone(hz(b), hz(b), 0.2, { type: 'triangle', vol: 0.34, at, out: music });
      const n = bar % 8 < 6 ? TUNE[step % 64] : 0;
      if (n) {
        tone(hz(n + 11.6), hz(n + 12), 0.24, { vol: 0.24, at, a: 0.025, out: music });
        tone(hz(n), hz(n), 0.16, { type: 'sawtooth', vol: 0.045, at, out: music });
      }
      nextT += 60 / tempo / 4; step++;
    }
  }

  /* Engine drone and wind that follow the speed. */
  let eng;
  function engine(v, on) {
    if (!ctx) return; const t = ctx.currentTime;
    if (!eng) {
      const o = ctx.createOscillator(), o2 = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(), w = ctx.createBufferSource(), wf = ctx.createBiquadFilter(), wg = ctx.createGain();
      o.type = 'sawtooth'; o2.type = 'square'; f.type = 'lowpass'; f.frequency.value = 260; g.gain.value = 0; wg.gain.value = 0; w.buffer = noiseBuf; w.loop = true; wf.type = 'bandpass'; wf.Q.value = 0.5;
      o.connect(f); o2.connect(f); f.connect(g); g.connect(master); w.connect(wf); wf.connect(wg); wg.connect(master); o.start(); o2.start(); w.start(); eng = { o, o2, f, g, wf, wg };
    }
    eng.o.frequency.setTargetAtTime(38 + v * 52, t, 0.1); eng.o2.frequency.setTargetAtTime(19 + v * 26.3, t, 0.1); eng.f.frequency.setTargetAtTime(170 + v * 260, t, 0.1);
    eng.g.gain.setTargetAtTime(on ? 0.075 : 0, t, 0.15); eng.wf.frequency.setTargetAtTime(350 + v * 900, t, 0.2); eng.wg.gain.setTargetAtTime(on ? v * v * 0.1 : 0, t, 0.2);
  }
  window.Sound = {
    init, engine,
    play(name) { if (ctx && ctx.state === 'running' && !muted && FX[name]) FX[name](); },
    startMusic() { if (!ctx || playing) return; playing = true; step = 0; nextT = ctx.currentTime + 0.05; timer = setInterval(tick, 40); },
    stopMusic() { playing = false; clearInterval(timer); },
    setTempo(v) { tempo = v; },
    suspend() { if (ctx) ctx.suspend(); }, resume() { if (ctx) ctx.resume(); },
    get muted() { return muted; },
    toggle() {
      muted = !muted; localStorage.setItem('bnp-muted', muted ? '1' : '0');
      if (ctx) master.gain.setTargetAtTime(muted ? 0 : 0.8, ctx.currentTime, 0.02);
      return muted;
    },
    names: Object.keys(FX),
  };
})();
