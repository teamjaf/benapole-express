/* Glue: input, camera, effects, speech bubbles, menus. */
(function () {
  const { Sim, LANES, C } = window.GameSim, A = window.Art, S = window.Sound;
  const $ = id => document.getElementById(id), W = 1280, H = 720;
  const cv = $('view'), ctx = cv.getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let sim, mode = 'menu', role = 'h', level = +(localStorage.getItem('bnp-level') ?? 1), t = 0, roll = 0, last = 0;
  let parts, pops, bubbles, splats, shake, flash, face, throwH, throwJ, endT, countdown, ready;
  const held = {}, tap = { h: {}, j: {} };

  const LINES = {
    hurt: ['এই! কে মারলো ডিম?!', 'আমার শাড়ি!!', 'ড্রাইভার! ডানে! না, বামে!', 'আমার চশমা কই?', 'এটা জামদানি ছিল!', 'রাস্তা এত লম্বা কেন?'],
    bump: ['ব্রেক! ব্রেক!', 'আস্তে চালাও ভাই!', 'এটা নৌকা না গাড়ি?!'],
    border: ['আমি আসতেছিইই!'], chopper: ['আবার হেলিকপ্টার?!', 'উপর দিয়া যাই!'], shield: ['ছাতা খোলো!'], mishti: ['মিষ্টি খাও, শান্ত হও!', 'রসগোল্লা নাও ভাই!'],
    jhit: ['একদম মাঝখানে!', 'আরেক ডজন দে!', 'ডিমের দাম উসুল!', 'আপা, ভিসা দেখান!'], jstun: ['আরে... মিষ্টি তো ভালো!', 'উফ! দাঁড়ান, খেয়ে নিই'], jbump: ['গরু সামনে, মামা!', 'আরে ব্রেক!'],
    michil: ['রাস্তা বন্ধ! মিছিল আসতেছে!'], jidle: ['রিটার্ন টিকেট আছে তো?', 'আদালত ওইদিকে, আপা!', 'ডিম রেডি!'], hwin: ['পৌঁছে গেছি! চা দাও!'], jwin: ['চলেন আপা, কোর্টে!'], hlose: ['উকিল ডাকো...'],
  };
  const pick = a => a[Math.random() * a.length | 0];

  function reset(ai) {
    sim = new Sim({ seed: Math.random() * 1e9 | 0, ai });
    parts = []; pops = []; bubbles = {}; splats = []; shake = flash = 0; face = { m: 'happy', t: 0 }; throwH = throwJ = 0; endT = 0; countdown = 0; ready = { h: false, j: false };
    tap.h = {}; tap.j = {}; for (const k in held) delete held[k];
  }
  function say(who, text, force) {
    const b = bubbles[who]; if (b && b.t > 0.7 && !force) return;
    bubbles[who] = { text, t: 1.9, life: 1.9 }; S.play(who === 'h' ? 'apa' : 'janata');
  }
  function pop(text, x, y, col = '#ffd23f', size = 44) { pops.push({ text, x, y, col, size, t: 0, rot: (Math.random() - 0.5) * 0.3 }); }
  function burst(x, y, n, cols, sp = 260, kind = 'dot') {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = sp * (0.3 + Math.random() * 0.7); parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - sp * 0.4, r: 3 + Math.random() * 6, c: cols[Math.random() * cols.length | 0], t: 0, life: 0.5 + Math.random() * 0.6, kind }); }
  }
  const YOLK = ['#ffb81c', '#fffbe9', '#fff1c0'], SWEET = ['#a7521d', '#f5c36b', '#fff'], PETAL = ['#e0218a', '#ffd23f', '#ff8a00', '#fff', '#12a594'];

  function handle(e) {
    const tall = e.y - 62;
    switch (e.type) {
      case 'throwEgg': throwJ = 0.3; S.play('throwEgg'); break;
      case 'throwChappal': throwJ = 0.3; S.play('throwChappal'); pop('চপ্পল!', e.x - 70, e.y - 150, '#7fe0ff', 34); break;
      case 'throwMishti': throwH = 0.3; S.play('throwMishti'); break;
      case 'hurt': {
        const egg = e.kind === 'egg', soft = egg || e.kind === 'chappal';
        S.play(soft ? e.kind : 'crash'); shake = soft ? 7 : 15; face = { m: soft ? 'shock' : 'angry', t: 1 };
        if (egg) { splats.push({ x: -80 + Math.random() * 170, y: -74 + Math.random() * 42, r: 8 + Math.random() * 7, seed: Math.random() * 99 }); if (splats.length > 14) splats.shift(); burst(e.x, tall, 16, YOLK); }
        else if (soft) burst(e.x, tall, 6, ['#fff', '#ffd23f'], 220, 'star'); else burst(e.x, tall, 12, ['#fff', '#ffd23f', '#e8443a'], 320, 'star');
        pop(egg ? pick(['থপাস!', 'ফটাস!', 'প্যাচাৎ!']) : soft ? 'ঠাস!' : pick(['ধুম!', 'ধড়াম!']), 235 + Math.random() * 50, e.y - 172, egg ? '#ffd23f' : '#ff7a4d', soft ? 46 : 60);
        if (e.kind === 'cow') setTimeout(() => S.play('moo'), 200); if (e.kind === 'goat') S.play('baa'); if (e.kind === 'rickshaw') S.play('bell'); if (e.kind === 'cng') S.play('beep'); if (e.kind === 'truck') S.play('honk');
        if (Math.random() < 0.5) say('h', pick(soft ? LINES.hurt : LINES.bump)); else if (soft && Math.random() < 0.4) say('j', pick(LINES.jhit)); break;
      }
      case 'stun': S.play('boing'); burst(e.x - 40, tall - 30, 12, e.kind === 'mishti' ? SWEET : YOLK, 240); pop(e.kind === 'mishti' ? 'আহা, মিষ্টি!' : 'উফ!', e.x, e.y - 165, '#ff9ecb', 38); say('j', pick(e.kind === 'mishti' ? LINES.jstun : LINES.jbump)); if (e.kind === 'mishti' && Math.random() < 0.4) say('h', pick(LINES.mishti)); if (e.kind === 'cow') S.play('moo'); break;
      case 'clash': S.play('clash'); burst(e.x, tall, 12, [...YOLK, ...SWEET], 220); break;
      case 'reflect': S.play('reflect'); burst(e.x, tall, 5, PETAL, 180, 'star'); pop('ফেরত!', e.x + 20, e.y - 130, '#ff9ecb', 36); break;
      case 'splat': S.play('egg'); burst(e.x, tall, 9, e.kind === 'egg' ? YOLK : SWEET, 190); if (e.on === 'cow') S.play('moo'); if (e.on === 'goat') S.play('baa'); if (e.on === 'rickshaw') S.play('bell'); break;
      case 'eaten': pop('ইয়াম ইয়াম!', e.x, e.y - 120, '#ffb06b', 36); S.play('flower'); burst(e.x, tall, 10, SWEET, 200); break;
      case 'shield': S.play('shield'); if (Math.random() < 0.6) say('h', pick(LINES.shield)); break;
      case 'chopper': S.play('chopper'); say('h', pick(LINES.chopper), true); break;
      case 'land': S.play('land'); shake = 9; burst(e.x, e.y, 14, ['#c9a36b', '#e6cfa0'], 200); break;
      case 'michil': S.play('michil'); say('j', LINES.michil[0], true); pop('মিছিল!', 640, 240, '#ff5c5c', 66); break;
      case 'pick': S.play(e.kind); burst(e.x, tall, 10, PETAL, 210, 'star'); pop(e.kind === 'tea' && e.who === 'h' ? 'চা! +12' : 'পাওয়ার!', e.x, e.y - 150, '#a9ffcb', 36); break;
      case 'border': S.play('honk'); S.play('cheer'); pop('সীমান্ত পার!', 640, 250, '#ffd23f', 80); say('h', LINES.border[0], true); break;
      case 'lane': if ((e.who === 'h' && !sim.ai.h) || (e.who === 'j' && !sim.ai.j)) S.play('lane'); break;
      case 'win': finish(e.winner); break;
    }
  }
  function finish(w) {
    hud(); mode = 'ending'; endT = 0; sim.warns = []; S.stopMusic(); face = { m: w === 'h' ? 'proud' : 'angry', t: 99 }; $('pads').hidden = true;
    if (w === 'h') { S.play('fanfare'); S.play('cheer'); pop('পৌঁছে গেছে!', 640, 260, '#ffd23f', 90); say('h', LINES.hwin[0], true); }
    else { S.play('trombone'); shake = 16; pop('ইঞ্জিন শেষ!', 640, 260, '#ff7a4d', 90); say('h', LINES.hlose[0], true); setTimeout(() => { if (mode === 'ending' || mode === 'over') { S.play('gavel'); S.play('cheer'); say('j', LINES.jwin[0], true); } }, 1700); }
  }

  /* ---------- drawing ---------- */
  function draw() {
    const k = cv.width / W; ctx.setTransform(k, 0, 0, k, 0, 0);
    if (shake > 0.3 && !calm) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    A.world(ctx, sim, t, W, H, C.HX, C.GOAL, C.BORDER);
    const { h, j } = sim, list = [], lost = sim.winner === 'j', won = sim.winner === 'h';
    for (const o of sim.obs) list.push([o.y, () => A.at(o.x, o.y + 12, () => A.obstacle(o, t, roll))]);
    for (const p of sim.picks) list.push([p.y, () => A.at(p.x, p.y + 10, () => A.pickup(p.kind, t))]);
    const lift = h.chop > 0 ? Math.min(1, (C.CHOPPER_T - h.chop) * 3, h.chop * 3) * 135 : 0;
    list.push([h.y + 0.5, () => {
      if (h.inv > 0 && !sim.winner && Math.sin(t * 40) > 0.3) ctx.globalAlpha = 0.55;
      A.at(h.x, h.y + 12 - lift, () => { A.boat({ t, roll: lost ? 0 : roll, mood: face.t > 0 ? face.m : 'happy', umbrella: h.shield > 0, throwing: throwH, splats, broken: lost }); if (lift) A.at(0, -238, () => A.helicopter(t)); }, lift ? Math.sin(t * 4) * 0.04 : (LANES[h.lane] - h.y) * 0.0016);
      ctx.globalAlpha = 1;
    }]);
    list.push([j.y + 0.4, () => A.at(j.x, j.y + 12, () => A.van({ t, roll: lost ? 0 : roll, throwing: throwJ, stunned: j.stun > 0 || won, mood: lost ? 'happy' : 'angry' }), j.stun > 0 ? Math.sin(t * 22) * 0.03 : (LANES[j.lane] - j.y) * 0.0016)]);
    for (const s of sim.shots) list.push([s.y + 1, () => { ctx.fillStyle = 'rgba(30,15,40,.25)'; ctx.beginPath(); ctx.ellipse(s.x, s.y + 12, 12, 4, 0, 0, 7); ctx.fill(); A.at(s.x, s.y - 52, () => A.shot(s, t)); }]);
    if (sim.winner && mode !== 'play') ending(list, lost);
    list.sort((a, b) => a[0] - b[0]).forEach(i => i[1]());
    A.use(ctx);
    for (const w of sim.warns) if (Math.sin(t * 24) > -0.4) A.at(1238, LANES[w.lane] - 8, () => { A.P('M0 -24L26 20L-26 20Z', '#ffd23f'); A.T('!', 0, 6, 26, A.INK); });
    A.front(ctx, sim, t, W, H);
    for (const p of parts) { ctx.globalAlpha = Math.max(0, 1 - p.t / p.life); if (p.kind === 'star') A.star(p.x, p.y, p.r * 1.4, p.c); else A.E(p.x, p.y, p.r, p.r * 0.85, p.c, 0); } ctx.globalAlpha = 1;
    if (h.chop > 0 || sim.speed > 480) for (let i = 0; i < 9; i++) { const x = (A.hash(i) * 1500 - t * 2400) % 1500; A.L([[x < 0 ? x + 1500 : x, 410 + i * 22], [(x < 0 ? x + 1500 : x) + 90, 410 + i * 22]], 3, 'rgba(255,255,255,.4)'); }
    for (const p of pops) { const s = Math.min(1, p.t * 9) * (1 + Math.max(0, 0.25 - p.t)); ctx.globalAlpha = Math.min(1, (1.15 - p.t) * 4); A.at(p.x, p.y - p.t * 34, () => A.T(p.text, 0, 0, p.size, p.col, { stroke: A.INK, sw: p.size * 0.24 }), p.rot * 0.6, s); } ctx.globalAlpha = 1;
    bubble('h', h.x + 215, h.y - 128 - lift * 0.8); bubble('j', j.x - 215, j.y - 128);
    if (countdown > 0) { const n = Math.ceil(countdown), s = ['', '১', '২', '৩'][n]; A.at(640, 300, () => A.T(s, 0, 0, 190, '#ffd23f', { stroke: '#b3123c', sw: 34 }), 0, 0.7 + (countdown % 1) * 0.5); }
  }
  function ending(list, lost) {
    if (lost) {
      const x = Math.max(520, 1420 - endT * 520), stop = x === 520;
      list.push([LANES[3] + 6, () => A.at(x, LANES[3] + 22, () => { A.rickshaw(t, stop ? 0 : -endT * 14, 0.2); A.at(36, -106, () => { A.R(-62, -46, 124, 36, 5, '#fff6df'); A.T('আদালত এক্সপ্রেস', 0, -27, 15, '#b3123c'); }); }, 0, 1.12)]);
      for (let i = 0; i < 5; i++) list.push([LANES[0] - 12 + i * 0.1, () => A.at(Math.max(430, 1400 - endT * 480) + i * 86, 426 - Math.abs(Math.sin(t * 7 + i)) * 26, () => A.person({ seed: i + 30, t: t + i, look: i % 2 ? 1 : -1, shirt: PETAL[i], legs: i % 2 ? 'pants' : 'lungi', band: true, arm: 1.5 }))]);
    } else for (let i = 0; i < 6; i++) list.push([LANES[0] - 12 + i * 0.1, () => A.at(430 + i * 82, 426 - Math.abs(Math.sin(t * 7 + i)) * 22, () => A.person({ seed: i + 60, t: t + i, look: -1, shirt: PETAL[i % 5], legs: i % 2 ? 'saree' : 'pants', style: i % 2 ? 'long' : 'short', arm: 1.5 }))]);
  }
  function bubble(who, x, y) {
    const b = bubbles[who]; if (!b || b.t <= 0) return;
    ctx.font = `800 23px ${A.BN}`; const w = ctx.measureText(b.text).width + 38, s = Math.min(1, (b.life - b.t) * 9, b.t * 9);
    A.at(Math.max(w / 2 + 8, Math.min(W - w / 2 - 8, x)), Math.max(196, y), () => { const d = who === 'h' ? -1 : 1; A.P(d < 0 ? `M-${w / 2 - 34} 16L-${w / 2 + 4} 40L-${w / 2 - 12} 6Z` : `M${w / 2 - 34} 16L${w / 2 + 4} 40L${w / 2 - 12} 6Z`, '#fff'); A.R(-w / 2, -24, w, 46, 20, '#fff'); A.T(b.text, 0, 0, 23, A.INK); }, 0, Math.max(0.01, s));
  }

  /* ---------- loop ---------- */
  function read(side) {
    const q = tap[side], o = { up: q.up, down: q.down, a: held[side + 'a'] || q.a, b: q.b, c: q.c };
    tap[side] = {}; return o;
  }
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
    if (mode !== 'paused') advance(dt);
    draw(); if (mode === 'play') hud();
  }
  function advance(dt) {
    t += dt; const live = mode === 'play' || mode === 'menu' || mode === 'how';
    if (mode === 'play' && countdown > 0) { const n = Math.ceil(countdown); countdown -= dt; if (countdown <= 0) { S.play('go'); S.startMusic(); } else if (Math.ceil(countdown) !== n) S.play('count'); tap.h = {}; tap.j = {}; }
    else if (live) {
      sim.step(dt, mode === 'play' ? { h: read('h'), j: read('j') } : {});
      const ev = sim.drain();
      if (mode === 'play') { ev.forEach(handle); S.setTempo(104 + sim.progress * 22 + (sim.h.hp < 30 ? 10 : 0)); if (Math.random() < dt * 0.09) say('j', pick(LINES.jidle)); }
      else if (sim.winner) reset({ h: 1, j: 2 });
      roll += sim.speed * dt / 17;
    } else {
      endT += dt; sim.speed *= Math.exp(-dt * 2.2); if (sim.winner === 'j') sim.dist += sim.speed * dt; else sim.dist += Math.min(sim.speed, 150) * dt;
      for (const o of sim.obs) o.x += 560 * dt; sim.shots = []; roll += sim.speed * dt / 17;
      if (Math.random() < dt * (sim.winner === 'h' ? 3 : 1.6)) { const x = 200 + Math.random() * 900; burst(x, 110 + Math.random() * 150, 26, PETAL, 300); if (Math.random() < 0.5) S.play('firework'); }
      if (mode === 'ending' && endT > 3.4) showEnd();
    }
    for (const p of parts) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 620 * dt; } parts = parts.filter(p => p.t < p.life);
    for (const p of pops) p.t += dt; pops = pops.filter(p => p.t < 1.15);
    for (const k in bubbles) bubbles[k].t -= dt;
    throwH = Math.max(0, throwH - dt); throwJ = Math.max(0, throwJ - dt); face.t -= dt; shake *= Math.exp(-dt * 8);
  }
  const scale = (id, v) => { $(id).style.transform = `scaleX(${v})`; };
  function hud() {
    const { h, j } = sim; scale('hp', h.hp / 100); $('hpn').textContent = Math.ceil(h.hp); scale('pwh', h.power / 100); scale('pwj', j.power / 100); scale('trip', sim.progress); $('pin').style.left = sim.progress * 100 + '%';
    for (const [s, id] of [['h', 'pwh'], ['j', 'pwj']]) { const f = sim[s].power >= 100; if (f && !ready[s] && !sim.ai[s]) S.play('ready'); ready[s] = f; $(id).parentNode.classList.toggle('full', f); }
    for (const b of document.querySelectorAll('.act[data-k]')) {
      const s = sim[b.dataset.s], k = b.dataset.k, max = b.dataset.s === 'h' ? [C.MISHTI_CD, C.SHIELD_CD] : [C.EGG_CD, C.CHAPPAL_CD];
      if (k === 'a') b.style.setProperty('--cd', 0); else if (k === 'b') b.style.setProperty('--cd', s.cdB / max[1]); else { b.style.setProperty('--cd', 1 - s.power / 100); b.classList.toggle('on', s.power >= 100); }
    }
  }

  /* ---------- controls ---------- */
  const SOLO = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', Space: 'a', KeyE: 'b', KeyX: 'b', KeyQ: 'c', KeyC: 'c' };
  const DUO = { KeyW: 'h.up', KeyS: 'h.down', KeyD: 'h.a', KeyA: 'h.b', KeyQ: 'h.c', ArrowUp: 'j.up', ArrowDown: 'j.down', ArrowLeft: 'j.a', ArrowRight: 'j.b', Enter: 'j.c' };
  const MOVES = {
    h: [['a', 'mishti', 'Throw mishti. Stops eggs, dazes the Janata, feeds goats and marchers.'], ['b', 'umbrella', 'Umbrella. Bounces eggs back.'], ['c', 'chopper', 'Helicopter. Needs a full yellow bar.']],
    j: [['a', 'egg', 'Throw eggs. Hold to keep throwing.'], ['b', 'chappal', 'Flying chappal. Follows her between lanes.'], ['c', 'michil', 'Michil. A march blocks three lanes. Needs full power.']],
  };
  const KEYS = { solo: { a: 'Space', b: 'E', c: 'Q', m: '↑ ↓' }, h: { a: 'D', b: 'A', c: 'Q', m: 'W S' }, j: { a: '←', b: '→', c: 'Enter', m: '↑ ↓' } };
  function command(e) { if (role === 'duo') { const m = DUO[e.code]; return m && m.split('.'); } const m = SOLO[e.code]; return m && [role, m]; }
  addEventListener('keydown', e => {
    if (e.code === 'Escape' || e.code === 'KeyP') { if (mode === 'play') pause(); else if (mode === 'paused') resume(); return; }
    if (e.code === 'KeyM') { muteBtn(S.toggle()); return; }
    if (mode !== 'play') return;
    const m = command(e); if (!m) return; e.preventDefault(); if (e.repeat) return;
    tap[m[0]][m[1]] = true; if (m[1] === 'a') held[m[0] + 'a'] = true;
  });
  addEventListener('keyup', e => { const m = command(e); if (m && m[1] === 'a') held[m[0] + 'a'] = false; });
  function iconCanvas(name) { const c = document.createElement('canvas'); c.width = c.height = 128; A.icon(c.getContext('2d'), name, 128); return c; }
  function buildPads() {
    const box = $('pads'); box.textContent = '';
    for (const s of role === 'duo' ? ['h', 'j'] : [role]) {
      const pad = document.createElement('div'); pad.className = `pad ${s} ${role === 'duo' ? '' : 'solo'}`; const keys = KEYS[role === 'duo' ? s : 'solo'];
      const mk = (k, ic, label, cls) => { const b = document.createElement('button'); b.type = 'button'; b.tabIndex = -1; b.className = 'act ' + cls; b.setAttribute('aria-label', label); b.append(iconCanvas(ic)); if (keys[k]) { b.dataset.s = s; b.dataset.k = k; const q = document.createElement('kbd'); q.textContent = keys[k]; b.append(q); }
        b.addEventListener('pointerdown', e => { e.preventDefault(); tap[s][k] = true; if (k === 'a') held[s + 'a'] = true; }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, () => { if (k === 'a') held[s + 'a'] = false; }); return b; };
      const lanes = document.createElement('div'), acts = document.createElement('div'); lanes.className = acts.className = 'grp';
      lanes.append(mk('up', 'up', 'Lane up', 'lane'), mk('down', 'down', 'Lane down', 'lane')); MOVES[s].forEach(([k, ic, label]) => acts.append(mk(k, ic, label, k === 'c' ? 'special' : ''))); pad.append(lanes, acts); box.append(pad);
    }
  }

  /* ---------- screens ---------- */
  const show = id => { for (const s of ['menu', 'how', 'paused', 'end']) $(s).hidden = s !== id; };
  function menu() { mode = 'menu'; S.stopMusic(); reset({ h: 1, j: 2 }); show('menu'); $('hud').hidden = $('pads').hidden = true; }
  function how(r) {
    role = r; S.init(); S.play('honk'); mode = 'how'; show('how');
    $('howT').textContent = r === 'h' ? 'Bring her through' : r === 'j' ? 'Stop the boat' : 'Two players';
    const box = $('howB'); box.textContent = '';
    for (const s of r === 'duo' ? ['h', 'j'] : [r]) {
      const tb = document.createElement('table'), keys = KEYS[r === 'duo' ? s : 'solo']; if (r === 'duo') tb.createCaption().textContent = s === 'h' ? 'Left hand side: Apa' : 'Right hand side: Janata';
      const row = (k, ic, txt) => { const tr = tb.insertRow(), q = document.createElement('kbd'); q.textContent = k; tr.insertCell().append(q); const c = tr.insertCell(); if (ic) c.append(iconCanvas(ic)); tr.insertCell().textContent = txt; };
      row(keys.m, null, 'Change lane. Watch for cows.'); MOVES[s].forEach(([k, ic, txt]) => row(keys[k], ic, txt)); box.append(tb);
    }
    $('go').focus();
  }
  function start() {
    reset(role === 'h' ? { j: level } : role === 'j' ? { h: level } : {}); show(null); $('hud').hidden = $('pads').hidden = false; buildPads(); countdown = 3; mode = 'play'; S.init(); S.play('count'); if (document.activeElement) document.activeElement.blur();
  }
  function pause() { mode = 'paused'; for (const k in held) delete held[k]; S.suspend(); show('paused'); $('resume').focus(); }
  function resume() { S.resume(); show(null); mode = 'play'; last = performance.now(); document.activeElement.blur(); }
  function showEnd() {
    mode = 'over'; show('end'); $('hud').hidden = true; const w = sim.winner, st = sim.stats, me = role === 'duo' || role === w;
    $('endT').textContent = w === 'h' ? 'The boat made it to Jashore' : 'Next stop: court';
    let p = w === 'h' ? 'Apa asks for tea. The jamdani asks for a dry cleaner.' : 'The engine is full of omelette. A rickshaw is taking Apa to see the judge.';
    if (!me) p += role === 'h' ? ' You ran out of prestige.' : ' You ran out of road.';
    if (me && role !== 'duo') { const key = `bnp-best-${role}`, v = role === 'h' ? Math.ceil(sim.h.hp) : Math.round(sim.t), old = +localStorage.getItem(key) || 0, best = !old || (role === 'h' ? v > old : v < old); if (best) localStorage.setItem(key, v); p += role === 'h' ? ` Best prestige left: ${best ? v : old}.` : ` Fastest stop: ${best ? v : old} seconds.`; }
    $('endP').textContent = p; const dl = $('endS'); dl.textContent = '';
    for (const [a, b] of [['Eggs landed', `${st.eggsHit} / ${st.eggsThrown}`], ['Mishti thrown', st.mishti], ['Traffic hit', st.bumps], ['Tea finished', st.tea], ['Seconds', Math.round(sim.t)]]) { const d = document.createElement('div'), x = document.createElement('dt'), y = document.createElement('dd'); x.textContent = a; y.textContent = b; d.append(y, x); dl.append(d); }
    $('swap').hidden = role === 'duo'; $('again').focus();
  }
  function setLevel(n) { level = n; localStorage.setItem('bnp-level', n); document.querySelectorAll('[data-level]').forEach(b => b.setAttribute('aria-checked', +b.dataset.level === n)); }
  function muteBtn(m) { $('mute').textContent = m ? 'Sound off' : 'Sound on'; }
  document.querySelectorAll('[data-role]').forEach(b => b.onclick = () => how(b.dataset.role));
  document.querySelectorAll('[data-level]').forEach(b => b.onclick = () => { setLevel(+b.dataset.level); S.init(); S.play('click'); });
  document.querySelectorAll('.toMenu').forEach(b => b.onclick = () => { S.resume(); menu(); });
  $('duo').onclick = () => how('duo'); $('go').onclick = start; $('again').onclick = start; $('resume').onclick = resume; $('pause').onclick = pause;
  $('swap').onclick = () => how(role === 'h' ? 'j' : 'h'); $('mute').onclick = e => { muteBtn(S.toggle()); e.currentTarget.blur(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') pause(); });
  addEventListener('contextmenu', e => e.preventDefault());
  function fit() { const r = cv.getBoundingClientRect(), q = Math.min(2, devicePixelRatio || 1); cv.width = Math.round(r.width * q); cv.height = Math.round(r.height * q); }
  addEventListener('resize', fit);
  function cardArt() {
    document.querySelectorAll('.card canvas').forEach((c, i) => { const g = c.getContext('2d'); A.use(g); g.fillStyle = i ? '#1478b8' : '#e8443a'; g.fillRect(0, 0, 440, 250); g.save(); g.translate(220, 170); for (let k = 0; k < 24; k++) { g.rotate(Math.PI / 12); g.fillStyle = k % 2 ? 'rgba(255,255,255,.16)' : 'transparent'; g.beginPath(); g.moveTo(0, 0); g.lineTo(420, -55); g.lineTo(420, 55); g.fill(); } g.restore();
      for (const x of [30, 410]) { A.flower(x, 50, 22, '#ffd23f', '#e0218a', 8); A.flower(x, 205, 22, '#ff9ecb', '#ffd23f', 8); }
      A.at(i ? 222 : 208, 222, () => i ? A.van({ t: 1, throwing: 0 }) : A.boat({ t: 1.2, wave: 1.1 }), 0, i ? 1.12 : 1.28); });
  }
  fit(); cardArt(); setLevel(level); muteBtn(S.muted); menu(); requestAnimationFrame(frame);
  window.__game = { get sim() { return sim; }, get mode() { return mode; } };
})();
