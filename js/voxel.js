'use strict';
// ===== 方塊人：粉彩色系、豆豆眼、大頭短身 =====
// 由頭、身體、雙手、雙腿幾個等角方塊組成；頭的每一面是 8×8 像素格。轉向時真的看到另一面，不用另外畫背面。

let VOXEL = true;              // 人物畫風：true＝方塊人，false＝原本的圓頭人物（設定可切換）
const VP = 0.047, VZ = 2.0;    // 每一格像素：水平 0.047 格地磚、垂直 2.0 px（原本 0.055／2.35，縮小到 85%）

// 粉彩色盤
const VOX_SKINS = ['#f7d9c8', '#f1cdb4', '#f6e7a8', '#ffffff', '#e8b998', '#d9a27c'];
const VOX_HAIRS = ['#76dba8', '#a98be0', '#f0716c', '#f3a0bd', '#f2c94c', '#9a6a46', '#4a4a5a', '#6b4a3a', '#7cc4f0', '#ffb36b'];
const VOX_SHIRTS = ['#ffffff', '#f6e7a8', '#a98be0', '#9cc4e8', '#ffb3a7', '#b8e994', '#f3a0bd', '#76dba8', '#ffd59a', '#c9b8f0', '#f0716c', '#7cc4f0'];
const VOX_PANTS = ['#5a6b85', '#6f7e9a', '#8fb8de', '#ffffff', '#9a6a46', '#76dba8', '#a98be0', '#4a4a5a'];

