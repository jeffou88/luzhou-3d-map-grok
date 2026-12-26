'use strict';
// ===== 電車的架線：接觸線、吊著它的承力索、路邊的電線桿 =====
// 整張路線先算好位置（分很多幀慢慢算），畫的時候只挑鏡頭附近的，最多 4 次繪製；極省電不畫，出錯就整組關掉。
const WIR = { g: null, bad: false, plan: null, seg: [], pole: [], t: -9, H: 2.085, n: [] };
function* wirePlan() {
  touristSpots(); const loop = []; for (let s = 0; s < LINE_LOOP.len; s += 1) { const p = LINE_LOOP.point(s); loop.push([p.x, p.y]); } let cx = 0, cy = 0; loop.forEach(p => { cx += p[0] / loop.length; cy += p[1] / loop.length; });
  const near = (x, y) => loop.reduce((b, p) => { const d = Math.hypot(p[0] - x, p[1] - y); return d < b[0] ? [d, p] : b; }, [99, null]);
  const lane = (x, y) => { const [d, p] = near(x, y); return d < 6 && Math.hypot(x - cx, y - cy) > Math.hypot(p[0] - cx, p[1] - cy) - 1.15; };   // 環狀線外側是車道，桿子只能立在內側人行道
  const path = CRW.list.concat(TOURIST.list || []).filter(o => o.to), foot = (x, y) => path.some(o => { const dx = o.to[0] - o.x, dy = o.to[1] - o.y, u = Math.max(0, Math.min(1, ((x - o.x) * dx + (y - o.y) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(o.x + dx * u - x, o.y + dy * u - y) < 0.36; });   // 行人走的路上不立桿子
  for (const L of [LINE_LOOP, LINE_THRU, LINE_NORTH]) {
    let a = L.point(0), sa = 0, last = -9;
    for (let s = 0.5; s <= L.len + 0.01; s += 0.5) {
      const p = L.point(s % L.len), turn = Math.abs(p.ux * a.uy - p.uy * a.ux) > 0.02, d = Math.hypot(p.x - a.x, p.y - a.y); if (!turn && d < 7 && s < L.len) continue; if (d < 0.05) continue;
      const mx = (a.x + p.x) / 2, my = (a.y + p.y) / 2;
      if (L === LINE_LOOP || near(mx, my)[0] > 0.7) {               // 跟環狀線共用的軌道不重複拉線
        if (d < 14) WIR.seg.push([mx, my, Math.atan2(-(p.y - a.y), p.x - a.x), d, d > 4 ? 1 : 0]);
        if (s - last > 4.5) {
          let hit = null; for (const r of [1.2, 1.3, 1.45, 1.6, 1.75, 2, 2.4]) { for (const q of [1, -1]) { const x = p.x - p.uy * r * q, y = p.y + p.ux * r * q; if (!lane(x, y) && TOURIST.ok(x, y, 1) && !foot(x, y)) { hit = [x, y, Math.atan2(-(p.y - y), p.x - x), r]; break; } } if (hit) break; }
          if (hit && !WIR.pole.some(o => Math.hypot(o[0] - hit[0], o[1] - hit[1]) < 2.5)) { WIR.pole.push(hit); last = s; }
        }
      }
      a = p; sa = s; yield;
    }
  }
}
function wireInit() {
  const g = WIR.g = new THREE.Group(); g.userData.noShadow = true; const P = [], rib = (x0, y0, x1, y1, w, c) => { const l = Math.hypot(x1 - x0, y1 - y0), a = Math.atan2(y1 - y0, x1 - x0), m = lfM((x0 + x1) / 2, (y0 + y1) / 2, 0, 1, 1, 1, 0, 0, a); P.push([new THREE.PlaneGeometry(l, w), m, c, null], [new THREE.PlaneGeometry(l, w).rotateX(Math.PI / 2), m, c, null]); };
  const mk = (N, mat) => { const geo = lfMerge(P), im = new THREE.InstancedMesh(geo, mat, N); P.forEach(q => q[0].dispose()); P.length = 0; im.frustumCulled = false; im.count = 0; im.userData.noShadow = true; g.add(im); return im; };
  const wm = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), pm = new THREE.MeshLambertMaterial({ vertexColors: true }), W1 = '#2c3136', W2 = '#4a5157';
  const sag = u => 0.13 + 0.8 * u * u; rib(-0.5, 0, 0.5, 0, 0.016, W1); for (let i = 0; i < 8; i++) { const a = -0.5 + i / 8, b = a + 1 / 8; rib(a, sag(a), b, sag(b), 0.013, W2); } [-0.36, -0.12, 0.12, 0.36].forEach(x => P.push([new THREE.PlaneGeometry(0.0016, sag(x)), lfM(x, sag(x) / 2, 0), W2, null])); WIR.a = mk(70, wm);
  rib(-0.5, 0, 0.5, 0, 0.016, W1); rib(-0.5, 0.33, 0.5, 0.33, 0.013, W2); WIR.b = mk(70, wm);
  const H = WIR.H, cyl = (r0, r1, h, c, x, y, rz = 0, n = 8) => P.push([new THREE.CylinderGeometry(r0, r1, h, n), lfM(x, y, 0, 1, 1, 1, 0, 0, rz), c, null]);
  cyl(0.036, 0.05, H + 0.62, '#59636a', 0, (H + 0.62) / 2); cyl(0.075, 0.085, 0.16, '#8d9398', 0, 0.08, 0, 10); cyl(0.05, 0.036, 0.05, '#3f474d', 0, H + 0.64); P.push([new THREE.BoxGeometry(0.012, 0.12, 0.085), lfM(0.046, 0.95, 0), '#f0c43a', null]); WIR.p = mk(46, pm);
  cyl(0.016, 0.016, 1, '#59636a', 0.5, H + 0.37, Math.PI / 2, 6); cyl(0.011, 0.011, 1.02, '#59636a', 0.5, H + 0.45, Math.PI / 2 + 0.16, 5); cyl(0.012, 0.012, 0.98, '#6b757c', 0.5, H + 0.06, Math.PI / 2 - 0.05, 5); P.push([new THREE.CylinderGeometry(0.03, 0.03, 0.07, 8), lfM(0.12, H + 0.37, 0, 1, 1, 1, 0, 0, Math.PI / 2), '#c9764a', null]); WIR.q = mk(46, pm);
  WIR.f = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(64, 64, k => { const q = k.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, '#ffffff'); q.addColorStop(0.18, '#d8f0ff'); q.addColorStop(0.45, 'rgba(110,180,255,.45)'); q.addColorStop(1, 'rgba(60,120,255,0)'); k.fillStyle = q; k.fillRect(0, 0, 64, 64); }, 1), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); g.add(WIR.f); WIR.M = new THREE.Matrix4(); WIR.Q = new THREE.Quaternion(); WIR.U = new THREE.Vector3(0, 1, 0); WIR.V = new THREE.Vector3(); WIR.S = new THREE.Vector3(); POV.scene.add(g);
}
function wireFrame(T) {
  if (WIR.bad) return;
  try {
    const on = GFX.cur.key !== 'min'; if (WIR.g) WIR.g.visible = on; if (!on) return; if (!WIR.g) { if (CRW.plan !== 1 && !CRW.bad) return; wireInit(); WIR.plan = wirePlan(); }
    if (WIR.plan) { const t = performance.now(); do { if (WIR.plan.next().done) { WIR.plan = null; WIR.t = -9; break; } } while (performance.now() - t < 1.2); }
    wireSpark(T); if (Math.abs(T - WIR.t) < 0.4) return; WIR.t = T; const c = POV.cam.position, F = Math.min(TRIM.n ? 30 : 50, POV.fogFar || 60);
    const put = (im, x, y, z, r, sx) => { if (im.count >= im.instanceMatrix.count) return; WIR.V.set(x, y, z); WIR.Q.setFromAxisAngle(WIR.U, r); WIR.S.set(sx, 1, 1); im.setMatrixAt(im.count++, WIR.M.compose(WIR.V, WIR.Q, WIR.S)); }, by = L => L.map(o => [Math.hypot(o[0] - c.x, o[1] - c.z), o]).filter(q => q[0] < F).sort((a, b) => a[0] - b[0]);
    [WIR.a, WIR.b, WIR.p, WIR.q].forEach(im => { im.count = 0; }); by(WIR.seg).forEach(([, o]) => put(o[4] ? WIR.a : WIR.b, o[0], WIR.H, o[1], o[2], o[3])); by(WIR.pole).forEach(([, o]) => { put(WIR.p, o[0], 0, o[1], o[2], 1); put(WIR.q, o[0], 0, o[1], o[2], o[3]); });
    [WIR.a, WIR.b, WIR.p, WIR.q].forEach(im => { im.instanceMatrix.needsUpdate = true; im.visible = im.count > 0 || !POV.warmed; });
  } catch (e) { WIR.bad = true; if (WIR.g) POV.scene.remove(WIR.g); console.warn('架線先不畫', e); }
}
function wireSpark(T) {                                             // 夜裡、下雨時，附近開動的電車集電弓偶爾閃一下（很短、不刺眼）
  const f = WIR.f, k = Math.max(darkness(), RAIN.w * 0.6); if (WIR.k !== undefined && T < WIR.fe && T >= WIR.fe - 0.3) {
    const c = tramCars(WIR.k)[0]; f.visible = true; f.position.set(c.x + c.ux * 0.56, WIR.H, c.y + c.uy * 0.56); const u = (WIR.fe - T) / 0.22; f.scale.setScalar((0.35 + 0.5 * u) * (0.8 + 0.4 * Math.abs(Math.sin(T * 60)))); f.material.opacity = 0.75 * u * k; return;
  }
  f.visible = !POV.warmed; WIR.k = undefined; if (k < 0.3 || (WIR.fn !== undefined && T < WIR.fn && WIR.fn - T < 9)) return; WIR.fn = T + 1.5 + Math.random() * 3.5;
  const p = POV.cam.position, L = TRAMS.filter(q => { const s = tramFront(q); if (s.stop >= 0 || POV.trams[q].length === 0 || q === 2) return false; const c = tramCars(q)[0]; return Math.hypot(c.x - p.x, c.y - p.z) < 34; }); if (L.length) { WIR.k = L[Math.floor(Math.random() * L.length)]; WIR.fe = T + 0.22; }
}
