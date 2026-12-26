'use strict';
// ===== 方塊風格的街景：公寓、住宅、學校、湧蓮寺、福安宮、金爐、樹 =====
// 跟方塊人共用 VOXEL 開關；屋頂一階一階疊、窗戶是方格、粉彩色。原本的畫法在 map.js / render.js。

// 純色方塊（柔和明暗、無外框）
function vb(c, x, y, w, d, z, h, col) { box(c, x, y, w, d, z, h, { top: vShade(col, 'T'), left: vShade(col, 'L'), right: vShade(col, 'R'), stroke: null }); }
// 貼在 +y 面（y=Y）或 +x 面（x=X）上的長方形
function faceY(c, Y, x0, x1, z0, z1, col) { poly(c, [U(iso(x0, Y), z0), U(iso(x1, Y), z0), U(iso(x1, Y), z1), U(iso(x0, Y), z1)], col, null); }
function faceX(c, X, y0, y1, z0, z1, col) { poly(c, [U(iso(X, y0), z0), U(iso(X, y1), z0), U(iso(X, y1), z1), U(iso(X, y0), z1)], col, null); }
// 方格窗：兩個看得到的面各畫幾排；晚上只畫亮著的
function voxWindows(c, b, z0, rows, rowH, lights) {
  const sq = (f, a, w, onY) => {
    const z = z0 + f * rowH, lit = hash3(b.id + (onY ? 0 : 7), f, a) < 0.5;
    if (lights && !lit) return;
    const col = lights ? '#ffe39a' : '#5d7aa8';
    if (onY) { faceY(c, b.y1, b.x0 + a, b.x0 + a + w, z, z + 12, col); if (!lights) faceY(c, b.y1, b.x0 + a, b.x0 + a + w * 0.35, z + 8, z + 12, '#8fb0dc'); }
    else { faceX(c, b.x1, b.y0 + a, b.y0 + a + w, z, z + 12, col); if (!lights) faceX(c, b.x1, b.y0 + a, b.y0 + a + w * 0.35, z + 8, z + 12, '#8fb0dc'); }
  };
  for (let f = 0; f < rows; f++) {
    for (let a = 0.35; a < b.x1 - b.x0 - 0.5; a += 0.75) sq(f, a, 0.38, true);
    for (let a = 0.35; a < b.y1 - b.y0 - 0.5; a += 0.75) sq(f, a, 0.38, false);
  }
}

// ---------- 日式團地公寓、町家風一戶建：跟 map.js 同一套畫法，只是改成無外框的方塊明暗 ----------
function voxApt(c, b, lights) { drawApt(c, b, lights, true); }
function voxHouse(c, b, lights) { drawHouse(c, b, lights, true); }
// ---------- 三民高中（日本高校風）：跟 map.js 同一套畫法，只是改成無外框的方塊明暗 ----------
function voxSchool(c, b, lights) { drawSchool(c, b, lights, true); }
function voxFlag(c, b, lights) {
  if (lights) return;
  const x = (b.x0 + b.x1) / 2, y = (b.y0 + b.y1) / 2;
  vb(c, x - 0.04, y - 0.04, 0.08, 0.08, 0, 90, '#c9cfd4');
  vb(c, x + 0.04, y - 0.02, 0.8, 0.04, 70, 16, '#5d8fd0');
}

