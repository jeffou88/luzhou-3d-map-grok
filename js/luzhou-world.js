'use strict';
// ===== 蘆洲區 3D 世界：把規劃好的街區交給各建構器，並處理每一格的更新 =====
// 地圖（路網、水岸、公園、景點、捷運站的位置）沿用原本的藍圖；街屋、地標、人車由 lz-*.js 負責。
const LZ = { spots: [], spotMap: new Map(), layout: null, clickables: [], cull: [], sit: [], shine: [] };

function lzInitSpots(L) {
  LZ.spots = []; LZ.spotMap.clear();
  SPOTS.forEach(s => { const m = LP.marks[s.id]; if (!m) return; const sp = { ...s, x: m.x, z: m.z, w: m.w, d: m.d, rot: m.rot || 0, inPark: !!(L.landmarks[s.id] || {}).inPark }; LZ.spots.push(sp); LZ.spotMap.set(sp.id, sp); });
}
function lzLampSpots() {                                          // 路燈：大路兩側交錯，公園步道旁也有
  SCENE_LAMPS.length = 0; LP.roads.forEach((r, ri) => { if (r.lane || r.w < 4) return; let n = 0; lzWalkLine(r.pts, (ax, az, ux, uz, l) => { for (let t = 5; t < l - 2; t += 10.5) { const s = n++ % 2 ? 1 : -1, o = r.w / 2 + 0.36, x = ax + ux * t - uz * o * s, z = az + uz * t + ux * o * s; if (lpAt(x, z) === 2 && !LP.onRoad(x, z, ri, 0.8)) SCENE_LAMPS.push([x, z]); } }); });
  LP.greens.forEach(g => { [[0.6, 0.2], [-0.6, -0.2], [0.2, -0.55], [-0.2, 0.55]].forEach(([a, b]) => SCENE_LAMPS.push([g.x + a * g.r, g.z + b * g.r])); }); { const C = LP.canalC; lzWalkLine(C, (ax, az, ux, uz, l) => { for (let t = 4; t < l; t += 12) [-10.6, 10.6].forEach(o => SCENE_LAMPS.push([ax + ux * t - uz * o, az + uz * t + ux * o])); }); }
}
function lzBuildWorld3D(g) {
  const L = LZ.layout = LZ_V6_DATA, t0 = performance.now(); if (!LP.G) lpBuild(L); LZ.clickables = []; LZ.cull = []; LZ.lights = []; LZ.mrtStations = L.mrtStations;
  lzInitSpots(L); lzRoadIndex(); LZ.water = buildWater(); LZ.water.side = THREE.DoubleSide;
  lzGround(g, L); lzRoadPaint(g); lzWaters(g); LP.lots.forEach(lzHouse); LP.sheds.forEach(lzShed); lzOuter(); lzMarks(g, L); lzGreen(g, L); lzLampSpots(); buildLamps(g); SCENE_LAMPS.forEach(([x, z]) => { LP.G[lpIx(x, z)] = 8; }); lzParked(g); lzFlush(g);
  LZ.spots.forEach(sp => { const hit = new THREE.Mesh(new THREE.BoxGeometry(sp.w + 0.6, 7, sp.d + 0.6), new THREE.MeshBasicMaterial()); hit.position.set(sp.x, 3.5, sp.z); hit.rotation.y = sp.rot; hit.visible = false; hit.updateMatrixWorld(); hit.userData = { spotId: sp.id }; LZ.clickables.push(hit); });
  AT.steam.length = 0; Object.keys(LZ_SHOP).forEach(k => { const m = LP.marks[k], c = Math.cos(m.rot), s = Math.sin(m.rot), x = -m.w * 0.27, z = m.d / 2 - 0.8; AT.steam.push([m.x + x * c + z * s, m.z - x * s + z * c, 0.5, 0.2]); }); { const m = LP.marks['night-market']; AT.steam.push([m.x, m.z, 5, 0.3]); }
  crowdPlan(); LZ.ms = Math.round(performance.now() - t0);
}
// 遠近裁切：小零件只畫近的；霧以外整塊不畫
function lzCull() {
  const c = POV.cam, p = c.position, F = (POV.fogFar || 100) + 4, f = LZ.fr || (LZ.fr = new THREE.Frustum()), m = LZ.pm || (LZ.pm = new THREE.Matrix4()); c.updateMatrixWorld(); f.setFromProjectionMatrix(m.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)); const warm = !POV.warmed || WARM.on;
  for (const q of LZ.cull) { if (!warm && q.maxAlt && p.y > q.maxAlt) { q.o.visible = false; continue; } const s = q.s, d = Math.hypot(s.center.x - p.x, s.center.y - p.y, s.center.z - p.z) - s.radius; q.o.visible = warm || (d < Math.min(F, q.far) && (!q.fr || f.intersectsSphere(s))); }
}
function lzUpdateDynamic3D(T) {
  const h = POV.cam.position.y, near = h < 6 ? 0.05 : Math.min(4, h * 0.012); if (Math.abs(POV.cam.near - near) > near * 0.06) { POV.cam.near = near; POV.cam.updateProjectionMatrix(); }   // 飛高時近裁切面往外推，路面分層才不會閃
  lzCull(); trafficFrame(T); if (LZ.lanM) LZ.lanM.emissiveIntensity = 0.5 + NIGHT.value * 1.7;
}
function petFrame() {}

