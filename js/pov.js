'use strict';
// ===== 服務生第一人稱視角=====
// Three.js 3D 場景：桌椅、牆、設備用簡單幾何體；人物、食物、泡泡沿用 2D 畫法做成立牌（sprite）。
// 遊戲邏輯完全不動，鏡頭只是跟著選到的服務生走。

const POV = { active: false, loading: false, w: null, renderer: null, scene: null, cam: null, statics: null, sig: '', sprites: new Map(), yaw: 0, pitch: -0.14, last: null, cars: [] };
const EYE = 1;           // 眼睛高度（公尺，1 格 = 1 公尺；路人頭頂 1.1 公尺，視線要在他們的臉附近）
const PX_PER_M = 53.8;   // 立牌畫布像素 → 公尺（Q 版人物約 1.45 公尺）

const THREE_URL = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
const THREE_URL2 = 'https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js';   // 備用來源（同一個檔案）
function loadThree() {                                       // 主要來源出錯、或 8 秒還沒下載完，就同時試備用來源；兩個都不行才放棄
  return new Promise((res, rej) => {
    if (window.THREE) return res(); let bad = 0, two = false, over = false;
    const ok = () => { if (over || !window.THREE) return; over = true; clearTimeout(t); Object.defineProperty(window, 'THREE', { value: window.THREE, writable: false }); res(); };   // 鎖住：慢的那份後來才到，也不會把正在用的換掉
    const add = u => { const s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = () => { bad++; if (!two) next(); else if (bad === 2 && !over) { over = true; rej(new Error('3D 引擎載入失敗，請檢查網路')); } }; document.head.appendChild(s); };
    const next = () => { if (two || over) return; two = true; clearTimeout(t); add(THREE_URL2); }, t = setTimeout(next, 8000); add(THREE_URL);
  });
}

// ---------- 進出視角 ----------
async function enterPOV(a) {
  hidePovPrompt();
  if (POV.loading || !a) return;
  if (!POV.active) d3start();
  if (!window.THREE) {
    POV.loading = true;
    toast('載入 3D 視角中…');
    try { await loadThree(); } catch (e) { d3('3D 引擎載入失敗', e.message); toast(e.message); POV.loading = false; return; }
    POV.loading = false; d3('3D 引擎載入完成');
  }
  // 開 3D 前先留個記號，順利跑幾秒才擦掉：要是蓋到一半手機撐不住、整頁重新載入，下次開機就知道 3D 沒開成功
  if (!POV.okRun) try { localStorage.setItem('dj3dTry', String(Date.now())); } catch (e) {}
  if (!POV.renderer) {                                     // 第一次進 3D：先蓋上「3D 準備中」再開始蓋場景，畫面才不會看起來當掉
    document.getElementById('pov').classList.remove('hidden'); document.getElementById('pov-warm').classList.remove('hidden');
    POV.loading = true; await new Promise(r => requestAnimationFrame(() => setTimeout(r, 30))); POV.loading = false;
    d3mark('建立 3D 畫布'); initPOV(); d3gl(POV.renderer);
    POV.loading = true; d3mark('分段蓋地圖'); try { await worldPrep(); } finally { POV.loading = false; } if (!POV.renderer) return;
  }
  if (typeof closePanel === 'function') closePanel();
  setPovActor(a);
  POV.active = true;
  document.getElementById('pov').classList.remove('hidden');
  document.body.classList.add('pov-on');
  povResize();
}
function exitPOV() {
  POV.active = false; zoom3Reset(); d3('離開 3D');
  try { localStorage.removeItem('dj3dTry'); } catch (e) {}   // 正常離開 3D（頁面還活著）：不算沒開成功
  document.getElementById('pov').classList.add('hidden');
  document.body.classList.remove('pov-on');
  if (typeof CAB !== 'undefined' && CAB.g) cabShow(false);
  walkShow(false);
}
// 可以跟隨的對象：服務生、廚師、客人、電車（kind 分別是 waiter / cook / cust / tram）
POV.tramActors = [];
function tramDir(k) { const p = tramLine(k).point(tramFront(k).s); return { x: p.ux, z: p.uy }; }
function setPovActor(a) {
  POV.a = a;
  POV.last = { x: a.x, y: a.y };
  walkShow(false);
  const f = a.kind === 'tram' ? tramDir(a.k) : facingVec(a);
  POV.yaw = Math.atan2(-f.x, -f.z);
  document.querySelectorAll('#pov-kinds button').forEach(b => b.classList.toggle('on', b.dataset.kind === a.kind));
  if (a.kind === 'tram' || CAB.g) cabShow(a.kind === 'tram');
}
function povList(kind) {
  if (kind === 'tram') return POV.tramActors;
  if (kind === 'waiter') return RT.waiters;
  if (kind === 'cook') return RT.cooks;
  return RT.customers.filter(c => c.state !== 'leave');
}
function povAlive(a) { if (a.kind === 'tram' || a.kind === 'walk') return true; return (a.kind === 'waiter' ? RT.waiters : a.kind === 'cook' ? RT.cooks : RT.customers).includes(a); }
function actorName(a) {
  if (a.kind === 'tram') return a.k >= THRU_K0 ? `${tramLine(a.k).name}電車（${TRAM_LIVERY[a.k].name}塗裝）` : `正大電車 ${a.k + 1} 號（${TRAM_LIVERY[a.k % TRAM_LIVERY.length].name}塗裝）`;
  if (a.kind === 'waiter') return `服務生 ${RT.waiters.indexOf(a) + 1} 號`;
  if (a.kind === 'cook') return `廚師 ${RT.cooks.indexOf(a) + 1} 號`;
  if (a.kind === 'walk' && a.pax) return a.pax === '遊客' || (S.jr && S.jr.shop === 0) ? '遊客' : `${a.pax}的乘客`;
  if (a.kind === 'walk') return `客人 ${a.id} 號` + (a.look.vox && a.look.vox.celeb ? `（${a.look.vox.celeb}）` : '');
  return `客人 ${a.id} 號` + (a.look.vox && a.look.vox.celeb ? `（${a.look.vox.celeb}）` : '');
}
// 點同一類按鈕會輪流換下一位
function switchPovKind(kind) {
  if (kind === 'walk') { if (POV.a && POV.a.kind === 'tram') walkStation(tramNearStop(POV.a.k)); else if (!POV.a || POV.a.kind !== 'walk') walkShop(); return; }
  const list = povList(kind);
  if (!list.length) { toast(kind === 'cook' ? '還沒有聘請廚師' : '店裡目前沒有客人'); return; }
  const i = list.indexOf(POV.a);
  setPovActor(list[(i + 1) % list.length]);
}

// 在 2D 畫面點到人時，跳出「看他的視角」按鈕（避免誤觸直接切換）
let povPromptT = null;
function showPovPrompt(a) {
  const b = document.getElementById('pov-prompt');
  b.textContent = `👁 看${actorName(a)}的視角`;
  b.onclick = () => enterPOV(a);
  b.classList.remove('hidden');
  clearTimeout(povPromptT);
  povPromptT = setTimeout(hidePovPrompt, 4000);
}
function hidePovPrompt() { document.getElementById('pov-prompt').classList.add('hidden'); }

// ---------- 初始化 ----------
function initPOV() {
  const canvas = document.getElementById('povcanvas');
  // 很弱的手機（記憶體 3GB 以下、4 核以下）不開反鋸齒，省一點顯示卡；其他照開，邊緣才不會鋸齒
  const n = navigator, coarse = window.matchMedia && matchMedia('(pointer: coarse)').matches, weak = coarse && ((n.deviceMemory && n.deviceMemory <= 3) || (n.hardwareConcurrency && n.hardwareConcurrency <= 4));
  POV.renderer = new THREE.WebGLRenderer({ canvas, antialias: !weak, preserveDrawingBuffer: /[?&]capture=1/.test(location.search), powerPreference: coarse ? 'low-power' : 'default' }); atmosTone(POV.renderer);
  // 手機顯示卡記憶體不夠時瀏覽器會把 3D 收回（context lost），畫面會整片變白、卡住：
  // 這時先切回 2D、告訴玩家，畫質改成省電；瀏覽器把 3D 還回來後可以再進 3D
  canvas.addEventListener('webglcontextlost', e => {
    // 先降一級並記住（之後都從這級開始）；還有更低一級、這次還沒重試過，就等顯示卡還回來後自動用低一級再進一次
    e.preventDefault(); d3('3D 被手機收回', d3info());
    const i = Math.max(0, GFX.tiers.indexOf(GFX.cur)), lower = Math.max(0, i - 1), was = POV.a, active = POV.active;
    try { localStorage.setItem('djGfxCap', String(lower)); } catch (err) {}
    GFX.auto = lower; GFX.cur = null; POV.warmed = false; POV.okRun = false;
    try { if (POV.active) exitPOV(); } catch (err) { console.error(err); }
    if (active && i > 0 && !POV.retried) { POV.retried = true; POV.retryA = was; d3('改用 ' + GFX.tiers[lower].name + ' 重試'); toast('3D 太吃力，改用「' + GFX.tiers[lower].name + '」畫質再試一次…'); }
    else { toast('3D 畫面暫時中斷，點擊重新載入地圖', 8000); const rl = document.getElementById('lz-reload'); if (rl) rl.classList.remove('hidden'); }
  });
  canvas.addEventListener('webglcontextrestored', () => {
    d3('3D 恢復'); POV.warmed = false;
    const a = POV.retryA; POV.retryA = null;
    if (a) setTimeout(() => { if (POV.active) return; if (a.kind === 'walk') droneEnter(); else enterPOV(a); }, 400);
  });
  POV.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  POV.scene = new THREE.Scene();
  POV.scene.background = new THREE.Color('#bfe6ff');
  POV.scene.fog = new THREE.Fog('#bfe6ff', 12, 60);
  // 店內的人物、餐點用店面的局部座標（跟 2D 一樣），每家店一組，整組平移到那家店的位置
  POV.locals = {};
  POV.dishes = new Map();
  POV.cam = new THREE.PerspectiveCamera(72, 1, 0.05, 62); // 霧在 60 公尺全白，再遠的不畫（才不會擋住遠景的山）
  POV.cam.rotation.order = 'YXZ';
  POV.lookY = 0; POV.lookP = 0; POV.lookT = 0; POV.drag = null;
  canvas.style.touchAction = 'none';
  canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); POV.drag = { x: e.clientX, y: e.clientY }; });
  canvas.addEventListener('pointermove', e => {
    if (!POV.drag) return;
    if (POV.a && POV.a.kind === 'walk') { // 散步時拖曳就是轉身、抬頭低頭，放開也不回正
      const q = 0.006 / Math.max(1, ZOOM3.z);                  // 拉近時轉慢一點，才對得準
      POV.yaw += (e.clientX - POV.drag.x) * q;
      POV.pitch = Math.max(-1.2, Math.min(1.1, POV.pitch + (e.clientY - POV.drag.y) * q));
      POV.drag = { x: e.clientX, y: e.clientY }; return;
    }
    POV.lookY += (e.clientX - POV.drag.x) * 0.006;
    POV.lookP = Math.max(-1.1, Math.min(1.1, POV.lookP + (e.clientY - POV.drag.y) * 0.006));
    POV.drag = { x: e.clientX, y: e.clientY }; POV.lookT = performance.now();
  });
  zoom3Init(canvas);
  const endDrag = () => { POV.drag = null; POV.lookT = performance.now(); };
  canvas.addEventListener('pointerup', endDrag); canvas.addEventListener('pointercancel', endDrag);
  POV.hemi = new THREE.HemisphereLight(0xffffff, 0x9c8a6a, 0.95);
  POV.scene.add(POV.hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 0.35);
  sun.position.set(6, 12, 9);
  POV.scene.add(sun); POV.sun = sun;
  sceneInit(); gfxApply(); buildHorizon(); buildFuji(); // 天空、影子、草叢（scene3d.js）
  // 路上的車（每幀更新位置）
  ROAD_CARS.forEach(rc => { // 兩條車道各兩款 K car；每款備兩台，放在離鏡頭最近的兩個位置
    POV.cars.push([0, 1].map(() => {
      const car = bakePhong(mergeGroup(buildCar3(rc[0])));
      if (rc[2] < 0) car.rotation.y = Math.PI; // 往 -x 開
      car.traverse(o => { if (o.isMesh && !o.material.isMeshBasicMaterial) { o.castShadow = true; o.receiveShadow = true; } });
      POV.scene.add(car);
      return car;
    }));
  });
  // 環線上的電車，各兩節車廂（車廂以自身 +x 為前進方向）
  POV.tramWin = new THREE.MeshPhongMaterial({ color: '#bfe6ff', shininess: 100, specular: '#ffffff' });
  POV.trams = TRAMS.map(() => []); // 車廂數可以自己連結（2～4 節），見 povTramSet
  if (document.getElementById('pov-exit')) document.getElementById('pov-exit').onclick = exitPOV;
  walkInitUI();
  document.querySelectorAll('#pov-kinds button').forEach(b => { b.onclick = () => switchPovKind(b.dataset.kind); });
}
// ---------- 3D 車輛：電車、汽車（以自身 +x 為前進方向）----------
const PHONG = {};
function phong(color, shininess = 40) { const k = color + shininess; return PHONG[k] || (PHONG[k] = new THREE.MeshPhongMaterial({ color, shininess, specular: '#555555' })); }
// 車廂數有變就重蓋這一列：每節標上是不是最後一節
function povTramSet(k) {
  const n = tramN(k); if (POV.trams[k].length === n) return POV.trams[k];
  POV.trams[k].forEach(c => { POV.scene.remove(c); c.traverse(o => { if (o.geometry) o.geometry.dispose(); }); });
  return (POV.trams[k] = Array.from({ length: n }, (_, j) => { if (!TRX.bad && TRAM_LIVERY[k % TRAM_LIVERY.length].style !== 'mame') try { const t = trxCar(k, j, j === n - 1); POV.scene.add(t); return t; } catch (e) { TRX.bad = true; console.warn('新電車先用舊的', e); } const car = bakePhong(mergeGroup(buildTram3(k, j, j === n - 1))); car.traverse(o => { if (o.isMesh && !o.material.isMeshBasicMaterial) { o.castShadow = true; o.receiveShadow = true; } }); if (!TRX.bad && k === 2) try { trxMame(car, k, j, j === n - 1); } catch (e) { console.warn('急行的車門略過', e); } POV.scene.add(car); return car; }));
}
// 電車一節車廂：j=0 是車頭（+x 端是駕駛台），最後一節的 -x 端也是駕駛台（日本電車兩頭都能開）
function buildTram3(k, j, last) {
  const car = new THREE.Group(), L = TRAM_CAR, LV = TRAM_LIVERY[k % TRAM_LIVERY.length];
  if (LV.style === 'mame') return buildMameTram(k, j, last);
  const add = (geo, m, x, y, z) => { const o = mesh(geo, m, x, y, z); car.add(o); return o; };
  const B = (w, h, d, m, x, y, z) => add(new THREE.BoxGeometry(w, h, d), m, x, y, z);
  const body = phong(LV.lower), upper = phong(LV.upper), glass = POV.tramWin, alu = phong('#c9ced4', 60), dark = phong('#2b2f35', 20);
  // 車身：下半（腰板）、窗帶、上半（幕板）；車頂是淺灰色、兩側圓角
  B(L, 0.8, 1, body, 0, 0.7, 0);
  B(L, 0.95, 1, upper, 0, 1.575, 0);
  if (LV.skirt) B(L + 0.01, 0.25, 1.01, LV.skirt, 0, 0.42, 0);
  if (LV.win) B(L + 0.01, 0.5, 1.01, phong(LV.win), 0, 1.55, 0);
  B(L + 0.01, 0.07, 1.01, phong(LV.band || LV.win || '#d7261e'), 0, 1.11, 0);
  const roofM = phong(LV.roof || '#a7aeb5', 20);
  B(L - 0.02, 0.06, 0.88, roofM, 0, 2.08, 0);
  [-1, 1].forEach(sd => { const r = add(new THREE.CylinderGeometry(0.06, 0.06, L - 0.02, 12), roofM, 0, 2.05, sd * 0.44); r.rotation.z = Math.PI / 2; });
  // 側面：每側 4 扇窗（鋁框＋玻璃）與一組雙開門（門上有窗）
  const doorX = j === 0 ? -0.45 : 0.45;
  [-1, 1].forEach(sd => {
    const z = sd * 0.502;
    [-0.95, -0.15, 0.35, 0.95].filter(x => Math.abs(x - doorX) > 0.35).forEach(x => {
      B(0.42, 0.5, 0.01, alu, x, 1.5, z); B(0.36, 0.42, 0.014, glass, x, 1.5, z);
      B(0.012, 0.42, 0.016, alu, x, 1.5, z); // 中間的窗框
    });
    B(0.5, 1.45, 0.008, phong(shadeHex(LV.lower, -10)), doorX, 1.02, z);
    B(0.01, 1.45, 0.012, dark, doorX, 1.02, z);                                   // 兩片門中間的縫
    [-0.12, 0.12].forEach(dx => B(0.16, 0.5, 0.014, glass, doorX + dx, 1.45, z));
    B(0.5, 0.05, 0.12, alu, doorX, 0.28, sd * 0.53);                            // 踏階
  });
  // 轉向架：灰色框架＋四個車輪（車輪轉軸沿 z）
  [-0.72, 0.72].forEach(x => {
    B(0.62, 0.16, 0.84, phong('#3a3d42', 10), x, 0.24, 0);
    [-0.2, 0.2].forEach(dx => [-0.43, 0.43].forEach(z => { const w = add(new THREE.CylinderGeometry(0.12, 0.12, 0.06, 18), phong('#55595f', 50), x + dx, 0.14, z); w.rotation.x = Math.PI / 2; }));
  });
  // 車頂：冷氣機，車頭那節加集電弓
  B(0.8, 0.14, 0.6, phong('#d4d8dc', 30), j === 0 ? -0.5 : 0, 2.17, 0);
  for (let i = 0; i < 5; i++) B(0.02, 0.02, 0.5, dark, (j === 0 ? -0.5 : 0) - 0.3 + i * 0.15, 2.245, 0);
  if (j === 0) {
    const pg = new THREE.Group(); pg.position.set(0.5, 2.12, 0); car.add(pg);
    pg.add(mesh(new THREE.BoxGeometry(0.5, 0.05, 0.5), dark, 0, 0.02, 0));
    [-0.2, 0.2].forEach(z => {
      [[0.18, 0.12, 0.6], [-0.18, 0.12, -0.6], [0.18, 0.36, -0.6], [-0.18, 0.36, 0.6]].forEach(([x, y, r]) => { const a = mesh(new THREE.BoxGeometry(0.42, 0.018, 0.018), dark, x * 0.55, y, z); a.rotation.z = r; pg.add(a); });
    });
    pg.add(mesh(new THREE.BoxGeometry(0.06, 0.03, 0.72), phong('#9aa1a8', 60), 0, 0.48, 0)); // 集電舟
  }
  // 兩端：駕駛台端（擋風玻璃、頭燈、尾燈、行先 LED、號碼牌、排障器、車鉤）或連結端（貫通道的黑色風擋）
  const ends = [[1, j === 0], [-1, last]];
  ends.forEach(([s, cab]) => {
    const x = s * (L / 2);
    if (!cab) { B(0.1, 1.7, 0.7, phong('#1f2124', 5), x + s * 0.04, 1.1, 0); return; }
    B(0.02, 0.62, 0.86, glass, x + s * 0.005, 1.6, 0);                       // 擋風玻璃
    B(0.03, 0.66, 0.04, dark, x + s * 0.01, 1.6, 0);                         // 中間柱
    B(0.03, 0.04, 0.9, dark, x + s * 0.01, 1.29, 0); B(0.03, 0.04, 0.9, dark, x + s * 0.01, 1.92, 0);
    [-0.22, 0.2].forEach(z => { const w = B(0.012, 0.012, 0.34, dark, x + s * 0.02, 1.36, z); w.rotation.x = 0.25; });
    const sign = add(new THREE.PlaneGeometry(0.62, 0.11), new THREE.MeshBasicMaterial({ map: canvasTex(256, 46, c => {
      c.fillStyle = '#0c0c0c'; c.fillRect(0, 0, 256, 46); c.fillStyle = '#ff9a1f'; c.font = 'bold 30px "Noto Serif TC", "Noto Serif JP", "PMingLiU", serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.shadowColor = '#ff7a00'; c.shadowBlur = 6;
      c.fillText(tramLine(k).name, 128, 24);
    }) }), x + s * 0.012, 1.99, 0); sign.rotation.y = s * Math.PI / 2;
    [-0.33, 0.33].forEach(z => {
      const hl = add(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 16), new THREE.MeshBasicMaterial({ color: '#fff6d8' }), x + s * 0.012, 0.85, z); hl.rotation.z = Math.PI / 2;
      add(new THREE.TorusGeometry(0.062, 0.01, 8, 20), alu, x + s * 0.024, 0.85, z).rotation.y = Math.PI / 2;
      B(0.02, 0.05, 0.1, new THREE.MeshBasicMaterial({ color: '#ff3b30' }), x + s * 0.01, 0.7, z);
    });
    const num = add(new THREE.PlaneGeometry(0.2, 0.08), new THREE.MeshBasicMaterial({ map: canvasTex(96, 40, c => {
      c.fillStyle = '#f4f1ea'; c.fillRect(0, 0, 96, 40); c.fillStyle = '#222'; c.font = 'bold 28px "Noto Serif TC", "Noto Serif JP", "PMingLiU", serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(`${k + 1}0${j + 1}`, 48, 21);
    }) }), x + s * 0.012, 1.0, 0); num.rotation.y = s * Math.PI / 2;
    const plow = B(0.12, 0.2, 0.9, phong('#3a3d42', 20), x + s * 0.03, 0.3, 0); plow.rotation.z = -s * 0.35; // 排障器
    B(0.14, 0.07, 0.1, dark, x + s * 0.08, 0.5, 0);                           // 車鉤
  });
  car.scale.y = 0.78; // 人物縮小後電車顯得太高：車身高度壓到 78%（約 1.75 公尺，寬 1 公尺）
  return car;
}
// 豆乳坂急行（使用者在 Blender 用腳本做的原創通勤電車 japanese_train.py，照它的造型改成遊戲電車的尺寸）：
// 焦糖色下半＋紅色細線＋奶白上半＋車頂下焦糖細帶、往後斜的車頭配黑色前面板與擋風玻璃、正面「急行 豆乳坂」LED、
// 紅底「豆」字圓徽章、側面雙開門與大窗、車頂冷氣機，第二節有單臂集電弓
const MAME = { Z0: 0.3, Z1: 2.05, NOSE: 1.04, SLANT: 0.2, LINE: [0.93, 0.99], BAND: [1.88, 1.925], bev: 0.06 };
const MAME_COL = { caramel: '#6b3f1c', cream: '#efe8d3', red: '#cf4030', roof: '#9ea0a2', under: '#2a2c30' };
let MAME_KIT = null;
function mameKit() {
  if (MAME_KIT) return MAME_KIT;
  const M = MAME, span = M.Z1 + 0.05 - M.Z0;
  // 依高度上色的貼圖（下→上：焦糖、紅線、奶白、焦糖細帶、奶白），車身每個頂點的 v＝高度
  const tex = canvasTex(4, 512, (c) => {
    const band = (y0, y1, col) => { c.fillStyle = col; c.fillRect(0, 512 * (1 - (y1 - M.Z0) / span), 4, 512 * (y1 - y0) / span + 1); };
    band(M.Z0, M.Z1 + 0.05, MAME_COL.cream); band(M.Z0, M.LINE[0], MAME_COL.caramel); band(M.LINE[0], M.LINE[1], MAME_COL.red); band(M.BAND[0], M.BAND[1], MAME_COL.caramel);
  });
  const sign = (draw, w, h) => new THREE.MeshBasicMaterial({ map: canvasTex(w, h, draw) });
  const led = (c, w, h, sz) => { c.fillStyle = '#0c0c0c'; c.fillRect(0, 0, w, h); c.font = `bold ${sz}px "Noto Serif TC", "Noto Serif JP", "PMingLiU", serif`; c.textBaseline = 'middle'; c.shadowBlur = 6; };
  MAME_KIT = {
    body: new THREE.MeshPhongMaterial({ map: tex, shininess: 60, specular: '#666666' }),
    front: sign((c) => { led(c, 256, 48, 30); c.textAlign = 'left'; c.fillStyle = c.shadowColor = '#3ee06a'; c.fillText('急行', 14, 25); c.fillStyle = c.shadowColor = '#ff9a1f'; c.fillText('豆乳坂', 104, 25); }, 256, 48),
    side: sign((c) => { led(c, 256, 48, 28); c.textAlign = 'center'; c.fillStyle = c.shadowColor = '#ff9a1f'; c.fillText('急行 豆乳坂', 128, 25); }, 256, 48),
    badge: new THREE.MeshBasicMaterial({ transparent: true, map: canvasTex(64, 64, (c) => {
      c.clearRect(0, 0, 64, 64); c.fillStyle = MAME_COL.red; c.beginPath(); c.arc(32, 32, 30, 0, Math.PI * 2); c.fill();
      c.fillStyle = MAME_COL.cream; c.font = '900 40px "Noto Serif TC", "Noto Serif JP", "PMingLiU", serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('豆', 32, 35);
    }) }),
  };
  return MAME_KIT;
}
function buildMameTram(k, j, last) {
  const car = new THREE.Group(), L = TRAM_CAR, M = MAME, K = mameKit(), b = M.bev;
  const add = (geo, m, x, y, z) => { const o = mesh(geo, m, x, y, z); car.add(o); return o; };
  const B = (w, h, d, m, x, y, z) => add(new THREE.BoxGeometry(w, h, d), m, x, y, z);
  const glass = POV.tramWin, dark = phong('#16181b', 30), under = phong(MAME_COL.under, 10), roofM = phong(MAME_COL.roof, 20), steel = phong('#9aa1a8', 60);
  const cabs = { 1: j === 0, '-1': last };
  const tilt = Math.atan2(M.SLANT, M.Z1 - M.NOSE);
  const endX = (s, y) => s * (L / 2 - (cabs[s] ? M.SLANT * Math.max(0, y - M.NOSE) / (M.Z1 - M.NOSE) : 0)); // 這一端在高度 y 的車身邊緣
  // 車身：側面輪廓（車頭往後斜）擠出成整台，倒圓角；貼圖 v 一律取高度，塗裝線才會水平
  const sh = new THREE.Shape(), P = [[-1, M.Z0], [1, M.Z0], [1, M.NOSE], [1, M.Z1], [-1, M.Z1], [-1, M.NOSE]];
  P.forEach(([s, y], i) => { const yy = Math.min(M.Z1 - b, Math.max(M.Z0 + b, y)), x = endX(s, y) - s * b; i ? sh.lineTo(x, yy) : sh.moveTo(x, yy); });
  const span = M.Z1 + 0.05 - M.Z0, uv = (vs, i) => new THREE.Vector2(0.5, (vs[i * 3 + 1] - M.Z0) / span);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 1 - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 3, curveSegments: 4,
    UVGenerator: { generateTopUV: (g, vs, a, bb, c) => [uv(vs, a), uv(vs, bb), uv(vs, c)], generateSideWallUV: (g, vs, a, bb, c, d) => [uv(vs, a), uv(vs, bb), uv(vs, c), uv(vs, d)] } });
  geo.translate(0, 0, -(0.5 - b)); geo.computeVertexNormals();
  car.add(new THREE.Mesh(geo, K.body));
  // 車頂：灰色車頂板（車頭那端縮短）、兩台冷氣機（上面有格柵）
  const r0 = endX(-1, M.Z1) + (cabs[-1] ? 0.1 : 0.05), r1 = endX(1, M.Z1) - (cabs[1] ? 0.1 : 0.05);
  B(r1 - r0, 0.08, 0.8, roofM, (r0 + r1) / 2, M.Z1 + 0.02, 0);
  [-0.55, 0.2].forEach(x => { B(0.5, 0.1, 0.62, roofM, x, M.Z1 + 0.1, 0); for (let i = 0; i < 4; i++) B(0.06, 0.012, 0.5, under, x - 0.18 + i * 0.12, M.Z1 + 0.155, 0); });
  // 側面：兩組雙開門（門縫、門窗）、中間大窗、兩端小窗（車頭那端是駕駛室窗）、窗上的行先顯示器
  const zs = 0.5 + 0.004;
  [-1, 1].forEach(sd => {
    const z = sd * zs, face = (o) => { o.rotation.y = sd > 0 ? 0 : Math.PI; return o; };
    [-0.56, 0.56].forEach(dx => {
      [-0.17, 0, 0.17].forEach(xx => B(0.012, 1.42, 0.012, dark, dx + xx, 1.1, z));
      B(0.34, 0.012, 0.012, dark, dx, 1.81, z);
      [-0.085, 0.085].forEach(o => B(0.1, 0.52, 0.02, glass, dx + o, 1.45, z));
    });
    B(0.62, 0.62, 0.02, dark, 0, 1.44, sd * (zs - 0.003)); B(0.56, 0.56, 0.024, glass, 0, 1.44, z);
    // 兩端小窗：連結端是長方形（避開車身圓角）；車頭那端是梯形，前緣跟著車頭斜面往後斜
    [-1, 1].forEach(s => {
      if (!cabs[s]) { B(0.21, 0.6, 0.02, dark, s * 0.95, 1.44, sd * (zs - 0.003)); B(0.16, 0.54, 0.024, glass, s * 0.95, 1.44, z); return; }
      const trap = (pad, y0, y1, m, dz, t) => {
        const xb = s * (0.86 - pad), xf = y => endX(s, y) - s * (0.13 - pad), sh = new THREE.Shape();
        sh.moveTo(xb, y0); sh.lineTo(xf(y0), y0); sh.lineTo(xf(y1), y1); sh.lineTo(xb, y1);
        const o = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: false }), m); o.position.z = sd * dz - t / 2; car.add(o);
      };
      trap(0.025, 1.14, 1.74, dark, zs - 0.003, 0.02);   // 黑色窗框
      trap(0, 1.17, 1.71, glass, zs, 0.024);              // 玻璃
    });
    face(add(new THREE.PlaneGeometry(0.34, 0.06), K.side, 0, 1.985, sd * (zs + 0.008)));
    B(0.38, 0.09, 0.01, dark, 0, 1.985, z);
  });
  // 兩端：駕駛台（斜面上的黑色前面板＋擋風玻璃＋正面 LED、頭燈尾燈、豆字徽章、排障器、車鉤）或連結端（黑色貫通幌）
  [1, -1].forEach(s => {
    if (!cabs[s]) { B(0.12, 1.5, 0.66, under, s * (L / 2 + 0.04), 1.15, 0); return; }
    const n = new THREE.Vector3(s * Math.cos(tilt), Math.sin(tilt), 0);
    const onSlant = (y, off) => new THREE.Vector3(endX(s, y), y, 0).addScaledVector(n, off);
    const slab = (y0, y1, w, m, off) => { const len = (y1 - y0) / Math.cos(tilt), p = onSlant((y0 + y1) / 2, off), o = add(new THREE.BoxGeometry(0.02, len, w), m, p.x, p.y, p.z); o.rotation.z = s * tilt; return o; };
    slab(1.1, 1.92, 0.84, dark, 0.004);                                                     // 黑色前面板
    slab(1.16, 1.74, 0.72, glass, 0.012);                                                   // 擋風玻璃
    const lp = onSlant(1.83, 0.02), ledM = add(new THREE.PlaneGeometry(0.5, 0.09), K.front, lp.x, lp.y, 0); ledM.lookAt(lp.clone().add(n));
    const xf = s * (L / 2 + 0.003);
    [-1, 1].forEach(z => {
      B(0.03, 0.13, 0.3, dark, xf, 0.72, z * 0.3);
      const hl = add(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 16), new THREE.MeshBasicMaterial({ color: '#fff6d8' }), xf + s * 0.012, 0.72, z * 0.36); hl.rotation.z = Math.PI / 2;
      const tl = add(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 12), new THREE.MeshBasicMaterial({ color: '#ff3b30' }), xf + s * 0.012, 0.72, z * 0.22); tl.rotation.z = Math.PI / 2;
    });
    const bd = add(new THREE.CircleGeometry(0.085, 24), K.badge, xf + s * 0.014, 0.72, 0); bd.lookAt(bd.position.clone().add(new THREE.Vector3(s, 0, 0)));
    const plow = B(0.12, 0.2, 0.86, under, s * (L / 2 - 0.02), 0.28, 0); plow.rotation.z = -s * 0.3; // 排障器
    B(0.12, 0.06, 0.1, under, s * (L / 2 + 0.06), 0.42, 0);                                       // 車鉤
  });
  // 車底機器與轉向架
  [[-0.3, 0.5], [0.4, 0.4]].forEach(([x, w]) => B(w, 0.14, 0.7, under, x, 0.25, 0));
  [-0.72, 0.72].forEach(x => {
    B(0.62, 0.14, 0.82, under, x, 0.24, 0);
    [-0.2, 0.2].forEach(dx => [-0.43, 0.43].forEach(z => { const w = add(new THREE.CylinderGeometry(0.12, 0.12, 0.06, 18), steel, x + dx, 0.14, z); w.rotation.x = Math.PI / 2; }));
  });
  // 第二節：連結端旁的單臂集電弓（底座、礙子、下臂兩支、上臂、集電舟）
  if (j > 0) {
    const pg = new THREE.Group(); pg.position.set(0.72, M.Z1 + 0.06, 0); car.add(pg);
    const rod = (a, c, r) => { const A = new THREE.Vector3(...a), C = new THREE.Vector3(...c), d = C.clone().sub(A), o = mesh(new THREE.CylinderGeometry(r, r, d.length(), 8), steel, 0, 0, 0);
      o.position.copy(A).add(C).multiplyScalar(0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); pg.add(o); };
    pg.add(mesh(new THREE.BoxGeometry(0.34, 0.03, 0.34), under, -0.05, 0, 0));
    [[-0.2, -0.13], [-0.2, 0.13], [0.1, -0.13], [0.1, 0.13]].forEach(([x, z]) => pg.add(mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.05, 8), glass, x, -0.02, z)));
    [-0.05, 0.05].forEach(z => rod([0.1, 0.03, z], [-0.2, 0.15, 0], 0.01));
    rod([-0.2, 0.15, 0], [0.05, 0.36, 0], 0.008);
    rod([0.05, 0.36, -0.2], [0.05, 0.36, 0.2], 0.01); rod([0.08, 0.355, -0.17], [0.08, 0.355, 0.17], 0.007);
  }
  car.scale.y = 0.78; // 跟其他電車一樣壓到 78% 高
  return car;
}
// 顏色加減亮度（#rrggbb）
function shadeHex(hex, d) { const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, v + d)); return '#' + [f(n >> 16), f((n >> 8) & 255), f(n & 255)].map(v => v.toString(16).padStart(2, '0')).join(''); }
// 路上的汽車（3D）：跟 2D 同一份側面輪廓（CAR_TYPES），下半車身擠出成實心、腰線以上是內縮的深色玻璃車廂，
// 再蓋上車頂、車柱；以自身 +x 為車頭，車子中心在原點
const CAR_Y = z => 0.16 + (z - 4) * 0.0453;                // 2D 的高度（px）換成公尺
function carClipPoly(pts, yc, above) {                     // 把多邊形用一條水平線切開，留上半或下半
  const out = [], inside = p => above ? p[1] >= yc : p[1] <= yc;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    if (inside(a)) out.push(a);
    if (inside(a) !== inside(b)) { const t = (yc - a[1]) / (b[1] - a[1]); out.push([a[0] + (b[0] - a[0]) * t, yc]); }
  }
  return out;
}
const CAR3_MATS = {};
function buildCar3(kind = 'van') {
  const K = CAR_TYPES[kind] || CAR_TYPES.van, L = K.L, car = new THREE.Group();
  const M = (key, make) => CAR3_MATS[key] || (CAR3_MATS[key] = make());
  const paint = col => M('p' + col, () => carShine(new THREE.MeshPhongMaterial({ color: col, shininess: 80, specular: '#777777' }), 0.45, 0.035));
  const trim = M('trim', () => new THREE.MeshPhongMaterial({ color: CAR_TRIM, shininess: 30 }));
  const isBus = kind.startsWith('bus'), glass = M(isBus ? 'glassB' : 'glass', () => carShine(new THREE.MeshPhongMaterial({ color: CAR_GLASS, shininess: 140, specular: '#ffffff' }), 0.8, 0.3, isBus));
  const pts = K.prof.map(([u, z]) => [u - L / 2, CAR_Y(K.bedFloor && u <= K.bed[1] + 0.03 && Math.abs(z - K.bed[2]) < 0.01 ? K.bedFloor : z)]); // 小貨車：貨台地板壓低，四周另外做護欄
  const ext = (poly, depth, bevel, m) => {
    if (poly.length < 3) return null;
    const sh = new THREE.Shape(); poly.forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y)));
    const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: bevel > 0.03 ? 4 : 2, curveSegments: 4 });
    g.translate(0, 0, -depth / 2); const o = new THREE.Mesh(g, m); car.add(o); return o;
  };
  const beltY = CAR_Y(K.beltZ || 13.4);
  const bv = K.bevel || 0.025;
  ext(carClipPoly(pts, beltY, false), 0.78 - 2 * (bv - 0.025), bv, paint(K.body)); // 下半車身（圓頂小車的邊角磨得更圓）
  ext(carClipPoly(pts, beltY - 0.02, true), 0.7, 0.012, glass);                   // 玻璃車廂（內縮，像真的車往上收）
  const roofY = Math.min(CAR_Y(K.roofZ), Math.max(...pts.map(p => p[1])) - 0.05);
  ext(carClipPoly(pts, roofY, true), 0.74, 0.015, paint(K.roofZ < 30 ? K.roof : K.body)); // 車頂
  const W = 0.4;
  K.pillars.concat(K.cargo ? [K.cargo] : []).forEach(([u0, u1]) => {       // 側窗之間的車柱（外送車後段是封閉的貨廂）
    const um = (u0 + u1) / 2, top = CAR_Y(carProfZ(K.prof, um)) - beltY;
    car.add(mesh(new THREE.BoxGeometry(u1 - u0, top, 0.74), paint(K.roofZ < 30 ? K.roof : K.body), um - L / 2, beltY + top / 2, 0));
  });
  if (K.belt) [-1, 1].forEach(sd => car.add(mesh(new THREE.BoxGeometry(L - 0.04, CAR_Y(K.belt[1]) - CAR_Y(K.belt[0]), 0.006), paint(K.belt[2]), 0, (CAR_Y(K.belt[0]) + CAR_Y(K.belt[1])) / 2, sd * (W + 0.03))));
  car.add(mesh(new THREE.BoxGeometry(L + 2 * bv - 0.02, 0.1, 0.82), trim, 0, 0.21, 0));    // 前後保險桿＋下擺
  if (K.label) {                                                                   // 外送車側面的店名
    const tm = M('label', () => new THREE.MeshBasicMaterial({ transparent: true, map: canvasTex(256, 64, c => {
      c.fillStyle = '#b81f18'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 40px "Noto Serif TC", "Noto Serif JP", "PMingLiU", serif'; c.fillText(K.label, 128, 34);
    }) }));
    [-1, 1].forEach(sd => { const t = mesh(new THREE.PlaneGeometry(0.46, 0.115), tm, (K.cargo[0] + K.cargo[1]) / 2 - L / 2, CAR_Y(18.6), sd * 0.378); t.rotation.y = sd > 0 ? 0 : Math.PI; car.add(t); });
  }
  if (K.bed) {                                                                     // 小貨車的開放貨台：深色地板＋左右與後方三片護欄（內側較暗）
    const [b0, b1, bz] = K.bed, fy = CAR_Y(K.bedFloor || bz), gy = CAR_Y(bz), gh = gy - fy, bl = b1 + 0.04 - b0, bm = (b0 + b1 + 0.04) / 2 - L / 2;
    const gate = paint(K.body), inner = paint(shadeHex(K.body, -34));
    car.add(mesh(new THREE.BoxGeometry(bl, 0.012, 0.7), paint(shadeHex(K.body, -52)), bm, fy + 0.006, 0));
    [-1, 1].forEach(sd => { car.add(mesh(new THREE.BoxGeometry(bl, gh, 0.03), gate, bm, fy + gh / 2, sd * 0.375)); car.add(mesh(new THREE.BoxGeometry(bl - 0.02, gh - 0.01, 0.004), inner, bm, fy + gh / 2, sd * 0.357)); });
    car.add(mesh(new THREE.BoxGeometry(0.03, gh, 0.78), gate, b0 - L / 2 - 0.005, fy + gh / 2, 0));
    car.add(mesh(new THREE.BoxGeometry(0.004, gh - 0.01, 0.72), inner, b0 - L / 2 + 0.012, fy + gh / 2, 0));
  }
  if (K.lamp) {                                                                    // 計程車頂燈
    const ly = CAR_Y(carProfZ(K.prof, 0.9));
    car.add(mesh(new THREE.BoxGeometry(0.2, 0.035, 0.3), M('lampbase', () => phong('#c8621a', 30)), 0.9 - L / 2, ly + 0.018, 0));   // 頂燈：深橘底座＋亮橘燈罩，跟 2D 同色
    car.add(mesh(new THREE.BoxGeometry(0.18, 0.08, 0.27), M('lamp', () => new THREE.MeshBasicMaterial({ color: '#f6a640' })), 0.9 - L / 2, ly + 0.075, 0));
  }
  const fz = CAR_Y(carProfZ(K.prof, L - 0.001)), rz = CAR_Y(carProfZ(K.prof, 0.001));
  [-1, 1].forEach(sd => {
    car.add(mesh(new THREE.BoxGeometry(0.02, 0.07, 0.15), M('head', () => new THREE.MeshBasicMaterial({ color: '#fff6d8' })), L / 2 + bv + 0.006, fz - 0.1, sd * 0.27)); // 大燈
    car.add(mesh(new THREE.BoxGeometry(0.02, 0.08, 0.12), M('tail', () => new THREE.MeshBasicMaterial({ color: '#e0332f' })), -L / 2 - bv - 0.006, rz - 0.12, sd * 0.29)); // 尾燈
    const wf = K.wins[K.wins.length - 1][3];                                       // 後照鏡：裝在前門窗前下角（A 柱根部），往外伸一點
    car.add(mesh(new THREE.BoxGeometry(0.05, 0.045, 0.06), paint(K.body), wf[0] - L / 2 - 0.02, CAR_Y(wf[1]) + 0.03, sd * 0.42));
  });
  car.add(mesh(new THREE.BoxGeometry(0.02, 0.05, 0.3), trim, L / 2 + bv + 0.004, fz - 0.12, 0)); // 水箱護罩
  const tire = M('tire', () => phong('#17181b', 10)), hub = M('hub' + K.hub, () => phong(K.hub, 90));
  const wr = isBus ? 0.21 : 0.17; K.wheels.forEach(u => [-1, 1].forEach(sd => {
    const x = u - L / 2, z = sd * 0.36;
    const t = mesh(new THREE.CylinderGeometry(wr, wr, 0.13, 18), tire, x, wr, z); t.rotation.x = Math.PI / 2; car.add(t);
    const h = mesh(new THREE.CylinderGeometry(wr * 0.58, wr * 0.58, 0.135, 14), hub, x, wr, z); h.rotation.x = Math.PI / 2; car.add(h);
  }));
  try { carExtras(car, K, kind, bv); } catch (e) { console.warn('汽車細節先略過', e); }
  return car;
}
function povResize() {
  if (!POV.renderer) return;
  const w = window.innerWidth, h = window.innerHeight;
  POV.renderer.setSize(w, h, false);
  POV.cam.aspect = w / h;
  POV.cam.fov = 0; zoom3Frame(); POV.cam.updateProjectionMatrix(); // 直式手機視野放寬一點，縮放見 tourist.js
}

