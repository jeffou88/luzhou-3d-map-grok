'use strict';
// ===== 人物：古都一帶的遊客穿和服、撐和傘；3D 的方塊人把零件併起來，一個人從二十幾次繪製降到 6 次 =====
const KIMONO = [   // 底色、花色、腰帶、和傘
  ['#f3c1cf', '#ffffff', '#c23a5a', '#d8433a'], ['#2f4a7d', '#c9d8ee', '#d9b35a', '#3a62a8'], ['#b8323a', '#f7d9a0', '#2f3a5c', '#c9302c'], ['#5b7f5a', '#e6efcf', '#c98f3a', '#4f8a5a'], ['#7a5a9a', '#f0dcf4', '#e0c060', '#8a5fb0'], ['#f0e2c4', '#d9534a', '#7a2f3a', '#e8a33a'], ['#3b3f48', '#a9b0bc', '#8a6a3a', '#5a4a3a'], ['#8fc3cf', '#ffffff', '#e88aa0', '#58a0b0'],
];
function kimonoLook(L, i, k) {                                     // 照位置固定：同一個遊客每次都穿同一套
  const V = L.vox; if (!V || V.celeb) return L; const q = KIMONO[Math.floor(hash3(i, k, 61) * KIMONO.length)], [c1, c2, obi, um] = q, fem = V.style !== 'bald' && V.style !== 'short';
  Object.assign(V, { kimono: { c1, c2, obi }, shirt: c1, sleeve: c1, pants: V.skin, boots: '#f4f1ea', collar: '#ffffff', skirt: null, hat: null, hair: hash3(i, k, 71) < 0.75 ? ['#2a2326', '#3b2a22', '#4a3328'][k % 3] : V.hair, umbrella: hash3(k, i, 67) < (fem ? 0.55 : 0.2) ? um : null }); if (fem && V.style !== 'twin' && !V.bow) { V.style = 'bun'; V.bow = c2 === '#ffffff' ? obi : c2; }
  return L;
}
// 銀山溫泉的旅客：多半換上旅館的浴衣、和服；雪天撐和傘
function gzLook(i, k, bath) { let L = randomLook(); for (let n = 0; n < 8 && (!L.vox || L.vox.celeb); n++) L = randomLook(); if (bath === 2 && k < 42 && L.vox) { L.vox.style = 'long'; L.vox.kid = L.vox.bow = null; } if (bath === 2 || hash3(k, i, 83) < 0.75) { kimonoLook(L, i, k); if (bath === 2 && k < 42 && L.vox) L.vox.hair = '#2a2326'; if (L.vox && L.vox.kimono) L.vox.umbrella = bath || hash3(i, k, 89) > 0.6 ? null : KIMONO[k % KIMONO.length][3]; } return L; }
// 和服的零件（3D，單位＝像素格）：[寬, 高, 深, 顏色, x, y, z]
function kimonoParts(V) {
  const { c1, c2, obi } = V.kimono, dk = shadeHex(c1, -16), P = [[7.5, 4.6, 4.3, c1, 0, 2.95, 0], [0.7, 4.5, 0.2, dk, 1.1, 2.95, 2.2], [7.7, 2.1, 3.9, obi, 0, 6.4, 0], [7.8, 0.45, 4, c2, 0, 6.4, 0], [1, 2.6, 0.25, dk, -1.5, 8.7, 1.9], [1, 2.6, 0.25, dk, 1.5, 8.7, 1.9], [4.2, 3.4, 1.3, obi, 0, 6.9, -2.5], [1.3, 3.6, 1.5, shadeHex(obi, -14), 0, 6.9, -2.55]];
  [[-2.6, 1.6, 2.18], [2.7, 3.7, 2.18], [-1, 4.3, 2.18], [2.6, 1.3, 2.18], [-2.7, 3.9, -2.18], [0.4, 2.2, -2.18], [2.4, 4, -2.18]].forEach(([x, y, z]) => { P.push([1.3, 0.5, 0.16, c2, x, y, z], [0.5, 1.3, 0.16, c2, x, y, z]); });
  [[-0.9, 2], [1, 3.8]].forEach(([z, y]) => [-3.8, 3.8].forEach(x => P.push([0.16, 1.1, 1.1, c2, x, y, z]))); return P;
}
function wagasa3(col, plain) {                                            // 和傘：16 面紙、一圈白、竹柄，往後斜靠在肩上
  const n = 16, r = 11.5 * VU, h = 3.6 * VU, T = [], O = [], ring = (t, y) => i => [Math.cos(i / n * 6.2832) * r * t, h * (1 - t) + y, Math.sin(i / n * 6.2832) * r * t], c = lfC(col), d = lfC(col).multiplyScalar(0.82), w = lfC('#fbf6ea'), parts = [];
  (plain ? [[0, 0.5, 0], [0.5, 1, 0]] : [[0, 0.52, 0], [0.52, 0.72, 1], [0.72, 1, 0]]).forEach(([a, b, k]) => { const A = ring(a, 0), B = ring(b, 0); [0, 1].forEach(s => { const L = []; for (let i = s; i < n; i += 2) { L.push(A(i), A(i + 1), B(i), B(i), A(i + 1), B(i + 1)); } parts.push([lfTris(L, 1), new THREE.Matrix4(), k ? w : s ? d : c]); }); });
  parts.push([new THREE.CylinderGeometry(0.35 * VU, 0.35 * VU, 17 * VU, 5), lfM(0, h - 8 * VU, 0), '#8a6a3f'], [new THREE.CylinderGeometry(0.7 * VU, 0.5 * VU, 1.3 * VU, 6), lfM(0, h + 0.4 * VU, 0), '#3a2c22']); return lfMerge(parts);
}
let PP_MAT = null, PP_HEAD = null, PP_UM = null;
function umMat() {                                                 // 傘面是油紙，會透光：從底下看也不會全黑
  if (PP_UM) return PP_UM; const m = PP_UM = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  m.onBeforeCompile = sh => { sh.uniforms.uNight = NIGHT; sh.fragmentShader = 'uniform float uNight;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*(gl_FrontFacing?.12:.55)*(1.-uNight*.75);'); }; m.customProgramCacheKey = () => 'wagasa'; return m;
}
const ppMat = () => PP_MAT || (PP_MAT = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
// 把同一個關節底下的小方塊併成一塊（顏色寫在頂點）
function ppMerge(root, skip) {
  const L = root.children.filter(o => o.isMesh && !skip.includes(o) && !Array.isArray(o.material) && !o.material.map); if (!L.length) return;
  const m = new THREE.Mesh(lfMerge(L.map(o => { o.updateMatrix(); return [o.geometry, o.matrix, o.material.color]; })), ppMat()); L.forEach(o => { root.remove(o); o.geometry.dispose(); }); root.add(m);
}
// 頭：六面加上三種表情排成一條 64×8 的貼圖，換表情只換形狀的貼圖座標
function ppHead(V, st) {
  if (!PP_HEAD) PP_HEAD = [4, 5, 6].map(face => { const g = new THREE.BoxGeometry(10 * VU, 10 * VU, 10 * VU), u = g.attributes.uv, C = [0, 1, 2, 3, face, 7]; for (let i = 0; i < u.count; i++) u.setX(i, (u.getX(i) + C[i >> 2]) / 8); g.clearGroups(); return g; });
  const cells = [[VOX_TX.side[st], 1], [VOX_TX.side[st], 0], st === 'bald' ? V.skin : V.hair, V.skin, [VOX_TX.front[st], 0], [VOX_TX.happy[st], 0], [VOX_TX.angry[st], 0], [VOX_TX.back[st], 0]];
  const t = canvasTex(64, 8, c => cells.forEach((q, n) => { if (typeof q === 'string') { c.fillStyle = q; c.fillRect(n * 8, 0, 8, 8); return; } for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { c.fillStyle = voxColor(V, q[0][j][q[1] ? 7 - i : i]); c.fillRect(n * 8 + i, j, 1, 1); } }), 1); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  const h = new THREE.Mesh(PP_HEAD[0], new THREE.MeshLambertMaterial({ map: t })); h.userData.shared = true; return h;
}
// 2D：和服的下襬、腰帶、和傘
function kimono2D(c, V, wb, add, fw, lift) {
  const { c1, c2, obi } = V.kimono; add(wb(-3.8, 3.8, -2.2, 2.2, 0.7, 5), B => { voxBox(c, B, [[0, 4.3, c1]]); const s = fw > 0 ? [2.2, 2.22] : [-2.22, -2.2]; [[-2.8, 1.6], [1.6, 2], [-0.6, 3.4], [2.4, 3.9]].forEach(([a, z]) => voxBand(c, wb(a - 0.6, a + 0.6, s[0], s[1], z, z + 1.1), c2)); });
}
function wagasa2D(c, x, y, r, col, plain) {
  const n = 16, ap = y - r * 0.42, P = i => [x + Math.cos(i / n * 6.2832) * r, y + Math.sin(i / n * 6.2832) * r * 0.46], Q = (i, t) => { const p = P(i); return [x + (p[0] - x) * t, ap + (p[1] - ap) * t]; };
  const O = Array.from({ length: n }, (_, i) => i).sort((a, b) => Math.sin((a + 0.5) / n * 6.2832) - Math.sin((b + 0.5) / n * 6.2832)); O.forEach(i => { [[0, 1, i % 2 ? shade(col, -16) : col], [0.55, 0.76, '#fbf6ea']].slice(0, plain ? 1 : 2).forEach(([a, b, k]) => { c.beginPath(); c.moveTo(...Q(i, a)); c.lineTo(...Q(i, b)); c.lineTo(...Q(i + 1, b)); c.lineTo(...Q(i + 1, a)); c.closePath(); c.fillStyle = k; c.fill(); c.strokeStyle = k; c.lineWidth = 0.5; c.stroke(); }); });
  c.fillStyle = '#3a2c22'; c.fillRect(x - 1.3, ap - 3, 2.6, 4);
}
