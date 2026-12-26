'use strict';
// ===== 蘆洲區 3D 觀光地圖核心設定與《豆漿大亨》引擎相容層 =====
// 完整沿用《豆漿大亨》Three.js 3D 引擎、天空光影、水面著色器、空拍機、第一人稱散步、方塊路人與 3D 車流；
// 移除所有豆漿店經營玩法（金幣、點餐、營收、員工、任務、存檔、小遊戲）。

const LZ_SCALE = 1.45;
const MAP = { x0: -340, x1: 340, y0: -260, y1: 350 };
const H = 8, W = 10, CUR = 'soy';
let FLAT = false;
const SCENERY = [];
const ROAD_CARS = [];
const ROAD_X0 = -240, CAR_GAP = 60, roadX1 = () => MAP.x1;

// 精簡狀態（僅保留時鐘、天氣、畫質設定；零經營資料）
const S = {
  clock: 10.5 * 60, // 白天 10:30 / 夕陽 17:45 / 夜市 20:45
  gfx: 'auto',
  weather: 'clear',
  season: 'spring',
  timeMode: 'day',
  sound: false,
  shops: { soy: { shopLv: 1 } },
};
const RT = { waiters: [], cooks: [], customers: [], seats: [], trams: [] };
const SHOP_DEFS = { soy: { ox: 0, oy: 0, name: '正大永和豆漿', levels: [{ W: 10 }] } };
const PRODUCTS = [], TABLE_SLOTS = [], PMAP = {}, ICON_URL = {};

function lzLatLngToXZ(lat, lng) {
  const o = LUZHOU_GEO.origin;
  const x = (lng - o.lng) * o.mPerLng * o.scale * LZ_SCALE;
  const z = -(lat - o.lat) * o.mPerLat * o.scale * LZ_SCALE;
  return [x, z];
}
function lzPt(p) { return [p[0] * LZ_SCALE, p[1] * LZ_SCALE]; }

function darkness() {
  const t = (S.clock / 60) % 24;
  if (t >= 7 && t < 17) return 0;
  if (t >= 17 && t < 19.5) return (t - 17) / 2.5;
  if (t >= 4.5 && t < 7) return 1 - (t - 4.5) / 2.5;
  return 1;
}
function hourNow() { return Math.floor((S.clock / 60) % 24); }
function hash3(a, b, c) { return Math.abs(Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453) % 1; }
function gameNow() { return performance.now(); }
function ownedShops() { return []; }
function withShop(id, fn) { return fn(); }
function special() { return ''; }
function fundSig() { return ''; }
function fund3D() {}
function iso(x, y) { return { x: (x - y) * 20, y: (x + y) * 10 }; }
function shade(hex, d) {
  const n = parseInt(String(hex || '#888888').replace('#', ''), 16);
  const f = v => Math.max(0, Math.min(255, v + d));
  return '#' + ((1 << 24) | (f(n >> 16) << 16) | (f((n >> 8) & 255) << 8) | f(n & 255)).toString(16).slice(1);
}

function toast(msg, ms = 2600) {
  const box = document.getElementById('toasts');
  if (!box) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  box.appendChild(el);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 350); }, ms);
}

// 3D 畫面縮放（滾輪縮放，沿用《豆漿大亨》zoom3 邏輯）
const ZOOM3 = { z: 1, min: 0.65, max: 2.6 };
function zoom3Init(canvas) {
  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    ZOOM3.z = Math.max(ZOOM3.min, Math.min(ZOOM3.max, ZOOM3.z * (e.deltaY > 0 ? 0.92 : 1.08)));
    zoom3Apply();
  }, { passive: false });
}
function zoom3Set(v) { ZOOM3.z = Math.max(ZOOM3.min, Math.min(ZOOM3.max, v)); zoom3Apply(); }
function zoom3Reset() { zoom3Set(1); }
function zoom3Frame() { zoom3Apply(); }
function touch() { return !!(window.matchMedia && matchMedia('(pointer: coarse)').matches); }
function strollStop() {}
function strollCap(o) {
  const el = document.getElementById('stroll-cap');
  if (!el) return;
  if (!o) { el.classList.remove('on'); return; }
  el.textContent = o.fullName || o.name || '';
  el.classList.add('on');
}
function zoom3Apply() {
  if (!POV.cam) return;
  const baseFov = (typeof DRONE !== 'undefined' && DRONE.on) ? 54 : 68;
  POV.cam.fov = Math.max(22, Math.min(84, (baseFov + (POV.cam.aspect < 1 ? 10 : 0)) / ZOOM3.z));   // 直式手機視野放寬一點
  POV.cam.updateProjectionMatrix();
}