// 白鷺、海鷗、水鴨、小船、蝴蝶：放到淡水河、微風運河和公園
window.lifeStep = function lzLifeStep(T) {
  const p = POV.cam.position, F = Math.min(POV.fogFar || 100, 240), dk = darkness(), C = LP.canalC; LIFE.g.visible = true; LIFE.u.value = T % 3600; if (!LIFE.cc) { LIFE.cc = [0]; for (let i = 1; i < C.length; i++) LIFE.cc.push(LIFE.cc[i - 1] + Math.hypot(C[i][0] - C[i - 1][0], C[i][1] - C[i - 1][1])); }
  const on = (s, o) => { const D = LIFE.cc; let i = 0; while (i < D.length - 2 && D[i + 1] < s) i++; const l = D[i + 1] - D[i], t = (s - D[i]) / l, ux = (C[i + 1][0] - C[i][0]) / l, uz = (C[i + 1][1] - C[i][1]) / l; return [C[i][0] + ux * l * t - uz * o, C[i][1] + uz * l * t + ux * o, ux, uz]; }, len = LIFE.cc[LIFE.cc.length - 1];
  if (dk < 0.65) { const a = T * 0.05, x = -70 + Math.sin(a) * 90, z = 60 + Math.cos(a * 1.3) * 120, yaw = Math.atan2(Math.sin(a * 1.3) * 156, Math.cos(a) * 90); for (let i = 0; i < 7; i++) { const k = Math.ceil(i / 2), s = i % 2 ? 1 : -1, dx = Math.cos(yaw), dz = -Math.sin(yaw), b = -k * 1.8, w = s * k * 1.4; lfSet(LIFE.crane, i, x + dx * b - dz * w, 19 + Math.sin(T * 0.9 + i) * 0.4, z + dz * b + dx * w, yaw, 0.04, 0, 1.1); } lfDone(LIFE.crane, 7); } else lfDone(LIFE.crane, 0);
  let n = 0; if (dk < 0.78) for (let i = 0; i < 9; i++) { const a = T * (i % 2 ? 0.3 : -0.26) + i * 1.8, bx = i < 5 ? -150 + i * 34 : on(len * (i - 4) / 6, 0)[0], bz = i < 5 ? -50 - i * 36 : on(len * (i - 4) / 6, 0)[1], x = bx + Math.cos(a) * 9, z = bz + Math.sin(a) * 9; if (Math.hypot(x - p.x, z - p.z) < F) lfSet(LIFE.gull, n++, x, 6 + (i % 4) * 1.8 + Math.sin(T * 0.7 + i) * 0.6, z, Math.atan2(-Math.cos(a) * (i % 2 ? 1 : -1), -Math.sin(a) * (i % 2 ? 1 : -1)), 0, 0.25, 1); } lfDone(LIFE.gull, n);
  LIFE.lamp.color.setRGB(0.5 + 0.5 * dk, 0.38 + 0.4 * dk, 0.2 + 0.2 * dk);
  LIFE.boat.forEach((b, i) => { if (i > 2) { b.o.visible = false; return; } const s0 = len * (0.2 + i * 0.28), s = s0 + Math.sin(T * 0.06 + i * 2) * 16, d = Math.cos(T * 0.06 + i * 2) >= 0 ? 1 : -1, [x, z, ux, uz] = on(Math.max(1, Math.min(len - 1, s)), 1.2 * d); b.o.visible = Math.hypot(x - p.x, z - p.z) < F; b.o.position.set(x, -0.46 + Math.sin(T * 1.1 + i) * 0.03, z); b.o.scale.setScalar(0.7); b.o.rotation.set(Math.sin(T * 0.9 + i) * 0.03, Math.atan2(-uz * d, ux * d), Math.sin(T + i) * 0.02, 'YXZ'); });
  if (LIFE.dol) lfDone(LIFE.dol, 0); LIFE.spl.forEach(m => { m.visible = false; }); const dc = [0, 0]; let ri = 0;
  if (p.y <= 60) for (let i = 0; i < 26; i++) { const [cx, cz] = on(len * (0.03 + 0.94 * hash3(i, 3, 7)), (hash3(i, 5, 7) - 0.5) * 4), a = T * (i % 2 ? 0.3 : -0.26) + i, x = cx + Math.cos(a) * 1.1, z = cz + Math.sin(a) * 1.1, s = i % 2 ? 1 : -1, m = i % 2; if (Math.hypot(x - p.x, z - p.z) > 60 || dc[m] > 15) continue; lfSet(LIFE.duck[m], dc[m]++, x, -0.33 + Math.sin(T * 1.8 + i) * 0.01, z, Math.atan2(-Math.cos(a) * s, -Math.sin(a) * s), 0, 0, 1); if (ri < 32) lfSet(LIFE.rip, ri++, x, -0.32, z, 0, 0, 0, 0.6 + (T * 0.45 + i * 0.3) % 1 * 0.7); }
  LIFE.duck.forEach((im, i) => lfDone(im, dc[i])); lfDone(LIFE.rip, ri); let kf = 0;
  if (dk < 0.55 && p.y <= 60) for (const g of LP.greens) { if (Math.hypot(g.x - p.x, g.z - p.z) > 45) continue; for (let i = 0; i < 9 && kf < 36; i++) { const t = T * (0.6 + hash3(i, 1, 3) * 0.4) + i * 2.1, x = g.x + Math.sin(t * 0.5 + i) * g.r * 0.8, z = g.z + Math.cos(t * 0.43 + i * 2) * g.r * 0.7; lfSet(LIFE.fly, kf++, x, 0.6 + (i % 4) * 0.2 + Math.sin(t * 3) * 0.15, z, t, 0.25, 0, 1); } } lfDone(LIFE.fly, kf);
};
