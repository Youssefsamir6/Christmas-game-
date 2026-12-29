// Noelverse - Sleigh Dash (60fps 3-lane Christmas endless runner)
window.NoelGame = (() => {
  const LANES = [-1, 0, 1];
  let canvas = null, ctx = null, rafId = 0, last = 0, opts = {};
  let W = 0, H = 0, dpr = 1;
  let state = 'menu'; // menu | playing | over
  let lane = 0, laneX = 0, y = 0, vy = 0, slideT = 0, bob = 0, shake = 0;
  let speed = 24, dist = 0, coins = 0, magT = 0, spawnT = 0;
  let obstacles = [], items = [], particles = [];
  let sx = 0, sy = 0, swiping = false;

  const snow = Array.from({ length: 42 }, () => ({
    x: Math.random(), y: Math.random(), r: 1 + Math.random() * 2.2, s: 0.08 + Math.random() * 0.16, d: (Math.random() - 0.5) * 0.06
  }));
  const trees = Array.from({ length: 14 }, (_, i) => ({
    side: i % 2 === 0 ? -1 : 1, z: (i / 14) * 100 + Math.random() * 4, scale: 0.8 + Math.random() * 0.45
  }));
  const stars = Array.from({ length: 34 }, () => ({
    x: Math.random(), y: Math.random() * 0.36, r: 0.7 + Math.random() * 1.4, p: Math.random() * Math.PI * 2
  }));

  function resize() {
    if (!canvas || !ctx) return;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = canvas.clientWidth || 340;
    H = canvas.clientHeight || 480;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function project(wx, wy, wz) {
    const hz = H * 0.36, py = H * 0.86;
    const persp = 18 / (wz + 18);
    return {
      x: W * 0.5 + wx * (W * 0.255) * persp,
      y: hz + (py - hz) * persp - wy * 115 * persp,
      s: persp
    };
  }

  function burst(x, py, color, count) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2, spd = 45 + Math.random() * 140;
      particles.push({
        x, y: py, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 40,
        life: 0.35 + Math.random() * 0.25, max: 0.6, r: 2 + Math.random() * 3.5, color
      });
    }
  }

  function actLeft() { if (state === 'playing' && lane > -1) lane--; }
  function actRight() { if (state === 'playing' && lane < 1) lane++; }
  function actJump() {
    if (state !== 'playing') return;
    if (y <= 0.01) {
      vy = 2.65; slideT = 0;
      burst(W * 0.5 + laneX * W * 0.255, H * 0.85, '#fcf8ef', 7);
    }
  }
  function actSlide() {
    if (state !== 'playing') return;
    slideT = 0.62;
    if (y > 0) vy = Math.min(vy, -3.5);
  }

  function onKey(e) {
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (state === 'menu' || state === 'over') {
      if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); start(); }
      return;
    }
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') { e.preventDefault(); actLeft(); }
    else if (e.code === 'ArrowRight' || e.code === 'KeyD') { e.preventDefault(); actRight(); }
    else if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') { e.preventDefault(); actJump(); }
    else if (e.code === 'ArrowDown' || e.code === 'KeyS') { e.preventDefault(); actSlide(); }
  }

  function onDown(e) { sx = e.clientX; sy = e.clientY; swiping = true; }
  function onUp(e) {
    if (!swiping || state !== 'playing') { swiping = false; return; }
    const dx = e.clientX - sx, dy = e.clientY - sy;
    swiping = false;
    if (Math.hypot(dx, dy) < 22) { actJump(); return; }
    if (Math.abs(dx) > Math.abs(dy)) dx > 0 ? actRight() : actLeft();
    else dy > 0 ? actSlide() : actJump();
  }

  function spawnWave() {
    const zStart = 96, pattern = Math.random();
    if (pattern < 0.38) {
      const tLane = LANES[Math.floor(Math.random() * 3)];
      obstacles.push({ lane: tLane, z: zStart, type: 'train', len: 18 });
      const cLane = LANES.filter(l => l !== tLane)[Math.floor(Math.random() * 2)];
      for (let i = 0; i < 5; i++) items.push({ lane: cLane, z: zStart - 6 + i * 5.2, kind: 'coin' });
    } else if (pattern < 0.68) {
      const openLane = LANES[Math.floor(Math.random() * 3)];
      for (const l of LANES) {
        if (l === openLane) for (let i = 0; i < 3; i++) items.push({ lane: l, z: zStart + i * 5, kind: 'coin' });
        else obstacles.push({ lane: l, z: zStart, type: Math.random() < 0.5 ? 'low' : 'high', len: 3 });
      }
    } else if (pattern < 0.88) {
      const l = LANES[Math.floor(Math.random() * 3)];
      obstacles.push({ lane: l, z: zStart, type: Math.random() < 0.5 ? 'low' : 'high', len: 3 });
      items.push({ lane: l, z: zStart, kind: 'coin', arc: 0.55 });
      items.push({ lane: l, z: zStart - 5, kind: 'coin', arc: 0.2 });
      items.push({ lane: l, z: zStart + 5, kind: 'coin', arc: 0.2 });
    } else {
      const open = LANES[Math.floor(Math.random() * 3)];
      for (const l of LANES) if (l !== open) obstacles.push({ lane: l, z: zStart, type: 'train', len: 16 });
      items.push({ lane: open, z: zStart + 4, kind: Math.random() < 0.45 ? 'magnet' : 'coin' });
    }
  }

  function start() {
    state = 'playing';
    lane = 0; laneX = 0; y = 0; vy = 0; slideT = 0; shake = 0;
    speed = 24; dist = 0; coins = 0; magT = 0; spawnT = 0.6;
    obstacles = []; items = []; particles = [];
    if (opts.onStart) opts.onStart();
  }

  function gameOver() {
    state = 'over';
    shake = 12;
    const finalDist = Math.floor(dist);
    burst(W * 0.5 + laneX * W * 0.255, H * 0.8, '#e5484d', 18);
    burst(W * 0.5 + laneX * W * 0.255, H * 0.8, '#f2c45a', 14);
    if (opts.onOver) opts.onOver(finalDist, coins);
  }

  function update(dt) {
    for (const f of snow) {
      f.y += f.s * dt; f.x += f.d * dt;
      if (f.y > 1) { f.y = -0.02; f.x = Math.random(); }
      if (f.x < 0) f.x = 1; if (f.x > 1) f.x = 0;
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 320 * dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    if (shake > 0) shake = Math.max(0, shake - dt * 28);
    if (state !== 'playing') { bob += dt * 3; return; }

    speed = Math.min(54, 24 + dist * 0.032);
    dist += speed * dt * 0.45;
    bob += dt * (speed * 0.38);
    laneX += (lane - laneX) * Math.min(1, dt * 15);
    if (y > 0 || vy > 0) {
      vy -= 7.6 * dt; y += vy * dt;
      if (y < 0) { y = 0; vy = 0; }
    }
    if (slideT > 0) slideT = Math.max(0, slideT - dt);
    if (magT > 0) magT = Math.max(0, magT - dt);
    for (const tr of trees) {
      tr.z -= speed * dt;
      if (tr.z < -6) { tr.z += 106; tr.scale = 0.8 + Math.random() * 0.45; }
    }
    spawnT -= dt;
    if (spawnT <= 0) {
      spawnWave();
      spawnT = Math.max(0.68, 1.38 - (speed - 24) * 0.02);
    }
    for (let i = obstacles.length - 1; i >= 0; i--) {
      const o = obstacles[i];
      o.z -= speed * dt;
      const closeZ = o.type === 'train' ? (o.z < 5 && o.z + o.len > 0) : (o.z < 3.6 && o.z > -1.8);
      if (closeZ && Math.abs(o.lane - laneX) < 0.56) {
        if ((o.type === 'low' && y > 0.42) || (o.type === 'high' && slideT > 0)) {
          // cleared
        } else {
          gameOver(); return;
        }
      }
      if (o.z + o.len < -8) obstacles.splice(i, 1);
    }
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      it.z -= speed * dt;
      if (magT > 0 && it.kind === 'coin' && it.z < 26 && it.z > -2) {
        it.lane += (laneX - it.lane) * Math.min(1, dt * 12);
      }
      const closeZ = it.z < 4.2 && it.z > -2.5;
      if (!it.got && closeZ && Math.abs(it.lane - laneX) < 0.65) {
        const itemY = it.arc || 0;
        if (Math.abs(y - itemY) < 0.65 || (magT > 0 && it.kind === 'coin')) {
          it.got = true;
          const p = project(it.lane, itemY + 0.25, Math.max(0, it.z));
          if (it.kind === 'magnet') { magT = 6.5; burst(p.x, p.y, '#5eb1ef', 12); }
          else { coins++; burst(p.x, p.y, '#f2c45a', 7); }
        }
      }
      if (it.got || it.z < -6) items.splice(i, 1);
    }
    if (opts.onHud) opts.onHud(Math.floor(dist), coins, Math.ceil(magT));
  }

  function drawTree(tr) {
    const p = project(tr.side * 2.08, 0, tr.z);
    const s = p.s * 68 * tr.scale;
    ctx.fillStyle = '#5a3622';
    ctx.fillRect(p.x - s * 0.1, p.y - s * 0.25, s * 0.2, s * 0.28);
    ctx.fillStyle = '#0e4730';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - s * 1.45); ctx.lineTo(p.x - s * 0.58, p.y - s * 0.2); ctx.lineTo(p.x + s * 0.58, p.y - s * 0.2);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#eaf6f1';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - s * 1.45); ctx.lineTo(p.x - s * 0.26, p.y - s * 0.92); ctx.lineTo(p.x + s * 0.26, p.y - s * 0.92);
    ctx.closePath(); ctx.fill();
  }

  function drawObstacle(o) {
    if (o.type === 'train') {
      const pF = project(o.lane, 0, Math.max(0.5, o.z)), pB = project(o.lane, 0, o.z + o.len);
      const wF = W * 0.21 * pF.s, hF = 92 * pF.s, wB = W * 0.21 * pB.s, hB = 92 * pB.s;
      ctx.fillStyle = '#7c1420';
      ctx.beginPath();
      ctx.moveTo(pF.x - wF * 0.5, pF.y - hF); ctx.lineTo(pB.x - wB * 0.5, pB.y - hB);
      ctx.lineTo(pB.x + wB * 0.5, pB.y - hB); ctx.lineTo(pF.x + wF * 0.5, pF.y - hF);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f2efe6';
      ctx.fillRect(pF.x - wF * 0.5, pF.y - hF - 4 * pF.s, wF, 7 * pF.s);
      ctx.fillStyle = '#b81f32';
      ctx.beginPath(); ctx.roundRect(pF.x - wF * 0.5, pF.y - hF, wF, hF, 6 * pF.s); ctx.fill();
      ctx.fillStyle = '#f2c45a';
      ctx.fillRect(pF.x - wF * 0.08, pF.y - hF, wF * 0.16, hF);
      ctx.fillRect(pF.x - wF * 0.5, pF.y - hF * 0.56, wF, hF * 0.12);
      ctx.fillStyle = '#fff5c2';
      ctx.beginPath(); ctx.arc(pF.x, pF.y - hF * 0.24, Math.max(2, 7 * pF.s), 0, Math.PI * 2); ctx.fill();
    } else if (o.type === 'low') {
      const p = project(o.lane, 0, o.z), w = W * 0.22 * p.s, h = 28 * p.s;
      ctx.fillStyle = '#5f371e';
      ctx.beginPath(); ctx.roundRect(p.x - w * 0.5, p.y - h, w, h, 8 * p.s); ctx.fill();
      ctx.fillStyle = '#e5484d';
      ctx.fillRect(p.x - w * 0.35, p.y - h, w * 0.16, h);
      ctx.fillRect(p.x + w * 0.19, p.y - h, w * 0.16, h);
      ctx.fillStyle = '#fcf8ef';
      ctx.beginPath(); ctx.roundRect(p.x - w * 0.52, p.y - h - 3 * p.s, w * 1.04, 8 * p.s, 4 * p.s); ctx.fill();
    } else {
      const p = project(o.lane, 0, o.z), w = W * 0.24 * p.s, h = 88 * p.s;
      ctx.fillStyle = '#fcf8ef';
      ctx.fillRect(p.x - w * 0.48, p.y - h, w * 0.1, h);
      ctx.fillRect(p.x + w * 0.38, p.y - h, w * 0.1, h);
      ctx.fillStyle = '#b81f32';
      ctx.beginPath(); ctx.roundRect(p.x - w * 0.52, p.y - h, w * 1.04, h * 0.46, 5 * p.s); ctx.fill();
      ctx.fillStyle = '#fcf8ef';
      ctx.fillRect(p.x - w * 0.25, p.y - h, w * 0.14, h * 0.46);
      ctx.fillRect(p.x + w * 0.11, p.y - h, w * 0.14, h * 0.46);
      ctx.fillStyle = '#f2c45a';
      ctx.font = `bold ${Math.max(8, 13 * p.s)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('↓', p.x, p.y - h * 0.62);
    }
  }

  function drawItem(it) {
    const p = project(it.lane, (it.arc || 0) + 0.25 + Math.sin(bob * 1.6 + it.z) * 0.05, it.z);
    const r = Math.max(4, 14 * p.s);
    if (it.kind === 'magnet') {
      ctx.font = `${Math.max(10, 26 * p.s)}px sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('🧲', p.x, p.y);
    } else {
      ctx.save(); ctx.translate(p.x, p.y);
      ctx.fillStyle = 'rgba(242,196,90,0.28)';
      ctx.beginPath(); ctx.arc(0, 0, r * 1.35, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f2c45a';
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#182720';
      ctx.font = `bold ${Math.max(7, r * 1.15)}px sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('✧', 0, 1);
      ctx.restore();
    }
  }

  function drawPlayer() {
    const sh = project(laneX, 0, 0), pl = project(laneX, y, 0);
    const shScale = Math.max(0.45, 1 - y * 0.45);
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.beginPath(); ctx.ellipse(sh.x, sh.y + 4, 24 * shScale, 8 * shScale, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.translate(pl.x, pl.y + (y > 0 ? 0 : Math.sin(bob * 1.8) * 3));
    ctx.rotate((lane - laneX) * 0.28);
    if (slideT > 0) ctx.scale(1.18, 0.58);
    ctx.fillStyle = '#e5484d';
    ctx.beginPath();
    ctx.moveTo(-8, -32); ctx.quadraticCurveTo(-24 - Math.sin(bob * 2.5) * 6, -24, -18, -14); ctx.lineTo(-4, -22);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#b81f32';
    ctx.beginPath(); ctx.roundRect(-16, -46, 32, 42, 12); ctx.fill();
    ctx.fillStyle = '#fcf8ef';
    ctx.fillRect(-16, -12, 32, 8); ctx.fillRect(-3, -46, 6, 36);
    ctx.fillStyle = '#182720'; ctx.fillRect(-16, -24, 32, 6);
    ctx.fillStyle = '#f2c45a'; ctx.fillRect(-5, -26, 10, 10);
    ctx.fillStyle = '#ffd9bd';
    ctx.beginPath(); ctx.arc(0, -56, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#b81f32';
    ctx.beginPath(); ctx.moveTo(-14, -62); ctx.lineTo(0, -84); ctx.lineTo(14, -62); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fcf8ef';
    ctx.beginPath(); ctx.roundRect(-15, -66, 30, 7, 4); ctx.fill();
    ctx.beginPath(); ctx.arc(1, -84, 5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function draw() {
    ctx.save();
    if (shake > 0) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    const hz = H * 0.36;
    const sky = ctx.createLinearGradient(0, 0, 0, hz);
    sky.addColorStop(0, '#04120e'); sky.addColorStop(0.65, '#0f3629'); sky.addColorStop(1, '#1e5c45');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, hz + 4);
    for (const s of stars) {
      ctx.fillStyle = `rgba(255,244,204,${0.35 + 0.65 * Math.abs(Math.sin(bob * 0.4 + s.p))})`;
      ctx.beginPath(); ctx.arc(s.x * W, s.y * H, s.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#ffe9a6';
    ctx.beginPath(); ctx.arc(W * 0.8, H * 0.12, 22, 0, Math.PI * 2); ctx.fill();
    const gr = ctx.createLinearGradient(0, hz, 0, H);
    gr.addColorStop(0, '#184e39'); gr.addColorStop(0.25, '#c7dfd6'); gr.addColorStop(1, '#eef7f3');
    ctx.fillStyle = gr; ctx.fillRect(0, hz, W, H - hz);
    const tl = project(-1.55, 0, 100), tr = project(1.55, 0, 100), bl = project(-1.55, 0, -2), br = project(1.55, 0, -2);
    ctx.fillStyle = '#1b352c';
    ctx.beginPath(); ctx.moveTo(tl.x, tl.y); ctx.lineTo(tr.x, tr.y); ctx.lineTo(br.x, br.y); ctx.lineTo(bl.x, bl.y); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#f2c45a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(tl.x, tl.y); ctx.lineTo(bl.x, bl.y); ctx.moveTo(tr.x, tr.y); ctx.lineTo(br.x, br.y); ctx.stroke();
    ctx.strokeStyle = 'rgba(252,248,239,0.55)'; ctx.lineWidth = 2;
    for (const lx of [-0.5, 0.5]) {
      const a = project(lx, 0, 100), b = project(lx, 0, -2);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    trees.slice().sort((a, b) => b.z - a.z).forEach(drawTree);
    [...obstacles.map(o => ({ z: o.z, d: () => drawObstacle(o) })), ...items.map(it => ({ z: it.z, d: () => drawItem(it) }))]
      .sort((a, b) => b.z - a.z).forEach(x => x.d());
    drawPlayer();
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    for (const f of snow) { ctx.beginPath(); ctx.arc(f.x * W, f.y * H, f.r, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }

  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    draw();
    rafId = requestAnimationFrame(loop);
  }

  function mount(el, options = {}) {
    unmount();
    canvas = el;
    ctx = canvas.getContext('2d');
    opts = options;
    state = 'menu';
    lane = 0; laneX = 0; y = 0; vy = 0; slideT = 0; shake = 0; obstacles = []; items = []; particles = [];
    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('keydown', onKey);
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointerup', onUp);
    last = performance.now();
    rafId = requestAnimationFrame(loop);
  }

  function unmount() {
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    window.removeEventListener('resize', resize);
    window.removeEventListener('keydown', onKey);
    if (canvas) {
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointerup', onUp);
    }
    canvas = null; ctx = null; state = 'menu';
  }

  return { mount, unmount, start, actLeft, actRight, actJump, actSlide };
})();
