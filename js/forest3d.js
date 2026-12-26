'use strict';
// ===== 3D 的樹林與分塊載入 =====
// 樹：每種樹先長好三棵樣本，整張地圖共用；每一幀只擺鏡頭看得到的那些，遠的換成葉片少的版本。
// 新區域（SCENERY 裡標了 far 的）：地圖切成 30 公尺一塊，走近了才蓋，進 3D 不必等整張地圖。

const FOREST = { parts: {}, L: [], g: null, key: '' };
const F_VAR = 3, F_FAR = 34;                                       // 樣本數；超過幾公尺用簡單版
const F_WIND = { value: 0 };
function forestMat(src) {                                          // 葉片：跟著風輕輕搖
  const m = src.clone(); m.vertexColors = true; m.color.set('#ffffff');
  m.onBeforeCompile = sh => { sh.uniforms.uT = F_WIND; sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\n float wq=instanceMatrix[3].x*.7+instanceMatrix[3].z*.5; transformed.x+=(sin(uT*1.1+wq)+sin(uT*2.7+wq*2.+position.y*2.)*.35)*position.y*.011; transformed.z+=cos(uT*.9+wq)*position.y*.007;\n#endif'); };
  m.userData = { wind: 2 }; return leafLight(m);
}
// 把一組零件（位置＋顏色）烤成一個幾何
function bakeGeo(list) {                                           // list：[幾何, 矩陣, 顏色]
  let n = 0, uv = true; list.forEach(([g]) => { n += g.index ? g.index.count : g.attributes.position.count; if (!g.attributes.uv) uv = false; });
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), U = uv ? new Float32Array(n * 2) : null, v = new THREE.Vector3(), nm = new THREE.Matrix3(); let w = 0;
  list.forEach(([g, M, c, fn]) => {
    const p = g.attributes.position, q = g.attributes.normal, u = g.attributes.uv, ix = g.index, k = ix ? ix.count : p.count; nm.getNormalMatrix(M);
    for (let i = 0; i < k; i++, w++) {
      const j = ix ? ix.getX(i) : i; v.fromBufferAttribute(p, j); const cc = fn ? fn(v) : c; v.applyMatrix4(M); P[w * 3] = v.x; P[w * 3 + 1] = v.y; P[w * 3 + 2] = v.z;
      v.fromBufferAttribute(q, j).applyMatrix3(nm).normalize(); N[w * 3] = v.x; N[w * 3 + 1] = v.y; N[w * 3 + 2] = v.z; C[w * 3] = cc.r; C[w * 3 + 1] = cc.g; C[w * 3 + 2] = cc.b; if (U) { U[w * 2] = u.getX(j); U[w * 2 + 1] = u.getY(j); }
    }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); if (U) g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); return g;
}
// 松、杉、白楊：一層層的枝（不用貼圖）；雪國的樹上面積雪
function coniferGeo(sp, v, far) {
  const R = natRand(v * 7 + 3, sp.length, 5), L = [], Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), E = new THREE.Euler(), snow = sp === 'snowpine', pop = sp === 'poplar', H = pop ? 8.2 : 6.4, W = pop ? 0.85 : 1.6;
  const put = (geo, x, y, z, sx, sy, sz, ry, rx, c, fn) => L.push([geo, new THREE.Matrix4().compose(V.set(x, y, z), Q.setFromEuler(E.set(rx || 0, ry || 0, 0)), S.set(sx, sy, sz)).clone(), c, fn]);
  put(new THREE.CylinderGeometry(0.4, 1, 1, 6, 1, true), 0, H * 0.4, 0, 0.17, H * 0.8, 0.17, 0, 0, new THREE.Color('#5a4433'));
  const G = (pop ? ['#6f9a3c', '#86b04a', '#5d8a36'] : ['#2f5f3c', '#3a6f45', '#27523a']).map(c => new THREE.Color(c)), SN = new THREE.Color('#f4f8fc'), T = new THREE.Color();
  if (pop) { const b = new THREE.IcosahedronGeometry(1, far ? 1 : 2); for (let i = 0; i < (far ? 6 : 14); i++) { const f = i / (far ? 6 : 14), y = 1.3 + f * (H - 1.6), r = W * Math.sin(Math.PI * Math.min(1, 0.2 + f * 0.8)) * 0.9 + 0.1, base = G[i % 3]; put(b, (R() - 0.5) * 0.35, y, (R() - 0.5) * 0.35, r, r * 1.5, r, R() * 6, 0, base, p => T.copy(base).offsetHSL(0, 0, p.y * 0.07 + (hash3(p.x * 9, p.y * 9, p.z * 9) - 0.5) * 0.08)); } return bakeGeo(L); }
  const rows = far ? 9 : 17, seg = far ? 8 : 15;
  for (let i = 0; i < rows; i++) {
    const f = i / (rows - 1), y = 0.75 + f * (H - 1.35), r = W * (1 - f * 0.93), h = 0.78 * (1 - f * 0.3), g = new THREE.ConeGeometry(1, 1, seg, 2, true), p = g.attributes.position, ph = R() * 6;
    for (let k = 0; k < p.count; k++) { const a = Math.atan2(p.getZ(k), p.getX(k)), low = p.getY(k) < -0.4, j = 0.62 + 0.5 * hash3(Math.round(a * 20), i, v + 2); if (p.getY(k) < 0.4) { p.setX(k, p.getX(k) * j); p.setZ(k, p.getZ(k) * j); } if (low) p.setY(k, p.getY(k) - 0.18 * hash3(i, Math.round(a * 20), v)); }
    g.computeVertexNormals(); const base = G[i % 3];
    put(g, 0, y + h * 0.4, 0, r, h, r, ph, 0, base, q => { const t = q.y + 0.5; return snow && t > 0.14 + 0.2 * hash3(Math.round(q.x * 9), i, Math.round(q.z * 9)) ? SN : T.copy(base).offsetHSL(0, 0, (t - 0.5) * 0.07); });
  }
  return bakeGeo(L);
}
// 一種樹的一棵樣本：回傳要畫的幾個部分（樹幹、葉片；近的再加落葉）
function forestParts(kind, pal, v, far) {
  const id = kind + '|' + (pal === undefined ? '' : pal) + '|' + v + (far ? 'f' : ''); if (FOREST.parts[id]) return FOREST.parts[id];
  const M = FOREST.mats || (FOREST.mats = {});
  if (!CONI.bad && (kind === 'poplar' || kind.endsWith('pine'))) try { return (FOREST.parts[id] = kind === 'poplar' ? poplarCards(v, far) : coniferNear(kind, v, far)); } catch (e) { CONI.bad = true; console.warn('細緻杉樹先不用', e); }
  if (['pine', 'snowpine', 'poplar'].includes(kind)) return (FOREST.parts[id] = [{ geo: coniferGeo(kind, v, far), mat: kind === 'poplar' ? M.pop || (M.pop = leafyMat(forestMat(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })), 16, 0.12)) : M.con || (M.con = leafyMat(forestMat(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })), 24, 0.01)) }]);
  const tmp = new THREE.Group(), t = { x: 3.7 + v * 11.3, z: 8.1 + v * 5.9, s: 1, kind, pal }; NAT.trees = [t]; natureTreesFlush(tmp);
  const O = new THREE.Matrix4().makeTranslation(-t.x, 0, -t.z), I = new THREE.Matrix4(), out = [], bark = [], barkM = [], D = new THREE.Vector3(), q = new THREE.Quaternion(), K = new THREE.Vector3();
  tmp.children.forEach(im => {
    const m = im.material, leaf = m.alphaTest && m.side === THREE.DoubleSide, name = leaf ? (kind === 'maple' ? 'maple' : kind === 'ginkgo' ? 'ginkgo' : 'broad') : 'bark'; if (!leaf && m.isMeshBasicMaterial) return;      // 樹影另外畫
    const L = [], fall = leaf && im.count < 40; if (fall && far) return;
    for (let i = 0; i < im.count; i++) {
      if (leaf && !fall && far && i % 6 > 1) continue;             // 遠的只留三分之一葉片，放大補滿
      im.getMatrixAt(i, I); I.premultiply(O); const c = new THREE.Color(1, 1, 1); if (im.instanceColor) c.fromArray(im.instanceColor.array, i * 3);
      I.decompose(D, q, K); if (far && leaf) { K.multiplyScalar(1.6); I.compose(D, q, K); }
      if (!leaf) { if (far && K.x < 0.035) continue; const G = im.geometry.parameters, n = K.x > 0.07 && !far ? 8 : 4, key = 'c' + n + G.radiusTop; L.push([M[key] || (M[key] = new THREE.CylinderGeometry(G.radiusTop, 1, 1, n, 1, true).translate(0, 0.5, 0)), I.clone(), c]); } else L.push([im.geometry, I.clone(), c]);
    }
    if (!leaf) { bark.push(...L); barkM[0] = m; return; }
    const k = name + (fall ? 'g' : ''); if (!M[k]) { if (fall) { M[k] = m.clone(); M[k].vertexColors = true; leafLight(M[k]); } else M[k] = forestMat(m); }
    out.push({ geo: bakeGeo(L), mat: M[k], fall });
  });
  if (bark.length) { if (!M.bark) { M.bark = barkM[0].clone(); M.bark.vertexColors = true; } out.push({ geo: bakeGeo(bark), mat: M.bark }); }
  return (FOREST.parts[id] = out);
}
function forestSet(list) {
  if (FOREST.g) { POV.scene.remove(FOREST.g); FOREST.g.traverse(o => { if (o.isInstancedMesh && o.dispose) o.dispose(); }); }
  const g = FOREST.g = new THREE.Group(), B = new Map(), dep = {}; FOREST.key = '';
  const hiPal = (kind, h) => kind === 'maple' ? ['#d66838', '#e0823d', '#c85230'][Math.floor(h * 3)] : kind === 'ginkgo' ? '#e5c445' : kind === 'sakura' ? '#eba8bd' : (kind === 'pine' || kind === 'snowpine') ? '#3f6f46' : ['#5f9446', '#6da04d', '#538641', '#79a855'][Math.floor(h * 4)];
  FOREST.L = list.concat(KB_TREES, IC_TREES, GZ_TREES).map(b => {
    const t = natureTree3(b), v = Math.floor(hash3(t.x, t.z, 6) * F_VAR), a = hash3(t.z, t.x, 4) * 6.283, k = t.kind + '|' + (t.pal === undefined ? '' : t.pal);
    const slot = (far, vv) => { const id = k + '|' + vv + far; let q = B.get(id); if (!q) B.set(id, q = { kind: t.kind, pal: t.pal, v: vv, far, n: 0, cap: 0, im: null }); q.cap++; return q; };
    return { x: t.x, y: b.tz || 0, z: t.z, s: t.s * (0.94 + hash3(t.x, t.z, 8) * 0.12), c: Math.cos(a), n: Math.sin(a), col: hiPal(t.kind, hash3(t.x, t.z, 9)), near: slot('', v), far: slot('f', 0) };
  });
  B.forEach(q => { q.make = () => { q.im = forestParts(q.kind, q.pal, q.v, q.far).map(p => { const im = new THREE.InstancedMesh(p.geo, p.mat, q.cap); im.frustumCulled = false; im.count = 0; if (p.fall) im.position.y = 0; else { im.castShadow = !q.far; if (p.mat.map && p.mat.alphaTest) im.customDepthMaterial = dep[p.mat.uuid] || (dep[p.mat.uuid] = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: p.mat.map, alphaTest: p.mat.alphaTest, side: THREE.DoubleSide })); else im.receiveShadow = true; } g.add(im); return im; }); }; });
  FOREST.B = [...B.values()];
  // 樹下的影子：整張地圖一次鋪好
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2), V = new THREE.Vector3(), S = new THREE.Vector3();
  const sh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: canvasTex(64, 64, natShadowTex), transparent: true, depthWrite: false }), FOREST.L.length);
  FOREST.L.forEach((t, i) => sh.setMatrixAt(i, M.compose(V.set(t.x + 0.3, 0.012 + (i % 50) * 0.00004, t.z + 0.35), Q, S.set(t.y ? 0 : t.s * 4.4, t.y ? 0 : t.s * 4.1, 1)))); sh.renderOrder = -1; sh.frustumCulled = false; g.add(sh); FOREST.sh = sh; FOREST.hi = null;
  POV.scene.add(g);
}
function forestHiInit() {
  if (FOREST.hi || typeof farTreeKit !== 'function' || !FOREST.L.length) return;
  const [fg, fm] = farTreeKit(), im = new THREE.InstancedMesh(fg, fm, FOREST.L.length);
  im.frustumCulled = false; im.visible = false; im.userData.noShadow = 1;
  im.setColorAt(0, new THREE.Color('#ffffff'));
  im.count = 0;
  FOREST.g.add(im); FOREST.hi = im; FOREST.hiC = new THREE.Color();
}
function forestFrame(T) {
  F_WIND.value = T; const d = FOREST.D || (FOREST.D = new THREE.Vector3()), p = POV.cam.position; POV.cam.updateMatrixWorld(); POV.cam.getWorldDirection(d);
  const hi = p.y > 55 && typeof farTreeKit === 'function' ? 1 : 0;
  const key = Math.round(p.x * 2) + ',' + Math.round(p.z * 2) + ',' + Math.round(Math.atan2(d.x, d.z) * 24) + ',' + Math.round(POV.cam.fov) + (GFX.cur.key || GFX.cur.id) + '|' + hi; if (key === FOREST.key) return; FOREST.key = key;
  const l = Math.hypot(d.x, d.z) || 1, fx = d.x / l, fz = d.z / l, half = Math.min(1.5, Math.atan(Math.tan(POV.cam.fov * Math.PI / 360) * Math.max(1, POV.cam.aspect)) + 0.24 + Math.abs(d.y) * 0.8), co = Math.cos(half), F = POV.fogFar + 4, near = (GFX.cur.shadow ? F_FAR : 20) - Math.max(0, p.y - 4) * 0.8, keep = Math.max(GFX.cur.shadow ? 15 : 5, p.y * 1.4);
  if (hi) {
    if (!FOREST.hi) forestHiInit();
    if (FOREST.sh) FOREST.sh.visible = false;
    FOREST.B.forEach(q => { if (q.im) q.im.forEach(im => { im.count = 0; im.visible = false; }); });
    const im = FOREST.hi; if (!im) return;
    const e = im.instanceMatrix.array, C = FOREST.hiC; let hn = 0;
    for (const t of FOREST.L) {
      const dx = t.x - p.x, dz = t.z - p.z, r = Math.hypot(dx, dz); if (r > F || (r > keep && (dx * fx + dz * fz) < co * r - 2.5)) continue;
      const o = hn * 16, sh = t.s * 1.55, sy = t.s * 1.75;
      e[o] = t.c * sh; e[o + 1] = 0; e[o + 2] = -t.n * sh; e[o + 3] = 0;
      e[o + 4] = 0; e[o + 5] = sy; e[o + 6] = 0; e[o + 7] = 0;
      e[o + 8] = t.n * sh; e[o + 9] = 0; e[o + 10] = t.c * sh; e[o + 11] = 0;
      e[o + 12] = t.x; e[o + 13] = t.y - 0.05; e[o + 14] = t.z; e[o + 15] = 1;
      im.setColorAt(hn, C.set(t.col).multiplyScalar(1.25)); hn++;
    }
    im.count = hn; im.visible = hn > 0; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
    return;
  }
  if (FOREST.hi) FOREST.hi.visible = false;
  if (FOREST.sh) FOREST.sh.visible = true;
  FOREST.B.forEach(q => { q.n = 0; });
  for (const t of FOREST.L) {
    const dx = t.x - p.x, dz = t.z - p.z, r = Math.hypot(dx, dz); if (r > F || (r > keep && (dx * fx + dz * fz) < co * r - 2.5)) continue;
    const q = r > near ? t.far : t.near; if (!q.im) q.make(); const o = q.n++ * 16, s = t.s;
    for (const im of q.im) { const e = im.instanceMatrix.array; e[o] = t.c * s; e[o + 1] = 0; e[o + 2] = -t.n * s; e[o + 3] = 0; e[o + 4] = 0; e[o + 5] = s; e[o + 6] = 0; e[o + 7] = 0; e[o + 8] = t.n * s; e[o + 9] = 0; e[o + 10] = t.c * s; e[o + 11] = 0; e[o + 12] = t.x; e[o + 13] = t.y; e[o + 14] = t.z; e[o + 15] = 1; }
  }
  FOREST.B.forEach(q => { if (q.im) q.im.forEach(im => { im.count = q.n; im.visible = q.n > 0; im.instanceMatrix.needsUpdate = true; }); });
}