// 頭部像素圖（8×8）：h 頭髮、s 皮膚、e 豆豆眼、m 嘴、d 眉毛
const VOX_TX = {
  front: {
    short: ['hhhhhhhh', 'hhhhhhhh', 'hsshhssh', 'ssssssss', 'ssessess', 'ssessess', 'ssssssss', 'ssssssss'],
    long: ['hhhhhhhh', 'hhhhhhhh', 'hsshhssh', 'hssssssh', 'hsessesh', 'hsessesh', 'hssssssh', 'hssssssh'],
    bob: ['hhhhhhhh', 'hhhhhhhh', 'hhhhhhhh', 'hssssssh', 'hsessesh', 'hsessesh', 'hssssssh', 'ssssssss'],
    bald: ['ssssssss', 'ssssssss', 'hssssssh', 'hssssssh', 'ssessess', 'ssessess', 'ssssssss', 'ssssssss'],
  },
  happy: {
    short: ['hhhhhhhh', 'hhhhhhhh', 'hsshhssh', 'ssssssss', 'ssessess', 'ssessess', 'sssmmsss', 'ssssssss'],
    long: ['hhhhhhhh', 'hhhhhhhh', 'hsshhssh', 'hssssssh', 'hsessesh', 'hsessesh', 'hssmmssh', 'hssssssh'],
    bob: ['hhhhhhhh', 'hhhhhhhh', 'hhhhhhhh', 'hssssssh', 'hsessesh', 'hsessesh', 'hssmmssh', 'ssssssss'],
    bald: ['ssssssss', 'ssssssss', 'hssssssh', 'hssssssh', 'ssessess', 'ssessess', 'sssmmsss', 'ssssssss'],
  },
  angry: {
    short: ['hhhhhhhh', 'hhhhhhhh', 'hsshhssh', 'sddssdds', 'ssssssss', 'ssessess', 'ssssssss', 'ssssssss'],
    long: ['hhhhhhhh', 'hhhhhhhh', 'hsshhssh', 'hddssddh', 'hssssssh', 'hsessesh', 'hssssssh', 'hssssssh'],
    bob: ['hhhhhhhh', 'hhhhhhhh', 'hhhhhhhh', 'hddssddh', 'hssssssh', 'hsessesh', 'hssssssh', 'ssssssss'],
    bald: ['ssssssss', 'ssssssss', 'hssssssh', 'sddssdds', 'ssssssss', 'ssessess', 'ssssssss', 'ssssssss'],
  },
  back: {
    short: ['hhhhhhhh', 'hhhhhhhh', 'hhhhhhhh', 'hhhhhhhh', 'hhhhhhhh', 'hhhhhhhh', 'ssssssss', 'ssssssss'],
    long: ['hhhhhhhh', 'hhhhhhhh', 'hhhhhhhh', 'hhhhhhhh', 'hhhhhhhh', 'hhhhhhhh', 'hhhhhhhh', 'hhhhhhhh'],
    bob: ['hhhhhhhh', 'hhhhhhhh', 'hhhhhhhh', 'hhhhhhhh', 'hhhhhhhh', 'hhhhhhhh', 'hhhhhhhh', 'ssssssss'],
    bald: ['ssssssss', 'ssssssss', 'hhhhhhhh', 'hhhhhhhh', 'hhhhhhhh', 'ssssssss', 'ssssssss', 'ssssssss'],
  },
  side: {
    short: ['hhhhhhhh', 'hhhhhhhh', 'hhhhhsss', 'hhhhssss', 'hhhsssss', 'hhssssss', 'ssssssss', 'ssssssss'],
    long: ['hhhhhhhh', 'hhhhhhhh', 'hhhhhhss', 'hhhhhsss', 'hhhhhsss', 'hhhhhsss', 'hhhhhsss', 'hhhhhsss'],
    bob: ['hhhhhhhh', 'hhhhhhhh', 'hhhhhhhs', 'hhhhhhss', 'hhhhhsss', 'hhhhhsss', 'hhhhhsss', 'ssssssss'],
    bald: ['ssssssss', 'ssssssss', 'hhhhssss', 'hhhhssss', 'hhhsssss', 'ssssssss', 'ssssssss', 'ssssssss'],
  },
};
// 特色常客（原創角色）：每位的正面、背面、側面；開心／生氣由正面自動改出來
// H＝亮一階的頭髮（捲髮、髮線），m＝嘴，w＝白、c＝腮紅、k＝咖啡色（眼鏡、鬍子、膠帶）、r＝紅、G＝綠
const CELEB_TX = {
  perm: { // 蓬蓬捲髮、紅潤的臉頰
    front: ['hHhhHhhH', 'HhhHhhHh', 'hhHhhHhh', 'HssssssH', 'hsessesh', 'Hsessesh', 'hcssssch', 'sssmmsss'],
    back: ['hHhhHhhH', 'HhhHhhHh', 'hhHhhHhh', 'HhhHhhHh', 'hHhhHhhH', 'HhhHhhHh', 'hhHhhHhh', 'ssssssss'],
    side: ['hHhhHhhH', 'HhhHhhHh', 'hhHhhHhh', 'HhhHhhss', 'hHhhHsss', 'HhhHssss', 'hhHhssss', 'ssssssss'],
  },
  glasses: { // 灰髮、圓框眼鏡
    front: ['hhhhhhhh', 'hhhhHhhh', 'hssssssh', 'ssssssss', 'kkkkkkkk', 'kwxkkxwk', 'ssssssss', 'sssmmsss'],
    back: ['hhhhhhhh', 'hhhhhhhh', 'hhhhhhhh', 'hhhhhhhh', 'hhhhhhhh', 'ssssssss', 'ssssssss', 'ssssssss'],
    side: ['hhhhhhhh', 'hhhhhhhh', 'hhhhhsss', 'hhhhssss', 'hhhkkkkk', 'hhssssss', 'ssssssss', 'ssssssss'],
  },
  tache: { // 電車司機：八字鬍（帽子另外加）
    front: ['hhhhhhhh', 'hhhhhhhh', 'hssssssh', 'ssssssss', 'ssessess', 'ssessess', 'skkkkkks', 'sksmmsks'],
    back: ['hhhhhhhh', 'hhhhhhhh', 'hhhhhhhh', 'hhhhhhhh', 'hhhhhhhh', 'ssssssss', 'ssssssss', 'ssssssss'],
    side: ['hhhhhhhh', 'hhhhhhhh', 'hhhhhsss', 'hhhsssss', 'hhssssss', 'ssssssss', 'sssssskk', 'sssssssk'],
  },
  box: { // 紙箱機器人：紙箱挖兩個方眼睛、畫一張格子嘴，中間貼膠帶
    front: ['hhhkkhhh', 'hhhkkhhh', 'hxxhhxxh', 'hxwhhwxh', 'hxxhhxxh', 'hhhhhhhh', 'hxwxxwxh', 'hhhhhhhh'],
    back: ['hhhkkhhh', 'hhhkkhhh', 'hhhkkhhh', 'hhhkkhhh', 'hhhkkhhh', 'hhhkkhhh', 'hhhkkhhh', 'hhhkkhhh'],
    side: ['hhhhhhhh', 'hhhhhhhh', 'hhhhhhhh', 'hhhkkhhh', 'hhhkkhhh', 'hhhhhhhh', 'hhhhhhhh', 'hhhhhhhh'],
  },
  sprout: { // 豆芽小子：豆子色的連身帽，露出整張臉（頭頂的嫩芽另外加）
    front: ['hhhhhhhh', 'hhHHHHhh', 'hhsssshh', 'hssssssh', 'hsessesh', 'hsessesh', 'hcsmmsch', 'hhsssshh'],
    back: ['hhhhhhhh', 'hhhhhhhh', 'hhhhhhhh', 'hhhhhhhh', 'hhhhhhhh', 'hhhhhhhh', 'hhhhhhhh', 'hhhhhhhh'],
    side: ['hhhhhhhh', 'hhhhhhhH', 'hhhhhhhh', 'hhhhhhss', 'hhhhhhss', 'hhhhhhss', 'hhhhhhss', 'hhhhhhhh'],
  },
  fox: { // 祭典的白狐狸面具：紅色眼線和額頭花紋、黑鼻子（耳朵另外加）
    front: ['wwwwwwww', 'wwwrrwww', 'wwwrrwww', 'wxxwwxxw', 'wwwwwwww', 'rrwwwwrr', 'wwwxxwww', 'wwwwwwww'],
    back: ['hhhhhhhh', 'hhhhhhhh', 'rrrrrrrr', 'hhhrrhhh', 'hhhrrhhh', 'hhhhhhhh', 'hhhhhhhh', 'ssssssss'],
    side: ['hhhhhhww', 'hhhhhhww', 'rrrrrrww', 'hhhhhsww', 'hhhhssww', 'hhhsssww', 'hhssssww', 'ssssssww'],
  },
};
Object.entries(CELEB_TX).forEach(([st, t]) => {
  VOX_TX.front[st] = t.front; VOX_TX.back[st] = t.back; VOX_TX.side[st] = t.side;
  VOX_TX.happy[st] = t.front.slice(0, 7).concat(['ssmmmmss']);
  VOX_TX.angry[st] = t.front.slice(0, 3).concat(['sddssdds'], t.front.slice(4, 7), ['ssssssss']);
});
['box', 'fox'].forEach(st => { VOX_TX.happy[st] = VOX_TX.angry[st] = CELEB_TX[st].front; }); // 戴面具，表情看不到
VOX_TX.happy.sprout = CELEB_TX.sprout.front; VOX_TX.angry.sprout = CELEB_TX.sprout.front.slice(0, 3).concat(['hddssddh', 'hsessesh', 'hsessesh', 'hssssssh', 'hhsssshh']);
// 柔和明暗：側面只暗一點點，頂面亮一點
function vShade(col, face) { return face === 'L' ? col : face === 'R' ? shade(col, -16) : shade(col, 14); }
function voxColor(V, ch) { return ch === 's' ? V.skin : ch === 'h' ? V.hair : ch === 'H' ? shade(V.hair, 34) : ch === 'w' ? '#fbf7ee' : ch === 'c' ? '#f2a08f' : ch === 'k' ? '#7a5636' : ch === 'r' ? '#d7362b' : ch === 'G' ? '#6fb551' : '#1d1d24'; }
// 在方塊的某一面畫 8×8 像素格；face：'L'（+y 面）、'R'（+x 面）、'T'（頂面）
function voxFace(c, B, face, rows, V, flip) {
  const n = 8;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const col = vShade(voxColor(V, rows[j][flip ? n - 1 - i : i]), face);
    let q;
    if (face === 'L') {
      const x0 = B.x0 + (B.x1 - B.x0) * i / n, x1 = B.x0 + (B.x1 - B.x0) * (i + 1) / n, z1 = B.z + B.h * (1 - j / n), z0 = B.z + B.h * (1 - (j + 1) / n);
      q = [U(iso(x0, B.y1), z0), U(iso(x1, B.y1), z0), U(iso(x1, B.y1), z1), U(iso(x0, B.y1), z1)];
    } else if (face === 'R') {
      const y0 = B.y1 - (B.y1 - B.y0) * i / n, y1 = B.y1 - (B.y1 - B.y0) * (i + 1) / n, z1 = B.z + B.h * (1 - j / n), z0 = B.z + B.h * (1 - (j + 1) / n);
      q = [U(iso(B.x1, y0), z0), U(iso(B.x1, y1), z0), U(iso(B.x1, y1), z1), U(iso(B.x1, y0), z1)];
    } else {
      const x0 = B.x0 + (B.x1 - B.x0) * i / n, x1 = B.x0 + (B.x1 - B.x0) * (i + 1) / n, y0 = B.y0 + (B.y1 - B.y0) * j / n, y1 = B.y0 + (B.y1 - B.y0) * (j + 1) / n, z = B.z + B.h;
      q = [U(iso(x0, y0), z), U(iso(x1, y0), z), U(iso(x1, y1), z), U(iso(x0, y1), z)];
    }
    poly(c, q, col, col, 0.6);
  }
}
// 純色方塊，可分幾段顏色（例如袖子＋手）；bands 的高度單位是像素格
function voxBox(c, B, bands) {
  bands.forEach(([z0, z1, col]) => box(c, B.x0, B.y0, B.x1 - B.x0, B.y1 - B.y0, B.z + z0 * VZ * B.k, (z1 - z0) * VZ * B.k,
    { top: vShade(col, 'T'), left: vShade(col, 'L'), right: vShade(col, 'R'), stroke: null }));
}
// 只畫側面一圈（頭帶、圍裙這種貼在表面的東西）
function voxBand(c, B, col) {
  box(c, B.x0, B.y0, B.x1 - B.x0, B.y1 - B.y0, B.z, B.h, { top: 'rgba(0,0,0,0)', left: col, right: shade(col, -16), stroke: null });
}