// ---------- 湧蓮寺：紅色底座抬高，正殿三重簷＋八角塔樓（參考廟宇模型圖），底座前水池假山與噴水龍 ----------
const TEMPLE_ROOF = '#e08a4a';
function voxRidge(c, x0, y0, x1, y1, z) {                // 屋脊與兩端翹起的燕尾（金色方塊）
  const along = x1 - x0 >= y1 - y0;
  if (along) { const cy = (y0 + y1) / 2; vb(c, x0, cy - 0.1, x1 - x0, 0.2, z, 3, '#e9c46a'); [x0, x1 - 0.25].forEach(x => vb(c, x, cy - 0.12, 0.25, 0.24, z + 3, 6, '#e9c46a')); }
  else { const cx = (x0 + x1) / 2; vb(c, cx - 0.1, y0, 0.2, y1 - y0, z, 3, '#e9c46a'); [y0, y1 - 0.25].forEach(y => vb(c, cx - 0.12, y, 0.24, 0.25, z + 3, 6, '#e9c46a')); }
}
// 廟宇屋頂配色（參考使用者給的廟宇模型圖）：金黃瓦、桃紅簷口、藍色簷下、淺金屋脊
const TPL = { roof: '#f4b223', fascia: '#e0409a', under: '#2f63b8', ridge: '#ffd75e', red: '#c8402f', pillar: '#9e2b20', white: '#f4f1ea' };
// 簷口曲線：兩端（屋角）上翹、中間微垂；回傳二次曲線的起點、控制點、終點
function eaveCurve(s, m, e) { return { s, k: { x: 2 * m.x - (s.x + e.x) / 2, y: 2 * m.y - (s.y + e.y) / 2 }, e }; }
function eaveBands(c, mk) { // 簷下兩道色帶：桃紅、藍
  [[0, -2.5, TPL.fascia], [-2.5, -5, TPL.under]].forEach(([a0, a1, col]) => {
    const a = mk(a0), b = mk(a1);
    c.beginPath(); c.moveTo(a.s.x, a.s.y); c.quadraticCurveTo(a.k.x, a.k.y, a.e.x, a.e.y); c.lineTo(b.e.x, b.e.y); c.quadraticCurveTo(b.k.x, b.k.y, b.s.x, b.s.y); c.closePath(); fs(c, col, null);
  });
}
function gourdTop(c, p) { ell(c, p.x, p.y - 3, 3.2, 3.2); fs(c, '#f2bf2e', null); ell(c, p.x, p.y - 8, 2.2, 2.2); fs(c, '#f6cc40', null); c.fillStyle = '#f2bf2e'; c.fillRect(p.x - 0.6, p.y - 13, 1.2, 3); }
// 長方形歇山頂：四角上翹，只畫看得到的前坡＋右坡，回傳屋脊高度
function sweptRoof(c, x, y, w, d, z, o, h, lift, col = TPL.roof, gourd) {
  const x0 = x - o, x1 = x + w + o, y0 = y - o, y1 = y + d + o, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, zt = z + h;
  const P = (a, b, zz) => U(iso(a, b), zz), long = w >= d, half = Math.min(x1 - x0, y1 - y0) / 2;
  const A = long ? [x0 + half, cy] : [cx, y0 + half], B = long ? [x1 - half, cy] : [cx, y1 - half];
  const side = (p0, p1, mid, ridge, fill, back) => {
    const mk = dz => eaveCurve(P(...p0, z + lift + dz), P(...mid, z - lift * 0.2 + dz), P(...p1, z + lift + dz));
    if (!back) eaveBands(c, mk);
    const a = mk(0); c.beginPath(); c.moveTo(a.s.x, a.s.y); c.quadraticCurveTo(a.k.x, a.k.y, a.e.x, a.e.y);
    ridge.forEach(r => { const q = P(r[0], r[1], zt); c.lineTo(q.x, q.y); }); c.closePath(); fs(c, fill, null);
  };
  side([x1, y0], [x0, y0], [cx, y0], long ? [A, B] : [A], shade(col, 10), true);      // 後坡、左坡也畫，屋頂才會整個蓋住下面的牆
  side([x0, y0], [x0, y1], [x0, cy], long ? [A] : [B, A], shade(col, 4), true);
  side([x0, y1], [x1, y1], [cx, y1], long ? [B, A] : [B], col);
  side([x1, y1], [x1, y0], [x1, cy], long ? [B] : [A, B], shade(col, -30));
  if (long) { // 屋脊：粗金色脊
    poly(c, [P(A[0], A[1], zt), P(B[0], B[1], zt), P(B[0], B[1], zt + 4), P(A[0], A[1], zt + 4)], TPL.ridge, null);
    gourdTop(c, P(cx, cy, zt + 4));
  } else if (gourd) gourdTop(c, P(cx, cy, zt));
  return zt;
}
// 紅色樓層：紅牆、正面一排紅柱、底部白色欄杆
function templeStorey(c, x, y, w, d, z, h, rail) {
  if (rail) vb(c, x - 0.1, y - 0.1, w + 0.2, d + 0.2, z, 3, TPL.white); // 欄杆先畫，牆才不會被欄杆頂面蓋住
  vb(c, x, y, w, d, z, h, TPL.red);
  const n = Math.max(2, Math.round(w / 0.7));
  for (let i = 0; i <= n; i++) faceY(c, y + d + 0.01, x + w * i / n - 0.06, x + w * i / n + 0.06, z, z + h, TPL.pillar);
  faceX(c, x + w + 0.01, y + d - 0.12, y + d, z, z + h, TPL.pillar);
  if (rail) {
    faceY(c, y + d + 0.1, x - 0.1, x + w + 0.1, z, z + 3, '#e4ded2'); faceX(c, x + w + 0.1, y - 0.1, y + d + 0.1, z, z + 3, '#d6d0c4');
    for (let i = 0; i < n; i++) { const x0 = x + w * (i + 0.3) / n, x1 = x + w * (i + 0.7) / n; faceY(c, y + d + 0.015, x0, x1, z + h * 0.3, z + h * 0.75, '#e8b84a'); faceY(c, y + d + 0.02, x0 + 0.05, x1 - 0.05, z + h * 0.36, z + h * 0.69, '#7a2a1a'); }
  }
}
// ---------- 八角形：牆身、陽台、八角翹簷 ----------
const OCT_A = i => i * Math.PI / 4 + Math.PI / 8; // 八個角的方位
function octTop(c, cx, cy, r, z, col) { poly(c, [0, 1, 2, 3, 4, 5, 6, 7].map(i => U(iso(cx + r * Math.cos(OCT_A(i)), cy + r * Math.sin(OCT_A(i))), z)), col, null); }
// 看得到的三面（朝 +x、+x+y、+y）；win＝畫金框格窗
function octSides(c, cx, cy, r, z, h, col, win) {
  [0, Math.PI / 2, Math.PI / 4].forEach(t => {
    const q = (a, rr, zz) => U(iso(cx + rr * Math.cos(a), cy + rr * Math.sin(a)), zz);
    const a0 = t - Math.PI / 8, a1 = t + Math.PI / 8;
    poly(c, [q(a0, r, z), q(a1, r, z), q(a1, r, z + h), q(a0, r, z + h)], t === 0 ? shade(col, -18) : t === Math.PI / 4 ? shade(col, -8) : col, null);
    if (win) {
      const b0 = a0 + (a1 - a0) * 0.22, b1 = a1 - (a1 - a0) * 0.22, rr = r + 0.005;
      poly(c, [q(b0, rr, z + h * 0.18), q(b1, rr, z + h * 0.18), q(b1, rr, z + h * 0.82), q(b0, rr, z + h * 0.82)], '#e8b84a', null);
      const e0 = a0 + (a1 - a0) * 0.3, e1 = a1 - (a1 - a0) * 0.3;
      poly(c, [q(e0, rr, z + h * 0.26), q(e1, rr, z + h * 0.26), q(e1, rr, z + h * 0.74), q(e0, rr, z + h * 0.74)], '#7a2a1a', null);
    }
  });
}
// 白色陽台地板
function octBalcony(c, cx, cy, r, z) { octSides(c, cx, cy, r, z - 2, 2, '#d9d4c7'); octTop(c, cx, cy, r, z, '#efe9dc'); }
// 陽台前面三面的白欄杆（扶手＋一根根欄杆柱）
function octRail(c, cx, cy, r, z) {
  [0, Math.PI / 2, Math.PI / 4].forEach(t => {
    const q = (a, zz) => U(iso(cx + r * Math.cos(a), cy + r * Math.sin(a)), zz), a0 = t - Math.PI / 8, a1 = t + Math.PI / 8;
    poly(c, [q(a0, z + 3), q(a1, z + 3), q(a1, z + 5), q(a0, z + 5)], TPL.white, null);
    for (let k = 0; k <= 4; k++) { const a = a0 + (a1 - a0) * k / 4, b = a + (a1 - a0) * 0.06; poly(c, [q(a, z), q(b, z), q(b, z + 3), q(a, z + 3)], TPL.white, null); }
  });
}
// 八角翹簷：八個斜面由後往前畫，前面的斜面先畫簷下色帶；八個角上翹＋頂端金葫蘆
function octRoofV(c, cx, cy, r, z, h, lift, col = TPL.roof, gourd = true) { // 名稱避開 map.js 的 octRoof
  const pt = (a, rr, zz) => U(iso(cx + rr * Math.cos(a), cy + rr * Math.sin(a)), zz), apex = U(iso(cx, cy), z + h);
  const faces = [0, 1, 2, 3, 4, 5, 6, 7].map(i => ({ i, t: (i + 1) * Math.PI / 4 })).sort((a, b) => (Math.cos(a.t) + Math.sin(a.t)) - (Math.cos(b.t) + Math.sin(b.t)));
  faces.forEach(({ i, t }) => {
    const a0 = OCT_A(i), a1 = OCT_A(i + 1), mk = dz => eaveCurve(pt(a0, r, z + lift + dz), pt(t, r * Math.cos(Math.PI / 8), z - lift * 0.2 + dz), pt(a1, r, z + lift + dz));
    if (Math.cos(t) + Math.sin(t) > -0.1) eaveBands(c, mk);
    const e = mk(0); c.beginPath(); c.moveTo(e.s.x, e.s.y); c.quadraticCurveTo(e.k.x, e.k.y, e.e.x, e.e.y); c.lineTo(apex.x, apex.y); c.closePath();
    fs(c, shade(col, Math.round(-12 - 16 * Math.cos(t) + 6 * Math.sin(t))), null);
  });
  if (gourd) gourdTop(c, apex);
  return z + h;
}
// 八角塔樓（鐘鼓樓）：兩層樓、兩層八角翹簷
function voxOctTower(c, cx, cy, P) {
  octSides(c, cx, cy, 0.72, P, 24, TPL.red, true);
  octRoofV(c, cx, cy, 1.0, P + 24, 10, 5);
  octBalcony(c, cx, cy, 0.7, P + 30);
  octSides(c, cx, cy, 0.5, P + 30, 17, TPL.red, true);
  octRail(c, cx, cy, 0.7, P + 30);
  octRoofV(c, cx, cy, 0.82, P + 47, 15, 5);
}
// 湧蓮寺：紅色底座抬高一層樓（頂上白欄杆），上面是三重簷正殿＋前方兩角八角塔樓；底座正前方水池假山噴水龍，兩側白石樓梯
const TEMPLE_P = 26; // 底座高度
function voxTempleAt(c, b, lights) {
  const P = TEMPLE_P, mh = { x: 38.6, y: 19.3, w: 3.2, d: 3.1 }, fy = mh.y + mh.d;
  if (lights) {
    [0.12, 0.88].forEach(t => { const p = U(iso(mh.x + mh.w * t, fy + 0.15), P + 22); glow(c, p.x, p.y, 18, '255,90,60', 0.9); });
    const s = U(iso(mh.x + mh.w / 2, fy + 0.1), P + 27); glow(c, s.x, s.y, 22, '255,60,50', 0.8);
    return;
  }
  // 底座：紅牆、白色勒腳、金框窗、正面中間的洞窟
  vb(c, 36.8, 18.4, 6.8, 4.8, 0, P, TPL.red);
  poly(c, [U(iso(36.8, 18.4), P), U(iso(43.6, 18.4), P), U(iso(43.6, 23.2), P), U(iso(36.8, 23.2), P)], '#ece6da', null); // 頂上的露台地坪
  faceY(c, 23.21, 36.8, 43.6, 0, 4, '#e9e3d6'); faceX(c, 43.61, 18.4, 23.2, 0, 4, '#e9e3d6');
  for (let y = 18.9; y < 22.8; y += 0.95) { faceX(c, 43.62, y, y + 0.45, 9, 20, '#e8b84a'); faceX(c, 43.63, y + 0.07, y + 0.38, 11, 18, '#7a2a1a'); }
  faceY(c, 23.21, 39.3, 41.1, 3, 20, '#4a3a30');
  voxOctTower(c, 37.75, 22.2, P);
  // 正殿：三層樓、三重簷，正面大門、金框窗、黑底金字匾額、燈籠
  templeStorey(c, mh.x, mh.y, mh.w, mh.d, P, 40, false);
  faceY(c, fy + 0.02, mh.x + 1.1, mh.x + 2.1, P, P + 16, '#3b2a20');
  [mh.x + 0.35, mh.x + 2.45].forEach(x => { faceY(c, fy + 0.02, x, x + 0.4, P + 5, P + 15, '#e8b84a'); faceY(c, fy + 0.03, x + 0.07, x + 0.33, P + 6.5, P + 13.5, '#7a2a1a'); });
  vb(c, mh.x + 0.75, fy, 1.7, 0.08, P + 19, 8, '#1f1a17');
  const tp = U(iso(mh.x + mh.w / 2, fy + 0.09), P + 23);
  c.save(); c.translate(tp.x, tp.y); c.transform(1, 0.5, 0, 1, 0, 0); text(c, '湧蓮寺', 0, 0, 8, '#ffd24a', null); c.restore();
  [0.12, 0.88].forEach(t => vb(c, mh.x + mh.w * t - 0.1, fy + 0.05, 0.2, 0.2, P + 18, 6, '#e8302a'));
  let z = sweptRoof(c, mh.x, mh.y, mh.w, mh.d, P + 40, 0.28, 11, 6);
  templeStorey(c, mh.x + 0.5, mh.y + 0.5, mh.w - 1, mh.d - 1, z - 6, 32, true);
  z = sweptRoof(c, mh.x + 0.5, mh.y + 0.5, mh.w - 1, mh.d - 1, z + 26, 0.26, 10, 6);
  templeStorey(c, mh.x + 0.95, mh.y + 0.9, mh.w - 1.9, mh.d - 1.8, z - 5, 25, true);
  sweptRoof(c, mh.x + 0.95, mh.y + 0.9, mh.w - 1.9, mh.d - 1.8, z + 20, 0.25, 13, 6);
  voxOctTower(c, 42.65, 22.2, P);
  // 底座頂上的白色欄杆（前緣＋右緣）
  const rail = (x0, y0, x1, y1) => {
    vb(c, x0, y0, Math.max(0.08, x1 - x0), Math.max(0.08, y1 - y0), P + 4, 2, TPL.white);
    const n = Math.round(Math.max(x1 - x0, y1 - y0) / 0.4);
    for (let k = 0; k <= n; k++) vb(c, x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n, 0.08, 0.08, P, 6, TPL.white);
  };
  rail(37.8, 23.08, 42.6, 23.08); rail(43.48, 18.4, 43.48, 23.1);
  // 兩座白石樓梯：從地面往後一階一階爬上底座
  [36.8, 42.6].forEach(x => {
    for (let i = 0; i < 8; i++) vb(c, x, 23.2 + i * 0.425, 1, 0.425, 0, (8 - i) * P / 8, i % 2 ? '#e2ddd2' : '#eeeae2');
    [x + 0.03, x + 0.97].forEach(xe => poly(c, [U(iso(xe, 26.6), 4), U(iso(xe, 23.2), P + 0.5), U(iso(xe, 23.2), P + 5), U(iso(xe, 26.6), 8.5)], TPL.white, null));
  });
  voxDragonPond(c, 40.2, 24.45);
  vb(c, 37.8, 26.15, 4.8, 0.06, 10, 2, TPL.white);
  for (let x = 37.8; x <= 42.61; x += 0.4) vb(c, x, 26.15, 0.07, 0.07, 0, 12, TPL.white);
}
function voxDragonPond(c, cx, cy) {
  const W = 1.7, D = 1.25;
  vb(c, cx - W, cy - D, 2 * W, 2 * D, 0, 3, '#c9c2b2');                                 // 池緣
  rectPoly(c, cx - W + 0.2, cy - D + 0.2, cx + W - 0.2, cy + D - 0.2, '#7cc4f0');       // 水面（低一點的感覺用顏色表示）
  [[0.4, 0.3], [-0.7, 0.5], [0.9, -0.3]].forEach(([dx, dy]) => rectPoly(c, cx + dx, cy + dy, cx + dx + 0.25, cy + dy + 0.08, '#b9e2f7'));
  // 假山：灰色方塊一層層疊起來
  [[-0.9, -0.9, 0.9, 0.7, 0, 10], [-0.2, -0.9, 0.8, 0.6, 0, 14], [-0.6, -0.7, 0.7, 0.5, 10, 10], [-0.3, -0.8, 0.5, 0.4, 20, 8]].forEach(([dx, dy, w, d, z, h]) => vb(c, cx + dx, cy + dy, w, d, z, h, '#a7a299'));
  vb(c, cx - 1.1, cy - 0.9, 0.3, 0.3, 4, 6, '#6fbf73'); vb(c, cx + 0.5, cy - 0.85, 0.3, 0.3, 10, 6, '#6fbf73');
  // 方塊龍：身體是一串綠色方塊往上盤，頭朝前、往下噴水
  const body = [[-0.4, -0.6, 28], [-0.2, -0.6, 32], [0, -0.55, 35], [0.15, -0.45, 36]];
  body.forEach(([dx, dy, z]) => vb(c, cx + dx - 0.12, cy + dy - 0.12, 0.24, 0.24, z, 5, '#3fa37a'));
  vb(c, cx + 0.2, cy - 0.35, 0.34, 0.3, 36, 8, '#4fbf8c');                              // 頭
  vb(c, cx + 0.22, cy - 0.33, 0.06, 0.06, 44, 5, '#f2c94c'); vb(c, cx + 0.42, cy - 0.33, 0.06, 0.06, 44, 5, '#f2c94c'); // 角
  faceY(c, cy - 0.05 + 0.001, cx + 0.26, cx + 0.31, 40, 42, '#1d1d24'); faceY(c, cy - 0.05 + 0.001, cx + 0.42, cx + 0.47, 40, 42, '#1d1d24'); // 豆豆眼
  faceY(c, cy - 0.049, cx + 0.32, cx + 0.44, 37, 39.5, '#1d1d24');                     // 嘴巴
  // 水柱：從嘴巴往臉朝的方向（+y）噴出一道弧線，落在龍前方的池水裡
  const m = U(iso(cx + 0.38, cy - 0.05), 38), k = U(iso(cx + 0.38, cy + 0.35), 46), w = iso(cx + 0.38, cy + 0.8);
  [[3.2, 'rgba(190,233,255,.95)'], [1.2, '#ffffff']].forEach(([lw, col]) => { c.beginPath(); c.moveTo(m.x, m.y); c.quadraticCurveTo(k.x, k.y, w.x, w.y - 1); fs(c, null, col, lw); });
  rectPoly(c, cx + 0.2, cy + 0.68, cx + 0.56, cy + 0.92, '#b9e2f7');                     // 落水處的漣漪
  [[-5, -3], [4, -4], [0, -6], [6, -1], [-6, 0]].forEach(([dx, dy]) => { c.fillStyle = '#ffffff'; c.fillRect(w.x + dx - 1, w.y + dy - 1, 2, 2); });
}
function voxTemple(c, b, lights) { const o = iso(b.dx, b.dy); c.save(); c.translate(o.x, o.y); voxTempleAt(c, b, lights); c.restore(); }

