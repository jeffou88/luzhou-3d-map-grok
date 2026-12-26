'use strict';
// ===== 候車亭裡的「下一班」電子看板 =====
// 整個小鎮只有一塊，永遠掛在離鏡頭最近的那一站（2 次繪製）；半秒算一次，字有變才重畫。
const ARV = { g: null, bad: false, t: -9, key: '' };
function arvEta(k, st) {                                            // 這台車還有幾分鐘到這站（遊戲裡的分鐘；正停在站上是 0）；不停這站就回 null
  if (DRIVE && DRIVE.k === k) return null; const L = tramLine(k); let u, lap, T;
  if (L === LINE_LOOP) { lap = TRAM_LAP; if (!ARV.loop) { let a = 0; ARV.loop = LEGS.map(l => { const r = a; a += TRAM_DWELL + l.t; return r; }); } T = ARV.loop; u = S.clock + TRAM_OFFSET[k]; } else { lap = L.lap; T = L.T; u = ((S.day || 1) - 1) * 1440 + S.clock - L.lag + L.off[k - L.k0]; }
  let b = null; L.stops.forEach((o, i) => { if ((o.sta || o) !== st) return; let d = ((T[i] - u) % lap + lap) % lap; if (lap - d < TRAM_DWELL) d = 0; if (!b || d < b.d) b = { d, k, to: L.stops[(i + 1) % L.stops.length].name }; }); return b;
}
function arvInit() {
  const g = ARV.g = new THREE.Group(); g.userData.noShadow = true; ARV.cv = document.createElement('canvas'); ARV.cv.width = 512; ARV.cv.height = 176; ARV.tx = new THREE.CanvasTexture(ARV.cv);
  const P = [[new THREE.BoxGeometry(1.06, 0.4, 0.07), lfM(0, 0, 0), '#23292e', null], [new THREE.BoxGeometry(1.1, 0.03, 0.1), lfM(0, 0.2, 0), '#3c7a5a', null]]; [-0.4, 0.4].forEach(x => P.push([new THREE.CylinderGeometry(0.012, 0.012, 0.16, 6), lfM(x, 0.28, 0), '#8d949b', null])); g.add(new THREE.Mesh(lfMerge(P), new THREE.MeshLambertMaterial({ vertexColors: true }))); P.forEach(q => q[0].dispose());
  const G = new THREE.BufferGeometry(), w = 0.5, h = 0.172, z = 0.037; G.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-w, -h, z, w, -h, z, w, h, z, -w, h, z, w, -h, -z, -w, -h, -z, -w, h, -z, w, h, -z]), 3)); G.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1]), 2)); G.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]); g.add(new THREE.Mesh(G, new THREE.MeshBasicMaterial({ map: ARV.tx }))); POV.scene.add(g);
}
function arvFrame(T) {
  if (ARV.bad || Math.abs(T - ARV.t) < 0.5) return; ARV.t = T;
  try {
    if (!ARV.g) arvInit(); const c = POV.cam.position; let st = null, bd = 16; ALL_STOPS.forEach(s => { const p = s.plat, d = Math.hypot((p.x0 + p.x1) / 2 - c.x, (p.y0 + p.y1) / 2 - c.z); if (d < bd) { bd = d; st = s; } }); ARV.g.visible = !!st || !POV.warmed; if (!st) return;
    if (ARV.st !== st) { ARV.st = st; const p = st.plat, ax = st.axis === 'x', e = { '-y': [0, -1], '+y': [0, 1], '+x': [1, 0], '-x': [-1, 0] }[st.road], w = p.x1 - p.x0, d = p.y1 - p.y0, off = Math.min(ax ? d : w, 1.6) * 0.5 - (ax ? d : w) / 2 + 0.15; ARV.g.position.set((p.x0 + p.x1) / 2 + e[0] * off, 1.96, (p.y0 + p.y1) / 2 + e[1] * off); ARV.g.rotation.y = ax ? Math.PI / 2 : 0; }
    const L = TRAMS.map(k => arvEta(k, st)).filter(Boolean).sort((a, b) => a.d - b.d).slice(0, 2), key = st.name + L.map(o => [o.k, Math.ceil(o.d)]).join(); if (key === ARV.key) return; ARV.key = key;
    const x = ARV.cv.getContext('2d'), F = '"Noto Serif TC", "Noto Serif JP", "PMingLiU", serif'; x.fillStyle = '#0d1114'; x.fillRect(0, 0, 512, 176); x.textBaseline = 'middle'; x.fillStyle = '#8fd6a8'; x.font = `bold 24px ${F}`; x.textAlign = 'left'; x.fillText('下一班', 16, 22); x.textAlign = 'right'; x.fillText(st.name, 496, 22, 300);
    L.forEach((o, i) => { const y = 72 + i * 64, now = o.d === 0; x.fillStyle = now ? '#8dff9a' : i ? '#d99a45' : '#ffb84d'; x.textAlign = 'left'; x.font = `bold 38px ${F}`; x.fillText(TRAM_LIVERY[o.k % TRAM_LIVERY.length].name, 16, y, 190); x.font = `bold 27px ${F}`; x.fillText(`往${o.to}`, 214, y, 168); x.textAlign = 'right'; x.font = `bold 34px ${F}`; x.fillText(now ? '進站中' : `${Math.ceil(o.d)} 分`, 498, y, 108); }); ARV.tx.needsUpdate = true;
  } catch (e) { ARV.bad = true; if (ARV.g) POV.scene.remove(ARV.g); console.warn('下一班看板先不掛', e); }
}
