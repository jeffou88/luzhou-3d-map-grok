'use strict';
// ===== 3D 店門面：大招牌、暖簾、紅燈籠、牆腳石與木柱、牆頂瓦、花台、菜單立牌、牆上海報 =====
// 沒有字的零件併成一個網格；有字的平面共用一張貼圖、也併成一個網格。出錯就略過，店照開。
function shopFront(g, id) {
  try {
    const D = SHOP_DEFS[id], P = [], B = (c, w, h, d, x, y, z, ry = 0) => P.push([new THREE.BoxGeometry(w, h, d), lfM(x, y, z, 1, 1, 1, 0, ry, 0), c]), C = (c, r0, r1, h, x, y, z, n = 12) => P.push([new THREE.CylinderGeometry(r0, r1, h, n), lfM(x, y, z), c]);
    const wd = '#8b5a2b', dk = '#5f3a1e', st = '#8d8b86', tile = '#4a5058', dx = DOOR_X + 0.5, lite = GFX.cur && GFX.cur.key === 'min';
    // 矮牆外側：石頭牆腳、木格板、門柱
    const seg = [[0, DOOR_X], [DOOR_X + 1, W]];
    seg.forEach(([a, b]) => { B(st, b - a, 0.2, 0.05, (a + b) / 2, 0.1, H + 0.075); for (let x = a + 0.06; x < b; x += 0.25) B(x * 4 % 2 < 1 ? '#a06a38' : '#94602f', 0.2, 0.64, 0.03, Math.min(x + 0.1, b - 0.1), 0.53, H + 0.07); });
    B(st, 0.05, 0.2, H, W + 0.075, 0.1, H / 2); for (let z = 0.12; z < H; z += 0.25) B(Math.round(z * 4) % 2 ? '#a06a38' : '#94602f', 0.03, 0.64, 0.2, W + 0.07, 0.53, z);
    [DOOR_X - 0.05, DOOR_X + 1.05].forEach(x => { B(dk, 0.12, 2.75, 0.12, x, 1.375, H); B(st, 0.2, 0.12, 0.2, x, 0.06, H); });
    B('#b9b1a2', 1.3, 0.05, 0.5, dx, 0.03, H + 0.3); B('#7d3b2c', 0.86, 0.02, 0.4, dx, 0.062, H + 0.3);
    // 後牆、左牆外側：牆腳、木柱、腰線；牆頂一排瓦
    B(st, W + 0.2, 0.35, 0.06, W / 2 - 0.05, 0.175, -0.13); B(wd, W + 0.2, 0.08, 0.05, W / 2 - 0.05, 1.05, -0.125); for (let i = 0, n = Math.round(W / 1.6); i <= n; i++) B(dk, 0.11, 2.8, 0.06, W * i / n - (i ? 0.05 : -0.0), 1.4, -0.125);
    B(st, 0.06, 0.35, H, -0.13, 0.175, H / 2); B(wd, 0.05, 0.08, H, -0.125, 1.05, H / 2); for (let i = 0; i <= 5; i++) B(dk, 0.06, 2.8, 0.11, -0.125, 1.4, 0.05 + (H - 0.1) * i / 5);
    B(tile, W + 0.4, 0.05, 0.42, W / 2 - 0.05, 2.83, -0.05); B('#3a4048', W + 0.42, 0.08, 0.1, W / 2 - 0.05, 2.89, -0.05); B(tile, 0.42, 0.05, H + 0.1, -0.05, 2.83, H / 2); B('#3a4048', 0.1, 0.08, H + 0.12, -0.05, 2.89, H / 2);
    if (!lite) { for (let x = -0.1; x < W + 0.1; x += 0.2) B('#5a616a', 0.05, 0.04, 0.42, x, 2.865, -0.05); for (let z = 0.2; z < H; z += 0.2) B('#5a616a', 0.42, 0.04, 0.05, -0.05, 2.865, z); }
    // 大招牌的木框和撐架，招牌下的小燈
    const sw = Math.min(W - 1.2, 5.6), sx = Math.max(dx, sw / 2 + 0.3), sy = 3.22, sz = H + 0.02;
    B(dk, sw + 0.16, 0.78, 0.09, sx, sy, sz - 0.06); B('#d6a93f', sw + 0.06, 0.68, 0.02, sx, sy, sz - 0.01); [-0.42, 0.42].forEach(k => B(dk, 0.08, 0.5, 0.08, sx + sw * k, 2.8, sz - 0.06)); B(tile, sw + 0.4, 0.05, 0.36, sx, sy + 0.44, sz); B('#3a4048', sw + 0.42, 0.06, 0.08, sx, sy + 0.49, sz - 0.08);
    for (let i = 0; i < 4; i++) { const x = sx + sw * (i / 3 - 0.5) * 0.8; B('#2f2a28', 0.02, 0.02, 0.26, x, sy + 0.4, sz + 0.16); C('#2f2a28', 0.02, 0.055, 0.07, x, sy + 0.37, sz + 0.29, 10); }
    // 花台：木箱、土、小菊花
    const pots = [[0.75, 1.1], [W - 0.95, 1.3]]; if (W > 11) pots.push([W / 2 + 1, 1.3]);
    pots.forEach(([x, w], q) => { B('#7a4c28', w, 0.26, 0.3, x, 0.15, H + 0.3); B('#4b3524', w - 0.08, 0.02, 0.22, x, 0.285, H + 0.3); [-1, 1].forEach(s => B('#5f3a1e', 0.05, 0.3, 0.32, x + s * w / 2, 0.16, H + 0.3)); for (let i = 0, n = lite ? 8 : 26; i < n; i++) { const a = x + (hash3(i, q, 3) - 0.5) * (w - 0.14), z = H + 0.3 + (hash3(i, q, 4) - 0.5) * 0.2, y = 0.34 + hash3(i, q, 5) * 0.14; P.push([lfBall(6), lfM(a, y - 0.03, z, 0.055, 0.06, 0.05), i % 2 ? '#3f7d3a' : '#5a9a45']); P.push([lfBall(6), lfM(a + 0.02, y + 0.04, z + 0.015, 0.032, 0.022, 0.032), ['#f6c945', '#f08aa8', '#ffffff', '#e8593b'][i % 4]]); } });
    // 菜單立牌
    const mx = DOOR_X + 1.75, mz = H + 0.62; [[0.16, -0.2], [-0.16, 0.2]].forEach(([z, r]) => P.push([new THREE.BoxGeometry(0.62, 0.95, 0.03), lfM(mx, 0.47, mz + z, 1, 1, 1, r), dk]));
    // 門邊燈籠：木臂、上下黑蓋
    const LN = [[DOOR_X - 0.45, 2.05], [DOOR_X + 1.45, 2.05]]; LN.forEach(([x, y]) => { B('#2f2a28', 0.012, 0.36, 0.012, x, y + 0.47, H + 0.02); [0.27, -0.27].forEach(o => C('#231c1a', 0.1, 0.1, 0.035, x, y + o, H + 0.02, 16)); P.push([new THREE.CylinderGeometry(0.02, 0.006, 0.14, 6), lfM(x, y - 0.36, H + 0.02), '#d6a93f']); });
    const body = new THREE.Mesh(lfMerge(P), matTone(new THREE.MeshLambertMaterial({ vertexColors: true }))); body.castShadow = body.receiveShadow = true; g.add(body);
    // ---- 有字的平面 ----
    const tex = canvasTex(1024, 512, c => {
      const F = s => `900 ${s}px "Noto Serif TC", "Noto Serif JP", "PMingLiU", serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      // 招牌 0,0,1024,120
      const gr = c.createLinearGradient(0, 0, 0, 120); gr.addColorStop(0, D.board); gr.addColorStop(1, shade(D.board, -28)); c.fillStyle = gr; c.fillRect(0, 0, 1024, 120); c.strokeStyle = '#ffd24a'; c.lineWidth = 5; c.strokeRect(9, 9, 1006, 102); c.lineWidth = 1.5; c.strokeRect(17, 17, 990, 86);
      c.font = F(76); const T = D.name.split('').join(' '); c.lineWidth = 9; c.lineJoin = 'round'; c.strokeStyle = D.boardInk; c.strokeText(T, 512, 64, 940); c.fillStyle = D.boardText; c.fillText(T, 512, 64, 940);
      // 暖簾 0,128,512,192（四片，中間有開縫）
      c.fillStyle = id === 'soy' ? '#22406e' : '#8a2f24'; c.fillRect(0, 128, 512, 192); for (let i = 0; i < 900; i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.06)'; c.fillRect(hash3(i, 1, 9) * 512, 128 + hash3(i, 2, 9) * 192, 3, 1); }
      const W4 = id === 'soy' ? '豆漿燒餅' : '黑白切麵'; for (let i = 0; i < 4; i++) { const x = 64 + i * 128; c.fillStyle = '#fbf3df'; c.beginPath(); c.arc(x, 226, 50, 0, 7); c.fill(); c.fillStyle = id === 'soy' ? '#22406e' : '#8a2f24'; c.font = F(64); c.fillText(W4[i], x, 230); if (i) { c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(i * 128 - 2, 160, 4, 160); } } c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(0, 128, 512, 12);
      // 燈籠 512,128,256,192
      const lg = c.createLinearGradient(0, 128, 0, 320); lg.addColorStop(0, '#a81f14'); lg.addColorStop(0.5, '#f0523a'); lg.addColorStop(1, '#a81f14'); c.fillStyle = lg; c.fillRect(512, 128, 256, 192); c.fillStyle = 'rgba(80,0,0,.28)'; for (let y = 136; y < 320; y += 13) c.fillRect(512, y, 256, 2.5); c.fillStyle = '#fff3d6'; c.font = F(66); [576, 704].forEach(x => { c.fillText(id === 'soy' ? '豆' : '麵', x, 188); c.fillText(id === 'soy' ? '漿' : '店', x, 262); });
      // 菜單 768,128,256,384
      c.fillStyle = '#263a31'; c.fillRect(768, 128, 256, 384); c.fillStyle = '#f3efe2'; c.font = F(34); c.fillText('今日菜單', 896, 164); c.fillStyle = '#e9b949'; c.fillRect(800, 188, 192, 3); c.font = '700 25px "Noto Sans TC", "Microsoft JhengHei", sans-serif'; PRODUCTS.slice(0, 7).forEach((p, i) => { const y = 220 + i * 40; c.textAlign = 'left'; c.fillStyle = i % 2 ? '#ffe9b0' : '#ffffff'; c.fillText(p.name, 790, y, 150); c.textAlign = 'right'; c.fillStyle = '#ffb48a'; c.fillText('$' + p.price, 1004, y); }); c.textAlign = 'center';
      // 海報兩張 0,328,256,184 / 256,328,256,184，再一張手寫紙 512,328,256,184
      [['手工現磨', '每日清晨四點', '#c8321f', '#fff1cf'], ['酥脆燒餅', '剛出爐', '#e6a72e', '#4a2410'], ['營業中', '清晨 — 宵夜', '#f7efdc', '#a5281c']].forEach(([a, b, bg, fg], i) => { const x = i * 256; c.fillStyle = bg; c.fillRect(x, 328, 256, 184); c.strokeStyle = fg; c.lineWidth = 4; c.strokeRect(x + 9, 337, 238, 166); c.fillStyle = fg; c.font = F(id !== 'soy' && i === 1 ? 50 : 52); c.fillText(id !== 'soy' ? ['古早味', '切仔麵', '營業中'][i] : a, x + 128, 402); c.font = F(26); c.fillText(b, x + 128, 462); });
    });
    const pos = [], uv = [], ix = [], Q = (u, v, w, h, geo, M) => { geo.applyMatrix4(M); const n = pos.length / 3, a = geo.attributes; for (let i = 0; i < a.position.count; i++) { pos.push(a.position.getX(i), a.position.getY(i), a.position.getZ(i)); uv.push((u + a.uv.getX(i) * w) / 1024, 1 - (v + (1 - a.uv.getY(i)) * h) / 512); } geo.index.array.forEach(k => ix.push(n + k)); };
    const pl = (w, h) => new THREE.PlaneGeometry(w, h);
    Q(1, 1, 1022, 118, pl(sw, 0.62), lfM(sx, sy, sz + 0.005));
    [0, Math.PI].forEach(r => Q(1, 130, 510, 188, pl(1.0, 0.5), lfM(dx, 2.48, H + (r ? -0.005 : 0.005), 1, 1, 1, 0, r, 0)));
    LN.forEach(([x, y]) => { const s = new THREE.SphereGeometry(0.2, 18, 12, 0, Math.PI * 2, 0.45, Math.PI - 0.9); Q(513, 130, 254, 188, s, lfM(x, y, H + 0.02, 1, 1.45, 1)); });
    [[0.176, -0.2, 0], [-0.176, 0.2, Math.PI]].forEach(([z, r, ry]) => Q(770, 130, 252, 380, pl(0.54, 0.82), new THREE.Matrix4().makeTranslation(mx, 0.5, mz + z).multiply(new THREE.Matrix4().makeRotationX(r)).multiply(new THREE.Matrix4().makeRotationY(ry))));
    [0, 1, 2].forEach(i => { Q(i * 256 + 1, 329, 254, 182, pl(0.62, 0.45), lfM(W + 0.09, 0.56, H * (0.28 + i * 0.24), 1, 1, 1, 0, Math.PI / 2, 0)); Q(i * 256 + 1, 329, 254, 182, pl(0.95, 0.69), lfM(-0.13, 1.7, H * (0.2 + i * 0.3) + 0.35, 1, 1, 1, 0, -Math.PI / 2, 0)); });
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); sg.setIndex(ix); const sm = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ map: tex, color: '#efe9e2' })); sm.userData.noShadow = true; g.add(sm);
  } catch (e) { console.warn('店門面先略過', e); }
}
