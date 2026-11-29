/* Chin Down — arena and fighter artwork (canvas 2D). Original designs. */
(function (root) {
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  function rgb(hex) { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
  function shade(hex, k) { const [r, g, b] = rgb(hex); return 'rgb(' + clamp(Math.round(r * k), 0, 255) + ',' + clamp(Math.round(g * k), 0, 255) + ',' + clamp(Math.round(b * k), 0, 255) + ')'; }
  function rgba(hex, a) { const [r, g, b] = rgb(hex); return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')'; }

  /* ---------------- arena ---------------- */
  let cache = null;
  function seeded(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
  function buildArena(w, h) {
    // Underground fight club: concrete, chain-link, bare bulbs, red neon, smoke.
    const cv = document.createElement('canvas'); const pad = 0.12;
    cv.width = Math.ceil(w * (1 + pad * 2)); cv.height = Math.ceil(h * (1 + pad * 2));
    const c = cv.getContext('2d'), W = cv.width, H = cv.height, R = seeded(11);
    // concrete wall
    let g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#07070a'); g.addColorStop(0.5, '#121114'); g.addColorStop(1, '#0b0a0d');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    for (let i = 0; i < W * H / 260; i++) { const v = Math.floor(R() * 40); c.fillStyle = 'rgba(' + (v + 30) + ',' + (v + 28) + ',' + (v + 32) + ',' + (0.05 + R() * 0.08) + ')'; c.fillRect(R() * W, R() * H * 0.7, 1 + R() * 2, 1 + R() * 2); }
    // concrete slab seams + water stains
    c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = 2;
    for (let x = R() * W * 0.2; x < W; x += W * (0.18 + R() * 0.08)) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H * 0.62); c.stroke(); }
    c.beginPath(); c.moveTo(0, H * 0.3); c.lineTo(W, H * 0.3); c.stroke();
    for (let i = 0; i < 9; i++) { const x = R() * W, sg = c.createLinearGradient(0, H * 0.3, 0, H * (0.4 + R() * 0.2)); sg.addColorStop(0, 'rgba(0,0,0,.35)'); sg.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = sg; c.fillRect(x, H * 0.3, W * (0.01 + R() * 0.03), H * 0.3); }
    // red neon tube along the wall
    c.save(); c.globalCompositeOperation = 'lighter';
    const ny = H * 0.2;
    for (const [lw, a] of [[H * 0.05, 0.05], [H * 0.02, 0.12], [H * 0.006, 0.9]]) { c.strokeStyle = 'rgba(255,30,70,' + a + ')'; c.lineWidth = lw; c.lineCap = 'round'; c.beginPath(); c.moveTo(W * 0.18, ny); c.lineTo(W * 0.82, ny); c.stroke(); }
    const ng = c.createLinearGradient(0, ny, 0, H * 0.6); ng.addColorStop(0, 'rgba(255,20,60,.18)'); ng.addColorStop(1, 'rgba(255,20,60,0)'); c.fillStyle = ng; c.fillRect(0, ny, W, H * 0.45);
    // purple fill light from the sides
    const pl = c.createRadialGradient(0, H * 0.45, 0, 0, H * 0.45, W * 0.45); pl.addColorStop(0, 'rgba(120,40,200,.16)'); pl.addColorStop(1, 'rgba(120,40,200,0)'); c.fillStyle = pl; c.fillRect(0, 0, W, H);
    const pr = c.createRadialGradient(W, H * 0.45, 0, W, H * 0.45, W * 0.45); pr.addColorStop(0, 'rgba(120,40,200,.16)'); pr.addColorStop(1, 'rgba(120,40,200,0)'); c.fillStyle = pr; c.fillRect(0, 0, W, H);
    c.restore();
    // crowd behind the fence: dark heads, red rim light from the neon
    const top = H * 0.32, bottom = H * 0.62;
    for (let row = 0; row < 7; row++) {
      const k = row / 6, y = lerp(top, bottom, k), sz = lerp(H * 0.022, H * 0.04, k);
      for (let x = -sz; x < W + sz; x += sz * lerp(1.5, 2.1, R())) {
        if (R() < 0.12) continue;
        const hx = x + (R() - 0.5) * sz, hy = y + (R() - 0.5) * sz * 0.5, s = sz * lerp(0.85, 1.2, R());
        const tone = Math.floor(lerp(8, 18, k) + R() * 6);
        c.fillStyle = 'rgb(' + tone + ',' + tone + ',' + (tone + 3) + ')';
        c.beginPath(); c.ellipse(hx, hy + s * 1.2, s * 1.1, s * 0.8, 0, Math.PI, 0); c.fill();
        c.beginPath(); c.arc(hx, hy, s * 0.48, 0, 7); c.fill();
        c.strokeStyle = 'rgba(255,40,80,' + (0.05 + R() * 0.08) + ')'; c.lineWidth = Math.max(1, s * 0.07);
        c.beginPath(); c.arc(hx, hy, s * 0.46, Math.PI * 1.2, Math.PI * 1.8); c.stroke();
        if (R() < 0.05) { c.fillStyle = 'rgba(255,180,90,.5)'; c.beginPath(); c.arc(hx + s * 0.3, hy + s * 0.2, s * 0.06, 0, 7); c.fill(); } // cigarette ember
      }
    }
    // chain-link fence
    c.strokeStyle = 'rgba(150,150,160,.16)'; c.lineWidth = 1.2;
    const cell = H * 0.035, fTop = H * 0.24, fBot = H * 0.66;
    for (let x = -H; x < W + H; x += cell) {
      c.beginPath(); c.moveTo(x, fTop); c.lineTo(x + (fBot - fTop), fBot); c.stroke();
      c.beginPath(); c.moveTo(x, fBot); c.lineTo(x + (fBot - fTop), fTop); c.stroke();
    }
    c.fillStyle = '#1c1b20'; c.fillRect(0, fTop - H * 0.008, W, H * 0.012);
    for (let x = W * 0.08; x < W; x += W * 0.21) { c.fillStyle = '#18171c'; c.fillRect(x, fTop, H * 0.01, fBot - fTop); }
    // bare hanging bulbs with light cones
    c.save(); c.globalCompositeOperation = 'lighter';
    [[0.5, 1.0], [0.24, 0.55], [0.76, 0.55]].forEach(([fx, pw]) => {
      const lx = W * fx, ly = H * 0.11;
      c.strokeStyle = 'rgba(60,60,60,1)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(lx, 0); c.lineTo(lx, ly - H * 0.015); c.stroke();
      const cg = c.createLinearGradient(0, ly, 0, H * 0.8); cg.addColorStop(0, 'rgba(255,200,140,' + 0.16 * pw + ')'); cg.addColorStop(1, 'rgba(255,200,140,0)');
      c.fillStyle = cg; c.beginPath(); c.moveTo(lx - H * 0.02, ly); c.lineTo(lx + H * 0.02, ly); c.lineTo(lx + H * 0.36 * pw + H * 0.1, H * 0.8); c.lineTo(lx - H * 0.36 * pw - H * 0.1, H * 0.8); c.closePath(); c.fill();
      const lg = c.createRadialGradient(lx, ly, 0, lx, ly, H * 0.09 * pw + H * 0.02); lg.addColorStop(0, 'rgba(255,240,210,1)'); lg.addColorStop(0.15, 'rgba(255,190,120,.55)'); lg.addColorStop(1, 'rgba(255,170,90,0)');
      c.fillStyle = lg; c.fillRect(lx - H * 0.15, ly - H * 0.15, H * 0.3, H * 0.3);
    });
    c.restore();
    // smoke
    for (let i = 0; i < 26; i++) { const x = R() * W, y = H * (0.15 + R() * 0.5), r = H * (0.08 + R() * 0.18); const sm = c.createRadialGradient(x, y, 0, x, y, r); sm.addColorStop(0, 'rgba(160,150,170,' + (0.03 + R() * 0.04) + ')'); sm.addColorStop(1, 'rgba(160,150,170,0)'); c.fillStyle = sm; c.fillRect(x - r, y - r, r * 2, r * 2); }
    return { cv, w, h, pad };
  }
  const flashes = [];
  function ringBg(c, w, h, off, t) {
    if (!cache || cache.w !== w || cache.h !== h) cache = buildArena(w, h);
    const px = (off.x || 0) * 0.12, py = (off.y || 0) * 0.12;
    c.drawImage(cache.cv, -cache.pad * w + px, -cache.pad * h + py, cache.cv.width, cache.cv.height);
    // crowd camera flashes
    if (t != null) {
      if (Math.random() < 0.012) flashes.push({ x: Math.random() * w, y: h * (0.2 + Math.random() * 0.35), t });
      c.save(); c.globalCompositeOperation = 'lighter';
      for (let i = flashes.length - 1; i >= 0; i--) {
        const f = flashes[i], a = 1 - (t - f.t) / 160; if (a <= 0) { flashes.splice(i, 1); continue; }
        const r = h * 0.03; const g = c.createRadialGradient(f.x + px, f.y + py, 0, f.x + px, f.y + py, r); g.addColorStop(0, 'rgba(255,235,220,' + 0.6 * a + ')'); g.addColorStop(1, 'rgba(255,235,220,0)');
        c.fillStyle = g; c.fillRect(f.x + px - r, f.y + py - r, r * 2, r * 2);
      }
      c.restore();
    }
    // the ring (moves more than the crowd: closer to you)
    const rx = (off.x || 0) * 0.35, ry = (off.y || 0) * 0.35;
    const floorY = h * 0.66 + ry;
    // canvas floor with spotlight pool
    let g = c.createLinearGradient(0, floorY, 0, h); g.addColorStop(0, '#24201f'); g.addColorStop(1, '#0d0b0b');
    c.fillStyle = g; c.beginPath(); c.moveTo(-w * 0.2 + rx, floorY); c.lineTo(w * 1.2 + rx, floorY); c.lineTo(w * 1.6, h); c.lineTo(-w * 0.6, h); c.closePath(); c.fill();
    const pool = c.createRadialGradient(w / 2 + rx, floorY + h * 0.12, 0, w / 2 + rx, floorY + h * 0.12, w * 0.45); pool.addColorStop(0, 'rgba(255,200,150,.2)'); pool.addColorStop(1, 'rgba(255,240,215,0)');
    c.fillStyle = pool; c.fillRect(0, floorY, w, h - floorY);
    // far ropes + corner posts
    const postL = w * 0.04 + rx, postR = w * 0.96 + rx, postTop = h * 0.27 + ry;
    const ropes = [0.33, 0.42, 0.51, 0.6];
    ropes.forEach((r, i) => {
      const y = h * r + ry, sag = h * 0.012;
      c.lineWidth = Math.max(2, h * 0.007); c.lineCap = 'round';
      c.strokeStyle = i % 2 ? '#2a2a30' : '#8e1022';
      c.beginPath(); c.moveTo(postL, y); c.quadraticCurveTo((postL + postR) / 2, y + sag, postR, y); c.stroke();
      c.strokeStyle = 'rgba(255,190,140,.22)'; c.lineWidth = 1; c.beginPath(); c.moveTo(postL, y - 1.5); c.quadraticCurveTo((postL + postR) / 2, y + sag - 1.5, postR, y - 1.5); c.stroke();
    });
    [[postL, '#1d1c21'], [postR, '#1d1c21']].forEach(([x, col]) => {
      c.fillStyle = '#2a2e38'; c.fillRect(x - h * 0.008, postTop, h * 0.016, floorY - postTop);
      c.fillStyle = col; const pw = h * 0.03; c.beginPath(); c.roundRect ? c.roundRect(x - pw / 2, h * 0.31 + ry, pw, h * 0.31, pw * 0.4) : c.rect(x - pw / 2, h * 0.31 + ry, pw, h * 0.31); c.fill();
      c.fillStyle = 'rgba(255,255,255,.15)'; c.fillRect(x - pw / 2 + 2, h * 0.31 + ry + 4, pw * 0.25, h * 0.31 - 8);
    });
    // apron edge
    c.fillStyle = '#0c0e14'; c.fillRect(-10, floorY - h * 0.006, w + 20, h * 0.012);
    // vignette
    const v = c.createRadialGradient(w / 2, h * 0.5, Math.min(w, h) * 0.35, w / 2, h * 0.5, Math.max(w, h) * 0.85);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.78)'); c.fillStyle = v; c.fillRect(0, 0, w, h);
  }

  /* ---------------- glove ---------------- */
  function glove(c, x, y, r, dir, col, trim) {
    c.save(); c.translate(x, y);
    // drop shadow
    c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(r * 0.08, r * 0.14, r * 1.02, r * 1.1, 0, 0, 7); c.fill();
    // main padded fist
    let g = c.createRadialGradient(-r * 0.35, -r * 0.45, r * 0.05, 0, 0, r * 1.15);
    g.addColorStop(0, shade(col, 1.55)); g.addColorStop(0.35, col); g.addColorStop(0.85, shade(col, 0.55)); g.addColorStop(1, shade(col, 0.35));
    c.fillStyle = g; c.beginPath();
    c.moveTo(-r * 0.95, r * 0.15);
    c.bezierCurveTo(-r * 1.05, -r * 0.75, -r * 0.45, -r * 1.12, r * 0.1, -r * 1.08);
    c.bezierCurveTo(r * 0.75, -r * 1.02, r * 1.02, -r * 0.5, r * 0.98, r * 0.12);
    c.bezierCurveTo(r * 0.95, r * 0.7, r * 0.55, r * 0.95, 0, r * 0.95);
    c.bezierCurveTo(-r * 0.55, r * 0.95, -r * 0.9, r * 0.7, -r * 0.95, r * 0.15);
    c.fill();
    // knuckle crease + finger roll
    c.strokeStyle = 'rgba(0,0,0,.28)'; c.lineWidth = Math.max(1, r * 0.05);
    c.beginPath(); c.moveTo(-r * 0.7, -r * 0.2); c.quadraticCurveTo(0, -r * 0.42, r * 0.72, -r * 0.18); c.stroke();
    // thumb
    g = c.createRadialGradient(dir * r * 0.6, r * 0.05, r * 0.02, dir * r * 0.75, r * 0.25, r * 0.5);
    g.addColorStop(0, shade(col, 1.25)); g.addColorStop(1, shade(col, 0.6));
    c.fillStyle = g; c.beginPath(); c.ellipse(dir * r * 0.78, r * 0.22, r * 0.28, r * 0.46, dir * 0.45, 0, 7); c.fill();
    c.strokeStyle = 'rgba(0,0,0,.25)'; c.stroke();
    // cuff with stripe
    c.fillStyle = '#ececec'; c.beginPath(); c.ellipse(0, r * 0.95, r * 0.66, r * 0.24, 0, 0, 7); c.fill();
    c.fillStyle = trim || '#c9a227'; c.beginPath(); c.ellipse(0, r * 0.95, r * 0.66, r * 0.07, 0, 0, 7); c.fill();
    // specular highlight
    c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.ellipse(-r * 0.38, -r * 0.6, r * 0.28, r * 0.13, -0.6, 0, 7); c.fill();
    c.restore();
  }

  /* ---------------- fighter ---------------- */
  function limb(c, ax, ay, bx, by, w1, w2, col, k, veins) {
    col = k ? shade(col, k).replace(/rgb\((\d+),(\d+),(\d+)\)/, (m, r, g, b) => '#' + [r, g, b].map(v => (+v).toString(16).padStart(2, '0')).join('')) : col;
    const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
    const g = c.createLinearGradient(ax + nx * w1, ay + ny * w1, ax - nx * w1, ay - ny * w1);
    g.addColorStop(0, shade(col, 1.18)); g.addColorStop(0.5, col); g.addColorStop(1, shade(col, 0.55));
    c.fillStyle = g; c.beginPath();
    c.moveTo(ax + nx * w1, ay + ny * w1);
    c.quadraticCurveTo((ax + bx) / 2 + nx * (w1 + w2) * 0.62, (ay + by) / 2 + ny * (w1 + w2) * 0.62, bx + nx * w2, by + ny * w2);
    c.lineTo(bx - nx * w2, by - ny * w2);
    c.quadraticCurveTo((ax + bx) / 2 - nx * (w1 + w2) * 0.55, (ay + by) / 2 - ny * (w1 + w2) * 0.55, ax - nx * w1, ay - ny * w1);
    c.closePath(); c.fill();
    c.beginPath(); c.arc(bx, by, w2 * 0.98, 0, 7); c.fill();
    // muscle highlight along the lit side + sheen
    c.strokeStyle = 'rgba(255,245,230,.22)'; c.lineWidth = Math.max(1.5, w1 * 0.35); c.lineCap = 'round';
    c.beginPath(); c.moveTo(ax + nx * w1 * 0.45 + dx * 0.15, ay + ny * w1 * 0.45 + dy * 0.15); c.quadraticCurveTo((ax + bx) / 2 + nx * (w1 + w2) * 0.5, (ay + by) / 2 + ny * (w1 + w2) * 0.5, bx + nx * w2 * 0.4 - dx * 0.15, by + ny * w2 * 0.4 - dy * 0.15); c.stroke();
    if (veins) {
      c.strokeStyle = 'rgba(40,10,5,.22)'; c.lineWidth = Math.max(1, w2 * 0.12);
      c.beginPath(); c.moveTo(ax + dx * 0.15, ay + dy * 0.15); c.bezierCurveTo(ax + dx * 0.4 + nx * w1 * 0.3, ay + dy * 0.4 + ny * w1 * 0.3, ax + dx * 0.6 - nx * w1 * 0.2, ay + dy * 0.6 - ny * w1 * 0.2, ax + dx * 0.85, ay + dy * 0.85); c.stroke();
    }
  }
  function drawHead(c, cx, cy, s, look, tell) {
    const skin = look.skin, hw = s * 0.094, hh = s * 0.118;
    // ears
    c.fillStyle = shade(skin, 0.8);
    c.beginPath(); c.ellipse(cx - hw * 1.02, cy + hh * 0.05, hw * 0.2, hh * 0.24, 0, 0, 7); c.fill();
    c.beginPath(); c.ellipse(cx + hw * 1.02, cy + hh * 0.05, hw * 0.2, hh * 0.24, 0, 0, 7); c.fill();
    // skull + jaw
    const g = c.createRadialGradient(cx - hw * 0.35, cy - hh * 0.45, hw * 0.1, cx, cy, hh * 1.15);
    g.addColorStop(0, shade(skin, 1.28)); g.addColorStop(0.55, skin); g.addColorStop(1, shade(skin, 0.58));
    c.fillStyle = g; c.beginPath();
    c.moveTo(cx - hw, cy - hh * 0.1);
    c.bezierCurveTo(cx - hw * 1.02, cy - hh * 1.05, cx + hw * 1.02, cy - hh * 1.05, cx + hw, cy - hh * 0.1);
    c.bezierCurveTo(cx + hw * 0.98, cy + hh * 0.45, cx + hw * 0.62, cy + hh * 0.95, cx, cy + hh * 1.02);
    c.bezierCurveTo(cx - hw * 0.62, cy + hh * 0.95, cx - hw * 0.98, cy + hh * 0.45, cx - hw, cy - hh * 0.1);
    c.fill();
    // jaw shadow + cheekbones
    c.fillStyle = 'rgba(0,0,0,.14)'; c.beginPath(); c.ellipse(cx, cy + hh * 0.78, hw * 0.62, hh * 0.22, 0, 0, Math.PI); c.fill();
    // hair
    const hair = look.hair || 'buzz', hc = look.hairCol || '#15110f';
    c.fillStyle = hc;
    if (hair === 'buzz' || hair === 'fade' || hair === 'curly') {
      c.beginPath(); c.moveTo(cx - hw * 1.0, cy - hh * (hair === 'fade' ? 0.35 : 0.15));
      c.bezierCurveTo(cx - hw * 1.05, cy - hh * 1.12, cx + hw * 1.05, cy - hh * 1.12, cx + hw * 1.0, cy - hh * (hair === 'fade' ? 0.35 : 0.15));
      c.bezierCurveTo(cx + hw * 0.7, cy - hh * 0.62, cx - hw * 0.7, cy - hh * 0.62, cx - hw * 1.0, cy - hh * (hair === 'fade' ? 0.35 : 0.15)); c.fill();
      if (hair === 'curly') for (let i = 0; i < 14; i++) { const a = Math.PI * (1.05 + 0.9 * i / 13); c.beginPath(); c.arc(cx + Math.cos(a) * hw * 0.92, cy - hh * 0.32 + Math.sin(a) * hh * 0.75, hw * 0.17, 0, 7); c.fill(); }
      if (hair === 'fade') { c.fillStyle = rgba(hc, 0.35); c.fillRect(cx - hw * 1.0, cy - hh * 0.38, hw * 0.18, hh * 0.4); c.fillRect(cx + hw * 0.82, cy - hh * 0.38, hw * 0.18, hh * 0.4); }
    } else if (hair === 'braids') {
      c.beginPath(); c.ellipse(cx, cy - hh * 0.55, hw * 1.02, hh * 0.55, 0, Math.PI, 0); c.fill();
      c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = 1.5;
      for (let i = -3; i <= 3; i++) { c.beginPath(); c.moveTo(cx + i * hw * 0.26, cy - hh * 1.0); c.lineTo(cx + i * hw * 0.3, cy - hh * 0.55); c.stroke(); }
    } else if (hair === 'bald') {
      c.fillStyle = 'rgba(255,255,255,.22)'; c.beginPath(); c.ellipse(cx - hw * 0.25, cy - hh * 0.75, hw * 0.35, hh * 0.12, -0.3, 0, 7); c.fill();
    }
    // brows (lower and harder on a tell)
    const by = cy - hh * (tell ? 0.22 : 0.28);
    c.strokeStyle = shade(hc, 1.0); c.lineCap = 'round'; c.lineWidth = Math.max(2, s * 0.011);
    c.beginPath(); c.moveTo(cx - hw * 0.72, by - hh * 0.04); c.lineTo(cx - hw * 0.16, by + hh * 0.05); c.stroke();
    c.beginPath(); c.moveTo(cx + hw * 0.72, by - hh * 0.04); c.lineTo(cx + hw * 0.16, by + hh * 0.05); c.stroke();
    // eyes
    const ey = cy - hh * 0.12;
    for (const sx of [-1, 1]) {
      c.fillStyle = 'rgba(240,235,225,.9)'; c.beginPath(); c.ellipse(cx + sx * hw * 0.42, ey, hw * 0.2, hh * 0.06, 0, 0, 7); c.fill();
      c.fillStyle = tell ? '#5a0d0d' : '#1d1410'; c.beginPath(); c.arc(cx + sx * hw * 0.42, ey, hh * 0.05, 0, 7); c.fill();
      c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(cx + sx * hw * 0.42, ey - hh * 0.06, hw * 0.24, hh * 0.05, 0, Math.PI, 0); c.fill();
    }
    // nose
    c.fillStyle = 'rgba(0,0,0,.2)'; c.beginPath(); c.moveTo(cx - hw * 0.05, ey + hh * 0.05); c.lineTo(cx - hw * 0.2, cy + hh * 0.3); c.lineTo(cx + hw * 0.2, cy + hh * 0.3); c.closePath(); c.fill();
    c.fillStyle = shade(skin, 1.12); c.beginPath(); c.ellipse(cx, cy + hh * 0.24, hw * 0.17, hh * 0.08, 0, 0, 7); c.fill();
    c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.arc(cx - hw * 0.09, cy + hh * 0.3, hw * 0.045, 0, 7); c.arc(cx + hw * 0.09, cy + hh * 0.3, hw * 0.045, 0, 7); c.fill();
    // beard
    if (look.beard) { c.fillStyle = rgba(hc, 0.85); c.beginPath(); c.moveTo(cx - hw * 0.9, cy + hh * 0.25); c.bezierCurveTo(cx - hw * 0.7, cy + hh * 1.1, cx + hw * 0.7, cy + hh * 1.1, cx + hw * 0.9, cy + hh * 0.25); c.bezierCurveTo(cx + hw * 0.5, cy + hh * 0.62, cx - hw * 0.5, cy + hh * 0.62, cx - hw * 0.9, cy + hh * 0.25); c.fill(); }
    // lips with mouthguard showing
    c.fillStyle = shade(skin, 0.62); c.beginPath(); c.ellipse(cx, cy + hh * 0.55, hw * 0.34, hh * 0.08, 0, 0, 7); c.fill();
    c.fillStyle = look.guard || '#e5e7eb'; c.beginPath(); c.ellipse(cx, cy + hh * 0.55, hw * 0.26, hh * 0.035, 0, 0, 7); c.fill();
  }

  /* st: {cx, cy, s, look, southpaw, crouch, tell, gloves:{lead,rear}, front, lean} */
  function drawFighter(c, st) {
    const { cx, s, look } = st; const cy = st.cy + (st.crouch || 0);
    const skin = look.skin, side = st.southpaw ? -1 : 1;
    const neckY = cy + s * 0.09, shY = cy + s * 0.17, shW = s * 0.25 * (look.h > 1 ? 1.06 : 1), waistY = cy + s * 0.64, waistW = s * 0.15;
    // body mechanics: twist (+ = lead shoulder driving forward), lean (+ = upper body to viewer's right), breathing
    const tw = clamp(st.twist || 0, -1, 1), ln = clamp(st.lean || 0, -1.2, 1.2), br = st.breath || 0;
    const sxs = (1 - 0.14 * Math.abs(tw)) * (1 + br * 0.012), kSh = -ln * 0.16;
    const T = (x, y) => ({ x: cx + (x - cx) * sxs + (y - waistY) * kSh, y });
    // floor shadow
    c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(cx, cy + s * 1.45, s * 0.42, s * 0.06, 0, 0, 7); c.fill();
    // trunks
    const tg = c.createLinearGradient(cx - s * 0.3, 0, cx + s * 0.3, 0); tg.addColorStop(0, shade(look.trunks, 0.45)); tg.addColorStop(0.45, shade(look.trunks, 1.15)); tg.addColorStop(1, shade(look.trunks, 0.4));
    c.fillStyle = tg; c.beginPath(); c.moveTo(cx - waistW * 1.12, waistY); c.lineTo(cx + waistW * 1.12, waistY);
    c.lineTo(cx + s * 0.27, cy + s * 1.38); c.lineTo(cx + s * 0.02, cy + s * 1.38); c.lineTo(cx, cy + s * 1.0); c.lineTo(cx - s * 0.02, cy + s * 1.38); c.lineTo(cx - s * 0.27, cy + s * 1.38); c.closePath(); c.fill();
    c.fillStyle = rgba(look.trim, 0.85); c.fillRect(cx + s * 0.19, waistY + s * 0.08, s * 0.016, s * 0.5); c.fillRect(cx - s * 0.206, waistY + s * 0.08, s * 0.016, s * 0.5);
    // waistband
    const wb = c.createLinearGradient(0, waistY - s * 0.02, 0, waistY + s * 0.07); wb.addColorStop(0, shade(look.trim, 1.2)); wb.addColorStop(1, shade(look.trim, 0.65));
    c.fillStyle = wb; c.beginPath(); c.moveTo(cx - waistW * 1.15, waistY - s * 0.015); c.quadraticCurveTo(cx, waistY + s * 0.01, cx + waistW * 1.15, waistY - s * 0.015); c.lineTo(cx + waistW * 1.15, waistY + s * 0.065); c.quadraticCurveTo(cx, waistY + s * 0.09, cx - waistW * 1.15, waistY + s * 0.065); c.closePath(); c.fill();
    c.save(); c.translate(cx, waistY); c.transform(sxs, 0, kSh, 1, 0, 0); c.translate(-cx, -waistY);
    // torso (V-shape with lats)
    const bg = c.createLinearGradient(cx - shW * 1.1, 0, cx + shW * 1.1, 0);
    bg.addColorStop(0, shade(skin, 0.42)); bg.addColorStop(0.22, shade(skin, 1.12)); bg.addColorStop(0.45, shade(skin, 1.22)); bg.addColorStop(0.75, shade(skin, 0.82)); bg.addColorStop(1, shade(skin, 0.36));
    c.fillStyle = bg; c.beginPath();
    c.moveTo(cx - s * 0.05, neckY);
    c.quadraticCurveTo(cx - shW * 0.55, shY - s * 0.05, cx - shW * 1.02, shY + s * 0.02);
    c.quadraticCurveTo(cx - shW * 1.08, shY + s * 0.18, cx - shW * 0.82, shY + s * 0.3);
    c.quadraticCurveTo(cx - waistW * 1.15, waistY - s * 0.12, cx - waistW * 1.12, waistY);
    c.lineTo(cx + waistW * 1.12, waistY);
    c.quadraticCurveTo(cx + waistW * 1.15, waistY - s * 0.12, cx + shW * 0.82, shY + s * 0.3);
    c.quadraticCurveTo(cx + shW * 1.08, shY + s * 0.18, cx + shW * 1.02, shY + s * 0.02);
    c.quadraticCurveTo(cx + shW * 0.55, shY - s * 0.05, cx + s * 0.05, neckY);
    c.closePath(); c.fill();
    // --- sculpted muscle, key light from upper-left, sweat sheen ---
    const hl = (x, y, rx, ry, rot, a) => { c.fillStyle = 'rgba(255,248,235,' + a + ')'; c.beginPath(); c.ellipse(x, y, rx, ry, rot || 0, 0, 7); c.fill(); };
    const dk = (a) => 'rgba(20,8,4,' + a + ')';
    // pecs: full plates with a hard shadow line underneath
    for (const sx of [-1, 1]) {
      const px = cx + sx * shW * 0.43, py = shY + s * 0.085;
      const pg = c.createRadialGradient(px - s * 0.04, py - s * 0.04, s * 0.01, px, py, shW * 0.6);
      pg.addColorStop(0, shade(skin, sx < 0 ? 1.32 : 1.12)); pg.addColorStop(0.65, shade(skin, sx < 0 ? 1.0 : 0.85)); pg.addColorStop(1, shade(skin, 0.6));
      c.fillStyle = pg; c.beginPath();
      c.moveTo(cx + sx * s * 0.006, shY + s * 0.005);
      c.quadraticCurveTo(cx + sx * shW * 0.72, shY - s * 0.012, cx + sx * shW * 0.9, shY + s * 0.05);
      c.quadraticCurveTo(cx + sx * shW * 0.86, shY + s * 0.15, cx + sx * shW * 0.55, shY + s * 0.18);
      c.quadraticCurveTo(cx + sx * shW * 0.22, shY + s * 0.2, cx + sx * s * 0.006, shY + s * 0.165);
      c.closePath(); c.fill();
      c.strokeStyle = dk(0.38); c.lineWidth = Math.max(1.5, s * 0.009);
      c.beginPath(); c.moveTo(cx + sx * shW * 0.88, shY + s * 0.1); c.quadraticCurveTo(cx + sx * shW * 0.55, shY + s * 0.205, cx + sx * s * 0.008, shY + s * 0.168); c.stroke();
      hl(px - sx * s * 0.0 - s * 0.03, py - s * 0.035, shW * 0.22, s * 0.018, -0.2, sx < 0 ? 0.28 : 0.14);
    }
    // sternum groove
    c.strokeStyle = dk(0.3); c.lineWidth = Math.max(1, s * 0.006); c.beginPath(); c.moveTo(cx, shY + s * 0.01); c.lineTo(cx, shY + s * 0.17); c.stroke();
    // serratus (finger-like shadows on the ribs)
    for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) {
      const y = shY + s * (0.2 + i * 0.035), x = cx + sx * shW * (0.68 - i * 0.04);
      c.fillStyle = dk(0.16); c.beginPath(); c.ellipse(x, y, s * 0.022, s * 0.008, sx * 0.5, 0, 7); c.fill();
      hl(x - sx * s * 0.004, y - s * 0.008, s * 0.018, s * 0.005, sx * 0.5, 0.09);
    }
    // eight-pack: raised blocks, deep grooves, light on the top edge of each block
    const absTop = shY + s * 0.205;
    for (let r = 0; r < 3; r++) for (const sx of [-1, 1]) {
      const bw = s * (0.07 - r * 0.004), bh = s * 0.07, ax = cx + sx * (bw * 0.5 + s * 0.006), ay = absTop + s * 0.01 + r * s * 0.085;
      const ag = c.createRadialGradient(ax - s * 0.012, ay - bh * 0.3, s * 0.004, ax, ay, bw * 0.9);
      ag.addColorStop(0, shade(skin, sx < 0 ? 1.18 : 1.05)); ag.addColorStop(1, shade(skin, 0.85));
      c.fillStyle = ag; c.beginPath(); c.ellipse(ax, ay, bw * 0.58, bh * 0.52, 0, 0, 7); c.fill();
      c.fillStyle = dk(0.22); c.beginPath(); c.ellipse(ax, ay + bh * 0.5, bw * 0.5, s * 0.005, 0, 0, 7); c.fill();
      hl(ax - s * 0.008, ay - bh * 0.28, bw * 0.28, s * 0.005, 0, sx < 0 ? 0.16 : 0.08);
    }
    c.strokeStyle = dk(0.34); c.lineWidth = Math.max(1.5, s * 0.008);
    c.beginPath(); c.moveTo(cx, absTop - s * 0.03); c.lineTo(cx, waistY - s * 0.02); c.stroke();
    // obliques + V-cut into the waistband
    for (const sx of [-1, 1]) {
      c.fillStyle = dk(0.2); c.beginPath(); c.moveTo(cx + sx * shW * 0.78, shY + s * 0.32); c.quadraticCurveTo(cx + sx * waistW * 1.0, waistY - s * 0.1, cx + sx * waistW * 1.1, waistY); c.lineTo(cx + sx * waistW * 0.95, waistY); c.quadraticCurveTo(cx + sx * waistW * 0.85, waistY - s * 0.12, cx + sx * shW * 0.7, shY + s * 0.33); c.closePath(); c.fill();
      c.strokeStyle = dk(0.32); c.lineWidth = Math.max(1.5, s * 0.007);
      c.beginPath(); c.moveTo(cx + sx * waistW * 0.92, waistY - s * 0.13); c.quadraticCurveTo(cx + sx * s * 0.05, waistY - s * 0.03, cx + sx * s * 0.025, waistY + s * 0.01); c.stroke();
    }
    // sweat glints
    for (const [gx, gy, r] of [[-0.12, 0.12, 0.01], [0.02, 0.33, 0.007], [-0.05, 0.4, 0.006], [0.09, 0.08, 0.008], [-0.15, 0.27, 0.006]]) hl(cx + gx * s, shY + gy * s, r * s, r * s * 0.6, 0, 0.5);
    // neck + traps
    const ng = c.createLinearGradient(cx - s * 0.06, 0, cx + s * 0.06, 0); ng.addColorStop(0, shade(skin, 0.6)); ng.addColorStop(0.5, shade(skin, 0.95)); ng.addColorStop(1, shade(skin, 0.55));
    c.fillStyle = ng; c.beginPath(); c.moveTo(cx - s * 0.052, cy + s * 0.04); c.lineTo(cx + s * 0.052, cy + s * 0.04); c.lineTo(cx + s * 0.065, neckY + s * 0.03); c.quadraticCurveTo(cx + shW * 0.6, shY - s * 0.02, cx + shW * 0.85, shY); c.lineTo(cx - shW * 0.85, shY); c.quadraticCurveTo(cx - shW * 0.6, shY - s * 0.02, cx - s * 0.065, neckY + s * 0.03); c.closePath(); c.fill();
    // head
    drawHead(c, cx + (st.hx || 0) * s, cy + (st.hy || 0) * s, s, look, st.tell);
    c.restore();
    // arms: shoulder → elbow → glove
    const fl = Math.max(0, tw), fr = Math.max(0, -tw);   // which shoulder is driving forward
    const shoulder = {
      lead: T(cx + side * shW * 0.92 * (1 - 0.28 * fl + 0.1 * fr), shY + s * (0.04 + 0.035 * fl - 0.01 * fr)),
      rear: T(cx - side * shW * 0.92 * (1 - 0.28 * fr + 0.1 * fl), shY + s * (0.04 + 0.035 * fr - 0.01 * fl))
    };
    const UA = s * 0.17, FA = s * 0.12;
    const drawArm = k => {
      const g = st.gloves[k], sh = shoulder[k], hs = sh.x > cx ? 1 : -1;
      const gx = g.x, gy = g.y + g.r * 0.75;
      // two-bone IK: the elbow hangs low (guard) and straightens as the punch extends
      let dx = gx - sh.x, dy = gy - sh.y; let d = Math.hypot(dx, dy) || 1;
      let ex, ey;
      if (d >= UA + FA * 0.98) { ex = sh.x + dx / d * UA; ey = sh.y + dy / d * UA; }
      else {
        const dd = Math.max(d, Math.abs(UA - FA) + 1), a = (UA * UA - FA * FA + dd * dd) / (2 * dd), hgt = Math.sqrt(Math.max(0, UA * UA - a * a));
        const mx = sh.x + dx / d * a, my = sh.y + dy / d * a, px = -dy / d, py = dx / d;
        const e1 = { x: mx + px * hgt, y: my + py * hgt }, e2 = { x: mx - px * hgt, y: my - py * hgt };
        const pick = (e1.y + Math.abs(e1.x - cx) * 0.15 * 0) > e2.y ? e1 : e2;     // the lower solution
        ex = pick.x + hs * s * 0.015; ey = pick.y;
      }
      const near = Math.max(1, g.r / (s * 0.075));
      limb(c, sh.x, sh.y, ex, ey, s * 0.062, s * 0.045, skin, 1.0);
      limb(c, ex, ey, gx, gy, s * 0.048, Math.max(s * 0.034, s * 0.034 * Math.pow(near, 0.75)), skin, 0.94, true);
      // deltoid cap
      const dg = c.createRadialGradient(sh.x - hs * s * 0.01, sh.y - s * 0.02, s * 0.005, sh.x, sh.y, s * 0.07); dg.addColorStop(0, shade(skin, 1.2)); dg.addColorStop(1, shade(skin, 0.7));
      c.fillStyle = dg; c.beginPath(); c.ellipse(sh.x, sh.y + s * 0.01, s * 0.078, s * 0.072, 0, 0, 7); c.fill();
      c.fillStyle = 'rgba(255,248,235,.25)'; c.beginPath(); c.ellipse(sh.x - hs * s * 0.02, sh.y - s * 0.03, s * 0.035, s * 0.015, -0.3 * hs, 0, 7); c.fill();
      // wrist tape
      c.fillStyle = '#e8e8e8'; c.beginPath(); c.ellipse(gx, gy - g.r * 0.05, g.r * 0.45, g.r * 0.2, 0, 0, 7); c.fill();
      glove(c, g.x, g.y, g.r, (k === 'lead' ? -side : side), look.glove, look.trim);
    };
    const order = st.front === 'lead' ? ['rear', 'lead'] : ['lead', 'rear'];
    order.forEach(drawArm);
    // rim light from the spotlights
    c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.08;
    const rl = c.createLinearGradient(0, cy - s * 0.2, 0, cy + s * 0.5); rl.addColorStop(0, '#fff3dc'); rl.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = rl; c.beginPath(); c.ellipse(cx, cy + s * 0.15, shW * 1.15, s * 0.42, 0, 0, 7); c.fill();
    c.restore();
  }

  root.ART = { ringBg, glove, drawFighter, shade };
})(typeof window !== 'undefined' ? window : globalThis);
