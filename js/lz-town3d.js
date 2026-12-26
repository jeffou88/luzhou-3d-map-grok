'use strict';
// ===== 蘆洲街景：地面、道路標線、連棟街屋、騎樓、招牌、機車、水岸 =====
const LZ_FH = 1.95, LZ_GH = 2.35, LZ_K = LZ_FH / 1.62;              // 樓上、一樓的樓高。比例尺：人 1.1＝170 公分，1 單位約 1.55 公尺，所以是 3.0 與 3.6 公尺
const lzH = (l, k) => lpRnd(l.x * 1.7, l.z * 1.3, k);
const LZ_WALL = ['#ead9bf', '#dcc3a2', '#d3dad5', '#ebe4d6', '#cdb99f', '#e3c8b2', '#bccac9', '#f3ecdf', '#c88d6c', '#b3c2ae', '#dccfb4', '#b97c5e', '#e6d3a8', '#c7cfda', '#efe2d2'];
const LZ_ROOF = ['#9fb8a8', '#c4bfb2', '#a9705a', '#8fa89b', '#b8b2a4', '#9aa7ad'], LZ_IRON = ['#4f9488', '#7fa9bd', '#a9524a', '#c9cfd0', '#4d7f62', '#5a86b0', '#b9bfc0'], LZ_AWN = ['#3f8f6a', '#2f73b0', '#c84a36', '#e2b23a', '#8a9aa2', '#f0ead8'];
const LZ_UP = [[8, 12, 9, 15], [10, 13, 13, 9], [11, 14, 22, 12], [9, 12, 8, 13], [15, 8, 12, 9], [18, 18, 13, 10]];

