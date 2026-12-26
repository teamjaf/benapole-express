/* All drawing. Every function takes a 2D context; vehicles are drawn with (0,0) on the road under them. */
(function () {
  const INK = '#2b1a2e', TAU = Math.PI * 2;
  const BN = '"Noto Sans Bengali","Kohinoor Bangla","Nirmala UI","Bangla Sangam MN","Hind Siliguri",Vrinda,sans-serif';
  let g;
  const use = c => { g = c; };
  const cache = {};
  function P(d, fill, line = 3, ink = INK) {
    const p = cache[d] || (cache[d] = new Path2D(d));
    if (fill) { g.fillStyle = fill; g.fill(p); }
    if (line) { g.lineWidth = line; g.strokeStyle = ink; g.lineJoin = g.lineCap = 'round'; g.stroke(p); }
  }
  function E(x, y, rx, ry, fill, line = 3, ink = INK) {
    g.beginPath(); g.ellipse(x, y, Math.abs(rx), Math.abs(ry), 0, 0, TAU);
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (line) { g.lineWidth = line; g.strokeStyle = ink; g.stroke(); }
  }
  function R(x, y, w, h, r, fill, line = 3, ink = INK) {
    g.beginPath(); g.roundRect(x, y, w, h, r);
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (line) { g.lineWidth = line; g.strokeStyle = ink; g.stroke(); }
  }
  function L(pts, w, col) {
    g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]));
    g.lineWidth = w; g.strokeStyle = col; g.lineCap = g.lineJoin = 'round'; g.stroke();
  }
  function T(s, x, y, size, fill, { stroke, sw = 5, align = 'center', weight = 800, max } = {}) {
    g.font = `${weight} ${size}px ${BN}`; g.textAlign = align; g.textBaseline = 'middle';
    if (stroke) { g.lineWidth = sw; g.lineJoin = 'round'; g.strokeStyle = stroke; g.strokeText(s, x, y, max); }
    g.fillStyle = fill; g.fillText(s, x, y, max);
  }
  function at(x, y, fn, rot = 0, sx = 1, sy = sx) { g.save(); g.translate(x, y); if (rot) g.rotate(rot); if (sx !== 1 || sy !== 1) g.scale(sx, sy); fn(); g.restore(); }
  const hash = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
  const limb = (a, b, w, col) => { L([a, b], w + 5, INK); L([a, b], w, col); };
  const shadow = (w, y = 0) => { g.fillStyle = 'rgba(30,15,40,.28)'; g.beginPath(); g.ellipse(0, y, w, 9, 0, 0, TAU); g.fill(); };

  function wheel(x, y, r, rot, hub = '#f6c945') {
    E(x, y, r, r, '#33303b'); E(x, y, r * 0.58, r * 0.58, hub, 2);
    at(x, y, () => { for (let i = 0; i < 3; i++) { g.rotate(TAU / 6); L([[-r * 0.5, 0], [r * 0.5, 0]], 2, INK); } }, rot);
    E(x, y, r * 0.17, r * 0.17, '#e0218a', 1.5);
  }
  function flower(x, y, r, c1, c2 = '#ffd23f', petals = 6) {
    g.fillStyle = c1;
    for (let i = 0; i < petals; i++) { const a = i * TAU / petals; g.beginPath(); g.arc(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.46, 0, TAU); g.fill(); }
    g.fillStyle = c2; g.beginPath(); g.arc(x, y, r * 0.38, 0, TAU); g.fill();
  }
  function bdFlag(x, y, w, t) {
    const h = w * 0.6;
    at(x, y, () => {
      const v = Math.sin(t * 5) * 3;
      g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(w * 0.5, v * 2, w, v); g.lineTo(w, h + v); g.quadraticCurveTo(w * 0.5, h + v * 2, 0, h); g.closePath();
      g.fillStyle = '#006a4e'; g.fill(); g.lineWidth = 2; g.strokeStyle = INK; g.stroke();
      E(w * 0.46, h * 0.5 + v, h * 0.32, h * 0.32, '#f42a41', 0);
    });
  }
  function inFlag(x, y, w, t) {
    const h = w * 0.6, v = Math.sin(t * 5 + 1) * 3;
    at(x, y, () => {
      ['#ff9933', '#ffffff', '#138808'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, h * i / 3); g.lineTo(w, h * i / 3 + v); g.lineTo(w, h * (i + 1) / 3 + v); g.lineTo(0, h * (i + 1) / 3); g.fill(); });
      E(w / 2, h / 2 + v / 2, h * 0.13, h * 0.13, null, 1.5, '#000080');
      P(`M0 0L${w} 0`, null, 0);
    });
  }

  /* ---------- people ---------- */
  const SKIN = ['#b97a4e', '#a3683f', '#c98d5f', '#8e5836'];
  function face(o) {
    const { mood = 'happy', look = 1, t = 0 } = o, blink = (t * 0.7 + (o.seed || 0)) % 3 < 0.09;
    const ex = look * 4;
    if (blink) { L([[-9 + ex, -2], [-3 + ex, -2]], 2.5, INK); L([[5 + ex, -2], [11 + ex, -2]], 2.5, INK); }
    else for (const x of [-6, 8]) { E(x + ex, -3, 5, 6, '#fff', 1.5); E(x + ex + look * 1.8, -2, 2.4, 3, INK, 0); }
    if (mood === 'angry') { L([[-12 + ex, -13], [-2 + ex, -9]], 3.5, INK); L([[14 + ex, -13], [4 + ex, -9]], 3.5, INK); }
    if (mood === 'happy') P(`M${-6 + ex} 7Q${1 + ex} 17 ${9 + ex} 7Z`, '#8d1f33', 2);
    else if (mood === 'shout' || mood === 'angry') E(1 + ex, 11, 6, 5 + Math.sin(t * 16) * 2, '#8d1f33', 2);
    else if (mood === 'shock') E(1 + ex, 12, 4.5, 7, '#8d1f33', 2);
    else L([[-4 + ex, 11], [6 + ex, 10]], 2.5, INK);
  }
  /* Chibi person, feet at (0,0), about 84 tall. */
  function person(o = {}) {
    const { seed = 0, look = 1, t = 0, arm = 0, arm2 = 0.4, shirt = '#2fa36b', legs = 'lungi', style = 'short', mood = 'happy', walk = 0, hold } = o;
    const skin = o.skin || SKIN[Math.floor(hash(seed) * 4)], sw = Math.sin(walk) * 7;
    limb([-6, -20], [-6 + sw, -3], 6, skin); limb([6, -20], [6 - sw, -3], 6, skin);
    if (legs === 'lungi') { P('M-14 -34L14 -34L16 -9Q0 -5 -16 -9Z', o.cloth || '#3d6fb6'); L([[-13, -22], [14, -22]], 1.8, 'rgba(255,255,255,.55)'); L([[-4, -33], [-5, -9]], 1.8, 'rgba(255,255,255,.55)'); L([[7, -33], [8, -9]], 1.8, 'rgba(255,255,255,.55)'); }
    else if (legs === 'saree') P('M-13 -36L13 -36L19 -4Q0 1 -19 -4Z', shirt);
    else { limb([-6, -28], [-6 + sw, -7], 9, '#34405e'); limb([6, -28], [6 - sw, -7], 9, '#34405e'); }
    const s2 = [-look * 11, -50]; limb(s2, [s2[0] - look * Math.cos(arm2) * 17, s2[1] + Math.sin(arm2) * 19], 7, skin);
    P('M-14 -54Q0 -61 14 -54L15 -29Q0 -25 -15 -29Z', shirt);
    if (o.gamcha) { P('M-12 -57Q0 -46 12 -57L14 -51Q0 -39 -14 -51Z', '#e23c3c', 2); L([[-8, -50], [8, -50]], 1.5, '#fff'); }
    at(0, -74, () => {
      if (style === 'long') P('M-19 -4Q-22 -24 0 -24Q22 -24 19 -4L21 20Q0 27 -21 20Z', '#1d1420');
      E(0, 0, 19, 19, skin);
      E(-look * 17, 1, 4, 6, skin, 2);
      if (style === 'short') P('M-19 -3Q-22 -23 -2 -23Q20 -25 19 -5Q10 -14 0 -12Q-12 -12 -19 -3Z', '#1d1420', 2);
      if (style === 'long') P('M-19 -1Q-19 -21 0 -21Q19 -21 19 -1Q11 -13 0 -14Q-11 -13 -19 -1Z', '#1d1420', 2);
      if (style === 'old') { P('M-19 -5Q-18 -20 -9 -16Q-15 -10 -19 -2Z', '#ddd', 2); P('M-9 14Q0 34 14 13Q4 19 -9 14Z', '#eee', 2); }
      if (style === 'veil') P('M-20 12Q-26 -26 0 -25Q26 -26 20 12Q18 -15 0 -15Q-18 -15 -20 12Z', o.veil || shirt, 2.5);
      if (style === 'cap') { P('M-19 -7Q-18 -25 0 -25Q18 -25 19 -7Z', o.cap || '#1f4f3b'); L([[0, -7], [look * 27, -6]], 6, INK); }
      if (o.band) { P('M-19 -9Q0 -16 19 -9L19 -3Q0 -10 -19 -3Z', '#006a4e', 2); E(look * 4, -9, 3.2, 3.2, '#f42a41', 0); }
      if (o.stache) P(`M${look * 4 - 9} 6Q${look * 4} 1 ${look * 4 + 10} 6Q${look * 4} 9 ${look * 4 - 9} 6Z`, '#1d1420', 1);
      face({ mood, look, t, seed });
      if (o.stache) L([[look * 4 - 9, 6], [look * 4, 3], [look * 4 + 10, 6]], 4, '#1d1420');
    });
    const s = [look * 11, -50], h = [s[0] + look * (Math.cos(arm) * 21 + Math.max(0, Math.sin(arm)) * 17), s[1] - Math.sin(arm) * 32];
    limb(s, h, 7, skin); E(h[0], h[1], 5, 5, skin, 2);
    if (hold) at(h[0], h[1], () => hold());
  }

  /* The lead caricature: jamdani saree over the hair, big round glasses. */
  function apa({ t = 0, mood = 'happy', wave = 0.7, umbrella = 0, splats = 0 } = {}) {
    P('M-16 -48Q-24 -20 -22 4L24 4Q24 -22 16 -48Z', '#f6ead0');
    for (let i = 0; i < 7; i++) flower(-13 + (i % 3) * 13, -34 + Math.floor(i / 3) * 14, 4, '#d8425f', '#f2b632', 5);
    P('M-21 -8L23 -8L24 4L-22 4Z', '#b3123c', 2); L([[-19, -4], [21, -4]], 2, '#f2b632');
    P('M-17 -48Q4 -40 19 -20L22 -6Q2 -24 -20 -30Z', '#b3123c', 2.5); L([[-14, -42], [6, -32], [19, -14]], 2, '#f2b632');
    limb([-13, -40], [-24, -22], 7, '#d3a077');
    at(0, -66, () => {
      P('M-26 24Q-34 -30 0 -32Q34 -30 26 22Q30 -2 18 -14L-18 -14Q-28 0 -26 24Z', '#f6ead0');
      E(1, 0, 21, 21, '#dcab82');
      P('M-20 -5Q-18 -23 2 -23Q20 -23 21 -5Q12 -15 2 -17Q-10 -14 -20 -5Z', '#8d8791', 2);
      L([[2, -22], [3, -16]], 2, '#dcab82');
      P('M-25 22Q-34 -29 0 -31Q34 -29 25 20', null, 7, '#b3123c'); P('M-25 22Q-34 -29 0 -31Q34 -29 25 20', null, 1.8, '#f2b632');
      const sh = mood === 'shock';
      for (const x of [-5, 13]) {
        E(x, -1, 9, 9, 'rgba(255,255,255,.9)', 3);
        if (mood === 'proud') L([[x - 4, 0], [x, -3], [x + 4, 0]], 2.5, INK);
        else E(x + (sh ? 0 : 2), sh ? 0 : -0.5, sh ? 2 : 3.2, sh ? 2 : 3.6, INK, 0);
      }
      L([[4, -2], [4.5, -2]], 3, INK);
      if (mood === 'angry') { L([[-13, -15], [0, -11]], 3.5, '#6d6673'); L([[21, -15], [8, -11]], 3.5, '#6d6673'); }
      else { const d = sh ? -4 : 0; L([[-10, -13 + d], [-1, -14 + d]], 3, '#6d6673'); L([[9, -14 + d], [18, -13 + d]], 3, '#6d6673'); }
      P('M4 2Q9 7 4 8', null, 2, '#8c5a38');
      if (sh) E(5, 14, 5, 5.5 + Math.sin(t * 20), '#8d1f33', 2);
      else if (mood === 'angry') P('M-3 14Q5 9 13 14Q5 18 -3 14Z', '#8d1f33', 2);
      else P('M-3 11Q5 20 13 11Z', '#8d1f33', 2);
      if (splats > 2) splat(-9, -20, 9, 3);
      if (splats > 6) splat(14, -13, 8, 8);
    });
    const a = wave, hx = umbrella ? 34 : 14 + Math.cos(a) * 27, hy = umbrella ? -58 : -42 - Math.sin(a) * 25;
    limb([14, -42], [hx, hy], 7, '#d3a077'); E(hx, hy, 5, 5, '#dcab82', 2);
    if (umbrella) at(hx, hy, () => umbrellaArt(), -0.2 + Math.sin(t * 20) * 0.03, 1.15);
  }
  function umbrellaArt() {
    L([[0, 4], [0, -44]], 4, '#6b4226');
    P('M-58 -40Q-50 -92 0 -94Q50 -92 58 -40Q46 -52 36 -41Q24 -54 12 -41Q0 -54 -12 -41Q-24 -54 -36 -41Q-46 -52 -58 -40Z', '#e0218a');
    P('M-36 -41Q-30 -84 0 -94Q-14 -80 -12 -41Q-24 -54 -36 -41Z', '#ffd23f', 2); P('M12 -41Q14 -80 0 -94Q30 -84 36 -41Q24 -54 12 -41Z', '#12a594', 2);
    E(0, -96, 3, 4, '#ffd23f', 2);
  }
  function splat(x, y, r, seed) {
    g.fillStyle = '#fffbe9'; g.strokeStyle = 'rgba(43,26,46,.55)'; g.lineWidth = 1.5; g.beginPath();
    for (let i = 0; i <= 14; i++) { const a = i / 14 * TAU, q = r * (i % 2 ? 0.75 : 1.05 + hash(seed + (i % 14)) * 0.4); g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q * 0.85); }
    g.closePath(); g.fill(); g.stroke();
    E(x, y, r * 0.45, r * 0.42, '#ffb81c', 0); E(x - r * 0.12, y - r * 0.12, r * 0.13, r * 0.1, '#fff3c4', 0);
  }

  /* ---------- the two teams ---------- */
  function boat({ t = 0, roll = 0, mood = 'happy', umbrella = false, throwing = 0, splats = [], broken = false, wave } = {}) {
    shadow(108);
    const b = broken ? 4 : Math.sin(roll * 0.9) * 1.8;
    at(0, b, () => {
      at(-66, -48, () => person({ seed: 3, t, look: 1, shirt: '#f3efe2', legs: 'pants', stache: true, mood: throwing > 0 ? 'shout' : mood === 'shock' ? 'shock' : 'happy', arm: throwing > 0 ? 1.6 - throwing * 5 : 0.3, hold: () => mishti(0, -6, 0.7) }), 0, 0.86);
      P('M-104 -44L-104 -96Q-88 -112 -66 -110', null, 0);
      at(22, -52, () => apa({ t, mood, umbrella, splats: splats.length, wave: wave == null ? 0.6 + Math.sin(t * 7) * 0.35 : wave }), broken ? -0.08 : 0, 1.06);
      P('M-122 -82Q-112 -58 -84 -56L74 -56Q112 -60 140 -98Q136 -34 88 -16L-78 -16Q-116 -26 -122 -82Z', '#a3341f');
      P('M-114 -58Q-104 -50 -84 -48L78 -48Q110 -51 131 -75Q126 -58 112 -42L-102 -38Q-110 -46 -114 -58Z', '#ffc62b', 2);
      for (let i = 0; i < 8; i++) flower(-84 + i * 24, -43 + (i > 6 ? -3 : 0), 6.5, i % 2 ? '#e0218a' : '#0f8f7e', '#fff', 5);
      L([[-92, -27], [88, -27]], 2.5, '#ffd98a');
      E(112, -58, 8, 9, '#fff', 2.5); E(115, -57, 3.5, 4.5, INK, 0);
      T('নৌকা এক্সপ্রেস', 0, -27, 14, '#fff3cf', { stroke: '#5c1509', sw: 4 });
      splats.forEach(s => splat(s.x, s.y, s.r, s.seed));
      R(-128, -42, 14, 9, 3, '#8a8794', 2);
    });
    wheel(-60, -15, 17, roll); wheel(64, -15, 17, roll);
    if (broken) for (let i = 0; i < 3; i++) { const k = (t * 0.6 + i / 3) % 1; g.globalAlpha = (1 - k) * 0.6; E(100 + Math.sin(k * 6 + i) * 12, -90 - k * 90, 12 + k * 24, 12 + k * 22, '#57505f', 0); g.globalAlpha = 1; }
  }
  function helicopter(t) {
    L([[-40, 58], [-60, 116]], 3, '#4b4453'); L([[30, 58], [70, 116]], 3, '#4b4453');
    P('M-60 8L-140 -8L-146 -30L-132 -30L-122 -12L-52 -14Z', '#d9572b');
    P('M-66 12Q-60 -26 -8 -28Q56 -28 62 14Q58 40 10 42L-34 42Q-62 40 -66 12Z', '#f0712c');
    P('M10 -20Q50 -20 54 12L14 14Z', '#bfeaf5'); E(-26, 8, 12, 12, '#ffd23f', 2.5); T('?', -26, 9, 17, INK);
    L([[-46, 55], [44, 55]], 5, INK); L([[-28, 42], [-32, 55]], 4, INK); L([[24, 42], [28, 55]], 4, INK);
    L([[-6, -28], [-6, -42]], 6, INK);
    const w = 112 * Math.abs(Math.cos(t * 26)); g.globalAlpha = 0.35; E(-6, -43, 114, 7, '#fff', 0); g.globalAlpha = 1; L([[-6 - w, -43], [-6 + w, -43]], 6, '#3a3442');
    E(-139, -20, 3 + 15 * Math.abs(Math.sin(t * 30)), 15, 'rgba(255,255,255,.4)', 1.5);
  }
  function van({ t = 0, roll = 0, throwing = 0, mood = 'angry', stunned = false } = {}) {
    shadow(104);
    const b = Math.sin(roll + 1) * 1.7;
    at(0, b, () => {
      L([[-88, -48], [-88, -150]], 4, '#7a4a25'); at(-88, -150, () => { g.scale(-1, 1); bdFlag(0, 0, 44, t); });
      const m = stunned ? 'happy' : mood, a = throwing > 0 ? 1.8 - throwing * 6 : 1.1 + Math.sin(t * 5) * 0.2;
      at(4, -44, () => person({ seed: 9, t, look: -1, shirt: '#8e3fb0', legs: 'saree', style: 'veil', veil: '#f08a24', mood: m, arm: 0.5 + Math.sin(t * 6) * 0.3, hold: () => { if (!stunned) chappal(0, -8, 0.8, 0.5); } }), 0, 0.88);
      at(-46, -44, () => person({ seed: 5, t, look: -1, shirt: '#e8443a', legs: 'pants', band: true, mood: m, arm: stunned ? 0.2 : a, hold: () => stunned ? mishti(0, -6, 0.8) : egg(0, -7, 1) }), 0, 0.95);
      P('M36 -52L42 -96Q44 -102 52 -102L78 -102Q86 -102 92 -92L106 -62L112 -56L114 -18L36 -18Z', '#1c9e8c');
      P('M50 -92L74 -92Q80 -92 84 -84L94 -62L50 -62Z', '#c9f0f5', 2.5);
      at(68, -62, () => { g.save(); g.beginPath(); g.rect(-18, -30, 38, 30); g.clip(); person({ seed: 12, t, look: 1, shirt: '#ddd', style: 'short', stache: true, mood: 'happy', arm: 0 }); g.restore(); at(0, -14, () => { E(0, 0, 12, 12, SKIN[1], 2); P('M-12 -2Q-12 -14 0 -14Q12 -14 12 -2Q0 -9 -12 -2Z', '#1d1420', 1.5); E(4, -1, 1.8, 2.2, INK, 0); L([[1, 5], [9, 5]], 3, INK); }); });
      E(110, -42, 5, 7, '#fff2a8', 2.5); R(106, -26, 12, 7, 2, '#ccc', 2);
      R(-100, -62, 138, 46, 4, '#e0218a');
      R(-93, -56, 124, 34, 3, '#ffd23f', 2);
      P('M-88 -26Q-70 -52 -54 -40Q-60 -28 -44 -26Z', '#1478b8', 1.5); E(-55, -44, 5, 5, '#1478b8', 1.5); for (let i = 0; i < 4; i++) E(-84 + i * 7, -33 - i * 3, 2.2, 2.2, '#ffd23f', 1);
      flower(16, -39, 10, '#e8443a'); flower(-27, -46, 5, '#e0218a', '#fff', 5);
      T('জনতা', -10, -38, 19, '#0b5e50', { stroke: '#fff', sw: 3 });
      P('M54 -104L54 -116L36 -128L34 -104L52 -108Z', '#b9bcc6', 2.5); E(34, -116, 5, 13, '#8f93a0', 2.5);
      if (stunned) for (let i = 0; i < 4; i++) { const q = t * 5 + i * TAU / 4; star(-24 + Math.cos(q) * 48, -148 + Math.sin(q) * 10, 8, '#ffd23f'); }
    });
    wheel(-62, -15, 17, roll, '#f4f0e8'); wheel(78, -15, 17, roll, '#f4f0e8');
  }
  function star(x, y, r, c) {
    g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * TAU / 10 - Math.PI / 2, q = i % 2 ? r * 0.45 : r; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q); }
    g.closePath(); g.fillStyle = c; g.fill(); g.lineWidth = 2; g.strokeStyle = INK; g.stroke();
  }

  /* ---------- things that fly ---------- */
  const egg = (x, y, s = 1, r = 0) => at(x, y, () => { E(0, 0, 9, 12, '#fff6df', 2.5); E(-3, -4, 2.5, 3.5, '#fff', 0); E(4, 4, 1.4, 1.4, '#a8b06a', 0); E(-1, 6, 1, 1, '#a8b06a', 0); }, r, s);
  const chappal = (x, y, s = 1, r = 0) => at(x, y, () => { P('M-24 0Q-26 -10 -12 -10L10 -9Q27 -9 26 1Q25 10 10 9L-10 9Q-23 10 -24 0Z', '#2b6fc2', 2.5); P('M-18 0Q-19 -6 -11 -6L10 -5Q21 -5 21 1Q20 5 10 5L-10 5Q-18 6 -18 0Z', '#f3efe2', 1); L([[14, 0], [-3, -9]], 5, '#e8443a'); L([[14, 0], [-3, 8]], 5, '#e8443a'); }, r, s);
  const mishti = (x, y, s = 1, r = 0) => at(x, y, () => { E(0, 0, 13, 12, '#a7521d', 2.5); E(-4, -5, 4, 2.6, '#e59b56', 0); g.globalAlpha *= 0.8; E(0, 11, 8, 2.2, '#f5c36b', 0); }, r, s);
  function shot(s, t) { if (s.kind === 'egg') egg(0, 0, 1.15, t * 11 + s.id); else if (s.kind === 'chappal') chappal(0, 0, 1.25, -t * 15); else mishti(0, 0, 1.1, t * 5); }

  /* ---------- traffic ---------- */
  function cow(t, seed) {
    const w = Math.sin(t * 6) * 5, c = seed < 0.5 ? '#f4ede2' : '#b06f41', sp = seed < 0.5 ? '#6b4634' : '#f4ede2';
    shadow(50); for (const [x, k] of [[-30, 1], [-20, -1], [22, 1], [32, -1]]) limb([x, -28], [x + w * k, -3], 8, c);
    P('M-46 -64Q-50 -22 -20 -24L26 -24Q46 -26 42 -60Q20 -72 -46 -64Z', c); P('M-22 -66Q-28 -44 -8 -42Q8 -46 2 -67Z', sp, 0); P('M20 -26Q16 -40 30 -42L42 -40Q40 -26 28 -24Z', sp, 0);
    L([[42, -58], [54, -44], [52 + w, -26]], 4, INK); E(52 + w, -24, 4, 6, INK, 0);
    at(-50, -68, () => { P('M-6 -18Q-14 -32 -4 -34', null, 5, '#5a5048'); P('M8 -18Q18 -30 10 -36', null, 5, '#5a5048'); P('M12 -12L30 -16L18 -4Z', c, 2.5); E(0, 0, 18, 20, c); E(-6, 11, 14, 10, '#f0a9a0', 2.5); E(-11, 11, 2, 3, INK, 0); E(-2, 11, 2, 3, INK, 0); E(-8, -5, 4.5, 5.5, '#fff', 2); E(-9, -4, 2, 3, INK, 0); E(6, -5, 4.5, 5.5, '#fff', 2); E(5, -4, 2, 3, INK, 0); L([[-14, 17], [2, 18 + Math.sin(t * 9) * 2]], 2.5, INK); });
    for (let i = 0; i < 4; i++) flower(-34 + i * 5, -54 + i * 7, 5, i % 2 ? '#ff9d1c' : '#ffd23f', '#e0218a', 5);
  }
  function goat(t) {
    const w = Math.sin(t * 13) * 6, y = -Math.abs(Math.sin(t * 7)) * 8; shadow(30);
    at(0, y, () => { for (const [x, k] of [[-16, 1], [-9, -1], [11, 1], [18, -1]]) limb([x, -20], [x + w * k, -3], 5, '#3a3036'); P('M-24 -42Q-26 -16 -8 -18L16 -18Q28 -20 24 -42Q0 -48 -24 -42Z', '#3a3036'); P('M24 -40Q32 -48 28 -52', null, 5, '#3a3036');
      at(-28, -48, () => { P('M0 -12Q6 -26 14 -22', null, 4, '#cbb79b'); E(0, 0, 11, 14, '#3a3036'); P('M8 -5L22 0L9 4Z', '#3a3036', 2); E(-4, -3, 4, 4, '#ffd23f', 1.5); L([[-6, -3], [-2, -3]], 2, INK); P('M-7 12L-3 24L3 12Z', '#e8e0d4', 1.5); L([[-8, 8], [-14, 10], [-16, 6]], 3, '#56a63a'); }); });
  }
  function cng(t, roll) {
    shadow(56); at(0, Math.sin(roll) * 1.5, () => {
      P('M-52 -20L-44 -44L-26 -86Q-22 -92 -12 -92L34 -92Q46 -92 48 -80L52 -20Z', '#1f9d4d'); P('M-37 -48L-23 -80L-6 -80L-6 -48Z', '#c9f0f5', 2.5); R(2, -80, 34, 34, 4, '#26333a', 2.5);
      at(-14, -50, () => { E(0, -8, 9, 10, SKIN[2], 2); P('M-9 -10Q-8 -20 0 -20Q10 -20 9 -10Z', '#1d1420', 1); E(-4, -8, 1.5, 2, INK, 0); });
      for (let i = 0; i < 4; i++) L([[6 + i * 8, -78], [6 + i * 8, -48]], 2, '#9aa6a0'); L([[-44, -40], [51, -40]], 4, '#ffd23f'); T('CNG', 20, -29, 13, '#fff'); E(-47, -36, 5, 6, '#fff2a8', 2);
    }); wheel(-34, -12, 13, -roll, '#ccc'); wheel(34, -12, 13, -roll, '#ccc');
  }
  function rickshaw(t, roll, seed = 0) {
    shadow(62); const bob = Math.sin(roll) * 3;
    P('M6 -58Q0 -106 34 -104Q66 -98 56 -46L48 -46Q52 -82 34 -88Q20 -88 18 -58Z', seed < 0.5 ? '#e0218a' : '#1478b8'); L([[22, -100], [30, -86]], 3, '#ffd23f'); L([[42, -101], [42, -84]], 3, '#ffd23f'); L([[57, -80], [49, -74]], 3, '#ffd23f');
    at(32, -36, () => person({ seed: seed * 90, t, look: -1, shirt: '#ffd23f', legs: 'saree', style: 'long', mood: 'shout', arm: 0.9 }), 0, 0.62);
    R(8, -46, 48, 20, 5, '#e8443a'); flower(20, -36, 7, '#ffd23f', '#fff'); flower(42, -36, 7, '#5fd0c0', '#fff');
    L([[8, -30], [-34, -30], [-46, -58]], 5, INK); L([[-38, -60], [-52, -58]], 5, '#c9ccd6'); L([[-44, -52], [-48, -15]], 5, INK);
    at(-22, -28 + bob * 0.3, () => person({ seed: seed * 50 + 2, t, look: -1, shirt: '#f3efe2', gamcha: true, mood: 'neutral', arm: -0.1, walk: roll }), 0.12, 0.8);
    wheel(38, -17, 18, -roll); wheel(-48, -15, 16, -roll);
  }
  function truck(t, roll, seed = 0) {
    shadow(96); at(0, Math.sin(roll) * 1.5, () => {
      R(-34, -104, 128, 84, 4, '#ffb81c'); for (let i = 0; i < 4; i++) { R(-28 + i * 30, -98, 27, 42, 3, ['#e8443a', '#1478b8', '#0f8f7e', '#e0218a'][i], 2); flower(-14.5 + i * 30, -77, 11, '#fff', '#ffd23f'); }
      R(-28, -51, 116, 24, 3, '#fff6df', 2); T(seed < 0.5 ? '১০০ হাত দূরে থাকুন' : 'আবার দেখা হবে', 30, -38, 13, '#b3123c', { max: 108 });
      P('M-34 -20L-94 -20L-94 -58L-84 -96Q-82 -102 -74 -102L-34 -102Z', '#e8443a'); P('M-84 -62L-76 -92L-48 -92L-48 -62Z', '#c9f0f5', 2.5); P('M-90 -106L-34 -112L-34 -100L-88 -98Z', '#ffd23f', 2); E(-88, -40, 6, 8, '#fff2a8', 2.5); flower(-60, -42, 11, '#ffd23f', '#e0218a');
    }); wheel(-66, -16, 18, -roll); wheel(36, -16, 18, -roll); wheel(74, -16, 18, -roll);
  }
  function pothole(t) {
    P('M-38 2Q-30 -11 -6 -9Q22 -14 36 -2Q38 10 10 11Q-26 14 -38 2Z', '#3b2f38', 2.5, '#6d5f66'); P('M-28 3Q-20 -5 2 -4Q22 -6 27 2Q14 8 -4 7Q-22 9 -28 3Z', '#6f93a8', 0); E(-6 + Math.sin(t * 3) * 6, 1, 5, 2, '#fff', 0);
    E(8, -6, 5, 5, '#f2932c', 1.5); L([[12, -7], [16, -8]], 2.5, '#e8443a');
  }
  function michil(t, seed) {
    shadow(46);
    const signs = ['মানি না!', 'রাস্তা বন্ধ', 'ভিসা কই?', 'আদালত ওইদিকে'];
    [-26, 0, 26].forEach((x, i) => at(x, i === 1 ? -5 : 0, () => {
      const q = seed * 30 + i;
      if (i === 1) { L([[0, -60], [0, -128]], 4, '#7a4a25'); R(-40, -152, 80, 30, 3, '#fff6df', 2.5); T(signs[Math.floor(seed * 4)], 0, -136, 14, '#b3123c', { max: 74 }); }
      person({ seed: q, t: t + i, look: -1, shirt: ['#e8443a', '#1478b8', '#ffd23f', '#0f8f7e'][Math.floor(hash(q) * 4)], legs: i % 2 ? 'pants' : 'lungi', style: i === 2 ? 'long' : 'short', band: true, mood: 'shout', arm: 1 + Math.sin(t * 10 + i) * 0.5, walk: t * 9 + i });
    }));
  }
  function obstacle(o, t, roll) {
    ({ cow: () => cow(t, o.seed), goat: () => goat(t), cng: () => cng(t, roll), rickshaw: () => rickshaw(t, roll, o.seed), truck: () => truck(t, roll, o.seed), pothole: () => pothole(t), michil: () => michil(t, o.seed) })[o.kind]();
  }
  function pickup(kind, t) {
    g.fillStyle = 'rgba(30,15,40,.25)'; g.beginPath(); g.ellipse(0, 0, 20, 6, 0, 0, TAU); g.fill();
    at(0, -34 + Math.sin(t * 5) * 5, () => {
      const gl = g.createRadialGradient(0, 0, 4, 0, 0, 38); gl.addColorStop(0, 'rgba(255,245,170,.95)'); gl.addColorStop(1, 'rgba(255,245,170,0)'); g.fillStyle = gl; g.fillRect(-38, -38, 76, 76);
      if (kind === 'tea') tea(t); else { flower(0, 0, 21, '#ff8a00', '#ffd23f', 9); flower(0, 0, 12, '#ffb81c', '#e8443a', 7); }
    });
  }
  function tea(t = 0) { P('M-13 -12L13 -12L9 16L-9 16Z', 'rgba(255,255,255,.75)'); P('M-11 -4L11 -4L8 14L-8 14Z', '#b8662b', 0); L([[-6, -18], [-3, -25 + Math.sin(t * 4) * 2], [-6, -32]], 2.5, '#fff'); L([[4, -18], [7, -25 - Math.sin(t * 4) * 2], [4, -32]], 2.5, '#fff'); }

  /* ---------- scenery ---------- */
  function palm(s, seed) {
    at(0, 0, () => { P('M-6 0Q6 -70 14 -138L24 -138Q18 -70 8 0Z', '#8a6240'); for (let i = 1; i < 7; i++) L([[-3 + i * 3, -i * 19], [8 + i * 2, -i * 19 - 2]], 2, '#5e4029');
      for (let i = 0; i < 7; i++) at(19, -140, () => P('M0 0Q30 -22 66 8Q34 0 0 0Z', i % 2 ? '#2d8a3e' : '#3ea64c', 2), -2.9 + i * 0.52 + seed * 0.2); for (const x of [12, 21, 27]) E(x, -132, 6, 7, '#6aa336', 2); }, 0, s);
  }
  function banana(seed) { for (let i = 0; i < 5; i++) at(0, -28, () => { P('M0 0Q14 -44 6 -84Q-20 -46 0 0Z', i % 2 ? '#58b340' : '#7cc850', 2); L([[0, 0], [2, -72]], 1.5, '#d9f0a0'); }, -1.05 + i * 0.5 + seed * 0.2); P('M-7 0L-4 -32L6 -32L8 0Z', '#a5a259', 2.5); }
  function rainTree(seed) {
    P('M-34 4Q-14 -14 -18 -90Q-40 -130 -86 -158L-74 -168Q-30 -142 -4 -120Q8 -160 62 -186L70 -174Q30 -146 22 -98Q18 -20 40 4Z', '#6d4a35'); L([[-4, -10], [-6, -70]], 2.5, '#4a3023'); L([[10, -4], [8, -60]], 2.5, '#4a3023');
    const c = ['#2e7d3c', '#3d9447', '#56ad4e'];
    [[-100, -178, 62, 36], [84, -196, 68, 40], [-20, -206, 84, 48], [-64, -222, 54, 32], [44, -234, 60, 34], [-4, -186, 60, 28]].forEach(([x, y, a, b], i) => E(x + seed * 10, y, a, b, c[i % 3], i < 3 ? 3 : 0));
    for (let i = 0; i < 16; i++) E(-120 + hash(seed * 9 + i) * 250, -236 + hash(seed * 5 + i * 3) * 74, 5, 3.5, i % 3 ? '#8fd06a' : '#ff9fc0', 0);
  }
  function hut(seed) {
    R(-64, -58, 128, 58, 2, seed < 0.5 ? '#d9a066' : '#8fc6b8'); R(-14, -44, 28, 44, 2, '#5b3524'); R(-50, -44, 24, 22, 2, '#3c5b6e'); R(28, -44, 24, 22, 2, '#3c5b6e');
    P('M-82 -54L-52 -104L52 -104L82 -54Z', seed < 0.5 ? '#b8bfc8' : '#c96e3b'); for (let i = -4; i < 5; i++) L([[i * 12, -102], [i * 17, -56]], 2, 'rgba(43,26,46,.35)');
    at(96, 0, () => { P('M-26 0Q-30 -46 0 -60Q30 -46 26 0Z', '#e3b94f'); L([[0, -60], [0, -72]], 4, '#7a4a25'); }, 0, 0.9);
  }
  function stall(t, seed, night) {
    R(-60, -40, 120, 40, 2, '#1d7f9c'); R(-60, -48, 120, 11, 2, '#c98b4d'); for (const x of [-56, 56]) L([[x, -46], [x, -112]], 5, '#7a4a25');
    at(-6, -44, () => person({ seed: seed * 40, t, look: 1, shirt: '#f3efe2', gamcha: true, arm: 0.8 + Math.sin(t * 3) * 0.4 }), 0, 0.72);
    P('M-26 -48L-28 -68Q-34 -70 -38 -76M-44 -48L-28 -48L-24 -66L-46 -66Z', '#aab0ba', 2.5); for (let i = 0; i < 3; i++) at(24 + i * 13, -57, () => tea(t + i), 0, 0.42);
    P('M-74 -100L-58 -128L58 -128L74 -100Z', '#e8443a'); for (let i = 0; i < 6; i += 2) P(`M${-62 + i * 21} -100L${-48 + i * 17.6} -128L${-31 + i * 17.6} -128L${-38 + i * 21} -100Z`, '#fff6df', 0);
    R(-52, -28, 104, 21, 3, '#fff6df', 2); T(seed < 0.5 ? 'মামার চা' : 'ঝালমুড়ি', 0, -17, 14, '#b3123c'); for (let i = 0; i < 4; i++) { L([[-40 + i * 6, -100], [-40 + i * 6, -88]], 1.5, INK); E(-40 + i * 6, -84, 3.2, 5, '#ffd23f', 1.5); }
    if (night > 0.2) glow(12, -92, 60, night);
  }
  function glow(x, y, r, a) { const q = g.createRadialGradient(x, y, 2, x, y, r); q.addColorStop(0, `rgba(255,220,120,${0.75 * a})`); q.addColorStop(1, 'rgba(255,200,90,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); E(x, y, 5, 6, '#fff6c9', 1.5); }
  function taxi() { shadow(60, 2); P('M-66 -14L-64 -36Q-50 -42 -36 -44L-22 -66Q0 -72 24 -66L38 -44Q60 -42 66 -32L66 -14Z', '#ffc91f'); P('M-28 -45L-17 -61L0 -63L0 -45Z', '#c9f0f5', 2); P('M6 -45L6 -63L21 -61L31 -45Z', '#c9f0f5', 2); L([[-64, -28], [65, -28]], 3, '#1478b8'); R(-9, -78, 18, 10, 2, '#fff', 2); wheel(-38, -12, 12, 0, '#ddd'); wheel(40, -12, 12, 0, '#ddd'); }
  function board(lines, c1 = '#0f8f7e', c2 = '#fff', w = 176) {
    L([[-w / 3, 0], [-w / 3, -96]], 6, '#6f6878'); L([[w / 3, 0], [w / 3, -96]], 6, '#6f6878'); R(-w / 2, -162, w, 78, 5, c1); R(-w / 2 + 5, -157, w - 10, 68, 3, null, 2, 'rgba(255,255,255,.55)');
    lines.forEach((s, i) => T(s, 0, -123 + (i - (lines.length - 1) / 2) * 27, i ? 15 : 21, i ? '#ffe9a3' : c2, { max: w - 18 }));
  }
  function shop(seed, night) {
    const h = 150 + Math.floor(seed * 3) * 34, c = ['#e98f6f', '#6fb7c9', '#e7c35c', '#b58bc9'][Math.floor(seed * 4)], n = ['যশোর মিষ্টান্ন', 'ভাই ভাই স্টোর', 'ডিমের আড়ত', 'মায়ের দোয়া হোটেল'][Math.floor(hash(seed * 77) * 4)];
    R(-84, -h, 168, h, 2, c); for (let y = -h + 16; y < -86; y += 34) for (const x of [-64, -16, 32]) R(x, y, 30, 22, 2, hash(x + y + seed * 9) < night ? '#ffe28a' : '#46586f', 2);
    R(-88, -80, 176, 27, 3, ['#b3123c', '#0b5e50', '#214f9c'][Math.floor(hash(seed * 31) * 3)]); T(n, 0, -66, 17, '#fff', { max: 160 });
    R(-72, -52, 66, 52, 0, night > 0.3 ? '#ffd98a' : '#59453f', 2.5); R(6, -52, 66, 52, 0, '#8d96a5', 2.5); for (let i = 1; i < 6; i++) L([[7, -52 + i * 9], [71, -52 + i * 9]], 1.5, '#626b7a'); for (let i = 0; i < 5; i++) E(-64 + i * 12, -12, 6, 8, '#fff6df', 1.5);
  }
  function flowersField(seed, w = 260) { g.fillStyle = '#3f8f41'; g.fillRect(-w / 2, -34, w, 38); const c = [['#ffc21a', '#ff8a00'], ['#e8264f', '#ffb3c5'], ['#f6f1ff', '#ffd23f']][Math.floor(seed * 3)]; for (let r = 0; r < 4; r++) for (let i = 0; i < 17; i++) flower(-w / 2 + 6 + i * w / 17 + (r % 2) * 7, -30 + r * 10, 6.5, c[0], c[1], 5); }
  function gate(t) {
    R(-390, -214, 780, 214, 4, '#f3ead6'); for (let i = 0; i < 8; i++) if (i < 3 || i > 4) { R(-368 + i * 96, -150, 64, 58, 3, '#4f7d92', 2.5); L([[-336 + i * 96, -150], [-336 + i * 96, -92]], 2, INK); }
    R(-404, -230, 808, 24, 4, '#0b5e50'); R(-404, -92, 808, 13, 2, '#b3123c'); R(-104, -206, 208, 206, 0, '#37474f'); P('M-104 0L-104 -96Q0 -210 104 -96L104 0Z', '#87b7c4');
    R(-250, -204, 500, 48, 6, '#0b5e50'); T('বেনাপোল স্থলবন্দর  BENAPOLE LAND PORT', 0, -179, 23, '#ffe9a3', { max: 480 });
    for (const [x, f] of [[-300, inFlag], [-180, inFlag], [180, bdFlag], [300, bdFlag]]) { L([[x, -230], [x, -312]], 5, '#c9ccd6'); f(x, -310, 62, t + x); }
    at(-210, 0, () => person({ seed: 21, t, look: 1, shirt: '#b99b62', legs: 'pants', style: 'cap', cap: '#7a6234', stache: true, mood: 'shock', arm: 1.5 })); at(210, 0, () => person({ seed: 22, t, look: -1, shirt: '#3f6b45', legs: 'pants', style: 'cap', stache: true, mood: 'angry', arm: 1.4 }));
    R(-292, -58, 56, 58, 3, '#ff9933'); T('INDIA', -264, -30, 15, '#fff'); R(236, -58, 76, 58, 3, '#006a4e'); T('বাংলাদেশ', 274, -30, 15, '#fff');
  }
  function finishArch(t) {
    for (const x of [-190, 190]) { R(x - 16, -250, 32, 250, 4, '#e0218a'); for (let i = 0; i < 7; i++) flower(x, -230 + i * 34, 13, i % 2 ? '#ffd23f' : '#fff', '#ff8a00'); }
    R(-226, -290, 452, 66, 10, '#ffd23f'); T('যশোর পৌঁছে গেছি! JASHORE', 0, -257, 28, '#b3123c', { stroke: '#fff', sw: 5, max: 430 });
  }

  /* p = trip progress 0..1; colours drift from morning to dusk */
  const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k)), css = a => `rgb(${a})`;
  const SKY = [[0, [96, 190, 226], [255, 238, 196]], [0.3, [66, 172, 226], [214, 241, 240]], [0.62, [92, 164, 214], [255, 226, 160]], [0.82, [214, 104, 116], [255, 186, 92]], [1, [44, 36, 92], [232, 104, 112]]];
  function sky(p) { let i = 0; while (i < SKY.length - 2 && p > SKY[i + 1][0]) i++; const a = SKY[i], b = SKY[i + 1], k = Math.min(1, Math.max(0, (p - a[0]) / (b[0] - a[0]))); return [css(mix(a[1], b[1], k)), css(mix(a[2], b[2], k))]; }
  const nightOf = p => Math.max(0, Math.min(1, (p - 0.76) / 0.22));

  function world(c, sim, t, W, H, HX, GOAL, BORDER) {
    use(c); const p = sim.progress, d = sim.dist, n = nightOf(p), [s1, s2] = sky(p);
    let q = g.createLinearGradient(0, 0, 0, 340); q.addColorStop(0, s1); q.addColorStop(1, s2); g.fillStyle = q; g.fillRect(0, 0, W, 345);
    const sy = 88 + p * p * 210; g.globalAlpha = 0.3; E(930, sy, 74, 74, '#fff4c2', 0); g.globalAlpha = 1; E(930, sy, 44, 44, p > 0.7 ? '#ff6a3d' : '#fff2a6', 0);
    if (n > 0.3) for (let i = 0; i < 40; i++) { g.globalAlpha = (n - 0.3) * (0.5 + 0.5 * Math.sin(t * 2 + i)); g.fillStyle = '#fff'; g.fillRect(hash(i) * W, hash(i + 50) * 170, 2.5, 2.5); } g.globalAlpha = 1;
    for (let i = 0; i < 6; i++) { const x = ((hash(i) * 1700 - d * 0.03 - t * 5) % 1700 + 1700) % 1700 - 200, y = 60 + hash(i + 9) * 110; g.globalAlpha = 0.85 - n * 0.55; for (const [a, b, r] of [[0, 0, 30], [32, -13, 36], [68, 0, 30], [32, 9, 40]]) E(x + a, y + b, r * 1.25, r * 0.66, '#fff', 0); } g.globalAlpha = 1;
    for (let i = 0; i < 5; i++) { const x = (t * 34 + i * 27 + (i % 2) * 8) % 1500 - 100, y = 130 + Math.abs(i - 2) * 14, w = Math.sin(t * 9 + i) * 6; L([[x - 11, y - w], [x, y], [x + 11, y - w]], 2.5, '#453a52'); }
    /* far trees, then fields with their own slower drift */
    g.fillStyle = css(mix([122, 176, 140], [72, 56, 104], n)); g.beginPath(); g.moveTo(0, 345); for (let x = 0; x <= W + 20; x += 20) { const k = x + d * 0.12; g.lineTo(x, 282 + Math.sin(k * 0.013) * 14 + Math.sin(k * 0.047) * 7 + Math.sin(k * 0.11) * 4); } g.lineTo(W, 345); g.fill();
    g.fillStyle = css(mix([84, 150, 92], [54, 50, 88], n)); g.beginPath(); g.moveTo(0, 345); for (let x = 0; x <= W + 16; x += 16) { const k = x + d * 0.24; g.lineTo(x, 306 + Math.sin(k * 0.017 + 2) * 10 + Math.sin(k * 0.083) * 6); } g.lineTo(W, 345); g.fill();
    g.fillStyle = p > 0.5 ? '#d9b93b' : '#8ec84f'; g.fillRect(0, 322, W, 64);
    for (let r = 0; r < 4; r++) { const sp = 34 + r * 9, off = (d * (0.36 + r * 0.1)) % sp; for (let x = -off; x < W; x += sp) L([[x, 338 + r * 13], [x - 3, 329 + r * 13]], 3, p > 0.5 ? '#f7df5c' : '#5fa336'); }
    /* verge */
    g.fillStyle = '#6cab45'; g.fillRect(0, 372, W, 30);
    const goalX = HX + GOAL - d, gateX = HX + GOAL * BORDER - d, slot = 270, i0 = Math.floor(d / slot) - 1;
    for (let i = i0; i < i0 + 8; i++) {
      const wx = i * slot, x = wx - d + 40 + hash(i) * 60, at_ = (wx - HX) / GOAL, s = hash(i * 3.3);
      if (Math.abs(x - gateX) < 520 || Math.abs(x - goalX) < 330) continue;
      at(x, 392, () => {
        const k = ((i % 6) + 6) % 6;
        if (at_ < BORDER) [() => taxi(), () => palm(1, s), () => board(['বনগাঁ রোড', 'Bongaon Road'], '#214f9c'), () => hut(s), () => stall(t, s, n), () => board(['পেট্রাপোল সীমান্ত', 'Petrapole Border  1 km'], '#1f7a45', '#fff', 200)][k]();
        else if (at_ < 0.55) [() => rainTree(s), () => stall(t, s, n), () => rainTree(s), () => hut(s), () => board(['যশোর রোড', 'Jashore Road  ৩৮ কি.মি.'], '#0b5e50'), () => banana(s)][k]();
        else if (at_ < 0.77) [() => flowersField(s), () => palm(1.05, s), () => flowersField(s), () => board(['গদখালী ফুলের রাজ্য', 'Godkhali, flower capital'], '#b3123c', '#fff', 210), () => flowersField(s), () => hut(s)][k]();
        else [() => shop(s, n), () => shop(s, n), () => stall(t, s, n), () => shop(s, n), () => palm(1, s), () => shop(s, n)][k]();
      });
    }
    if (gateX > -520 && gateX < W + 520) at(gateX, 394, () => gate(t));
    if (goalX > -300 && goalX < W + 300) at(goalX, 394, () => finishArch(t));
    /* road */
    g.fillStyle = '#c9a36b'; g.fillRect(0, 394, W, 218); q = g.createLinearGradient(0, 400, 0, 604); q.addColorStop(0, '#5c5666'); q.addColorStop(1, '#726a7a'); g.fillStyle = q; g.fillRect(0, 402, W, 202);
    for (let i = 0; i < 46; i++) { const x = ((hash(i) * 1400 - d) % 1400 + 1400) % 1400 - 60; E(x, 410 + hash(i + 70) * 186, 9 + hash(i + 3) * 16, 2, 'rgba(255,255,255,.07)', 0); }
    for (const [y, a] of [[452, 0.45], [502, 0.75], [552, 0.45]]) { g.fillStyle = `rgba(255,240,200,${a})`; for (let x = -(d % 96); x < W; x += 96) g.fillRect(x, y, 50, 4); }
    if (gateX > -60 && gateX < W + 60) { for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? '#fff' : '#e8264f'; g.fillRect(gateX - 14, 402 + i * 22.5, 28, 22.5); } }
    if (goalX > -60 && goalX < W + 60) for (let i = 0; i < 18; i++) for (let k = 0; k < 3; k++) { g.fillStyle = (i + k) % 2 ? '#fff' : INK; g.fillRect(goalX - 18 + k * 12, 402 + i * 11.25, 12, 11.25); }
    if (p > 0.77) { for (let i = 0; i < 5; i++) { const x = ((i * 300 - d) % 1500 + 1500) % 1500 - 120; g.beginPath(); g.moveTo(x, 190); g.quadraticCurveTo(x + 150, 255, x + 300, 190); g.lineWidth = 2; g.strokeStyle = INK; g.stroke(); for (let k = 1; k < 10; k++) { const u = k / 10, y = 190 + 65 * 2 * u * (1 - u); E(x + 300 * u, y + 7, 5, 7, ['#ffd23f', '#ff5c8a', '#6ee7d2'][(k + Math.floor(t * 4)) % 3], 0); } } }
  }
  function front(c, sim, t, W, H) {
    use(c); const d = sim.dist, n = nightOf(sim.progress);
    g.fillStyle = '#4f9440'; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + 12; x += 12) g.lineTo(x, 612 + Math.sin((x + d) * 0.05) * 3); g.lineTo(W, H); g.fill();
    g.fillStyle = '#3b7d38'; g.fillRect(0, 660, W, H - 660);
    for (let i = 0; i < 26; i++) { const x = ((hash(i) * 1500 - d * 1.08) % 1500 + 1500) % 1500 - 80, y = 634 + hash(i + 20) * 80; if (i % 3) { for (const k of [-6, 0, 6]) L([[x + k, y], [x + k * 1.7, y - 15]], 3.5, '#7cc850'); } else flower(x, y - 8, 9, ['#e0218a', '#ffd23f', '#fff'][i % 9 / 3], '#ff8a00'); }
    if (n > 0) { g.fillStyle = `rgba(40,22,84,${n * 0.27})`; g.fillRect(0, 0, W, H); }
  }
  function icon(c, name, size) {
    c.clearRect(0, 0, size, size); use(c); g.save(); g.translate(size / 2, size / 2); g.scale(size / 64, size / 64);
    ({ egg: () => egg(0, 0, 1.9, 0.3), chappal: () => chappal(0, 0, 1.05, -0.5), mishti: () => mishti(0, 0, 1.7), umbrella: () => at(0, 28, () => umbrellaArt(), 0, 0.52), chopper: () => at(12, 6, () => helicopter(0), 0, 0.29), michil: () => at(0, 27, () => person({ seed: 4, look: 1, shirt: '#e8443a', band: true, mood: 'shout', arm: 1.2 }), 0, 0.62), up: () => P('M0 -18L20 12L-20 12Z', '#fff'), down: () => P('M0 18L20 -12L-20 -12Z', '#fff') })[name]();
    g.restore();
  }
  window.Art = { use, at, E, R, L, P, T, INK, BN, hash, boat, van, helicopter, person, apa, obstacle, pickup, shot, splat, star, flower, world, front, icon, rickshaw, michil, egg, mishti };
})();