// 畫一個方塊人：(ox, oy) 世界座標、dir 面向（'+x' '+y' '-x' '-y'）
// pose：{ walk, sit, carry（端著的餐點 id） }；ph 走路相位；mood：'happy'、'angry'
function voxChar(c, V, ox, oy, dir, pose, ph, mood) {
  const ay = dir[1] === 'y', fw = dir[0] === '+' ? 1 : -1, k = V.kid ? 0.8 : 1, P = VP * k;
  let ws = V.slim || 1; // 身材寬窄（V.slim＝瘦），畫頭時換成 V.head（頭的大小）
  // 局部座標 a（左右）、b（前後，前方為正）、z（高度，像素格）→ 世界方塊
  const wb = (a0, a1, b0, b1, z0, z1) => {
    const A0 = a0 * P * ws, A1 = a1 * P * ws, f0 = b0 * P * ws * fw, f1 = b1 * P * ws * fw, lo = Math.min(f0, f1), hi = Math.max(f0, f1);
    const r = ay ? { x0: ox + A0, x1: ox + A1, y0: oy + lo, y1: oy + hi } : { x0: ox + lo, x1: ox + hi, y0: oy + A0, y1: oy + A1 };
    return Object.assign(r, { z: z0 * VZ * k, h: (z1 - z0) * VZ * k, k });
  };
  const sw = pose.walk ? Math.sin(ph) * 1.4 : 0, sit = pose.sit, lift = sit ? -2 : 0;
  const parts = [], add = (B, draw, pri = 0) => parts.push({ B, draw, pri });
  // 腿
  [[-3.5, 0, sw], [0, 3.5, -sw]].forEach(([a0, a1, o]) => {
    if (sit) add(wb(a0, a1, -1.75, 5.5, 2, 4), B => voxBox(c, B, [[0, 2, V.pants]]));
    else add(wb(a0, a1, -1.75 + o, 1.75 + o, 0, 4), B => voxBox(c, B, V.boots ? [[0, 1.6, V.boots], [1.6, 4, V.pants]] : [[0, 4, V.pants]]));
  });
  if (V.kimono && !sit) kimono2D(c, V, wb, add, fw, lift);
  if (V.skirt && !sit) add(wb(-4.3, 4.3, -2.4, 2.4, 2, 5), B => voxBox(c, B, [[0, 3, V.skirt]]));
  // 身體（圍裙貼在正面）
  add(wb(-3.5, 3.5, -1.75, 1.75, 4 + lift, 10 + lift), B => {
    voxBox(c, B, [[0, 6, V.shirt]]);
    if (V.apron && fw > 0) voxBand(c, wb(-2.6, 2.6, -1.75, 1.76, 4 + lift, 8.5 + lift), V.apron);
    if (V.kimono) voxBox(c, wb(-3.6, 3.6, -1.85, 1.85, 5.4 + lift, 7.5 + lift), [[0, 0.8, V.kimono.obi], [0.8, 1.2, V.kimono.c2], [1.2, 2.1, V.kimono.obi]]);
    if (V.collar && fw > 0) voxBand(c, wb(V.kimono ? -0.8 : -2, V.kimono ? 0.8 : 2, -1.75, 1.76, 7.5 + lift, 10 + lift), V.collar);   // 西裝裡的白襯衫
    if (V.tie && fw > 0) voxBand(c, wb(-0.6, 0.6, -1.75, 1.77, 4.6 + lift, 10 + lift), V.tie);         // 領帶
    if (V.knobs && fw > 0) [[-2.4, '#d7362b'], [-0.6, '#f2c14e'], [1.2, '#6fb551']].forEach(([a, col]) => voxBand(c, wb(a, a + 1.2, 1.75, 1.77, 7.6 + lift, 8.8 + lift), col)); // 紙箱機器人胸前畫的三顆按鈕
    if (V.dots && fw > 0) [[-2.6, 8.2], [0.2, 9], [1.9, 7.2], [-1.2, 6.2], [1.2, 5], [-2.9, 4.8]].forEach(([a, z]) => voxBand(c, wb(a, a + 0.9, 1.75, 1.77, z + lift, z + 0.9 + lift), V.dots)); // 花襯衫的小花
  });
  // 手；端盤子時右手往前伸、托著盤子
  [[-5.5, -3.5, -sw], [3.5, 5.5, sw]].forEach(([a0, a1, o], idx) => {
    if (V.thumb && idx === 1 && !pose.carry) {
      // 豎大拇指：右手往前平舉，拳頭伸到頭的旁邊（擋在臉前面會跟臉同色看不出來），大拇指朝上
      add(wb(a0, a1 + 1, -1, 3.5, 7.5 + lift, 9.5 + lift), B => voxBox(c, B, [[0, 2, V.shirt]]), fw > 0 ? 1 : -1);
      add(wb(a1 - 0.3, a1 + 2.7, 1.5, 4.5, 7.2 + lift, 10.4 + lift), B => voxBox(c, B, [[0, 3.2, V.skin]]), fw > 0 ? 1 : -1);
      add(wb(a1 + 0.4, a1 + 2.2, 2.2, 4, 10.4 + lift, 15.5 + lift), B => voxBox(c, B, [[0, 5.1, shade(V.skin, -34)]]), fw > 0 ? 1 : -1);
    }
    else if (pose.carry && idx === 1) {
      add(wb(a0, a1, -1, 6, 6.5 + lift, 8.5 + lift), B => voxBox(c, B, [[0, 2, V.shirt]]));
      // 盤子在身體正前方：面向鏡頭時最後畫（在頭前面），背對時最先畫（被身體擋住）
      add(wb(-3, 5, 5.5, 10, 8.5 + lift, 9 + lift), t => {
        voxBox(c, t, [[0, 0.5, '#e9edf1']]);
        const p = U(iso((t.x0 + t.x1) / 2, (t.y0 + t.y1) / 2), t.z + t.h); drawIcon(c, pose.carry, p.x, p.y - 7, 18);
      }, fw > 0 ? 1 : -1);
    }
    else add(wb(a0, a1, -1 + o, 1 + o, 5.5 + lift, 10 + lift), B => voxBox(c, B, [[0, 2, V.skin], [2, 4.5, V.sleeve || V.shirt]]));
  });
  // 雙馬尾：頭兩側各一束
  if (V.style === 'twin') [[-6.6, -5], [5, 6.6]].forEach(([a0, a1]) => add(wb(a0, a1, -2.5, 0, 12 + lift, 17 + lift), B => voxBox(c, B, [[0, 5, V.hair]])));
  // 頭
  ws = V.head || 1;
  add(wb(-5, 5, -5, 5, 10 + lift, 10 + 10 * ws + lift), B => {
    const st = V.style === 'twin' || V.style === 'bun' ? 'short' : V.style, view = mood === 'angry' ? 'angry' : mood === 'happy' ? 'happy' : 'front';
    const tL = ay ? (fw > 0 ? VOX_TX[view][st] : VOX_TX.back[st]) : VOX_TX.side[st];
    const tR = ay ? VOX_TX.side[st] : (fw > 0 ? VOX_TX[view][st] : VOX_TX.back[st]);
    voxFace(c, B, 'L', tL, V, !ay && fw < 0); voxFace(c, B, 'R', tR, V, ay && fw > 0);
    voxFace(c, B, 'T', Array(8).fill(st === 'bald' ? 'ssssssss' : 'hhhhhhhh'), V, false);
    if (V.style === 'bun') voxBox(c, wb(-2, 2, -4.5, -0.5, 20 + lift, 22.5 + lift), [[0, 2.5, V.hair]]);
    if (V.hat === 'chef') voxBox(c, wb(-4.6, 4.6, -4.6, 4.6, 20 + lift, 24 + lift), [[0, 4, '#ffffff']]);
    if (V.hat === 'cap') voxBox(c, wb(-5.15, 5.15, -5.15, 5.15, 16.5 + lift, 20.6 + lift), [[0, 1.4, V.capColor], [1.4, 2.6, '#ffffff'], [2.6, 4.1, V.capColor]]);
    if (V.hat === 'beanie') { voxBox(c, wb(-5.2, 5.2, -5.2, 5.2, 17 + lift, 21 + lift), [[0, 1.3, shade(V.capColor, -14)], [1.3, 4, V.capColor]]); voxBox(c, wb(-1.2, 1.2, -1.2, 1.2, 21 + lift, 22.6 + lift), [[0, 1.6, '#ffffff']]); }
    if (V.bow) voxBox(c, wb(2, 5.3, -1.2, 1.2, 19 + lift, 21 + lift), [[0, 2, V.bow]]);
    if (V.antenna) { voxBox(c, wb(-0.4, 0.4, -0.4, 0.4, 20 + lift, 22.6 + lift), [[0, 2.6, '#8d939c']]); voxBox(c, wb(-1.1, 1.1, -1.1, 1.1, 22.6 + lift, 24.6 + lift), [[0, 2, '#d7362b']]); } // 紙箱機器人的天線
    if (V.sprout) { voxBox(c, wb(-0.5, 0.5, -0.5, 0.5, 20 + lift, 22.8 + lift), [[0, 2.8, '#a9cf6a']]); [[-3.6, -0.3], [0.3, 3.6]].forEach(([a0, a1]) => voxBox(c, wb(a0, a1, -1, 1, 22.6 + lift, 23.8 + lift), [[0, 1.2, '#6fb551']])); } // 頭頂的嫩芽
    if (V.ears) [[-4.6, -1.8], [1.8, 4.6]].forEach(([a0, a1]) => { voxBox(c, wb(a0, a1, 3, 5, 20 + lift, 22 + lift), [[0, 2, '#fbf7ee']]); voxBox(c, wb(a0 + 0.8, a1 - 0.8, 3, 5, 22 + lift, 23.6 + lift), [[0, 1.6, '#fbf7ee']]); }); // 狐狸面具的耳朵
  });
  if (V.umbrella && !sit) { const B = wb(-1, 1, -4, -2, 22, 24), q = U(iso((B.x0 + B.x1) / 2, (B.y0 + B.y1) / 2), B.z); add(B, () => wagasa2D(c, q.x, q.y + (fw > 0 ? 3 : 7), 21 * k, V.umbrella), fw > 0 ? -1 : 2); }
  // 由下往上、由後往前畫
  parts.sort((p, q) => (p.pri - q.pri) || (p.B.z - q.B.z) || ((p.B.x0 + p.B.x1 + p.B.y0 + p.B.y1) - (q.B.x0 + q.B.x1 + q.B.y0 + q.B.y1))).forEach(p => p.draw(p.B));
}