// =====《豆漿大亨》原版 3D 車款定義（含正大永和豆漿輕型廂型外送車、公車、小車、小貨車）=====
const CALM = matchMedia('(prefers-reduced-motion: reduce)');   // 系統設了「減少動態效果」：走路鏡頭不晃
const CAR_GLASS = '#26303c', CAR_TRIM = '#3a3d42';
const CAR_TYPES = {
  van: {
    L: 1.5, body: '#f7f4ec', roof: '#f7f4ec', roofZ: 30, beltZ: 14.6, hz: 1.12, belt: [9.4, 11.2, '#d7261e'], label: '正大永和豆漿', cargo: [0, 0.58],
    prof: [[0, 4], [0, 23.2], [0.03, 24.2], [1.16, 24.2], [1.2, 23.6], [1.36, 15.4], [1.45, 14.6], [1.5, 13], [1.5, 4]],
    glass: [1.2], wins: [[[0.62, 14.8], [0.62, 22.6], [0.86, 22.6], [0.86, 14.8]], [[0.91, 14.8], [0.91, 22.6], [1.15, 22.6], [1.31, 14.8]]],
    pillars: [[0.86, 0.91]], wheels: [0.27, 1.22], hub: '#d8dcdf',
  },
  kei: {
    L: 1.45, body: '#8fd0bd', roof: '#5d666e', roofZ: 21.2, beltZ: 15.3, belt: null, hz: 1.2,
    prof: [[0, 4], [0, 13], [0.01, 13.4], [0.04, 21.4], [0.1, 22.4], [1.02, 22.4], [1.08, 21.8], [1.26, 15.4], [1.38, 14.6], [1.44, 13.8], [1.45, 12.6], [1.45, 4]],
    glass: [0.01, 1.08], wins: [[[0.12, 15.5], [0.12, 21.2], [0.52, 21.2], [0.52, 15.5]], [[0.58, 15.5], [0.58, 21.2], [1.02, 21.2], [1.23, 15.6]]],
    pillars: [[0.52, 0.58]], wheels: [0.27, 1.18], hub: '#e9ecee',
  },
  truck: {
    L: 1.5, body: '#8fb9de', roof: '#8fb9de', roofZ: 30, beltZ: 15, belt: null, hz: 1.12, bed: [0.02, 0.86, 14.2], bedFloor: 10.2,
    prof: [[0, 4], [0, 14.2], [0.88, 14.2], [0.9, 23.2], [0.93, 23.8], [1.26, 23.8], [1.3, 23.2], [1.43, 16], [1.48, 15], [1.5, 13.4], [1.5, 4]],
    glass: [1.3], wins: [[[0.98, 15.2], [0.98, 22.6], [1.25, 22.6], [1.39, 15.2]]],
    pillars: [[0.88, 0.98]], wheels: [0.3, 1.22], hub: '#cfd3d6',
  },
  kei2: {
    L: 1.3, body: '#f3a8a0', roof: '#fbfaf5', roofZ: 20.4, beltZ: 15.8, belt: null, hz: 1.26, bevel: 0.05,
    prof: [[0, 4], [0, 12.6], [0.01, 13.2], [0.04, 19.4], [0.12, 21.2], [0.22, 21.8], [0.78, 21.8], [0.96, 16.4], [1.16, 15.2], [1.27, 14.4], [1.3, 13], [1.3, 4]],
    glass: [0.01, 0.78], wins: [[[0.13, 16], [0.15, 20.4], [0.46, 20.6], [0.46, 16]], [[0.52, 16], [0.52, 20.6], [0.77, 20.6], [0.93, 16.2]]],
    pillars: [[0.46, 0.52]], wheels: [0.24, 1.06], hub: '#e9ecee',
  },
};
function carStretch(K, ku, kz, hz) {
  const u = v => v * ku, z = v => 4 + (v - 4) * kz, uz = ([a, b]) => [u(a), z(b)];
  return { ...K, L: u(K.L), prof: K.prof.map(uz), glass: K.glass.map(u), wins: K.wins.map(w => w.map(uz)), pillars: K.pillars.map(p => p.map(u)), wheels: K.wheels.map(u), hz: K.hz * hz,
    roofZ: K.roofZ < 30 || kz > 1 ? z(K.roofZ) : K.roofZ, beltZ: z(K.beltZ), belt: K.belt && [z(K.belt[0]), z(K.belt[1]), K.belt[2]], cargo: K.cargo && K.cargo.map(u), bed: K.bed && [u(K.bed[0]), u(K.bed[1]), K.bed[2]] };
}
const busType = col => carStretch({ L: 3, body: '#f8f3e4', roof: '#ffffff', roofZ: 31, beltZ: 16.4, belt: [9, 13, col], hz: 1.1,
  prof: [[0, 4], [0, 30], [0.05, 32], [2.88, 32], [2.96, 30], [3, 16], [3, 4]], glass: [2.88, 2.96],
  wins: [[0.1, 0.62], [0.68, 1.2], [1.26, 1.78], [1.84, 2.32]].map(([a, b]) => [[a, 17], [a, 28.5], [b, 28.5], [b, 17]]).concat([[[2.4, 17], [2.4, 28.5], [2.86, 28.5], [2.9, 17]]]),
  pillars: [[0.62, 0.68], [1.2, 1.26], [1.78, 1.84], [2.32, 2.4]], wheels: [0.55, 2.42], hub: '#d8dcdf' }, 1.4, 1.22, 1.3);