// ---------- 福安宮：紅色廟身、階梯瓦頂、紅雨遮與方塊燈籠、黃色招牌、三扇宮門、金爐、機車 ----------
// 金爐：八角三層塔（白牆紅簷），頂上一個大金葫蘆（圓球疊成、有口）
function bigGourd(c, p) {
  const ball = (y, r, col, hi) => { ell(c, p.x, p.y - y, r, r); fs(c, col, null); ell(c, p.x - r * 0.35, p.y - y - r * 0.35, r * 0.35, r * 0.3); fs(c, hi, null); };
  ball(9, 10, '#e9b322', '#ffe48a');                                        // 下面的大肚
  c.fillStyle = '#d9a21c'; c.fillRect(p.x - 3, p.y - 21, 6, 4);              // 腰
  ball(26, 7, '#f2bf2e', '#ffe9a0');                                        // 上面的小肚
  c.fillStyle = '#e8b33a'; c.fillRect(p.x - 2.2, p.y - 37, 4.4, 5);          // 頸
  ell(c, p.x, p.y - 37, 3.2, 1.6); fs(c, '#f6cc40', null);                  // 葫蘆口
  ell(c, p.x, p.y - 37, 2, 0.9); fs(c, '#6a4508', null);
}
function voxJinlu(c, cx, cy) {
  octSides(c, cx, cy, 0.62, 0, 5, '#e9c46a'); octTop(c, cx, cy, 0.62, 5, '#f2d27a');               // 金色台座
  octSides(c, cx, cy, 0.46, 5, 22, '#ffffff');
  const fy = cy + 0.46 * Math.cos(Math.PI / 8) + 0.01;
  faceY(c, fy, cx - 0.16, cx + 0.16, 8, 19, '#c0392b'); faceY(c, fy + 0.002, cx - 0.1, cx + 0.1, 9, 16, '#ffb020'); // 火口
  octRoofV(c, cx, cy, 0.72, 27, 6, 3, '#d9433a', false);
  octSides(c, cx, cy, 0.34, 30, 13, '#ffffff');
  octRoofV(c, cx, cy, 0.56, 43, 5, 3, '#d9433a', false);
  octSides(c, cx, cy, 0.24, 46, 9, '#ffffff');
  octRoofV(c, cx, cy, 0.42, 55, 6, 3, '#d9433a', false);
  bigGourd(c, U(iso(cx, cy), 60));
}
// 福安宮：紅色宮身、三扇宮門、兩重翹簷、前面雨遮掛一排圓燈籠、黃色招牌，左前方是金爐
const FUAN_ROOF = '#e0702a';
function voxFuanAt(c, b, lights) {
  const x0 = 7.4, x1 = 12.6, y0 = -12.4, yf = -9.2, ye = -8.8;
  const lan = Array.from({ length: 12 }, (_, k) => x0 + (k + 0.5) * (x1 - x0) / 12);
  if (lights) {
    lan.forEach(x => { const p = U(iso(x, ye), 36); glow(c, p.x, p.y, 12, '255,80,50', 0.85); });
    const g = U(iso(6.15, -8.15), 14); glow(c, g.x, g.y, 18, '255,140,40', 0.9);
    return;
  }
  poly(c, [iso(5.3, -12.8), iso(12.8, -12.8), iso(12.8, -7.1), iso(5.3, -7.1)], '#d6cfc2', null);
  vb(c, x0, y0, x1 - x0, yf - y0, 0, 40, TPL.red);
  for (let i = 0; i <= 6; i++) faceY(c, yf + 0.004, x0 + (x1 - x0) * i / 6 - 0.07, x0 + (x1 - x0) * i / 6 + 0.07, 0, 40, TPL.pillar);
  // 三扇宮門＋門楣
  [[9.3, 10.7, 28], [7.85, 8.85, 21], [11.15, 12.15, 21]].forEach(([a, bb, h]) => {
    faceY(c, yf + 0.005, a - 0.1, bb + 0.1, 0, h + 3, '#8e1f18');
    faceY(c, yf + 0.01, a, bb, 1, h, '#e2554f');
    faceY(c, yf + 0.012, (a + bb) / 2 - 0.02, (a + bb) / 2 + 0.02, 1, h, '#8e1f18');
    for (let r = 0; r < 3; r++) [0.3, 0.7].forEach(t => faceY(c, yf + 0.014, a + (bb - a) * t - 0.03, a + (bb - a) * t + 0.03, 6 + r * (h - 10) / 2, 8 + r * (h - 10) / 2, '#ffd24a'));
  });
  faceY(c, yf + 0.01, 9.1, 10.9, 32, 35, '#1d1d24');
  // 兩重翹簷：下簷蓋整座宮身，上面一小段紅牆再一層簷
  let z = sweptRoof(c, x0, y0, x1 - x0, yf - y0, 40, 0.35, 10, 6, FUAN_ROOF);
  templeStorey(c, x0 + 1.1, y0 + 0.7, x1 - x0 - 2.2, yf - y0 - 1.4, z - 6, 14, false);
  sweptRoof(c, x0 + 1.1, y0 + 0.7, x1 - x0 - 2.2, yf - y0 - 1.4, z + 8, 0.3, 11, 6, FUAN_ROOF);
  // 雨遮＋柱子＋圓燈籠
  vb(c, x0, yf, x1 - x0, ye - yf, 40, 4, TPL.red);
  faceY(c, ye + 0.002, x0, x1, 40, 41.5, '#ffd24a');
  [x0 + 0.05, x1 - 0.15].forEach(x => vb(c, x, ye - 0.1, 0.1, 0.1, 0, 40, TPL.pillar));
  lan.forEach(x => { const p = U(iso(x, ye), 35.5); c.fillStyle = '#ffd24a'; c.fillRect(p.x - 2, p.y - 5, 4, 1.5); ell(c, p.x, p.y, 3.2, 3.8); fs(c, '#e8302a', null); ell(c, p.x - 1, p.y - 1.2, 1.1, 1.3); fs(c, '#ff7a6a', null); });
  // 黃色招牌
  vb(c, 8.4, ye, 3.2, 0.08, 46, 16, '#f6d33c');
  const tp = U(iso(10, ye + 0.08), 54);
  c.save(); c.translate(tp.x, tp.y); c.transform(1, 0.5, 0, 1, 0, 0); text(c, '福 安 宮', 0, 0, 11, '#c0392b', null); c.restore();
  voxJinlu(c, 6.15, -8.65);
  // 機車
  [[11.2, '#f0716c'], [11.8, '#7cc4f0'], [12.35, '#ffffff']].forEach(([x, col]) => { vb(c, x - 0.15, -7.95, 0.3, 0.12, 2, 6, col); vb(c, x - 0.18, -7.95, 0.08, 0.12, 0, 3, '#3a3d45'); vb(c, x + 0.1, -7.95, 0.08, 0.12, 0, 3, '#3a3d45'); });
}
function voxFuan(c, b, lights) { const o = iso(b.dx, b.dy); c.save(); c.translate(o.x, o.y); voxFuanAt(c, b, lights); c.restore(); }