// ---------- 小工具 ----------
const MATS = {};
function mat(color) { return MATS[color] || (MATS[color] = new THREE.MeshLambertMaterial({ color })); }
function mesh(geo, color, x, y, z) {
  const m = new THREE.Mesh(geo, typeof color === 'string' ? mat(color) : color);
  m.position.set(x, y, z);
  return m;
}
// 蓋整個小鎮時，幾百張招牌的字先不畫（排隊），等編譯著色器的空檔再慢慢畫，按下去才不會停住
const DEFER = { on: false, q: [] };
function deferPaint(ms) { const t = performance.now(); while (DEFER.q.length && performance.now() - t < ms) { const f = DEFER.q.shift(); try { f(); } catch (e) { console.error(e); } } return !DEFER.q.length; }
function canvasTex(w, h, draw, now) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const tex = new THREE.CanvasTexture(cv), again = () => {
    const c = cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h); FT.miss = false; draw(c, w, h); tex.needsUpdate = true;
    const L = cv.late; L.forEach(f => f()); if (FT.miss) FT.redo.push(again); else cv.late = null;
  };
  if (DEFER.on && !now) { cv.late = []; DEFER.q.push(again); return tex; }
  FT.miss = false; draw(cv.getContext('2d'), w, h);
  if (FT.miss) { cv.late = []; FT.redo.push(again); } // 明體字還沒下載好：好了再重畫一次
  return tex;
}
// 立牌：底部中心對齊位置，pxW×pxH 的畫布、世界高度依 PX_PER_M 換算
function makeSprite(pxW, pxH) {
  const cv = document.createElement('canvas');
  cv.width = pxW * 2; cv.height = pxH * 2;
  const tex = new THREE.CanvasTexture(cv);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, alphaTest: 0.05 }));
  sp.center.set(0.5, 0);
  sp.scale.set(pxW / PX_PER_M, pxH / PX_PER_M, 1);
  return { sp, cv, tex, key: null };
}
function paint(s, pxW, pxH, draw) {
  const c = s.cv.getContext('2d');
  c.setTransform(2, 0, 0, 2, 0, 0);
  c.clearRect(0, 0, pxW, pxH);
  draw(c);
  s.tex.needsUpdate = true;
}
// 目前操作中那家店（CUR）在大地圖上的位置（店內局部座標 + 這個 = 世界座標）
function shopOff() { const d = SHOP_DEFS[CUR]; return { x: d.ox, z: d.oy }; }
// 切到某家店的局部座標組：之後 dyn／dynDish／方塊人都加在這組裡，id 前面加上店名避免兩家店撞號
function povUseShop(id) {
  if (!POV.locals[id]) { const g = new THREE.Group(), d = SHOP_DEFS[id]; g.position.set(d.ox, 0, d.oy); POV.scene.add(g); POV.locals[id] = g; }
  POV.local = POV.locals[id]; POV.pfx = id + ':';
}
// 動態立牌：同一個 id 重複使用，狀態 key 改變才重畫；本幀沒用到的會被移除
// 預設用目前那家店的局部座標；global＝世界座標（例如公園小鹿的愛心）
function dyn(id, key, pxW, pxH, draw, global = false) {
  if (!global) id = POV.pfx + id;
  let s = POV.sprites.get(id);
  if (!s) { s = makeSprite(pxW, pxH); s.global = global; (global ? POV.scene : POV.local).add(s.sp); POV.sprites.set(id, s); }
  if (s.key !== key) { paint(s, pxW, pxH, draw); s.key = key; }
  s.used = true;
  s.sp.visible = true;
  return s.sp;
}
// 動態的 3D 小菜模型（店內局部座標），本幀沒用到的會被移除
function dynDish(id, food) {
  id = POV.pfx + id;
  let d = POV.dishes.get(id);
  if (d && d.food !== food) { d.g.parent.remove(d.g); d = null; }
  if (!d) { d = { food, g: dish3D(food) }; POV.local.add(d.g); POV.dishes.set(id, d); }
  d.used = true;
  return d.g;
}