['van', 'kei', 'kei2', 'truck'].forEach(k => { CAR_TYPES[k] = carStretch(CAR_TYPES[k], 1.22, 1, 1.35); });
CAR_TYPES.bus = busType('#d2452b'); CAR_TYPES.bus2 = busType('#2f7d8f');
Object.assign(CAR_TYPES, {
  kei3: { ...CAR_TYPES.kei, body: '#f2c45c', roof: '#fbfaf5' },
  kei4: { ...CAR_TYPES.kei2, body: '#7fa9d8' },
  truck2: { ...CAR_TYPES.truck, body: '#f4f1e8', roof: '#f4f1e8' },
  kei5: { ...CAR_TYPES.kei, body: '#b9a3d6', roof: '#4d5560' },
});

// 《豆漿大亨》日本限定／經營系統的乾淨空函式墊片
const JB = { A: [9999, 9999, 9999, 9999] };
const GZ = { cx: 9999 };
const KNB = { t: { value: 0 } };
const SAL = { on: false }, CAB = { g: null };
const TRAMS = [], TRAM_LINES = [], TRAM_LIVERY = [], THRU_K0 = 99;
const TPL = { roof: '#f4b223', fascia: '#e0409a', under: '#2f63b8', ridge: '#ffd75e', red: '#c8402f', pillar: '#9e2b20', white: '#f4f1ea' };
const OCT_A = i => i * Math.PI / 4 + Math.PI / 8;
const TEMPLE_P = 26;
const FUAN_ROOF = '#e0702a';

