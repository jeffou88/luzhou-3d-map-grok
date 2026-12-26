'use strict';
// ===== 3D 夜晚：公園步道旁的石燈籠（跟 2D 同一批位置）、汽車和電車的車燈照亮路面 =====
// 燈籠一次畫完、車燈的光一次畫完；極省電不畫車燈光；出錯就關掉。
const LMP = { g: null, bad: false };
function lampInit() {
  const g = LMP.g = new THREE.Group(), M = new THREE.Matrix4(), inst = (geo, m, n) => { const o = new THREE.InstancedMesh(geo, m, n); o.frustumCulled = false; g.add(o); return o; };
  // 春日燈籠：六角台座、細柱、中台、火袋、傘蓋、寶珠
  const cyl = (r0, r1, h, y, c, n = 6) => [new THREE.CylinderGeometry(r0, r1, h, n), lfM(0, y, 0), c], a = '#b9b5a8', b = '#9f9b8f', d = '#86837a', S1 = [cyl(0.2, 0.24, 0.07, 0.035, d), cyl(0.13, 0.17, 0.05, 0.095, b), cyl(0.062, 0.075, 0.36, 0.3, a, 8), cyl(0.18, 0.1, 0.07, 0.515, b)];
  for (let i = 0; i < 6; i++) { const q = i / 6 * 6.2832; S1.push([new THREE.BoxGeometry(0.03, 0.17, 0.03), lfM(Math.sin(q) * 0.115, 0.635, Math.cos(q) * 0.115), a]); }
  S1.push(cyl(0.085, 0.235, 0.1, 0.77, v => v.y < 0.73 ? d : '#8f9080'), cyl(0.235, 0.215, 0.025, 0.71, d), [lfBall(8), lfM(0, 0.855, 0, 0.045, 0.055, 0.045), b]);
  LMP.s = inst(lfMerge(S1), new THREE.MeshLambertMaterial({ vertexColors: true }), PK_LAN.length); LMP.s.castShadow = true;
  LMP.f = inst(new THREE.CylinderGeometry(0.1, 0.1, 0.16, 6), new THREE.MeshBasicMaterial({ color: '#cfc4a4' }), PK_LAN.length); LMP.f.userData.noShadow = true;
  PK_LAN.forEach(([x, z], i) => { LMP.s.setMatrixAt(i, M.makeTranslation(x, 0, z)); LMP.f.setMatrixAt(i, M.makeTranslation(x, 0.635, z)); });
  // 車燈的光：貼在路面上，近亮遠暗
  const t = canvasTex(128, 64, (c, w, h) => { const I = c.createImageData(w, h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const u = i / w, v = Math.abs((j + 0.5) / h * 2 - 1), e = 0.34 + u * 0.62, k = Math.max(0, 1 - v / e), o = (j * w + i) * 4; I.data[o] = I.data[o + 1] = I.data[o + 2] = 255; I.data[o + 3] = 255 * Math.pow(k, 0.8) * Math.pow(1 - u, 1.5) * Math.min(1, u * 14 + 0.25); } c.putImageData(I, 0, 0); });
  LMP.b = inst(new THREE.PlaneGeometry(5, 2.4).rotateX(-Math.PI / 2).translate(2.5, 0.035, 0), new THREE.MeshBasicMaterial({ map: t, color: '#ffe3a6', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -60 }), 40);
  LMP.b.renderOrder = 2; LMP.b.userData.noShadow = true; LMP.m = M; POV.scene.add(g);
}
function lampFrame(T) {
  if (LMP.bad) return;
  try {
    if (!LMP.g) lampInit(); const dk = darkness(), c = POV.cam.position, F = POV.fogFar || 60;
    LMP.s.visible = LMP.f.visible = Math.hypot(c.x - 11, c.z - 21) < F + 14; LMP.f.material.color.setRGB(0.81 + dk * 0.19, 0.77 + dk * (0.02 + 0.03 * Math.sin(T * 6)), 0.64 - dk * 0.16);
    const on = LMP.b.visible = dk > 0.05 && GFX.cur.key !== 'min'; if (!on) return; LMP.b.material.opacity = dk * 0.85; let n = 0;
    const put = (m, L, own) => { if (n >= 40 || !m || (!m.visible && !own) || Math.abs(m.position.x - c.x) + Math.abs(m.position.z - c.z) > F * 1.4) return; const r = m.rotation.y; LMP.m.makeRotationY(r).setPosition(m.position.x + Math.cos(r) * L / 2, 0, m.position.z - Math.sin(r) * L / 2); if (own) LMP.m.scale(LMP.v || (LMP.v = new THREE.Vector3(2.1, 1, 1.5))); LMP.b.setMatrixAt(n++, LMP.m); };
    ROAD_CARS.forEach((rc, i) => (POV.cars[i] || []).forEach(m => put(m, CAR_TYPES[rc[0]].L)));
    POV.trams.forEach((k, i) => put(k[0], 2.2, POV.a && POV.a.kind === 'tram' && POV.a.k === i)); LMP.b.count = n; LMP.b.instanceMatrix.needsUpdate = true;
  } catch (e) { LMP.bad = true; if (LMP.g) POV.scene.remove(LMP.g); console.warn('石燈籠與車燈先關掉', e); }
}
