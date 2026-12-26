'use strict';
// ===== 花與沙丘的 3D：一朵朵有花瓣的花田、薰衣草花穗、垂下來的紫藤、有稜線的沙丘 =====
const FL = {};
// 小花叢：幾朵五瓣花（白底，實例顏色染色）；n 朵數
function flGeo(kind) {
  const low = GFX.cur && GFX.cur.id === 'low', key = kind + low; if (FL[key]) return FL[key]; const P = [], N = [], C = [], v = (p, n, c) => { P.push(...p); N.push(...n); C.push(...c); }, H = (a, b) => hash3(a, b, 6);
  if (kind === 'flower') for (let i = 0, n = low ? 5 : 9; i < n; i++) {
    const a = i * 2.4, r = Math.sqrt((i + 0.4) / n) * 0.27, x = Math.cos(a) * r, z = Math.sin(a) * r, y = 0.27 + H(i, 1) * 0.12 - r * 0.2, s = 0.085 + H(i, 2) * 0.03, tx = Math.cos(a) * 0.45 + (H(i, 3) - 0.5) * 0.5, tz = Math.sin(a) * 0.45 + (H(i, 4) - 0.5) * 0.5, up = v3n([tx * 0.5, 1, tz * 0.5]);
    for (let p = 0; p < 5; p++) { const b = p * 1.2566 + i, d = 0.52, at = (q, l, h) => { const u = Math.cos(q) * l * s, w = Math.sin(q) * l * s; return [x + u, y + h - (u * up[0] + w * up[2]) / up[1], z + w]; }, c0 = [0.72, 0.66, 0.6], c1 = [1, 1, 1], c2 = [0.9, 0.88, 0.9], A = at(b, 0.1, 0), L = at(b - d, 0.85, 0.02), T = at(b, 1.2, 0.006), R = at(b + d, 0.85, 0.02); v(A, up, c0); v(T, up, c1); v(L, up, c2); v(A, up, c0); v(R, up, c2); v(T, up, c1); }
    for (let p = 0; p < 4; p++) { const q = p * Math.PI / 2, o = s * 0.24, w = (t, h) => [x + Math.cos(t) * o, y + h, z + Math.sin(t) * o], Y = [1.25, 1.0, 0.35]; v([x, y + 0.022, z], up, Y); v(w(q + Math.PI / 2, 0.012), up, Y); v(w(q, 0.012), up, Y); }
  }
  else if (kind === 'lav') for (let i = 0, n = low ? 7 : 13; i < n; i++) {   // 薰衣草：一枝枝花穗往外斜
    const a = i * 2.4, r = Math.sqrt((i + 0.3) / n) * 0.3, x = Math.cos(a) * r * 0.5, z = Math.sin(a) * r * 0.5, h = 0.42 + H(i, 5) * 0.12, X = Math.cos(a) * r, Z = Math.sin(a) * r;
    for (let k = 0; k < (low ? 3 : 5); k++) { const t = 0.5 + k * 0.115, cx = x + X * t, cz = z + Z * t, y = h * t + 0.05, w = 0.036 * (1.15 - k * 0.14), l = 0.75 + k * 0.09; for (let q = 0; q < 3; q++) { const b = q * 2.094 + k, e = b + 2.094, n3 = v3n([Math.cos(b + 1), 0.6, Math.sin(b + 1)]); v([cx + Math.cos(b) * w, y - 0.012, cz + Math.sin(b) * w], n3, [l * 0.75, l * 0.72, l * 0.8]); v([cx, y + 0.062, cz], n3, [l * 1.1, l * 1.05, l * 1.05]); v([cx + Math.cos(e) * w, y - 0.012, cz + Math.sin(e) * w], n3, [l * 0.75, l * 0.72, l * 0.8]); } }
  }
  else if (kind === 'tulip') for (let i = 0, n = low ? 4 : 7; i < n; i++) {   // 鬱金香：六片花瓣合成的杯子，瓣尖一高一低
    const a = i * 2.4, r = Math.sqrt((i + 0.3) / n) * 0.27, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 0.36 + H(i, 9) * 0.12, R = [[0.02, 0], [0.062, 0.05], [0.056, 0.13]], q = (j, k) => { const t = (j + k * 0.5) * 1.0472; return [x + Math.cos(t) * R[k][0], h + R[k][1] + (k === 2 && j % 2 ? 0.03 : 0), z + Math.sin(t) * R[k][0]]; };
    for (let j = 0; j < 6; j++) { const t = j * 1.0472 + 0.6, m = v3n([Math.cos(t), 0.5, Math.sin(t)]), K = [[0.7, 0.72, 0.6], [0.9, 0.9, 0.9], [1.12, 1.1, 1.06]]; [[[j, 0], [j, 1], [j + 1, 0]], [[j + 1, 0], [j, 1], [j + 1, 1]], [[j, 1], [j, 2], [j + 1, 1]], [[j + 1, 1], [j, 2], [j + 1, 2]]].forEach(f => f.forEach(([p, k]) => v(q(p, k), m, K[k]))); }
  }
  else if (kind === 'leaf') for (let i = 0, n = low ? 8 : 16; i < n; i++) {   // 底下的綠葉
    const a = i * 2.4, r = 0.1 + H(i, 7) * 0.22, w = 0.035, x = Math.cos(a), z = Math.sin(a), h = 0.16 + H(i, 8) * 0.14, n3 = [x * 0.3, 0.9, z * 0.3]; v([-z * w + x * 0.03, 0, x * w + z * 0.03], n3, [0.55, 0.55, 0.55]); v([x * r, h, z * r], n3, [1.15, 1.15, 1.05]); v([z * w + x * 0.03, 0, -x * w + z * 0.03], n3, [0.55, 0.55, 0.55]);
  }
  else for (let i = 0, n = low ? 26 : 60; i < n; i++) {                      // 紫藤花串：上面盛開、往下越收越尖，花瓣一片片往外翻（高 1，往下長）
    const t = i / n, a = i * 2.4, r = 0.5 * Math.pow(1 - t, 0.6) * (0.55 + 0.45 * Math.min(1, t * 6 + 0.3)), x = Math.cos(a) * r, z = Math.sin(a) * r, y = -t, s = 0.2 * (1.1 - t * 0.6), n3 = v3n([x, 0.55, z]), c = 0.78 + 0.34 * t + (H(i, 3) - 0.5) * 0.2, K = [c, c * (0.94 + 0.1 * t), c]; const u = -Math.sin(a) * s, w = Math.cos(a) * s;
    v([x - u, y + 0.01, z - w], n3, K); v([x + Math.cos(a) * s * 0.6, y - 0.075, z + Math.sin(a) * s * 0.6], n3, [c * 1.12, c * 1.1, c * 1.1]); v([x + u, y + 0.01, z + w], n3, K); v([x - u, y + 0.01, z - w], n3, K); v([x + u, y + 0.01, z + w], n3, K); v([x * 0.5, y + 0.06, z * 0.5], n3, [c * 0.8, c * 0.76, c * 0.85]);
  }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return (FL[key] = G);
}
const flMat = () => FL.m || (FL.m = (() => { const m = forestMat(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })); return m; })());
function flPut(g, kind, L, noShadow = true) {                       // L：[x, 高, z, 寬, 高, 顏色, 轉角]
  if (!L.length) return; const im = new THREE.InstancedMesh(flGeo(kind), flMat(), L.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), U = new THREE.Vector3(0, 1, 0), C = new THREE.Color();
  L.forEach(([x, y, z, w, h, c, r], i) => { im.setMatrixAt(i, M.compose(V.set(x, y, z), Q.setFromAxisAngle(U, r), S.set(w, h, w))); im.setColorAt(i, C.set(c).offsetHSL(0, 0, (hash3(x, z, 9) - 0.5) * 0.12)); }); im.userData.noShadow = noShadow; g.add(im);
}
KM3.field = (K, b) => {
  const f = JF[b.f], X = f.ax === 'x', F = [], V = [], G = [], U = [], lv = b.f === 2, dn = GFX.cur && GFX.cur.id === 'low' ? 0.6 : 0.46;
  for (let u = X ? b.y0 : b.x0, n = 0; u < (X ? b.y1 : b.x1) - 0.3; u += f.st, n++) {
    const cc = f.col[n % f.col.length], h = new THREE.Color(cc), green = h.g > h.r && h.g > h.b * 1.2;
    for (let q = 0.24; q < f.st - 0.2; q += dn) for (let v = X ? b.x0 : b.y0; v < (X ? b.x1 : b.y1); v += dn) { const x = (X ? v + 0.25 : u + q) + (hash3(v, u + q, 1) - 0.5) * 0.18, z = (X ? u + q : v + 0.25) + (hash3(u + q, v, 4) - 0.5) * 0.18, r = hash3(x, z, 2) * 6, s = 0.9 + hash3(z, x, 2) * 0.35; G.push([x, 0, z, s * 1.05, green ? s * 1.5 : s, green ? '#5f9a48' : '#5d8f42', r]); if (!green) (f.tl ? U : lv || cc === '#8a63c4' ? V : F).push([x, 0, z, s, s, cc, r]); }
  }
  flPut(K.g, 'leaf', G); flPut(K.g, 'flower', F); flPut(K.g, 'lav', V); flPut(K.g, 'tulip', U);
};
KM3.fujidana = (K, b) => {
  const W = '#7a5a3c', H = 3.2, m = K.m, [cx, cy] = [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2], C = ['#a58ad8', '#8f70cc', '#c0a8ea', '#8a68c8', '#d6c4f4'], L = [], B = [];
  for (let x = b.x0 + 0.4; x < b.x1; x += 3.8) for (let y = b.y0 + 0.4; y < b.y1; y += 3.6) { K.box(x - 0.14, y - 0.14, x + 0.14, y + 0.14, 0, 0.16, '#9a958b'); m.post(x, y, 0.14, H, 0.085, W, 10); }
  // 棚架：兩層竹竿交疊
  for (let y = b.y0; y <= b.y1 + 0.01; y += 1.14) m.rod([b.x0 - 0.3, H + 0.06, y], [b.x1 + 0.3, H + 0.06, y], 0.05, '#8d7a4c', 7); for (let x = b.x0; x <= b.x1 + 0.01; x += 0.8) m.rod([x, H + 0.15, b.y0 - 0.3], [x, H + 0.15, b.y1 + 0.3], 0.036, '#a08c58', 6);
  // 老藤：幾股扭在一起往上，到棚頂往四面爬
  for (let s = 0; s < 4; s++) { const p = t => { const a = s * 1.57 + t * 3.4, r = 0.2 * (1 - t * 0.35); return [cx + Math.cos(a) * r, t * H, cy + Math.sin(a) * r]; }; for (let i = 0; i < 12; i++) m.rod(p(i / 12), p((i + 1) / 12 + 0.01), 0.17 - i * 0.006, s % 2 ? '#6a4d36' : '#5c422e', 8); }
  for (let i = 0; i < 9; i++) { const a = i * 0.7 + 0.2, R = [(b.x1 - b.x0) * 0.46, (b.y1 - b.y0) * 0.46], p = t => [cx + Math.cos(a + Math.sin(t * 5 + i) * 0.14) * R[0] * t, H - 0.02 + Math.sin(t * 9 + i) * 0.05, cy + Math.sin(a + Math.sin(t * 5 + i) * 0.14) * R[1] * t]; for (let k = 0; k < 9; k++) m.rod(p(k / 9), p((k + 1) / 9), 0.1 - k * 0.008, '#6a4d36', 6); }
  for (let y = b.y0 + 0.2, j = 0; y < b.y1; y += 0.46, j++) for (let x = b.x0 + 0.2, i = 0; x < b.x1; x += 0.42, i++) { const q = x + (hash3(i, j, 1) - 0.5) * 0.24, z = y + (hash3(j, i, 1) - 0.5) * 0.24; if (Math.hypot(q - cx, z - cy) < 0.7) continue; const l = 0.55 + hash3(i, j, 3) * 0.95; L.push([q, H + 0.02, z, 0.24 + hash3(i, j, 5) * 0.09, l, C[Math.floor(hash3(j, i, 7) * 5)], i * 1.3 + j]); }
  for (let i = 0; i < 260; i++) B.push([b.x0 + hash3(i, 1, 1) * (b.x1 - b.x0), H + 0.14, b.y0 + hash3(i, 2, 1) * (b.y1 - b.y0), 2.3 + hash3(i, 3, 1), 1.5, i % 3 ? '#7fb050' : '#9cc86a', i]);
  flPut(K.g, 'fuji', L, false); flPut(K.g, 'leaf', B, false);
};
// 沙丘：迎風面緩、背風面陡，頂上一道彎彎的稜線，邊緣慢慢沒入地面
KM3.dune = (K, b) => {
  const [cx, cy] = [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2], rx = (b.x1 - b.x0) / 2 * 1.25, ry = (b.y1 - b.y0) / 2 * 1.3, H = b.h3 || 2, nx = 56, ny = 40, P = [], X = [], sd = b.x0;
  const f = (u, v) => { const e = Math.max(0, 1 - Math.pow(Math.abs(u), 2.2) - Math.pow(Math.abs(v), 2.4)), c = 0.16 + Math.sin(u * 3.1 + sd) * 0.2, w = v - c, r = w > 0 ? Math.exp(-w * w * 9) : Math.exp(-w * w * 2.6); return H * Math.pow(e, 0.72) * (0.25 + 0.75 * r) * (0.86 + 0.14 * Math.sin(u * 5 + sd * 2)) - 0.03; };
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const u = i / nx * 2 - 1, v = j / ny * 2 - 1; P.push(cx + u * rx, f(u, v), cy + v * ry); if (i && j) { const k = j * (nx + 1) + i; X.push(k - nx - 2, k - 1, k, k - nx - 2, k, k - nx - 1); } }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setIndex(X); G.computeVertexNormals(); const o = new THREE.Mesh(G, surf('#efdcae', 5)); K.g.add(o);
};