// ===== 原版《豆漿大亨》視覺／生態／植栽模組相容轉接層（不重造輪子，直接餵入蘆洲座標）=====
const KM3 = {};
const RAIN = { w: { value: 0 }, u: { value: null }, on: false };
const RAIN_GLSL = '';
const v3n = ([x, y, z]) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
const gzIn = () => false;
const FUND = [], SCENE_LAMPS = [], GZ_LAMPS = [], GZ_YUKI = [], SEASON = null;
const fundHas = () => false;
const KWATER = [];
const PK_LAN = [];
const KB_TREES = [], IC_TREES = [], GZ_TREES = [];
// NAT 與原版樹木由 js/nature3d.js 提供
const JPMAT_CACHE = {};

// 原版《豆漿大亨》楓樹色盤（供原版 js/nature3d.js 使用）
const PIX_MAPLE = [
  { top: ['#9e2418', '#c63622', '#e0502c', '#f07238', '#f89a48'], bottom: ['#6a1812', '#8e2418', '#b43422', '#d24a2c', '#e66a38'] },
  { top: ['#8a5e14', '#b8821c', '#dca828', '#f0c83c', '#fae062'], bottom: ['#5e3e0c', '#825814', '#a8781c', '#c89a24', '#e0ba38'] },
  { top: ['#b02820', '#d4422a', '#ea6236', '#f48646', '#faa85c'], bottom: ['#781a14', '#9e2a1e', '#c23e28', '#dc5634', '#ec7644'] },
];
function jpMat(key, w, h, draw, rx = 1, ry = 1, opts = {}) {
  if (JPMAT_CACHE[key]) return JPMAT_CACHE[key];
  const tex = canvasTex(w, h, draw, true);
  if (rx !== 1 || ry !== 1) { tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(rx, ry); }
  return (JPMAT_CACHE[key] = new THREE.MeshLambertMaterial(Object.assign({ map: tex }, opts)));
}
function signPlane1(g, txt, x, y, z, w, h, rotY, bg, fg) {
  if (typeof signPlane === 'function') signPlane(g, txt, '', x, z, y, w, h, rotY, bg, fg);
}

// 僅保留蘆洲地圖確定不使用的日本專屬空函式（富士山、奈良鹿、電車、學校時鐘等）
function aWarm() {}
function buildFuji() {}
function buildSouth3D() {}
function buildKoto3D() {}
function buildJapan3D() {}
function fujiFrame() {}
function deerHearts3D() {}
function deer3DUpdate() {}
function tourists3D() {}
function schoolClock3D() {}
function toroFrame() {}
function auroraFrame() {}
function drvBehind() { return false; }
function cabActive() { return false; }
function tramCars() { return []; }
function tramLine() { return { name: '橘線捷運', point: () => ({ x: 0, y: 0, ux: 1, uy: 0 }) }; }
function tramFront() { return { s: 0 }; }
function tramNearStop() { return null; }
function roadCarXs() { return []; }
function jpFlush() {}
function hasDish3D() { return false; }
function sfx() {}
function bgmSet() {}
function wireFrame() {}
function arvFrame() {}
function insFrame() {}
function ledFrame() {}
function rainFrame() {}

