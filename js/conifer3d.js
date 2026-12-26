'use strict';
// ===== 近看的松杉：一層層的枝條貼片（針葉、枝上的積雪），取代多角錐。遠的用同一套、枝條少一半的版本 =====
// 貼圖左半是綠枝、右半是積雪的枝；枝條從樹幹往外伸、末端下垂。受光、風、影子都沿用樹葉那一套。
const CONI = { tex: null, bad: false };
function coniferTex() {
  return CONI.tex || (CONI.tex = canvasTex(512, 256, c => {
    for (let k = 0; k < 2; k++) {
      c.save(); c.translate(k * 256, 0); c.beginPath(); c.rect(1, 0, 254, 256); c.clip(); c.lineCap = 'round';
      const R = (i, j) => hash3(i, j, 91 + k), twig = (x0, y0, x1, y1, n, len, sd) => {     // 一根小枝，兩側長滿針葉
        const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy), ux = dx / l, uy = dy / l; for (let i = 0; i < n; i++) { const t = i / n, s = i % 2 ? 1 : -1, L = len * (1 - t * 0.45) * (0.75 + R(i, sd) * 0.45), x = x0 + dx * t, y = y0 + dy * t, a = 0.62 + R(sd, i) * 0.3, vx = ux * a - uy * s * 0.8, vy = uy * a + ux * s * 0.8, g = 0.62 + 0.38 * R(i + 9, sd) + t * 0.16; c.strokeStyle = `rgb(${Math.min(255, (k ? 62 : 118) * g + (k ? 18 : 44)) | 0},${Math.min(255, (k ? 96 : 168) * g + (k ? 22 : 44)) | 0},${Math.min(255, (k ? 72 : 112) * g + (k ? 20 : 38)) | 0})`; c.lineWidth = 3.1; c.beginPath(); c.moveTo(x, y); c.lineTo(x + vx * L, y + vy * L); c.stroke(); }
      };
      const S = []; for (let i = 0; i < 11; i++) { const x = 18 + i * 20, w = 104 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.24 + i * 0.072)), 0.8); [-1, 1].forEach(s => S.push([x, 128, x + 26 + w * 0.42, 128 + s * w * (0.86 + R(i, s + 3) * 0.2), i * 2 + (s > 0 ? 1 : 0)])); }
      S.forEach(([a, b, d, e, i]) => twig(a, b, Math.min(246, d), e, 30, 19, i)); twig(6, 128, 238, 128, 56, 22, 40);
      c.strokeStyle = '#6d5a48'; c.lineWidth = 5; c.beginPath(); c.moveTo(0, 128); c.lineTo(190, 128); c.stroke();
      if (k) { S.forEach(([a, b, d, e, i]) => { for (let j = 0; j < 15; j++) { const t = 0.05 + j / 15 * 0.93, r = 11.5 * (1 - t * 0.5) * (0.7 + R(j, i) * 0.55), x = a + (Math.min(246, d) - a) * t, y = b + (e - b) * t + (R(i, j) - 0.5) * 7; c.fillStyle = R(j, i + 50) < 0.35 ? '#dfe9f5' : '#ffffff'; c.beginPath(); c.ellipse(x, y, r, r * 0.8, 0.4, 0, 7); c.fill(); } }); for (let j = 0; j < 30; j++) { c.fillStyle = j % 3 ? '#ffffff' : '#e6eef8'; c.beginPath(); c.arc(10 + j * 7.4, 128 + (R(j, 77) - 0.5) * 12, 12 - j * 0.16, 0, 7); c.fill(); } }
      c.restore();
    }
  }));
}
function coniferNear(sp, v, far) {
  const snow = sp === 'snowpine', R = natRand(v * 7 + 5, sp.length, 6), H = 6.4, W = 1.72, core = [], P = [], N = [], C = [], U = [], c0 = new THREE.Color(), O = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), o1 = new THREE.Vector3(1, 1, 1);
  core.push([new THREE.CylinderGeometry(0.03, 0.17, H * 0.94, 7, 1, true), new THREE.Matrix4().makeTranslation(0, H * 0.47, 0), new THREE.Color('#5a4433')]);
  core.push([new THREE.ConeGeometry(W * 0.3, H * 0.8, 8, 1, true), new THREE.Matrix4().makeTranslation(0, 1.05 + H * 0.4, 0), new THREE.Color(snow ? '#2b4038' : '#16301f')]);   // 裡面的暗處，看不穿
  const rows = far ? 9 : 17, seat = [];
  for (let i = 0; i < rows; i++) { const f = i / (rows - 1), n = Math.round((far ? 7 : 11) - f * (far ? 3 : 5)), ph = R() * 6.283; for (let j = 0; j < n; j++) seat.push([f, ph + (j + (R() - 0.5) * 0.5) / n * 6.283, 0.86 + R() * 0.28]); }
  seat.forEach(([f, a, k], i) => {
    const L = (W * (1 - f * 0.88) + 0.06) * k, y = 0.82 + f * (H - 1.25) + (R() - 0.5) * 0.3, w = (L * 0.95 + 0.2) * (far ? 1.35 : 1), up = 0.06 - 0.42 * f, dr = (snow ? 0.6 : 0.5) * L, u0 = snow ? 0.502 : 0.002, tone = 0.9 + R() * 0.2;
    M.compose(O.set(0, y, 0), Q.setFromEuler(E.set((R() - 0.5) * 0.24, a, 0)), o1);
    const vt = (s, t) => { const x = L * (0.02 + s * 0.98); O.set(x, up * x - dr * s * s - Math.abs(t) * w * 0.17, t * w * 0.5).applyMatrix4(M); P.push(O.x, O.y, O.z); N.push(0, 1, 0); U.push(u0 + s * 0.496, 0.5 + t * 0.5); const q = (snow ? 0.5 + 0.5 * s : 0.3 + 0.86 * s) * tone * (0.86 + 0.2 * f); if (snow) c0.setRGB(q * 0.98, q, Math.min(1.08, q * 1.05)); else c0.setRGB(q * 0.47, q * 0.56, q * 0.43); C.push(c0.r, c0.g, c0.b); };
    const sn = far ? 1 : 2; for (let s = 0; s < sn; s++) for (let t = -1; t < 1; t++) { const a0 = s / sn, a1 = (s + 1) / sn; [[a0, t], [a1, t + 1], [a1, t], [a0, t], [a0, t + 1], [a1, t + 1]].forEach(q => vt(...q)); }
  });
  const g = new THREE.BufferGeometry(); [['position', P, 3], ['normal', N, 3], ['color', C, 3], ['uv', U, 2]].forEach(([n, A, k]) => g.setAttribute(n, new THREE.Float32BufferAttribute(A, k)));
  const top = new THREE.ConeGeometry(0.1, 0.55, 6, 1, true); core.push([top, new THREE.Matrix4().makeTranslation(0, H - 0.12, 0), new THREE.Color(snow ? '#eef4fa' : '#2f5f3c')]);
  const mt = FOREST.mats || (FOREST.mats = {}), nd = mt.needle || (mt.needle = forestMat(new THREE.MeshLambertMaterial({ map: coniferTex(), alphaTest: 0.4, side: THREE.DoubleSide })));
  return [{ geo: bakeGeo(core), mat: mt.con || (mt.con = leafyMat(forestMat(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })), 24, 0.01)) }, { geo: g, mat: nd }];
}
// 白楊：細長的樹形，用跟闊葉樹同一張葉片貼圖一片片長出來（原本是一串綠氣球）
function poplarCards(v, far) {
  const R = natRand(v * 11 + 3, 7, 9), H = 8.2, P = [], N = [], C = [], U = [], n = far ? 170 : 620, k = far ? 1.75 : 1, O = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), o1 = new THREE.Vector3(1, 1, 1), lo = new THREE.Color('#5f8f34'), hi = new THREE.Color('#b9d862'), c = new THREE.Color(), core = [];
  core.push([new THREE.CylinderGeometry(0.03, 0.17, H * 0.92, 7, 1, true), new THREE.Matrix4().makeTranslation(0, H * 0.46, 0), new THREE.Color('#8d8273')]);
  if (!far) for (let i = 0; i < 16; i++) { const y = 1.3 + i * 0.36, a = i * 2.4, m = new THREE.Matrix4().compose(O.set(Math.cos(a) * 0.2, y + 0.45, Math.sin(a) * 0.2), Q.setFromEuler(E.set(Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4)), o1); core.push([new THREE.CylinderGeometry(0.012, 0.035, 1.1, 4, 1, true), m.clone(), new THREE.Color('#7d7262')]); }
  for (let i = 0; i < n; i++) {
    const f = (i + R()) / n, y = 1.15 + f * (H - 1.2), w = 1.02 * Math.pow(Math.sin(Math.PI * Math.min(0.97, 0.13 + f * 0.84)), 0.75) * (0.86 + 0.2 * Math.sin(y * 2.3 + v * 2)), a = R() * 6.283, d = Math.pow(R(), 0.42) * w, s = (0.3 + R() * 0.2) * k;
    M.compose(O.set(Math.cos(a) * d, y, Math.sin(a) * d), Q.setFromEuler(E.set((R() - 0.5) * 1.5, -a + Math.PI / 2 + (R() - 0.5) * 1.3, (R() - 0.5) * 2.4)), o1); c.copy(lo).lerp(hi, Math.min(1, 0.12 + d / (w + 0.01) * 0.55 + f * 0.22 + (R() - 0.5) * 0.25));
    [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]].forEach(([p, q]) => { O.set(p * s / 2, q * s * 0.62, 0).applyMatrix4(M); P.push(O.x, O.y, O.z); N.push(0, 1, 0); C.push(c.r, c.g, c.b); U.push((p + 1) / 2, (q + 1) / 2); });
  }
  const g = new THREE.BufferGeometry(); [['position', P, 3], ['normal', N, 3], ['color', C, 3], ['uv', U, 2]].forEach(([q, A, s]) => g.setAttribute(q, new THREE.Float32BufferAttribute(A, s)));
  const mt = FOREST.mats || (FOREST.mats = {}), lf = mt.broad || (mt.broad = forestMat(jpMat('natleaf_broad', 128, 128, natBroadTex, 1, 1, { side: THREE.DoubleSide, alphaTest: 0.5, alphaToCoverage: true })));
  return [{ geo: g, mat: lf }, { geo: bakeGeo(core), mat: mt.con || (mt.con = leafyMat(forestMat(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })), 24, 0.01)) }];
}
