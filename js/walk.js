'use strict';
// ===== 自由散步：跟隨的客人離開店之後，改由玩家操作他在街上四處走 =====
// 電腦：W／S（↑／↓）前進後退、A／D 左右橫移、←／→ 轉頭、按住 Shift 跑步；拖曳畫面轉頭
// 手機：左下角搖桿移動，拖曳畫面轉頭，搖桿旁的「快跑」按一下開、再按一下關

const WALK = { keys: {}, stick: { x: 0, y: 0 }, blocks: null, run: false, rk: 0 };   // rk：跑起來的程度（0～1，鏡頭跟著慢慢拉開）
const WALK_SPEED = 5.5, RUN_X = 2.2;
// 一大堆長方形放進 8 公尺的格子裡，查一個點只要看它那一格（地圖大了以後一個個比會太慢）
function rectGrid(R, m = 0.6, C = 8) {
  const G = new Map();
  R.forEach(r => { for (let i = Math.floor((r[0] - m) / C); i <= Math.floor((r[2] + m) / C); i++) for (let j = Math.floor((r[1] - m) / C); j <= Math.floor((r[3] + m) / C); j++) { const k = i * 4096 + j; const L = G.get(k); L ? L.push(r) : G.set(k, [r]); } });
  return (x, y) => G.get(Math.floor(x / C) * 4096 + Math.floor(y / C)) || [];
}

// 走不進去的地方：建築、廟、金爐、水池、樹（世界座標的長方形）
function walkBlocks() {
  if (WALK.blocks) return WALK.blocks;
  const R = SCENERY.map(b => [b.x0, b.y0, b.x1, b.y1]);
  WALK.near = rectGrid(R);
  return (WALK.blocks = R);
}
// (x, y) 在哪一家已開幕的店裡面（世界座標），不在店裡回傳 null
function shopAt(x, y) {
  return ownedShops().find(id => {
    const d = SHOP_DEFS[id], w = id === CUR ? W : shopW(id), lx = x - d.ox, ly = y - d.oy;
    return lx > 0 && lx < w && ly > 0 && ly < H;
  }) || null;
}
function walkFree(ox, oy, x, y) {
  const r = 0.25; if (x < MAP.x0 + 1 || x > MAP.x1 - 1 || y < MAP.y0 + 1 || y > MAP.y1 - 1) return false;
  return [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].every(([a, b]) => lpWalkable(x + a, y + b));
}

