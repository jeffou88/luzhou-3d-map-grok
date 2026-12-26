'use strict';
// ===== 街上的人與車：方塊人走人行道、店裡用餐，汽機車會跟車、看紅綠燈 =====
const CRW = { LY: 0.42, HY: 0.8, list: [], g: null, bad: false, near: [], t: -9, u: { value: 0 }, CAP: { low: 26, mid: 44, high: 64 } };
function crowdLooks() { const L = []; for (let i = 0; i < 80 && L.length < 14; i++) { const l = randomLook(); if (!l.vox || l.vox.celeb || l.vox.kimono) continue; l.vox.umbrella = null; L.push(l); } const p = L[4]; if (p) L.push({ ...p, vox: { ...p.vox, phone: 1, shirt: '#e8b04a', sleeve: '#e8b04a' } }); L.push({ ...L[0], vox: { ...L[0].vox, shirt: '#ffffff', sleeve: '#ffffff', hat: 'cap', capColor: '#c8261c', skirt: null } }); return L; }   // 最後兩位：拿手機的人、店員
function crowdGeo(V, sit, hold) {                                           // 一個人併成一塊；第四欄：1/-1 左右腿、2/-2 左右手（走路時在顯示卡上擺動）
  // 頭身比例和機車騎士一樣：全身 1.1、頭 0.3、身寬 0.3（原圖格子裡腿 0～4 格、身體 4～10 格、頭 10～20 格）
  const HD = 0.03, HY = sit ? 0.67 : CRW.HY, BX = 0.043, fy = y => (sit ? (y < 4 ? y * 0.0725 : 0.29 + (y - 4) * 0.0633) : y < 4 ? y * CRW.LY / 4 : CRW.LY + (y - 4) * (CRW.HY - CRW.LY) / 6);
  const P = [], B = (w, h, d, col, x, y, z, f) => { if (y >= 14) { P.push([new THREE.BoxGeometry(w * HD, h * HD, d * HD), lfM(x * HD, HY + (y - 10) * HD, z * HD), col, null]); return; } const a = fy(y - h / 2), b = fy(y + h / 2); P.push([new THREE.BoxGeometry(w * BX, b - a, d * 0.05), lfM(x * BX, (a + b) / 2, z * 0.05), col, f ? () => f : null]); };
  if (V.phone) { hold = 1; B(4.6, 2.6, 0.7, '#23262b', 3.4, 11.6, 8); B(4, 2, 0.2, '#9fd4ee', 3.4, 11.6, 7.6); }
  [[-1.75, 1], [1.75, -1]].forEach(([x, f]) => { if (sit) { B(3.5, 1.9, 6.5, V.pants, x, 4.9, 3.2); B(3.4, 5, 2.8, V.pants, x, 2.6, 5.2); B(3.5, 1.4, 3.6, V.boots || '#4a3a30', x, 0.3, 5.6); return; } B(3.5, 4, 3.5, V.pants, x, 2, 0, f); if (V.boots) B(3.6, 1.6, 3.6, V.boots, x, 0.8, 0, f); });
  [[-4.5, -2], [4.5, 2]].forEach(([x, f]) => { if (hold && x > 0) { B(2, 2, 7, V.sleeve || V.shirt, 4.2, 9.4, 3.4); B(2, 2.2, 2, V.skin, 4.2, 9.4, 7.6); return; } B(2, 2.5, 2, V.sleeve || V.shirt, x, 8.75, 0, f); B(2, 3, 2, V.skin, x, 6, 0, f); });
  B(7, 6, 3.5, V.shirt, 0, 7, 0); if (V.collar) B(3.2, 2.5, 0.3, V.collar, 0, 8.75, 1.85); if (V.skirt) B(8.6, 3, 4.8, V.skirt, 0, 3.5, 0);
  const st = V.style === 'twin' || V.style === 'bun' ? 'short' : V.style, face = (rows, put) => rows.forEach((r, j) => { for (let i = 0; i < 8;) { let e = i + 1; while (e < 8 && r[e] === r[i]) e++; put(i, e, 20 - (j + 0.5) * 1.25, voxColor(V, r[i])); i = e; } });
  const Q = (w, x, y, z, ry, col) => P.push([new THREE.PlaneGeometry(w * 1.25 * HD, 1.25 * HD), lfM(x * HD, HY + (y - 10) * HD, z * HD, 1, 1, 1, 0, ry), col]);
  face(VOX_TX.front[st], (i, e, y, c) => Q(e - i, -5 + (i + e) * 0.625, y, 5, 0, c)); face(VOX_TX.back[st], (i, e, y, c) => Q(e - i, 5 - (i + e) * 0.625, y, -5, Math.PI, c));
  face(VOX_TX.side[st], (i, e, y, c) => { const z = -5 + (i + e) * 0.625; Q(e - i, 5, y, z, Math.PI / 2, c); Q(e - i, -5, y, z, -Math.PI / 2, c); });
  P.push([new THREE.PlaneGeometry(10 * HD, 10 * HD), lfM(0, HY + 10 * HD, 0, 1, 1, 1, -Math.PI / 2), st === 'bald' ? V.skin : V.hair], [new THREE.PlaneGeometry(10 * HD, 10 * HD), lfM(0, HY, 0, 1, 1, 1, Math.PI / 2), V.skin]);
  if (V.style === 'twin') [-5.8, 5.8].forEach(x => B(1.6, 5, 2.5, V.hair, x, 14.5, -1.25)); if (V.style === 'bun') B(4, 2.5, 4, V.hair, 0, 21.25, -2.5);
  if (V.hat === 'cap') { B(10.3, 4.1, 10.3, V.capColor, 0, 18.55, 0); B(6.4, 0.8, 3, V.capColor, 0, 17, 6.4); } if (V.hat === 'beanie') { B(10.4, 4, 10.4, V.capColor, 0, 19, 0); B(2.4, 1.6, 2.4, '#ffffff', 0, 21.8, 0); } if (V.bow) B(3.3, 2, 2.4, V.bow, 3.6, 20, 0);
  return lfMerge(P);
}
// 找得到一段直路的地方才放人：騎樓外的人行道、巷子兩側、公園步道、廟埕
function crowdPlan() {
  const L = CRW.list = [], run = (x, z, ux, uz, ok, max) => { let a = 0, b = 0; if (!ok(x, z)) return null; while (a < max && ok(x - ux * (a + 0.5), z - uz * (a + 0.5))) a += 0.5; while (b < max && ok(x + ux * (b + 0.5), z + uz * (b + 0.5))) b += 0.5; return a + b > 3 ? [x - ux * a, z - uz * a, x + ux * b, z + uz * b] : null; };
  const add = (q, k) => { if (!q) return; const l = Math.hypot(q[2] - q[0], q[3] - q[1]); L.push({ q, l, v: 0.55 + lpRnd(k, 1, 91) * 0.4, ph: lpRnd(k, 2, 92) * 200, st: 1 + lpRnd(k, 3, 93) * 5, s: 0.94 + lpRnd(k, 4, 94) * 0.14, i: L.length }); };
  const walk = (x, z) => lpAt(x, z) === 2, street = (x, z) => { const g = lpAt(x, z); return g === 1 || g === 2; };
  LP.lots.forEach((l, k) => { if (l.far) return; const c = Math.cos(l.rot), s = Math.sin(l.rot), h = lpRnd(l.x, l.z, 95); if (l.arc) { for (let j = 0; j < (l.main ? 2 : 1); j++) if (lpRnd(l.x + j * 9, l.z, 95) < (l.main ? 0.9 : 0.6)) { const o = l.d / 2 + 0.16 + (j ? 0.45 : 0) + (h * 13 % 1) * 0.14; add(run(l.x + s * o, l.z + c * o, c, -s, walk, 9), k * 2 + j); } } else if (h < 0.16) { const o = l.d / 2 + 0.75; add(run(l.x + s * o, l.z + c * o, c, -s, street, 9), k); } });
  LP.greens.forEach((g, i) => { const r = lpZone(g.x, g.z) || 0, c = Math.cos(r), s = Math.sin(r), e = g.r * 0.9; for (let k = 0; k < 3; k++) { const o = (k - 1) * 0.35; add(k === 1 ? [g.x - s * e * 0.8, g.z - c * e * 0.8, g.x + s * e * 0.8, g.z + c * e * 0.8] : [g.x - c * e + s * o, g.z + s * e + c * o, g.x + c * e + s * o, g.z - s * e + c * o], i * 7 + k); } });
  Object.values(LP.marks).forEach((m, i) => { const c = Math.cos(m.rot), s = Math.sin(m.rot); for (let k = 0; k < 4; k++) { const o = m.d / 2 + 1 + k * 0.45, x = m.x + s * o + c * (k - 1.5) * m.w * 0.2, z = m.z + c * o - s * (k - 1.5) * m.w * 0.2; add(run(x, z, c, -s, (a, b) => { const g = lpAt(a, b); return g === 2 || g === 6 || g === 4; }, 4), i * 9 + k + 500); } });
  { const C = LP.canalC; for (let i = 1; i < C.length - 1; i++) [-13.6, 13.6].forEach((o, j) => { const [ax, az] = C[i], [bx, bz] = C[i + 1], l = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / l * o, nz = (bx - ax) / l * o; add([ax + nx, az + nz, ax + (bx - ax) * Math.min(1, 24 / l) + nx, az + (bz - az) * Math.min(1, 24 / l) + nz], i * 3 + j + 900); }); }
  LZ.sit.forEach(([x, z, r, sit], i) => L.push({ at: [x, z, r], sit, s: 1, ph: i, i: L.length }));
}
function crowdAt(o, T) { if (o.at) return { x: o.at[0], z: o.at[1], r: o.at[2], mv: 0 }; const w = o.l / o.v, P = 2 * (w + o.st), t = (T + o.ph) % P, [a, b, c, d] = o.q, r = Math.atan2(c - a, d - b); if (t < w) { const u = t / w; return { x: a + (c - a) * u, z: b + (d - b) * u, r, mv: 1 }; } if (t < w + o.st) return { x: c, z: d, r: r + 1.2, mv: 0 }; if (t < 2 * w + o.st) { const u = 1 - (t - w - o.st) / w; return { x: a + (c - a) * u, z: b + (d - b) * u, r: r + Math.PI, mv: 1 }; } return { x: a, z: b, r: r + 1.8, mv: 0 }; }
function crowdInit() {
  const N = 40, g = CRW.g = new THREE.Group(), m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = sh => { sh.uniforms.uCT = CRW.u; const leg = CRW.LY.toFixed(4), arm = CRW.HY.toFixed(4);
    sh.vertexShader = 'uniform float uCT; attribute float flap; attribute vec2 aGo;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
 if(abs(flap)>.5){ float py=abs(flap)>1.5?${arm}:${leg}, a=sin(uCT*8.+aGo.x)*aGo.y*sign(flap), y=transformed.y-py, z=transformed.z; transformed.y=py+y*cos(a)-z*sin(a); transformed.z=y*sin(a)+z*cos(a); }`); }; m.customProgramCacheKey = () => 'crowd';
  const mk = (l, sit) => { const geo = crowdGeo(l.vox, sit), im = new THREE.InstancedMesh(geo, m, N); im.go = new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2); geo.setAttribute('aGo', im.go); im.frustumCulled = false; im.count = 0; im.castShadow = im.receiveShadow = true; g.add(im); return im; }, L = CRW.looks = crowdLooks(); CRW.im = L.map(l => mk(l)); CRW.sit = L.slice(0, 6).map(l => mk(l, 1));
  const s = CRW.sh = new THREE.InstancedMesh(new THREE.CircleGeometry(0.21, 12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#1c2430', transparent: true, opacity: 0.26, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -40 }), 80); s.frustumCulled = false; s.count = 0; g.add(s);
  CRW.M = new THREE.Matrix4(); CRW.Q = new THREE.Quaternion(); CRW.V = new THREE.Vector3(); CRW.S = new THREE.Vector3(); CRW.UP = new THREE.Vector3(0, 1, 0); POV.scene.add(g);
}
function crowdFrame(T) {
  if (CRW.bad) return;
  try {
    if (!CRW.g) crowdInit(); CRW.u.value = T % 3600; const c = POV.cam.position; CRW.g.visible = c.y < 50; if (!CRW.g.visible) return;
    const fx = -Math.sin(POV.yaw), fz = -Math.cos(POV.yaw);
    if (Math.abs(T - CRW.t) > 0.4) { CRW.t = T; const cap = Math.round((CRW.CAP[GFX.cur.id] || 24) / (TRIM.n ? 1.6 : 1)); CRW.near = CRW.list.map(o => { const a = crowdAt(o, T), dx = a.x - c.x, dz = a.z - c.z, d = Math.hypot(dx, dz); return [d + (dx * fx + dz * fz < -2 ? 40 : 0), o, d]; }).filter(q => q[2] < 62).sort((a, b) => a[0] - b[0]).slice(0, cap).map(q => q[1]); }   // 半秒挑一次離鏡頭最近、在前方的
    const K = L => L.forEach(im => { im.count = 0; }); K(CRW.im); K(CRW.sit); let n = 0;
    CRW.near.forEach(o => {
      const a = crowdAt(o, T), d = c.y < 2.4 ? Math.hypot(a.x - c.x, a.z - c.z) : 9; if (d < 1) return; const nl = CRW.im.length, im = o.sit ? CRW.sit[o.i % CRW.sit.length] : o.at ? CRW.im[nl - 1] : CRW.im[o.i % (nl - 1)]; if (im.count >= 40) return;
      o.r = o.r === undefined ? a.r : o.r + Math.atan2(Math.sin(a.r - o.r), Math.cos(a.r - o.r)) * 0.14; o.x = a.x; o.z = a.z; CRW.Q.setFromAxisAngle(CRW.UP, o.r); CRW.V.set(a.x, (o.at ? 0.05 : 0.02) + (a.mv ? Math.abs(Math.sin(T * 8 + o.ph)) * 0.012 : 0), a.z); CRW.S.setScalar(o.s); im.setMatrixAt(im.count, CRW.M.compose(CRW.V, CRW.Q, CRW.S)); im.go.setXY(im.count, o.ph, a.mv ? 0.55 : 0); im.count++;
      if (!o.at) { CRW.V.y = 0.03; CRW.sh.setMatrixAt(n++, CRW.M.compose(CRW.V, CRW.Q, CRW.S)); }
    });
    CRW.im.concat(CRW.sit).forEach(im => { im.visible = im.count > 0 || !POV.warmed; im.instanceMatrix.needsUpdate = im.go.needsUpdate = true; }); CRW.sh.count = n; CRW.sh.instanceMatrix.needsUpdate = true;
  } catch (e) { CRW.bad = true; if (CRW.g) POV.scene.remove(CRW.g); console.warn('街上的行人先不畫', e); }
}
// 點到哪一位路人（螢幕上的距離），沒有就回傳 null
function crowdPick(px, py, rect) { const v = new THREE.Vector3(); let b = null, bd = 1e9; CRW.near.forEach(o => { if (o.at || o.x === undefined) return; v.set(o.x, 0.6, o.z).project(POV.cam); if (v.z > 1) return; const x = rect.left + (v.x + 1) / 2 * rect.width, y = rect.top + (1 - v.y) / 2 * rect.height, d3 = Math.hypot(o.x - POV.cam.position.x, POV.cam.position.y - 0.6, o.z - POV.cam.position.z), R = Math.max(14, rect.height * 0.55 / d3), d = Math.hypot(x - px, y - py); if (d < R && d3 < 45 && d3 < bd && ![0.2, 0.35, 0.5, 0.65, 0.8, 0.92].some(t => { const X = POV.cam.position.x + (o.x - POV.cam.position.x) * t, Z = POV.cam.position.z + (o.z - POV.cam.position.z) * t, g = lpAt(X, Z); return (g === 3 || g === 7) && droneTop(X, Z) > POV.cam.position.y + (0.6 - POV.cam.position.y) * t; })) { bd = d3; b = o; } }); return b; }

// ---------- 車流 ----------
// 把車子拉到真實比例：輪子附近等比放大保持正圓，長度由車身吸收
function trfShape(geo, k) {
  const [L, H, W] = TRF_DIM[k], K = CAR_TYPES[k], h0 = CAR_Y(Math.max(...K.prof.map(p => p[1]))), wr = k.startsWith('bus') ? 0.21 : 0.17, kw = k.startsWith('bus') ? 1.4 : 1.2, R = wr + 0.03, l0 = K.L / 2 + 0.03, l1 = L / 2, C = K.wheels.map(u => u - K.L / 2);
  const X = [[-l0, -l1]]; { const free = 2 * l0 - 4 * R, q = (2 * l1 - 4 * R * kw) / free; let a = -l0, b = -l1; C.forEach(c => { b += (c - R - a) * q; X.push([c - R, b]); b += 2 * R * kw; a = c + R; X.push([a, b]); }); X.push([l0, l1]); } const Y = [[0, 0], [2 * wr, 2 * wr * kw], [h0, H]], sz = W / 0.84;
  const map = (T, v) => { let i = 0; while (i < T.length - 2 && v > T[i + 1][0]) i++; const [a, b] = T[i], [c, d] = T[i + 1], m = (d - b) / (c - a); return [b + (v - a) * m, m]; };
  const p = geo.attributes.position, n = geo.attributes.normal; for (let i = 0; i < p.count; i++) { const [x, a] = map(X, p.getX(i)), [y, b] = map(Y, p.getY(i)); p.setXYZ(i, x, y, p.getZ(i) * sz); if (n) { const u = n.getX(i) / a, v = n.getY(i) / b, w = n.getZ(i) / sz, l = Math.hypot(u, v, w) || 1; n.setXYZ(i, u / l, v / l, w / l); } } return geo;
}
function trafficInit() {
  const g = TRF.g = new THREE.Group(); POV.scene.add(g); const inst = (geo, m, n) => { const o = new THREE.InstancedMesh(geo, m, n); o.frustumCulled = false; o.count = 0; g.add(o); return o; };
  const cnt = {}; TRF.L.forEach(r => r.cars.forEach(o => { cnt[o.k] = (cnt[o.k] || 0) + 1; }));   // 車子總數固定，全部都留位子，才不會有的畫有的不畫
  Object.keys(cnt).filter(k => k !== 'bike').forEach(k => { const G = buildCar3(k); mergeGroup(G); bakePhong(G); G.updateMatrixWorld(true); const L = []; G.traverse(o => { if (!o.isMesh) return; const geo = trfShape(o.geometry.clone().applyMatrix4(o.matrixWorld), k), im = inst(geo, o.material, cnt[k] || 1); im.castShadow = im.receiveShadow = !o.material.transparent; im.renderOrder = o.renderOrder; L.push(im); }); TRF.im[k] = L; });
  const b = inst(lzScooterGeo(1), new THREE.MeshLambertMaterial({ vertexColors: true }), cnt.bike); b.castShadow = true; b.count = cnt.bike; for (let i = 0; i < cnt.bike; i++) b.setColorAt(i, new THREE.Color('#fff')); TRF.im.bike = [b];
  const n = (LZ.lights || []).length; if (n) { TRF.lt = inst(new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff' }), n); TRF.lt.count = n; const M = new THREE.Matrix4(); LZ.lights.forEach((l, i) => TRF.lt.setColorAt(i, new THREE.Color('#fff'))); TRF.lm = M; }
  TRF.M = new THREE.Matrix4(); TRF.S = new THREE.Vector3(); TRF.C = LZ_BIKE.map(c => new THREE.Color(c)); TRF.LC = ['#ff3b2e', '#ffc23a', '#4dffa0'].map(c => new THREE.Color(c));
}
function trafficFrame(T) {
  if (TRF.bad) return;
  try {
    if (!TRF.g) { trafficPlan(); trafficInit(); } const dt = Math.min(0.1, Math.max(0, T - (TRF.t || T))); TRF.t = T; const c = POV.cam.position, F = Math.min(POV.fogFar || 100, 300), M = TRF.M, foot = c.y < 2.2, fx = c.x, fz = c.z; TRF.g.visible = c.y < 140; if (!TRF.g.visible) return;
    Object.values(TRF.im).forEach(L => { L[0].n = 0; }); if (LMP.b && !TRF.b) { TRF.b = new THREE.InstancedMesh(LMP.b.geometry, LMP.b.material, 70); TRF.b.frustumCulled = false; TRF.b.renderOrder = 2; TRF.g.add(TRF.b); } let nb = 0; const dk = darkness(), beam = TRF.b && dk > 0.05 && GFX.cur.key !== 'min';
    TRF.acc = Math.min(0.12, (TRF.acc || 0) + dt); if (TRF.acc >= 0.03) { trafficStep(TRF.acc, T, foot ? { x: fx, z: fz } : null); TRF.acc = 0; }   // 每秒算 30 次就夠，中間的畫面照車速往前推
    TRF.L.forEach(r => r.cars.forEach(o => {
      if (o.x === undefined) return; const { ux, uz } = o, x = o.x + ux * o.v * TRF.acc, z = o.z + uz * o.v * TRF.acc; const d = Math.hypot(x - fx, z - fz); if (d > F || (foot && d < 0.7)) return; const L = trfLen(o.k), ya = Math.atan2(-uz, ux); o.r = o.r === undefined ? ya : o.r + Math.atan2(Math.sin(ya - o.r), Math.cos(ya - o.r)) * Math.min(1, dt * 9);
      const S = TRF.im[o.k], im = S[0], k = Math.min(1, (F - d) / 12, r.exit ? (r.len - o.s) / 3 : 1, !o.tu && r.stops.length && TRF.entry.includes(r) ? o.s / 3 + 0.05 : 1); if (k < 0.05 || im.n >= im.instanceMatrix.count) return; M.makeRotationY(o.r + (r.bike ? Math.PI / 2 : 0)); if (k < 1) M.scale(TRF.S.setScalar(k)); M.setPosition(x, 0.02, z); S.forEach(q => q.setMatrixAt(im.n, M)); if (r.bike) im.setColorAt(im.n, TRF.C[o.c]); im.n++;
      if (beam && nb < 70 && d < 70) { M.makeRotationY(o.r).setPosition(x + ux * L / 2, 0, z + uz * L / 2); TRF.b.setMatrixAt(nb++, M); }
    }));
    Object.values(TRF.im).forEach(S => S.forEach(q => { q.count = S[0].n; q.visible = q.count > 0 || !POV.warmed; q.instanceMatrix.needsUpdate = true; if (q.instanceColor) q.instanceColor.needsUpdate = true; })); if (TRF.b) { TRF.b.visible = !!beam; TRF.b.count = nb; TRF.b.instanceMatrix.needsUpdate = true; }
    if (TRF.lt && Math.abs(T - (TRF.l0 || -9)) > 0.3) { TRF.l0 = T; LZ.lights.forEach((l, i) => { const s = lzLight(l.q, l.ri, T), o = l.hx + [-0.25, 0, 0.25][s]; TRF.lt.setMatrixAt(i, TRF.lm.makeTranslation(l.x + o * Math.cos(l.r) + 0.14 * Math.sin(l.r), 3.345, l.z - o * Math.sin(l.r) + 0.14 * Math.cos(l.r))); TRF.lt.setColorAt(i, TRF.LC[s]); }); TRF.lt.instanceMatrix.needsUpdate = TRF.lt.instanceColor.needsUpdate = true; }
  } catch (e) { TRF.bad = true; if (TRF.g) POV.scene.remove(TRF.g); console.warn('車流先不畫', e); }
}