// ---------- 方塊樹：小方塊堆成的圓樹冠（上亮下暗、雜色葉點）、根部外擴的樹幹與分枝 ----------
// v：0 圓闊葉樹、1 金黃色銀杏（下寬上窄的圓錐樹冠）、2 開小粉花的樹；同一個 v 每次畫出來都一樣（用固定亂數）
const VOX_LEAF = [['#3f8a47', '#4f9e52', '#62b35e', '#7cc672', '#9bd88a'], ['#c4840f', '#d99d1c', '#e9b52b', '#f4cb42', '#fbe07a'],['#3f8a47', '#52a052', '#68b660', '#82c873', '#a2db8e']];
function voxTree(c, x, y, s = 1, v = 0) {
  const p = iso(x + 0.5, y + 0.5), cx = x + 0.5, cy = y + 0.5;
  c.fillStyle = 'rgba(40,80,40,.2)'; ell(c, p.x + 4 * s, p.y + 2 * s, 22 * s, 9 * s); c.fill();
  voxTreeCells(s, v).forEach(b => { if (b.vis2d) vb(c, cx + b.x, cy + b.y, b.w, b.d, b.z, b.h, b.col); });
}
// 方塊樹的所有方塊（2D 與 3D 共用，長得才會一樣）：x, y 是相對樹中心的格子座標（方塊的最小角）、w, d 格寬，z, h 是像素高；
// vis2d＝2D 斜角看得到要畫的；3D 從背面也看得到，所以 2D 被前、右、上擋住的方塊也一起回傳（依高度上色，不動到 2D 的亂數順序）
function voxTreeCells(s = 1, v = 0) {
  const u = 0.11 * s, hz = u * 42, out = []; // 一個葉方塊：u 格寬、hz 像素高（看起來接近正方體）
  let seed = 7 + v * 131; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const add = (x, y, w, d, z, h, col, vis2d = true) => out.push({ x, y, w, d, z, h, col, vis2d });
  // 樹幹：根部外擴兩塊、主幹、一根往旁邊伸的分枝
  add(-0.1 * s, -0.1 * s, 0.2 * s, 0.2 * s, 0, 4 * s, '#8a5f39');
  add(-0.065 * s, -0.065 * s, 0.13 * s, 0.13 * s, 0, (v === 1 ? 34 : 28) * s, '#a5764a');
  add(0.05 * s, -0.03 * s, 0.14 * s, 0.06 * s, 22 * s, 4 * s, '#a5764a');
  // 樹冠：橢球（v=1 銀杏是由大到小疊三團）裡的格子，邊緣用亂數咬掉一些做出葉叢的凹凸
  const blobs = v === 1 ? [[0, 0, 34, 0.5, 14], [0, 0, 52, 0.4, 13], [0, 0, 68, 0.26, 11]] :[[0, 0, 46, 0.56, 21], [0.18, -0.12, 40, 0.3, 13], [-0.16, 0.16, 38, 0.3, 12]];
  const cells = new Map(), n = Math.ceil(0.7 * s / u);
  blobs.forEach(([bx, by, bz, R, Rz]) => {
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (let k = -n; k <= 2 * n; k++) {
      const wx = (i + 0.5) * u, wy = (j + 0.5) * u, wz = (k + 0.5) * hz;
      const d = ((wx - bx * s) / (R * s)) ** 2 + ((wy - by * s) / (R * s)) ** 2 + ((wz - bz * s) / (Rz * s)) ** 2;
      if (d < 1) cells.set(i + ',' + j + ',' + k, [i, j, k, d]);
    }
  });
  const kept = [...cells.values()].filter(([i, j, k, d]) => d < 0.72 || rnd() > (d - 0.72) * 2.6); // 外圈隨機缺塊
  const keptSet = new Set(kept.map(([i, j, k]) => i + ',' + j + ',' + k)); // 用咬完剩下的方塊判斷遮擋，缺口後面的方塊才會畫出來（不會看起來空心）
  const hid = ([i, j, k]) => keptSet.has((i + 1) + ',' + j + ',' + k) && keptSet.has(i + ',' + (j + 1) + ',' + k) && keptSet.has(i + ',' + j + ',' + (k + 1)); // 被前、右、上都蓋住，2D 看不到
  const list = kept.filter(q => !hid(q));
  let zmin = Infinity, zmax = -Infinity; list.forEach(([, , k]) => { zmin = Math.min(zmin, k); zmax = Math.max(zmax, k); });
  const pal = VOX_LEAF[v % VOX_LEAF.length], tone = t => pal[Math.max(0, Math.min(4, Math.floor(t * 4.2 + 0.4)))];
  list.sort((a, b) => (a[0] + a[1]) - (b[0] + b[1]) || a[2] - b[2]).forEach(([i, j, k]) => {
    const t = (k - zmin) / Math.max(1, zmax - zmin) - (i + j) * 0.04 + (rnd() - 0.5) * 0.35; // 越高、越左上越亮，加一點雜色
    let col = tone(t);
    if (v === 2 && k > zmin + 2 && rnd() < 0.14) col = rnd() < 0.6 ? '#f6a6c1' : '#fff3f6'; // 粉紅、白色小花
    add(i * u, j * u, u, u, k * hz, hz, col);
  });
  // 3D 才畫的內層方塊：2D 看不到的也全部補上（3D 可以從各個方向看）
  kept.filter(hid).forEach(([i, j, k]) => add(i * u, j * u, u, u, k * hz, hz, tone((k - zmin) / Math.max(1, zmax - zmin) - (i + j) * 0.04), false));
  return out;
}