// 把離開的客人變成可以操作的散步角色（店內局部座標換成世界座標）
function walkStart(c) {
  const o = shopOff();
  const w = { kind: 'walk', id: c.id, look: c.look, x: o.x + c.x + 0.5, y: o.z + c.y + 0.5 };
  POV.a = w; POV.last = { x: w.x, y: w.y };
  POV.lookY = 0; POV.lookP = 0;
  walkShow(true);
  toast('客人離開了，換你帶他四處逛逛！');
}
// 點到候車的乘客：跳出「操作這位乘客」按鈕（避免誤觸直接切換）
function walkPrompt(p, x, y, stop) {
  const b = document.getElementById('pov-prompt');
  b.textContent = `🚶 操作在「${stop}」等車的乘客`;
  b.onclick = () => walkEnter(p.look, x, y, stop);
  b.classList.remove('hidden');
  clearTimeout(povPromptT);
  povPromptT = setTimeout(hidePovPrompt, 4000);
}
async function walkEnter(look, x, y, stop) {
  const w = { kind: 'walk', id: 0, pax: stop, look, x, y };
  await enterPOV(w);
  if (POV.a !== w) return;
  POV.lookY = 0; POV.lookP = 0;
  walkShow(true);
  toast(`你現在是在「${stop}」等車的乘客，四處逛逛吧！`);
}
function walkShow(on) {
  document.getElementById('walk').classList.toggle('hidden', !on);
  document.body.classList.toggle('walking', on); WALK.ride = null;
  if (!on) { droneStop(true); strollStop(); WALK.keys = {}; WALK.stick = { x: 0, y: 0 }; walkRun(false); }
}
function walkRun(on) { WALK.run = on; const b = document.getElementById('walk-run'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
// 搭摩天輪、登燈塔：鏡頭跟著走，拖曳轉頭；按方向鍵可以提早下來
function rideFrame(w, dt, T) {
  const R = WALK.ride, p = (R.t += dt) && ridePos(R), K = WALK.keys;
  if (!p || (R.t > 2 && (Object.keys(K).length || Math.abs(WALK.stick.y) > 0.5))) { const Q = KRIDES[R.kind]; if (Q && Q.end) Q.end(R); WALK.ride = null; toast(Q && Q.bye || "回到地面了！"); if (typeof onRide === "function") onRide(R.kind); return walkFrame(w, dt, T); }
  if (KRIDES[R.kind] && KRIDES[R.kind].frame) KRIDES[R.kind].frame(R);
  if (R.kind === 'light') POV.yaw -= dt * 0.12;                    // 繞著塔頂走，視線一直朝外
  POV.cam.position.set(p.x, p.y, p.z); povLook(dt); povScenery(T);
  document.getElementById("pov-busy").textContent = KRIDES[R.kind] ? `${KRIDES[R.kind].ico} ${KRIDES[R.kind].stamp}` : R.kind === "ferris" ? "🎡 湯海摩天輪" : "🗼 湯海燈塔";
  document.getElementById("walk-act").classList.add("hidden"); document.getElementById("walk-feed").classList.add("hidden");
}
function walkFrame(w, dt, T) {
  if (WALK.ride) { rideFrame(w, dt, T); return; }
  if (DRONE.on) { droneFrame(w, dt, T); return; }
  if (STROLL.on) { strollFrame(w, dt, T); return; }
  const K = WALK.keys, fast = WALK.run || K.ShiftLeft || K.ShiftRight, run = fast ? RUN_X : 1;
  let fwd = (K.KeyW || K.ArrowUp ? 1 : 0) - (K.KeyS || K.ArrowDown ? 1 : 0) - WALK.stick.y;
  let side = (K.KeyD ? 1 : 0) - (K.KeyA ? 1 : 0) + WALK.stick.x;
  POV.yaw += ((K.ArrowLeft ? 1 : 0) - (K.ArrowRight ? 1 : 0)) * dt * 1.8;
  const len = Math.hypot(fwd, side);
  if (len > 1) { fwd /= len; side /= len; }
  const sp = WALK_SPEED * run * dt, sy = Math.sin(POV.yaw), cy = Math.cos(POV.yaw);
  const dx = (-sy * fwd + cy * side) * sp, dz = (-cy * fwd - sy * side) * sp;
  // 分兩軸移動，撞牆時還能沿著牆滑
  if (walkFree(w.x, w.y, w.x + dx, w.y)) w.x += dx;
  if (walkFree(w.x, w.y, w.x, w.y + dz)) w.y += dz;
  const moving = len > 0.05;
  WALK.rk += ((fast && moving ? 1 : 0) - WALK.rk) * Math.min(1, dt * 5);
  w.bob = (w.bob || 0) + (moving ? dt * (fast ? 15 : 11) : 0);
  POV.cam.position.set(w.x, landZ(w.x, w.y) + EYE + (moving && !CALM.matches ? Math.sin(w.bob) * (0.035 + 0.03 * WALK.rk) : 0), w.y);
  povLook(dt);
  povScenery(T);
  document.getElementById('pov-label').textContent = `${actorName(w)}｜自由散步中`;
  document.getElementById('pov-busy').textContent = dlvFrame(w, dt, T) || walkWhere(w);
  document.getElementById('pov-tray').classList.add('hidden');
  document.getElementById('walk-feed').classList.toggle('hidden', !deerNear(w));
  if (typeof townWalkUI === 'function') townWalkUI(w);
}
// 告訴玩家附近有什麼地標
function walkWhere(w) { return (typeof lzNearestSpotText === 'function') ? lzNearestSpotText(w.x, w.y) : '蘆洲市區'; }

function walkInitUI() {
  window.addEventListener('keydown', e => {
    if (!POV.active || !POV.a || POV.a.kind !== 'walk') return;
    if (e.code === 'KeyE' && !e.repeat && !DRONE.on) { if (typeof townAct === 'function') townAct(); e.preventDefault(); return; }
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight', ...(DRONE.on ? ['Space', 'KeyC'] : [])].includes(e.code)) { WALK.keys[e.code] = true; e.preventDefault(); }
  });
  window.addEventListener('keyup', e => { delete WALK.keys[e.code]; });
  window.addEventListener('blur', () => { WALK.keys = {}; });
  // 搖桿：拖曳小圓點，往上＝前進
  document.getElementById('walk-run').onclick = e => { e.currentTarget.blur(); walkRun(!WALK.run);  };
  const pad = document.getElementById('walk-stick'), dot = pad.querySelector('i');
  const set = e => {
    const r = pad.getBoundingClientRect(), R = r.width / 2;
    let x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R;
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    WALK.stick = { x, y };
    dot.style.transform = `translate(${x * R * 0.6}px, ${y * R * 0.6}px)`;
  };
  pad.addEventListener('pointerdown', e => { pad.setPointerCapture(e.pointerId); set(e); e.stopPropagation(); });
  pad.addEventListener('pointermove', e => { if (pad.hasPointerCapture(e.pointerId)) set(e); });
  const end = () => { WALK.stick = { x: 0, y: 0 }; dot.style.transform = ''; };
  pad.addEventListener('pointerup', end); pad.addEventListener('pointercancel', end);
}
