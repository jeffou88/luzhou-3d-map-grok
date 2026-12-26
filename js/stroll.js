'use strict';
// ===== 自由散步：自動帶路走遍每一個景點，用拍電影的方式取景 =====
// 每個景點先挑一個好看的站位（看得到正面、前面沒東西擋、退到整座放得進畫面），沿著路慢慢走過去；
// 到了之後放在畫面三分之一的地方，鏡頭緩緩繞、微微升高、輕輕推近，再往下一個走。太遠的用淡出淡入接過去。
const STROLL = { on: false, seen: new Set(), n: 0, bar: 0 };
const ST_SPEED = 3.1, ST_STAY = 10, ST_FAR = 75;

// 重點景點的指定機位：[站的 x, y, 看向 x, y, 主體多高, 鏡頭升多高]
const ST_VIEW = {
  '海中鳥居': [-2.4, 116.2, 2, 122, 4.5, 0.3], '富士見鳥居': [207.6, 116.4, 212, 122.4, 4.5, 0.3],
  '溫泉旅館': [-33.5, 103, -26.4, 91, 8, 0.8], '湯海摩天輪': [40.2, 74.2, 45, 95, 17, 0.8], '漁港棧橋': [99, 114, 99, 126, 3, 0.6], '花田涼亭': [108.1, 60.9, 104, 70, 5.8, 0.5], '白壁運河': [178, 72, 165, 75, 5, 0.9], '昭和商店街': [202.2, 96.3, 224, 95.4, 6, 0.4],
  '鯉魚旗': [205.5, 107.5, 216, 103.7, 8, 0.5], '忠靈塔': [160.3, -113, 180, -95, 21, 0.8], '楓之谷': [265.7, 88.4, 267.3, 95, 4, 0.5], '奈良町': [83.6, 34.7, 76.6, 33.9, 5, 0.3], '茶室「豆庵」': [216, 65, 223.7, 59, 5.8, 0.4],

  '河口湖': [173.6, -63, 180.4, -30, 9, 1.2], '大石公園': [190.5, -70.6, 196.5, -40, 6, 0.9], '逆富士棧橋': [200, -58, 206, -28, 10, 0.5], '三保松原': [160, 112.8, 166, 122, 9, 0.4], '錦帶橋': [161.2, -16.9, 163.6, -5, 6.4, 1], '鬱金香風車村': [203.4, -5.4, 230, -12, 8, 0.6], '小樽運河': [89.5, -42, 68, -45, 5, 0.6], '隅田川': [402.7, 64, 409, 47, 3, 1.6], '仲見世通': [346.5, 45.4, 346.5, 28, 9, 0.4], '日本橋': [402, 3, 409, 12, 4, 0.6], '江戶長屋': [365, 87.3, 340, 87, 4, 0.5], '霓虹電器街': [466, -3.9, 432, -4.4, 12, 0.6], '櫻花隧道': [252, -60, 284, -60, 6, 0.3],
  '芝櫻花海': [247, -89.6, 246, -108, 0, 3.4], '四季彩之丘': [345.4, -33.6, 344, -56, 0, 3.6], '薰衣草田': [370, -34, 386, -56, 0, 3.4], '白金青池': [509, -98.4, 504, -111, 2, 2], '大阪城天守閣': [299.8, -130, 322, -109, 12, 0.8], '大手門': [269, -103.4, 288, -105, 7, 0.4], '櫻門・蛸石': [328, -79.6, 328, -100, 11, 0.6], '極樂橋': [311.4, -130, 317.4, -121, 9, 0.4], '竹林の小径': [182.6, 32, 172, 31.4, 7, 0.4], '西之丸庭園': [301, -83.4, 293, -96, 5, 0.6], '銀山溫泉': [-30.4, -87.2, -32.6, -106, 7, 0.7], '白銀之瀑': [-29.2, -119.6, -32, -128, 6, 0.5], '銀山足湯': [-34.6, -106.6, -25, -108.9, 2.6, 0.4], '雪猴溫泉': [8.6, -88.2, 7.4, -95, 1.6, 0.9], '大紫藤': [148.6, -101.6, 148, -110, 4.4, 0.1], '忍野八海': [148, -51, 135, -57, 8, 0.8], '札幌時計台': [104, -50.4, 100, -64, 13, 0.6], '貴船燈籠參道': [45.5, -102.4, 45.5, -118, 12, 0.5], '層雲峽冰瀑': [3, -109.4, 2, -126, 16, 0.6], '千枚田': [283, -34, 284, -48, 0, 3], '白鷺城（姬路城）': [451.5, -31.4, 451, -56, 21, 0.8], '東京車站': [360.4, 79.6, 356, 64, 9, 0.8]
, '淺草寺': [346.5, 41, 346.5, 28, 9, 0.6], '東京鐵塔': [425.6, 100.8, 442, 84, 30, 0.6], '晴空塔': [465.6, 97, 482, 82, 48, 0.4], '出雲大社': [478, -88.4, 478, -112, 10, 0.8], '雪見合掌集落': [21.5, -47, 6, -60, 8, 1.6], '雪屋村（かまくら）': [36, -36.4, 35.4, -45, 3, 0.8],
};
const camShy = () => STROLL.on ? (STROLL.mode === 'look' ? 2.8 : 1.5) : 0.8;   // 路人離鏡頭多近就先不畫：看景點時不讓後腦勺佔掉半個畫面
function strollList() {
  if (STROLL.list) return STROLL.list; const m = new Map();
  SCENERY.forEach(b => { if (b.landmark && !m.has(b.landmark)) m.set(b.landmark, { name: b.landmark, cx: (b.x0 + b.x1) / 2, cy: (b.y0 + b.y1) / 2, w: b.x1 - b.x0, d: b.y1 - b.y0, h: Math.min(50, (b.top || 80) / 18.75 - 0.6), b }); });
  m.forEach(o => { const V = ST_VIEW[o.name]; if (V && walkFree(V[0], V[1], V[0], V[1])) { o.v = { x: V[0], y: V[1], ob: 0 }; o.cx = V[2]; o.cy = V[3]; o.h = V[4]; o.up = V[5]; o.w = o.d = 1; } });
  return (STROLL.list = [...m.values()]);
}
const strollRegion = (x, y) => JSNOWY(x, y) ? '雪國' : y < -20 ? (x < 303 ? '富士五湖・櫻花高原' : '美瑛・白鷺') : x > 304 ? '江戶・東京' : x > 128 ? '古都' : y > 53 ? '湯海町' : x > 78 ? '奈良町' : '豆漿老街';
const stRoad = (x, y) => (y > 10.2 && y < 13.9) || nearNLine(x, y, 1.3) || nearKLine(x, y, 1.3);
// 站位：四周二十四個方向、遠近五種，挑分數最高的
function strollView(o) {
  if (o.v !== undefined) return o.v; walkBlocks(); const TR = STROLL.trees || (STROLL.trees = rectGrid(SCENERY.filter(b => b.kind === 'tree').map(b => [b.tx + 0.5, b.ty + 0.5, b.tx + 0.5, b.ty + 0.5, b.tree]), 4)); let best = null, bs = -1e9; const R = Math.max(5.5, Math.min(26, Math.max(o.h * 1.05, Math.max(o.w, o.d) * 0.85) + 2.5));
  for (let i = 0; i < 24; i++) for (let j = 0; j < 5; j++) {
    const a = i / 24 * Math.PI * 2 + 0.13, r = R * [1, 0.82, 1.2, 0.65, 1.45][j], x = o.cx + Math.cos(a) * (r + o.w * 0.35), y = o.cy + Math.sin(a) * (r + o.d * 0.35); if (stRoad(x, y) || !walkFree(x, y, x, y) || shopAt(x, y)) continue;
    let ob = 0; const L = Math.hypot(o.cx - x, o.cy - y), n = Math.ceil(L / 0.7); for (let k = 1; k < n; k++) { const px = x + (o.cx - x) * k / n, py = y + (o.cy - y) * k / n; if (px > o.b.x0 - 0.3 && px < o.b.x1 + 0.3 && py > o.b.y0 - 0.3 && py < o.b.y1 + 0.3) break; if (WALK.near(px, py).some(b => px > b[0] && px < b[2] && py > b[1] && py < b[3] && !KWATER.includes(b))) ob += k < 6 ? 2.4 : 1; if (k % 2 && TR(px, py).some(t => Math.hypot(t[0] - px, t[1] - py) < 1.5 * t[4])) ob += k < 9 ? 1.6 : 0.7; }
    if (TR(x, y).some(t => Math.hypot(t[0] - x, t[1] - y) < 2.9 * t[4])) ob += 4; [0.38, -0.38].forEach(q => { const b = a + Math.PI + q; for (let k = 1; k < 6; k++) if (!walkFree(x, y, x + Math.cos(b) * k, y + Math.sin(b) * k) && !KWATER.some(r => kIn(r, x + Math.cos(b) * k, y + Math.sin(b) * k, 0.3))) { ob += 1.1; break; } });
    let room = 0; [[1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]].forEach(([p, q]) => { if (walkFree(x, y, x + p, y + q)) room += 0.25; });
    const s = Math.sin(a) * 2.6 + Math.cos(a) * 0.5 + room - ob * 1.3 - j * 0.35 + (Math.abs(Math.cos(a)) > 0.25 && Math.abs(Math.cos(a)) < 0.75 ? 0.6 : 0) - (isPaved(x, y) ? 0 : 0.3); if (s > bs) { bs = s; best = { x, y, ob }; }
  }
  return (o.v = best);
}
// 找路：一公尺一格的 A*，鋪好的路走起來「比較近」，自然會沿著路走
function strollPath(ax, ay, bx, by) {
  const m = 14, X0 = Math.floor(Math.min(ax, bx) - m), Y0 = Math.floor(Math.min(ay, by) - m), W1 = Math.ceil(Math.max(ax, bx) + m) - X0, H1 = Math.ceil(Math.max(ay, by) + m) - Y0, N = W1 * H1; if (N > 26000) return null;
  const G = new Float32Array(N).fill(1e9), P = new Int32Array(N).fill(-1), F = new Int8Array(N), Q = [], at = (x, y) => (Math.floor(y) - Y0) * W1 + Math.floor(x) - X0, s = at(ax, ay), e = at(bx, by), ex = e % W1, ey = (e / W1) | 0;
  const cost = i => { if (!F[i]) { const x = X0 + i % W1 + 0.5, y = Y0 + ((i / W1) | 0) + 0.5; F[i] = !walkFree(x, y, x, y) || shopAt(x, y) ? 3 : isPaved(x, y) ? 1 : 2; } return F[i] === 3 ? 0 : F[i] === 1 ? 1 : 1.9; };
  const push = (i, f) => { let k = Q.push([f, i]) - 1; while (k) { const p = (k - 1) >> 1; if (Q[p][0] <= Q[k][0]) break; [Q[p], Q[k]] = [Q[k], Q[p]]; k = p; } }, pop = () => { const r = Q[0], l = Q.pop(); if (Q.length) { Q[0] = l; let k = 0; for (;;) { let c = 2 * k + 1; if (c >= Q.length) break; if (c + 1 < Q.length && Q[c + 1][0] < Q[c][0]) c++; if (Q[k][0] <= Q[c][0]) break; [Q[k], Q[c]] = [Q[c], Q[k]]; k = c; } } return r[1]; };
  const mid = (x, y, u, v) => { const a = X0 + x + 0.5, b = Y0 + y + 0.5; return walkFree(a + u, b + v, a + u, b + v) && walkFree(a + 2 * u, b + 2 * v, a + 2 * u, b + 2 * v); };   // 兩格中間也不能擦到東西
  G[s] = 0; push(s, 0);
  while (Q.length) { const i = pop(); if (i === e) break; const x = i % W1, y = (i / W1) | 0; for (let dx = -1; dx < 2; dx++) for (let dy = -1; dy < 2; dy++) { if (!dx && !dy) continue; const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W1 || ny >= H1) continue; const j = ny * W1 + nx, c = j === e ? 1 : cost(j); if (!c || (dx && dy && (!cost(y * W1 + nx) || !cost(ny * W1 + x)))) continue; const g = G[i] + c * (dx && dy ? 1.414 : 1); if (g < G[j] - 1e-4 && mid(x, y, dx / 3, dy / 3)) { G[j] = g; P[j] = i; push(j, g + Math.hypot(nx - ex, ny - ey)); } } }
  if (P[e] < 0) return null; const L = [[bx, by]]; for (let i = P[e]; i >= 0 && i !== s; i = P[i]) L.push([X0 + i % W1 + 0.5, Y0 + ((i / W1) | 0) + 0.5]); L.push([ax, ay]); L.reverse(); return L;
}
function strollNext(w, first) {
  const L = strollList(); if (STROLL.seen.size >= L.length) { STROLL.seen.clear(); toast('🎉 每一個景點都走過了，再逛一圈！'); }
  let o = first || null, bd = Infinity; if (!o) L.forEach(q => { if (STROLL.seen.has(q.name)) return; const d = Math.hypot(q.cx - w.x, q.cy - w.y); if (d < bd) { bd = d; o = q; } });
  STROLL.seen.add(o.name); const v = strollView(o); if (!v) return strollNext(w); STROLL.o = o; STROLL.t = 0; STROLL.i = 1; STROLL.sp = 0; STROLL.ride = 0;
  const D = Math.hypot(v.x - w.x, v.y - w.y), p = D < ST_FAR ? strollPath(w.x, w.y, v.x, v.y) : null; let len = 0; if (p) for (let i = 1; i < p.length; i++) len += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
  if (p && len < 130) { STROLL.path = p; STROLL.mode = 'walk'; } else { STROLL.mode = 'cut'; const E = document.getElementById('stroll-fade'); E.classList.add('on'); strollCap(null); setTimeout(() => { if (!STROLL.on || STROLL.o !== o) return E.classList.remove('on');
    // 從站位後面幾步的地方淡入，再走進去
    const a = Math.atan2(v.y - o.cy, v.x - o.cx); let x = v.x, y = v.y; for (let k = 0; k < 14; k++) { const nx = x + Math.cos(a) * 0.5, ny = y + Math.sin(a) * 0.5; if (stRoad(nx, ny) || !walkFree(x, y, nx, ny)) break; x = nx; y = ny; } w.x = x; w.y = y; STROLL.path = [[x, y], [v.x, v.y]]; STROLL.i = 1; STROLL.mode = 'walk'; const q = strollAim(o, x, y); POV.yaw = q[0]; POV.pitch = q[1]; setTimeout(() => E.classList.remove('on'), 350); }, 850); }
}
// 對準景點：主角放在左或右三分之一，仰角剛好把整座放進來
function strollAim(o, x, y, up = 0) {
  const d = Math.max(2, Math.hypot(o.cx - x, o.cy - y)), hf = Math.atan(Math.tan(POV.cam.fov * Math.PI / 360) * POV.cam.aspect), side = STROLL.n % 2 ? 1 : -1; let off = POV.cam.aspect > 1 && o.w < d * 1.1 ? side * hf * 0.26 : 0;
  return [Math.atan2(x - o.cx, y - o.cy) + off, Math.max(o.up > 2 ? -0.24 : -0.12, Math.min(0.62, Math.atan2((o.name === '隅田川' && fireHour() ? 21 : o.h) * 0.46 - EYE - up, d)))];
}
function strollCap(o) {
  const e = document.getElementById('stroll-cap'); if (!o) { e.classList.remove('on'); return; } const h = S.clock / 60 % 24;
  e.innerHTML = '<b></b><small></small>'; e.firstChild.textContent = o.name; e.lastChild.textContent = `${strollRegion(o.cx, o.cy)}・${h < 5 || h >= 19 ? '夜色' : h < 8 ? '晨光' : h < 16 ? '晴日' : '夕照'}`; e.classList.add('on');
}
function strollFrame(w, dt, T) {
  const K = WALK.keys, o = STROLL.o; if (Object.keys(K).length || Math.hypot(WALK.stick.x, WALK.stick.y) > 0.3) { strollStop(); return walkFrame(w, dt, T); }
  STROLL.t += dt; const turn = (a, b, r) => { const d = b - a; return a + Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * r); }; let up = 0, zoom = 1;
  if (STROLL.mode === 'walk') {
    const P = STROLL.path, end = P[P.length - 1], left = Math.hypot(end[0] - w.x, end[1] - w.y); STROLL.sp += (Math.min(ST_SPEED, 0.5 + left * 0.8) - STROLL.sp) * Math.min(1, dt * 1.6); let go = STROLL.sp * dt;
    while (go > 0 && STROLL.i < P.length) { const [x, y] = P[STROLL.i], d = Math.hypot(x - w.x, y - w.y); if (d <= go) { w.x = x; w.y = y; go -= d; STROLL.i++; } else { w.x += (x - w.x) / d * go; w.y += (y - w.y) / d * go; go = 0; } }
    // 視線：先看前面的路，快到時慢慢轉向景點
    const f = P[Math.min(P.length - 1, STROLL.i + 5)], D = Math.hypot(f[0] - w.x, f[1] - w.y), near = Math.max(0, Math.min(1, 1.25 - left / Math.max(12, o.h))), A = strollAim(o, w.x, w.y); const py = D > 0.4 ? Math.atan2(w.x - f[0], w.y - f[1]) : A[0], dy = Math.atan2(Math.sin(A[0] - py), Math.cos(A[0] - py));
    POV.yaw = turn(POV.yaw, py + dy * near, 1.5); POV.pitch += (A[1] * near + 0.03 * (1 - near) - POV.pitch) * Math.min(1, dt * 1.3);
    if (STROLL.i >= P.length) { STROLL.mode = 'look'; STROLL.t = 0; STROLL.vx = w.x; STROLL.vy = w.y; strollCap(o); if (typeof stampGet === 'function') stampGet(o.name); }
  } else if (STROLL.mode === 'look') {
    const u = Math.min(1, STROLL.t / ST_STAY), e = u * u * (3 - 2 * u), a0 = Math.atan2(STROLL.vy - o.cy, STROLL.vx - o.cx), r = Math.hypot(STROLL.vy - o.cy, STROLL.vx - o.cx), a = a0 + (STROLL.n % 2 ? 1 : -1) * Math.min(0.26, 3.2 / r) * e, x = o.cx + Math.cos(a) * r, y = o.cy + Math.sin(a) * r;
    if (walkFree(w.x, w.y, x, y) && !stRoad(x, y)) { w.x = x; w.y = y; } up = (o.up !== undefined ? o.up : Math.min(2.4, 0.6 + o.h * 0.1)) * e; zoom = 1 + 0.16 * e; const A = strollAim(o, w.x, w.y, up); POV.yaw = turn(POV.yaw, A[0], 1.1); POV.pitch += (A[1] - POV.pitch) * Math.min(1, dt * 1.1); if (STROLL.t > ST_STAY - 1.2) strollCap(null); if (STROLL.t > ST_STAY) { STROLL.n++; strollNext(w); }
  }
  STROLL.up = (STROLL.up || 0) + (up - (STROLL.up || 0)) * Math.min(1, dt * 1.5); if (!ZOOM3.pts.size) ZOOM3.to += (zoom - ZOOM3.to) * Math.min(1, dt); WALK.rk = 0;
  POV.cam.position.set(w.x, landZ(w.x, w.y) + EYE + 0.12 + STROLL.up + Math.sin(T * 1.1) * 0.012, w.y); povLook(dt); povScenery(T);
  document.getElementById('pov-label').textContent = '自由散步'; document.getElementById('pov-busy').textContent = `往 ${o.name}`; document.getElementById('stroll-n').textContent = `${STROLL.seen.size}／${strollList().length}`;
  if (STROLL.bar > 0 && (STROLL.bar -= dt) <= 0) document.getElementById('stroll-bar').classList.add('dim');
}
function strollStart(w, first) { droneStop(true); if (WALK.ride) WALK.ride = null; walkRun(false); STROLL.on = true; STROLL.seen.clear(); STROLL.n = 0; document.body.classList.add('strolling'); strollBar(); POV.lookY = POV.lookP = 0; hidePovPrompt(); strollNext(w, first); toast('🍃 放輕鬆，帶你走遍每一個景點'); }
function strollStop() { if (!STROLL.on) return; STROLL.on = false; STROLL.up = 0; document.body.classList.remove('strolling'); strollCap(null); document.getElementById('stroll-fade').classList.remove('on'); zoom3Set(1); POV.pitch = Math.max(-0.2, Math.min(0.3, POV.pitch)); }
function strollBar() { STROLL.bar = 4; document.getElementById('stroll-bar').classList.remove('dim'); }
async function strollEnter() {
  if (POV.loading) return; SFX.tap(); if (POV.active && POV.a && POV.a.kind === 'walk') { STROLL.on ? strollStop() : strollStart(POV.a); return; }
  // 從地圖進來：由畫面中央最近的景點開始；從電車或店裡進來：由現在的位置開始
  const c = POV.active ? { x: POV.cam.position.x, y: POV.cam.position.z } : (() => { const x = (CW / 2 - CAM.ox) / CAM.scale, y = (CH / 2 - CAM.oy) / CAM.scale; return { x: (x / 32 + y / 16) / 2, y: (y / 16 - x / 32) / 2 }; })();
  let o = null, bd = Infinity; strollList().forEach(q => { const d = Math.hypot(q.cx - c.x, q.cy - c.y); if (d < bd && strollView(q)) { bd = d; o = q; } });
  const w = { kind: 'walk', id: 0, pax: '遊客', look: randomLook(), x: o.v.x, y: o.v.y }; await enterPOV(w); if (POV.a !== w) return; walkShow(true); strollStart(w, o); const A = strollAim(STROLL.o, w.x, w.y); POV.yaw = A[0]; POV.pitch = A[1];
}
['btn-stroll', 'pov-stroll', 'stroll-end'].forEach(id => { document.getElementById(id).onclick = e => { e.currentTarget.blur(); strollEnter(); }; });
document.getElementById('stroll-next').onclick = () => { SFX.tap(); if (STROLL.on && STROLL.mode !== 'cut') { STROLL.n++; strollCap(null); strollNext(POV.a); } };
document.getElementById('pov').addEventListener('pointerdown', () => { if (STROLL.on) strollBar(); });
