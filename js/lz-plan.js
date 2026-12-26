'use strict';
// ===== 蘆洲街區規劃：沿用既有路網與景點位置，排出巷弄、連棟街屋、騎樓、綠地與水岸 =====
// 整張地圖切成 0.5 公尺的格子，記錄每一格是什麼；蓋房子、走路碰撞、種草、放行人都查同一張表。
const LP = { C: 0.5, x0: -360, z0: -290, x1: 350, z1: 350, W: 0, H: 0, G: null, roads: [], lots: [], canal: [], river: [] };
const LZ_ARC = 1.6;                                                // 騎樓深 2.5 公尺
const LPK = { EMPTY: 0, ROAD: 1, WALK: 2, HOUSE: 3, GRASS: 4, WATER: 5, PLAZA: 6, MARK: 7 };
const lpRnd = (a, b, c) => { const s = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453; return s - Math.floor(s); };
const lpIx = (x, z) => { const i = Math.floor((x - LP.x0) / LP.C), j = Math.floor((z - LP.z0) / LP.C); return i < 0 || j < 0 || i >= LP.W || j >= LP.H ? -1 : j * LP.W + i; };
const lpAt = (x, z) => { const k = lpIx(x, z); return k < 0 ? LPK.GRASS : LP.G[k]; };