// ---------- 店面：厚牆、矮牆、桌椅、廚房設備、裝潢、招牌、路燈 ----------
const VOX_WOOD = '#e0b07a', VOX_WOOD_TOP = '#f3d9a8';
// 牆：有厚度的方塊牆，牆頂一條淺色收邊（取代原本的棕色粗線）
function voxWalls(c, WC) {
  const cap = '#efe2c8';
  box(c, -0.2, 0, 0.2, H, 0, WALL_H, { top: cap, left: shade(WC[0], -10), right: WC[0], stroke: null });
  box(c, -0.2, -0.2, 0.2, 0.2, 0, WALL_H, { top: cap, left: shade(WC[2], -14), right: shade(WC[0], -6), stroke: null });
  box(c, 0, -0.2, W, 0.2, 0, WALL_H, { top: cap, left: WC[2], right: shade(WC[2], -10), stroke: null });
  wallRect(c, wl, 0, H, 0, 40, WC[1], null);
  wallRect(c, wr, 0, W, 0, 40, WC[3], null);
  c.strokeStyle = 'rgba(80,120,120,.18)'; c.lineWidth = 1;   // 牆磚縫
  for (let t = 0.5; t < H; t += 0.5) { const a = wl(t, 0), b = wl(t, 40); c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); }
  for (let t = 0.5; t < W; t += 0.5) { const a = wr(t, 0), b = wr(t, 40); c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); }
  wallRect(c, wl, 0, H, 40, 43, shade(WC[1], -18), null); wallRect(c, wr, 0, W, 40, 43, shade(WC[3], -18), null);
}
function voxLowWall(c, x, y, front) {
  if (front) vb(c, x, y - 0.14, 1, 0.14, 0, 16, '#f7f0dc');
  else vb(c, x - 0.14, y, 0.14, 1, 0, 16, '#efe5cf');
}
// 有描邊的方塊（桌椅用，才不會跟地板混在一起）
function vbo(c, x, y, w, d, z, h, col) { box(c, x, y, w, d, z, h, { top: vShade(col, 'T'), left: vShade(col, 'L'), right: vShade(col, 'R'), stroke: INK }); }
function voxTable(c, i) {
  const [tx, ty] = TABLE_SLOTS[i];
  // 桌椅都縮小到 85%（以格子中心為準），跟縮小後的人物比例一致
  [[0.2, 0.23], [0.71, 0.23], [0.2, 0.69], [0.71, 0.69]].forEach(([a, b]) => vbo(c, tx + a, ty + b, 0.085, 0.085, 0, 22, VOX_WOOD));
  vbo(c, tx + 0.126, ty + 0.16, 0.748, 0.68, 22, 4, VOX_WOOD_TOP);
}
function voxChairSeat(c, x, y) {
  [[0.31, 0.31], [0.63, 0.31], [0.31, 0.63], [0.63, 0.63]].forEach(([a, b]) => vbo(c, x + a, y + b, 0.06, 0.06, 0, 12, VOX_WOOD));
  vbo(c, x + 0.2875, y + 0.2875, 0.425, 0.425, 12, 3.4, VOX_WOOD_TOP);
}
function voxChairBack(c, x, y, side) { vbo(c, x + (side === 'L' ? 0.29 : 0.67), y + 0.2875, 0.07, 0.425, 15.4, 19, VOX_WOOD); }
// 廚房設備：圓鍋改成方塊（飯桶、蒸籠維持原本的圓形畫法）；回傳 true 表示已經畫好
function voxAppliance(c, p, food) {
  const i = p.idx;
  switch (p.kind) {
    case 'pot': case 'boiler':
      vb(c, i + 0.2, 0.15, 0.6, 0.55, 34, 18, '#c9d1d8');
      rectPoly(c, i + 0.27, 0.22, i + 0.73, 0.63, '#8d99a3');
      poly(c, [U(iso(i + 0.3, 0.25), 52), U(iso(i + 0.7, 0.25), 52), U(iso(i + 0.7, 0.6), 52), U(iso(i + 0.3, 0.6), 52)], p.kind === 'pot' || food ? '#f5e6be' : '#b7c2ca', null);
      if (p.kind === 'boiler') [[0.32, 0.3], [0.62, 0.45]].forEach(([a, b]) => vb(c, i + a, b, 0.06, 0.06, 50, 16, '#a5764a'));
      return true;
  }
  return false;
}
// 地上裝潢：盆栽、大盆栽、招財貓改成方塊（其他沿用原本畫法）
function voxDecor(c, d, T) {
  const [x, y] = decorTile(d);
  if (d.id === 'plant' || d.id === 'bigplant') {
    const big = d.id === 'bigplant';
    vb(c, x + 0.32, y + 0.32, 0.36, 0.36, 0, big ? 18 : 12, '#d0805a');
    vb(c, x + 0.24, y + 0.24, 0.52, 0.52, big ? 18 : 12, big ? 18 : 12, '#6fbf73');
    vb(c, x + 0.32, y + 0.32, 0.36, 0.36, big ? 36 : 24, big ? 14 : 9, '#86cf82');
    if (big) vb(c, x + 0.4, y + 0.4, 0.2, 0.2, 50, 10, '#9fdc8f');
    return true;
  }
  if (d.id === 'neko') {
    vb(c, x + 0.25, y + 0.25, 0.5, 0.5, 0, 10, '#d9534f');
    vb(c, x + 0.32, y + 0.32, 0.36, 0.36, 10, 14, '#fffaf2');                  // 身體
    vb(c, x + 0.3, y + 0.3, 0.4, 0.4, 24, 13, '#fffaf2');                      // 頭
    [0.3, 0.6].forEach(a => vb(c, x + a, y + 0.32, 0.1, 0.1, 37, 5, '#fffaf2')); // 耳朵
    faceY(c, y + 0.701, x + 0.38, x + 0.42, 30, 32.5, '#1d1d24'); faceY(c, y + 0.701, x + 0.58, x + 0.62, 30, 32.5, '#1d1d24');
    faceY(c, y + 0.681, x + 0.42, x + 0.58, 18, 21, '#e9c46a');                 // 鈴鐺
    const wave = Math.sin(T * 5) * 3;
    vb(c, x + 0.62, y + 0.4, 0.1, 0.1, 30 + wave, 8, '#fffaf2');                // 招手
    return true;
  }
  return false;
}
function voxLamp(c, x) {
  const y = WALK_Y + 1.02;
  vb(c, x + 0.47, y, 0.06, 0.06, 0, 62, '#6b7380');
  vb(c, x + 0.36, y - 0.06, 0.28, 0.2, 62, 5, '#4a525e');
  poly(c, [U(iso(x + 0.4, y - 0.02), 61.9), U(iso(x + 0.6, y - 0.02), 61.9), U(iso(x + 0.6, y + 0.1), 61.9), U(iso(x + 0.4, y + 0.1), 61.9)], darkness() > 0.3 ? '#fff3b0' : '#dfe6ec', null);
}
// 屋頂大招牌：方角看板、底下一條厚度、方形燈泡
function voxBillboard(c, phase) {
  const bx = -150, bw = 280, by = -WALL_H - 14 - 84, bh = 84, D = SHOP_DEFS[CUR];
  [[-105, wl(105 / 32, WALL_H)], [85, wr(85 / 32, WALL_H)]].forEach(([x, foot]) => { c.fillStyle = '#8a5a3a'; c.fillRect(x - 4, by + bh - 4, 8, foot.y - (by + bh) + 6); c.fillStyle = '#6e4420'; c.fillRect(x + 1, by + bh - 4, 3, foot.y - (by + bh) + 6); });
  c.fillStyle = shade(D.board, -28); c.fillRect(bx + 6, by + 6, bw, bh);       // 看板厚度
  c.fillStyle = D.board; c.fillRect(bx, by, bw, bh);
  c.fillStyle = shade(D.board, 18); c.fillRect(bx, by, bw, 6);
  c.strokeStyle = '#ffd24a'; c.lineWidth = 2.5; c.strokeRect(bx + 8, by + 8, bw - 16, bh - 16);
  const bulbs = [];
  for (let x = bx + 12; x <= bx + bw - 12; x += 17) bulbs.push([x, by + 3.5], [x, by + bh - 3.5]);
  for (let y = by + 18; y <= by + bh - 18; y += 16) bulbs.push([bx + 3.5, y], [bx + bw - 3.5, y]);
  bulbs.forEach(([x, y], i) => { c.fillStyle = (i + phase) % 2 ? '#fff6c2' : '#ffb400'; c.fillRect(x - 2.5, y - 2.5, 5, 5); });
  text(c, D.name, bx + bw / 2, by + 36, 36, D.boardText, null);
  text(c, D.sub, bx + bw / 2, by + 66, 11, '#fff', null);
}

// 哪些街景有方塊版本（沒有的沿用原本畫法：捷運站、切仔麵店）
const VOX_SCENERY = { apt: voxApt, house: voxHouse, school: voxSchool, flag: voxFlag, temple: voxTemple, fuan: voxFuan };