// ---------- 靜態場景（店面有變動時才重建）----------
function staticSig() { return ownedShops().map(id => withShop(id, () => [id, W, lookNow(id), special(), S.tables, S.decor.join(), Object.keys(S.stations).length].join())).join('|') + `|${fundSig()}|${VOXEL}|${FLAT}`; }
function buildStatic() {
  const drop = root => {
    POV.scene.remove(root);
    root.traverse(o => { if (o.geometry) o.geometry.dispose(); [].concat(o.material || []).forEach(m => { if (m && m.map && m.map.isTexture) m.map.dispose(); }); });
  };
  if (POV.statics) drop(POV.statics);
  POV.sig = staticSig();
  const ws = worldKey();
  if (POV.worldSig !== ws) for (const _ of worldMake(ws, drop));
  const g = POV.statics = new THREE.Group();
  POV.anims = []; POV.lod = POV.lodW || [];
  POV.scene.add(g);
}
// 蓋整張地圖，分成很多小段：平常一口氣做完；第一次進 3D 時每段之間讓畫面喘口氣（worldPrep），進度條才會動、手機才不會以為當掉
function* worldMake(ws, drop) {
  if (POV.world) drop(POV.world);
  const wg = new THREE.Group();
  POV.anims = []; POV.worldAnims = []; POV.schoolClock = null;
  yield 0.25;
  lzBuildWorld3D(wg);
  yield 0.65;
  // 原版《豆漿大亨》省資源優化管線：凍結靜態矩陣 → 合併靜態幾何 → 招牌貼圖合批 → InstancedMesh 空間分塊視錐裁切 → 統一受影/投影設定
  wg.traverse(o => {
    if (o.isMesh && !o.userData.dyn && !o.userData.isCar && !o.userData.isPed) {
      o.updateMatrix();
      o.matrixAutoUpdate = false;
    }
  });
  if (typeof mergeStatic === 'function') { try { mergeStatic(wg, POV.worldAnims); } catch (e) { console.warn('mergeStatic 略過', e); } }
  yield 0.78;
  if (typeof atlasSigns === 'function') { try { atlasSigns(wg); } catch (e) { console.warn('atlasSigns 略過', e); } }
  let chunked = []; try { chunked = povChunkInstances(wg); } catch (e) { console.warn('povChunkInstances 略過', e); }
  if (typeof sceneFinish === 'function') { try { sceneFinish(wg); } catch (e) { console.warn('sceneFinish 略過', e); } }
  try { worldCells(wg); } catch (e) { console.warn('worldCells 略過', e); }
  yield 0.90;
  POV.lodW = chunked || [];
  POV.world = wg; POV.worldSig = ws; POV.scene.add(wg);
  yield 1;
}
async function worldPrep() {
  const ws = worldKey(); if (POV.world || POV.worldSig === ws) return; const R = POV.renderer, t0 = performance.now(); let t = t0, n = 0;
  try {
    const it = worldMake(ws, () => {});
    for (;;) {
      DEFER.on = true; let s; try { s = it.next(); } finally { DEFER.on = false; }
      if (s.done) break; if (performance.now() - t < 32) continue;
      warmBar(s.value * WARM_PRE); n++; await new Promise(r => requestAnimationFrame(r)); if (POV.renderer !== R) return; t = performance.now();
    }
    d3('分段蓋好地圖', { ms: Math.round(performance.now() - t0), n });
  } catch (e) { console.warn('分段蓋地圖失敗，改一次蓋好', e); POV.world = null; POV.worldSig = null; }   // 之後 buildStatic 會照舊一次蓋好
}
const WARM_PRE = 0.4;                                    // 進度條前四成是蓋地圖，後六成是準備畫面
function warmBar(f) {
  const p = Math.round(f * 100) + '%', el = document.querySelector('#pov-warm .pw-bar i'), tx = document.getElementById('pov-warm-n');
  if (el) el.style.width = p; if (tx) tx.textContent = p;
}
const worldKey = () => [VOXEL, FLAT, !!S.shops.noodle].join();
function* buildStreets(g) {

  // 地面、人行道、馬路
  // 地面是一整片，捷運站電扶梯那裡挖一個洞，往下的電扶梯才看得到
  const pit = (SCENERY.find(o => o.kind === 'mrt') || {}), PIT = pit.kind ? mrtPit(pit) : null;
  const gx0 = MAP.x0 - 150, gx1 = MAP.x1 + 150, gz0 = MAP.y0 - 150, gz1 = 113.5, RV = SOUTH.river, gs = new THREE.Shape(); // 南邊到沙灘為止，中間空出河道
  gs.moveTo(gx0, -gz0); gs.lineTo(gx1, -gz0); gs.lineTo(gx1, -gz1); gs.lineTo(RV.x1, -gz1); gs.lineTo(RV.x1, -RV.y0); gs.lineTo(RV.x0, -RV.y0); gs.lineTo(RV.x0, -gz1); gs.lineTo(gx0, -gz1); gs.lineTo(gx0, -gz0);
  if (PIT) { const hp = new THREE.Path(); hp.moveTo(PIT.x0, -PIT.z0); hp.lineTo(PIT.x0, -PIT.z1); hp.lineTo(PIT.x1, -PIT.z1); hp.lineTo(PIT.x1, -PIT.z0); hp.lineTo(PIT.x0, -PIT.z0); gs.holes.push(hp); }
  const ground = mesh(new THREE.ShapeGeometry(gs), '#86bf5f', 0, -0.02, 0);
  ground.rotation.x = -Math.PI / 2; g.add(ground);
  // 民權路要貫穿整張地圖（兩端各多 2 格），否則東北角會缺一塊
  const strip = (z0, z1, col, y) => { const m = mesh(new THREE.PlaneGeometry(MAP.x1 - MAP.x0 + 4, z1 - z0), col, (MAP.x0 + MAP.x1) / 2, y, (z0 + z1) / 2); m.rotation.x = -Math.PI / 2; g.add(m); };
  strip(H, H + 1.2, '#e6ddc9', 0.004);
  strip(H + 1.4, H + 4.8, '#676c74', 0.004);
  strip(H + 4.8, H + 5.9, '#e6ddc9', 0.004);
  for (let x = MAP.x0 - 2; x < MAP.x1 + 2; x += 1.6) { const m = mesh(new THREE.PlaneGeometry(0.8, 0.1), '#f4f1e6', x, 0.008, H + 2.5); m.rotation.x = -Math.PI / 2; g.add(m); }
  yield* buildWorld3D(g);
  sceneWorld(g); // 湯海町、水面、路燈、外圍樹林
  jpFlush(g);
}
// 整張地圖收成一個的 InstancedMesh（房子零件、樹葉、竹子…）原本關掉視野裁切、每幀全部畫，
// 筆電內顯吃不消；這裡依地圖每 CHUNK 公尺切成一塊塊，每塊算自己的包圍球，鏡頭看不到、或超過霧的距離的塊整塊不畫。
// 幾何頂點資料大家共用，只多一個小殼子放包圍球
// 房子的細零件（瓦溝、格子、欄杆這種細條和小方塊，userData.lod 標記的那幾組）另外收一塊，離鏡頭超過 userData.lod 公尺就不畫：
// 那麼遠已經在霧裡，看到的是屋頂與牆的大面，細條畫了也分不出來
const POV_CHUNK = 22;
function povChunkInstances(root) {
  const list = []; root.traverse(o => { if (o.isInstancedMesh && !o.frustumCulled && o.count && !o.userData.lz) list.push(o); });
  const M = new THREE.Matrix4(), P = new THREE.Vector3(), Sx = new THREE.Vector3(), lods = [], all = new Map();
  // 同形狀、同材質、同一格的收在一起一次畫完；零件很少的組（千本鳥居、欄杆…）也一起收，不然它們沒有自己的範圍，走到哪裡都整組在畫
  const sum = a => { let h = 0; for (let i = 0; i < a.length; i++) h = (h * 31 + Math.round(a[i] * 1e4)) | 0; return h; };
  const sig = g => g.userData.sig || (g.userData.sig = g.type + '|' + (g.index ? sum(g.index.array) : '') + '|' + Object.keys(g.attributes).sort().map(n => n + g.attributes[n].count + ':' + sum(g.attributes[n].array)).join());
  list.forEach(o => {
    const geo = o.geometry; if (!geo.boundingSphere) geo.computeBoundingSphere(); if (!geo.boundingBox) geo.computeBoundingBox(); if (o.matrixAutoUpdate) o.updateMatrix();
    const r0 = geo.boundingSphere, base = [sig(geo), o.material.uuid, o.parent.uuid, o.renderOrder, !!o.userData.noShadow, !!o.instanceColor, o.castShadow, o.receiveShadow, o.matrixAutoUpdate, o.matrix.elements.join()].join('|'); let B = all.get(base); if (!B) all.set(base, B = new Map());
    for (let i = 0; i < o.count; i++) {
      o.getMatrixAt(i, M); P.copy(r0.center).applyMatrix4(M); const r = r0.radius * M.getMaxScaleOnAxis();
      if (!isFinite(P.x + P.y + P.z + r)) continue;
      let fine = false;
      if (o.userData.lod) {                                    // 三個軸的長度排一排，第二長的也很細（< 0.25）就是細條或小零件
        const e = M.elements, d = [Sx.set(e[0], e[1], e[2]).length(), Sx.set(e[4], e[5], e[6]).length(), Sx.set(e[8], e[9], e[10]).length()].sort((a, b) => a - b);
        fine = d[1] < 0.25;
      }
      const k = ((Math.floor(P.x / POV_CHUNK) + 512) * 1024 + Math.floor(P.z / POV_CHUNK) + 512) * 256 + (fine ? 1 + Math.round(o.userData.lod) : 0);
      let G = B.get(k); if (!G) B.set(k, G = { o, src: [], idx: [], pts: [], fine });
      G.src.push(o); G.idx.push(i); G.pts.push(P.x, P.y, P.z, r);
    }
  });
  all.forEach(B => B.forEach(G => {
    const o = G.o, geo = o.geometry, n = G.idx.length, p = G.pts;
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (let j = 0; j < p.length; j += 4) { x0 = Math.min(x0, p[j]); x1 = Math.max(x1, p[j]); y0 = Math.min(y0, p[j + 1]); y1 = Math.max(y1, p[j + 1]); z0 = Math.min(z0, p[j + 2]); z1 = Math.max(z1, p[j + 2]); }
    const c = new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); let R = 0;
    for (let j = 0; j < p.length; j += 4) R = Math.max(R, Math.hypot(p[j] - c.x, p[j + 1] - c.y, p[j + 2] - c.z) + p[j + 3]);
    const gg = new THREE.BufferGeometry();
    gg.index = geo.index; gg.attributes = geo.attributes; gg.groups = geo.groups; gg.drawRange = geo.drawRange;
    gg.boundingBox = geo.boundingBox; gg.boundingSphere = new THREE.Sphere(c, R);
    const im = new THREE.InstancedMesh(gg, o.material, n), A = im.instanceMatrix.array; if (o.instanceColor) im.setColorAt(0, new THREE.Color());
    for (let k = 0; k < n; k++) {
      const i = G.idx[k], s = G.src[k], a = s.instanceMatrix.array; for (let e = 0; e < 16; e++) A[k * 16 + e] = a[i * 16 + e];
      if (o.instanceColor) { const q = s.instanceColor.array, d = im.instanceColor.array; d[k * 3] = q[i * 3]; d[k * 3 + 1] = q[i * 3 + 1]; d[k * 3 + 2] = q[i * 3 + 2]; }
    }
    if (o.instanceColor) im.instanceColor.needsUpdate = true;
    im.instanceMatrix.needsUpdate = true;
    im.position.copy(o.position); im.quaternion.copy(o.quaternion); im.scale.copy(o.scale); im.updateMatrix(); im.matrixAutoUpdate = o.matrixAutoUpdate;
    im.renderOrder = o.renderOrder; im.castShadow = o.castShadow; im.receiveShadow = o.receiveShadow;
    im.userData = Object.assign({}, o.userData, { shared: true }); im.frustumCulled = true;   // r128 的 InstancedMesh 預設關掉裁切，要自己打開
    o.parent.add(im); if (G.fine) { im.userData.lodFar = o.userData.lod; lods.push(im); }
  }));
  list.forEach(o => o.parent.remove(o));
  POV.scene.onBeforeRender = (r, sc, cam) => {             // 每次畫之前：細零件那幾塊依離鏡頭的距離開關
    const L = POV.lod; if (!L || !L.length) return;
    cam.getWorldPosition(P);
    for (let i = 0; i < L.length; i++) { const m = L[i], sp = m.geometry.boundingSphere; m.visible = P.distanceTo(sp.center) - sp.radius < m.userData.lodFar; }
  };
  return lods;
}
function buildShopInterior(g, id) {
  const D = SHOP_DEFS[id];
  // 地板：一張貼圖畫完全部格子
  const floorTex = canvasTex(W * 64, H * 64, (c) => {
    c.save(); c.scale(2, 2);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const odd = (x + y) % 2, F = floorPal();
      c.fillStyle = F[(y <= 1 ? 2 : 0) + (odd ? 0 : 1)];
      c.fillRect(x * 32, y * 32, 32, 32);
    }
    try { insFloor(c); } catch (e) { console.warn(e); } c.restore();
  });
  const floor = mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshLambertMaterial({ map: floorTex, color: '#cfcac4' }), W / 2, 0.01, H / 2);
  floor.rotation.x = -Math.PI / 2; g.add(floor);

  // 牆：上半漆色、下半磁磚、咖啡色腰線（顏色跟 2D 的那家店一樣）
  const wallTex = (len) => {
    const t = canvasTex(64, 256, (c) => {
      c.fillStyle = D.wall[0]; c.fillRect(0, 0, 64, 256);
      c.fillStyle = D.wall[1]; c.fillRect(0, 165, 64, 91);
      c.strokeStyle = 'rgba(80,120,120,.3)'; c.lineWidth = 1;
      for (let x = 0; x <= 64; x += 32) { c.beginPath(); c.moveTo(x, 165); c.lineTo(x, 256); c.stroke(); }
      c.beginPath(); c.moveTo(0, 210); c.lineTo(64, 210); c.stroke();
      c.fillStyle = '#8b5a2b'; c.fillRect(0, 160, 64, 7); c.fillRect(0, 0, 64, 6);
    });
    t.wrapS = THREE.RepeatWrapping; t.repeat.set(len, 1);
    return new THREE.MeshLambertMaterial({ map: t });
  };
  g.add(mesh(new THREE.BoxGeometry(W + 0.1, 2.8, 0.1), wallTex(W), W / 2 - 0.05, 1.4, -0.05));
  g.add(mesh(new THREE.BoxGeometry(0.1, 2.8, H), wallTex(H), -0.05, 1.4, H / 2));

  // 前方與右側的矮牆（門口留空）
  const low = (len, x, z, alongX) => {
    g.add(mesh(alongX ? new THREE.BoxGeometry(len, 0.9, 0.12) : new THREE.BoxGeometry(0.12, 0.9, len), '#f3e3c3', x, 0.45, z));
    g.add(mesh(alongX ? new THREE.BoxGeometry(len, 0.06, 0.18) : new THREE.BoxGeometry(0.18, 0.06, len), '#8b5a2b', x, 0.92, z));
  };
  low(DOOR_X, DOOR_X / 2, H, true);
  low(W - DOOR_X - 1, (DOOR_X + 1 + W) / 2, H, true);
  low(H, W, H / 2, false);

  // 店內招牌（後牆，設備上方）
  const signTex = canvasTex(512, 96, (c) => {
    c.fillStyle = D.board; c.fillRect(0, 0, 512, 96);
    c.strokeStyle = '#ffd24a'; c.lineWidth = 6; c.strokeRect(8, 8, 496, 80);
    c.font = '900 56px "Noto Serif TC", "Noto Serif JP", "PMingLiU", serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 8; c.strokeStyle = D.boardInk; c.strokeText(D.name, 256, 50);
    c.fillStyle = D.boardText; c.fillText(D.name, 256, 50);
  });
  g.add(mesh(new THREE.PlaneGeometry(3.6, 0.68), new THREE.MeshBasicMaterial({ map: signTex }), 4, 2.3, 0.01));
  g.add(mesh(new THREE.BoxGeometry(1.8, 0.25, 0.5), '#b5c0c8', 2, 1.75, 0.25)); // 抽油煙機

  // 廚房設備
  PRODUCTS.filter(p => p.idx < W).forEach(p => {
    const st = S.stations[p.id], x = p.idx + 0.5;
    g.add(mesh(new THREE.BoxGeometry(0.88, 0.9, 0.8), st ? '#c3cdd4' : '#b5b5b5', x, 0.45, 0.46));
    g.add(mesh(new THREE.BoxGeometry(0.9, 0.03, 0.82), '#eef2f5', x, 0.915, 0.46));
    if (!st) return;
    const icon = mesh(new THREE.PlaneGeometry(0.34, 0.34), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(ICON[p.id]), transparent: true }), x, 0.5, 0.87);
    g.add(icon);
    const y0 = 0.93;
    switch (p.kind) {
      case 'pot':
        g.add(mesh(cylG(0.3, 0.3, 0.45, 18), '#aab4bc', x, y0 + 0.225, 0.42));
        g.add(mesh(cylG(0.26, 0.26, 0.02, 18), '#f5e6be', x, y0 + 0.455, 0.42));
        break;
      case 'griddle': g.add(mesh(new THREE.BoxGeometry(0.72, 0.04, 0.6), '#3b3b40', x, y0 + 0.02, 0.42)); break;
      case 'bucket':
        g.add(mesh(new THREE.CylinderGeometry(0.27, 0.23, 0.3, 24), '#c68b4e', x, y0 + 0.15, 0.42));     // 飯桶（圓）
        [0.08, 0.2].forEach(h => g.add(mesh(new THREE.CylinderGeometry(0.262, 0.255, 0.025, 24), '#8b5a2b', x, y0 + h, 0.42))); // 木箍
        g.add(mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.02, 24), '#fffaf0', x, y0 + 0.3, 0.42));
        break;
      case 'steamer':
        [0, 1, 2].forEach(k => g.add(mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.15, 24), k === 2 ? '#e2c078' : '#dcb56b', x, y0 + 0.08 + k * 0.16, 0.42))); // 圓形竹蒸籠
        g.add(mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.02, 24), '#e9c983', x, y0 + 0.48, 0.42));
        break;
      case 'oven':
        g.add(mesh(new THREE.BoxGeometry(0.62, 0.5, 0.56), '#8e3b2e', x, y0 + 0.25, 0.42));
        g.add(mesh(new THREE.BoxGeometry(0.4, 0.18, 0.02), '#ffb347', x, y0 + 0.22, 0.71));
        break;
      case 'boiler': { // 煮麵爐：不鏽鋼大湯鍋滾著清湯，鍋邊掛兩支竹撈子
        g.add(mesh(new THREE.CylinderGeometry(0.29, 0.27, 0.36, 28), phong('#b9c2ca', 70), x, y0 + 0.18, 0.42));
        const lip = mesh(new THREE.TorusGeometry(0.29, 0.012, 6, 28), phong('#dfe5ea', 90), x, y0 + 0.36, 0.42); lip.rotation.x = Math.PI / 2; g.add(lip);
        g.add(mesh(new THREE.CylinderGeometry(0.275, 0.275, 0.01, 28), phong('#eedca8', 90), x, y0 + 0.33, 0.42));
        [-0.11, 0.11].forEach(dx => {
          const h = mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.42, 6), '#c9a165', x + dx, y0 + 0.5, 0.3); h.rotation.x = -0.45; g.add(h);   // 竹柄
          g.add(mesh(new THREE.SphereGeometry(0.065, 12, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#d7b77a', side: THREE.DoubleSide }), x + dx, y0 + 0.36, 0.42)); // 竹編撈子
        });
        break;
      }
      case 'case': case 'goose': { // 黑白切玻璃冷藏櫃／烤鵝櫃：不鏽鋼底盤＋玻璃罩，食物（3D 小菜）放在裡面
        const tall = p.kind === 'goose' ? 0.72 : 0.42;
        g.add(mesh(new THREE.BoxGeometry(0.8, 0.03, 0.66), phong('#c9d0d6', 80), x, y0 + 0.015, 0.42));
        g.add(mesh(new THREE.BoxGeometry(0.78, tall, 0.62), new THREE.MeshPhongMaterial({ color: '#d8f0f8', transparent: true, opacity: 0.18, shininess: 120, specular: '#ffffff', depthWrite: false }), x, y0 + 0.03 + tall / 2, 0.42));
        g.add(mesh(new THREE.BoxGeometry(0.82, 0.04, 0.66), p.kind === 'goose' ? '#b3261e' : phong('#c9d0d6', 80), x, y0 + 0.05 + tall, 0.42));
        [[-0.39, 0.11], [0.39, 0.11], [-0.39, 0.73], [0.39, 0.73]].forEach(([dx, z]) => g.add(mesh(new THREE.BoxGeometry(0.02, tall, 0.02), phong('#c9d0d6', 80), x + dx, y0 + 0.03 + tall / 2, z))); // 四根鋁框
        if (p.kind === 'goose') { // 吊著兩隻燒得油亮的鵝
          g.add(mesh(new THREE.BoxGeometry(0.7, 0.015, 0.015), phong('#c9d0d6', 80), x, y0 + 0.7, 0.36));
          [-0.17, 0.17].forEach(dx => {
            g.add(mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.06, 4), '#777', x + dx, y0 + 0.66, 0.36));            // 掛鉤
            g.add(mesh(new THREE.CylinderGeometry(0.014, 0.02, 0.12, 8), phong('#9a4a1c', 80), x + dx, y0 + 0.58, 0.36)); // 脖子
            const body = mesh(new THREE.SphereGeometry(1, 16, 12), phong('#b5622a', 90), x + dx, y0 + 0.4, 0.36); body.scale.set(0.1, 0.15, 0.085); g.add(body);
          });
        }
        break;
      }
    }
  });
  // 加長區的飲料冰箱
  for (let x = PRODUCTS.length; x < W; x++) {
    g.add(mesh(new THREE.BoxGeometry(0.84, 1.9, 0.7), '#e9eef2', x + 0.5, 0.95, 0.41));
    g.add(mesh(new THREE.BoxGeometry(0.68, 1.5, 0.02), '#cfeaf7', x + 0.5, 1.0, 0.77));
  }

  // 餐桌與椅子
  for (let i = 0; i < S.tables; i++) {
    const [tx, ty] = TABLE_SLOTS[i], cx = tx + 0.5, cz = ty + 0.5;
    // 桌椅縮小到 85%，跟人物比例一致
    g.add(mesh(new THREE.BoxGeometry(0.71, 0.045, 0.65), '#f3e1bd', cx, 0.63, cz));
    [[-0.29, -0.255], [0.29, -0.255], [-0.29, 0.255], [0.29, 0.255]].forEach(([dx, dz]) => g.add(mesh(new THREE.BoxGeometry(0.045, 0.61, 0.045), '#8b5a2b', cx + dx, 0.305, cz + dz)));
    [['L', tx - 1], ['R', tx + 1]].forEach(([side, sx]) => {
      const x = sx + 0.5;
      g.add(mesh(new THREE.BoxGeometry(0.375, 0.035, 0.375), '#c7874a', x, 0.375, cz));
      [[-0.153, -0.153], [0.153, -0.153], [-0.153, 0.153], [0.153, 0.153]].forEach(([dx, dz]) => g.add(mesh(new THREE.BoxGeometry(0.035, 0.375, 0.035), '#9a6231', x + dx, 0.1875, cz + dz)));
      g.add(mesh(new THREE.BoxGeometry(0.045, 0.39, 0.375), '#b5763c', x + (side === 'L' ? -0.187 : 0.187), 0.585, cz));
    });
  }

  // 地上裝潢：做成真的立體模型（原本是 2D 立牌，從側面看會很怪）；正面朝 +z（店門那側）
  S.decor.forEach(id => {
    const d = DECOR_MAP[id];
    if (d.place !== 'floor') return;
    const [tx, ty] = decorTile(d);
    decor3D(g, id, tx + 0.5, ty + 0.5);
  });
  // 牆上裝潢
  const has = id => S.decor.includes(id);
  const onLeft = (w, h, z, y, col, dx = 0.012) => { const m = mesh(new THREE.PlaneGeometry(w, h), col, dx, y, z); m.rotation.y = Math.PI / 2; g.add(m); };
  if (has('window')) { onLeft(1.9, 1.3, 2.25, 1.75, '#8b5a2b'); onLeft(1.7, 1.1, 2.25, 1.75, '#bfe6ff', 0.03); }
  if (has('menuboard')) onLeft(1.7, 1.15, 4.95, 1.7, new THREE.MeshLambertMaterial({ map: canvasTex(256, 176, (c) => {
    c.fillStyle = '#2f4f3a'; c.fillRect(0, 0, 256, 176);
    c.strokeStyle = '#8b5a2b'; c.lineWidth = 12; c.strokeRect(0, 0, 256, 176);
    c.fillStyle = '#f5f5e8'; c.font = '700 26px "Noto Serif TC", "Noto Serif JP", "PMingLiU", serif'; c.textAlign = 'left'; c.textBaseline = 'middle';
    menuBoardLines().forEach((s, i) => c.fillText(s, 20, 34 + i * 36, 216));
  }) }));
  if (has('tv')) { onLeft(1.8, 1.05, 7.35, 1.8, '#2b2b30'); onLeft(1.6, 0.85, 7.35, 1.8, new THREE.MeshBasicMaterial({ map: canvasTex(256, 136, (c) => drawNewsScreen(c, 256, 136, 3)) }), 0.03); }
  if (has('lantern')) [0.8, Math.min(7.2, W - 0.8)].forEach(x => g.add(mesh(sphG(0.2, 14, 10), '#e03a2a', x, 2.3, 0.3)));

  shopInside(g, id); shopFront(g, id);
  // 店外的樹（豆漿店兩側）
  // 櫻花樹統一由 forest3d.js 種（見 buildPOVWorld 的 forestSet）
}

// ---------- 三民高中（3D，日本高校風）：白色四層校舍（每層一整排大窗＋窗框直條、樓板線）、中間突出的樓梯塔
// 頂上有跟著遊戲時間走的大時鐘與校名牌，屋頂一圈綠色鐵絲網、牆上「祝 全国大会出場」直幅布條、一樓玄關雨遮 ----------
function jpSchool3(g, b) {
  const w = b.x1 - b.x0, d = b.y1 - b.y0, cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, h = b.h / PX_M * 1.4, fh = h / 4, tw = 1.8, td = 0.65;
  // 校舍本體：白牆；南面每層一道水泥雨遮（庇）、一整排鋁窗（玻璃、窗框、直條、橫條，有些拉著米色窗簾）、窗間的柱子；北面走廊側窗
  const white = '#f3f1ea', B = (col, sw, sh, sd, x, y, z) => jpB('box', col, sw, sh, sd, x, y, z), zf = b.y1, zb = b.y0;
  g.add(mesh(new THREE.BoxGeometry(w, h, d), [mat(white), mat(white), mat('#b9b6ae'), mat(white), mat(white), mat(white)], cx, h / 2, cy));
  jpB('shadow', '#ffffff', w + 2, 1, d + 2.2, cx - 0.4, 0.012, cy - 0.3);
  B('#d9d5ca', w + 0.04, 0.3, d + 0.04, cx, 0.15, cy);
  const bays = []; for (let x = b.x0 + 0.3; x + 0.9 <= b.x1 - 0.25; x += 0.9) bays.push(x + 0.45);
  for (let f = 0; f < 4; f++) {
    const y0 = f * fh, gy = y0 + fh * 0.5, gh = fh * 0.56;
    B('#e7e3d9', w + 0.12, 0.06, 0.34, cx, y0 + fh * 0.86, zf + 0.17);                                                 // 南面雨遮
    if (f) B('#dedad0', w + 0.02, 0.05, 0.04, cx, y0, zf + 0.02);                                                       // 樓板線
    bays.forEach((x, i) => {
      if (Math.abs(x - cx) < tw / 2 + 0.4) return;
      B('#86aecb', 0.8, gh, 0.02, x, gy, zf + 0.012);
      if (hash3(i, f, 4) < 0.45) B('#efe4c6', 0.38, gh - 0.04, 0.01, x + (hash3(f, i, 2) < 0.5 ? -0.2 : 0.2), gy, zf + 0.022);   // 窗簾
      [gy - gh / 2, gy + gh / 2, gy + gh * 0.18].forEach(y => B('#9aa4ad', 0.84, 0.035, 0.04, x, y, zf + 0.025));
      [-0.41, -0.137, 0.137, 0.41].forEach(o => B('#9aa4ad', 0.035, gh, 0.04, x + o, gy, zf + 0.025));
      B('#9aa4ad', 0.8, gh * 0.85, 0.02, x, gy, zb - 0.012);                                                            // 北面走廊窗
    });
  }
  bays.forEach((x, i) => { if (i % 2 === 0 && Math.abs(x - 0.45 - cx) > tw / 2 + 0.3) B('#f6f4ee', 0.14, h, 0.1, x - 0.45, h / 2, zf + 0.05); });  // 柱
  [b.x0, b.x1].forEach(x => { for (let f = 0; f < 4; f++) B('#86aecb', 0.02, fh * 0.5, 0.7, x + (x < cx ? -0.012 : 0.012), f * fh + fh * 0.5, cy); });   // 山牆窗
  // 樓梯塔
  const th = h + 0.85, tz = b.y1 + td / 2 - 0.1;
  g.add(mesh(new THREE.BoxGeometry(tw, th, td), '#f6f4ee', cx, th / 2, tz));
  g.add(mesh(new THREE.BoxGeometry(tw + 0.08, 0.12, td + 0.08), '#d9d5ca', cx, th + 0.06, tz));
  const fz = b.y1 + td - 0.1 + 0.01;
  for (let f = 1; f < 4; f++) g.add(mesh(new THREE.PlaneGeometry(0.36, fh * 0.55), '#9fc8e6', cx, f * fh + fh * 0.5, fz));
  // 玄關：兩扇玻璃門（鋁框、橫把手）、三階台階、兩支柱子撐起的雨遮（前緣有校名條）
  const P = [], sx = 0.24, dh = 0.78;
  partBox(P, cx, dh / 2 + 0.24, fz - 0.005, 1.02, dh, 0.03, '#3a4654');
  [-1.5, -0.5, 0.5, 1.5].forEach(k => { partBox(P, cx + k * sx, dh / 2 + 0.24, fz + 0.01, sx - 0.04, dh - 0.08, 0.01, '#8fb4cc'); partBox(P, cx + k * sx, 0.24 + dh * 0.48, fz + 0.025, sx - 0.08, 0.025, 0.02, '#c8ccd0'); });
  [-2, -1, 0, 1, 2].forEach(k => partBox(P, cx + k * sx, dh / 2 + 0.24, fz + 0.02, 0.035, dh, 0.035, '#b0b6bc'));
  partBox(P, cx, 0.24 + dh + 0.02, fz + 0.02, 1.04, 0.04, 0.035, '#b0b6bc'); partBox(P, cx, 0.26, fz + 0.02, 1.04, 0.04, 0.035, '#b0b6bc');
  [0, 1, 2].forEach(k => partBox(P, cx, 0.04 + k * 0.08, fz + 0.62 - k * 0.18, 2.1 - k * 0.12, 0.08, 0.2 + k * 0.18, k % 2 ? '#d4d0c6' : '#cbc7bd'));
  partBox(P, cx, 0.03, fz + 0.75, 2.3, 0.06, 0.2, '#bdb9af');
  [-1, 1].forEach(sg => { partBox(P, cx + sg * 1.05, 0.6, fz + 1.1, 0.12, 1.2, 0.12, '#ece9e1'); partBox(P, cx + sg * 1.05, 0.03, fz + 1.1, 0.18, 0.06, 0.18, '#bdb9af'); });
  partBox(P, cx, 1.25, fz + 0.62, 2.5, 0.1, 1.25, '#e6e2d8'); partBox(P, cx, 1.18, fz + 1.24, 2.5, 0.06, 0.04, '#c9c5bb');
  partBox(P, cx, 1.3, fz + 1.25, 2.52, 0.03, 0.03, '#9aa0a6');
  // 屋頂：實心女兒牆＋壓頂，上面一圈綠色鐵欄杆（柱、上下橫桿）
  [[w, cx, b.y0 + 0.06, 0], [w, cx, b.y1 - 0.06, 0], [d, b.x0 + 0.06, cy, 1], [d, b.x1 - 0.06, cy, 1]].forEach(([L, x, z, rot]) => {
    partBox(P, x, h + 0.17, z, rot ? 0.12 : L, 0.34, rot ? L : 0.12, '#ece9e1');
    partBox(P, x, h + 0.35, z, rot ? 0.18 : L + 0.06, 0.04, rot ? L + 0.06 : 0.18, '#c9c5bb');
    partBox(P, x, h + 0.95, z, rot ? 0.04 : L - 0.1, 0.04, rot ? L - 0.1 : 0.04, '#3f8a5a');
    const k = Math.round(L / 1.2); for (let i = 0; i <= k; i++) { const t = -L / 2 + 0.05 + i * (L - 0.1) / k; partBox(P, rot ? x : x + t, h + 0.65, rot ? z + t : z, 0.045, 0.6, 0.045, '#3f8a5a'); }
  });
  partsMesh(g, P);
  // 大時鐘（指針跟著遊戲時間）與校名牌
  const clk = new THREE.Group(); clk.position.set(cx, h + 0.32, fz + 0.005); g.add(clk);
  clk.add(mesh(new THREE.CircleGeometry(0.34, 32), new THREE.MeshBasicMaterial({ map: canvasTex(128, 128, (c) => {
    c.fillStyle = '#2b2f35'; c.beginPath(); c.arc(64, 64, 63, 0, Math.PI * 2); c.fill(); c.fillStyle = '#ffffff'; c.beginPath(); c.arc(64, 64, 57, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#2b2f35'; for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; c.lineWidth = k % 3 ? 3 : 6; c.beginPath(); c.moveTo(64 + Math.cos(a) * 44, 64 + Math.sin(a) * 44); c.lineTo(64 + Math.cos(a) * 54, 64 + Math.sin(a) * 54); c.stroke(); }
  }) }), 0, 0, 0));
  const hand = (len, wd) => { const p = new THREE.Group(); p.position.z = 0.01; const m = mesh(new THREE.PlaneGeometry(wd, len), '#1d1d24', 0, len / 2 - 0.03, 0); p.add(m); clk.add(p); return p; };
  POV.schoolClock = { h: hand(0.17, 0.035), m: hand(0.26, 0.022) };
  signPlane(g, '三民高校', '', cx, fz + 0.01, h - 0.18, 1.3, 0.24, 0, '#2b3a5c', '#ffffff');
  // 直幅布條：掛在樓梯塔正面左側，下緣在玄關雨遮上方
  const bx = cx - 0.6, btop = h - 0.42, bbot = 1.62, bhh = btop - bbot;
  g.add(mesh(new THREE.PlaneGeometry(0.4, bhh), new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, map: canvasTex(48, 360, (c) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, 48, 360); c.fillStyle = '#d23a2a'; c.fillRect(0, 0, 48, 12); c.fillRect(0, 348, 48, 12);
    c.fillStyle = '#c0392b'; c.font = 'bold 34px "Noto Serif TC", "Noto Serif JP", "PMingLiU", serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; [...'祝全国大会出場'].forEach((ch, i) => c.fillText(ch, 24, 40 + i * 44));
  }) }), bx, (btop + bbot) / 2, fz + 0.04));
  const RP = []; partBox(RP, bx, btop + 0.02, fz + 0.04, 0.48, 0.035, 0.035, '#8a8f95'); partBox(RP, bx, bbot - 0.02, fz + 0.04, 0.46, 0.03, 0.03, '#8a8f95');
  [-0.22, 0.22].forEach(o => partBox(RP, bx + o, btop + 0.02, fz + 0.02, 0.03, 0.03, 0.05, '#8a8f95'));
  // 樓梯塔的窗：鋁框四邊＋中間直框
  for (let f = 1; f < 4; f++) { const wy = f * fh + fh * 0.5, wh = fh * 0.55;
    [wy - wh / 2, wy + wh / 2].forEach(y => partBox(RP, cx, y, fz + 0.015, 0.44, 0.04, 0.04, '#b0b6bc')); [-0.2, 0, 0.2].forEach(o => partBox(RP, cx + o, wy, fz + 0.015, 0.035, wh, 0.035, '#b0b6bc')); partBox(RP, cx, wy - wh / 2 - 0.04, fz + 0.04, 0.5, 0.03, 0.08, '#d9d5ca'); }
  partsMesh(g, RP);
}
function schoolClock3D() {
  const C = POV.schoolClock; if (!C) return;
  const mins = S.clock % 720;                                                       // 遊戲時鐘（分鐘）→ 12 小時制指針
  C.m.rotation.z = -(mins % 60) / 60 * Math.PI * 2; C.h.rotation.z = -mins / 720 * Math.PI * 2;
}