// ---------- 地面：一層層貼，路口用聯集所以自然接好 ----------
function lzGround(g, L) {
  const shape = p => { const s = new THREE.Shape(); p.forEach(([x, z], i) => i ? s.lineTo(x, -z) : s.moveTo(x, -z)); return s; };
  const flat = (geo, col, rank) => { const m = mesh(geo, col, 0, rank / 1000, 0); m.rotation.x = -Math.PI / 2; m.userData.flat = true; g.add(m); return m; };
  const base = shape([[-700, -620], [760, -620], [760, 700], [-700, 700]]); [LP.river, LP.canal].forEach(p => { const h = new THREE.Path(); p.forEach(([x, z], i) => i ? h.lineTo(x, -z) : h.moveTo(x, -z)); base.holes.push(h); });
  flat(new THREE.ShapeGeometry(base), '#86bf5f', -18);
  flat(new THREE.ShapeGeometry(shape([[560, -330], [350, -262], [203, -210], [124, -176], [31.8, -128], [-139, -18.5], [-147, 0], [-110, 162], [-84, 212], [-49, 249], [-2, 273], [-30, 350], [-50, 480], [560, 480]])), '#cfc9bd', 2);
  const G5 = [], G8 = [], G12 = [], G10 = [];
  const poly = (A, p) => A.push(new THREE.ShapeGeometry(shape(p)));
  L.parks.forEach(p => poly(G5, p.pts)); LP.greens.forEach(q => poly(G5, lpRect(q.x, q.z, q.r * 2, q.r * 1.7, lpZone(q.x, q.z) || 0)));
  const band = (A, r, hw) => { for (let i = 0; i + 1 < r.pts.length; i++) { const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1], l = Math.hypot(bx - ax, bz - az); if (l < 0.05) continue; const q = new THREE.PlaneGeometry(l, hw * 2); q.rotateZ(-Math.atan2(bz - az, bx - ax)); q.translate((ax + bx) / 2, -(az + bz) / 2, 0); A.push(q); } r.pts.forEach(([x, z]) => A.push(new THREE.CircleGeometry(hw, 20).translate(x, -z, 0))); };
  LP.roads.forEach(r => { if (!r.lane) band(G8, r, r.w / 2 + r.sw); band(r.lane ? G10 : G12, r, r.w / 2); });
  [[G5, '#86bf5f', 5], [G8, '#d6d0c4', 8], [G10, '#676c74', 10], [G12, '#676c74', 12]].forEach(([A, c, k]) => { const q = bakeGeo(A.map(o => [o, new THREE.Matrix4(), new THREE.Color(1, 1, 1)])); q.deleteAttribute('color'); flat(q, c, k); });
  // 廣場
  const P = []; const pz = (x, z, w, d, r) => { const q = new THREE.PlaneGeometry(w, d); q.rotateZ(r); q.translate(x, -z, 0); P.push(q); };
  Object.values(LP.marks).forEach(m => { const s = Math.sin(m.rot), c = Math.cos(m.rot), o = (m.f - 0.5) / 2; pz(m.x + s * o, m.z + c * o, m.w + 1.4, m.d + 0.5 + m.f, m.rot); }); L.mrtStations.forEach(m => pz(m.x, m.z, m.w + 2, m.d + 2, m.rot)); LP.ped.forEach(r => lzWalkLine(r.pts, (ax, az, ux, uz, l) => pz(ax + ux * l / 2, az + uz * l / 2, l + 0.6, r.w + 2.2, -Math.atan2(uz, ux))));
  { const q = bakeGeo(P.map(o => [o, new THREE.Matrix4(), new THREE.Color(1, 1, 1)])); q.deleteAttribute('color'); flat(q, '#cbbd9f', 9); }
}
// ---------- 路網查詢：標線要避開路口 ----------
function lzRoadIndex() {
  const G = new Map(), C = 10; LP.roads.forEach((r, ri) => { for (let i = 0; i + 1 < r.pts.length; i++) { const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1], m = r.w / 2 + 2; for (let a = Math.floor((Math.min(ax, bx) - m) / C); a <= Math.floor((Math.max(ax, bx) + m) / C); a++) for (let b = Math.floor((Math.min(az, bz) - m) / C); b <= Math.floor((Math.max(az, bz) + m) / C); b++) { const k = a * 4096 + b, q = G.get(k) || G.set(k, []).get(k); q.push([ax, az, bx - ax, bz - az, r.w / 2, ri, r.lane ? 1 : 0]); } } });
  LP.onRoad = (x, z, not, pad = 0, lanes = 0) => (G.get(Math.floor(x / C) * 4096 + Math.floor(z / C)) || []).some(([ax, az, dx, dz, hw, ri, ln]) => { if (ri === not || (ln && !lanes)) return false; const l = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l)); return Math.hypot(ax + dx * t - x, az + dz * t - z) < hw + pad; });
  LP.inRoad = (x, z, pad, lanes) => (G.get(Math.floor(x / C) * 4096 + Math.floor(z / C)) || []).some(([ax, az, dx, dz, hw, ri, ln]) => { if (ln && !lanes) return false; const l = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l)); return Math.hypot(ax + dx * t - x, az + dz * t - z) < hw + pad - 0.004; });
}
// 整片路面（所有路接在一起）往外或往內 pad 的外框：路口轉角、彎道都會自己接起來。f(路, 中點x, 中點z, 方向x, 方向z, 長)
function lzRoadEdge(pad, lanes, f) {
  const run = (r, len, at, max) => {
    const n = Math.max(1, Math.ceil(len / 0.4)), out = t => !LP.inRoad(...at(t), pad, lanes), cut = (a, b, A) => { for (let i = 0; i < 9; i++) { const m = (a + b) / 2; if (out(m) === A) a = m; else b = m; } return (a + b) / 2; }; let was = out(0), s = 0;
    const put = (a, b) => { const k = Math.max(1, Math.ceil((b - a) / max)); for (let i = 0; i < k; i++) { const p = at(a + (b - a) * i / k), q = at(a + (b - a) * (i + 1) / k), l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > 0.01) f(r, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (q[0] - p[0]) / l, (q[1] - p[1]) / l, l); } };
    for (let i = 1; i <= n; i++) { const t = len * i / n, now = out(t); if (now === was) continue; const c = cut(len * (i - 1) / n, t, was); if (now) s = c; else put(s, c); was = now; } if (was) put(s, len);
  };
  LP.roads.forEach(r => { if (r.lane) return; const R = r.w / 2 + pad; lzWalkLine(r.pts, (ax, az, ux, uz, l) => [1, -1].forEach(k => run(r, l, t => [ax + ux * t - uz * R * k, az + uz * t + ux * R * k], 4.8))); r.pts.forEach(([x, z]) => run(r, Math.PI * 2 * R, t => [x + Math.cos(t / R) * R, z + Math.sin(t / R) * R], 0.5)); });
}
function lzWalkLine(pts, f) { for (let i = 0; i + 1 < pts.length; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], l = Math.hypot(bx - ax, bz - az); if (l > 0.3) f(ax, az, (bx - ax) / l, (bz - az) / l, l, i); } }
function lzRoadPaint(g) {
  const W = [], Y = [], quad = (A, x, z, ux, uz, len, wid) => { const q = new THREE.PlaneGeometry(len, wid); q.rotateZ(-Math.atan2(uz, ux)); q.translate(x, -z, 0); A.push(q); };
  const curb = (x, z, ux, uz, len) => { lzAt(x, z, -Math.atan2(uz, ux)); lzBox(0, 0, 0, len, 0.075, 0.11, '#c9c5bb', { f: 4, nb: 0 }); };
  LP.roads.forEach((r, ri) => {
    lzWalkLine(r.pts, (ax, az, ux, uz, l) => {
      const nx = -uz, nz = ux, S = 1.2;
      for (let t = 0; t < l; t += S) {
        const len = Math.min(S, l - t), x = ax + ux * (t + len / 2), z = az + uz * (t + len / 2), clear = !LP.onRoad(x, z, ri, r.w > 4.4 ? 1.6 : 1.2);
        if (!clear) continue; const n = Math.round(t / S);
        if (r.lane) { if (n % 2 === 0) [1, -1].forEach(s => quad(W, x + nx * s * (r.w / 2 - 0.2), z + nz * s * (r.w / 2 - 0.2), ux, uz, len, 0.05)); continue; }
        if (r.w > 4.4) { [0.07, -0.07].forEach(o => quad(Y, x + nx * o, z + nz * o, ux, uz, len, 0.055)); if (n % 3 === 0) [1, -1].forEach(s => quad(W, x + nx * s * r.w * 0.27, z + nz * s * r.w * 0.27, ux, uz, len * 0.9, 0.07)); } else if (n % 2 === 0) quad(Y, x, z, ux, uz, len, 0.07);
      }
    });
  });
  lzRoadEdge(0.05, 1, (r, x, z, ux, uz, l) => curb(x, z, ux, uz, l + 0.05));
  lzRoadEdge(-0.16, 0, (r, x, z, ux, uz, l) => quad(r.w > 4.4 ? Y : W, x, z, ux, uz, l + 0.03, 0.05));
  // 路口：兩條大一點的路相交的地方畫斑馬線、停止線、機車停等區，立紅綠燈
  const J = LP.junc;
  J.forEach(q => { const wmax = Math.max(...[...q.R].map(i => LP.roads[i].w)); q.w = wmax; q.R.forEach(ri => { const r = LP.roads[ri], oth = Math.max(...[...q.R].filter(i => i !== ri).map(i => LP.roads[i].w), 0);
    [1, -1].forEach(dir => { // 沿著這條路往外走一小段
      let P = r.pts, bi = 0, bt = 0, bd = 1e9; lzWalkLine(P, (ax, az, ux, uz, l, i) => { const t = Math.max(0, Math.min(l, (q.x - ax) * ux + (q.z - az) * uz)), d = Math.hypot(ax + ux * t - q.x, az + uz * t - q.z); if (d < bd) { bd = d; bi = i; bt = t; } });
      const need = oth / 2 + 1.7, end = need + 3.6; let i = bi, x = P[i][0], z = P[i][1], l = Math.hypot(P[i + 1][0] - x, P[i + 1][1] - z), t = bt, go = 0, ux = 0, uz = 0; const at = s => { let rem = s, k = bi, tt = bt; for (;;) { const [ax, az] = P[k], [bx, bz] = P[k + 1], L2 = Math.hypot(bx - ax, bz - az), room = dir > 0 ? L2 - tt : tt; if (rem <= room) { const f = tt + dir * rem; return [ax + (bx - ax) / L2 * f, az + (bz - az) / L2 * f, (bx - ax) / L2 * dir, (bz - az) / L2 * dir]; } rem -= room; k += dir; if (k < 0 || k + 1 >= P.length) return null; tt = dir > 0 ? 0 : Math.hypot(P[k + 1][0] - P[k][0], P[k + 1][1] - P[k][1]); } };
      if (!at(end + 3)) return; const c = at(need), [cx, cz, vx, vz] = c, nx = -vz, nz = vx; if (LP.onRoad(cx, cz, ri, 0.7)) return;
      for (let o = -r.w / 2 + 0.35; o < r.w / 2 - 0.15; o += 0.52) quad(W, cx + nx * o, cz + nz * o, vx, vz, 1.35, 0.27);
      const sgn = -1, s = at(need + 1.15); if (s) { const [sx, sz, wx, wz] = s, h = r.w / 4; quad(W, sx - wz * h * sgn, sz + wx * h * sgn, wx, wz, 0.12, r.w / 2 - 0.35); if (r.w > 4.4) { const e = at(need + 2.5); [[0.1], [r.w / 2 - 0.25]].forEach(([o]) => quad(W, (sx + e[0]) / 2 - wz * o * sgn, (sz + e[1]) / 2 + wx * o * sgn, wx, wz, 1.35, 0.06)); quad(W, e[0] - wz * h * sgn, e[1] + wx * h * sgn, wx, wz, 0.08, r.w / 2 - 0.35); } }
      if (r.w > 4.4 && oth >= 4) { const o = r.w / 2 + 0.45, px = cx + nx * o, pz = cz + nz * o; if (!LP.onRoad(px, pz, ri, 0.2)) { lzAt(px, pz, Math.atan2(vx, vz)); lzBox(0, 0, 0, 0.09, 3.5, 0.09, '#6f7a80'); lzBox(-r.w * 0.24, 3.4, 0, r.w * 0.48, 0.07, 0.07, '#6f7a80'); [['#4a2320', -0.25], ['#4a3f20', 0], ['#1f4030', 0.25]].forEach(([k, d]) => { lzBox(-r.w * 0.44 + d, 3.24, 0.09, 0.2, 0.2, 0.05, '#23282c'); LZB.f = 0; lzBox(-r.w * 0.44 + d, 3.28, 0.12, 0.13, 0.13, 0.03, k); }); LZ.lights.push({ x: px, z: pz, r: Math.atan2(vx, vz), hx: -r.w * 0.44, q, ri }); } }
    }); }); });
  [[W, '#f3f1e8'], [Y, '#e9b93c']].forEach(([A, c]) => { if (!A.length) return; const q = bakeGeo(A.map(o => [o, new THREE.Matrix4(), new THREE.Color(1, 1, 1)])); q.deleteAttribute('color'); const m = mesh(q, c, 0, 0.018, 0); m.rotation.x = -Math.PI / 2; m.userData.flat = true; g.add(m); });
}
// ---------- 一棟街屋 ----------
function lzHouse(l) {
  const { w, d, n, fl } = l, h1 = lzH(l, 1), h2 = lzH(l, 2), h3 = lzH(l, 3), bw = w / n, X = w / 2, F = d / 2, big = n > 3, wall = big ? ['#e9e2d4', '#d9c8b0', '#c9d0d2', '#b9937a'][Math.floor(h1 * 4)] : LZ_WALL[Math.floor(h1 * LZ_WALL.length)], H = LZ_GH + (fl - 1) * LZ_FH, lite = l.far;
  const set = big ? (h2 < 0.6 ? [16, 17, 16, 17] : [19, 19, 9, 19]) : LZ_UP[Math.floor(h2 * LZ_UP.length)], c0 = set[0] === 10 || set[0] === 18 ? 0 : 1; lzAt(l.x, l.z, l.rot); l.H = H;
  const arc = l.arc ? LZ_ARC : 0, open = l.arc && !lite ? 1 : 0, LV = [0, 0.16, 0.24, 0.34];
  // 樓上正面
  for (let f = 1; f < fl; f++) {
    const y = LZ_GH + (f - 1) * LZ_FH, Y = y + LZ_FH; for (let b = 0; b < n; b++) { const x = -X + b * bw, q = lpRnd(l.x + b * 3.1, l.z + f * 7.7, 4), c1 = big ? set[b % 4] : q < 0.6 ? set[0] : set[1 + Math.floor((q - 0.6) * 7.4)], cell = open && f === 1 && (c1 === 11 || c1 === 22 || c1 === 17) ? (big ? 19 : 9) : c1; const lit = lpRnd(l.x + f, l.z - b, 6) < 0.52 ? LV[1 + Math.floor(q * 2.99)] : 0;
      lzQ([x, y, F], [x + bw, y, F], [x + bw, Y, F], [x, Y, F], cell === 22 ? 11 : cell, wall, lit);
      if (lite) continue; const e = lpRnd(l.z + f * 2.3, l.x - b * 5.1, 7);
      if (cell === 11 || cell === 22 || (big && cell === 17)) { lzBox(x + bw / 2, y - 0.02, F + 0.27, bw - 0.12, big ? 0.5 : 0.58, 0.54, big ? '#f1eee6' : wall, { f: big ? 5 : 22, s: 2, nb: 1 }); LZB.f = 1; if (e < 0.6) for (let k = 0; k < 3; k++) { const px = x + 0.5 + k * (bw - 1) / 2; lzBox(px, y + 0.55, F + 0.38, 0.3, 0.12, 0.2, '#a9583a'); lzBox(px, y + 0.66, F + 0.38, 0.36, 0.2 + e * 0.3, 0.3, ['#4f8a3a', '#6aa548', '#c9487a'][Math.floor(e * 40 + k) % 3]); } LZB.f = 0; }
      else if (!big && e < 0.36) { lzBox(x + bw / 2, y + (f > 1 ? 0.26 : 0.52) * LZ_K, F + 0.17, bw * 0.78, (f > 1 ? 1.12 : 0.9) * LZ_K, 0.34, '#ffffff', { f: 20, s: 21, nb: 1, ct: LZ_AWN[Math.floor(e * 16)], lit }); }
      else { LZB.f = 1;
        if (e < 0.62) { const z1 = F + 0.62, y1 = y + 1.42 * LZ_K, k = LZ_AWN[Math.floor((e - 0.36) * 23)], a = x + 0.28, c = x + bw - 0.28; lzQ([a, y1 - 0.24, z1], [c, y1 - 0.24, z1], [c, y1, F], [a, y1, F], 23, k); lzQ([a, y1, F], [c, y1, F], [c, y1 - 0.24, z1], [a, y1 - 0.24, z1], 2, '#8f8a80'); }
        if (e > 0.5 && f > 1) { lzBox(x + bw * (e > 0.75 ? 0.82 : 0.2), y + 0.06, F + 0.14, 0.44, 0.3, 0.26, '#e9e8e2', { f: 3 }); lzBox(x + bw * (e > 0.75 ? 0.82 : 0.2), y + 0.09, F + 0.275, 0.24, 0.23, 0.02, '#7d8486'); }
        LZB.f = 0; } }
    if (!lite && !big) lzQ([-X, y + 0.09, F + 0.015], [X, y + 0.09, F + 0.015], [X, y + 0.2, F + 0.015], [-X, y + 0.2, F + 0.015], 2, '#f3eee2');
  }
  // 側牆、後牆
  for (let f = 0; f < fl; f++) { const y = f ? LZ_GH + (f - 1) * LZ_FH : 0, Y = LZ_GH + f * LZ_FH, zf = f ? F : F - arc, k = lite ? c0 : lpRnd(l.x, f, 9) < 0.3 ? 7 : c0; lzQ([X, y, zf], [X, y, -F], [X, Y, -F], [X, Y, zf], k, wall, 0.2); lzQ([-X, y, -F], [-X, y, zf], [-X, Y, zf], [-X, Y, -F], k, wall, 0.2); if (lite) continue; for (let b = 0; b < n; b++) { const x = X - b * bw; lzQ([x, y, -F], [x - bw, y, -F], [x - bw, Y, -F], [x, Y, -F], f ? 6 : 37, f ? '#dcd6ca' : wall, lpRnd(l.x + b, l.z + f, 8) < 0.4 ? 0.26 : 0); } }
  if (lite) lzQ([X, 0, -F], [-X, 0, -F], [-X, H, -F], [X, H, -F], 6, wall);
  // 一樓：騎樓內縮、柱子、門面、招牌
  const zf = F - arc;
  for (let b = 0; b < n; b++) {
    const x = -X + b * bw, q = lpRnd(l.x + b * 2.7, l.z + b * 1.9, 10), si = Math.floor(lpRnd(l.z + b, l.x - b * 3, 11) * 32), S = LZ_SIGNS[si], shut = q > (l.main ? 0.86 : 0.68), cell = !l.arc ? [36, 37, 38, 34, 36, 25][Math.floor(q * 6)] : big && b === 1 ? 34 : shut ? (q > 0.93 ? 25 : 24) : S[4];
    lzQ([x, 0, zf], [x + bw, 0, zf], [x + bw, LZ_GH, zf], [x, LZ_GH, zf], cell, wall, shut || !l.arc ? 0.2 : 0.47);
    if (!open) continue; const biz = !(big && b === 1) && !shut;
    if (biz || (shut && q < 0.9)) { lzBox(x + bw / 2, LZ_GH - 0.1, F + 0.09, bw - 0.1, 0.58, 0.16, '#8d9296', { f: 40 + si, b: 2, s: 2, lit: shut ? 0 : 1, sl: 0 }); }
    if (biz && l.main && q < 0.62 || biz && q < 0.3) { const vi = lpRnd(l.x + b, l.z, 12) < 0.72 ? si : 32 + Math.floor(q * 38), hh = 1.55 + q * 1.1, y = LZ_GH + 0.62, vx = x + 0.3; lzBox(vx, y, F + 0.42, 0.13, hh, 0.56, '#8d9296', { f: 2, s: 100 + vi, lit: 0, sl: 1, b: 2 }); lzBox(vx, y + hh * 0.7, F + 0.1, 0.05, 0.05, 0.2, '#8d9296'); }
    if (biz) { LZB.f = 1; lzBox(x + bw / 2, LZ_GH - 0.13, F - 0.6, 1, 0.05, 0.1, '#fffbe9', {}); if (q < 0.5) lzStall(x + bw / 2, zf, S[4], q, si); LZB.f = 0; }
  }
  if (arc) {
    const pc = h3 < 0.4 ? '#efe9dd' : wall; for (let b = 0; b <= n; b++) lzBox(Math.max(-X + 0.15, Math.min(X - 0.15, -X + b * bw)), 0, F - 0.16, 0.3, LZ_GH, 0.3, pc, { f: 22, nt: 1 });
    lzQ([-X, LZ_GH, zf], [X, LZ_GH, zf], [X, LZ_GH, F], [-X, LZ_GH, F], 2, '#e6e2d8'); lzQ([-X, 0.028, F], [X, 0.028, F], [X, 0.028, zf], [-X, 0.028, zf], 4, ['#c9a58c', '#b9b7b0', '#d5cbb8', '#a8a39a'][Math.floor(h2 * 4)]);
  } else if (!lite) { LZB.f = 1; if (h3 < 0.5) lzBox(-X + 0.5, 0, F + 0.12, 0.7, 0.24, 0.22, '#a9583a', { ct: '#4f8a3a' }), lzBox(-X + 0.5, 0.24, F + 0.12, 0.62, 0.22 + h2 * 0.3, 0.2, '#5a9a44'); if (h2 < 0.4) { const a = -X + 0.3, c = X - 0.3; lzQ([a, 1.95, F + 0.7], [c, 1.95, F + 0.7], [c, 2.24, F], [a, 2.24, F], 23, LZ_AWN[Math.floor(h1 * 6)]); } LZB.f = 0; }
  // 屋頂：女兒牆、防水漆、鐵皮加蓋、水塔、樓梯間
  lzQ([-X, H, F], [X, H, F], [X, H, -F], [-X, H, -F], 4, LZ_ROOF[Math.floor(h3 * 6)]); const p = 0.6, t = 0.13;
  [[0, F - t / 2, w, t], [0, -F + t / 2, w, t], [X - t / 2, 0, t, d], [-X + t / 2, 0, t, d]].forEach(([x, z, a, b], i) => { if (lite && i > 1) return; lzBox(x, H, z, a, p, b, wall, { f: c0, ct: '#f3eee2' }); });
  if (lite) { if (h2 < 0.45) lzBox(0, H, -d * 0.12, w - 0.3, 1.2, d * 0.6, LZ_IRON[Math.floor(h1 * 7)], { f: 3, t: 3 }); else lzBox(X * 0.4, H, -F * 0.4, 0.8, 1, 0.8, '#dfe5e8', { f: 5 }); return; }
  let top = H + p;
  if (h1 * 7 % 1 < 0.5 && !big) { // 鐵皮加蓋：斜屋頂往前後伸出來
    const k = LZ_IRON[Math.floor(h3 * 6.99)], z0 = -F + 0.1, z1 = F * (h2 < 0.5 ? 0.92 : 0.25), A = w / 2 - 0.06, yh = 1.25, up = 0.42, zm = (z0 + z1) / 2; lzBox(0, H, zm, A * 2, yh, z1 - z0, '#dfe3e2', { f: h2 < 0.5 ? 15 : 3, s: 3, nt: 1, lit: 0.2 }); const e = 0.28;
    lzQ([-A - e, H + yh - 0.05, z1 + e], [A + e, H + yh - 0.05, z1 + e], [A + e, H + yh + up, zm], [-A - e, H + yh + up, zm], 3, k); lzQ([A + e, H + yh - 0.05, z0 - e], [-A - e, H + yh - 0.05, z0 - e], [-A - e, H + yh + up, zm], [A + e, H + yh + up, zm], 3, k);
    [1, -1].forEach(s => { const a = [s * A, H + yh, z1], b = [s * A, H + yh, z0], c = [s * A, H + yh + up, zm]; s > 0 ? lzQ(a, b, c, c, 2, '#cfd3d2') : lzQ(b, a, c, c, 2, '#cfd3d2'); }); top = H + yh + up;
  } else { lzBox(X - 1, H, -F + 1.2, 1.5, 1.5, 1.7, wall, { f: 7, s: c0, t: 4 }); LZB.f = 1; for (let i = 0; i < (big ? 4 : 2); i++) if (h2 > 0.3) lzBox(-X + 0.7 + i * 1.1, H, F - 0.9, 0.7, 0.3, 0.35, '#a9583a', { ct: '#5a9a44' }), lzBox(-X + 0.7 + i * 1.1, H + 0.3, F - 0.9, 0.6, 0.35, 0.3, '#5a9a44'); LZB.f = 0; }
  const tk = (x, z, y) => { [[-0.26, -0.26], [0.26, -0.26], [0.26, 0.26], [-0.26, 0.26]].forEach(([a, b]) => lzBox(x + a, y, z + b, 0.06, 0.5, 0.06, '#7d8488', { nt: 1 })); lzCyl(x, y + 0.5, z, 0.42, 0.86, 8, 5, '#f2f6f8', 0.16); }; const ty = top > H + 1 ? H + 0.9 : H;
  tk(-X + 0.75, -F + 0.8, top > H + 1 ? H + 1.2 : H); if (n > 1) tk(-X + 1.75, -F + 0.8, top > H + 1 ? H + 1.2 : H); if (big) { tk(X - 3, -F + 1, H); tk(X - 4.1, -F + 1, H); }
  l.top = top + 0.6;
}
function lzShed(l) {                                                // 鐵皮廠房、倉庫
  const h = lpRnd(l.x, l.z, 1), k = LZ_IRON[Math.floor(h * 6.99)], X = l.w / 2, Z = l.d / 2, up = l.d * 0.13, e = 0.25, H = l.h; lzAt(l.x, l.z, l.rot); l.top = H + up;
  lzBox(0, 0, 0, l.w, H, l.d, h < 0.5 ? '#dfe3e2' : k, { f: 3, nt: 1 }); lzQ([-X - e, H - 0.05, Z + e], [X + e, H - 0.05, Z + e], [X + e, H + up, 0], [-X - e, H + up, 0], 3, k); lzQ([X + e, H - 0.05, -Z - e], [-X - e, H - 0.05, -Z - e], [-X - e, H + up, 0], [X + e, H + up, 0], 3, k);
  [1, -1].forEach(s => { const a = [s * X, H, Z], b = [s * X, H, -Z], c = [s * X, H + up, 0]; s > 0 ? lzQ(a, b, c, c, 2, '#cfd3d2') : lzQ(b, a, c, c, 2, '#cfd3d2'); }); if (l.w > 4) { lzQ([-X + 0.6, 0, Z + 0.02], [-X + 3.2, 0, Z + 0.02], [-X + 3.2, 2, Z + 0.02], [-X + 0.6, 2, Z + 0.02], 24, '#ffffff'); lzQ([X - 2.6, 0.7, Z + 0.02], [X - 0.6, 0.7, Z + 0.02], [X - 0.6, 1.9, Z + 0.02], [X - 2.6, 1.9, Z + 0.02], 9, '#ffffff', 0.2); }
}
// 騎樓裡外的小東西：桌椅、水果箱、盆栽、立牌
function lzStall(x, z, cell, q, i) {
  const C = ['#d8402e', '#2f73b0', '#e2b23a', '#3f8f6a'][i % 4];
  if (cell === 26 || cell === 35 || cell === 33) [-0.7, 0.6].forEach(o => { lzBox(x + o, 0.43, z + 0.55, 0.62, 0.04, 0.42, '#e9e6dc'); lzBox(x + o, 0.03, z + 0.55, 0.07, 0.41, 0.07, '#7c8186'); [-0.42, 0.42].forEach(e => lzBox(x + o + e, 0.03, z + 0.55, 0.2, 0.22, 0.2, C)); });
  else if (cell === 29 || cell === 27) for (let k = 0; k < 4; k++) { lzBox(x - 1 + k * 0.62, 0.03, z + 0.4, 0.52, 0.3, 0.5, '#a57c4c'); lzBox(x - 1 + k * 0.62, 0.33, z + 0.4, 0.46, 0.09, 0.44, ['#e8892a', '#d23b2c', '#f0cf3a', '#7fb83c'][k]); }
  else { lzBox(x - 1, 0.03, z + 0.3, 0.3, 0.26, 0.3, '#b56a48'); lzBox(x - 1, 0.29, z + 0.3, 0.4, 0.5, 0.4, '#4f8a3a'); lzBox(x + 0.9, 0.03, z + 0.7, 0.36, 0.62, 0.06, C); }
}
// ---------- 路邊：機車、樹、路燈、欄杆 ----------
function lzScooterGeo(rider) {                                     // 車長 1.84 公尺、坐姿含安全帽約 1.65 公尺
  const L = [], B = (w, h, d, c, x, y, z, rx = 0) => L.push([new THREE.BoxGeometry(w, h, d), new THREE.Matrix4().makeRotationX(rx).setPosition(x, y, z), new THREE.Color(c)]), cy = (r, w, c, y, z) => L.push([new THREE.CylinderGeometry(r, r, w, 10).rotateZ(Math.PI / 2), new THREE.Matrix4().makeTranslation(0, y, z), new THREE.Color(c)]);
  [-0.4, 0.42].forEach(z => { cy(0.13, 0.07, '#1b1d20', 0.13, z); cy(0.065, 0.08, '#b8bec2', 0.13, z); });
  B(0.2, 0.05, 0.4, '#ffffff', 0, 0.17, 0.06); B(0.24, 0.17, 0.46, '#ffffff', 0, 0.3, -0.27); B(0.19, 0.06, 0.44, '#25282c', 0, 0.415, -0.22); B(0.24, 0.34, 0.07, '#ffffff', 0, 0.36, 0.3, -0.28); B(0.16, 0.07, 0.24, '#ffffff', 0, 0.27, 0.42); B(0.18, 0.12, 0.11, '#ffffff', 0, 0.58, 0.27); B(0.44, 0.03, 0.04, '#2b2e33', 0, 0.62, 0.22); B(0.09, 0.05, 0.02, '#fff6d8', 0, 0.59, 0.33); B(0.12, 0.05, 0.02, '#d8302a', 0, 0.33, -0.51); B(0.13, 0.09, 0.01, '#f4f4ef', 0, 0.22, -0.52); [-1, 1].forEach(s => B(0.05, 0.05, 0.02, '#3a3d42', s * 0.2, 0.72, 0.22));
  if (rider) { B(0.2, 0.1, 0.34, '#3a4658', 0, 0.48, -0.08); B(0.2, 0.26, 0.08, '#3a4658', 0, 0.32, 0.1); B(0.34, 0.33, 0.19, '#ffffff', 0, 0.66, -0.2); [-1, 1].forEach(s => B(0.08, 0.08, 0.36, '#ffffff', s * 0.18, 0.7, 0.02, 0.15)); B(0.3, 0.3, 0.3, '#ffffff', 0, 0.99, -0.17); B(0.24, 0.13, 0.02, '#2a333c', 0, 0.97, -0.01); }
  const g = bakeGeo(L); g.deleteAttribute('uv'); return g.scale(1, 0.95, 1.1);
}
const LZ_BIKE = ['#e9e9e6', '#2b2e33', '#c9372c', '#2f6ab0', '#8fc7c0', '#e8b83a', '#6d7378', '#d9a3b0', '#4f7f62'];
function lzParked(g) {
  const S = []; LP.lots.forEach(l => { if (l.far || !l.arc) return; const s = Math.sin(l.rot), c = Math.cos(l.rot), z = l.d / 2 + (l.road === '三民路' || l.main ? 1.02 : 0.72); for (let u = -l.w / 2 + 0.5; u < l.w / 2 - 0.3; u += 0.46) { if (lpRnd(l.x, l.z + Math.floor(u * 0.7), 21) < 0.46 || lpRnd(l.x + u, l.z, 22) < 0.16) continue; const x = l.x + u * c + z * s, zz = l.z - u * s + z * c; if (lpAt(x, zz) === 2) S.push([x, zz, l.rot + (lpRnd(x, zz, 23) - 0.5) * 0.22, lpRnd(zz, x, 24)]); } });
  const cells = new Map(), geo = lzScooterGeo(), m = new THREE.MeshLambertMaterial({ vertexColors: true }), M = new THREE.Matrix4(), C = new THREE.Color(); S.forEach(q => { const k = Math.floor(q[0] / 32) + ',' + Math.floor(q[1] / 32); (cells.get(k) || cells.set(k, []).get(k)).push(q); });
  cells.forEach(L => { const im = new THREE.InstancedMesh(geo, m, L.length); let x = 0, z = 0; L.forEach(([a, b, r, h], i) => { im.setMatrixAt(i, M.makeRotationY(r).setPosition(a, 0.02, b)); im.setColorAt(i, C.set(LZ_BIKE[Math.floor(h * 9)])); x += a; z += b; }); im.frustumCulled = false; im.castShadow = im.receiveShadow = true; im.userData.lz = 1; g.add(im); LZ.cull.push({ o: im, s: new THREE.Sphere(new THREE.Vector3(x / L.length, 0, z / L.length), 23), far: 58, maxAlt: 48, fr: 1 }); }); LZ.nBike = S.length;
}
function lzGreen(g, L) {
  const F = [], T = [], ok = (x, z, codes, r = 0.9) => [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].every(([a, b]) => codes.includes(lpAt(x + a, z + b)));
  const near = (x, z, d) => T.some(t => Math.abs(t[0] - x) < d && Math.abs(t[1] - z) < d && Math.hypot(t[0] - x, t[1] - z) < d), mk = Object.values(LP.marks), clear = (x, z) => !mk.some(m => Math.hypot(m.x - x, m.z - z) < Math.max(m.w, m.d) * 0.62 + 2.2);
  const add = (x, z, s, sp, maple) => { T.push([x, z]); const e = { tx: x - 0.5, ty: z - 0.5, tree: s }; if (maple !== undefined) e.maple = maple; else e.sp = sp; F.push(e); };
  // 原本地圖的樹位先種；落在路上、房子裡的跳過
  L.trees.forEach(t => { if (ok(t.x, t.z, [4]) && clear(t.x, t.z) && !near(t.x, t.z, 3)) add(t.x, t.z, 0.8 + lpRnd(t.x, t.z, 31) * 0.4, ['kusu', 'keyaki', 'kusu'][Math.floor(lpRnd(t.z, t.x, 32) * 3)]); });
  LP.roads.forEach((r, ri) => { if (r.lane || r.w < 4) return; lzWalkLine(r.pts, (ax, az, ux, uz, l) => { for (let t = 3; t < l - 2; t += 7.2) [1, -1].forEach(s => { const o = r.w / 2 + 0.42, x = ax + ux * t - uz * o * s, z = az + uz * t + ux * o * s; if (x < -165 || x > 285 || z < -225 || z > 285 || lpRnd(x, z, 33) < 0.3 || LP.onRoad(x, z, ri, 3) || lpAt(x, z) !== 2 || near(x, z, 5) || !clear(x, z)) return; const river = /環堤/.test(r.name); add(x, z, river ? 0.85 : 0.6 + lpRnd(z, x, 34) * 0.14, r.name.charCodeAt(0) % 3 ? 'kusu' : 'keyaki', river && lpRnd(x, z, 35) < 0.5 ? 4 : undefined); lzAt(x, z, -Math.atan2(uz, ux)); lzBox(0, 0, 0, 0.9, 0.06, 0.7, '#b9ae98', { ct: '#7a6248' }); }); }); });
  // 公園、社區綠地、水岸
  const scatter = (x0, z0, x1, z1, n, d, sd, bias) => { for (let i = 0; i < n; i++) { const x = x0 + lpRnd(i, sd, 41) * (x1 - x0), z = z0 + lpRnd(sd, i, 42) * (z1 - z0); if (!ok(x, z, [4], 1.1) || near(x, z, d) || !clear(x, z)) continue; const h = lpRnd(x, z, 43); add(x, z, 0.75 + h * 0.5, h < 0.5 ? 'kusu' : 'keyaki', bias && lpRnd(z, x, 44) < bias ? 4 : undefined); } };
  scatter(-190, 60, 30, 290, 900, 5.2, 1, 0.25); scatter(-100, -60, 310, 260, 1500, 3.6, 2, 0.12); scatter(-190, -60, -140, 80, 90, 6, 3, 0.1); scatter(-150, -215, 260, 0, 700, 6, 4, 0.3);
  { const G = LP.G; for (let i = 0; i < 900; i++) { const x = -155 + lpRnd(i, 5, 41) * 450, z = -212 + lpRnd(5, i, 42) * 470; if (ok(x, z, [0], 1.3) && !near(x, z, 3.4) && clear(x, z)) add(x, z, 0.6 + lpRnd(x, z, 43) * 0.35, 'kusu'); } T.forEach(([x, z]) => { const k = lpIx(x, z); if (k >= 0) G[k] = 8; }); }   // 樹幹走不過去
  forestSet(F); LZ.nTree = F.length; LZ.trees = T;
  // 遠處的樹林
  const O = []; for (let i = 0; i < 6200; i++) { const x = -640 + lpRnd(i, 1, 51) * 1280, z = -560 + lpRnd(i, 2, 52) * 1200, g0 = lpAt(x, z); if (lpIx(x, z) >= 0 ? (g0 !== 4 || lpRnd(i, 9, 9) < 0.35) : false) continue; if (x > 330 && z > -300 && z < 460) continue; if (x > -30 && z > 340) continue; if (Math.abs(lzRiverV(x, z)) < 1.25) continue; if (near(x, z, 7) || (x > -185 && x < 20 && z > 40 && z < 300)) continue; O.push([x, z, 1.2 + lpRnd(i, 3, 5) * 1.5, ['#5f8f45', '#6d9a4a', '#4f7f3e', '#7ba552', '#86a85a', '#e5a9bd'][Math.floor(lpRnd(i, 4, 6) * 5.15)]]); }
  const [fg, fm] = farTreeKit(), cells = new Map(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), C = new THREE.Color(); O.forEach(q => { const k = Math.floor(q[0] / 220) + ',' + Math.floor(q[1] / 220); (cells.get(k) || cells.set(k, []).get(k)).push(q); });
  cells.forEach(A => { const im = new THREE.InstancedMesh(fg, fm, A.length); let x = 0, z = 0; A.forEach(([a, b, s, c], i) => { M.compose(V.set(a, -0.05, b), Q.setFromAxisAngle(UP, i * 2.4), S.set(s, s * (0.9 + (i % 5) * 0.06), s)); im.setMatrixAt(i, M); im.setColorAt(i, C.set(c).multiplyScalar(1.3)); x += a; z += b; }); im.frustumCulled = false; im.userData.lz = im.userData.noShadow = 1; g.add(im); LZ.cull.push({ o: im, s: new THREE.Sphere(new THREE.Vector3(x / A.length, 0, z / A.length), 160), far: 1e9, fr: 1 }); });
}
// 離河中央多遠（±1＝河岸）
function lzRiverV(x, z) { const N = LP.riverN, S = LP.riverS; for (let i = 0; i + 1 < N.length; i++) { const x0 = (N[i][0] + S[i][0]) / 2, x1 = (N[i + 1][0] + S[i + 1][0]) / 2; if (x < x0 || x > x1) continue; const t = (x - x0) / (x1 - x0), a = N[i][1] + (N[i + 1][1] - N[i][1]) * t, b = S[i][1] + (S[i + 1][1] - S[i][1]) * t; return (z - (a + b) / 2) / ((b - a) / 2); } return 9; }
// ---------- 水面 ----------
function lzWaters(g) {
  const m = LZ.water, strip = (A, B, sub) => {
    const p = [], q = [], ix = []; let n = 0; for (let i = 0; i + 1 < A.length; i++) for (let k = i ? 1 : 0; k <= sub; k++) { const t = k / sub, a = [A[i][0] + (A[i + 1][0] - A[i][0]) * t, A[i][1] + (A[i + 1][1] - A[i][1]) * t], b = [B[i][0] + (B[i + 1][0] - B[i][0]) * t, B[i][1] + (B[i + 1][1] - B[i][1]) * t], cx = (a[0] + b[0]) / 2, cz = (a[1] + b[1]) / 2, h = Math.hypot(a[0] - b[0], a[1] - b[1]) / 2; p.push(a[0], -0.34, a[1], b[0], -0.34, b[1]); q.push(cx, cz, h, h, cx, cz, h, h); if (n) ix.push(n - 2, n - 1, n, n, n - 1, n + 1); n += 2; }
    const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); o.setAttribute('aB', new THREE.Float32BufferAttribute(q, 4)); o.setAttribute('aW', new THREE.Float32BufferAttribute(new Float32Array(q.length), 4)); o.setIndex(ix); o.computeVertexNormals(); const w = new THREE.Mesh(o, m); w.onBeforeRender = mirrorGrab; w.renderOrder = 1; w.userData.noShadow = 1; w.userData.lz = 1; w.frustumCulled = false; g.add(w);
    // 岸邊的石砌斜坡
    [[A, B], [B, A]].forEach(([E, O2], sd) => { const P = [], I = []; E.forEach((e, i) => { const l = Math.hypot(O2[i][0] - e[0], O2[i][1] - e[1]), k = 1.1 / l; P.push(e[0], 0, e[1], e[0] + (O2[i][0] - e[0]) * k, -0.62, e[1] + (O2[i][1] - e[1]) * k); if (i) { const v = i * 2; sd ? I.push(v - 2, v, v - 1, v, v + 1, v - 1) : I.push(v - 2, v - 1, v, v, v - 1, v + 1); } }); const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); s.setIndex(I); s.computeVertexNormals(); const k = new THREE.Mesh(s, lzBankMat()); k.receiveShadow = true; k.userData.lz = 1; g.add(k); });
  };
  strip(LP.canalA, LP.canalB, 6); strip(LP.riverN, LP.riverS, 6);
}
const lzBankMat = () => { const m = surf('#cfc6b3', 0).clone(); m._obc = SURFS['#cfc6b3|0']._obc; m.side = THREE.DoubleSide; m.customProgramCacheKey = SURFS['#cfc6b3|0'].customProgramCacheKey; return m; };
// 地圖外側的市區：遠遠的一片房子，讓邊緣不是空地
function lzOuter() {
  for (let i = 0; i < 26; i++) for (let j = 0; j < 58; j++) { const x = 352 + i * 8, z = -262 - i * 2.4 + j * 13; if (z > 470 || lpRnd(i, j, 61) < 0.12) continue; lzOutBox(x + lpRnd(i, j, 62) * 2, z, i, j); }
  for (let i = 0; i < 48; i++) for (let j = 0; j < 9; j++) { const x = -34 - j * 1.4 + i * 8, z = 356 + j * 13; if (lpRnd(i, j, 63) < 0.12) continue; lzOutBox(x, z, i, j + 80); }
}
function lzOutBox(x, z, i, j) { const h = 6 + lpRnd(i, j, 64) * 8.4, c = LZ_WALL[Math.floor(lpRnd(j, i, 65) * 15)], w = 7, d = 8, n = Math.round(h / LZ_FH); lzAt(x, z, 0.14); for (let f = 0; f < n; f += 2) { const y = f * h / n, Y = Math.min(h, (f + 2) * h / n); lzBox(0, y, 0, w, Y - y, d, c, { f: 9, s: 8, lit: lpRnd(i + f, j, 66) < 0.5 ? 0.2 : 0, nt: Y < h, ct: LZ_ROOF[(i + j) % 6], t: 4 }); } if ((i + j) % 2) lzBox(0, h, 0, w - 1, 1, d * 0.6, LZ_IRON[(i * 3 + j) % 7], { f: 3, t: 3 }); }
