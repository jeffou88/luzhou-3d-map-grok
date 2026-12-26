'use strict';
// ===== 空拍機：從天上看整座小鎮 =====
// 一打開就由玩家自己飛（先自動升到看得見風景的高度）；開場的那一段才是自動導覽。
// 自動導覽：一個景點接一個景點飛，每到一處換一種運鏡（環繞、升空、低飛掠過、俯瞰旋轉）；
// 自己飛：電腦 WASD＋空白鍵／C，手機左搖桿＋右邊上升下降。飛太低會自動避開屋頂，降落會落在走得到的地方。
const DRONE = { on: false, auto: true, p: [0, 0, 0], v: [0, 0, 0], ud: 0, n: 0, seen: new Set(), bar: 0 };
const DR_MAX = 320, DR_MIN = 2.6, DR_SPEED = 32, DR_FAR = 620;
function droneList() {
  if (typeof LZ === 'undefined' || !LZ.spots.length) return [];
  const cat = window.LZ_CAT || 'all';
  return LZ.spots
    .filter(sp => cat === 'all' || sp.category === cat)
    .map(sp => ({
      id: sp.id,
      name: sp.shortName || sp.name,
      fullName: sp.name,
      category: sp.category,
      bestSlot: sp.bestSlot,
      icon: sp.icon,
      cx: sp.x,
      cy: sp.z,
      w: sp.id === 'lee-house' ? 14 : 10,
      h: sp.id === 'yonglian-temple' ? 8.5 : 6.0,
    }));
}
function droneTop(x, y) {                                          // 這一點的屋頂有多高
  if (!DRONE.near) DRONE.near = rectGrid(LP.lots.concat(LP.sheds).map(l => [l, l.top || (l.fl || 3) * 1.98 + 1.6]).concat(Object.entries(LP.marks).map(([k, m]) => [m, /temple/.test(k) ? 9.5 : /park|canal/.test(k) ? 4.4 : 7.8])).map(([l, h]) => { const c = Math.abs(Math.cos(l.rot)), s = Math.abs(Math.sin(l.rot)), a = (l.w * c + l.d * s) / 2, b = (l.w * s + l.d * c) / 2; return [l.x - a, l.z - b, l.x + a, l.z + b, h, l]; }), 2);
  let h = 0; for (const r of DRONE.near(x, y)) { const l = r[5], c = Math.cos(l.rot), s = Math.sin(l.rot), dx = x - l.x, dz = y - l.z; if (Math.abs(dx * c - dz * s) < l.w / 2 + 0.9 && Math.abs(dx * s + dz * c) < l.d / 2 + 0.9) h = Math.max(h, r[4]); } return h;
}
const drE = t => t * t * t * (t * (t * 6 - 15) + 10), drMix = (a, b, t) => a + (b - a) * t;
function droneShot(o, n) {                                         // 運鏡：t 從 0 到 1 → 機位、看哪裡
  const R = Math.max(13, o.h * 1.15 + o.w * 0.62), a0 = Math.atan2(DRONE.p[2] - o.cy, DRONE.p[0] - o.cx), dir = n % 2 ? 1 : -1, at = (a, r, h) => [o.cx + Math.cos(a) * r, h, o.cy + Math.sin(a) * r], mid = o.h * 0.42, fa = Math.PI / 2;
  if (o.name === '銀山溫泉') return [                               // 兩排旅館夾著小溪：沿著街飛，從南邊看到瀑布
    { s: 15, f: t => [[o.cx + dir * Math.sin(t * Math.PI) * 1.2, drMix(6.5, 9, t), drMix(-79, -99, t)], drMix(5, 3.5, t)] },
    { s: 13, f: t => [[o.cx + dir * drMix(-1.5, 1.5, t), drMix(6, 22, drE(t)), drMix(-93, -78, t)], drMix(5, 2, t)] },
    { s: 14, f: t => [[o.cx + dir * drMix(-13, 13, t), 21, -83 + Math.cos((t - 0.5) * 3) * 4], 3] },
    { s: 14, f: t => [[o.cx, drMix(26, 9, drE(t)), drMix(-76, -97, t)], drMix(2, 4, t)] },
  ][n % 4];
  if (/冰瀑|貴船|白銀之瀑/.test(o.name)) return [                             // 靠著山的景：背面只有雪坡，機位都留在南邊正面
    { s: 15, f: t => [at(fa + dir * (t - 0.5) * 2, R * (1 - 0.14 * Math.sin(t * Math.PI)), drMix(o.h * 1.15 + 5, o.h * 0.5 + 3, t)), mid] },
    { s: 12, f: t => [at(fa + dir * (t - 0.5) * 0.7, drMix(R * 0.85, R * 1.2, t), drMix(2.8, o.h * 1.3 + 9, drE(t))), drMix(o.h * 0.6, o.h * 0.35, t)] },
    { s: 13, f: t => [[o.cx + dir * drMix(-R * 0.75, R * 0.75, t), drMix(o.h * 0.4 + 3, o.h * 0.9 + 5, t), o.cy + R * 0.85], mid] },
    { s: 13, f: t => [at(fa + dir * (t - 0.5) * 1.4, drMix(R * 1.1, R * 0.7, drE(t)), drMix(o.h * 0.8 + 5, o.h * 1.3 + 14, drE(t))), drMix(mid, 1, t)] },
  ][n % 4];
  return [
    { s: 15, f: t => [at(a0 + dir * t * 3.7, R * (1 - 0.12 * Math.sin(t * Math.PI)), drMix(o.h * 1.25 + 7, o.h * 0.6 + 4, t)), mid] },                    // 環繞
    { s: 12, f: t => [at(a0 + dir * t * 0.9, drMix(R * 0.8, R * 1.25, t), drMix(Math.max(2.8, o.h * 0.3), o.h * 1.5 + 13, drE(t))), drMix(o.h * 0.6, o.h * 0.3, t)] },  // 貼地升空
    { s: 13, f: t => { const u = drMix(R * 1.35, -R * 0.55, t), c = Math.cos(a0), s = Math.sin(a0), q = R * 0.5 * dir; return [[o.cx + c * u - s * q, drMix(o.h * 0.55 + 4, o.h * 1.1 + 9, t), o.cy + s * u + c * q], mid]; } },   // 掠過
    { s: 13, f: t => [at(a0 + dir * t * 2.4, drMix(R * 0.95, R * 0.36, drE(t)), drMix(o.h * 1.1 + 7, o.h * 1.35 + 21, drE(t))), drMix(mid, 0, t)] },      // 升到正上方俯瞰
  ][n % 4];
}
function droneNext(first) {
  const L = droneList(), [px, , py] = DRONE.p; if (DRONE.seen.size >= L.length) DRONE.seen.clear(); let o = first, bd = Infinity;
  if (!o) L.forEach(q => { if (DRONE.seen.has(q.name)) return; const d = Math.hypot(q.cx - px, q.cy - py); if (d < bd) { bd = d; o = q; } });
  DRONE.seen.add(o.name); DRONE.o = o; DRONE.n++; strollCap(null); const far = Math.hypot(o.cx - px, o.cy - py) > DR_FAR, E = document.getElementById('stroll-fade');
  const go = () => {
    DRONE.shot = droneShot(o, DRONE.n); const q = DRONE.shot.f(0)[0], p = DRONE.p.slice(), D = Math.hypot(q[0] - p[0], q[2] - p[2]); let hi = 0; for (let i = 1; i < 14; i++) hi = Math.max(hi, droneTop(drMix(p[0], q[0], i / 14), drMix(p[2], q[2], i / 14)));
    DRONE.leg = { p, q, s: Math.max(2.2, D / 13 + 1.6), up: Math.max(0, hi + 5 - Math.min(p[1], q[1])) }; DRONE.t = 0; DRONE.mode = 'fly';
  };
  if (!far) return go(); DRONE.mode = 'cut'; E.classList.add('on'); const id = DRONE.cut = {};
  setTimeout(() => { if (DRONE.cut !== id || !DRONE.on) return E.classList.remove('on'); if (DRONE.auto) { const a = Math.atan2(py - o.cy, px - o.cx), r = o.w + o.h + 34; DRONE.p = [o.cx + Math.cos(a) * r, o.h + 16, o.cy + Math.sin(a) * r]; DRONE.snap = 1; go(); } setTimeout(() => E.classList.remove('on'), 350); }, 850);
}
function droneFrame(w, dt, T) {
  const K = WALK.keys, P = DRONE.p, t0 = GFX.cur, was = P.slice();
  if (DRONE.auto && (Object.keys(K).length || Math.hypot(WALK.stick.x, WALK.stick.y) > 0.2 || DRONE.ud)) { droneAuto(false); toast('🕹 換你飛！想休息就按「自動導覽」'); }   // 一推搖桿、一按上升下降就換自己飛
  if (t0) { POV.fogFar = Math.min(t0.id === 'low' ? 640 : 900, t0.far + Math.max(0, P[1] - 3) * 4.2); POV.fogNear = POV.fogFar * (0.3 + 0.25 * Math.min(1, P[1] / 90)); POV.scene.fog.near = POV.fogNear; POV.scene.fog.far = POV.fogFar; if (Math.abs(POV.cam.far - POV.fogFar - 4) > 0.5) { POV.cam.far = POV.fogFar + 4; POV.cam.updateProjectionMatrix(); } }   // 飛高了看得遠一點
  if (DRONE.auto) {
    const o = DRONE.o; DRONE.t += dt; let look = null;
    if (DRONE.mode === 'fly') {
      const L = DRONE.leg, t = Math.min(1, DRONE.t / L.s), e = drE(t); for (let i = 0; i < 3; i++) P[i] = drMix(L.p[i], L.q[i], e); P[1] += L.up * Math.pow(Math.sin(Math.PI * e), 0.8);
      const q = Math.max(0, Math.min(1, (t - 0.25) / 0.6)); look = [drMix(L.q[0] + (L.q[0] - L.p[0]) * 0.3, o.cx, q), o.h * 0.42, drMix(L.q[2] + (L.q[2] - L.p[2]) * 0.3, o.cy, q)]; if (t >= 1) { DRONE.mode = 'shot'; DRONE.t = 0; strollCap(o); }
    } else if (DRONE.mode === 'shot') {
      const S0 = DRONE.shot, u = Math.min(1, DRONE.t / S0.s), e = u < 0.12 ? u * u / 0.2112 : u > 0.88 ? 1 - (1 - u) * (1 - u) / 0.2112 : (u - 0.06) / 0.88, [p, h] = S0.f(e), c = droneTop(p[0], p[2]); p[1] = Math.max(p[1], c ? c + 1.6 : 0); for (let i = 0; i < 3; i++) P[i] += (p[i] - P[i]) * Math.min(1, dt * 5); look = [o.cx, h, o.cy];
      if (S0.s - DRONE.t < 1.4) strollCap(null); if (DRONE.t > S0.s) droneNext();
    }
    if (look) { const dx = look[0] - P[0], dy = look[2] - P[2], d = Math.max(1.5, Math.hypot(dx, dy)), y = Math.atan2(-dx, -dy), q = Math.max(-1.25, Math.min(0.35, Math.atan2(look[1] - P[1], d))), r = DRONE.snap ? 1e3 : 2.2; DRONE.snap = 0; if (r > 9) { POV.yaw = y; DRONE.yv = 0; } else { const e = Math.hypot(dx, dy) > 1.5 ? Math.atan2(Math.sin(y - POV.yaw), Math.cos(y - POV.yaw)) : 0; DRONE.yv = (DRONE.yv || 0) + (Math.max(-0.95, Math.min(0.95, e * 1.9)) - (DRONE.yv || 0)) * Math.min(1, dt * 3.2); POV.yaw += DRONE.yv * dt; } POV.pitch += (q - POV.pitch) * Math.min(1, dt * Math.min(r, 1.7)); }   // 雲台：轉得再多也不會甩
  } else {
    let f = (K.KeyW || K.ArrowUp ? 1 : 0) - (K.KeyS || K.ArrowDown ? 1 : 0) - WALK.stick.y, s = (K.KeyD ? 1 : 0) - (K.KeyA ? 1 : 0) + WALK.stick.x; const u = (K.Space ? 1 : 0) - (K.KeyC ? 1 : 0) + DRONE.ud, l = Math.max(1, Math.hypot(f, s)), sp = DR_SPEED * (WALK.run || K.ShiftLeft || K.ShiftRight ? 2.2 : 1) * (0.75 + Math.min(1, P[1] / 30) * 0.5); f /= l; s /= l;
    POV.yaw += ((K.ArrowLeft ? 1 : 0) - (K.ArrowRight ? 1 : 0)) * dt * 1.3; const sy = Math.sin(POV.yaw), cy = Math.cos(POV.yaw), V = DRONE.v, g = [(-sy * f + cy * s) * sp, u * 7, (-cy * f - sy * s) * sp]; for (let i = 0; i < 3; i++) { V[i] += (g[i] - V[i]) * Math.min(1, dt * (g[i] ? 2.4 : 1.8)); P[i] += V[i] * dt; } if (DRONE.rise) { if (u || P[1] >= DRONE.rise) DRONE.rise = 0; else { V[1] = Math.min(7, 0.8 + (DRONE.rise - P[1]) * 1.3); POV.pitch += (-0.2 - POV.pitch) * Math.min(1, dt * 1.2); } }   // 有慣性，放開會滑行一下
    P[0] = Math.max(MAP.x0 - 6, Math.min(MAP.x1 + 6, P[0])); P[2] = Math.max(MAP.y0 - 6, Math.min(MAP.y1 + 10, P[2])); const c = droneTop(P[0], P[2]), lo = Math.max(DR_MIN, c ? c + 1.2 : 0); if (P[1] < lo) { P[1] += (lo - P[1]) * Math.min(1, dt * 6); V[1] = Math.max(0, V[1]); } if (P[1] > DR_MAX) { P[1] = DR_MAX; V[1] = Math.min(0, V[1]); }
  }
  const d = Math.max(dt, 0.001), kmh = Math.hypot(P[0] - was[0], P[1] - was[1], P[2] - was[2]) / d * 3.6; DRONE.kmh = (DRONE.kmh || 0) + (Math.min(120, kmh) - (DRONE.kmh || 0)) * Math.min(1, dt * 3);
  POV.cam.position.set(P[0], P[1] + Math.sin(T * 0.9) * 0.05, P[2]); povLook(dt); const side = DRONE.auto ? 0 : -(DRONE.v[0] * Math.cos(POV.yaw) - DRONE.v[2] * Math.sin(POV.yaw)) * 0.006; DRONE.roll = (DRONE.roll || 0) + (side - (DRONE.roll || 0)) * Math.min(1, dt * 3); POV.cam.rotation.z = DRONE.roll; povScenery(T);
  document.getElementById('drone-alt').textContent = `高度 ${Math.round(P[1])} 公尺`; document.getElementById('drone-spd').textContent = `時速 ${Math.round(DRONE.kmh)} 公里` + (DRONE.auto && DRONE.o ? `　${DRONE.o.name}` : `　${'蘆洲區'}`);
  droneTags();
  if (DRONE.bar > 0 && (DRONE.bar -= dt) <= 0 && DRONE.auto) document.getElementById('drone-bar').classList.add('dim');
}
function droneBar() { DRONE.bar = 4; document.getElementById('drone-bar').classList.remove('dim'); }
function droneAuto(on, to) {
  DRONE.auto = on; DRONE.v = [0, 0, 0]; DRONE.cut = null; document.getElementById('stroll-fade').classList.remove('on'); document.body.classList.toggle('drone-auto', on); const b = document.getElementById('drone-auto'); b.textContent = on ? '自己飛' : '自動導覽'; b.setAttribute('aria-pressed', on); strollCap(null); POV.lookY = POV.lookP = 0; droneBar(); if (on) { WALK.keys = {}; droneNext(to); }
}
function droneStart(w, first, open) {
  strollStop(); WALK.ride = null; walkRun(false); hidePovPrompt(); const c = POV.cam.position; DRONE.on = true; DRONE.back = [w.x, w.y]; DRONE.p = [w.x, open ? 16 : Math.max(EYE, Math.min(4, c.y)), w.y]; DRONE.n = -1; DRONE.kmh = 0; DRONE.seen.clear(); zoom3Set(1); document.body.classList.add('droning', 'drone-auto');
  document.getElementById('walk-act').classList.add('hidden'); document.getElementById('walk-feed').classList.add('hidden'); DRONE.auto = true; const b = document.getElementById('drone-auto'); b.textContent = '自己飛'; b.setAttribute('aria-pressed', true); droneBar(); DRONE.rise = 0;
  if (open) return droneNext(first); droneAuto(false); DRONE.rise = Math.max(12, droneTop(w.x, w.y) + 5); toast(touch() ? '🚁 換你飛！左下搖桿飛、右邊上升下降，拖畫面轉方向' : '🚁 換你飛！W A S D 飛、空白鍵上升、C 下降，拖畫面轉方向');
}
function droneStop(quiet) {
  if (!DRONE.on) return;
  DRONE.on = false; DRONE.cut = null; DRONE.ud = 0;
  document.body.classList.remove('droning', 'drone-auto');
  if (typeof strollCap === 'function') strollCap(null);
  const sf = document.getElementById('stroll-fade'); if (sf) sf.classList.remove('on');
  if (typeof zoom3Set === 'function') zoom3Set(1);
  POV.pitch = -0.04;
  const t = GFX.cur; if (t) { POV.fogNear = POV.scene.fog.near = t.near; POV.fogFar = POV.scene.fog.far = t.far; POV.cam.far = t.far + 40; POV.cam.updateProjectionMatrix(); }
  const w = POV.a; if (!w || w.kind !== 'walk') return;
  let q = null, face = null;
  if (!quiet) {
    let o = null, bd = Infinity;
    droneList().forEach(k => { const d = Math.hypot(k.cx - DRONE.p[0], k.cy - DRONE.p[2]); if (d < bd) { bd = d; o = k; } });
    if (o && bd < 32) { const sp = LZ.spotMap.get(o.id); if (sp) { q = lzSpotFront(sp); lzHere = [o.id, q[0], q[1]]; face = o; } }
  }
  for (let r = 0; r < 24 && !q; r += 1.2) {
    for (let i = 0; i < 16 && !q; i++) {
      const a = i * 0.39, x = DRONE.p[0] + Math.cos(a) * r, y = DRONE.p[2] + Math.sin(a) * r;
      if (walkFree(x, y, x, y)) q = [x, y];
    }
  }
  [w.x, w.y] = q || DRONE.back || [LZ.spots[1].x, LZ.spots[1].z + 8];
  if (face) { POV.yaw = Math.atan2(w.x - face.cx, w.y - face.cy); POV.lookY = POV.lookP = 0; }
  walkShow(true);
  if (!quiet) toast(face ? `🚶 已降落於「${face.name}」，開始第一人稱散步` : '🚶 平安降落，開始第一人稱散步');
}
// 天上的地圖：景點名牌浮在建築上，點了就飛過去；「景點」打開整張清單
function droneGo(o) { if (typeof lzOpenSpot === 'function' && o.id && !o.isMrt) lzOpenSpot(o.id); if (!DRONE.on) return; droneAuto(true, o); toast(`🚁 飛往「${o.name}」`); }
function droneTags() {
  const box = document.getElementById('drone-tags');
  if (!box) return;
  if (!DRONE.tags) DRONE.tags = Array.from({ length: 22 }, () => {
    const b = document.createElement('button');
    b.onclick = e => { e.currentTarget.blur(); droneGo(b._o); };
    box.appendChild(b);
    return b;
  });
  if (window.LZ_SHOW_TAGS === false) {
    DRONE.tags.forEach(b => b.classList.remove('on'));
    return;
  }
  const isFpv = !DRONE.on;
  const L = [], W = innerWidth, H = innerHeight, v = DRONE.v3 || (DRONE.v3 = new THREE.Vector3());
  const P = isFpv && POV.cam ? [POV.cam.position.x, POV.cam.position.y, POV.cam.position.z] : DRONE.p;
  const far = isFpv ? 42 : (POV.fogFar || 380) * 0.96;
  const mode = S.timeMode || 'day';
  const items = droneList().slice();
  // 加入 3 座橘線捷運站標籤（全部篩選時顯示）
  if ((window.LZ_CAT || 'all') === 'all' && window.LZ && LZ.mrtStations) {
    LZ.mrtStations.forEach(st => items.push({
      id: st.id, name: st.name, fullName: st.name, category: 'mrt', icon: '🚇',
      cx: st.x, cy: st.z, w: 8, h: 4.2, isMrt: true
    }));
  }
  // 排序：正大兩店與主要地標優先，其餘依距離近到遠
  const prio = o => o.category === 'soy' ? 0 : (o.id === 'yonglian-temple' || o.id === 'fuan-temple' || o.id === 'lee-house' || o.id === 'zhouwuzhu-noodle' || o.id === 'baohe-temple' || o.id === 'breeze-canal' ? 1 : 2);
  items.map(o => [Math.hypot(o.cx - P[0], o.cy - P[2]), o])
    .filter(q => q[0] < far && (!isFpv || q[0] > 4.5))
    .sort((a, b) => (prio(a[1]) - prio(b[1])) || (a[0] - b[0]))
    .forEach(([d, o]) => {
      if (L.length >= DRONE.tags.length) return;
      v.set(o.cx, o.h + 2.4, o.cy).project(POV.cam);
      if (v.z > 1) return;
      const x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * H, w = (o.name.length * 7.2 + 22);
      const padY = W < 640 ? 96 : 74;
      if (x < 34 || x > W - 34 || y < padY || y > H - 96 || L.some(q => Math.abs(q.x - x) < (q.w + w) * 0.66 && Math.abs(q.y - y) < 26)) return;
      L.push({ x, y, w, o, d });
    });
  DRONE.tags.forEach((b, i) => {
    const q = L[i];
    b.classList.toggle('on', !!q);
    if (!q) return;
    const o = q.o;
    b.classList.toggle('is-soy', o.category === 'soy');
    b.classList.toggle('is-mrt', !!o.isMrt);
    b.classList.toggle('is-dim', !!(o.bestSlot && o.bestSlot !== mode && o.category !== 'soy' && !o.isMrt));
    if (b._o !== o) { b._o = o; b.textContent = (o.icon ? o.icon + ' ' : '') + o.name; }
    b.style.transform = `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px) translate(-50%,-100%)`;
    b.style.opacity = (isFpv ? Math.max(0.35, 1 - q.d / far * 0.7) : Math.max(0.60, 1.15 - q.d / far * 0.50)).toFixed(2);
  });
}
function dronePick() {
   const L = droneList(), R = new Map(); L.forEach((o, i) => { const r = '蘆洲區'; if (!R.has(r)) R.set(r, []); R.get(r).push(i); });
  showModal(`<h3>📍 想飛去哪裡？</h3><div class="jr-body">${[...R].map(([r, k]) => `<div class="sec">${r}</div><div class="stps">${k.map(i => `<button class="stp ${S.jr && S.jr.stp.includes(L[i].name) ? 'got' : ''}" data-s="${i}"><i>${STAMP_ICON[L[i].name] || '📍'}</i><small>${L[i].name}</small></button>`).join('')}</div>`).join('')}</div>`, [{ label: '繼續飛', cls: 'go' }]);
  document.querySelectorAll('#modal .stp').forEach(b => { b.onclick = () => { hidePanelModal(); droneGo(L[+b.dataset.s]); }; });
}
async function droneEnter() {
  if (POV.loading) return;  if (POV.active && POV.a && POV.a.kind === 'walk') { DRONE.on ? droneStop() : droneStart(POV.a); return; }
  const c = POV.active ? { x: POV.cam.position.x, y: POV.cam.position.z } : (() => { const x = (CW / 2 - CAM.ox) / CAM.scale, y = (CH / 2 - CAM.oy) / CAM.scale; return { x: (x / 32 + y / 16) / 2, y: (y / 16 - x / 32) / 2 }; })();
  let o = null, bd = Infinity; droneList().forEach(q => { const d = Math.hypot(q.cx - c.x, q.cy - c.y); if (d < bd) { bd = d; o = q; } });
  const s = strollList().find(q => q.name === o.name), v = strollView(s) || { x: o.cx + o.w, y: o.cy + o.w }, w = { kind: 'walk', id: 0, pax: '遊客', look: randomLook(), x: v.x, y: v.y }; await enterPOV(w); if (POV.a !== w) return; walkShow(true); POV.cam.position.y = EYE; POV.yaw = Math.atan2(v.x - o.cx, v.y - o.cy); POV.pitch = 0; droneStart(w, o);
}
['btn-drone', 'pov-drone', 'drone-end'].forEach(id => { const el = document.getElementById(id); if (el) el.onclick = e => { e.currentTarget.blur(); droneEnter(); }; });
const _da = document.getElementById('drone-auto'); if (_da) _da.onclick = e => { e.currentTarget.blur(); droneAuto(!DRONE.auto); };
const _dn = document.getElementById('drone-next'); if (_dn) _dn.onclick = e => { e.currentTarget.blur(); if (!DRONE.auto) droneAuto(true); else if (DRONE.mode !== 'cut') droneNext(); droneBar(); };
const _dp = document.getElementById('drone-pick'); if (_dp) _dp.onclick = e => { e.currentTarget.blur(); if (typeof lzOpenSpotPicker === 'function') lzOpenSpotPicker(); };
const _dph = document.getElementById('drone-photo'); if (_dph) _dph.onclick = e => { e.currentTarget.blur(); if (typeof photoShoot === 'function') photoShoot(); };
[['drone-up', 1], ['drone-dn', -1]].forEach(([id, d]) => { const b = document.getElementById(id), off = () => { DRONE.ud = 0; b.classList.remove('on'); }; b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); DRONE.ud = d; b.classList.add('on'); e.preventDefault(); }); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => b.addEventListener(n, off)); b.oncontextmenu = e => e.preventDefault(); });
document.getElementById('pov').addEventListener('pointerdown', () => { if (DRONE.on) droneBar(); });