const VOX_LEAF = [['#3d7a3e','#4f934a','#65ab58','#7dc268','#96d67a']];
function voxTreeCells(s = 1, v = 0) {
  const u = 0.11 * s, hz = u * 42, out = []; // 一個葉方塊：u 格寬、hz 像素高（看起來接近正方體）
  let seed = 7 + v * 131; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const add = (x, y, w, d, z, h, col, vis2d = true) => out.push({ x, y, w, d, z, h, col, vis2d });
  // 樹幹：根部外擴兩塊、主幹、一根往旁邊伸的分枝
  add(-0.1 * s, -0.1 * s, 0.2 * s, 0.2 * s, 0, 4 * s, '#8a5f39');
  add(-0.065 * s, -0.065 * s, 0.13 * s, 0.13 * s, 0, (v === 1 ? 34 : 28) * s, '#a5764a');
  add(0.05 * s, -0.03 * s, 0.14 * s, 0.06 * s, 22 * s, 4 * s, '#a5764a');
  // 樹冠：橢球（v=1 銀杏是由大到小疊三團）裡的格子，邊緣用亂數咬掉一些做出葉叢的凹凸
  const blobs = v === 1 ? [[0, 0, 34, 0.5, 14], [0, 0, 52, 0.4, 13], [0, 0, 68, 0.26, 11]] :[[0, 0, 46, 0.56, 21], [0.18, -0.12, 40, 0.3, 13], [-0.16, 0.16, 38, 0.3, 12]];
  const cells = new Map(), n = Math.ceil(0.7 * s / u);
  blobs.forEach(([bx, by, bz, R, Rz]) => {
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (let k = -n; k <= 2 * n; k++) {
      const wx = (i + 0.5) * u, wy = (j + 0.5) * u, wz = (k + 0.5) * hz;
      const d = ((wx - bx * s) / (R * s)) ** 2 + ((wy - by * s) / (R * s)) ** 2 + ((wz - bz * s) / (Rz * s)) ** 2;
      if (d < 1) cells.set(i + ',' + j + ',' + k, [i, j, k, d]);
    }
  });
  const kept = [...cells.values()].filter(([i, j, k, d]) => d < 0.72 || rnd() > (d - 0.72) * 2.6); // 外圈隨機缺塊
  const keptSet = new Set(kept.map(([i, j, k]) => i + ',' + j + ',' + k)); // 用咬完剩下的方塊判斷遮擋，缺口後面的方塊才會畫出來（不會看起來空心）
  const hid = ([i, j, k]) => keptSet.has((i + 1) + ',' + j + ',' + k) && keptSet.has(i + ',' + (j + 1) + ',' + k) && keptSet.has(i + ',' + j + ',' + (k + 1)); // 被前、右、上都蓋住，2D 看不到
  const list = kept.filter(q => !hid(q));
  let zmin = Infinity, zmax = -Infinity; list.forEach(([, , k]) => { zmin = Math.min(zmin, k); zmax = Math.max(zmax, k); });
  const pal = VOX_LEAF[v % VOX_LEAF.length], tone = t => pal[Math.max(0, Math.min(4, Math.floor(t * 4.2 + 0.4)))];
  list.sort((a, b) => (a[0] + a[1]) - (b[0] + b[1]) || a[2] - b[2]).forEach(([i, j, k]) => {
    const t = (k - zmin) / Math.max(1, zmax - zmin) - (i + j) * 0.04 + (rnd() - 0.5) * 0.35; // 越高、越左上越亮，加一點雜色
    let col = tone(t);
    if (v === 2 && k > zmin + 2 && rnd() < 0.14) col = rnd() < 0.6 ? '#f6a6c1' : '#fff3f6'; // 粉紅、白色小花
    add(i * u, j * u, u, u, k * hz, hz, col);
  });
  // 3D 才畫的內層方塊：2D 看不到的也全部補上（3D 可以從各個方向看）
  kept.filter(hid).forEach(([i, j, k]) => add(i * u, j * u, u, u, k * hz, hz, tone((k - zmin) / Math.max(1, zmax - zmin) - (i + j) * 0.04), false));
  return out;
}

const GOLD_ON = { value: 0 }, TOWN_FOG = { value: 0 };
function townAtmos() {}
// mirrorFrame 由原版 mirror.js 提供

function isPaved(x, z) { return lpAt(x, z) !== 4; }   // 只有草地會長草葉

function trxFrame() {}
function salFrame() {}
function cabFrame() {}
function drvFrame() {}

const STROLL = { on: false };
function strollFrame() {}
function deerNear() { return null; }
function walkActCheck() {}

function landZ() { return 0; }
function deerFeedCheck() {}
function spotCheck() {}
function jrCheck() {}
function walkActUpdate() {}

function dlvFrame() { return ''; }

const FT = { ok: true, miss: 0 };

function carProfZ(P, u) { for (let i = 0; i < P.length - 1; i++) { const [a, za] = P[i], [b, zb] = P[i + 1]; if (u >= a && u <= b && b > a) return za + (zb - za) * (u - a) / (b - a); } return 4; }