// ---------- 公園池塘（3D）：跟 2D 方塊畫風一樣的方形池，石塊池緣、半透明水面下有錦鯉游來游去；步道經過處架紅色太鼓橋 ----------
const PARK_POND = { x0: 3.3, y0: 20.3, x1: 8.7, y1: 22.7, rim: 0.3 };
const PARK_BRIDGE = { x0: 3.0, x1: 9.0, y0: 21.0, y1: 21.8, rise: 0.5 };   // 沿著東西向步道跨過池塘
function parkPond3D(g) {
  const P = PARK_POND, r = P.rim, ix0 = P.x0 + r, ix1 = P.x1 - r, iy0 = P.y0 + r, iy1 = P.y1 - r, stone = '#c9c2b2';
  [[P.x0, P.y0, P.x1, iy0], [P.x0, iy1, P.x1, P.y1], [P.x0, iy0, ix0, iy1], [ix1, iy0, P.x1, iy1]].forEach(([a, b, c, d]) =>
    g.add(mesh(new THREE.BoxGeometry(c - a, 0.14, d - b), stone, (a + c) / 2, 0.07, (b + d) / 2)));
  const bottom = mesh(new THREE.PlaneGeometry(ix1 - ix0, iy1 - iy0), new THREE.MeshLambertMaterial({ map: canvasTex(128, 64, (c, w, h) => {   // 池底：中間深、靠池緣淺，撒小石子
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#556a58'); gr.addColorStop(0.2, '#2c4c48'); gr.addColorStop(0.8, '#2c4c48'); gr.addColorStop(1, '#556a58');
    c.fillStyle = gr; c.fillRect(0, 0, w, h);
    for (let k = 0; k < 140; k++) { c.fillStyle = `rgba(${140 + k % 70},${135 + k % 50},115,.3)`; c.beginPath(); c.arc(hash3(k, 1, 2) * w, hash3(k, 2, 2) * h, 0.8 + hash3(k, 3, 2) * 1.8, 0, 6.28); c.fill(); }
  }) }), (ix0 + ix1) / 2, 0.016, (iy0 + iy1) / 2);                                                             // 池底
  bottom.rotation.x = -Math.PI / 2; g.add(bottom);
  const water = mesh(new THREE.PlaneGeometry(ix1 - ix0, iy1 - iy0), new THREE.MeshPhongMaterial({ color: '#3f8a92', transparent: true, opacity: 0.38, shininess: 110, specular: '#ffffff', depthWrite: false }), (ix0 + ix1) / 2, 0.1, (iy0 + iy1) / 2);
  water.rotation.x = -Math.PI / 2; water.renderOrder = 2; g.add(water);
  // 錦鯉（nature3d.js）：池裡有身形、花紋、會擺尾的錦鯉；游動範圍避開池緣
  if (typeof natureKoiPond === 'function') { NAT.koi = []; natureKoiPond(g, { cx: (ix0 + ix1) / 2, cz: (iy0 + iy1) / 2, ax: (ix1 - ix0) / 2 - 0.45, az: (iy1 - iy0) / 2 - 0.25 }, 5, 0.024, 0.36, 3); }
  // 太鼓橋：拱起的木頭橋面（一段段斜板）、兩側紅欄杆（立柱＋順著拱的扶手）、四角擬寶珠、橋墩
  const B = PARK_BRIDGE, n = 14, cy = (B.y0 + B.y1) / 2, wd = B.y1 - B.y0, hAt = x => 0.16 + B.rise * Math.sin(Math.PI * (x - B.x0) / (B.x1 - B.x0));
  const red = '#d23a2a', wood = '#9a6a3f';
  for (let i = 0; i < n; i++) {
    const xa = B.x0 + (B.x1 - B.x0) * i / n, xb = B.x0 + (B.x1 - B.x0) * (i + 1) / n, ya = hAt(xa), yb = hAt(xb), len = Math.hypot(xb - xa, yb - ya);
    const plank = mesh(new THREE.BoxGeometry(len + 0.01, 0.06, wd), wood, (xa + xb) / 2, (ya + yb) / 2, cy); plank.rotation.z = Math.atan2(yb - ya, xb - xa); g.add(plank);
    [B.y0 + 0.04, B.y1 - 0.04].forEach(z => {
      const rail = mesh(new THREE.BoxGeometry(len + 0.01, 0.04, 0.05), red, (xa + xb) / 2, (ya + yb) / 2 + 0.34, z); rail.rotation.z = plank.rotation.z; g.add(rail);
      const low = mesh(new THREE.BoxGeometry(len + 0.01, 0.03, 0.04), red, (xa + xb) / 2, (ya + yb) / 2 + 0.17, z); low.rotation.z = plank.rotation.z; g.add(low);
      if (i % 2 === 0 || i === n - 1) { const x = i === n - 1 ? xb : xa; g.add(mesh(new THREE.BoxGeometry(0.06, 0.4, 0.06), red, x, hAt(x) + 0.17, z)); }
    });
  }
  [B.x0, B.x1].forEach(x => [B.y0 + 0.04, B.y1 - 0.04].forEach(z => g.add(mesh(new THREE.SphereGeometry(0.05, 10, 8), '#e2b33c', x, hAt(x) + 0.42, z)))); // 擬寶珠
  [0.3, 0.7].forEach(t => { const x = B.x0 + (B.x1 - B.x0) * t, h = hAt(x); [B.y0 + 0.12, B.y1 - 0.12].forEach(z => g.add(mesh(new THREE.BoxGeometry(0.08, h, 0.08), '#8c2a20', x, h / 2, z))); });
}
function parkKoi3D(T) {
  if (typeof natureKoiFrame === 'function') natureKoiFrame(T);
}