// ---------- 分塊載入 ----------
const TILES = { size: 30, M: new Map(), wait: 0 };
function tilesReset() {
  TILES.M.forEach(t => { if (t.g) tileFree(t); }); TILES.M.clear();
  SCENERY.forEach(b => {
    if (!b.far || b.kind === 'tree') return; const z = TILES.size, i = Math.floor((b.x0 + b.x1) / 2 / z), j = Math.floor((b.y0 + b.y1) / 2 / z), k = i + ',' + j;
    let t = TILES.M.get(k); if (!t) TILES.M.set(k, t = { L: [], x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9, g: null }); t.L.push(b); t.x0 = Math.min(t.x0, b.x0); t.y0 = Math.min(t.y0, b.y0); t.x1 = Math.max(t.x1, b.x1); t.y1 = Math.max(t.y1, b.y1);
  });
}
// 蓋一塊：每次做 ms 毫秒就先停，下一格接著做。同時只蓋一塊（零件先收在共用的地方，混在一起會放錯）
function tileStep(ms) {
  const J = TILES.job, t = J.t, g = J.g, t0 = performance.now(), A = [POV.worldAnims, POV.anims]; POV.worldAnims = POV.anims = t.anims;
  try {
    do {
      if (J.i < t.L.length) { buildScenery3D(g, [t.L[J.i++]]); continue; }
      const s = J.s++; if (s === 0) jpFlush(g); else if (s === 1) mergeStatic(g, t.anims); else if (s === 2) atlasSigns(g); else if (s === 3) { t.lod = povChunkInstances(g); sceneFinish(g); }
      else { TILES.job = null; POV.lodW.push(...t.lod); POV.lod.push(...t.lod); t.g = g; g.updateMatrixWorld = whenSeen; POV.scene.add(g); if (POV.renderer.shadowMap) shadowN = 0; return; }
    } while (performance.now() - t0 < ms);
  } catch (e) { TILES.job = null; t.g = t.g || g; t.lod = t.lod || []; POV.scene.add(g); throw e; } finally { [POV.worldAnims, POV.anims] = A; }
}
function tileFinish() { while (TILES.job) tileStep(1e9); }          // 手上這塊馬上蓋完
function tileStart(t) { t.anims = []; TILES.job = { t, g: new THREE.Group(), i: 0, s: 0 }; }
function tileBuild(t) { const J = TILES.job; tileFinish(); if (J && J.t === t) return; tileStart(t); tileFinish(); }
// 離鏡頭很遠的塊整塊收掉、把顯示卡記憶體還回去，走回來再重蓋。
// 不收的話，空拍自動導覽飛過整張地圖，每一塊都會留在記憶體裡，手機的顯示卡記憶體撐不住，3D 就變白畫面
function tileFree(t) {
  const g = t.g; if (!g) return; POV.scene.remove(g);
  if (t.lod && t.lod.length) { const L = new Set(t.lod); POV.lodW = POV.lodW.filter(m => !L.has(m)); POV.lod = POV.lod.filter(m => !L.has(m)); }
  g.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    [].concat(o.material || []).forEach(m => { if (m && m.map && m.map.isTexture && m.map.image && m.map.image.nodeName === 'CANVAS' && !m.userData.keep) m.map.dispose(); });
  });
  t.g = null; t.lod = null; t.anims = [];
}
const whenSeen = function (f) { if (this.visible) THREE.Object3D.prototype.updateMatrixWorld.call(this, f); };   // 看不到的整塊不用重算位置
// 一開始就蓋好的城區：不會動的零件依位置收成一格格，離太遠整格跳過（幾千個零件不用每幀一個個檢查）
function worldCells(root) {
  root.updateMatrixWorld(true); const Z = 44, C = new Map(), S1 = new THREE.Sphere(), B1 = new THREE.Box3();
  [...root.children].forEach(c => {
    let ok = true; c.traverse(o => { if (o.matrixAutoUpdate || o.userData.dyn || o.userData.ui || !o.visible || o.isLight || o.isSprite || [].concat(o.material || []).some(m => m.fog === false)) ok = false; }); if (!ok) return;
    const box = new THREE.Box3(); c.traverse(o => { if (!o.isMesh) return; if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); S1.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld); box.union(S1.getBoundingBox(B1)); });
    if (box.isEmpty() || !isFinite(box.min.x + box.max.x) || Math.max(box.max.x - box.min.x, box.max.z - box.min.z) > 90) return;
    const k = Math.floor((box.min.x + box.max.x) / 2 / Z) + ',' + Math.floor((box.min.z + box.max.z) / 2 / Z); let q = C.get(k); if (!q) C.set(k, q = { g: new THREE.Group(), box: new THREE.Box3() }); q.box.union(box); q.g.add(c);
  });
  POV.cells = [...C.values()]; POV.cells.forEach(q => { q.g.matrixAutoUpdate = false; root.add(q.g); q.g.updateMatrixWorld(true); q.g.updateMatrixWorld = () => {}; });
}
function tilesFrame(T) {
  const p = POV.cam.position, F = POV.fogFar || 60, todo = [];
  (POV.cells || []).forEach(q => { const b = q.box; q.g.visible = Math.hypot(Math.max(b.min.x - p.x, 0, p.x - b.max.x), Math.max(b.min.z - p.z, 0, p.z - b.max.z)) < F + 4; });
  TILES.M.forEach(t => {
    const d = t.d = Math.hypot(Math.max(t.x0 - p.x, 0, p.x - t.x1), Math.max(t.y0 - p.z, 0, p.z - t.y1));
    if (!t.g && AW.n > 0 && d > 26 && (t.an === undefined ? (t.an = t.L.some(b => ANI_KIND[String(b.kind).replace(/^k_/, '')])) : t.an)) return;   // 遠處有動物的塊：等背景算好再蓋，才不會先看到一雙眼睛
    if (TILES.job && TILES.job.t === t) return;
    if (t.g) { if (d > F + 60) { tileFree(t); return; } t.g.visible = d < F + 6; if (t.g.visible) t.anims.forEach(f => f(T)); } else if (d < F + 4) todo.push(t);
  });
  const J = TILES.job; if (J && J.t.d < 26) tileFinish();
  if (!todo.length && !TILES.job) return; todo.sort((a, b) => a.d - b.d);
  // 眼前的立刻蓋好，遠的排隊：隔幾幀蓋一塊，走路才不會一頓一頓
  while (todo.length && todo[0].d < 26) tileBuild(todo.shift());
  if (!TILES.job && todo.length && ++TILES.wait >= 2) { TILES.wait = 0; tileStart(todo.shift()); }
  if (TILES.job) tileStep(5);
}
