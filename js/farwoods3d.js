'use strict';
// ===== 地圖外圍樹林的樹：三片交叉的樹形圖，葉叢一簇簇、邊緣參差，取代多面體球。一棵 16 個三角形 =====
// 法線從樹冠中心往外放射，所以受光像一顆蓬鬆的樹，不像紙板。貼圖灰白，顏色用每棵樹自己的顏色染。
function farTreeKit() {
  const S = 256, tex = canvasTex(S * 4, S, c => {
    for (let v = 0; v < 4; v++) {
      const R = i => hash3(i, v, 77), X = v * S, cx = X + S / 2; c.save(); c.beginPath(); c.rect(X + 2, 0, S - 4, S); c.clip();
      // 樹幹和幾根枝
      c.strokeStyle = '#5c4636'; c.lineCap = 'round'; c.lineWidth = 13; c.beginPath(); c.moveTo(cx, S); c.quadraticCurveTo(cx + (R(1) - 0.5) * 16, S * 0.8, cx + (R(2) - 0.5) * 14, S * 0.55); c.stroke(); c.lineWidth = 6; [-1, 1].forEach(s => { c.beginPath(); c.moveTo(cx, S * 0.74); c.lineTo(cx + s * (34 + R(3 + s) * 16), S * 0.52); c.stroke(); });
      // 樹冠：由下往上、由暗到亮，一簇一簇的葉
      const B = []; for (let i = 0; i < 26; i++) { const a = R(10 + i) * 6.283, r = Math.sqrt(R(40 + i)), y = S * 0.37 + Math.sin(a) * r * S * 0.26, w = 1 - Math.max(0, (S * 0.3 - y) / S) * 1.1; B.push([cx + Math.cos(a) * r * S * 0.35 * w, y, 23 + R(70 + i) * 15]); } B.sort((p, q) => q[1] - p[1]);
      B.forEach(([x, y, r], n) => { const l = 0.5 + 0.5 * (1 - y / (S * 0.68)); for (let i = 0; i < 95; i++) { const a = hash3(i, n, v) * 6.283, d = Math.sqrt(hash3(i, n + 50, v)) * r, px = x + Math.cos(a) * d, py = y + Math.sin(a) * d * 0.85, up = -Math.sin(a) * d / r, g = Math.round(255 * Math.min(1, Math.max(0.3, l * 0.72 + up * 0.2 + (hash3(i, n, v + 9) - 0.5) * 0.24 + 0.12))); c.fillStyle = `rgb(${g},${g},${Math.round(g * 0.95)})`; c.save(); c.translate(px, py); c.rotate(hash3(i, n + 9, v) * 6.283); c.beginPath(); c.ellipse(0, 0, 5.6, 3.3, 0, 0, 7); c.fill(); c.restore(); } });
      c.restore();
    }
  });
  const P = [], N = [], U = [], I = [], V = new THREE.Vector3(), quad = (pts, uv) => { const n = P.length / 3; pts.forEach((p, i) => { P.push(...p); V.set(p[0], (p[1] - 1.9) * 0.9 + 0.35, p[2]).normalize(); N.push(V.x, V.y, V.z); U.push(...uv[i]); }); I.push(n, n + 1, n + 2, n, n + 2, n + 3, n, n + 2, n + 1, n, n + 3, n + 2); };
  for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3, dx = Math.cos(a) * 1.42, dz = Math.sin(a) * 1.42, u0 = k / 4 + 0.004, u1 = (k + 1) / 4 - 0.004; quad([[-dx, 0, -dz], [dx, 0, dz], [dx, 3.05, dz], [-dx, 3.05, -dz]], [[u0, 0], [u1, 0], [u1, 1], [u0, 1]]); }
  quad([[-1.05, 1.95, 1.05], [1.05, 1.95, 1.05], [1.05, 2.25, -1.05], [-1.05, 2.25, -1.05]], [[0.79, 0.38], [0.96, 0.38], [0.96, 0.92], [0.79, 0.92]]);   // 從高處往下看時的樹頂
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
  return [g, new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.42 })];
}