// ---------- 3D 大地圖：環線街道、軌道、車站、建築與地標 ----------
// 地上的跑道形（直道沿 x、兩端半圓）：中心 (cx, cy)、直道半長 hl、半徑 r
function stadiumPlane(g, cx, cy, hl, r, color, y) {
  const sh = new THREE.Shape();
  sh.absarc(hl, 0, r, -Math.PI / 2, Math.PI / 2, false); sh.absarc(-hl, 0, r, Math.PI / 2, Math.PI * 1.5, false);
  const m = mesh(new THREE.ShapeGeometry(sh, 24), color, cx, y, cy); m.rotation.x = -Math.PI / 2; g.add(m);
}
function groundRect(g, x0, y0, x1, y1, color, y = 0.006) {
  const m = mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0), color, (x0 + x1) / 2, y, (y0 + y1) / 2);
  m.rotation.x = -Math.PI / 2; g.add(m);
}
const PX_M = 30; // 2D 建築高度（像素）換成公尺
let WIN_TEX = null;
function windowMat(color) {
  if (!WIN_TEX) WIN_TEX = canvasTex(64, 64, (c) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, 64, 64);
    c.fillStyle = '#8fb8d8'; c.fillRect(14, 16, 36, 28);
    c.strokeStyle = '#6b6f76'; c.lineWidth = 3; c.strokeRect(14, 16, 36, 28);
  });
  const t = WIN_TEX.clone(); t.needsUpdate = true; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return { t, m: new THREE.MeshLambertMaterial({ color, map: t }) };
}
// 方塊風格：圓柱、球、錐都換成方塊
function cylG(r1, r2, h, seg) { const r = Math.max(r1, r2); return VOXEL ? new THREE.BoxGeometry(r * 1.8, h, r * 1.8) : new THREE.CylinderGeometry(r1, r2, h, seg); }
function sphG(r, a, b) { return VOXEL ? new THREE.BoxGeometry(r * 1.6, r * 1.6, r * 1.6) : new THREE.SphereGeometry(r, a, b); }
// 方塊樹（3D）：跟 2D 同一組方塊（voxTreeCells），42 像素＝1 格高才是正方體，整棵再放大 TREE3_K 倍；
// 所有樹同顏色的方塊收進 acc，最後一個顏色做成一個 InstancedMesh，整張地圖的樹只要幾次繪製
const TREE3_K = 1.6;
function voxTree3(acc, tx, tz, s, v) {
  const K = TREE3_K, M = new THREE.Matrix4();
  voxTreeCells(s, v).forEach(b => {
    const h = b.h / 42 * K;
    M.makeScale(b.w * K, h, b.d * K).setPosition(tx + (b.x + b.w / 2) * K, b.z / 42 * K + h / 2, tz + (b.y + b.d / 2) * K);
    (acc[b.col] || (acc[b.col] = [])).push(M.clone());
  });
}
function voxTree3Flush(g, acc) {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  Object.entries(acc).forEach(([col, ms]) => {
    const im = new THREE.InstancedMesh(geo, mat(col), ms.length);
    ms.forEach((m, i) => im.setMatrixAt(i, m));
    im.frustumCulled = false; // 包圍球只算到原點那一顆方塊，不關掉會被誤判在畫面外
    g.add(im);
  });
}
function coneG(r, h, seg) { return VOXEL ? new THREE.BoxGeometry(r * 1.3, h, r * 1.3) : new THREE.ConeGeometry(r, h, seg); }
const SIGN_TEX = new Map();
function signK() { return !(window.matchMedia && matchMedia('(pointer: coarse)').matches) ? 2 : GFX.cur && GFX.cur.key === 'min' ? 1 : 1.5; }   // 電腦 2 倍、手機 1.5 倍（近看小招牌字才清楚）、極省電 1 倍
// 招牌：正反兩面各貼一張（單面材質），從背面看文字才不會左右鏡射；subBack＝背面的副標（左右方向相反）
function signPlane(g, txt, sub, x, y, z, w, h, rotY, bg = '#ffffff', fg = '#1f2a33', subBack = sub) {
  const W = Math.max(64, Math.min(640, Math.round(96 * w / h)));      // 畫布跟招牌同比例，字才不會被拉寬
  // 一樣的招牌共用一張貼圖；手機解析度低一點（原本每面 2 倍、各畫一張，整個小鎮好幾百張，中低階手機記憶體撐不住）
  const k = h < 0.35 ? 2 : signK(), tag = [txt, W, bg, fg, k].join('|');   // 很小的名牌（字小）維持 2 倍，近看才讀得到；貼圖本來就小
  const face = (s, r) => {
    const kk = tag + '|' + (s || ''); let tex = SIGN_TEX.get(kk);
    if (!tex) SIGN_TEX.set(kk, tex = canvasTex(Math.round(W * k), Math.round(96 * k), (c) => {
      c.scale(k, k); c.fillStyle = bg; c.fillRect(0, 0, W, 96);
      c.fillStyle = fg; c.font = `900 ${s ? 34 : 44}px "Noto Serif TC", "Noto Serif JP", "PMingLiU", serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, W / 2, s ? 34 : 48, W - 12);
      if (s) { c.fillStyle = '#2f7d4f'; c.fillRect(8, 64, W - 16, 24); c.fillStyle = '#fff'; c.font = '700 16px "Noto Serif TC", "Noto Serif JP", "PMingLiU", serif'; c.fillText(s, W / 2, 77, W - 12); }
    }));
    const m = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }), x, z, y);
    m.rotation.y = rotY + r; g.add(m);
  };
  face(sub, 0); face(subBack, Math.PI);
}
// 一組小零件（細條、小方塊）收成一個 InstancedMesh、每個零件自己的顏色：廟的瓦溝、垂脊、斗拱都用這個
function mrtPit(b) {                                                                  // 捷運站電扶梯往下的洞（地面、地坪都在這裡留空）
  const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, L = b.y1 - b.y0 - 1.8;
  return { x0: cx - 0.92, x1: cx + 0.82, z0: cy - L / 2 - 0.1, z1: cy + L / 2 - 0.1 };
}
function partsMesh(g, parts) {
  if (!parts.length) return;
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: '#ffffff' }), parts.length), C = new THREE.Color();
  parts.forEach(([m, col], i) => { im.setMatrixAt(i, m); im.setColorAt(i, C.set(col)); });
  im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
  im.frustumCulled = false; im.userData.lod = 40; g.add(im);   // 廟、塔的瓦溝斗拱：地標從遠處也看得到，40 公尺內都畫
}
let PART_Z = null; // THREE 是延遲載入的，不能在檔案最外層 new
// 從 a 到 b 的細條（w 寬、h 厚）
function partSeg(parts, a, b, w, h, col) {
  const A = new THREE.Vector3(...a), D = new THREE.Vector3(...b).sub(A), len = D.length(); if (len < 1e-4) return;
  PART_Z = PART_Z || new THREE.Vector3(0, 0, 1); const Q = new THREE.Quaternion().setFromUnitVectors(PART_Z, D.clone().normalize());
  parts.push([new THREE.Matrix4().compose(A.add(D.multiplyScalar(0.5)), Q, new THREE.Vector3(w, h, len)), col]);
}
function partBox(parts, x, y, z, w, h, d, col, ry = 0) {
  parts.push([new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(w, h, d)), col]);
}
// 曲面屋頂（3D）：n 邊形底（4＝歇山頂、8＝八角亭），角落上翹、簷口中間微微下垂；
// 屋面一道道琉璃瓦溝、垂脊（黃）＋翹角起翹、正脊兩端燕尾、脊上剪黏雙龍，簷下桃紅封簷＋藍色帶、一排斗拱
// corners：底邊角點 [x, z]；tops[i]：第 i 面接到的屋脊點（靠近下一個角的先列）；ridge：屋脊點（一個＝尖頂、兩個＝長屋脊）
function curvedRoof3(g, corners, tops, ridge, y, h, lift, gourd, col = TPL.roof) {
  const n = corners.length, yt = y + h, pos = [], band = [[], []], parts = [];
  const mx = corners.reduce((s, c) => s + c[0], 0) / n, mz = corners.reduce((s, c) => s + c[1], 0) / n;
  // 簷口曲線：角上翹 lift，中間下垂的量跟邊長成比例（八角亭邊短，就不會一格格像彩帶）
  const sagOf = (p, q) => lift * 1.2 * Math.min(1, Math.hypot(q[0] - p[0], q[1] - p[1]) / 3);
  const at = (p, q, t, dy) => [p[0] + (q[0] - p[0]) * t, y + dy + lift - sagOf(p, q) * 4 * t * (1 - t), p[1] + (q[1] - p[1]) * t];
  const eave = (p, q, dy) => { const pts = []; for (let i = 0; i <= 6; i++) pts.push(at(p, q, i / 6, dy)); return pts; };
  const topAt = (top, t) => top.length === 1 ? [top[0][0], yt, top[0][1]] : [top[1][0] + (top[0][0] - top[1][0]) * t, yt, top[1][1] + (top[0][1] - top[1][1]) * t];
  const tileC = shade(col, -26), tileL = shade(col, 10);
  for (let i = 0; i < n; i++) {
    const p = corners[i], q = corners[(i + 1) % n], E = eave(p, q, 0);
    const top = tops[i].map(r => [r[0], yt, r[1]]);
    const loop = E.concat(top), c = [0, 1, 2].map(k => loop.reduce((s, v) => s + v[k], 0) / loop.length);
    loop.forEach((v, j) => { pos.push(...c, ...v, ...loop[(j + 1) % loop.length]); });
    [[0, -0.06, 0], [-0.06, -0.11, 1]].forEach(([a, b, k]) => { const A = eave(p, q, a), B = eave(p, q, b); for (let j = 0; j < 6; j++) band[k].push(...A[j], ...A[j + 1], ...B[j + 1], ...A[j], ...B[j + 1], ...B[j]); });
    // 瓦溝：從簷口一道道爬到屋脊（深淺交錯），簷口一排滴水瓦
    const Le = Math.hypot(q[0] - p[0], q[1] - p[1]), N = Math.max(3, Math.round(Le / 0.14));
    for (let s = 1; s < N; s++) {
      const t = s / N, e = at(p, q, t, 0.035), T = topAt(tops[i], t); T[1] += 0.02;
      partSeg(parts, e, T, 0.045, 0.04, s % 2 ? tileC : tileL);
      partBox(parts, e[0], e[1] - 0.01, e[2], 0.06, 0.05, 0.06, shade(col, -40), Math.atan2(q[0] - p[0], q[1] - p[1]));
    }
    // 斗拱：簷下往內一點，一格格金、綠交錯的小方塊
    const M = Le < 0.6 ? -1 : Math.max(2, Math.round(Le / 0.24));
    for (let s = 0; s <= M; s++) {
      const t = s / M, e = at(p, q, t, -0.17), k = 0.14 / Math.max(0.2, Math.hypot(e[0] - mx, e[2] - mz));
      partBox(parts, e[0] + (mx - e[0]) * k, e[1] - 0.02, e[2] + (mz - e[2]) * k, 0.09, 0.09, 0.09, s % 2 ? '#e8b84a' : '#3f8f6a', Math.atan2(q[0] - p[0], q[1] - p[1]));
    }
    // 垂脊：角到屋脊，角上再往外往上翹出去（翹角）
    const cE = at(p, q, 0, 0.05), cT = topAt(tops[i], 0), f = Math.max(0.35, Math.min(1, Le / 1.6));
    cT[1] += 0.05; partSeg(parts, cE, cT, 0.08 * f, 0.08 * f, TPL.ridge);
    const ox = p[0] - mx, oz = p[1] - mz, ol = Math.hypot(ox, oz) || 1, u = [ox / ol, oz / ol];
    const t1 = [cE[0] + u[0] * 0.16 * f, cE[1] + 0.07 * f, cE[2] + u[1] * 0.16 * f], t2 = [t1[0] + u[0] * 0.12 * f, t1[1] + 0.16 * f, t1[2] + u[1] * 0.12 * f];
    partSeg(parts, cE, t1, 0.08 * f, 0.08 * f, TPL.ridge); partSeg(parts, t1, t2, 0.06 * f, 0.06 * f, TPL.ridge);
    if (f > 0.6) partBox(parts, t2[0], t2[1] + 0.03, t2[2], 0.07, 0.09, 0.07, '#3f8f6a');
  }
  const add = (arr, color) => { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3)); geo.computeVertexNormals(); g.add(new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide }))); };
  add(pos, col); add(band[0], TPL.fascia); add(band[1], TPL.under);
  if (ridge.length === 2 && Math.hypot(ridge[1][0] - ridge[0][0], ridge[1][1] - ridge[0][1]) > 0.01) {
    const [a, b] = ridge, len = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len;
    g.add(mesh(new THREE.BoxGeometry(Math.abs(ux) * (len + 0.1) + Math.abs(uz) * 0.14, 0.16, Math.abs(uz) * (len + 0.1) + Math.abs(ux) * 0.14), TPL.ridge, (a[0] + b[0]) / 2, yt + 0.06, (a[1] + b[1]) / 2));
    // 燕尾：兩端往外往上翹，最後分叉
    [[a, -1], [b, 1]].forEach(([e, sg]) => {
      const vx = ux * sg, vz = uz * sg, P0 = [e[0], yt + 0.1, e[1]], P1 = [e[0] + vx * 0.18, yt + 0.16, e[1] + vz * 0.18], P2 = [e[0] + vx * 0.32, yt + 0.32, e[1] + vz * 0.32];
      partSeg(parts, P0, P1, 0.12, 0.12, TPL.ridge); partSeg(parts, P1, P2, 0.1, 0.1, TPL.ridge);
      [-1, 1].forEach(f => partSeg(parts, P2, [P2[0] + vx * 0.1 - vz * 0.07 * f, P2[1] + 0.16, P2[2] + vz * 0.1 + vx * 0.07 * f], 0.05, 0.05, TPL.ridge));
    });
    // 剪黏雙龍：兩條綠身彎彎曲曲、黃色龍頭，朝中間的寶珠
    [[0.12, 0.42], [0.88, 0.58]].forEach(([t0, t1]) => {
      let prev = null;
      for (let k = 0; k <= 8; k++) {
        const t = t0 + (t1 - t0) * k / 8, P = [a[0] + (b[0] - a[0]) * t, yt + 0.2 + Math.sin(k / 8 * Math.PI * 2) * 0.06 + k * 0.008, a[1] + (b[1] - a[1]) * t];
        if (prev) partSeg(parts, prev, P, 0.07, 0.07, k % 2 ? '#2f9a72' : '#3fb585');
        prev = P;
      }
      partBox(parts, prev[0], prev[1] + 0.03, prev[2], 0.12, 0.1, 0.12, '#f2c14e');
    });
  }
  partsMesh(g, parts);
  if (gourd || ridge.length === 2) {
    const gx = ridge.reduce((s, r) => s + r[0], 0) / ridge.length, gz = ridge.reduce((s, r) => s + r[1], 0) / ridge.length;
    g.add(mesh(new THREE.SphereGeometry(0.12, 12, 10), '#f2bf2e', gx, yt + 0.12, gz)); g.add(mesh(new THREE.SphereGeometry(0.08, 12, 10), '#f6cc40', gx, yt + 0.3, gz));
  }
  return yt;
}
function rectRoof3(g, x, y, w, d, z, o, h, lift, col) {
  const x0 = x - o, x1 = x + w + o, y0 = y - o, y1 = y + d + o, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, half = Math.min(x1 - x0, y1 - y0) / 2;
  const L = w >= d, A = L ? [x0 + half, cy] : [cx, y0 + half], B = L ? [x1 - half, cy] : [cx, y1 - half];
  const tops = L ? [[B, A], [B], [A, B], [A]] : [[B], [A, B], [A], [B, A]];
  return curvedRoof3(g, [[x0, y1], [x1, y1], [x1, y0], [x0, y0]], tops, L ? [A, B] : [A, B], z, h, lift, !L, col);
}
function octRoof3(g, cx, cy, r, z, h, lift, col, gourd = true) { const C = [[cx, cy]]; return curvedRoof3(g, [0, 1, 2, 3, 4, 5, 6, 7].map(i => [cx + r * Math.cos(OCT_A(i)), cy + r * Math.sin(OCT_A(i))]), C.map(() => C).concat(Array(7).fill(C)), C, z, h, lift, gourd, col); }
// 紅色樓層＋正面紅柱＋金框窗＋底部白色欄杆
function templeStorey3(g, x, y, w, d, z, h, rail) {
  g.add(mesh(new THREE.BoxGeometry(w, h, d), TPL.red, x + w / 2, z + h / 2, y + d / 2));
  const n = Math.max(2, Math.round(w / 0.7));
  for (let i = 0; i <= n; i++) g.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, h, 8), TPL.pillar, x + w * i / n, z + h / 2, y + d + 0.05));
  for (let i = 0; i < n; i++) g.add(mesh(new THREE.BoxGeometry(w / n * 0.4, h * 0.45, 0.03), '#e8b84a', x + w * (i + 0.5) / n, z + h * 0.52, y + d + 0.02));
  if (rail) g.add(mesh(new THREE.BoxGeometry(w + 0.2, 0.15, d + 0.2), TPL.white, x + w / 2, z + 0.075, y + d / 2));
}
// 八角塔樓：兩層、兩層八角翹簷、白陽台
function octTower3(g, cx, cy, P) {
  const k = 1 / 20, body = (r, y, h) => {
    const m = mesh(new THREE.CylinderGeometry(r, r, h, 8), TPL.red, cx, y + h / 2, cy); m.rotation.y = Math.PI / 8; g.add(m);
    // 八根角柱、每面金框格扇窗（上下各一道橫楣）
    const parts = [], rf = r * Math.cos(Math.PI / 8);
    for (let i = 0; i < 8; i++) {
      const ac = i * Math.PI / 4 + Math.PI / 8, af = i * Math.PI / 4, sx = Math.sin(af), sz = Math.cos(af);
      partBox(parts, cx + (r + 0.01) * Math.sin(ac), y + h / 2, cy + (r + 0.01) * Math.cos(ac), 0.07, h, 0.07, TPL.pillar, ac);
      partBox(parts, cx + (rf + 0.01) * sx, y + h * 0.52, cy + (rf + 0.01) * sz, r * 0.5, h * 0.55, 0.03, '#e8b84a', af);
      partBox(parts, cx + (rf + 0.025) * sx, y + h * 0.52, cy + (rf + 0.025) * sz, r * 0.4, h * 0.45, 0.02, '#7a2418', af);
      for (let j = -1; j <= 1; j++) partBox(parts, cx + (rf + 0.035) * sx + Math.cos(af) * j * r * 0.12, y + h * 0.52, cy + (rf + 0.035) * sz - Math.sin(af) * j * r * 0.12, 0.02, h * 0.45, 0.02, '#e8b84a', af);
      [0.1, 0.92].forEach(t => partBox(parts, cx + (rf + 0.015) * sx, y + h * t, cy + (rf + 0.015) * sz, r * 0.8, 0.05, 0.03, '#2f63b8', af));
    }
    partsMesh(g, parts);
  };
  body(0.72, P, 24 * k);
  let z = octRoof3(g, cx, cy, 1.0, P + 24 * k, 0.45, 0.22);
  const bal = mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.1, 8), '#efe9dc', cx, P + 30 * k, cy); bal.rotation.y = Math.PI / 8; g.add(bal);
  body(0.5, P + 30 * k, 17 * k);
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; g.add(mesh(new THREE.BoxGeometry(0.04, 0.22, 0.04), TPL.white, cx + 0.68 * Math.cos(a), P + 30 * k + 0.11, cy + 0.68 * Math.sin(a))); }
  const ring = mesh(new THREE.TorusGeometry(0.68, 0.025, 4, 8), TPL.white, cx, P + 30 * k + 0.22, cy); ring.rotation.x = Math.PI / 2; g.add(ring);
  octRoof3(g, cx, cy, 0.82, P + 47 * k, 0.7, 0.22);
}
// 湧蓮寺（3D）：紅色底座＋白欄杆、正殿三重簷、前方兩角八角塔樓、底座前水池假山噴水龍、兩側白石樓梯（2D 的 1 像素 ≈ 1/20 公尺）
function templeWorld3D(tg) {
  const k = 1 / 20, P = TEMPLE_P * k;
  tg.add(mesh(new THREE.BoxGeometry(6.8, P, 4.8), TPL.red, 40.2, P / 2, 20.8));                         // 底座
  groundRect(tg, 36.8, 18.4, 43.6, 23.2, '#ece6da', P + 0.003);                                         // 頂上的露台
  tg.add(mesh(new THREE.BoxGeometry(6.82, 0.2, 4.82), '#e9e3d6', 40.2, 0.1, 20.8));                     // 白色勒腳
  tg.add(mesh(new THREE.BoxGeometry(1.8, 0.85, 0.02), '#4a3a30', 40.2, 0.15 + 0.425, 23.21));            // 正面洞窟
  for (let y = 18.9; y < 22.8; y += 0.95) tg.add(mesh(new THREE.BoxGeometry(0.03, 0.55, 0.45), '#e8b84a', 43.61, 0.75, y + 0.22));
  const rail = (x0, y0, x1, y1) => {
    const len = Math.hypot(x1 - x0, y1 - y0), along = x1 - x0 > y1 - y0;
    tg.add(mesh(along ? new THREE.BoxGeometry(len, 0.08, 0.08) : new THREE.BoxGeometry(0.08, 0.08, len), TPL.white, (x0 + x1) / 2, P + 0.28, (y0 + y1) / 2));
    for (let i = 0, n = Math.round(len / 0.4); i <= n; i++) tg.add(mesh(new THREE.BoxGeometry(0.07, 0.3, 0.07), TPL.white, x0 + (x1 - x0) * i / n, P + 0.15, y0 + (y1 - y0) * i / n));
  };
  rail(37.8, 23.1, 42.6, 23.1); rail(43.5, 18.4, 43.5, 23.1); rail(36.8, 18.4, 43.6, 18.4); rail(36.75, 18.4, 36.75, 23.1);
  octTower3(tg, 37.75, 22.2, P); octTower3(tg, 42.65, 22.2, P);
  const mh = { x: 38.6, y: 19.3, w: 3.2, d: 3.1 }, fy = mh.y + mh.d;
  templeStorey3(tg, mh.x, mh.y, mh.w, mh.d, P, 40 * k, false);
  tg.add(mesh(new THREE.BoxGeometry(1, 0.8, 0.04), '#3b2a20', mh.x + 1.6, P + 0.4, fy + 0.03));
  signPlane(tg, '湧蓮寺', '', mh.x + mh.w / 2, fy + 0.2, P + 1.15, 1.5, 0.42, 0, '#1f1a17', '#ffd24a'); tg.add(mesh(new THREE.BoxGeometry(1.62, 0.54, 0.05), '#c9962e', mh.x + mh.w / 2, P + 1.15, fy + 0.165)); // 匾額掛在柱子前面，金色外框
  [0.12, 0.88].forEach(t => tg.add(mesh(new THREE.SphereGeometry(0.12, 10, 8), '#e8302a', mh.x + mh.w * t, P + 1.05, fy + 0.2)));
  let z = rectRoof3(tg, mh.x, mh.y, mh.w, mh.d, P + 40 * k, 0.45, 0.55, 0.3);
  templeStorey3(tg, mh.x + 0.5, mh.y + 0.5, mh.w - 1, mh.d - 1, z - 0.3, 32 * k, true);
  z = rectRoof3(tg, mh.x + 0.5, mh.y + 0.5, mh.w - 1, mh.d - 1, z - 0.3 + 32 * k, 0.4, 0.5, 0.28);
  templeStorey3(tg, mh.x + 0.95, mh.y + 0.9, mh.w - 1.9, mh.d - 1.8, z - 0.25, 25 * k, true);
  rectRoof3(tg, mh.x + 0.95, mh.y + 0.9, mh.w - 1.9, mh.d - 1.8, z - 0.25 + 25 * k, 0.38, 0.6, 0.28);
  // 白石樓梯：從地面往後爬上底座
  [36.8, 42.6].forEach(x => {
    for (let i = 0; i < 8; i++) { const h = (8 - i) * P / 8; tg.add(mesh(new THREE.BoxGeometry(1, h, 0.425), i % 2 ? '#e2ddd2' : '#eeeae2', x + 0.5, h / 2, 23.2 + i * 0.425 + 0.2125)); }
    [x + 0.03, x + 0.97].forEach(xe => { const r = mesh(new THREE.BoxGeometry(0.06, 0.18, Math.hypot(3.4, P)), TPL.white, xe, P / 2 + 0.25, 24.9); r.rotation.x = Math.atan2(P, 3.4); tg.add(r); });
  });
  // 水池、假山、噴水龍
  const cx = 40.2, cy = 24.45;
  tg.add(mesh(new THREE.BoxGeometry(3.4, 0.15, 2.5), '#c9c2b2', cx, 0.075, cy));
  const water = mesh(new THREE.PlaneGeometry(3, 2.1), '#6fc3e6', cx, 0.16, cy); water.rotation.x = -Math.PI / 2; tg.add(water);
  // 假山：大小不一的石塊疊成中間高、兩側低，石頂長青苔，石縫插小樹
  [[-0.95, -0.55, 0.42, 0.5, 1, 0.3], [-0.55, -0.7, 0.55, 0.85, 0.9, 1.1], [0.1, -0.72, 0.6, 1.0, 1.1, 2.2], [-0.2, -0.55, 0.38, 1.55, 0.8, 0.7], [0.12, -0.6, 0.34, 1.78, 0.7, 1.6],
   [0.62, -0.6, 0.45, 0.7, 1, 2.9], [0.95, -0.5, 0.3, 0.35, 1.2, 0.5], [-0.6, -0.35, 0.28, 0.3, 1.3, 1.9], [0.45, -0.3, 0.25, 0.28, 1.4, 0.2], [-0.35, -0.75, 0.3, 1.3, 0.9, 2.5]].forEach(([dx, dy, r, y, sy, rot], k) => {
    r *= 0.72; y *= 0.72; dy -= 0.12; const m = mesh(new THREE.DodecahedronGeometry(r, 0), ['#a7a299', '#9b968c', '#b3ada2'][k % 3], cx + dx, y, cy + dy); m.scale.set(1, sy, 0.85); m.rotation.set(rot * 0.3, rot, rot * 0.2); tg.add(m);
    if (k < 6) { const mo = mesh(new THREE.SphereGeometry(r * 0.55, 10, 6), '#5f9a4e', cx + dx + 0.03, y + r * sy * 0.7, cy + dy); mo.scale.set(1, 0.32, 0.9); tg.add(mo); }
  });
  [[-0.95, -0.8, 0.8], [0.7, -0.85, 0.9]].forEach(([dx, dy, h]) => { tg.add(mesh(new THREE.CylinderGeometry(0.025, 0.035, h * 0.4, 6), '#6b4a2e', cx + dx, h - h * 0.2, cy + dy)); tg.add(mesh(new THREE.SphereGeometry(0.2, 10, 8), '#4f9a55', cx + dx, h + 0.08, cy + dy)); });
  // 噴水龍：身體一節節往上盤（越到頭越粗）、肚皮黃色、背上一排金鰭，頭有上下顎、角、鬚、紅眼
  const seg = (p, q, r1, r2, col) => { const d = new THREE.Vector3().subVectors(q, p), m = mesh(new THREE.CylinderGeometry(r2, r1, d.length() + 0.02, 10), col, (p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); tg.add(m); };
  const V3 = (x, y, z) => new THREE.Vector3(cx + x, y - 0.15, cy + z + 0.28);
  const spine = new THREE.CatmullRomCurve3([V3(0.0, 0.95, -0.9), V3(0.3, 1.32, -0.72), V3(0.62, 1.12, -0.9), V3(0.86, 1.42, -0.7), V3(1.02, 1.4, -0.52), V3(1.08, 1.62, -0.36)]);
  const SP = spine.getPoints(14), DP = [];
  for (let i = 0; i < 14; i++) { const t = i / 13, r1 = 0.06 + 0.09 * t, r2 = 0.06 + 0.09 * (i + 1) / 13; seg(SP[i], SP[i + 1], r1, r2, '#3fa37a'); seg(SP[i].clone().add(new THREE.Vector3(0, -r1 * 0.45, r1 * 0.35)), SP[i + 1].clone().add(new THREE.Vector3(0, -r2 * 0.45, r2 * 0.35)), r1 * 0.6, r2 * 0.6, '#e2c96a');
    if (i % 2 === 0 && i < 13) { const f = mesh(new THREE.ConeGeometry(0.03 + 0.02 * t, 0.09 + 0.05 * t, 4), '#f2c94c', SP[i].x, SP[i].y + r1 + 0.03, SP[i].z); tg.add(f); } }
  [[0.3, 1.32, -0.72], [0.86, 1.42, -0.7]].forEach(([x, y, z]) => { const p = V3(x, y, z), q = V3(x + 0.05, y - 0.22, z + 0.16); seg(p, q, 0.05, 0.04, '#3fa37a'); partBox(DP, q.x, q.y - 0.02, q.z + 0.04, 0.13, 0.04, 0.11, '#f2c94c'); });   // 兩隻爪
  const H = SP[14], hx = H.x, hy = H.y + 0.04, hz = H.z, K = 1.6;
  const hc = (p, q, r1, r2, col) => seg(new THREE.Vector3(hx + p[0] * K, hy + p[1] * K, hz + p[2] * K), new THREE.Vector3(hx + q[0] * K, hy + q[1] * K, hz + q[2] * K), r1 * K, r2 * K, col);
  const hb = (x, y, z, w, h, d, col) => partBox(DP, hx + x * K, hy + y * K, hz + z * K, w * K, h * K, d * K, col), hs = (p, q, w, h, col) => partSeg(DP, [hx + p[0] * K, hy + p[1] * K, hz + p[2] * K], [hx + q[0] * K, hy + q[1] * K, hz + q[2] * K], w * K, h * K, col);
  hb(0, 0, 0.08, 0.24, 0.17, 0.26, '#4fbf8c'); hb(0, 0.01, 0.27, 0.17, 0.1, 0.16, '#4fbf8c');                                 // 頭、上顎
  hb(0, -0.1, 0.24, 0.15, 0.04, 0.17, '#3a8f68'); hb(0, -0.06, 0.25, 0.12, 0.05, 0.12, '#8a1c1c');                           // 下顎、張開的嘴
  hb(0, 0.07, 0.33, 0.08, 0.04, 0.04, '#2f7a58'); hb(0, 0.1, 0.06, 0.2, 0.03, 0.16, '#f2c94c');
  [-1, 1].forEach(sg => { tg.add(mesh(new THREE.SphereGeometry(0.03 * K, 8, 6), '#d62a1f', hx + sg * 0.11 * K, hy + 0.06 * K, hz + 0.18 * K));
    hb(sg * 0.085, -0.035, 0.33, 0.025, 0.04, 0.02, '#ffffff');                                                          // 獠牙
    hc([sg * 0.07, 0.08, 0.0], [sg * 0.12, 0.2, -0.24], 0.02, 0.013, '#f2c94c'); hc([sg * 0.12, 0.2, -0.24], [sg * 0.16, 0.27, -0.31], 0.013, 0.004, '#f2c94c'); hc([sg * 0.1, 0.15, -0.13], [sg * 0.16, 0.2, -0.1], 0.009, 0.003, '#f2c94c');   // 鹿角：細的圓錐，還有一個小分叉
    hc([sg * 0.08, -0.01, 0.32], [sg * 0.11, -0.04, 0.35], 0.007, 0.005, '#f2c94c'); hc([sg * 0.11, -0.04, 0.35], [sg * 0.11, -0.08, 0.34], 0.005, 0.002, '#f2c94c');   // 鬚
    [[0.12, 0.0, -0.02, 0.22, -0.1, -0.16], [0.1, 0.07, -0.05, 0.2, 0.02, -0.22], [0.11, -0.05, 0.0, 0.18, -0.15, -0.1]].forEach(([a, b, c, d, e, f]) => hc([sg * a, b, c], [sg * d, e, f], 0.03, 0.002, '#e2c96a')); });   // 鬃：一撮撮往後的尖錐
  partsMesh(tg, DP);
  // 水柱：從龍嘴往前噴出一道弧線落進池裡，落點一圈水花
  const mouth = new THREE.Vector3(hx, hy - 0.06 * K, hz + 0.34 * K);
  // 水柱：從龍嘴往前、往池中央畫一道拋物線落下，越往下越細，落點一圈水花
  const wEnd = new THREE.Vector3(hx - 0.95, 0.17, cy + 0.55), curve = new THREE.QuadraticBezierCurve3(mouth, new THREE.Vector3(hx - 0.4, mouth.y + 0.32, mouth.z + 0.22), wEnd);
  // 一條連續的錐形管（沒有接縫）：外層淡藍半透明、內層亮白水芯，落點有一圈泡沫和水花
  const jet = (r0, r1, col, op) => {
    const tube = new THREE.TubeGeometry(curve, 32, 1, 10, false), pa = tube.attributes.position, c = new THREE.Vector3();
    for (let i = 0; i <= 32; i++) { curve.getPoint(i / 32, c); const r = r0 + (r1 - r0) * i / 32;
      for (let k = 0; k <= 10; k++) { const v = i * 11 + k; pa.setXYZ(v, c.x + (pa.getX(v) - c.x) * r, c.y + (pa.getY(v) - c.y) * r, c.z + (pa.getZ(v) - c.z) * r); } }
    tube.computeVertexNormals();
    tg.add(new THREE.Mesh(tube, new THREE.MeshLambertMaterial({ color: col, transparent: true, opacity: op, depthWrite: false, emissive: '#5a7a8a' })));
  };
  jet(0.042, 0.018, '#cfeeff', 0.5); jet(0.018, 0.008, '#ffffff', 0.85);
  const foam = mesh(new THREE.CircleGeometry(0.16, 20), new THREE.MeshLambertMaterial({ color: '#ffffff', transparent: true, opacity: 0.55, depthWrite: false }), wEnd.x, 0.172, wEnd.z); foam.rotation.x = -Math.PI / 2; tg.add(foam);
  [0.2, 0.28].forEach((r, k) => { const sp = mesh(new THREE.TorusGeometry(r, 0.01, 6, 24), new THREE.MeshLambertMaterial({ color: '#ffffff', transparent: true, opacity: 0.6 - k * 0.25 }), wEnd.x, 0.175, wEnd.z); sp.rotation.x = Math.PI / 2; tg.add(sp); });
  for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; tg.add(mesh(new THREE.SphereGeometry(0.018, 6, 5), '#ffffff', wEnd.x + Math.cos(a) * 0.12, 0.22 + (k % 2) * 0.04, wEnd.z + Math.sin(a) * 0.12)); } // 濺起的水珠
  tg.add(mesh(new THREE.BoxGeometry(4.8, 0.05, 0.05), TPL.white, 40.2, 0.45, 26.18));
  for (let x = 37.8; x <= 42.61; x += 0.4) tg.add(mesh(new THREE.BoxGeometry(0.06, 0.5, 0.06), TPL.white, x, 0.25, 26.18));
}
// 福安宮兩重翹簷（3D）
function fuanRoofs3(tg) {
  const z = rectRoof3(tg, 7.4, -12.4, 5.2, 3.2, 1.55, 0.35, 0.5, 0.25, FUAN_ROOF);
  templeStorey3(tg, 8.5, -11.7, 3, 1.8, z - 0.3, 0.7, false);
  rectRoof3(tg, 8.5, -11.7, 3, 1.8, z + 0.4, 0.3, 0.55, 0.25, FUAN_ROOF);
}
// 金爐（3D）：八角三層塔（白身紅簷），頂上用旋轉體做的大金葫蘆，有葫蘆口
function jinlu3(tg, cx, cy) {
  const oct = (r, y, h, col) => { const m = mesh(new THREE.CylinderGeometry(r, r, h, 8), col, cx, y + h / 2, cy); m.rotation.y = Math.PI / 8; tg.add(m); };
  oct(0.62, 0, 0.2, '#d4a83a');
  oct(0.46, 0.2, 0.85, '#ffffff'); tg.add(mesh(new THREE.BoxGeometry(0.32, 0.42, 0.03), '#c0392b', cx, 0.55, cy + 0.44)); tg.add(mesh(new THREE.BoxGeometry(0.2, 0.28, 0.035), '#ffb020', cx, 0.53, cy + 0.445));
  { const JP = [];                                                                                        // 石台基、八角柱、正面爐口（金框、裡面暗紅火光）、兩側通風孔
    partBox(JP, cx, 0.03, cy, 1.5, 0.06, 1.5, '#a9a39a');
    for (let i = 0; i < 8; i++) { const a = OCT_A(i), r = 0.46; partBox(JP, cx + r * Math.cos(a), 0.62, cy + r * Math.sin(a), 0.07, 0.85, 0.07, '#c0392b'); }
    partBox(JP, cx, 0.5, cy + 0.42, 0.36, 0.42, 0.04, '#e8b84a'); partBox(JP, cx, 0.49, cy + 0.44, 0.28, 0.34, 0.04, '#2a0d08'); partBox(JP, cx, 0.4, cy + 0.455, 0.22, 0.12, 0.01, '#ff7a1a');
    [-1, 1].forEach(sg => { partBox(JP, cx + sg * 0.42, 0.75, cy + 0.15, 0.04, 0.16, 0.16, '#2a0d08'); });
    [1.18, 1.82].forEach((y, k) => { const r = [0.34, 0.24][k] + 0.01; for (let i = 0; i < 8; i++) { const a = OCT_A(i); partBox(JP, cx + r * Math.cos(a), y + [0.25, 0.17][k], cy + r * Math.sin(a), 0.05, [0.42, 0.28][k], 0.05, '#c0392b'); } partBox(JP, cx, y + 0.2, cy + r, 0.12, 0.18, 0.02, '#2a0d08'); });
    partsMesh(tg, JP); }
  octRoof3(tg, cx, cy, 0.72, 1.05, 0.25, 0.12, '#d9433a', false);
  oct(0.34, 1.15, 0.5, '#ffffff'); octRoof3(tg, cx, cy, 0.56, 1.65, 0.22, 0.1, '#d9433a', false);
  oct(0.24, 1.75, 0.35, '#ffffff'); octRoof3(tg, cx, cy, 0.42, 2.1, 0.25, 0.1, '#d9433a', false);
  // 葫蘆輪廓：下肚大、腰細、上肚小、頸、口
  const prof = [[0.0, 0], [0.18, 0.02], [0.3, 0.12], [0.34, 0.28], [0.3, 0.45], [0.16, 0.58], [0.12, 0.64], [0.2, 0.74], [0.23, 0.86], [0.19, 0.98], [0.1, 1.06], [0.07, 1.14], [0.09, 1.2]].map(([r, y]) => new THREE.Vector2(r, y));
  tg.add(mesh(new THREE.LatheGeometry(prof, 24), new THREE.MeshLambertMaterial({ color: '#f2bf2e', side: THREE.DoubleSide }), cx, 2.3, cy));
  const lip = mesh(new THREE.TorusGeometry(0.09, 0.025, 8, 18), '#f6cc40', cx, 3.5, cy); lip.rotation.x = Math.PI / 2; tg.add(lip);
  const hole = mesh(new THREE.CircleGeometry(0.075, 18), '#5a3a0a', cx, 3.49, cy); hole.rotation.x = -Math.PI / 2; tg.add(hole);
}
// 地上裝潢的 3D 模型（cx, cz：格子中心）
function decor3D(g, id, cx, cz) {
  const box = (w, h, d, col, x, y, z) => { const m = mesh(new THREE.BoxGeometry(w, h, d), col, cx + x, y + h / 2, cz + z); g.add(m); return m; };
  const cyl = (r1, r2, h, col, x, y, z) => { const m = mesh(new THREE.CylinderGeometry(r1, r2, h, 20), col, cx + x, y + h / 2, cz + z); g.add(m); return m; };
  if (id === 'plant' || id === 'bigplant') {
    const k = id === 'bigplant' ? 1.35 : 1;
    box(0.34 * k, 0.28 * k, 0.34 * k, '#d0805a', 0, 0, 0);                       // 花盆
    box(0.38 * k, 0.04, 0.38 * k, '#b86a46', 0, 0.28 * k, 0);
    box(0.52 * k, 0.32 * k, 0.52 * k, '#6fbf73', 0, 0.3 * k, 0);                 // 葉叢（方塊疊兩三層）
    box(0.36 * k, 0.24 * k, 0.36 * k, '#86cf82', 0, 0.62 * k, 0);
    if (k > 1) box(0.2, 0.16, 0.2, '#9fdc8f', 0, 0.86 * k, 0);
  } else if (id === 'neko') {
    box(0.5, 0.12, 0.5, '#d9534f', 0, 0, 0);                                      // 紅色坐墊
    box(0.34, 0.3, 0.3, '#fffaf2', 0, 0.12, 0);                                   // 身體
    box(0.4, 0.32, 0.34, '#fffaf2', 0, 0.42, 0);                                  // 頭
    [-0.12, 0.12].forEach(x => box(0.09, 0.1, 0.09, '#fffaf2', x, 0.74, -0.04)); // 耳朵
    [-0.09, 0.09].forEach(x => box(0.045, 0.06, 0.01, '#1d1d24', x, 0.58, 0.175)); // 豆豆眼
    box(0.2, 0.04, 0.01, '#e03a2a', 0, 0.4, 0.155);                               // 紅項圈
    box(0.07, 0.07, 0.03, '#e9c46a', 0, 0.33, 0.165);                             // 鈴鐺
    const paw = box(0.09, 0.16, 0.09, '#fffaf2', 0.2, 0.52, 0.08), py = paw.position.y; // 招手的前腳：上下擺動
    POV.anims.push(T => { paw.position.y = py + Math.sin(T * 5) * 0.04; });
  } else if (id === 'aquarium') {
    box(0.74, 0.32, 0.6, '#8b5a2b', 0, 0, 0);                                     // 木頭櫃
    const glass = new THREE.MeshLambertMaterial({ color: '#9fdcff', transparent: true, opacity: 0.4, depthWrite: false });
    g.add(mesh(new THREE.BoxGeometry(0.72, 0.56, 0.58), glass, cx, 0.32 + 0.28, cz)); // 玻璃缸
    box(0.68, 0.04, 0.54, '#e9d9b0', 0, 0.32, 0);                                  // 底沙
    box(0.05, 0.22, 0.05, '#4caf50', -0.22, 0.36, -0.12); box(0.05, 0.16, 0.05, '#6fbf73', -0.16, 0.36, -0.15); // 水草
    [[-0.08, 0.6, 0.06, '#ff8a1f', 0], [0.12, 0.72, -0.05, '#ffd24a', 2]].forEach(([x, y, z, col, ph]) => {
      // 魚身＋尾巴包成一組，左右來回游、掉頭時轉身，身體微微上下
      const f = new THREE.Group(); f.add(mesh(new THREE.BoxGeometry(0.12, 0.06, 0.04), col, 0, 0, 0)); f.add(mesh(new THREE.BoxGeometry(0.04, 0.08, 0.03), col, 0.08, -0.01, 0));
      f.position.set(cx + x, y + 0.03, cz + z); g.add(f);
      POV.anims.push(T => { const s = Math.sin(T * 0.9 + ph); f.position.x = cx + x * 0.3 + s * 0.2; f.position.y = y + 0.03 + Math.sin(T * 2.3 + ph) * 0.02; f.rotation.y = Math.cos(T * 0.9 + ph) > 0 ? Math.PI : 0; });
    });
  } else if (id === 'fan') {
    cyl(0.17, 0.19, 0.04, '#4a6b8a', 0, 0, 0);                                    // 底座
    cyl(0.025, 0.025, 0.72, '#8aa5bd', 0, 0.04, 0);                               // 立柱
    const head = new THREE.Group(); head.position.set(cx, 0.86, cz); g.add(head);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.015, 8, 28), mat('#4a6b8a')); head.add(ring); // 扇罩外圈（正面朝 +z）
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.22, 28), new THREE.MeshLambertMaterial({ color: '#d2e6f5', transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false }));
    head.add(disc);
    const blades = new THREE.Group(); head.add(blades);                               // 扇葉：一直轉
    for (let k = 0; k < 3; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.01), mat('#5d9cc9')); const a = k * Math.PI * 2 / 3; b.position.set(Math.cos(a) * 0.09, Math.sin(a) * 0.09, 0.01); b.rotation.z = a; blades.add(b); }
    POV.anims.push(T => { blades.rotation.z = -T * 12; head.rotation.y = Math.sin(T * 0.6) * 0.5; }); // 電扇左右擺頭
    head.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.06, 12), '#e74c3c', 0, 0, 0.03)); head.children[head.children.length - 1].rotation.x = Math.PI / 2;
  } else if (id === 'jukebox') {
    box(0.6, 0.62, 0.42, '#c0392b', 0, 0, 0);                                     // 機身
    const arch = mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.42, 24, 1, false, Math.PI / 2, Math.PI), '#e74c3c', cx, 0.62, cz);
    arch.rotation.x = Math.PI / 2; g.add(arch);    // 拱形頂
    box(0.44, 0.22, 0.01, '#5a1a14', 0, 0.08, 0.21);                              // 喇叭格柵
    box(0.4, 0.2, 0.01, '#fff3c4', 0, 0.36, 0.21);                                // 選曲窗
    const glow = new THREE.Mesh(new THREE.CircleGeometry(0.2, 20, 0, Math.PI), new THREE.MeshBasicMaterial({ color: '#ffd24a' }));
    glow.position.set(cx, 0.62, cz + 0.215); g.add(glow);                         // 拱裡的燈
  }
}
function* buildWorld3D(g) {
  const L = LOOP;
  // 環線的側街、南街與軌道
  [[L.xl - 2.2, WALK_Y + 4.8, L.xl + 2.2, L.ys + 2.2], [L.xr - 2.2, WALK_Y + 4.8, L.xr + 2.2, L.ys + 2.2], [L.xl - 2.2, L.ys - 2.2, L.xr + 2.2, L.ys + 2.2]].forEach(r => groundRect(g, ...r, '#e6ddc9', 0.003));
  [[L.xl - 1.2, WALK_Y + 4.8, L.xl + 1.2, L.ys + 1.2], [L.xr - 1.2, WALK_Y + 4.8, L.xr + 1.2, L.ys + 1.2], [L.xl - 1.2, L.ys - 1.2, L.xr + 1.2, L.ys + 1.2]].forEach(r => groundRect(g, ...r, '#676c74', 0.005));
  // 轉角圓弧：車道與鋼軌用圓環（平面旋轉後，地圖角度 φ 對應圓環角度 -φ）
  const ring = (C, r0, r1, color, y) => { const m = mesh(new THREE.RingGeometry(r0, r1, 20, 1, -C.a0, Math.PI / 2), color, C.cx, y, C.cy); m.rotation.x = -Math.PI / 2; g.add(m); };
  // 路口內側的圓弧路緣（跟 2D 同一個畫法）：轉角方塊鋪柏油，再沿弧線鋪人行道和草地
  const wedge = (C, rx, rz, color, y) => {
    const sh = new THREE.Shape(); sh.moveTo(0, 0);
    for (let k = 0; k <= 16; k++) { const a = C.a0 - Math.PI / 2 * k / 16; sh.lineTo(Math.cos(a) * rx, -Math.sin(a) * rz); }
    const m = mesh(new THREE.ShapeGeometry(sh), color, C.cx, y, C.cy); m.rotation.x = -Math.PI / 2; g.add(m);
  };
  CORNERS.forEach(C => {
    const mid = C.a0 - Math.PI / 4, sx = Math.sign(Math.cos(mid)), sz = Math.sign(Math.sin(mid)), r = TURN_R, north = C.cy < (L.yn + L.ys) / 2;
    const e = 0.04, cxi = C.cx + sx * e, czi = C.cy + sz * e; // 靠圓心的兩邊往內縮一點，柏油邊緣才不會從草地透出來
    groundRect(g, Math.min(cxi, C.cx + sx * r), Math.min(czi, C.cy + sz * r), Math.max(cxi, C.cx + sx * r), Math.max(czi, C.cy + sz * r), '#676c74', 0.0055);
    wedge(C, r - 1.2, r - (north ? 0.65 : 1.2), '#e6ddc9', 0.0062);
    wedge(C, r - 2.2, r - (north ? 1.75 : 2.2), '#86bf5f', 0.0068);
  });
  [-0.3, 0.3].forEach(o => {
    const r = TURN_R, t = 0.03;
    groundRect(g, L.xl + r, L.yn + o - t, L.xr - r, L.yn + o + t, '#4a4d52', 0.009); groundRect(g, L.xl + r, L.ys + o - t, L.xr - r, L.ys + o + t, '#4a4d52', 0.009);
    groundRect(g, L.xl + o - t, L.yn + r, L.xl + o + t, L.ys - r, '#4a4d52', 0.009); groundRect(g, L.xr + o - t, L.yn + r, L.xr + o + t, L.ys - r, '#4a4d52', 0.009);
    CORNERS.forEach(C => ring(C, r + o - t, r + o + t, '#4a4d52', 0.009));
  });
  // 地面上的廟埕、公園、池塘、捷運廣場、操場
  groundRect(g, 66.4, 25.8, 74, 37.6, '#d8d2c4', 0.007);
  groundRect(g, -4, 15.8, 26, 27, '#9fd07a', 0.007);
  // 公園步道（跟 2D 同位置）：兩側石邊、中間沙土路；東西向那條接紅橋的兩頭
  { const E = [[-2, 21, 3, 21.8], [9, 21, 24, 21.8], [10.6, 16.6, 11.4, 26.2]]; E.forEach(([a, b, c, d]) => groundRect(g, a - 0.09, b - 0.09, c + 0.09, d + 0.09, '#cfc3a8', 0.0085)); E.forEach(([a, b, c, d]) => groundRect(g, a, b, c, d, '#cdc2aa', 0.0105)); }
  parkPond3D(g);
  groundRect(g, 1.6, 37.8, 10.4, 46.95, '#d6d0c4', 0.007);
  const mq = SCENERY.find(o => o.kind === 'mrt'), PIT = mq ? mrtPit(mq) : null;
  const holeRect = (x0, y0, x1, y1, col, y) => {                                                     // 有洞的地面色塊：切成洞四周四塊
    if (!PIT || PIT.x0 > x1 || PIT.x1 < x0 || PIT.z0 > y1 || PIT.z1 < y0) return groundRect(g, x0, y0, x1, y1, col, y);
    groundRect(g, x0, y0, x1, PIT.z0, col, y); groundRect(g, x0, PIT.z1, x1, y1, col, y); groundRect(g, x0, PIT.z0, PIT.x0, PIT.z1, col, y); groundRect(g, PIT.x1, PIT.z0, x1, PIT.z1, col, y);
  };
  holeRect(-41.9, 27.4, -36.2, 35.6, '#d6d0c4', 0.007);
  groundRect(g, -26, 15.6, -14, 29, '#d6d0c4', 0.007);
  // 操場：跟 2D 一樣是兩端半圓的跑道（直道沿 x、半長 1.8、半徑 2.4），紅色跑道、兩條白色分道線、中間綠色草地
  [[2.4, '#c0563f'], [2.17, '#ffffff'], [2.13, '#c0563f'], [1.92, '#ffffff'], [1.88, '#c0563f'], [1.68, '#ffffff'], [1.65, '#5aa64a']]
    .forEach(([r, col], i) => stadiumPlane(g, -20, 24, 1.8, r, col, 0.009 + i * 0.0006));
  // 四個車站
  ALL_STOPS.forEach((st) => {
    const P = st.plat, cx = (P.x0 + P.x1) / 2, cy = (P.y0 + P.y1) / 2, w = P.x1 - P.x0, d = P.y1 - P.y0, ax = st.axis === 'x';
    g.add(mesh(new THREE.BoxGeometry(w, 0.15, d), '#d9d4c7', cx, 0.075, cy));
    const back = { '-y': [0, d / 2 - 0.15], '+y': [0, -d / 2 + 0.15], '+x': [-w / 2 + 0.15, 0], '-x': [w / 2 - 0.15, 0] }[st.road];
    const B = (col, sw, sh, sd, x, y, z, ry = 0) => jpB('box', col, sw, sh, sd, x, y, z, 0, ry, 0), L = ax ? w : d, ry = ax ? 0 : Math.PI / 2;
    const bx = cx + back[0], bz = cy + back[1], fx = cx - back[0] * 0.96, fz = cy - back[1] * 0.96, along = (o, k = 1) => ax ? [bx + o, bz * k + fz * (1 - k)] : [bx * k + fx * (1 - k), bz + o];
    const ex = ax ? 0 : Math.sign(-back[0]), ez = ax ? Math.sign(-back[1]) : 0;
    // 月台邊：白線＋黃色導盲磚
    B('#f2f0ea', L, 0.012, 0.06, fx + ex * 0.02, 0.152, fz + ez * 0.02, ry); B('#e8c23a', L - 0.2, 0.014, 0.18, fx - ex * 0.25, 0.152, fz - ez * 0.25, ry);
    // 候車亭：鋼柱（上面斜撐）、微斜的雨棚＋水槽、棚下燈條、背後玻璃擋風板
    const n = Math.max(2, Math.round(L / 1.6)), sh = 2.3, rw = Math.min(ax ? d : w, 1.6), [rcx, rcz] = along(0, 1);
    for (let i = 0; i <= n; i++) {
      const o = -L / 2 + 0.2 + i * (L - 0.4) / n, [px, pz] = along(o, 1);
      B('#3c7a5a', 0.09, sh, 0.09, px, sh / 2, pz); B('#3c7a5a', 0.05, 0.05, rw * 0.85, px + ex * rw * 0.42, sh - 0.12, pz + ez * rw * 0.42, ax ? 0 : Math.PI / 2);
    }
    B('#3c7a5a', ax ? L + 0.2 : rw, 0.08, ax ? rw : L + 0.2, rcx + ex * (rw / 2 - 0.25), sh + 0.04, rcz + ez * (rw / 2 - 0.25));
    B('#2f6a4c', ax ? L + 0.24 : 0.08, 0.12, ax ? 0.08 : L + 0.24, rcx + ex * (rw - 0.21), sh, rcz + ez * (rw - 0.21));
    B('#fff6dc', ax ? L - 0.4 : 0.06, 0.02, ax ? 0.06 : L - 0.4, rcx + ex * 0.55, sh - 0.01, rcz + ez * 0.55);
    for (let i = 0; i < n; i++) {
      const o = -L / 2 + 0.2 + (i + 0.5) * (L - 0.4) / n, [px, pz] = along(o, 1);
      B('#2f6a4c', ax ? (L - 0.4) / n - 0.1 : 0.04, 0.05, ax ? 0.04 : (L - 0.4) / n - 0.1, px, 1.6, pz); B('#2f6a4c', ax ? (L - 0.4) / n - 0.1 : 0.04, 0.05, ax ? 0.04 : (L - 0.4) / n - 0.1, px, 0.35, pz);
    }
    const glass = mesh(ax ? new THREE.BoxGeometry(L - 0.4, 1.25, 0.02) : new THREE.BoxGeometry(0.02, 1.25, L - 0.4), new THREE.MeshLambertMaterial({ color: '#bfe0ec', transparent: true, opacity: 0.35, depthWrite: false }), bx, 0.975, bz);
    g.add(glass);
    // 雨棚加厚：四周一圈封邊板，前後各一道淺色收邊
    [[0, 0], [1, 0]].forEach(([k]) => { const off = k ? rw - 0.25 : -0.25; B('#2f6a4c', ax ? L + 0.24 : 0.06, 0.16, ax ? 0.06 : L + 0.24, rcx + ex * off, sh + 0.02, rcz + ez * off); });
    [-1, 1].forEach(sg => { const [qx, qz] = along(sg * (L / 2 + 0.1), 1); B('#2f6a4c', ax ? 0.06 : rw, 0.16, ax ? rw : 0.06, qx + ex * (rw / 2 - 0.25), sh + 0.02, qz + ez * (rw / 2 - 0.25)); });
    B('#d8e6dc', ax ? L + 0.26 : 0.02, 0.02, ax ? 0.02 : L + 0.26, rcx + ex * (rw - 0.18), sh + 0.1, rcz + ez * (rw - 0.18));
    // 玻璃牆上的燈箱廣告（雙面）
    if (!POV.adMat) POV.adMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, map: canvasTex(192, 256, (c) => {
      c.fillStyle = '#b8231b'; c.fillRect(0, 0, 192, 256);
      c.fillStyle = '#ffd24a'; c.font = '900 30px "Noto Serif TC", "Noto Serif JP", "PMingLiU", serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('正大永和', 96, 30); c.fillText('豆漿', 96, 64);
      c.fillStyle = '#7a1510'; c.fillRect(0, 88, 192, 96);
      c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(46, 112); c.lineTo(146, 112); c.lineTo(132, 168); c.lineTo(60, 168); c.closePath(); c.fill();   // 碗
      c.fillStyle = '#f4e7c8'; c.beginPath(); c.ellipse(96, 112, 50, 12, 0, 0, 6.29); c.fill(); c.fillStyle = '#d6b780'; c.beginPath(); c.ellipse(96, 112, 30, 6, 0, 0, 6.29); c.fill();
      c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 4; [80, 96, 112].forEach(x => { c.beginPath(); c.moveTo(x, 100); c.quadraticCurveTo(x - 8, 92, x, 84); c.stroke(); });   // 熱氣
      c.fillStyle = '#ffd24a'; c.fillRect(0, 196, 192, 60); c.fillStyle = '#8e1f17'; c.font = '900 30px "Noto Serif TC", "Noto Serif JP", "PMingLiU", serif'; c.fillText('早安 熱豆漿', 96, 226);
    }) });
    { const [ax0, az0] = along(L * 0.28, 1), aw = Math.min(0.75, (L - 0.4) / n - 0.15);
      B('#c9cdd1', ax ? aw + 0.08 : 0.07, 1.08, ax ? 0.07 : aw + 0.08, ax0, 0.95, az0);
      [-1, 1].forEach(sg => { const m = mesh(new THREE.PlaneGeometry(aw, 1), POV.adMat, ax0 + sg * ex * 0.037, 0.95, az0 + sg * ez * 0.037); m.rotation.y = ax ? 0 : Math.PI / 2; g.add(m); }); }
    // 有靠背的長椅、時刻表看板
    const [bnx, bnz] = along(-L * 0.12, 0.72);
    B('#b5763c', ax ? 1.4 : 0.32, 0.06, ax ? 0.32 : 1.4, bnx, 0.42, bnz); B('#b5763c', ax ? 1.4 : 0.05, 0.3, ax ? 0.05 : 1.4, bnx + ex * -0.15, 0.62, bnz + ez * -0.15);
    [-0.55, 0.55].forEach(o => B('#5b6168', ax ? 0.05 : 0.28, 0.27, ax ? 0.28 : 0.05, bnx + (ax ? o : 0), 0.28, bnz + (ax ? 0 : o)));
    const [tbx, tbz] = along(L * 0.3, 0.86);
    B('#e9eef2', ax ? 0.6 : 0.04, 0.8, ax ? 0.04 : 0.6, tbx, 1.2, tbz); B('#3c7a5a', ax ? 0.66 : 0.03, 0.86, ax ? 0.03 : 0.66, tbx - ex * 0.02, 1.2, tbz - ez * 0.02);
    for (let k = 0; k < 6; k++) B('#7d8a96', ax ? 0.44 : 0.012, 0.03, ax ? 0.012 : 0.44, tbx + ex * 0.025, 1.45 - k * 0.09, tbz + ez * 0.025);
    const LS = st.line.stops, prev = LS[(st.idx + LS.length - 1) % LS.length].name, next = LS[(st.idx + 1) % LS.length].name;
    const sx = ax ? P.x1 + 0.3 : cx, sy = ax ? cy : P.y1 + 0.3;
    g.add(mesh(new THREE.BoxGeometry(0.06, 1.7, 0.06), '#6b6f76', sx, 0.85, sy));
    signPlane(g, st.name, `← ${prev}　　${next} →`, sx, sy, 1.9, 1.2, 0.45, ax ? 0 : Math.PI / 2, undefined, undefined, `← ${next}　　${prev} →`);
  });
  yield 0.15; { const L = SCENERY.filter(b => !b.far && b.kind !== 'tree'); for (let i = 0; i < L.length; i++) { buildScenery3D(g, [L[i]]); yield 0.15 + 0.6 * i / L.length; } }
  if (typeof buildTown3D === 'function') buildTown3D(g); // 奈良町地面與支線軌道
}
// 建築與地標：list 是要蓋的那些（舊區域進 3D 時一次蓋好；新區域走近了才一塊塊蓋，見 forest3d.js）
function buildScenery3D(g, list) {
  const trees3 = {};
  list.forEach(b => {
    const w = b.x1 - b.x0, d = b.y1 - b.y0, cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
    if (b.kind === 'tree') {
      const tx = b.tx + 0.5, tz = b.ty + 0.5, s = b.tree;
      return;   // 樹統一由 forest3d.js 種
      if (VOXEL && b.maple === undefined) { voxTree3(trees3, tx, tz, s, Math.abs(Math.round(b.tx * 7 + b.ty * 13)) % 3); return; } // 跟 2D 一樣依位置分三種
      g.add(mesh(cylG(0.12 * s, 0.15 * s, 1.4 * s, 8), '#8a5a2b', tx, 0.7 * s, tz));
      if (b.maple !== undefined) { // 像素風楓樹：同一張點陣貼在十字交叉的兩片板子上（樹幹那根圓柱就不用了）
        g.remove(g.children[g.children.length - 1]);
        const t = new THREE.CanvasTexture(pixMapleCanvas(b.maple)); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter;
        const mt = new THREE.MeshLambertMaterial({ map: t, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide }), u = 0.085 * s;
        [0, Math.PI / 2].forEach(r => { const m = new THREE.Mesh(new THREE.PlaneGeometry(40 * u, 46 * u), mt); m.position.set(tx, 23 * u, tz); m.rotation.y = r + 0.4 + b.tx * 0.37; g.add(m); }); // 每棵轉個不同角度，聚落才不會整齊劃一
      } else g.add(mesh(sphG(0.9 * s, 12, 10), '#4caf50', tx, 1.9 * s, tz));
    } else if ((townScenery3(g, b) || southScenery3(g, b) || kotoScenery3(g, b))) {
      // 奈良町的鳥居、拜殿、屋台等（town.js）
    } else if (b.kind === 'house') { try { yard3D(g, b); } catch (e) { console.warn('庭院略過', e); }
      machiya3(g, b);
    } else if (b.kind === 'apt') {
      danchi3(g, b);
    } else if (b.kind === 'school') { [campus3D, farm3D, plaza3D, lane3D, harbor3D, isaribi3D].forEach(f => { try { f(g, b); } catch (e) { console.warn('校園、菜園、廣場略過', e); } });
      jpSchool3(g, b);
    } else if (b.kind === 'temple') {
      const tg = new THREE.Group(); tg.position.set(b.dx, 0, b.dy); g.add(tg); // 以原本座標建模再整組平移
      templeWorld3D(tg);
    } else if (b.kind === 'fuan') {
      const tg = new THREE.Group(); tg.position.set(b.dx, 0, b.dy); g.add(tg); // 以原本座標建模再整組平移
      groundRect(g, b.x0, b.y0, b.x1, b.y1, '#cfc9bd', 0.007);
      tg.add(mesh(new THREE.BoxGeometry(5.2, 1.55, 3.2), '#b8322a', 10, 0.775, -10.8));
      // 宮門：中門＋左右小門（紅門板、黑底金邊門楣、石門檻）
      [[10, 1.4, 0.95], [8.35, 1.0, 0.72], [11.65, 1.0, 0.72]].forEach(([x, w, h]) => {
        tg.add(mesh(new THREE.BoxGeometry(w + 0.16, h + 0.12, 0.04), '#6e1410', x, (h + 0.12) / 2, -9.18));
        tg.add(mesh(new THREE.BoxGeometry(w, h, 0.06), '#c0392b', x, h / 2 + 0.05, -9.16));
        tg.add(mesh(new THREE.BoxGeometry(0.02, h, 0.08), '#6e1410', x, h / 2 + 0.05, -9.15));
        [-0.08, 0.08].forEach(dx => tg.add(mesh(sphG(0.035, 8, 6), '#e8b33a', x + dx, h * 0.55, -9.12)));
        tg.add(mesh(new THREE.BoxGeometry(w + 0.2, 0.05, 0.2), '#a9a39a', x, 0.025, -9.1));
      });
      tg.add(mesh(new THREE.BoxGeometry(1.8, 0.12, 0.05), '#1f1a17', 10, 1.12, -9.17));
      fuanRoofs3(tg);
      tg.add(mesh(new THREE.BoxGeometry(5.2, 0.15, 0.5), TPL.red, 10, 1.38, -8.95));
      signPlane(tg, '福安宮', '', 10, -8.66, 1.74, 1.05, 0.32, 0, '#f6d33c', '#c0392b');
      // 前廊：石台階、四支半嵌在牆面的紅圓柱（石柱珠、金色柱頭）、柱上的木雕橫樑
      const FP = [];
      partBox(FP, 10, 0.06, -8.85, 5.6, 0.12, 0.7, '#b9b2a6'); partBox(FP, 10, 0.02, -8.38, 2.2, 0.04, 0.3, '#a9a39a');
      [7.55, 9.07, 10.93, 12.45].forEach(x => { partBox(FP, x, 0.2, -9.1, 0.26, 0.16, 0.26, '#c9c2b4'); partBox(FP, x, 1.27, -9.1, 0.22, 0.08, 0.22, '#e8b84a'); });
      [[7.4, 9.95], [10.05, 12.6]].forEach(([a, c]) => { partBox(FP, (a + c) / 2, 1.42, -9.08, c - a, 0.06, 0.1, '#e8b84a'); });
      partsMesh(tg, FP);
      [7.55, 9.07, 10.93, 12.45].forEach(x => tg.add(mesh(new THREE.CylinderGeometry(0.1, 0.11, 1.0, 12), '#b8221c', x, 0.78, -9.1)));
      [8.35, 11.65].forEach(x => { tg.add(mesh(new THREE.BoxGeometry(0.42, 0.42, 0.04), '#3a2a20', x, 1.18, -9.17)); for (let k = -2; k <= 2; k++) tg.add(mesh(new THREE.BoxGeometry(0.03, 0.4, 0.05), '#e8b84a', x + k * 0.08, 1.18, -9.16)); });   // 門上方的石窗
      for (let k = 0; k < 12; k++) { const x = 7.4 + (k + 0.5) * 5.2 / 12; tg.add(mesh(new THREE.SphereGeometry(0.1, 12, 10), '#e8302a', x, 1.2, -8.72)); tg.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.05, 8), '#ffd24a', x, 1.32, -8.72)); }
      jinlu3(tg, 6.15, -8.65);
    } else if (b.kind === 'noodle') {
      if (S.shops.noodle) return; // 開幕後改蓋店內（見 buildShopInterior）
      // 台灣街角的老麵店（透天厝）：一樓整面打開（鐵捲門捲在上面），門口不鏽鋼煮麵台、湯鍋，裡面圓桌紅板凳；
      // 二樓鋁窗外一格格鐵窗、冷氣，牆貼米色小口磚；頂樓藍色鐵皮加蓋和不鏽鋼水塔
      const B = (col, sw, sh, sd, x, y, z) => jpB('box', col, sw, sh, sd, x, y, z), zf = b.y1, h1 = 1.75, h2 = 3.2, cream = '#efe4d0';
      jpB('shadow', '#ffffff', w + 1.6, 1, d + 1.6, cx - 0.3, 0.012, cy - 0.3);
      g.add(mesh(new THREE.BoxGeometry(w, h1, d - 1.6), cream, cx, h1 / 2, cy - 0.8));                                        // 一樓（前面 1.6 公尺是店面）
      // 店裡後牆：白磁磚牆（一格格縫）、通往廚房的出菜口（暗）、紅底菜單板、飲料冰箱、天花板日光燈
      B('#ece6da', w - 0.3, h1 - 0.05, 0.02, cx, h1 / 2, zf - 1.59);
      for (let k = 1; k < 8; k++) B('#d9d2c4', w - 0.32, 0.01, 0.025, cx, k * h1 / 8, zf - 1.585);
      B('#2e2622', 1.2, 0.5, 0.03, cx - 1.2, 1.05, zf - 1.58); B('#b9bec2', 1.3, 0.05, 0.2, cx - 1.2, 0.8, zf - 1.5);
      B('#b9332a', 1.9, 0.5, 0.03, cx + 1.0, 1.2, zf - 1.575);
      { const mm = mesh(new THREE.PlaneGeometry(1.84, 0.44), new THREE.MeshBasicMaterial({ map: canvasTex(368, 88, (c) => {
          c.fillStyle = '#b9332a'; c.fillRect(0, 0, 368, 88); c.fillStyle = '#fff6dc'; c.font = '700 22px "Noto Serif TC", "Noto Serif JP", "PMingLiU", serif'; c.textBaseline = 'middle';
          [['切仔麵', '40'], ['米粉湯', '40'], ['餛飩湯', '50'], ['滷肉飯', '35'], ['燙青菜', '40'], ['黑白切', '時價']].forEach(([t, p], i) => { const x = 14 + (i % 3) * 120, y = 24 + Math.floor(i / 3) * 42; c.fillText(t, x, y); c.fillStyle = '#ffd24a'; c.fillText(p, x + 72, y); c.fillStyle = '#fff6dc'; });
        }) }), cx + 1.0, 1.2, zf - 1.555); g.add(mm); }
      B('#d9dde0', 0.6, 1.3, 0.45, b.x1 - 0.55, 0.65, zf - 1.35); B('#a9d6ea', 0.5, 1.1, 0.01, b.x1 - 0.55, 0.7, zf - 1.124);
      for (let k = 0; k < 4; k++) for (let j = 0; j < 5; j++) B(['#d23a2a', '#2f7d4f', '#f2c94c', '#3a6fb0', '#ffffff'][(j + k) % 5], 0.06, 0.16, 0.06, b.x1 - 0.75 + j * 0.1, 0.3 + k * 0.27, zf - 1.2);
      [cx - 1.2, cx + 1.2].forEach(x => { B('#f6f8f2', 1.0, 0.04, 0.08, x, h1 - 0.33, zf - 1.0); B('#d6dadd', 1.04, 0.02, 0.1, x, h1 - 0.3, zf - 1.0); });
      [b.x0 + 0.1, b.x1 - 0.1].forEach(x => B(cream, 0.2, h1, 1.3, x, h1 / 2, zf - 0.95));
      // 側面：一樓深色洗石子踢腳、二樓兩扇小窗加鐵窗、落水管、冷氣
      B('#8a8278', 0.02, 0.45, d - 0.3, b.x1 + 0.011, 0.225, cy - 0.15); B('#c9bfa9', 0.03, 0.05, d, b.x1 + 0.015, 0.47, cy);
      [cy - d * 0.25, cy + d * 0.12].forEach(z => { const y = h1 + 0.85; B('#4f6478', 0.02, 0.5, 0.8, b.x1 + 0.011, y, z); B('#b8bdc1', 0.03, 0.03, 0.82, b.x1 + 0.02, y, z);
        B('#5b6168', 0.2, 0.03, 0.9, b.x1 + 0.1, y + 0.3, z); B('#5b6168', 0.2, 0.03, 0.9, b.x1 + 0.1, y - 0.3, z); for (let k = 0; k <= 6; k++) B('#5b6168', 0.02, 0.6, 0.02, b.x1 + 0.2, y, z - 0.45 + k * 0.15); });
      B('#9aa1a8', 0.08, h2 + 0.1, 0.08, b.x1 + 0.05, (h2 + 0.1) / 2, b.y0 + 0.25); B('#e4e4df', 0.2, 0.32, 0.5, b.x1 + 0.1, h1 + 0.4, cy + d * 0.35);
      B('#8f8a82', w - 0.4, 0.03, 1.6, cx, 0.015, zf - 0.8);                                                                     // 磨石子地
      B('#a7adb3', w - 0.6, 0.3, 0.3, cx, h1 - 0.15, zf - 1.45); for (let k = 0; k < 4; k++) B('#8e959c', w - 0.62, 0.015, 0.31, cx, h1 - 0.05 - k * 0.07, zf - 1.45);   // 捲起來的鐵捲門（店面線上）
      // 騎樓：前緣一排貼磁磚方柱（下段深色踢腳）、柱頂大樑，樓上壓在騎樓上；騎樓地面鋪紅磚
      [b.x0 + 0.15, b.x0 + w / 3, b.x0 + w * 2 / 3, b.x1 - 0.15].forEach(x => {
        B('#d8c9a8', 0.3, h1, 0.3, x, h1 / 2, zf - 0.15); B('#8a7a62', 0.32, 0.3, 0.32, x, 0.15, zf - 0.15);
        for (let k = 1; k < 7; k++) B('#c9b993', 0.31, 0.012, 0.31, x, k * h1 / 7, zf - 0.15);
      });
      B('#d6c8aa', w, 0.3, 0.34, cx, h1 - 0.15, zf - 0.15);
      B('#b45a46', w - 0.3, 0.02, 1.55, cx, 0.03, zf - 0.8);
      for (let x = b.x0 + 0.35; x < b.x1 - 0.2; x += 0.4) B('#9c4c3b', 0.015, 0.025, 1.55, x, 0.035, zf - 0.8);
      g.add(mesh(new THREE.BoxGeometry(w, h2 - h1, d), '#e3d7bf', cx, h1 + (h2 - h1) / 2, cy));                                  // 二樓：小口磚牆
      for (let k = 1; k < 9; k++) B('#d9ccb2', w + 0.01, 0.012, d + 0.01, cx, h1 + k * (h2 - h1) / 9, cy);
      B('#c9bfa9', w + 0.06, 0.12, d + 0.06, cx, h1, cy); B('#c9bfa9', w + 0.08, 0.1, d + 0.08, cx, h2 + 0.05, cy);           // 樓板線、女兒牆壓頂
      // 門口煮麵台：不鏽鋼台面、兩個湯鍋、竹編麵杓、玻璃櫥
      const kx = b.x0 + 1.4;
      B('#c9ced3', 1.6, 0.8, 0.55, kx, 0.4, zf - 0.35); B('#e7eaec', 1.64, 0.04, 0.6, kx, 0.82, zf - 0.35);
      [-0.5, -0.05].forEach(o => { g.add(mesh(cylG(0.2, 0.2, 0.3, 14), '#b9bec2', kx + o, 0.99, zf - 0.35)); g.add(mesh(cylG(0.17, 0.17, 0.02, 14), '#f2ead5', kx + o, 1.14, zf - 0.35)); });
      B('#cfe6ee', 0.56, 0.36, 0.4, kx + 0.48, 1.02, zf - 0.38); B('#b8bdc1', 0.58, 0.03, 0.42, kx + 0.48, 1.21, zf - 0.38);
      // 店裡：不鏽鋼圓桌（方桌代替）、紅色塑膠板凳
      [[cx + 0.2, zf - 0.85], [cx + 1.9, zf - 0.85], [cx + 1.05, zf - 1.3]].forEach(([tx, tz], i) => {
        B('#d6dadd', 0.62, 0.03, 0.62, tx, 0.62, tz); B('#9aa1a8', 0.06, 0.6, 0.06, tx, 0.31, tz);
        [[-0.42, 0], [0.42, 0], [0, 0.42]].forEach(([ox, oz]) => { B('#d23a2a', 0.22, 0.04, 0.22, tx + ox, 0.36, tz + oz); B('#b82e22', 0.18, 0.34, 0.18, tx + ox, 0.17, tz + oz); });
      });
      // 二樓：三扇鋁窗＋外面的鐵窗（方框、直條）、冷氣
      [-2.4, 0, 2.4].forEach((o, i) => {
        const x = cx + o, y = h1 + 0.88;
        B('#4f6478', 1.3, 0.6, 0.02, x, y, zf + 0.011); [-0.65, 0, 0.65].forEach(m => B('#b8bdc1', 0.03, 0.6, 0.03, x + m, y, zf + 0.02)); [-0.3, 0.3].forEach(m => B('#b8bdc1', 1.33, 0.03, 0.03, x, y + m, zf + 0.02));
        B('#5b6168', 1.5, 0.03, 0.3, x, y + 0.42, zf + 0.15); B('#5b6168', 1.5, 0.03, 0.3, x, y - 0.42, zf + 0.15);
        for (let k = 0; k <= 10; k++) B('#5b6168', 0.02, 0.84, 0.02, x - 0.75 + k * 0.15, y, zf + 0.29);
        B('#5b6168', 1.5, 0.02, 0.02, x, y + 0.15, zf + 0.29);
        if (i !== 1) { B('#e4e4df', 0.5, 0.32, 0.2, x + 1.2, h1 + 0.75, zf + 0.11); B('#5a5f66', 0.24, 0.24, 0.01, x + 1.12, h1 + 0.75, zf + 0.215); }
      });
      // 頂樓：藍色鐵皮加蓋（一道道浪板）、不鏽鋼水塔
      const ex0 = b.x0 + 0.6, ex1 = b.x1 - 2.6, ed = d - 1.8, ez = cy - 0.6;
      B('#e3d7bf', ex1 - ex0, 1.05, ed, (ex0 + ex1) / 2, h2 + 0.52, ez);
      for (let x = ex0 + 0.1; x < ex1; x += 0.18) B('#4f82bd', 0.1, 1.05, ed + 0.04, x, h2 + 0.52, ez);
      B('#3f6fa8', ex1 - ex0 + 0.3, 0.06, ed + 0.4, (ex0 + ex1) / 2, h2 + 1.1, ez);
      B('#4a6f8f', 0.7, 0.9, 0.02, ex0 + 1.2, h2 + 0.45, ez + ed / 2 + 0.025);
      g.add(mesh(cylG(0.45, 0.45, 0.9, 16), '#c9ced3', b.x1 - 1.3, h2 + 0.95, cy - 2)); [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]].forEach(([ox, oz]) => B('#8e979d', 0.06, 0.5, 0.06, b.x1 - 1.3 + ox, h2 + 0.25, cy - 2 + oz));
      // 招牌：騎樓大樑上一塊紅底燈箱橫招，轉角伸出一塊直立的「切仔麵」燈箱（字直排，兩面都看得到）
      const lw = 3.6, lh = 0.36;
      B('#8e1f17', lw + 0.08, lh + 0.08, 0.06, cx, h1 - 0.15, zf + 0.04);
      const ht = canvasTex(Math.round(96 * lw / lh), 96, (c) => { c.fillStyle = '#c0392b'; c.fillRect(0, 0, c.canvas.width, 96); c.fillStyle = '#ffe27a'; c.font = '900 64px "Noto Serif TC", "Noto Serif JP", "PMingLiU", serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('蘆洲切仔麵', c.canvas.width / 2, 50); });
      const hp = mesh(new THREE.PlaneGeometry(lw, lh), new THREE.MeshBasicMaterial({ map: ht }), cx, h1 - 0.15, zf + 0.075); g.add(hp);
      const vt = canvasTex(64, 192, (c) => { c.fillStyle = '#c0392b'; c.fillRect(0, 0, 64, 192); c.strokeStyle = '#ffe27a'; c.lineWidth = 4; c.strokeRect(4, 4, 56, 184); c.fillStyle = '#ffe27a'; c.font = '900 46px "Noto Serif TC", "Noto Serif JP", "PMingLiU", serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; ['切', '仔', '麵'].forEach((t, i) => c.fillText(t, 32, 36 + i * 60)); });
      const vx = b.x1 - 0.35, vy = h1 + 0.95, vz = zf + 0.52;
      [Math.PI / 2, -Math.PI / 2].forEach(r => { const m = mesh(new THREE.PlaneGeometry(0.42, 1.26), new THREE.MeshBasicMaterial({ map: vt }), vx + Math.sin(r) * 0.035, vy, vz); m.rotation.y = r; g.add(m); });
      B('#8e1f17', 0.06, 1.3, 0.46, vx, vy, vz); [vy - 0.45, vy + 0.45].forEach(y => B("#5b6168", 0.03, 0.03, 0.56, vx, y, zf + 0.26));
    } else if (b.kind === 'flag') {
      g.add(mesh(cylG(0.04, 0.04, 4.5, 8), '#c9cfd4', cx, 2.25, cy));
      g.add(mesh(new THREE.BoxGeometry(0.9, 0.55, 0.02), '#2b6cb0', cx + 0.47, 4.1, cy));
    } else if (b.kind === 'mrt') {
      // 捷運出入口：石材基座、四角白柱、鋁框玻璃帷幕（一格格直框橫框）、裡面往下的電扶梯與樓梯、出挑的白色屋頂（底下一圈橘色腰帶）
      const h = b.h / PX_M * 1.6, B = (col, sw, sh, sd, x, y, z) => jpB('box', col, sw, sh, sd, x, y, z);
      const Q = mrtPit(b), bx0 = b.x0 - 0.1, bx1 = b.x1 + 0.1, bz0 = b.y0 - 0.1, bz1 = b.y1 + 0.1;                        // 石材地坪，電扶梯那裡留洞
      const slab = (x0, x1, z0, z1) => B('#8d8f93', x1 - x0, 0.14, z1 - z0, (x0 + x1) / 2, 0.07, (z0 + z1) / 2);
      slab(bx0, bx1, bz0, Q.z0); slab(bx0, bx1, Q.z1, bz1); slab(bx0, Q.x0, Q.z0, Q.z1); slab(Q.x1, bx1, Q.z0, Q.z1);
      jpB('shadow', '#ffffff', w + 1.6, 1, d + 1.6, cx - 0.2, 0.012, cy - 0.2);
      // 洞裡：深色的井壁與井底，邊緣一圈不鏽鋼收邊
      B('#3a3f45', Q.x1 - Q.x0, 0.02, Q.z1 - Q.z0, (Q.x0 + Q.x1) / 2, -1.3, (Q.z0 + Q.z1) / 2);
      [[Q.x0, Q.x0], [Q.x1, Q.x1]].forEach(([x]) => B('#4a4f55', 0.04, 1.44, Q.z1 - Q.z0, x, -0.58, (Q.z0 + Q.z1) / 2));
      B('#4a4f55', Q.x1 - Q.x0, 1.44, 0.04, (Q.x0 + Q.x1) / 2, -0.58, Q.z1); B('#14171b', Q.x1 - Q.x0, 1.44, 0.04, (Q.x0 + Q.x1) / 2, -0.58, Q.z0);
      B('#c4c8cc', Q.x1 - Q.x0 + 0.08, 0.03, 0.06, (Q.x0 + Q.x1) / 2, 0.15, Q.z0); [Q.x0, Q.x1].forEach(x => B('#c4c8cc', 0.06, 0.03, Q.z1 - Q.z0, x, 0.15, (Q.z0 + Q.z1) / 2));
      // 電扶梯：一階一階往下（踏板＋踢板），兩側玻璃欄板與黑色扶手順著斜度往下，盡頭是看下去的暗洞
      const EP = [], L = d - 1.8, z0 = cy + L / 2 - 0.1, n = 14, drop = 1.25;
      [[-0.45, '#9aa1a8', '#6f767d'], [0.35, '#b9b3a6', '#8e887c']].forEach(([o, c1, c2]) => {
        partBox(EP, cx + o, 0.18, z0 + 0.25, 0.72, 0.04, 0.5, '#c9a227');                                               // 黃色梳齒板
        for (let i = 0; i < n; i++) { const zz = z0 - (i + 0.5) * L / n, yy = 0.15 - i * drop / n; partBox(EP, cx + o, yy, zz, 0.66, 0.03, L / n, c1); partBox(EP, cx + o, yy - drop / n / 2, zz - L / n / 2, 0.66, drop / n, 0.02, c2); }
      });
      [-0.85, -0.05, 0.75].forEach(o => {
        partSeg(EP, [cx + o, 0.95, z0 + 0.3], [cx + o, 0.95, z0], 0.05, 0.05, '#1f2328');
        partSeg(EP, [cx + o, 0.95, z0], [cx + o, 0.95 - drop, z0 - L], 0.05, 0.05, '#1f2328');
        partSeg(EP, [cx + o, 0.55, z0], [cx + o, 0.55 - drop, z0 - L], 0.03, 0.7, '#2f3338');
      });
      partsMesh(g, EP);
      // 玻璃帷幕：四面分開，出入口那面留一個門洞（上面有門楣）
      const glass = new THREE.MeshLambertMaterial({ color: '#a9d6ea', transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide }), gh = h - 0.16, gy = 0.14 + gh / 2;
      const gp = (pw, ph, x, y, z, ry) => { const m = mesh(new THREE.PlaneGeometry(pw, ph), glass, x, y, z); m.rotation.y = ry; g.add(m); };
      gp(w - 0.12, gh, cx, gy, b.y0 + 0.06, 0); gp(w - 0.12, gh, cx, gy, b.y1 - 0.06, 0); gp(d - 0.12, gh, b.x0 + 0.06, gy, cy, Math.PI / 2);
      if (b.face === 'x') {
        const sd = (d - 0.12) / 2 - 0.8; [-1, 1].forEach(sg => gp(sd, gh, b.x1 - 0.06, gy, cy + sg * (0.8 + sd / 2), Math.PI / 2));
        gp(1.6, h - 1.7 - 0.14, b.x1 - 0.06, (1.7 + h) / 2, cy, Math.PI / 2);
        B('#f08c1a', 0.12, 0.12, 1.7, b.x1 - 0.04, 1.7, cy); [-1, 1].forEach(sg => B('#d3d8dc', 0.1, 1.6, 0.1, b.x1 - 0.06, 0.9, cy + sg * 0.82));
        B('#5d6166', 0.6, 0.015, 1.5, b.x1 + 0.1, 0.148, cy);                                                           // 門口地墊
      } else gp(d - 0.12, gh, b.x1 - 0.06, gy, cy, Math.PI / 2);
      const mul = '#d3d8dc', open = (z) => b.face === 'x' && Math.abs(z - cy) < 0.8;
      for (let z = b.y0 + 0.06; z <= b.y1 - 0.05; z += (d - 0.12) / 10) [b.x0 + 0.06, b.x1 - 0.06].forEach(x => { if (!(x > cx && open(z))) B(mul, 0.06, h - 0.16, 0.05, x, 0.14 + (h - 0.16) / 2, z); });
      for (let x = b.x0 + 0.06; x <= b.x1 - 0.05; x += (w - 0.12) / 4) [b.y0 + 0.06, b.y1 - 0.06].forEach(z => B(mul, 0.05, h - 0.16, 0.06, x, 0.14 + (h - 0.16) / 2, z));
      [0.95, h - 0.45].forEach(y => { [b.x0 + 0.06, b.x1 - 0.06].forEach(x => B(mul, 0.06, 0.05, d - 0.12, x, y, cy)); [b.y0 + 0.06, b.y1 - 0.06].forEach(z => B(mul, w - 0.12, 0.05, 0.06, cx, y, z)); });
      [[b.x0, b.y0], [b.x1, b.y0], [b.x0, b.y1], [b.x1, b.y1]].forEach(([x, z]) => B('#eef0f1', 0.16, h, 0.16, x, h / 2, z));
      g.add(mesh(new THREE.BoxGeometry(w + 0.02, 0.3, d + 0.02), '#f08c1a', cx, h - 0.3, cy));
      if (b.face === 'x') {                                                                                            // 橘色腰帶上的站名
        const cw = 1024, ch = Math.round(1024 * 0.3 / d), band = mesh(new THREE.PlaneGeometry(d, 0.3), new THREE.MeshBasicMaterial({ map: canvasTex(cw, ch, (c) => {
          c.fillStyle = '#f08c1a'; c.fillRect(0, 0, cw, ch); c.fillStyle = '#ffffff'; c.textBaseline = 'middle';
          c.beginPath(); c.arc(ch * 0.9, ch / 2, ch * 0.36, 0, 6.29); c.fill(); c.fillStyle = '#f08c1a'; c.font = `900 ${Math.round(ch * 0.5)}px "Noto Serif TC", "Noto Serif JP", "PMingLiU", serif`; c.textAlign = 'center'; c.fillText('M', ch * 0.9, ch / 2 + 1);
          c.fillStyle = '#ffffff'; c.textAlign = 'left'; c.font = `700 ${Math.round(ch * 0.62)}px "Noto Serif TC", "Noto Serif JP", "PMingLiU", serif`; c.fillText('台北捷運 蘆洲站', ch * 1.6, ch / 2);
          c.font = `600 ${Math.round(ch * 0.42)}px "Noto Serif TC", "Noto Serif JP", "PMingLiU", serif`; c.textAlign = 'right'; c.fillText('Metro Taipei  Luzhou Sta.', cw - ch * 0.4, ch / 2);
        }) }), b.x1 + 0.012, h - 0.3, cy); band.rotation.y = Math.PI / 2; g.add(band);
      }
      B('#f4f4f4', w + 1, 0.15, d + 1, cx, h + 0.08, cy); B('#c9ccce', w + 1.02, 0.04, d + 1.02, cx, h + 0.005, cy); B('#ffffff', w + 0.6, 0.08, d + 0.6, cx, h + 0.19, cy);
      if (b.face === 'x') { B('#1f2a33', 0.02, 0.5, 0.5, b.x1 + 0.52, h - 0.08, cy - 1.3); B('#ffffff', 0.02, 0.36, 0.36, b.x1 + 0.53, h - 0.08, cy - 1.3); B('#2b6cb0', 0.02, 0.2, 0.2, b.x1 + 0.54, h - 0.08, cy - 1.3); }   // 捷運標誌
      if (b.sign) signPlane(g, '捷運 蘆洲站', '', b.x1 + 0.55, cy, h + 0.6, 2.4, 0.6, Math.PI / 2, '#ffffff', '#1f2a33');
      if (b.sign) { const sx = b.x1 + 0.55; B('#9aa1a8', 0.06, 0.05, 2.5, sx, h + 0.925, cy); B('#9aa1a8', 0.06, 0.05, 2.5, sx, h + 0.275, cy); [-1.225, 1.225].forEach(o => B('#9aa1a8', 0.06, 0.7, 0.05, sx, h + 0.6, cy + o));   // 站名牌的鋁框與兩支立柱
        [-0.8, 0.8].forEach(o => B('#7d848b', 0.07, 0.12, 0.07, sx, h + 0.2, cy + o)); }
    }
  });
  voxTree3Flush(g, trees3);
  if (typeof jpFlush === 'function') jpFlush(g);   // 町家、團地的小零件一次建成（jphouse3d.js）
}

// ---------- 3D 方塊人：頭身手腳都是真正的立體方塊，臉和頭髮貼 8×8 像素格 ----------
const VU = 0.055; // 一格像素 = 0.055 公尺（站著約 1.1 公尺高）
function voxTex(rows, V, flip) {
  const t = canvasTex(8, 8, (c) => { for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { c.fillStyle = voxColor(V, rows[j][flip ? 7 - i : i]); c.fillRect(i, j, 1, 1); } });
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter;
  return t;
}
function vbox(w, h, d, color, x, y, z) { return mesh(new THREE.BoxGeometry(w * VU, h * VU, d * VU), color, x * VU, y * VU, z * VU); }
// 組一個方塊人（面向自身 +z），手腳以關節為軸方便擺動
function buildVox3(V) {
  const g = new THREE.Group(), st = V.style === 'twin' || V.style === 'bun' ? 'short' : V.style;
  const joint = (x, y, parts) => { const p = new THREE.Group(); p.position.set(x * VU, y * VU, 0); parts.forEach(o => p.add(o)); g.add(p); return p; };
  const leg = x => joint(x, 4, [vbox(3.5, 4, 3.5, V.pants, 0, -2, 0)].concat(V.boots ? [vbox(3.6, 1.6, 3.6, V.boots, 0, -3.2, 0)] : []));
  const legL = leg(-1.75), legR = leg(1.75);
  g.add(vbox(7, 6, 3.5, V.shirt, 0, 7, 0));
  if (V.apron) g.add(vbox(5.2, 4.5, 0.3, V.apron, 0, 6.25, 1.85));
  if (V.collar) g.add(vbox(3.2, 2.5, 0.3, V.collar, 0, 8.75, 1.85));
  if (V.tie) g.add(vbox(1.2, 5.4, 0.4, V.tie, 0, 7.3, 1.9));
  if (V.knobs) [[-1.8, '#d7362b'], [0, '#f2c14e'], [1.8, '#6fb551']].forEach(([x, col]) => g.add(vbox(1.2, 1.2, 0.3, col, x, 8.2, 1.85)));   // 紙箱機器人胸前的三顆按鈕
  if (V.dots) [[-2.1, 8.6], [0.6, 9.4], [2.3, 7.6], [-0.8, 6.6], [1.6, 5.4], [-2.4, 5.2]].forEach(([x, y]) => g.add(vbox(0.9, 0.9, 0.2, V.dots, x, y, 1.8)));   // 花襯衫的小花
  if (V.kimono) kimonoParts(V).forEach(([w, h, d, col, x, y, z]) => g.add(vbox(w, h, d, col, x, y, z)));
  if (V.skirt) g.add(vbox(8.6, 3, 4.8, V.skirt, 0, 3.5, 0));
  const arm = x => joint(x, 10, [...(V.kimono ? [vbox(1.7, 4.2, 3.4, V.sleeve, x > 0 ? 0.25 : -0.25, -2.4, -0.9), vbox(1.8, 0.5, 3.5, V.kimono.c2, x > 0 ? 0.25 : -0.25, -4.3, -0.9)] : []), vbox(2, 2.5, 2, V.sleeve || V.shirt, 0, -1.25, 0), vbox(2, 2, 2, V.skin, 0, -3.5, 0)]);
  // 豎大拇指：手臂加長、拳頭伸到頭的前外側，大拇指（局部 +z，手臂平舉時朝上）顏色深一點才看得出來
  const armL = arm(-4.5), armR = V.thumb ? joint(4.5, 10, [vbox(2, 6, 2, V.shirt, 0, -3, 0), vbox(2.6, 2.6, 2.6, V.skin, 0.8, -7.2, 0),
    vbox(1.2, 1.2, 3.2, shadeHex(V.skin, -22), 1.2, -7.2, 2.8)]) : arm(4.5);
  const head = ppHead(V, st); head.position.y = 15 * VU; g.add(head);
  if (V.style === 'twin') [-5.8, 5.8].forEach(x => g.add(vbox(1.6, 5, 2.5, V.hair, x, 14.5, -1.25)));
  if (V.style === 'bun') g.add(vbox(4, 2.5, 4, V.hair, 0, 21.25, -2.5));
  if (V.hat === 'chef') g.add(vbox(9.2, 4, 9.2, '#ffffff', 0, 22, 0));
  if (V.hat === 'cap') [[16.5, 1.4, V.capColor], [17.9, 1.2, '#ffffff'], [19.1, 1.5, V.capColor]].forEach(([y, h, col]) => g.add(vbox(10.3, h, 10.3, col, 0, y + h / 2, 0)));
  if (V.hat === 'beanie') { g.add(vbox(10.4, 4, 10.4, V.capColor, 0, 19, 0)); g.add(vbox(2.4, 1.6, 2.4, '#ffffff', 0, 21.8, 0)); }
  if (V.bow) g.add(vbox(3.3, 2, 2.4, V.bow, 3.6, 20, 0));
  if (V.antenna) { g.add(vbox(0.8, 2.6, 0.8, '#8d939c', 0, 21.3, 0)); g.add(vbox(2.2, 2, 2.2, '#d7362b', 0, 23.4, 0)); }
  if (V.sprout) { g.add(vbox(1, 2.8, 1, '#a9cf6a', 0, 21.4, 0)); [-1, 1].forEach(s => { const f = vbox(3.6, 0.9, 2, '#6fb551', s * 1.9, 23.2, 0); f.rotation.z = s * 0.35; g.add(f); }); }
  if (V.ears) [-3.2, 3.2].forEach(x => { g.add(vbox(2.8, 2, 2, '#fbf7ee', x, 21, 4)); g.add(vbox(1.2, 1.6, 2, '#fbf7ee', x, 22.8, 4)); });
  const tray = vbox(8, 0.5, 4.5, '#e9edf1', 4.5, 10.3, 7); tray.visible = false; g.add(tray);
  // 瘦的身材（V.slim）只縮身體手腳的寬和厚；小頭（V.head）整顆縮小、仍貼在肩膀上
  const sl = V.slim || 1;
  if (sl !== 1) g.children.forEach(o => {
    if (o === head || o === tray) return;
    o.position.x *= sl; o.position.z *= sl;
    (o.isMesh ? [o] : o.children).forEach(m => { m.scale.x *= sl; m.scale.z *= sl; if (m !== o) { m.position.x *= sl; m.position.z *= sl; } });
  });
  if (V.head) { head.scale.setScalar(V.head); head.position.y = (10 + 5 * V.head) * VU; }
  let um = null; if (V.umbrella) { um = new THREE.Mesh(wagasa3(V.umbrella), umMat()); um.position.set(-3.2 * VU, 22.2 * VU, -4 * VU); um.rotation.set(-0.3, 0, 0.14); g.add(um); }
  [legL, legR, armL, armR].forEach(j => ppMerge(j, [])); ppMerge(g, [head, tray, um]);
  if (V.kid) g.scale.setScalar(0.8);
  return { g, legL, legR, armL, armR, head, headG: PP_HEAD, tray, V, k: V.kid ? 0.8 : 1 };
}
function disposeVox(A) {
  A.g.parent.remove(A.g);
  A.g.traverse(o => { if (o.geometry && !o.userData.shared) o.geometry.dispose(); [].concat(o.material || []).forEach(mt => { if (mt.map) { mt.map.dispose(); mt.dispose(); } }); });
}
// 每幀擺姿勢：位置、面向、走路擺手腳、坐下、端盤子、表情
function updateVoxActor(a, id, T) {
  const vk = POV.pfx + id; // 兩家店的人編號會重複，map 的 key 加上店名
  let A = POV.vox.get(vk);
  if (!A || A.V !== a.look.vox) { if (A) disposeVox(A); A = buildVox3(a.look.vox); POV.local.add(A.g); POV.vox.set(vk, A); }
  A.used = true;
  const f = facingVec(a), r = Math.atan2(f.x, f.z), k = A.k;
  const sw = a.moving ? Math.sin(T * 10 + (a.phase || 0)) * (a.look.vox.kimono ? 0.24 : 0.6) : 0;
  A.g.rotation.y = r;
  A.legL.rotation.x = a.sit ? -Math.PI / 2 : sw; A.legR.rotation.x = a.sit ? -Math.PI / 2 : -sw; if (a.soak) { A.legL.rotation.x = -1.12 + Math.sin(T * 1.7 + a.phase) * 0.1; A.legR.rotation.x = -1.12 - Math.sin(T * 1.4 + a.phase) * 0.1; }
  A.armL.rotation.x = -sw; A.armR.rotation.x = a.carry || A.V.thumb ? -Math.PI / 2 : sw; if (A.V.umbrella) A.armL.rotation.x = -1.9; rainUm3D(A, a);
  const y0 = !a.sit ? 0 : 0.395 + 1.75 * VU * k - 4 * VU * k; // 坐下：大腿貼在椅面上
  A.g.position.set(a.x + 0.5, y0 + (a.z || 0), a.y + 0.5);
  if (A.headG) A.head.geometry = A.headG[a.mood === 'angry' ? 2 : a.mood === 'happy' ? 1 : 0]; else A.head.material[4] = A.faces[a.mood === 'angry' ? 'angry' : a.mood === 'happy' ? 'happy' : 'front'];
  A.tray.visible = !!a.carry;
  if (a.carry) {
    const tx = a.x + 0.5 + Math.sin(r) * 7 * VU * k + Math.cos(r) * 4.5 * VU * k, tz = a.y + 0.5 + Math.cos(r) * 7 * VU * k - Math.sin(r) * 4.5 * VU * k;
    if (hasDish3D(a.carry)) { const d = dynDish('carry' + id, a.carry); d.position.set(tx, y0 + 10.55 * VU * k, tz); d.rotation.y = r; } // 托盤上端著真的一盤小菜
    else dyn('carry' + id, a.carry, 30, 30, (g) => drawIcon(g, a.carry, 15, 15, 28)).position.set(tx, y0 + 10.6 * VU * k, tz);
  }
  const cp = POV.cam.position, o = shopOff();
  A.g.visible = Math.hypot(cp.x - o.x - a.x - 0.5, cp.z - o.z - a.y - 0.5) > (a.out ? camShy() : 0.45); // 貼在鏡頭上的人不畫
}
function updateActor(a, id, T) { if (VOXEL && a.look.vox) updateVoxActor(a, id, T); else updateActorSprite(a, id, T); }

// ---------- 動態：人物、泡泡、桌上的餐點與錢 ----------
function facingVec(a) {
  if (!a.back && !a.flip) return { x: 1, z: 0 };
  if (a.back && a.flip) return { x: -1, z: 0 };
  if (!a.back && a.flip) return { x: 0, z: 1 };
  return { x: 0, z: -1 };
}
function updateActorSprite(a, id, T) {
  const o = shopOff(), f = facingVec(a), cx = POV.cam.position.x - o.x, cz = POV.cam.position.z - o.z;
  const tx = cx - (a.x + 0.5), tz = cz - (a.y + 0.5);
  const showBack = f.x * tx + f.z * tz < 0; // 背對鏡頭就畫背面
  const frame = a.moving ? Math.floor(T * 8) % 4 : 0;
  const key = [showBack, a.sit, a.carry || '', a.mood || '', frame, a.look.skin].join('|');
  const sp = dyn(id, key, 80, 100, (c) => {
    c.translate(40, 96); c.scale(1.5, 1.5);
    drawChar(c, Object.assign({}, a, { x: -0.5, y: -0.5, back: showBack, flip: false, phase: 0 }), frame * (Math.PI / 2) / 13);
  });
  sp.position.set(a.x + 0.5, a.z || 0, a.y + 0.5);
  sp.visible = Math.hypot(tx, tz) > 0.45; // 貼在鏡頭上的人不畫，免得擋滿整個畫面
}
function updateOrderBubble(c, T) {
  const top = c.sit ? 1.66 : 1.32; // 人物縮小到 85% 後跟著降低
  // 點餐內容的泡泡在 3D 不顯示（擋畫面），只留表情
  if (c.emoteT > 0) {
    const sp = dyn('emo' + c.id, c.emote, 40, 40, (g) => { g.font = '28px "Noto Serif TC", "Noto Serif JP", "PMingLiU", serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(c.emote, 20, 22); });
    sp.position.set(c.x + 0.5, top, c.y + 0.5);
  }
}
function updateDynamic(T) {
  POV.sprites.forEach(s => { s.used = false; });
  POV.dishes.forEach(d => { d.used = false; });
  if (!POV.vox) POV.vox = new Map();
  POV.vox.forEach(A => { A.used = false; });
  // 每家已開幕的店都畫出店裡的人和餐點（散步經過另一家店時也看得到）
  ownedShops().forEach(id => withShop(id, () => { povUseShop(id); updateShopDynamic(T); }));
  povUseShop(CUR);
  tourists3D(T);
  deerHearts3D(T); // 小鹿被餵時的愛心
  POV.vox.forEach((A, id) => { if (!A.used) { disposeVox(A); POV.vox.delete(id); } });
  const cp = POV.cam.position, wp = new THREE.Vector3();
  POV.sprites.forEach((s, id) => {
    if (s.used) {
      // 貼在臉前的立牌（例如同桌的金幣泡泡）不畫，免得擋住整個畫面
      s.sp.getWorldPosition(wp);
      if (Math.hypot(wp.x - cp.x, wp.z - cp.z) < 0.75) s.sp.visible = false;
      return;
    }
    s.sp.parent.remove(s.sp); s.tex.dispose(); s.sp.material.dispose();
    POV.sprites.delete(id);
  });
  POV.dishes.forEach((d, id) => { if (!d.used) { d.g.parent.remove(d.g); POV.dishes.delete(id); } });
}
// 一家店（目前 withShop 切到的那家）的人物、桌上的餐點、設備上的食物與進度
function updateShopDynamic(T) {
  // 自己（被跟隨的人）不畫
  RT.waiters.forEach((a, i) => { if (a !== POV.a) updateActor(a, 'waiter' + i, T); });
  RT.cooks.forEach((a, i) => { if (a !== POV.a) updateActor(a, 'cook' + i, T); });
  RT.customers.forEach(c => { if (c !== POV.a) { updateActor(c, 'c' + c.id, T); updateOrderBubble(c, T); } });
  // 桌上已送達的餐點
  RT.seats.forEach(s => {
    if (!s.occ || s.occ === POV.a || !(s.occ.state === 'wait' || s.occ.state === 'eat')) return; // 自己的餐顯示在下方托盤
    const [tx, ty] = TABLE_SLOTS[s.table];
    s.occ.order.filter(it => it.status === 'served').forEach((it, k) => {
      const fx = tx + (s.side === 'L' ? 0.28 : 0.72), fz = ty + 0.3 + k * 0.22, fid = `food${s.key}:${k}:${s.occ.id}`;
      if (hasDish3D(it.id)) { const d = dynDish(fid, it.id); d.position.set(fx, 0.6525, fz); d.rotation.y = s.side === 'L' ? Math.PI / 2 : -Math.PI / 2; return; } // 擺在桌上的立體小菜
      dyn(fid, it.id, 30, 30, (g) => drawIcon(g, it.id, 15, 15, 28)).position.set(fx, 0.66, fz);
    });
  });
  // 設備上方：檯面上的食物、製作進度、做好了
  PRODUCTS.forEach(p => {
    const st = S.stations[p.id];
    if (st && (st.stock > 0 || st.status !== 'idle')) {
      if (hasDish3D(p.id)) { // 玻璃櫃裡放大一盤當樣品；燙青菜擺在煮麵爐前緣
        const inCase = p.kind === 'case' || p.kind === 'goose', d = dynDish('top' + p.id, p.id);
        d.position.set(p.idx + 0.5, 0.96, inCase ? 0.46 : 0.74); d.scale.setScalar(inCase ? 1.7 : 1); d.rotation.y = 0;
      } else dyn('top' + p.id, p.id, 22, 22, (g) => drawIcon(g, p.id, 11, 11, 21)).position.set(p.idx + 0.5, 0.96, 0.62);
    }
    if (!st || st.status === 'idle') return;
    let key, draw;
    if (st.status === 'done') {
      key = 'done';
      draw = (g) => { bubble(g, 25, 44, 42, 40); drawIcon(g, p.id, 25, 24, 30); };
    } else {
      const prog = 1 - Math.max(0, st.readyAt - gameNow()) / 1000 / (st.dur || pstat(p.id).time);
      key = 'c' + Math.floor(prog * 20);
      draw = (g) => {
        ell(g, 25, 25, 17, 17); fs(g, 'rgba(255,255,255,.95)', INK, 2);
        g.beginPath(); g.arc(25, 25, 13, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog); fs(g, null, '#43b047', 4);
        drawIcon(g, p.id, 25, 25, 18, 0.8);
      };
    }
    const sb = dyn('st' + p.id, key, 50, 50, draw); sb.userData.ui = true; sb.position.set(p.idx + 0.5, 1.45, 0.45);
  });
}

// ---------- 每幀 ----------
function povStatus(a) {
  if (a.kind === 'waiter') {
    const n = a.job ? PMAP[a.job.id].name : '';
    switch (a.state) {
      case 'toStation': return `去出餐台拿${n}`;
      case 'pickup': return `拿起${n}`;
      case 'toCust': return `送${n}給客人`;
      default: return a.moving ? '走回待命位置' : '待命中';
    }
  }
  if (a.kind === 'cook') {
    const n = a.target ? PMAP[a.target].name : '';
    switch (a.state) {
      case 'go': return `走去做${n}`;
      case 'work': return S.stations[a.target] && S.stations[a.target].status === 'done' ? `收${n}進庫存` : `開火做${n}`;
      default: return a.moving ? '走回待命位置' : '待命中';
    }
  }
  switch (a.state) {
    case 'enter': return '走進店裡找座位';
    case 'wait': {
      const left = a.order.filter(it => it.status !== 'served').map(it => PMAP[it.id].name).join('、');
      return `等${left}（耐心 ${Math.max(0, Math.round(a.patience / a.maxPat * 100))}%）`;
    }
    case 'eat': return '用餐中，好吃！';
    default: return a.mood === 'angry' ? '等太久了，生氣離開' : '吃飽了，滿意離開';
  }
}
// 鏡頭方向＝自動方向＋手指拖曳的偏移；放開 3 秒後偏移慢慢歸零
function povLook(dt) {
  zoom3Frame();
  if (!POV.drag && performance.now() - POV.lookT > 3000) { const k = Math.min(1, dt * 1.5); POV.lookY -= POV.lookY * k; POV.lookP -= POV.lookP * k; }
  POV.cam.rotation.set(Math.max(-1.3, Math.min(1.2, POV.pitch + POV.lookP)), POV.yaw + POV.lookY, 0);
}
// 電車視角：坐在車頭駕駛室裡（見 cab.js）
function tramPovCamera(w, dt, T) {
  cabCamera(w, dt, T);
  const f = tramFront(w.k), SL = f.line.stops;
  povLook(dt);
  povScenery(T);
  document.getElementById('pov-label').textContent = `${actorName(w)}｜` + (DRIVE ? (f.stop >= 0 ? `停靠 ${SL[f.stop].name}（自己駕駛）` : `自己駕駛中，往 ${SL[f.next].name}`)
    : f.stop >= 0 ? `停靠 ${SL[f.stop].name}（${Math.max(1, Math.ceil(TRAM_DWELL - f.dwell))} 分鐘後發車）` : `往 ${SL[f.next].name}`);
  if (DRIVE) driveDistUI();
  if (DRIVE) { const el = document.getElementById('drv-msg'); if (el.dataset.m !== DRIVE.msg) { el.dataset.m = DRIVE.msg; el.innerHTML = DRIVE.msg; } el.classList.toggle('hidden', !(DRIVE.msgT > 0)); }
  document.getElementById('pov-busy').textContent = `下一站：${SL[f.stop >= 0 ? (f.stop + 1) % SL.length : f.next].name}`;
  document.getElementById('pov-tray').classList.add('hidden');
}
function povFrame(dt, T) {
  if (!POV.okRun) { const n = performance.now(); POV.runF = (POV.runF || 0) + 1; if (!POV.runT0) POV.runT0 = n; if (n - POV.runT0 > 8000 && POV.runF > 10) { POV.okRun = true; try { localStorage.removeItem('dj3dTry'); } catch (e) {} } }   // 3D 順利畫了 8 秒：擦掉記號
  if (POV.a && POV.a.kind === 'cust' && !povAlive(POV.a)) walkStart(POV.a); // 跟著的客人走了：換玩家帶他散步
  if (!POV.a || !povAlive(POV.a)) {
    // 客人走出畫面後自動換人：優先看正在等餐的客人，沒有就看服務生
    const was = POV.a && POV.a.kind === 'cust';
    const next = RT.customers.find(c => c.state === 'wait') || povList('cust')[0] || RT.waiters[0];
    if (!next) { exitPOV(); return; }
    setPovActor(next);
    if (was) toast(`客人離開了，改看${actorName(next)}`);
  }
  const w = POV.a;
  if (POV.sig !== staticSig()) { d3mark('蓋場景'); const t0 = performance.now(); DEFER.on = !POV.warmed; try { buildStatic(); } finally { DEFER.on = false; } d3('蓋場景完成', Math.round(performance.now() - t0) + 'ms'); }
  if (w.kind === 'tram') { tramPovCamera(w, dt, T); return; }
  if (w.kind === 'walk') { walkFrame(w, dt, T); return; }
  // 視線方向：走路時看前進方向，停下時看他正在面對的方向；轉頭平滑處理避免暈
  const dx = w.x - POV.last.x, dz = w.y - POV.last.y;
  let target = POV.yaw;
  if (Math.hypot(dx, dz) > 1e-4) target = Math.atan2(-dx, -dz);
  else if (w.state === 'idle') {
    // 待命時看向最近一位等餐的客人，沒有就看用餐區中央
    const cs = RT.customers.filter(c => c.state === 'wait');
    let tx = W / 2, tz = (H + 3) / 2, best = Infinity;
    cs.forEach(c => { const d = Math.hypot(c.x - w.x, c.y - w.y); if (d < best) { best = d; tx = c.x + 0.5; tz = c.y + 0.5; } });
    target = Math.atan2(-(tx - w.x - 0.5), -(tz - w.y - 0.5));
  } else { const f = facingVec(w); target = Math.atan2(-f.x, -f.z); }
  POV.last = { x: w.x, y: w.y };
  let diff = target - POV.yaw;
  diff = Math.atan2(Math.sin(diff), Math.cos(diff));
  POV.yaw += diff * Math.min(1, dt * 5);
  const bob = w.moving ? Math.sin(T * 11) * 0.03 : 0;
  const o = shopOff();
  POV.cam.position.set(o.x + w.x + 0.5, (w.sit ? EYE + 0.15 : EYE) + bob, o.z + w.y + 0.5);
  // 在設備前拿餐、開火時低頭看檯面，其他時候平視
  const atCounter = w.state === 'pickup' || w.state === 'work';
  POV.pitch += ((atCounter ? -0.55 : -0.14) - POV.pitch) * Math.min(1, dt * 4);
  povLook(dt);

  povScenery(T);

  // 畫面資訊：誰的視角、正在做什麼；下方托盤＝服務生端的餐，或客人已經送到的餐
  povHud(w);
}
// ---------- 遠景：觀音山、大屯山系與台北天際線 ----------
// 圓筒貼圖從內側看，永遠跟著鏡頭移動（所以看起來無限遠），放在另一個場景先畫，主場景再疊上去。
const HORIZON_R = 50, HORIZON_DOWN = 2.5, HORIZON_UP = 14.5;
// 半徑、往下延伸到眼睛以下 2.5 公尺、往上到 17 公尺（約仰角 19°）
function buildHorizon() {
  // 四層由遠到近：大屯山系、觀音山、林口台地、近處的綠帶；台北方向是淡淡的城市天際線
  const W = touch() ? 2048 : 4096, h = 512, cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.width = W; cv.height = h;
  const HZ = h * HORIZON_UP / (HORIZON_UP + HORIZON_DOWN), px = deg => Math.tan(deg * Math.PI / 180) * HORIZON_R / (HORIZON_UP + HORIZON_DOWN) * h, wr = d => { d = Math.abs(d) % 1; return Math.min(d, 1 - d); };
  const nz = (u, f, s) => { let v = 0, a = 1, t = 0; for (let o = 0; o < 5; o++) { const n = f << o, x = u * n, i = Math.floor(x), q = x - i, e = q * q * (3 - 2 * q); v += a * (hash3(i % n, s + o, 5) * (1 - e) + hash3((i + 1) % n, s + o, 5) * e); t += a; a *= 0.5; } return v / t; };
  const peak = (u, c, w, p) => Math.pow(Math.max(0, 1 - wr(u - c) / w), p);
  const layer = (f, c0, c1, tex) => { for (let x = 0; x < W; x++) { const u = x / W, y = px(f(u)); if (y < 1) continue; const q = g.createLinearGradient(0, HZ - y, 0, HZ + 30); q.addColorStop(0, c0); q.addColorStop(1, c1); g.fillStyle = q; g.fillRect(x, HZ - y, 1.2, y + 60); if (tex) { const k = nz(u, 24, 9 + tex); g.fillStyle = k > 0.5 ? `rgba(255,255,255,${(k - 0.5) * 0.2})` : `rgba(16,44,60,${(0.5 - k) * 0.3})`; g.fillRect(x, HZ - y + 1, 1.2, y); } } };
  layer(u => 1 + peak(u, 0.552, 0.17, 1.1) * (3.6 + nz(u, 22, 1) * 2.6) + peak(u, 0.44, 0.1, 1.2) * 2.4 + nz(u, 14, 2) * 1.2, '#93aec6', '#c4d6e0', 1);
  layer(u => peak(u, 0.734, 0.085, 1.15) * (6.4 + nz(u, 40, 3) * 2.2) + peak(u, 0.69, 0.05, 1.2) * 2.6 + peak(u, 0.785, 0.06, 1.3) * 2.8, '#5f8c94', '#a9c6c8', 2);
  layer(u => (peak(u, 0.86, 0.14, 0.8) + peak(u, 0.0, 0.12, 0.8)) * 2.2 + nz(u, 26, 4) * 0.8 + 0.2, '#6e9a92', '#b2cbc6', 3);
  { const R = i => hash3(i, 7, 7); for (let i = 0; i < 520; i++) { const u = (0.12 + R(i) * 0.36) % 1, w = 4 + R(i + 900) * 13, y = px(0.5 + Math.pow(R(i + 300), 2.4) * 2.3 * (1 - wr(u - 0.29) * 3)); g.fillStyle = `rgba(${132 + R(i + 50) * 40},${156 + R(i + 60) * 30},${176 + R(i + 70) * 24},.8)`; g.fillRect(u * W, HZ - y, w * W / 4096, y + 20); }
    const x = 0.291 * W, k = W / 4096; g.fillStyle = '#7f9fae'; for (let i = 0; i < 8; i++) { const y = px(1.3 + i * 0.42), t = px(1.3 + (i + 1) * 0.42); g.beginPath(); g.moveTo(x - 7 * k, HZ - y); g.lineTo(x + 7 * k, HZ - y); g.lineTo(x + 10 * k, HZ - t); g.lineTo(x - 10 * k, HZ - t); g.fill(); } g.fillRect(x - 11 * k, HZ - px(1.3), 22 * k, px(1.3)); g.fillRect(x - 5 * k, HZ - px(5.05), 10 * k, px(0.4)); g.fillRect(x - 1.5 * k, HZ - px(5.9), 3 * k, px(0.9)); }
  layer(u => 0.35 + nz(u, 90, 6) * 0.75, '#7fa583', '#b9cfb8', 0);
  { const q = g.createLinearGradient(0, HZ - 6, 0, h); q.addColorStop(0, 'rgba(0,0,0,1)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.globalCompositeOperation = 'destination-in'; g.fillStyle = q; g.fillRect(0, 0, W, h); }
  const tex = new THREE.CanvasTexture(cv); tex.wrapS = THREE.RepeatWrapping; tex.anisotropy = 4;
  POV.horizon = new THREE.Mesh(new THREE.CylinderGeometry(HORIZON_R, HORIZON_R, HORIZON_DOWN + HORIZON_UP, 96, 1, true), new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, transparent: true, depthWrite: false, fog: false })); POV.bgScene.add(POV.horizon);
}
// 飛高了：地面在遠處化進霧裡的那條線會往下掉，遠山跟著放低，中間才不會空一截
const airDrop = r => { const h = POV.cam.position.y - 3; return h > 0 ? r * h / (POV.fogFar || 85) * 0.7 : 0; };
function povHorizon(dk) {
  const m = POV.horizon;
  if (!m) return;
  const p = POV.cam.position;
  m.position.set(p.x, p.y + (HORIZON_UP - HORIZON_DOWN) / 2 - airDrop(HORIZON_R), p.z);
  m.material.color.copy(SKYC.h).lerp(SKYC.t.set('#ffffff'), 0.55).multiplyScalar(1 - 0.72 * dk); // 晚上變成暗暗的山影
}
function povScenery(T) {
  // 天色跟著遊戲時鐘變化
  const dk = darkness();
  sceneFrame(T); if (typeof lzUpdateDynamic3D === 'function') lzUpdateDynamic3D(T); tilesFrame(T); forestFrame(T); atmosFrame(T); lifeFrame(T); crowdFrame(T); petFrame(); toroFrame(T); lampFrame(T); wireFrame(T); arvFrame(T); neoFrame(T); insFrame(T); ledFrame(T); KNB.t.value = T % 3600; auroraFrame(T); glowFrame(T); shadeFrame(); rainFrame(T);
  povHorizon(dk); fujiFrame(dk, T);
  (POV.worldAnims || []).forEach(f => f(T)); (POV.anims || []).forEach(f => f(T));
  deer3DUpdate(T);
  parkKoi3D(T); schoolClock3D();
  // 每台車在整條路上每 60 格出現一次；3D 只放離鏡頭最近的兩個位置（再遠就在霧裡），開出地圖兩端就收起來
  const camX = POV.cam.position.x;
  ROAD_CARS.forEach((rc, i) => {
    const L = CAR_TYPES[rc[0]].L, xs = roadCarXs(rc, T).filter(x => x >= ROAD_X0 && x + L <= roadX1()).sort((a, b) => Math.abs(a + L / 2 - camX) - Math.abs(b + L / 2 - camX));
    POV.cars[i].forEach((m, j) => { m.visible = j < xs.length && !(rc[5] && (GFX.cur.key === 'min' || TRIM.n)); if (m.visible) m.position.set(xs[j] + L / 2, 0, H + rc[1] + 0.45); });
  });
  let trNew = 0; (POV.trams || []).forEach((q, k) => {
    if (!q.length && !(POV.a && POV.a.kind === 'tram' && POV.a.k === k)) {   // 還沒蓋的電車：開到附近才蓋，一幀最多一台（先蓋兩台，著色器才能先編好）
      const c = tramCars(k)[0], p = POV.cam.position; if (trNew || (Math.hypot(c.x - p.x, c.y - p.z) > (POV.fogFar || 60) + 18 && k !== 1 && k !== 2)) return; trNew = 1;
    }
    const meshes = povTramSet(k); tramCars(k).forEach((car, j) => {
    const m = meshes[j]; if (!m) return;
    m.visible = !drvBehind(k) && !((j === 0 || SAL.on) && POV.a && POV.a.kind === 'tram' && POV.a.k === k); // 自己坐的車頭換成駕駛室
    m.position.set(car.x, 0, car.y);
    m.rotation.y = Math.atan2(-car.uy, car.ux);
  }); });
  trxFrame(dk); POV.tramWin.color.set(dk > 0.4 ? '#ffe9a0' : '#bfe6ff');

  updateDynamic(T);
  povDraw();
  if (PHOTO.want) photo3D(povDraw);
}
// ---------- 著色器預熱 ----------
// 3D 有四十多組著色器，原本第一格才一次全部編譯，整個瀏覽器要卡很久（筆電十幾秒），
// 手機顯示卡一次卡太久會被系統收回 3D，就變白畫面。
// 改成場景蓋好後先把全部著色器丟給顯示卡「平行」編譯（KHR_parallel_shader_compile），
// 編譯中不畫主畫面、只顯示進度，每一格都很快回來，全部好了才開始畫。
const WARM = { on: false, ext: null, t0: 0, q: null };
// 走遠了才會第一次用到的材質（海邊的海豚、別區的樹和合併過的建築…）：進場後在背景一組一組送去編（warmLater），飛到那裡才不會當場停下來編。
// 只是幾個替身，不會畫出來；材質要一直留著，編好的著色器才不會被收走。
function warmExtra() {
  const L = [], add = (m, inst, ic) => { const g = new THREE.BoxGeometry(0.1, 0.1, 0.1), n = g.attributes.position.count; g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3)); const o = inst ? new THREE.InstancedMesh(g, m, 1) : new THREE.Mesh(g, m); if (inst) { o.setMatrixAt(0, new THREE.Matrix4()); if (ic) o.setColorAt(0, new THREE.Color(1, 1, 1)); } L.push(o); };
  const map = WARM.map || (WARM.map = canvasTex(4, 4, c => { c.fillStyle = '#fff'; c.fillRect(0, 0, 4, 4); })), D = THREE.DoubleSide, M = p => new THREE.MeshLambertMaterial(p);
  add(M({ map, vertexColors: true }), 1, 1); add(M({ vertexColors: true }), 1, 1); add(M({ map, side: D, alphaTest: 0.5 })); add(leafLight(M({ map, side: D, alphaTest: 0.45 })), 1, 1); add(M({ vertexColors: true, side: D }), 1);
  add(matTone(M({ side: D })), 1, 1); add(leafyMat(M({}), 26, 0.3), 1, 1); { const m = M({ vertexColors: true, side: D }); m.userData.wind = 2; add(leafyMat(leafLight(m), 16, 0.12), 1); } add(umMat()); add(new THREE.MeshBasicMaterial({ map, transparent: true, fog: false }), 1, 1); add(new THREE.MeshBasicMaterial({ map, transparent: true }), 1);
  return (WARM.keep = L);
}
function warmHidden() {                                  // 現在看不到、但馬上會用到的：水面、天空這類自訂材質和風景動物，跟著進場一起編
  const L = [], seen = new Set(); if (LIFE.g) LIFE.g.traverse(o => { if (o.isInstancedMesh) L.push(o); });
  POV.scene.traverse(o => { const m = o.material; if (m && m.isShaderMaterial && !seen.has(m)) { seen.add(m); L.push(o); } }); return L;
}
// 進場後每隔幾格送一組給顯示卡在背景編，不等結果。真的有東西要用到那一組時，才去問它的參數表（那時早就編好了）
function warmLater() {
  const B = WARM.bg; if (!B || ++WARM.bn < 60 || WARM.bn % 5) return; if (!B.length) { WARM.bg = null; return; }
  const R = POV.renderer, gl = R.getContext(), chk = R.debug.checkShaderErrors, ask = gl.getProgramParameter, had = new Set(R.info.programs);
  try {
    const { sc, lights, o, m } = B.shift(), ts = new THREE.Scene(); ts.fog = sc.fog; lights.forEach(l => ts.add(l.clone())); ts.add(warmProxy(o, m)); R.debug.checkShaderErrors = false;
    try { gl.getProgramParameter = (p, k) => k === 0x8B86 ? 0 : ask.call(gl, p, k); R.compile(ts, POV.cam); } finally { delete gl.getProgramParameter; R.debug.checkShaderErrors = chk; }
    R.info.programs.forEach(p => { if (had.has(p)) return; const own = p.getUniforms, u = own(); p.getUniforms = () => { p.getUniforms = own; const f = new u.constructor(gl, p.program); u.seq = f.seq; u.map = f.map; return u; }; });
  } catch (e) { WARM.bg = null; console.warn('背景編譯先關掉', e); }
}
function povWarmStart() {
  const R = POV.renderer, gl = R.getContext();
  WARM.ext = gl.getExtension('KHR_parallel_shader_compile');
  // 每個場景另做一個空場景，放同樣的燈和霧；每種材質（加上物件種類）做一個共用幾何與材質的替身，之後每格編譯幾個
  const q = [];
  [POV.scene, POV.bgScene].forEach(sc => {
    if (!sc) return; const lights = [], seen = new Set();
    sc.traverse(o => { if (o.isLight) lights.push(o); });
    sc.traverseVisible(o => {                            // 只先編看得到的（遠處看不到的之後用到才編）
      if (!o.material || !o.geometry) return;
      [].concat(o.material).forEach(m => {
        if (!m) return; const k = m.uuid + (o.isInstancedMesh ? 'I' : o.isPoints ? 'P' : o.isLine ? 'L' : o.isSprite ? 'S' : 'M');
        if (seen.has(k)) return; seen.add(k); q.push({ sc, lights, o, m });
      });
    });
    if (sc === POV.scene) try { warmHidden().forEach(o => q.push({ sc, lights, o, m: o.material })); WARM.bn = 0; WARM.bg = WARM.ext ? warmExtra().map(o => ({ sc, lights, o, m: o.material })) : null; } catch (e) { console.warn('預先編譯略過', e); }
  });
  WARM.q = q; WARM.n = q.length; WARM.i = 0; WARM.on = q.length > 0; WARM.t0 = performance.now(); WARM.pc = 0;
  d3('著色器預熱開始', { n: q.length, par: !!WARM.ext });
  document.getElementById('pov-warm').classList.toggle('hidden', !WARM.on);
}
function warmProxy(o, m) {
  if (o.isInstancedMesh) { const p = new THREE.InstancedMesh(o.geometry, m, 1); p.instanceMatrix = o.instanceMatrix; if (o.instanceColor) p.instanceColor = o.instanceColor; return p; }
  if (o.isSprite) return new THREE.Sprite(m);
  if (o.isPoints) return new THREE.Points(o.geometry, m);
  if (o.isLineSegments) return new THREE.LineSegments(o.geometry, m);
  if (o.isLine) return new THREE.Line(o.geometry, m);
  return new THREE.Mesh(o.geometry, m);
}
// three.js 每編一組就會馬上問「有哪些參數」，這一問會等到那組編完，等於排隊一組一組編。
// 這裡先回答 0 個、讓全部一起編；都編好之後再把參數表補上（warmFix）。
function warmSend(R, gl, ts, m) {
  if (!WARM.ext || WARM.slow) return R.compile(ts, POV.cam);
  const ask = gl.getProgramParameter; WARM.raw = WARM.raw || new Set(); WARM.mats = WARM.mats || new Set(); WARM.mats.add(m);
  try { gl.getProgramParameter = function (p, k) { if (k === 0x8B86) { WARM.raw.add(p); return 0; } return ask.call(gl, p, k); }; R.compile(ts, POV.cam); } finally { delete gl.getProgramParameter; }
}
function warmFix(R, gl, ms) {                             // 補參數表；一次最多做 ms 毫秒，全部補完回 true
  if (!WARM.raw) return true; const t = performance.now(); let C = null;
  for (const p of R.info.programs) {
    if (!WARM.raw.has(p.program)) continue; if (performance.now() - t > ms) return false;
    const u = p.getUniforms(); C = u.constructor; const f = new C(gl, p.program); u.seq = f.seq; u.map = f.map; WARM.raw.delete(p.program);
  }
  WARM.mats.forEach(m => { const q = R.properties.get(m), pr = q && q.currentProgram; if (!pr || !q.uniforms) return; const u = pr.getUniforms(); q.uniformsList = u.constructor.seqWithValue(u.seq, q.uniforms); });
  WARM.raw = WARM.mats = null; return true;
}
function povWarmBusy() {                                 // 還在準備就回 true（這一格不畫主畫面）
  const R = POV.renderer, gl = R.getContext(), t = performance.now();
  if (WARM.i < WARM.n) {                                 // 每格編譯幾組，花太久就下一格少編一點
    const chk = R.debug.checkShaderErrors; if (WARM.ext) R.debug.checkShaderErrors = false;   // 有平行編譯：只送出、不等它編好
    let n = 0;
    try {
      while (WARM.i < WARM.n && (n === 0 || performance.now() - t < 30)) {   // 每格最多花 30 毫秒；已經編過的材質很快，一格可以過很多個
        const { sc, lights, o, m } = WARM.q[WARM.i++], ts = new THREE.Scene(); ts.fog = sc.fog;
        if (D3.cur) d3mark(`編譯 ${WARM.i}/${WARM.n} ${m.type} ${o.name || o.parent && o.parent.name || ''} 已有 ${R.info.programs.length} 組`);
        lights.forEach(l => ts.add(l.clone())); ts.add(warmProxy(o, m)); warmSend(R, gl, ts, m); n++;
      }
    } catch (e) { console.error(e); d3('預熱出錯', String(e.message)); WARM.i = WARM.n; }
    R.debug.checkShaderErrors = chk;
  }
  const painted = deferPaint(WARM.i < WARM.n ? 8 : 24);
  let done = WARM.i, total = WARM.n;
  if (WARM.ext && WARM.i >= WARM.n) {                    // 送完了：等顯示卡把每一組都編好
    const P = R.info.programs, K = WARM.ext.COMPLETION_STATUS_KHR; let ok = 0;
    P.forEach(p => { if (!p.program || gl.getProgramParameter(p.program, K)) ok++; });
    done = WARM.n + ok; total = WARM.n + P.length;
    if (ok >= P.length && painted && warmFix(R, gl, 20)) WARM.i = WARM.n + 1;
  }
  const pc = Math.floor(done / Math.max(1, total) * 4); if (pc > WARM.pc) { WARM.pc = pc; d3('預熱 ' + pc * 25 + '%', { prog: R.info.programs.length, geo: R.info.memory.geometries, tex: R.info.memory.textures }); }
  warmBar(WARM_PRE + (1 - WARM_PRE) * done / Math.max(1, total));
  if ((WARM.i > WARM.n || !WARM.ext && WARM.i >= WARM.n) || performance.now() - WARM.t0 > 60000) {
    warmFix(R, gl, 1e9); deferPaint(1e9);
    WARM.on = false; WARM.q = null; document.getElementById('pov-warm').classList.add('hidden');
    d3('預熱完成', { ms: Math.round(performance.now() - WARM.t0), prog: R.info.programs.length }); d3mark('畫第一格'); return false;
  }
  return true;
}
function povDraw() {
  if (!POV.warmed) { POV.warmed = true; povWarmStart(); }
  if (WARM.on && povWarmBusy()) return;
  warmLater();
  if (DEFER.q.length) deferPaint(1e9);
  // 先清成天空色、畫遠景，再把主場景疊上去（主場景不再清畫面）
  const R = POV.renderer, sky = POV.scene.background;
  // 診斷模式的前兩格：每一段畫完都等顯示卡做完，被收回時就知道是哪一段
  const st = D3.on && D3.cur && D3.drew < 2, gl = st && R.getContext(), fin = n => { if (st) { gl.finish(); d3mark(n); } };
  fin('開始畫第 ' + (D3.drew + 1) + ' 格'); R.autoClear = false; R.setClearColor(sky); fogBgFrame(R); fin('霧的遠景圖'); R.clear();
  if (POV.bgScene) R.render(POV.bgScene, POV.cam); fin('遠景');
  R.clearDepth();
  POV.scene.background = null; R.render(POV.scene, POV.cam); POV.scene.background = sky; fin('主場景');
  d3afterDraw();
}
function povHud(w) {
  const lbl = document.getElementById('pov-label');
  const busy = document.getElementById('pov-busy');
  if (!lbl || !busy) return;
  if (typeof DRONE !== 'undefined' && DRONE.on) {
    lbl.textContent = '🚁 蘆洲空拍機';
    busy.textContent = DRONE.auto ? '自動導覽中（操作方向鍵接手）' : '自由飛行中';
  } else {
    lbl.textContent = '🚶 蘆洲街景散步';
    busy.textContent = (typeof lzNearestSpotText === 'function') ? lzNearestSpotText(w.x, w.y) : '蘆洲市區';
  }
}
