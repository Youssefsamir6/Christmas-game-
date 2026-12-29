// Noelverse - Sleigh Dash (3-lane Christmas endless runner)
window.NoelGame = (() => {
  const LANES = [-1, 0, 1], TAU = Math.PI * 2;
  const STEP = 1 / 120;                       // fixed simulation step
  const JUMP_V = 3.5, GRAVITY = 10, CLEAR_Y = 0.22, SLIDE_TIME = 0.62, BUFFER = 0.16;
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let canvas = null, ctx = null, rafId = 0, last = 0, acc = 0, opts = {}, ro = null, wrap = null;
  let W = 0, H = 0, dpr = 1, backdrop = null;
  let state = 'menu'; // menu | playing | over
  let lane = 0, laneX = 0, laneV = 0, y = 0, vy = 0, slideT = 0, slideAmt = 0, shake = 0, flash = 0;
  let speed = 24, dist = 0, coins = 0, magT = 0, spawnT = 0;
  let time = 0, phase = 0, travel = 0, overT = 0, jumpBuf = 0, introT = 0, hudKey = '';
  let obstacles = [], items = [], particles = [], pops = [];
  let sx = 0, sy = 0, swiping = false;
  // springs: squash on land, hat tip, scarf and sack sway
  const squash = { v: 0, d: 0 }, hat = { v: 0, d: 0 }, sway = { v: 0, d: 0 };

  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  const snow = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), z: rnd(0.35, 1.3), p: rnd(0, TAU) }));
  const stars = Array.from({ length: 40 }, () => ({ x: Math.random(), y: rnd(0, 0.3), r: rnd(0.6, 1.8), p: rnd(0, TAU) }));
  const scenery = Array.from({ length: 22 }, (_, i) => ({
    side: i % 2 ? 1 : -1, z: Math.floor(i / 2) * 10 + (i % 2) * 4, scale: rnd(0.85, 1.25),
    kind: i % 11 === 3 || i % 11 === 8 ? 'house' : i % 7 === 1 ? 'lamp' : i % 13 === 6 ? 'snowman' : 'tree'
  }));

  /* ---------- layout ---------- */
  function resize() {
    if (!canvas || !ctx || !canvas.clientWidth) return;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = canvas.clientWidth; H = canvas.clientHeight || 480;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    buildBackdrop();
    draw();
  }

  // Sky, moon and hills never change, so paint them once.
  function buildBackdrop() {
    backdrop = document.createElement('canvas');
    backdrop.width = canvas.width; backdrop.height = canvas.height;
    const g = backdrop.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const hz = H * 0.36;
    const sky = g.createLinearGradient(0, 0, 0, hz);
    sky.addColorStop(0, '#040d1c'); sky.addColorStop(0.6, '#0e2f3d'); sky.addColorStop(1, '#2b6b58');
    g.fillStyle = sky; g.fillRect(0, 0, W, hz + 2);
    const mx = W * 0.8, my = H * 0.11;
    const halo = g.createRadialGradient(mx, my, 10, mx, my, 70);
    halo.addColorStop(0, 'rgba(255,233,166,.45)'); halo.addColorStop(1, 'rgba(255,233,166,0)');
    g.fillStyle = halo; g.fillRect(mx - 70, my - 70, 140, 140);
    g.fillStyle = '#ffedb5'; g.beginPath(); g.arc(mx, my, 21, 0, TAU); g.fill();
    g.fillStyle = 'rgba(214,190,120,.45)';
    for (const [dx, dy, r] of [[-7, -5, 4], [6, 6, 5], [8, -8, 2.5]]) { g.beginPath(); g.arc(mx + dx, my + dy, r, 0, TAU); g.fill(); }
    const ridge = (base, amp, color, freq, seed) => {
      g.fillStyle = color; g.beginPath(); g.moveTo(0, hz + 2);
      for (let x = 0; x <= W + 8; x += 8) g.lineTo(x, base - amp * (0.55 + 0.3 * Math.sin(x * freq + seed) + 0.15 * Math.sin(x * freq * 2.7 + seed * 3)));
      g.lineTo(W, hz + 2); g.fill();
    };
    ridge(hz, H * 0.11, '#31566a', 0.017, 1.3);
    ridge(hz, H * 0.065, '#1d4a44', 0.029, 4.1);
    const gr = g.createLinearGradient(0, hz, 0, H);
    gr.addColorStop(0, '#2b6b58'); gr.addColorStop(0.18, '#b7d6d0'); gr.addColorStop(1, '#f1f9f6');
    g.fillStyle = gr; g.fillRect(0, hz, W, H - hz);
  }

  function project(wx, wy, wz) {
    const hz = H * 0.36, py = H * 0.86;
    const persp = 18 / (Math.max(-9, wz) + 18);
    return {
      x: W * 0.5 + (wx - laneX * 0.22) * (W * 0.255) * persp,
      y: hz + (py - hz) * persp - wy * 130 * persp,
      s: persp
    };
  }
  const unit = () => clamp(Math.min(W / 360, H / 480), 0.85, 1.2);

  /* ---------- drawing helpers ---------- */
  function poly(color, pts) {
    ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    ctx.closePath(); ctx.fill();
  }
  function rrect(color, x, y0, w, h, r) {
    ctx.fillStyle = color; ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y0, w, h, Math.min(r, w / 2, h / 2)); else ctx.rect(x, y0, w, h);
    ctx.fill();
  }
  function ball(color, x, y0, rx, ry = rx, rot = 0) {
    ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(x, y0, Math.max(0, rx), Math.max(0, ry), rot, 0, TAU); ctx.fill();
  }
  function limb(color, width, x1, y1, x2, y2, x3, y3) {
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo(x2, y2, x3, y3); ctx.stroke();
  }
  function glow(x, y0, r, rgb, a) {
    const g = ctx.createRadialGradient(x, y0, 0, x, y0, r);
    g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g; ctx.fillRect(x - r, y0 - r, r * 2, r * 2);
  }

  /* ---------- particles ---------- */
  function burst(x, py, color, count, star) {
    for (let i = 0; i < count; i++) {
      const ang = rnd(0, TAU), spd = rnd(45, 185), life = rnd(0.35, 0.65);
      particles.push({ x, y: py, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 40, g: 320, life, max: life, r: rnd(2, 5), color, star, rot: rnd(0, TAU) });
    }
  }
  function puff(count, spread) {
    const p = project(laneX, 0, 0);
    for (let i = 0; i < count; i++) {
      const life = rnd(0.25, 0.55);
      particles.push({ x: p.x + rnd(-spread, spread), y: p.y + rnd(-3, 3), vx: rnd(-45, 45), vy: rnd(-55, -5), g: 90, life, max: life, r: rnd(2, 5.5), color: '#ffffff' });
    }
  }

  /* ---------- input ---------- */
  function actLeft() { if (state === 'playing' && lane > -1) { lane--; puff(5, 12); } }
  function actRight() { if (state === 'playing' && lane < 1) { lane++; puff(5, 12); } }
  function jumpNow() {
    vy = JUMP_V; slideT = 0; jumpBuf = 0;
    squash.d += 5; hat.d -= 6;
    puff(9, 18);
  }
  function actJump() {
    if (state !== 'playing') return;
    if (y <= 0.01) jumpNow(); else jumpBuf = BUFFER;   // remember an early press
  }
  function actSlide() {
    if (state !== 'playing') return;
    slideT = SLIDE_TIME; jumpBuf = 0;
    if (y > 0) vy = Math.min(vy, -3.5); else puff(8, 24);
  }
  const ACTS = { left: actLeft, right: actRight, jump: actJump, slide: actSlide };

  function onKey(e) {
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (state !== 'playing') {
      if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); if (!e.repeat && (state === 'menu' || overT > 0.9)) start(); }
      return;
    }
    const act = { ArrowLeft: actLeft, KeyA: actLeft, ArrowRight: actRight, KeyD: actRight, ArrowUp: actJump, KeyW: actJump, Space: actJump, ArrowDown: actSlide, KeyS: actSlide }[e.code];
    if (act) { e.preventDefault(); if (!e.repeat) act(); }
  }
  // Swipes fire as soon as the finger has moved far enough, not on release.
  function onDown(e) { sx = e.clientX; sy = e.clientY; swiping = true; try { canvas.setPointerCapture(e.pointerId); } catch (_) { } }
  function onMove(e) {
    if (!swiping || state !== 'playing') return;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (Math.hypot(dx, dy) < 24) return;
    swiping = false;
    if (Math.abs(dx) > Math.abs(dy)) dx > 0 ? actRight() : actLeft();
    else dy > 0 ? actSlide() : actJump();
  }
  function onUp() { if (swiping) actJump(); swiping = false; }
  function onCancel() { swiping = false; }
  // On-screen buttons react on press; click covers keyboard activation.
  function onPad(e) {
    const b = e.target.closest('[data-g]');
    if (!b || (e.type === 'click' && e.detail !== 0)) return;
    ACTS[b.dataset.g]();
  }

  /* ---------- game logic ---------- */
  function spawnWave() {
    const zStart = 96, pattern = Math.random();
    const pick = () => LANES[Math.floor(Math.random() * 3)];
    const solid = () => Math.random() < 0.5 ? 'low' : 'high';
    if (pattern < 0.38) {
      const tLane = pick();
      obstacles.push({ lane: tLane, z: zStart, type: 'train', len: 18 });
      const cLane = LANES.filter(l => l !== tLane)[Math.floor(Math.random() * 2)];
      for (let i = 0; i < 5; i++) items.push({ lane: cLane, z: zStart - 6 + i * 5.2, kind: 'coin' });
    } else if (pattern < 0.68) {
      const openLane = pick();
      for (const l of LANES) {
        if (l === openLane) for (let i = 0; i < 3; i++) items.push({ lane: l, z: zStart + i * 5, kind: 'coin' });
        else obstacles.push({ lane: l, z: zStart, type: solid(), len: 3 });
      }
    } else if (pattern < 0.88) {
      const l = pick(), type = solid();
      obstacles.push({ lane: l, z: zStart, type, len: 3 });
      // jump arc over a log, flat trail under a gate
      const a = type === 'low' ? [0.55, 0.3] : [0, 0];
      items.push({ lane: l, z: zStart, kind: 'coin', arc: a[0] });
      items.push({ lane: l, z: zStart - 5, kind: 'coin', arc: a[1] });
      items.push({ lane: l, z: zStart + 5, kind: 'coin', arc: a[1] });
    } else {
      const open = pick();
      for (const l of LANES) if (l !== open) obstacles.push({ lane: l, z: zStart, type: 'train', len: 16 });
      items.push({ lane: open, z: zStart + 4, kind: Math.random() < 0.45 ? 'magnet' : 'coin' });
    }
  }

  function reset() {
    lane = 0; laneX = 0; laneV = 0; y = 0; vy = 0; slideT = 0; slideAmt = 0; shake = 0; flash = 0;
    speed = 24; dist = 0; coins = 0; magT = 0; spawnT = 0.6; overT = 0; jumpBuf = 0; hudKey = '';
    obstacles = []; items = []; particles = []; pops = [];
    for (const s of [squash, hat, sway]) s.v = s.d = 0;
  }

  function start() {
    reset();
    state = 'playing'; introT = 0.3;
    const box = canvas && canvas.closest('.runner-box');    // keep the whole track above the nav bar
    if (box) box.scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' });
    if (opts.onStart) opts.onStart();
    hud();
  }

  function hud() {
    const d = Math.floor(dist), m = Math.ceil(magT), key = d + '|' + coins + '|' + m;
    if (key !== hudKey && opts.onHud) { hudKey = key; opts.onHud(d, coins, m); }
  }

  function gameOver() {
    state = 'over'; overT = 0; slideT = 0; jumpBuf = 0;
    shake = reduced ? 0 : 14; flash = 1;
    vy = 2.6;
    const p = project(laneX, 0.3, 0);
    burst(p.x, p.y, '#e5484d', 16);
    burst(p.x, p.y, '#f2c45a', 14, true);
    if (opts.onOver) opts.onOver(Math.floor(dist), coins);
  }

  function spring(s, target, k, damp, dt) { s.d += ((target - s.v) * k - s.d * damp) * dt; s.v += s.d * dt; }

  function fall(dt) {
    if (y > 0 || vy > 0) {
      vy -= GRAVITY * dt; y += vy * dt;
      if (y <= 0) {
        const impact = -vy;
        y = 0; vy = 0;
        squash.d -= Math.min(7, impact * 2); hat.d += impact * 2.5;
        puff(Math.round(impact * 3), 22);
        if (state === 'playing' && jumpBuf > 0) jumpNow();
      }
    }
  }

  function update(dt) {
    time += dt;
    const moving = state === 'playing' ? speed : state === 'menu' ? 3 : 0;
    for (const f of snow) {
      f.y += (0.06 + moving * 0.0022) * f.z * dt;
      f.x += (Math.sin(time * 1.3 + f.p) * 0.02 - laneV * 0.012) * f.z * dt;
      if (f.y > 1) { f.y = -0.02; f.x = Math.random(); }
      if (f.x < 0) f.x += 1; else if (f.x > 1) f.x -= 1;
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.rot += 6 * dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (let i = pops.length - 1; i >= 0; i--) { pops[i].t += dt; if (pops[i].t > 0.7) pops.splice(i, 1); }
    shake = Math.max(0, shake - dt * (4 + shake * 6));
    flash = Math.max(0, flash - dt * 3);
    spring(squash, 0, 260, 16, dt);
    spring(hat, -laneV * 0.12, 90, 7, dt);
    spring(sway, -laneV * 0.09, 70, 9, dt);

    if (state !== 'playing') {
      if (state === 'over') { overT += dt; fall(dt); }
      return;
    }

    introT = Math.max(0, introT - dt);
    speed = Math.min(54, 24 + dist * 0.032);
    dist += speed * dt * 0.45;
    travel += speed * dt;
    const air = y > 0.01;
    const oldPhase = phase;
    if (!air && slideT <= 0) phase += dt * (9 + speed * 0.14);
    if (!air && slideT <= 0 && Math.floor(phase / Math.PI) !== Math.floor(oldPhase / Math.PI)) puff(2, 10);
    if (slideT > 0 && !air && Math.random() < dt * 40) puff(1, 26);

    // critically damped lane change: eases in and out, no snapping
    laneV += ((lane - laneX) * 340 - laneV * 34) * dt;
    laneX += laneV * dt;
    jumpBuf = Math.max(0, jumpBuf - dt);
    fall(dt);
    if (slideT > 0) slideT = Math.max(0, slideT - dt);
    slideAmt += ((slideT > 0 ? 1 : 0) - slideAmt) * Math.min(1, dt * 22);
    if (magT > 0) magT = Math.max(0, magT - dt);
    for (const tr of scenery) {
      tr.z -= speed * dt;
      if (tr.z < -8) { tr.z += 110; tr.scale = rnd(0.85, 1.25); }
    }
    spawnT -= dt;
    if (spawnT <= 0) {
      spawnWave();
      spawnT = Math.max(0.68, 1.38 - (speed - 24) * 0.02);
    }
    for (let i = obstacles.length - 1; i >= 0; i--) {
      const o = obstacles[i];
      o.z -= speed * dt;
      const closeZ = o.type === 'train' ? (o.z < 3 && o.z + o.len > 0) : (o.z < 1.8 && o.z > -1.2);
      if (closeZ && Math.abs(o.lane - laneX) < 0.56) {
        const cleared = (o.type === 'low' && y > CLEAR_Y) || (o.type === 'high' && slideT > 0);
        if (!cleared) { gameOver(); return; }
      }
      if (o.z + o.len < -8) obstacles.splice(i, 1);
    }
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      it.z -= speed * dt;
      if (magT > 0 && it.kind === 'coin' && it.z < 26 && it.z > -2) {
        const k = Math.min(1, dt * 12);
        it.lane += (laneX - it.lane) * k;
        it.arc = lerp(it.arc || 0, y, k);
      }
      if (it.z < 2.6 && it.z > -2.5 && Math.abs(it.lane - laneX) < 0.65) {
        const itemY = it.arc || 0;
        if (Math.abs(y - itemY) < 0.65 || (magT > 0 && it.kind === 'coin')) {
          it.got = true;
          const p = project(it.lane, itemY + 0.35, Math.max(0, it.z));
          if (it.kind === 'magnet') { magT = 6.5; burst(p.x, p.y, '#5eb1ef', 14, true); }
          else { coins++; burst(p.x, p.y, '#ffd76a', 6, true); pops.push({ x: p.x, y: p.y - 18, t: 0 }); }
        }
      }
      if (it.got || it.z < -6) items.splice(i, 1);
    }
    hud();
  }

  /* ---------- world ---------- */
  function drawTrack() {
    const q = (x1, x2, z1, z2, color) => {
      const a = project(x1, 0, z1), b = project(x2, 0, z1), c = project(x2, 0, z2), d = project(x1, 0, z2);
      poly(color, [a.x, a.y, b.x, b.y, c.x, c.y, d.x, d.y]);
    };
    q(-1.78, 1.78, 110, -5, '#dcebe6');
    q(-1.55, 1.55, 110, -5, '#24463c');
    // moving bands and lane dashes sell the speed
    for (let z = 100 - (travel % 12); z > -6; z -= 12) q(-1.55, 1.55, z + 6, z, 'rgba(255,255,255,.04)');
    for (let z = 100 - (travel % 8); z > -6; z -= 8) for (const lx of [-0.5, 0.5]) q(lx - 0.016, lx + 0.016, z + 3.6, z, 'rgba(252,248,239,.6)');
    for (const side of [-1, 1]) {
      q(side * 1.52, side * 1.6, 110, -5, '#f2c45a');
      for (let z = 80 - (travel % 6); z > -5; z -= 6) {
        const p = project(side * 1.67, 0, z);
        rrect('#b81f32', p.x - 3 * p.s, p.y - 22 * p.s, 6 * p.s, 22 * p.s, 3 * p.s);
        ball(['#e5484d', '#ffd76a', '#4cc38a', '#5eb1ef'][((Math.round((z + travel) / 6) % 4) + 4) % 4], p.x, p.y - 24 * p.s, 4.5 * p.s);
      }
    }
  }

  function drawScenery(tr) {
    const house = tr.kind === 'house';
    const p = project(tr.side * (house ? 3.1 : tr.kind === 'lamp' ? 1.95 : 2.35), 0, tr.z);
    const s = p.s * tr.scale * unit();
    ctx.save(); ctx.translate(p.x, p.y); ctx.scale(s, s);
    ctx.globalAlpha = clamp((100 - tr.z) / 18, 0, 1);       // fade in at the horizon
    if (tr.kind === 'tree') {
      rrect('#5a3622', -7, -18, 14, 20, 3);
      for (const [base, w, h] of [[-14, 42, 46], [-40, 34, 42], [-64, 25, 36]]) {
        poly('#0f5236', [-w, base, 0, base - h, w, base]);
        poly('#0b3f2a', [0, base - h, w, base, 0, base]);
        poly('#eaf6f1', [-w * 0.4, base - h * 0.6, 0, base - h, w * 0.4, base - h * 0.6, w * 0.15, base - h * 0.68, 0, base - h * 0.56, -w * 0.18, base - h * 0.68]);
      }
      const on = Math.sin(time * 3 + tr.scale * 40);
      ball(on > 0 ? '#ffd76a' : '#a8843a', -16, -28, 3.5); ball(on > 0 ? '#8f2b35' : '#ff6b72', 14, -50, 3.5); ball('#8fd0ff', -6, -72, 3);
    } else if (house) {
      rrect('#7c2b32', -48, -66, 96, 66, 4);
      rrect('#4b2a1c', -12, -34, 24, 34, 10);
      for (const wx of [-38, 18]) { glow(wx + 10, -38, 26, '255,215,106', 0.45); rrect('#ffd76a', wx, -48, 20, 20, 3); rrect('#7c2b32', wx + 9, -48, 2, 20, 0); rrect('#7c2b32', wx, -39, 20, 2, 0); }
      rrect('#5a3622', 20, -102, 14, 28, 2);
      poly('#eaf6f1', [-58, -62, 0, -104, 58, -62]);
      for (let i = 0; i < 3; i++) { const t = (time * 0.35 + i / 3) % 1; ball(`rgba(235,244,250,${0.35 * (1 - t)})`, 27 + Math.sin(t * 5) * 8, -106 - t * 46, 5 + t * 9); }
    } else if (tr.kind === 'lamp') {
      glow(0, -92, 34, '255,220,130', 0.6);
      rrect('#14241f', -3, -88, 6, 88, 2);
      rrect('#ffe39a', -8, -102, 16, 17, 4);
      poly('#14241f', [-12, -101, 0, -112, 12, -101]);
      ball('#b81f32', 0, -76, 5);
    } else {
      ball('#f6fbfa', 0, -18, 24, 21); ball('#f6fbfa', 0, -48, 17, 16); ball('#f6fbfa', 0, -72, 12);
      rrect('#b81f32', -15, -63, 30, 7, 3); rrect('#14241f', -10, -94, 20, 15, 2); rrect('#14241f', -16, -82, 32, 4, 2);
      ball('#14241f', -4, -75, 1.8); ball('#14241f', 4, -75, 1.8); poly('#f08c2e', [0, -72, 13, -69, 0, -67]);
    }
    ctx.restore();
  }

  function drawObstacle(o) {
    const k = unit();
    ctx.globalAlpha = clamp((104 - o.z) / 16, 0, 1);
    if (o.type === 'train') {
      const zf = Math.max(-5, o.z), zb = Math.max(zf + 0.1, o.z + o.len);
      const F = project(o.lane, 0, zf), B = project(o.lane, 0, zb);
      const wf = W * 0.105 * F.s, wb = W * 0.105 * B.s, hf = 100 * F.s * k, hb = 100 * B.s * k;
      // visible side faces the camera
      const side = F.x > W * 0.5 + 4 ? -1 : F.x < W * 0.5 - 4 ? 1 : 0;
      if (side) {
        poly('#85162a', [F.x + side * wf, F.y, B.x + side * wb, B.y, B.x + side * wb, B.y - hb, F.x + side * wf, F.y - hf]);
        for (let i = 0.12; i < 0.95; i += 0.22) {
          const j = i + 0.12, ex = t => lerp(F.x + side * wf, B.x + side * wb, t), ey = (t, f) => lerp(F.y - hf * f, B.y - hb * f, t);
          poly('#ffd76a', [ex(i), ey(i, 0.74), ex(j), ey(j, 0.74), ex(j), ey(j, 0.45), ex(i), ey(i, 0.45)]);
        }
      }
      poly('#f4f8f6', [F.x - wf, F.y - hf, B.x - wb, B.y - hb, B.x + wb, B.y - hb, F.x + wf, F.y - hf]);
      rrect('#c4243a', F.x - wf, F.y - hf, wf * 2, hf * 0.9, 9 * F.s);
      rrect('#f4f8f6', F.x - wf * 1.06, F.y - hf - 5 * F.s, wf * 2.12, 11 * F.s, 5 * F.s);
      for (const d of [-0.78, 0.18]) rrect('#ffe9a6', F.x + wf * d, F.y - hf * 0.8, wf * 0.6, hf * 0.27, 5 * F.s);
      rrect('#f2c45a', F.x - wf, F.y - hf * 0.45, wf * 2, hf * 0.09, 0);
      ctx.strokeStyle = '#1f6b47'; ctx.lineWidth = 6 * F.s; ctx.beginPath(); ctx.arc(F.x, F.y - hf * 0.62, 11 * F.s, 0, TAU); ctx.stroke();
      ball('#e5484d', F.x, F.y - hf * 0.62 + 11 * F.s, 4 * F.s);
      glow(F.x, F.y - hf * 0.24, 30 * F.s, '255,240,180', 0.75);
      ball('#fff5c2', F.x, F.y - hf * 0.24, 6.5 * F.s);
      rrect('#22302c', F.x - wf * 0.95, F.y - hf * 0.11, wf * 1.9, hf * 0.11, 3 * F.s);
    } else if (o.type === 'low') {
      const p = project(o.lane, 0, o.z), w = W * 0.11 * p.s, h = 30 * p.s * k;
      ball('rgba(0,0,0,.25)', p.x, p.y, w * 1.15, 6 * p.s);
      rrect('#6b4024', p.x - w, p.y - h, w * 2, h, h * 0.45);
      for (const d of [-0.55, 0.3]) rrect('#e5484d', p.x + w * d, p.y - h, w * 0.25, h, 2);
      ball('#c89a6a', p.x + w * 0.92, p.y - h * 0.5, h * 0.2, h * 0.46);
      rrect('#fcf8ef', p.x - w * 1.02, p.y - h - 4 * p.s, w * 1.9, 9 * p.s, 5 * p.s);
    } else {
      const p = project(o.lane, 0, o.z), w = W * 0.122 * p.s, h = 100 * p.s * k;
      for (const d of [-1, 0.82]) {
        rrect('#fcf8ef', p.x + w * d, p.y - h, w * 0.18, h, 3 * p.s);
        for (let j = 0.1; j < 0.5; j += 0.16) rrect('#e5484d', p.x + w * d, p.y - h * j, w * 0.18, h * 0.07, 0);
      }
      rrect('#b81f32', p.x - w * 1.08, p.y - h, w * 2.16, h * 0.42, 6 * p.s);
      rrect('#fcf8ef', p.x - w * 1.12, p.y - h - 4 * p.s, w * 2.24, 9 * p.s, 5 * p.s);
      for (let i = 0; i < 7; i++) ball((i + Math.floor(time * 4)) % 2 ? '#ffd76a' : '#4cc38a', p.x - w * 0.9 + i * w * 0.3, p.y - h * 0.56, 3.2 * p.s);
      const cx = p.x, cy = p.y - h * 0.8, a = 11 * p.s;
      poly('#ffd76a', [cx - a, cy - a * 0.4, cx + a, cy - a * 0.4, cx, cy + a * 0.8]);
    }
    ctx.globalAlpha = 1;
  }

  function drawItem(it) {
    const p = project(it.lane, (it.arc || 0) + 0.3 + Math.sin(time * 5 + it.z * 0.4) * 0.035, it.z);
    const r = Math.max(3, 13 * p.s * unit());
    ctx.globalAlpha = clamp((104 - it.z) / 16, 0, 1);
    ctx.save(); ctx.translate(p.x, p.y);
    if (it.kind === 'magnet') {
      glow(0, 0, r * 2.6, '94,177,239', 0.6);
      const sc = 1 + Math.sin(time * 8) * 0.08; ctx.scale(sc, sc); ctx.rotate(Math.sin(time * 3) * 0.25);
      ctx.lineWidth = r * 0.65; ctx.strokeStyle = '#e5484d'; ctx.lineCap = 'butt';
      ctx.beginPath(); ctx.arc(0, 0, r * 0.8, Math.PI, 0, true); ctx.stroke();
      for (const d of [-0.8, 0.8]) { rrect('#e5484d', d * r - r * 0.325, -r * 0.55, r * 0.65, r * 0.55, 0); rrect('#e9f2f6', d * r - r * 0.325, -r * 0.95, r * 0.65, r * 0.4, 0); }
    } else {
      glow(0, 0, r * 2, '255,215,106', 0.45);
      const spin = Math.cos(time * 4.5 + it.z * 0.25), face = Math.max(0.15, Math.abs(spin));
      ball('#b98722', 0, 0, r * face + r * 0.14, r);
      ball('#f7cb55', 0, 0, r * face, r * 0.92);
      ctx.scale(face, 1);
      const a = r * 0.58, b = r * 0.16;
      poly('#fff3bd', [0, -a, b, -b, a, 0, b, b, 0, a, -b, b, -a, 0, -b, -b]);
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  /* ---------- the scout ---------- */
  // Local coordinates: (0,0) is between the feet, up is negative.
  const C = { coat: '#c4243a', coatDark: '#96182b', fur: '#fcf8ef', skin: '#ffd2ae', hair: '#6b3f26', pants: '#1f5b43', boot: '#3a2419', scarf: '#2f9e6a', sack: '#a8703f' };

  function boot(x, y0, sole) {
    rrect(C.boot, x - 8, y0 - 8, 16, 12, 6);
    if (sole) ball('#c9a27d', x, y0 + 1, 6, 3); else rrect(C.fur, x - 8, y0 - 9, 16, 4, 2);
  }

  function scarfTail(x, y0, wind, flow) {
    let px = x, py = y0;
    for (let i = 1; i <= 6; i++) {
      const nx = x + wind * i * i * 0.9 + Math.sin(time * 13 - i * 0.9) * i * 0.9 * flow + i * 2.6;
      const ny = y0 + i * lerp(6.5, 2.2, flow) + Math.cos(time * 11 - i * 0.8) * i * 0.6 * flow;
      limb(i % 2 ? C.scarf : C.fur, 10 - i * 0.6, px, py, (px + nx) / 2, (py + ny) / 2, nx, ny);
      px = nx; py = ny;
    }
  }

  function santaHat(y0, flop) {
    const tx = flop * 16 + 9, ty = y0 - 25 + Math.abs(flop) * 7;
    ctx.fillStyle = C.coat; ctx.beginPath(); ctx.moveTo(-15, y0);
    ctx.quadraticCurveTo(-9, y0 - 29, tx, ty);
    ctx.quadraticCurveTo(tx * 0.5 + 8, y0 - 15, 15, y0); ctx.fill();
    rrect(C.fur, -17, y0 - 4, 34, 9, 5);
    ball(C.fur, tx + 1, ty + 1, 6);
  }

  function face(turn, mood) {
    const ox = turn * 5;
    ball(C.skin, 0, -62, 15, 14.5);
    ball(C.hair, -12, -65, 5, 8); ball(C.hair, 12, -65, 5, 8);
    const blink = (time % 3.2) < 0.12;
    ctx.strokeStyle = '#2a1a12'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (const d of [-5.5, 5.5]) {
      if (mood === 'dizzy') {
        ctx.beginPath(); ctx.moveTo(ox + d - 3, -67); ctx.lineTo(ox + d + 3, -61); ctx.moveTo(ox + d + 3, -67); ctx.lineTo(ox + d - 3, -61); ctx.stroke();
      } else if (blink) {
        ctx.beginPath(); ctx.moveTo(ox + d - 2.5, -63); ctx.lineTo(ox + d + 2.5, -63); ctx.stroke();
      } else { ball('#2a1a12', ox + d, -63.5, 2.4, 3); ball('#fff', ox + d + 0.8, -64.6, 0.9); }
    }
    ball('rgba(229,72,77,.35)', ox - 9, -57, 3.5, 2.5); ball('rgba(229,72,77,.35)', ox + 9, -57, 3.5, 2.5);
    ball('#e8a783', ox, -59, 2, 1.7);
    ctx.beginPath();
    if (mood === 'dizzy') ctx.arc(ox, -51.5, 3.5, Math.PI * 1.15, Math.PI * 1.85); else ctx.arc(ox, -56.5, 4.5, 0.2 * Math.PI, 0.8 * Math.PI);
    ctx.stroke();
  }

  // Idle pose facing the player (menu) and dazed pose (after a crash).
  function scoutFront(dazed) {
    const breathe = Math.sin(time * 2.4) * 1.2;
    if (dazed) {
      for (const d of [-1, 1]) { limb(C.pants, 11, d * 8, -12, d * 18, -16, d * 23, -2); boot(d * 25, -1, true); }
    } else {
      for (const d of [-1, 1]) { limb(C.pants, 11, d * 7, -22, d * 8, -14, d * 9, -5); boot(d * 9, -1); }
    }
    ctx.save(); ctx.translate(0, (dazed ? 12 : 0) + breathe);
    ball(C.sack, -17, -38, 13, 16, -0.3);
    const wave = Math.sin(time * 7) * 6;
    limb(C.coatDark, 9, -13, -43, -23, -34, -21, -23); ball(C.fur, -21, -21, 5.5);
    if (dazed) { limb(C.coatDark, 9, 13, -43, 23, -34, 21, -23); ball(C.fur, 21, -21, 5.5); }
    else { limb(C.coatDark, 9, 13, -43, 29, -42, 27 + wave, -62); ball(C.fur, 27 + wave, -65, 5.5); }
    rrect(C.coat, -16, -49, 32, 34, 12);
    rrect(C.fur, -18, -20, 36, 8, 4); rrect(C.fur, -3, -46, 6, 28, 3);
    rrect('#182720', -16, -30, 32, 6, 2); rrect('#f2c45a', -5, -31, 10, 8, 2);
    face(dazed ? Math.sin(time * 3) * 0.4 : 0, dazed ? 'dizzy' : 'happy');
    rrect(C.scarf, -14, -51, 28, 8, 4);
    limb(C.scarf, 7, 7, -46, 11, -38, 9 + Math.sin(time * 2) * 2, -30);
    santaHat(-72, Math.sin(time * 2) * 0.15 + (dazed ? 0.8 : 0));
    ctx.restore();
    if (dazed) for (let i = 0; i < 3; i++) {
      const a = time * 4 + i * TAU / 3, x = Math.cos(a) * 24, yy = -92 + Math.sin(a) * 6;
      poly('#ffd76a', [x, yy - 6, x + 2, yy - 1.5, x + 6, yy, x + 2, yy + 1.5, x, yy + 6, x - 2, yy + 1.5, x - 6, yy, x - 2, yy - 1.5]);
    }
  }

  // Seen from behind while running, jumping and sledding.
  function scoutBack() {
    const air = clamp(y * 3, 0, 1), sl = slideAmt;
    const run = Math.sin(phase), bounce = Math.abs(Math.cos(phase)) * 4 * (1 - air) * (1 - sl);
    const turn = clamp(laneV * 0.16, -1, 1);

    if (sl > 0.05) {                                   // the sled slides out underneath
      ctx.save(); ctx.globalAlpha = sl;
      for (const d of [-1, 1]) { limb('#f2c45a', 4, d * 20, -18, d * 25, 6, d * 30, 2); limb('#8a5a2b', 3, d * 17, -6, d * 19, -1, d * 22, 2); }
      rrect('#8a5a2b', -24, -13, 48, 11, 4); rrect('#c4243a', -24, -15, 48, 4, 2);
      ctx.restore();
    }
    // legs
    for (const d of [-1, 1]) {
      const lift = Math.max(0, run * d);
      const fx = lerp(lerp(d * 8, d * 12, air), d * 17, sl);
      const fy = lerp(lerp(-2 - lift * 17, -11 - (d > 0 ? 7 : 0), air), -15, sl);
      limb(C.pants, 11, d * 7, lerp(-24, -20, sl), lerp(d * (9 + lift * 3), d * 20, Math.max(air, sl)), lerp(-13 - lift * 3, -17, Math.max(air, sl)), fx, fy);
      boot(fx, fy, lift > 0.35 || air > 0.5);
    }
    ctx.save();
    ctx.translate(0, -bounce + sl * 13);
    ctx.scale(1 + sl * 0.08, 1 - sl * 0.18);
    ctx.rotate(Math.sin(phase) * 0.045 * (1 - air) * (1 - sl));
    // arms pump opposite to the legs, fly up when jumping, reach out on the sled
    for (const d of [-1, 1]) {
      const swing = -run * d;
      const hx = lerp(lerp(d * 25, d * 31, air), d * 27, sl);
      const hy = lerp(lerp(-31 - swing * 12, -67, air), -18, sl);
      limb(C.coatDark, 9, d * 13, -44, lerp(d * 25, d * 30, air), lerp(-37 - swing * 4, -44, air), hx, hy);
      ball(C.fur, hx, hy, 5.5);
    }
    rrect(C.coat, -17, -50, 34, 33, 12);
    rrect(C.fur, -18, -22, 36, 8, 4);
    rrect('#182720', -17, -29, 34, 5, 2);
    // head from behind, cheek and eye peek out when changing lane
    if (Math.abs(turn) > 0.08) {
      ball(C.skin, turn * 10, -60, 10, 12);
      ball('#2a1a12', turn * 16.5, -63, 1.8, 2.6);
      ball('#e8a783', turn * 19.5, -59, 2.4);
      ball('rgba(229,72,77,.4)', turn * 14, -55, 3, 2.3);
    }
    ball(C.hair, -turn * 2, -62, 14.5, 14);
    // gift sack on the back, swaying on a spring
    ctx.save();
    ctx.translate(sway.v * 9, -38 - squash.v * 10);
    ctx.rotate(sway.v * 0.3);
    rrect('#2f9e6a', -13, -17, 12, 14, 2); rrect('#f2c45a', -8, -17, 3, 14, 0);
    rrect('#5eb1ef', 1, -20, 11, 17, 2); rrect('#fcf8ef', 5, -20, 3, 17, 0);
    ball(C.sack, 0, 3, 13.5, 11.5); ball('#c48d58', -4, -1, 5, 4, -0.5);
    rrect('#f2c45a', -11, -7, 22, 4, 2);
    ctx.restore();
    santaHat(-70, hat.v - turn * 0.2 + Math.sin(phase * 2) * 0.06);
    rrect(C.scarf, -13, -52, 26, 7, 4);
    scarfTail(9, -48, sway.v * 0.55, state === 'playing' ? 1 : 0.2);
    ctx.restore();
  }

  function drawPlayer() {
    const sh = project(laneX, 0, 0), pl = project(laneX, y, 0);
    const k = unit() * 1.08;
    const shScale = Math.max(0.45, 1 - y * 0.6);
    ball('rgba(0,0,0,.3)', sh.x, sh.y + 3, 26 * shScale * k, 8 * shScale * k);
    if (magT > 0) glow(pl.x, pl.y - 40 * k, 62 * k, '94,177,239', 0.3 + Math.sin(time * 9) * 0.1);
    ctx.save();
    ctx.translate(pl.x, pl.y);
    ctx.scale(k, k);
    const sq = clamp(squash.v, -0.3, 0.3);
    if (state === 'over') {
      const t = clamp(overT / 0.6, 0, 1);
      if (t < 1) { ctx.translate(0, -36); ctx.rotate(t * TAU); ctx.translate(0, 36); }
      ctx.scale(1 - sq * 0.6, 1 + sq);
      scoutFront(true);
    } else if (state === 'menu') {
      scoutFront(false);
    } else {
      ctx.rotate(clamp(laneV * 0.045, -0.28, 0.28));
      ctx.scale(1 - sq * 0.6, 1 + sq);
      // quick turn-around as the run begins
      if (introT > 0) { const t = 1 - introT / 0.3; ctx.scale(Math.max(0.1, Math.abs(Math.cos(t * Math.PI))), 1); if (t < 0.5) { scoutFront(false); ctx.restore(); return; } }
      scoutBack();
    }
    ctx.restore();
  }

  function draw() {
    if (!ctx || !backdrop) return;
    ctx.save();
    if (shake > 0.3) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    ctx.drawImage(backdrop, 0, 0, W, H);
    for (const s of stars) ball(`rgba(255,244,204,${0.35 + 0.65 * Math.abs(Math.sin(time * 1.2 + s.p))})`, s.x * W, s.y * H, s.r * 0.85);
    drawTrack();
    const list = [];
    for (const t of scenery) list.push([t.z, drawScenery, t]);
    for (const o of obstacles) list.push([o.z, drawObstacle, o]);
    for (const it of items) list.push([it.z, drawItem, it]);
    list.push([state === 'over' ? -0.01 : 0, drawPlayer]);
    // after a crash the scout stays on top so the pose is readable
    list.sort((a, b) => (state === 'over' && (a[1] === drawPlayer || b[1] === drawPlayer)) ? (a[1] === drawPlayer ? 1 : -1) : b[0] - a[0]);
    for (const [, fn, arg] of list) fn(arg);

    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      if (p.star) {
        const a = p.r * 1.5, c = Math.cos(p.rot) * a, s = Math.sin(p.rot) * a;
        poly(p.color, [p.x + c, p.y + s, p.x - s * 0.3, p.y + c * 0.3, p.x - c, p.y - s, p.x + s * 0.3, p.y - c * 0.3]);
      } else ball(p.color, p.x, p.y, p.r);
    }
    ctx.textAlign = 'center'; ctx.font = '800 16px sans-serif';
    for (const p of pops) { ctx.globalAlpha = 1 - p.t / 0.7; ctx.fillStyle = '#8a5a00'; ctx.fillText('+1', p.x + 1, p.y - p.t * 45 + 1); ctx.fillStyle = '#ffe08a'; ctx.fillText('+1', p.x, p.y - p.t * 45); }
    ctx.globalAlpha = 1;

    if (!reduced && state === 'playing' && speed > 30) {
      const a = clamp((speed - 30) / 40, 0, 0.5);
      ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.lineWidth = 1.6; ctx.beginPath();
      for (let i = 0; i < 12; i++) {
        const side = i % 2 ? 1 : -1, t = (time * 2.6 + i * 0.37) % 1;
        const x = W * 0.5 + side * W * (0.34 + t * 0.2), yy = H * (0.3 + ((i * 0.131) % 0.55)) + t * H * 0.12;
        ctx.moveTo(x, yy); ctx.lineTo(x + side * 14, yy + 9);
      }
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,.75)';
    ctx.beginPath();
    for (const f of snow) { ctx.moveTo(f.x * W + 2 * f.z, f.y * H); ctx.arc(f.x * W, f.y * H, 2 * f.z, 0, TAU); }
    ctx.fill();
    ctx.restore();
    if (flash > 0) { ctx.fillStyle = `rgba(255,235,220,${flash * 0.6})`; ctx.fillRect(0, 0, W, H); }
  }

  function loop(now) {
    acc += Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    while (acc >= STEP) { update(STEP); acc -= STEP; }
    draw();
    rafId = requestAnimationFrame(loop);
  }

  function mount(el, options = {}) {
    unmount();
    canvas = el;
    ctx = canvas.getContext('2d');
    opts = options;
    reset(); state = 'menu';
    resize();
    if (window.ResizeObserver) { ro = new ResizeObserver(resize); ro.observe(canvas); }
    window.addEventListener('resize', resize);
    window.addEventListener('keydown', onKey);
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onCancel);
    wrap = canvas.closest('.runner-wrap');
    if (wrap) { wrap.addEventListener('pointerdown', onPad); wrap.addEventListener('click', onPad); }
    last = performance.now(); acc = 0;
    rafId = requestAnimationFrame(loop);
  }

  function unmount() {
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    if (ro) { ro.disconnect(); ro = null; }
    window.removeEventListener('resize', resize);
    window.removeEventListener('keydown', onKey);
    if (canvas) {
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onCancel);
    }
    if (wrap) { wrap.removeEventListener('pointerdown', onPad); wrap.removeEventListener('click', onPad); wrap = null; }
    canvas = null; ctx = null; backdrop = null; state = 'menu';
  }

  const isMounted = el => canvas === el;

  return { mount, unmount, isMounted, start, actLeft, actRight, actJump, actSlide };
})();