// 把多邊形塗進格子；only：只塗這些種類的格子
function lpPoly(pts, code, only) {
  const C = LP.C; let z0 = Infinity, z1 = -Infinity; pts.forEach(p => { z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); });
  for (let j = Math.max(0, Math.floor((z0 - LP.z0) / C)); j <= Math.min(LP.H - 1, Math.ceil((z1 - LP.z0) / C)); j++) {
    const z = LP.z0 + (j + 0.5) * C, xs = [];
    for (let a = 0, b = pts.length - 1; a < pts.length; b = a++) { const p = pts[a], q = pts[b]; if (p[1] > z !== q[1] > z) xs.push(p[0] + (z - p[1]) / (q[1] - p[1]) * (q[0] - p[0])); }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) for (let i = Math.max(0, Math.ceil((xs[k] - LP.x0) / C - 0.5)); i <= Math.min(LP.W - 1, Math.floor((xs[k + 1] - LP.x0) / C - 0.5)); i++) { const o = j * LP.W + i; if (!only || only.includes(LP.G[o])) LP.G[o] = code; }
  }
}
const lpRect = (x, z, w, d, r) => { const c = Math.cos(r), s = Math.sin(r); return [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([a, b]) => [x + a * c + b * s, z - a * s + b * c]); };
function lpBand(pts, hw, code, only) {                             // 折線加寬；轉折處補圓
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], l = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / l * hw, nz = (bx - ax) / l * hw;
    lpPoly([[ax + nx, az + nz], [bx + nx, bz + nz], [bx - nx, bz - nz], [ax - nx, az - nz]], code, only);
  }
  pts.forEach(([x, z]) => lpPoly(Array.from({ length: 14 }, (_, k) => [x + Math.cos(k * 0.4488) * hw, z + Math.sin(k * 0.4488) * hw]), code, only));
}
function lpFree(x, z, w, d, r) {                                   // 這塊長方形是不是全空
  const c = Math.cos(r), s = Math.sin(r), n = Math.max(2, Math.ceil(w / 0.45)), m = Math.max(2, Math.ceil(d / 0.45));
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const a = (i / n - 0.5) * w, b = (j / m - 0.5) * d; if (lpAt(x + a * c + b * s, z - a * s + b * c) !== 0) return false; }
  return true;
}
function lpDist() {                                                // 每一格離馬路多遠
  const W = LP.W, H = LP.H, D = new Float32Array(W * H).fill(999), q = Math.SQRT2; for (let i = 0; i < D.length; i++) if (LP.G[i] === 1) D[i] = 0;
  for (let j = 1; j < H; j++) for (let i = 1; i < W - 1; i++) { const k = j * W + i; D[k] = Math.min(D[k], D[k - 1] + 1, D[k - W] + 1, D[k - W - 1] + q, D[k - W + 1] + q); }
  for (let j = H - 2; j >= 0; j--) for (let i = W - 2; i > 0; i--) { const k = j * W + i; D[k] = Math.min(D[k], D[k + 1] + 1, D[k + W] + 1, D[k + W + 1] + q, D[k + W - 1] + q); }
  return D;
}
// 哪一帶的巷子朝哪個方向（弧度）；null：不蓋
function lpZone(x, z) {
  if (z < -36.8 - (x + 165) * 0.62 && x < 212) return null;        // 淡水河
  if (x < -100 && z > 30 && x < -100 - (z - 170) * 0.2) return null;
  if (z > 78 && x < 0 && x > -135 && z < 232) return 1.02;
  if (x > 145 && z < -20 && z < -64 - (x - 145) * 0.1 && x > 145 + (-62 - z) * 0.4) return 0.38;
  if (z < -36 || (x < -18 && z < 60)) return -0.6;
  if (z < 42 && x < 262) return 0;
  return 0.14;
}
// 原始圖資把有分隔島的大路畫成「去程＋回程」兩條疊在一起：收成一條中線；差一點沒接上的路口接起來
function lpNear(pts, x, z) { let b = [1e9, x, z]; for (let i = 0; i + 1 < pts.length; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], vx = bx - ax, vz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz || 1))), X = ax + vx * t, Z = az + vz * t, d = Math.hypot(X - x, Z - z); if (d < b[0]) b = [d, X, Z]; } return b; }
function lpClean(R) {
  const len = r => r.pts.reduce((a, p, i) => a + (i ? Math.hypot(p[0] - r.pts[i - 1][0], p[1] - r.pts[i - 1][1]) : 0), 0); R = R.filter(r => len(r) > 6);
  R.forEach(r => { const P = r.pts, e = P[P.length - 1]; if (P.length < 6 || len(r) < 200) return; let f = 0, fd = 0; P.forEach((p, i) => { const d = Math.hypot(p[0] - e[0], p[1] - e[1]); if (d > fd) { fd = d; f = i; } }); const A = P.slice(0, f + 1), B = P.slice(f); if (A.length < 3 || B.length < 3 || B.filter(p => lpNear(A, p[0], p[1])[0] < 6).length < B.length * 0.8) return; r.pts = A.map(p => { const n = lpNear(B, p[0], p[1]); return n[0] < 6 ? [(p[0] + n[1]) / 2, (p[1] + n[2]) / 2] : p; }); });
  const twin = R.filter(r => r.name === '中山一路' && len(r) > 200); if (twin.length === 2) R.splice(R.indexOf(twin[1]), 1);
  const ext = (n, from, pts) => { const r = R.find(o => o.name === n && [o.pts[0], o.pts[o.pts.length - 1]].some(p => Math.hypot(p[0] - from[0], p[1] - from[1]) < 4)); if (!r) return; if (Math.hypot(r.pts[0][0] - from[0], r.pts[0][1] - from[1]) < 4) r.pts.unshift(...pts.slice().reverse()); else r.pts.push(...pts); };
  ext('三民路', [-101, 81.5], [[-125.8, 80.5]]); ext('環堤大道', [-149, 1], [[-147.5, -10], [-140, -18]]); twin.forEach(r => { while (r.pts.length > 3 && Math.hypot(r.pts[0][0] - 193, r.pts[0][1] - 196) > 3 && Math.hypot(r.pts[0][0] - 193, r.pts[0][1] - 196) < 16) r.pts.shift(); });
  R.forEach(r => [0, r.pts.length - 1].forEach(i => { const p = r.pts[i]; let b = [5.5]; R.forEach(o => { if (o === r) return; const n = lpNear(o.pts, p[0], p[1]); if (n[0] < b[0]) b = n; }); if (b.length > 1 && b[0] > 0.05) r.pts[i] = [b[1], b[2]]; })); return R.filter(r => len(r) > 4);
}
function lpJunc() {                                                // 路口：大一點的路相交或相接的地方
  const J = [], big = LP.roads.map((r, i) => [r, i]).filter(([r]) => !r.lane), add = (x, z, a, b) => { let q = J.find(o => Math.hypot(o.x - x, o.z - z) < 7.5); if (!q) J.push(q = { x, z, R: new Set() }); q.R.add(a); q.R.add(b); };
  for (let i = 0; i < big.length; i++) for (let j = i + 1; j < big.length; j++) { const A = big[i][0].pts, B = big[j][0].pts; [[A, B], [B, A]].forEach(([P, Q]) => [P[0], P[P.length - 1]].forEach(p => { if (lpNear(Q, p[0], p[1])[0] < 0.6) add(p[0], p[1], big[i][1], big[j][1]); }));
    for (let a = 0; a + 1 < A.length; a++) for (let b = 0; b + 1 < B.length; b++) { const [x1, y1] = A[a], [x2, y2] = A[a + 1], [x3, y3] = B[b], [x4, y4] = B[b + 1], d = (x2 - x1) * (y4 - y3) - (y2 - y1) * (x4 - x3); if (Math.abs(d) < 1e-6) continue; const t = ((x3 - x1) * (y4 - y3) - (y3 - y1) * (x4 - x3)) / d, u = ((x3 - x1) * (y2 - y1) - (y3 - y1) * (x2 - x1)) / d; if (t >= 0 && t <= 1 && u >= 0 && u <= 1) add(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, big[i][1], big[j][1]); } }
  return J;
}
function lpBuild(L) {
  LP.W = Math.round((LP.x1 - LP.x0) / LP.C); LP.H = Math.round((LP.z1 - LP.z0) / LP.C); LP.G = new Uint8Array(LP.W * LP.H); LP.lots = []; LP.greens = []; const K = LPK;
  // 水岸：淡水河往兩頭延伸；微風運河照原本的走向，做成一條看得見的運河
  LP.riverN = [[-560, 190], [-190, -72], [-150, -98], [-131, -110], [6, -198], [48, -224], [104, -250], [194, -283], [560, -420]];   // 北岸、南岸一對一對的點
  LP.riverS = [[-560, 268], [-186, 4], [-151, -19], [-131.5, -32.5], [31.8, -138], [72.3, -161], [124.2, -186], [211.8, -219], [560, -350]];
  LP.river = LP.riverN.concat(LP.riverS.slice().reverse());
  LP.canalC = [[-161, 74], [-157, 96], [-146, 128], [-130, 166], [-115, 200], [-97, 232], [-74, 254], [-46, 268]]; LP.canalW = 8.5;
  const W0 = LP.canalC, off = s => W0.map((p, i) => { const a = W0[Math.max(0, i - 1)], b = W0[Math.min(W0.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [p[0] - (b[1] - a[1]) / l * LP.canalW * s, p[1] + (b[0] - a[0]) / l * LP.canalW * s]; });
  LP.canalA = off(1); LP.canalB = off(-1); LP.canal = LP.canalA.concat(LP.canalB.slice().reverse());
  // 綠地：河對岸、運河以西；城市範圍以外用草地接到遠山
  lpPoly([[-360, -290], [350, -290], [350, -262], [203, -210], [124, -176], [31.8, -128], [-139, -18.5], [-147, 0], [-110, 162], [-84, 212], [-49, 249], [-2, 273], [-30, 350], [-360, 350]], K.GRASS);
  lpPoly(L.breezePark, K.GRASS); L.parks.forEach(p => lpPoly(p.pts, K.GRASS));
  lpPoly(LP.river, K.WATER); lpPoly(LP.canal, K.WATER);
  // 路：把同名、頭尾相接的小段接成一條
  const segs = L.roads.map(r => ({ name: r.name, w: r.w, pts: r.pts.map(p => p.slice()) })); const same = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.3;
  for (let go = true; go;) { go = false; outer: for (let i = 0; i < segs.length; i++) for (let j = 0; j < segs.length; j++) { if (i === j || segs[i].name !== segs[j].name || segs[i].w !== segs[j].w) continue; const a = segs[i].pts, b = segs[j].pts;
    if (same(a[a.length - 1], b[0])) a.push(...b.slice(1)); else if (same(a[a.length - 1], b[b.length - 1])) a.push(...b.slice(0, -1).reverse()); else if (same(a[0], b[0])) a.unshift(...b.slice(1).reverse()); else continue; segs.splice(j, 1); go = true; break outer; } }
  // 原本斷在半路的街接到底，南邊才不會有一整片空地
  const X = [['長樂路', 4, [[70, 153.4], [96, 157], [93.5, 161.5]]], ['永樂街', 4, [[82, 182], [120, 186], [160, 192], [193, 196]]], ['長安街', 4.6, [[127, 211], [160, 208], [193, 197]]],
    ['保新街', 4, [[95, 161.5], [90, 184], [96, 213]]], ['中央路', 4.6, [[38, 82.5], [36, 112], [41, 148], [36, 182], [40, 217]]], ['中山二路', 4.6, [[193, 196], [204, 240], [210, 350]]], ['中正路', 5.2, [[40, 217], [46, 262], [58, 350]]],
    ['環堤大道', 5.2, [[-11, 261], [20, 282], [52, 310]]], ['信義路', 4, [[258, 127], [300, 140], [350, 150]]], ['集賢路', 5.2, [[276, 18], [312, 10], [350, 4]]], ['仁愛街', 4, [[320, -81], [334, -112], [350, -140]]], ['中山一路', 4.6, [[276, -205], [312, -232], [350, -262]]],
    ['復興路', 4.6, [[119, 62], [110.5, 93]]], ['和平路', 4, [[240, 71], [226, 80]]], ['長安街', 4.6, [[193, 197], [240, 192], [300, 200], [350, 205]]]];
  // 成功路西段夾在湧蓮寺和保和宮中間，是條短短的死路：改成行人廟埕，不走車
  LP.ped = segs.filter(r => r.name === '成功路' && r.pts.every(p => p[0] < 146)); LP.ped.forEach(r => segs.splice(segs.indexOf(r), 1));
  LP.roads = segs.concat(X.map(([name, w, pts]) => ({ name, w, pts })));
  LP.roads = lpClean(LP.roads);
  const EV = [0, 4, 6];
  LP.roads.forEach(r => { r.sw = r.w > 4.4 ? 1.5 : 1.1; lpBand(r.pts, r.w / 2 + r.sw, K.WALK, EV); });
  LP.roads.forEach(r => lpBand(r.pts, r.w / 2, K.ROAD, [0, 2, 4, 6]));
  LP.ped.forEach(r => lpBand(r.pts, r.w / 2 + 1.1, K.PLAZA, EV));
  // 景點：本體不能走，前面留一塊廣場
  LP.marks = {}; Object.values(L.landmarks).forEach(m => { const q = LP.marks[m.id] = { ...m }; if (m.id === 'breeze-canal') { q.x = -103.5; q.z = 190; q.rot = -1.95; } });
  const lp = LP.marks, M = (id, o) => Object.assign(lp[id], o);
  M('lee-house', { x: 60, z: 104, w: 17, d: 15, rot: 3.27 }); M('yonglian-temple', { w: 13, d: 11, z: 85.6, x: 136.6 }); M('baohe-temple', { x: 124.5, z: 71.5 }); M('night-market', { w: 9, d: 7 }); M('wangpai-lamb', { x: 143.1, z: 75.8, rot: 1.17 });   // 羊肉店轉向得勝街，湧蓮寺前面才有廟埕
  Object.values(lp).forEach(m => { const f = m.f = { 'yonglian-temple': 9, 'lee-house': 9, 'baohe-temple': 5 }[m.id] || 2.7, o = (f - 0.5) / 2, c = Math.cos(m.rot), s = Math.sin(m.rot); m.plaza = lpRect(m.x + s * o, m.z + c * o, m.w + 1.4, m.d + 0.5 + f, m.rot); lpPoly(m.plaza, K.PLAZA, m.inPark ? [0, 4] : [0]); if (!m.inPark && m.id !== 'night-market') lpPoly(lpRect(m.x, m.z, m.w, m.d, m.rot), K.MARK, [0, 6]); });
  (L.mrtStations || []).forEach(m => lpPoly(lpRect(m.x, m.z, m.w + 2, m.d + 2, m.rot), K.PLAZA, [0, 4]));
  // 社區小公園：在大街廓中間留綠地
  [[-70, 8, 9], [-2, -58, 9], [78, -96, 10], [128, -128, 8], [60, 28, 5.5], [92, 126, 8], [168, 128, 6], [232, 60, 8], [150, 172, 6], [100, 238, 11], [280, 90, 10], [10, 196, 7], [222, -70, 5], [-96, 130, 5]].forEach(([x0, z0, r0]) => {   // 整塊都要在空地上，壓到路就往旁邊找、找不到再縮小
    for (let r = r0; r > 3.4; r *= 0.86) for (let q = 0; q < 26; q += 1.5) for (let k = 0; k < (q ? 16 : 1); k++) { const x = x0 + Math.cos(k * 0.3927) * q, z = z0 + Math.sin(k * 0.3927) * q, a = lpZone(x, z) || 0; if (!lpFree(x, z, r * 2 + 1, r * 1.7 + 1, a)) continue; LP.greens.push({ x, z, r }); lpPoly(lpRect(x, z, r * 2, r * 1.7, a), K.GRASS, [0]); return; }
  });
  // 巷弄
  const D = lpDist(), dist = (x, z) => { const k = lpIx(x, z); return k < 0 ? 0 : D[k] * LP.C; }, lanes = [];
  [-0.6, 0, 0.38, 0.14, 1.02].forEach((ang, ai) => [[ang, 19, 9, 12], [ang + Math.PI / 2, 52, 15, 14]].forEach(([a, gap, clr, min], pass) => {
    const ux = Math.cos(a), uz = Math.sin(a), vx = -uz, vz = ux;
    for (let v = -520; v < 520; v += gap) {
      let run = [];
      const flush = () => { if (run.length * 0.5 > min) { const md = run.map(p => p[2]).sort((p, q) => p - q)[run.length >> 1]; if (md > clr) { const p = run[0], q = run[run.length - 1]; lanes.push({ name: '', w: pass ? 2.8 : 2.4, sw: 0, lane: 1, pts: [[p[0], p[1]], [q[0], q[1]]] }); } } run = []; };
      for (let u = -520; u < 520; u += 0.5) { const x = ux * u + vx * v, z = uz * u + vz * v, g = lpIx(x, z) < 0 ? 9 : lpAt(x, z); if ((g === 0 || g === 2) && lpZone(x, z) === ang) run.push([x, z, dist(x, z)]); else flush(); }
      flush();
    }
  }));
  lanes.forEach(r => lpBand(r.pts, r.w / 2, K.ROAD, [0, 2])); LP.roads.push(...lanes); LP.junc = lpJunc();
  // 連棟街屋：沿著每條路兩側一棟接一棟；大路先排
  const order = LP.roads.slice().sort((a, b) => b.w - a.w);
  order.forEach((r, ri) => [1, -1].forEach(sd => {
    for (let i = 0; i + 1 < r.pts.length; i++) {
      const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1], l = Math.hypot(bx - ax, bz - az); if (l < 3) continue; const ux = (bx - ax) / l, uz = (bz - az) / l, nx = -uz * sd, nz = ux * sd, rot = Math.atan2(-nx, -nz), sb = r.w / 2 + r.sw + (r.lane ? 0.25 : 0.02);
      for (let t = 0; t < l - 2;) {
        const h = lpRnd(ax + t, az, ri), big = !r.lane && h > 0.87; let ok = null; const n0 = big ? 4 : h < 0.34 ? 1 : h < 0.76 ? 2 : 3;
        for (let n = n0; n > 0 && !ok; n--) for (const d of [r.lane ? 6.6 : big ? 9 : 7.4, 5.6, 4.2]) { const w = n * 2.9, c = t + w / 2; if (c + w / 2 > l + 1) continue; const x = ax + ux * c + nx * (sb + d / 2), z = az + uz * c + nz * (sb + d / 2); if (lpFree(x, z, w - 0.8, d - 0.5, rot)) { ok = { x, z, w, d, rot, n }; break; } }
        if (!ok) { t += 0.7; continue; }
        const q = lpRnd(ok.x, ok.z, 5), core = ok.x > -160 && ok.x < 262 && ok.z > -215 && ok.z < 222;
        ok.arc = !r.lane; ok.fl = r.lane ? 3 + Math.floor(q * 2.6) : ok.n > 3 ? 7 + Math.floor(q * 6) : 3 + Math.floor(q * 4); ok.main = r.w > 4.4; ok.far = !core; ok.sd = q; ok.road = r.name;
        lpPoly(lpRect(ok.x, ok.z, ok.w - 0.35, ok.d - 0.1, rot), K.HOUSE, [0]); if (ok.arc) { const e = ok.d / 2 - 0.78; lpPoly(lpRect(ok.x + Math.sin(rot) * e, ok.z + Math.cos(rot) * e, ok.w, LZ_ARC - 0.05, rot), K.WALK, [3]); }
        LP.lots.push(ok); t += ok.w + (lpRnd(ok.z, t, 9) > 0.93 ? 1.4 : 0);
      }
    }
  }));
  LP.lots.forEach(l => { lpPoly(lpRect(l.x, l.z, l.w, l.d, l.rot), K.HOUSE, [0]); if (l.arc) { const e = l.d / 2 - 0.72; lpPoly(lpRect(l.x + Math.sin(l.rot) * e, l.z + Math.cos(l.rot) * e, l.w, LZ_ARC - 0.15, l.rot), K.WALK, [3]); } });
  // 街廓中間剩下的空地：鐵皮廠房、倉庫，留一些給停車場和樹
  LP.sheds = []; for (let i = 0; i < 4; i++) { const [w, d] = [[11, 8.4], [7.6, 6], [4.8, 4.4], [3.2, 3]][i], st = [2, 1.5, 1.2, 1][i]; for (let x = -158; x < 300; x += st) for (let z = -215; z < 262; z += st) { if (lpAt(x, z) !== 0) continue; const r = lpZone(x, z); if (r === null || lpRnd(x, z, 77) < 0.12) continue; for (const q of [r, r + Math.PI / 2]) if (lpFree(x, z, w + 0.7, d + 0.7, q)) { LP.sheds.push({ x, z, w, d, rot: q, h: i < 2 ? 3 + lpRnd(z, x, 78) * 1.8 : 1.7 + lpRnd(z, x, 78) * 1.6 }); lpPoly(lpRect(x, z, w, d, q), K.HOUSE, [0]); break; } } }
  return LP;
}
const lpWalkable = (x, z) => { const g = lpAt(x, z); return g !== 3 && g !== 5 && g < 7; };
if (typeof module !== 'undefined' && module.exports) module.exports = { LP, lpBuild, LPK };