// 從遊戲的角色狀態畫方塊人（back/flip 換算成面向）
function drawVoxChar(c, a, T) {
  const p = iso(a.x + 0.5, a.y + 0.5);
  c.fillStyle = 'rgba(0,0,0,.15)'; ell(c, p.x, p.y, 13, 5.5); c.fill();
  const dir = !a.back && !a.flip ? '+x' : a.back && a.flip ? '-x' : !a.back && a.flip ? '+y' : '-y';
  c.save();
  if (a.sit) c.translate(0, -11.4); // 坐在椅子上：大腿底（2 格高）貼在椅面（15.4 px）
  voxChar(c, a.look.vox, a.x + 0.5, a.y + 0.5, dir, { walk: a.moving, sit: a.sit, carry: a.carry }, T * 13 + (a.phase || 0), a.mood);
  c.restore();
}

// 特色常客：偶爾出現（約 15%，每位約 2.5%）。都是這家店自己的原創角色，不用真人或別人作品裡的人物
const CELEBS = [
  { celeb: '菜市場阿姨', style: 'perm', thumb: true, skin: '#f6d3b8', hair: '#8a4a3a', shirt: '#e8728a', dots: '#fff1c9', pants: '#5b4a72' },
  { celeb: '退休老師', style: 'glasses', skin: '#f1cdb4', hair: '#b9b7b0', shirt: '#7d8f62', sleeve: '#fbf7ee', pants: '#6a5a48', collar: '#fbf7ee', tie: '#a8483a' },
  { celeb: '電車司機', style: 'tache', hat: 'cap', capColor: '#24385f', skin: '#eec3a0', hair: '#4a3a30', shirt: '#2f4a7a', pants: '#24385f', collar: '#ffffff', tie: '#d9a93a' },
  { celeb: '紙箱機器人', style: 'box', kid: true, antenna: true, knobs: true, skin: '#f7d9c8', hair: '#cfa06a', shirt: '#cfa06a', sleeve: '#6fa8d6', pants: '#4a6a9a' }, // 套著紙箱玩的小孩
  { celeb: '豆芽小子', style: 'sprout', kid: true, sprout: true, skin: '#f7d9c8', hair: '#f0dc9a', shirt: '#8fc46a', pants: '#f0dc9a', boots: '#8a6a45' }, // 穿豆子裝的小孩，頭頂冒嫩芽
  { celeb: '狐狸面具', style: 'fox', ears: true, skin: '#f1cdb4', hair: '#3a3036', shirt: '#34518a', dots: '#dfe8f6', pants: '#34518a' }, // 逛祭典的客人
];
// 客人外觀：髮型、髮色、膚色、衣服、帽子、小朋友、長輩隨機組合
// exclude：同一間店裡已經在場的特色常客，不重複出現（全部都在場時就改出一般客人）
function voxLook(exclude) {
  if (Math.random() < 0.15) {
    const pool = exclude ? CELEBS.filter(c => !exclude.has(c.celeb)) : CELEBS;
    if (pool.length) return Object.assign({}, pick(pool));
  }
  const r = Math.random(), kid = r < 0.12, old = !kid && r < 0.25, fem = Math.random() < 0.5;
  const V = { skin: pick(VOX_SKINS), hair: pick(VOX_HAIRS), shirt: pick(VOX_SHIRTS), pants: pick(VOX_PANTS), capColor: pick(VOX_HAIRS) };
  V.style = fem ? pick(['long', 'bob', 'twin', 'bun', 'short']) : pick(['short', 'short', 'bob']);
  if (old) { V.hair = pick(['#e2e2de', '#d0d0cc', '#f2f2ee']); V.style = fem ? pick(['bun', 'bob']) : pick(['bald', 'bald', 'short']); }
  if (kid) { V.kid = true; V.style = fem ? pick(['twin', 'bob']) : 'short'; }
  if (fem && !old && Math.random() < 0.4) V.skirt = pick(VOX_SHIRTS);
  if (Math.random() < 0.25) V.pants = V.skin;           // 短褲、露出腿（像參考圖）
  if (fem && V.style !== 'bun' && Math.random() < 0.3) V.bow = pick(['#f0716c', '#f3a0bd', '#ffffff', '#a98be0']);
  const h = Math.random();
  if (V.style !== 'bun' && V.style !== 'twin' && !V.bow) { if (h < 0.12) V.hat = 'cap'; else if (h < 0.22) V.hat = 'beanie'; }
  return V;
}
// 員工：服務生戴紅白條紋帽、廚師戴廚師帽，都穿橘色圍裙；髮色膚色依編號變化
function voxStaffLook(kind, i) {
  return {
    skin: VOX_SKINS[[0, 1, 4, 2][i % 4]], hair: ['#5a4636', '#4a4a5a', '#9a6a46', '#6b4a3a'][i % 4], style: kind === 'cook' ? 'short' : ['short', 'bob', 'short', 'long'][i % 4],
    shirt: '#ffffff', pants: '#5a6b85', apron: '#ff9b42', hat: kind === 'cook' ? 'chef' : 'cap', capColor: '#f57c1f',
  };
}
// ---------- 方塊畫風的汽車：跟 render.js 的 drawCar 同一套輪廓，只是不描邊 ----------
// 汽車外觀固定：每種車款、方向在原點畫一次存成圖，之後只要貼到位置上
function voxCarCached(c, x, y, dir, kind = 'van') {
  const p = iso(x, y);
  blit(c, relSprite(`vcar${kind}${dir}`, -42, -60, 200, 160, g => drawCar(g, 0, 0, dir, true, kind)), p.x, p.y);
}

// 切換人物畫風：清掉人物快取
function setVoxel(on) { VOXEL = on; S.voxel = on; SPR.map.clear(); for (const k in BGS) delete BGS[k]; } // 店面底圖也要重畫
const pick = a => a[Math.floor(Math.random() * a.length)];
function randomLook() { return { vox: voxLook() }; }
