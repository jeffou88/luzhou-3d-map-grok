'use strict';
// ===== 蘆洲街屋的立面圖集與批次幾何 =====
// 牆面、鐵窗、店面、招牌全部畫在同一張大圖上，整區房子共用一個材質，一塊街區只畫一次。
// 圖的第四個通道記錄用途：255＝跟著牆色染色，170＝原色，0＝晚上會亮（窗戶、招牌）。
const LZA = { CW: 512, CH: 288, W: 4096, H: 2048, sign: [], vert: [], u: { value: 0 } };
const LZ_SIGNS = [   // 橫招：字、底色、字色、小字、門面（圖集格號）
  ['五金行', '#f2c230', '#b3201a', '水電材料・油漆・鎖匙', 31], ['健康藥局', '#1f8a4c', '#ffffff', '處方箋・血壓量測', 30], ['便當快餐', '#d8372a', '#fff3c4', '雞腿・排骨・外送', 26], ['珍珠奶茶', '#f7efe0', '#3b6a4d', '現煮珍珠 手搖茶飲', 33],
  ['自助洗衣', '#2d6fb5', '#ffffff', '24 小時', 28], ['機車行', '#20262d', '#ffd23c', '維修・保養・換機油', 32], ['眼鏡行', '#ffffff', '#1f4f9c', '驗光配鏡', 28], ['水果行', '#2f9a43', '#fff27a', '當季水果 禮盒', 29],
  ['中西早餐', '#ffb02e', '#8c2414', '漢堡・蛋餅・奶茶', 35], ['牛肉麵', '#8f1d18', '#ffe08a', '紅燒・清燉', 26], ['鍋貼水餃', '#e8502c', '#ffffff', '手工現包', 26], ['家庭理髮', '#e9edf2', '#c02c4a', '剪髮・燙髮', 28],
  ['文具書局', '#3c78c8', '#ffffff', '影印・禮品', 27], ['彩券行', '#d62d20', '#ffe14a', '大樂透・刮刮樂', 27], ['房屋仲介', '#f28a1c', '#ffffff', '買屋・賣屋・租屋', 28], ['牙醫診所', '#eaf5f8', '#1d7f93', '健保特約', 28],
  ['鮮花店', '#f6dbe4', '#a02a5b', '花束・盆栽', 29], ['麵包坊', '#6f4426', '#ffe6b4', '現烤出爐', 28], ['鐘錶行', '#1d2a4a', '#f1d384', '換電池・修錶', 28], ['通訊行', '#e0305a', '#ffffff', '手機・門號・配件', 27],
  ['平價服飾', '#2a2a30', '#ffffff', '春夏新裝', 28], ['鞋店', '#ffd23c', '#22252b', '男鞋・女鞋・童鞋', 27], ['寵物用品', '#4bb0a0', '#ffffff', '飼料・美容', 27], ['小兒科診所', '#ffffff', '#2a8a57', '健保特約', 30],
  ['生鮮超市', '#c9281e', '#ffffff', '天天新鮮', 27], ['老茶行', '#25442f', '#efd99a', '高山茶・烏龍', 30], ['香雞排', '#ffcc1f', '#c3261a', '現炸 大塊', 33], ['滷肉飯', '#7a1d14', '#fff0c2', '古早味小吃', 26],
  ['豆花店', '#f3e3bd', '#7a4a20', '手工豆花・粉圓', 33], ['火鍋城', '#b41f1b', '#ffffff', '湯底熬煮 8 小時', 26], ['金紙香鋪', '#b3231a', '#ffd86a', '香燭・供品', 29], ['電器行', '#1b56a8', '#ffffff', '冷氣・冰箱・維修', 31]];
const LZ_VERT = ['五金', '藥局', '便當', '茶飲', '洗衣', '機車', '眼鏡', '水果', '早餐', '牛肉麵', '水餃', '理髮', '書局', '彩券', '租屋', '牙醫', '鮮花', '麵包', '鐘錶', '手機', '服飾', '鞋店', '寵物', '小兒科', '超市', '茶行', '雞排', '滷肉飯', '豆花', '火鍋', '香鋪', '電器',
  '補習班', '停車場', '瑜珈', '卡拉OK', '會計', '當舖', '宿舍出租', '影印', '國術館', '髮廊', '美語', '安親班', '代書', '中醫', '按摩', '旅社', '撞球', '釣蝦場', '鎖印', '裁縫', '搬家', '汽車美容', '冷氣', '輪胎'];
const LZ_VCOL = [['#c8271d', '#fff3b8'], ['#ffd233', '#b0201a'], ['#ffffff', '#1c4f9e'], ['#1f7d46', '#ffffff'], ['#1d57a6', '#ffffff'], ['#f7f2e4', '#b3241c'], ['#f28a1c', '#ffffff'], ['#29313a', '#ffd86a']];
const LZF = '"Microsoft JhengHei","PingFang TC","Noto Sans TC","Heiti TC",sans-serif';
function lzAtlas() {
  if (LZA.tex) return LZA.tex; const coarse = touch(), K = coarse ? 0.5 : 1, W = LZA.W * K, H = LZA.H * K, out = new Uint8Array(W * H * 4);
  const mk = () => { const v = document.createElement('canvas'); v.width = 512 * K; v.height = 288 * K; const q = v.getContext('2d', { willReadFrequently: true }); q.setTransform(K, 0, 0, K, 0, 0); return q; }, c = mk(), m = mk();
  let sd = 1; const R = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  const P = (x, y, w, h, col, k = 170) => { c.fillStyle = col; c.fillRect(x, y, w, h); if (k >= 0) { m.fillStyle = `rgb(${k},${k},${k})`; m.fillRect(x, y, w, h); } };
  const put = (X, Y, w, h, fn) => {
    sd = (X * 7 + Y * 13 + 11) % 2147483647 || 7; c.clearRect(0, 0, 512, 288); P(0, 0, 512, 288, '#ffffff', 255); fn();
    const w1 = Math.round(w * K), h1 = Math.round(h * K), a = c.getImageData(0, 0, w1, h1).data, b = m.getImageData(0, 0, w1, h1).data, X1 = Math.round(X * K), Y1 = Math.round(Y * K);
    for (let j = 0; j < h1; j++) for (let i = 0; i < w1; i++) { const s = (j * w1 + i) * 4, d = ((Y1 + j) * W + X1 + i) * 4; out[d] = a[s]; out[d + 1] = a[s + 1]; out[d + 2] = a[s + 2]; out[d + 3] = b[s]; }
  };
  const cell = (i, fn) => put((i % 8) * 512, Math.floor(i / 8) * 288, 512, 288, fn);
  const stain = (n, a = 0.1) => { for (let i = 0; i < n; i++) { const x = R() * 512, w = 4 + R() * 26, h = 40 + R() * 240, g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, `rgba(70,62,52,${a * (0.4 + R())})`); g.addColorStop(1, 'rgba(70,62,52,0)'); c.fillStyle = g; c.fillRect(x, 0, w, h); } };
  const speck = (n, a) => { for (let i = 0; i < n; i++) { c.fillStyle = R() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(40,36,30,${a})`; c.fillRect(R() * 512, R() * 288, 1 + R() * 2.4, 1 + R() * 2.4); } };
  // 牆：二丁掛磁磚、小方磚、抹灰
  const tile = (tw = 30, th = 10, off = 1) => { P(0, 0, 512, 288, '#c9c4ba', 255); for (let j = 0; j * th < 288; j++) for (let i = -1; i * tw < 512; i++) { const g = 226 + R() * 29; P(i * tw + (off && j % 2 ? tw / 2 : 0) + 1, j * th + 1, tw - 1.6, th - 1.6, `rgb(${g},${g},${g - 3})`, -1); } stain(12, 0.09); };
  const stucco = () => { P(0, 0, 512, 288, '#f1efe9', 255); speck(2600, 0.05); stain(20, 0.13); };
  const mosaic = () => tile(13, 13, 0);
  const glass = (x, y, w, h, o = {}) => { const g = c.createLinearGradient(x, y, x + w * 0.6, y + h); g.addColorStop(0, o.a || '#8fb0c2'); g.addColorStop(0.45, o.b || '#4c6779'); g.addColorStop(1, '#33475a'); c.fillStyle = g; c.fillRect(x, y, w, h); m.fillStyle = '#000'; m.fillRect(x, y, w, h);
    if (o.cur) { c.fillStyle = o.cur; const q = w * (0.2 + R() * 0.2); c.fillRect(x, y, q, h); c.fillRect(x + w - q, y, q, h); c.fillStyle = 'rgba(0,0,0,.12)'; for (let i = 0; i < q; i += 7) { c.fillRect(x + i, y, 2, h); c.fillRect(x + w - q + i, y, 2, h); } }
    c.fillStyle = 'rgba(255,255,255,.16)'; c.beginPath(); c.moveTo(x + w * 0.15, y); c.lineTo(x + w * 0.38, y); c.lineTo(x + w * 0.12, y + h); c.lineTo(x, y + h); c.lineTo(x, y + h * 0.4); c.fill(); };
  const win = (x, y, w, h, n = 2, fr = '#d9dcdc', o = {}) => { P(x - 5, y + h, w + 10, 9, '#d8d4ca'); c.fillStyle = 'rgba(30,26,20,.3)'; c.fillRect(x - 5, y + h + 9, w + 10, 5); P(x - 4, y - 4, w + 8, h + 8, 'rgba(40,36,30,.5)'); P(x, y, w, h, fr); const p = w / n; for (let i = 0; i < n; i++) { const ty = o.top ? 30 : 0; if (ty) glass(x + i * p + 4, y + 5, p - 7, ty - 5, {}); glass(x + i * p + 4, y + 5 + ty, p - 7, h - 10 - ty, { cur: R() < 0.55 ? ['#efe6d2', '#c9d5dd', '#e2c9b4', '#b9c7ae'][Math.floor(R() * 4)] : 0 }); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(x + i * p, y, 1.5, h); } };
  const bars = (x, y, w, h, col = '#e6e8e6', st = 15) => { for (let i = 0; i <= w; i += st) P(x + i, y, 2.6, h, col); [0, 0.33, 0.66, 1].forEach(t => P(x, y + (h - 3) * t, w, 3.4, col)); };
  const pots = (x, y, w) => { for (let i = 0; i < w; i += 24 + R() * 16) { P(x + i, y - 14, 17, 14, ['#a9583a', '#8a8f92', '#c9b79a'][Math.floor(R() * 3)]); for (let k = 0; k < 14; k++) P(x + i - 5 + R() * 24, y - 18 - R() * 30, 7, 7, ['#4f8a3a', '#6aa548', '#2f6a34', '#88bd5c', '#d8547a'][Math.floor(R() * 4.3)]); } };
  const ac = (x, y) => { P(x, y, 78, 50, '#e4e3dc'); P(x + 6, y + 6, 44, 38, '#8d918f'); c.strokeStyle = '#55595a'; c.lineWidth = 3; for (let r = 5; r < 19; r += 5) { c.beginPath(); c.arc(x + 28, y + 25, r, 0, 7); c.stroke(); } P(x + 56, y + 8, 16, 34, '#cfcec7'); };
  // 0–7 素面、鐵皮、屋頂、後牆
  cell(0, stucco); cell(1, () => tile()); cell(2, () => { P(0, 0, 512, 288, '#fbfaf7', 255); speck(1200, 0.03); });
  cell(3, () => { for (let i = 0; i < 512; i += 16) { const g = c.createLinearGradient(i, 0, i + 16, 0); g.addColorStop(0, '#b9bcbc'); g.addColorStop(0.3, '#ffffff'); g.addColorStop(0.7, '#eef0f0'); g.addColorStop(1, '#a9acac'); c.fillStyle = g; c.fillRect(i, 0, 16, 288); } for (let i = 0; i < 10; i++) { c.fillStyle = `rgba(140,74,36,${0.08 + R() * 0.16})`; c.fillRect(R() * 512, R() * 200, 6 + R() * 40, 30 + R() * 90); } });
  cell(4, () => { P(0, 0, 512, 288, '#e9e8e2', 255); speck(4200, 0.07); for (let i = 0; i < 9; i++) { c.fillStyle = `rgba(60,58,50,${0.05 + R() * 0.07})`; c.beginPath(); c.ellipse(R() * 512, R() * 288, 30 + R() * 80, 16 + R() * 40, R() * 3, 0, 7); c.fill(); } c.strokeStyle = 'rgba(60,56,48,.25)'; c.lineWidth = 2; for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(i * 128, 0); c.lineTo(i * 128, 288); c.stroke(); } });
  cell(5, () => { const g = c.createLinearGradient(0, 0, 512, 0); [['#7d878c', 0], ['#f4f8fa', 0.25], ['#a9b4ba', 0.5], ['#fafdff', 0.7], ['#7a848a', 1]].forEach(([q, t]) => g.addColorStop(t, q)); c.fillStyle = g; c.fillRect(0, 0, 512, 288); c.fillStyle = 'rgba(60,70,76,.35)'; for (let j = 40; j < 288; j += 58) c.fillRect(0, j, 512, 5); });
  cell(6, () => { stucco(); win(60, 70, 150, 110, 2, '#c9cccb'); bars(60, 70, 150, 110, '#bfc4c2', 17); win(330, 80, 80, 70, 1, '#c9cccb'); P(262, 0, 11, 288, '#b9b6ae'); P(284, 0, 7, 288, '#d9d6cd'); P(440, 0, 9, 288, '#a9a79f'); ac(318, 190); stain(10, 0.2); });
  cell(7, () => { stucco(); win(214, 86, 74, 66, 1, '#c9cccb'); P(420, 0, 9, 288, '#c4c1b8'); stain(16, 0.2); });
  // 8–19 樓上的窗
  cell(8, () => { tile(); win(66, 62, 380, 156, 3); });
  cell(9, () => { tile(); win(52, 66, 170, 148, 2); win(290, 66, 170, 148, 2); });
  cell(10, () => { stucco(); P(0, 0, 512, 16, '#ddd8cc', 255); win(86, 56, 340, 164, 4, '#8a6b4c', { top: 1 }); });
  cell(11, () => { mosaic(); P(36, 34, 440, 254, '#8d8a82', 255); P(36, 34, 440, 14, '#57544d', 255); win(60, 70, 150, 218, 2, '#cfd3d2'); win(260, 70, 190, 124, 2, '#cfd3d2'); });
  cell(12, () => { tile(); win(80, 66, 352, 150, 3); bars(74, 60, 364, 162, '#eef0ee', 17); });
  cell(13, () => { stucco(); win(70, 60, 372, 160, 3, '#b8bcbb'); bars(64, 54, 384, 172, '#cfd6d6', 20); pots(74, 222, 350); });
  cell(14, () => { mosaic(); [44, 282].forEach(x => { win(x, 66, 186, 146, 2); bars(x - 6, 60, 198, 158, '#f1f2ee', 16); }); });
  cell(15, () => { tile(); P(16, 128, 480, 112, '#f2efe7', 255); win(16, 34, 480, 128, 5, '#bcc3c5'); P(16, 176, 480, 6, '#cbbfa8', 255); });
  cell(16, () => { P(0, 0, 512, 288, '#efece5', 255); P(0, 0, 512, 12, '#cfcabf', 255); win(40, 34, 200, 236, 2, '#3a3f45'); win(272, 34, 200, 236, 2, '#3a3f45'); });
  cell(17, () => { P(0, 0, 512, 288, '#f3f1ec', 255); win(30, 20, 452, 268, 4, '#4a5057'); });
  cell(18, () => { P(0, 0, 512, 288, '#ece6da', 255); speck(3000, 0.06); [46, 190, 334].forEach(x => { win(x, 54, 132, 164, 2, '#6d8a7a', { top: 1 }); }); P(0, 244, 512, 44, '#ddd2bd', 255); for (let i = 8; i < 512; i += 42) { c.strokeStyle = 'rgba(120,100,72,.6)'; c.lineWidth = 4; c.strokeRect(i, 250, 30, 30); c.beginPath(); c.arc(i + 15, 265, 9, 0, 7); c.stroke(); } stain(14, 0.12); });
  cell(19, () => { P(0, 0, 512, 288, '#e4e2dd', 255); win(0, 78, 512, 146, 6, '#6b7378'); });
  // 20 鐵窗正面、21 鐵窗側面、22 陽台矮牆、23 遮雨棚
  cell(20, () => { P(0, 0, 512, 288, '#2c3238'); glass(24, 20, 464, 200, { cur: '#d8cdb6' }); const L = ['#e8e4da', '#c95b5b', '#5b86b9', '#e8c65a', '#f4f4f0']; P(20, 40, 472, 4, '#c9ccca'); for (let i = 0; i < 6; i++) if (R() < 0.75) P(40 + i * 74, 44, 46, 74 + R() * 36, L[Math.floor(R() * 5)]); pots(16, 282, 470); bars(0, 0, 509, 284, '#dfe4e3', 23); });
  cell(21, () => { P(0, 0, 512, 288, '#3b444b'); pots(60, 280, 400); bars(0, 0, 509, 284, '#d2d8d7', 90); });
  cell(22, () => { P(0, 0, 512, 288, '#f3efe5', 255); for (let j = 0; j < 288; j += 18) for (let i = 0; i < 512; i += 36) { const g = 232 + R() * 23; P(i + 1, j + 1, 33, 15.6, `rgb(${g},${g},${g})`, -1); } P(0, 0, 512, 24, '#fffdf6', 255); stain(12, 0.16); });
  cell(23, () => { for (let i = 0; i < 512; i += 26) { P(i, 0, 26, 288, '#ffffff', 255); c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(i + 18, 0, 8, 288); } stain(16, 0.22); });
  // 24–38 一樓門面
  const shutter = (x, w, col) => { P(x, 26, w, 262, col); for (let j = 26; j < 288; j += 12) { c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(x, j, w, 3); c.fillStyle = 'rgba(255,255,255,.22)'; c.fillRect(x, j + 4, w, 3); } P(x - 4, 0, w + 8, 28, '#8b9094'); P(x + w / 2 - 14, 270, 28, 8, '#5b6064'); };
  const inside = (a, b) => { const g = c.createLinearGradient(0, 0, 0, 288); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(0, 0, 512, 288); m.fillStyle = '#000'; m.fillRect(0, 0, 512, 288); [90, 256, 420].forEach(x => { c.fillStyle = '#fffbe9'; c.fillRect(x - 44, 14, 88, 7); }); };
  const post = () => { P(0, 0, 14, 288, '#e6e2d8', 255); P(498, 0, 14, 288, '#e6e2d8', 255); P(0, 0, 512, 9, '#9a968c'); };
  const shelf = (y0, y1, cols, n = 5) => { for (let j = 0; j < n; j++) { const y = y0 + (y1 - y0) * j / n, h = (y1 - y0) / n; c.fillStyle = '#d9d2c4'; c.fillRect(20, y + h - 5, 472, 5); for (let i = 22; i < 488;) { const w = 8 + R() * 18; c.fillStyle = cols[Math.floor(R() * cols.length)]; const q = h * (0.5 + R() * 0.35); c.fillRect(i, y + h - 5 - q, w - 2, q); i += w; } } };
  const people = (n, col) => { for (let i = 0; i < n; i++) { const x = 60 + R() * 380; c.fillStyle = col[i % col.length]; c.fillRect(x, 176, 32, 70); c.fillStyle = '#efc39a'; c.fillRect(x - 2, 134, 36, 34); c.fillStyle = '#3a2c24'; c.fillRect(x - 3, 126, 38, 16); } };
  cell(24, () => { stucco(); shutter(20, 472, '#b9bfc3'); });
  cell(25, () => { stucco(); shutter(20, 320, '#8fa0a8'); P(360, 40, 128, 248, '#7a3b2e'); P(372, 54, 104, 100, '#5c2a20'); P(372, 168, 104, 108, '#5c2a20'); P(462, 158, 10, 14, '#e8c65a'); });
  cell(26, () => { inside('#f6e2b8', '#b98a55'); c.fillStyle = '#c93a2a'; c.fillRect(20, 30, 472, 40); c.fillStyle = '#fff3cf'; for (let i = 0; i < 9; i++) c.fillRect(30 + i * 52, 34, 42, 32); c.fillStyle = '#7d2018'; for (let i = 0; i < 9; i++) for (let k = 0; k < 3; k++) c.fillRect(36 + i * 52 + k * 11, 40, 5, 20); people(3, ['#ffffff', '#d8402e', '#4c78b0']); [70, 210, 350].forEach(x => { c.fillStyle = '#e9e4d6'; c.fillRect(x, 224, 104, 9); c.fillStyle = '#7c8186'; c.fillRect(x + 48, 233, 8, 55); c.fillStyle = '#c8362a'; c.fillRect(x - 12, 250, 24, 7); c.fillRect(x + 92, 250, 24, 7); }); post(); });
  cell(27, () => { inside('#ffffff', '#cfd8dc'); shelf(56, 262, ['#d8402e', '#f1b833', '#3b7fc4', '#57a55a', '#ffffff', '#8b5fb0', '#ef8a3a']); [12, 254, 494].forEach(x => P(x, 0, 7, 288, '#c5ccd0')); post(); });
  cell(28, () => { inside('#fff1d6', '#c7a77c'); c.fillStyle = '#8a6844'; c.fillRect(30, 200, 200, 88); c.fillStyle = '#5a7c5a'; c.fillRect(300, 80, 150, 70); people(2, ['#5b86b9', '#e8dcc8']); [14, 168, 334, 490].forEach(x => P(x, 0, 9, 288, '#33383d')); P(0, 270, 512, 18, '#33383d'); c.fillStyle = 'rgba(255,255,255,.14)'; c.beginPath(); c.moveTo(60, 0); c.lineTo(150, 0); c.lineTo(40, 288); c.lineTo(0, 288); c.lineTo(0, 200); c.fill(); post(); });
  cell(29, () => { inside('#f4ecd4', '#a88a5c'); shelf(50, 160, ['#e8953a', '#d8402e', '#f1d23a', '#8bbf45', '#c95b8a'], 3); [[0, '#e8892a'], [1, '#d23b2c'], [2, '#f0cf3a'], [3, '#7fb83c'], [4, '#e6a0b8']].forEach(([i, q]) => { c.fillStyle = '#9b7448'; c.fillRect(20 + i * 96, 196, 90, 92); for (let k = 0; k < 34; k++) { c.fillStyle = q; c.beginPath(); c.arc(30 + i * 96 + R() * 70, 190 + R() * 34, 9, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.28)'; c.fillRect(28 + i * 96 + R() * 70, 188 + R() * 30, 3, 3); } }); post(); });
  cell(30, () => { inside('#fdfdf4', '#d9d2ba'); shelf(44, 188, ['#ffffff', '#5fae7a', '#e2524a', '#4f8fd0', '#f0d060', '#b57a4a'], 4); c.fillStyle = '#e9f2ec'; c.fillRect(20, 200, 472, 88); c.fillStyle = '#58a878'; c.fillRect(20, 200, 472, 10); people(1, ['#ffffff']); post(); });
  cell(31, () => { inside('#e8dcc0', '#7c6a4c'); shelf(40, 270, ['#4a5058', '#b0713a', '#c8c8c4', '#d8402e', '#2f6ab0', '#e0b13a', '#5b6a4a'], 6); for (let i = 0; i < 10; i++) { c.fillStyle = ['#c9ccca', '#8a5f39', '#e0b13a'][i % 3]; c.fillRect(30 + i * 46, 20, 6, 80 + R() * 50); } post(); });
  cell(32, () => { inside('#cfd0cc', '#54565a'); shelf(40, 130, ['#23262b', '#4a5058', '#d8402e', '#e0b13a'], 2); [70, 230, 380].forEach((x, i) => { c.fillStyle = ['#c9372c', '#e9e9e6', '#2f6ab0'][i]; c.fillRect(x, 208, 92, 30); c.fillRect(x + 72, 170, 14, 50); c.fillStyle = '#1d1f22'; [x + 8, x + 84].forEach(q => { c.beginPath(); c.arc(q, 258, 22, 0, 7); c.fill(); }); c.fillStyle = '#9aa0a5'; [x + 8, x + 84].forEach(q => { c.beginPath(); c.arc(q, 258, 9, 0, 7); c.fill(); }); }); post(); });
  cell(33, () => { inside('#fff4da', '#d8b98a'); c.fillStyle = '#2f5a44'; c.fillRect(20, 28, 472, 56); c.fillStyle = '#f6efdc'; for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) c.fillRect(34 + i * 116, 34 + k * 12, 60 + R() * 34, 5); people(2, ['#3b6a4d', '#3b6a4d']); c.fillStyle = '#f3ead8'; c.fillRect(20, 196, 472, 92); c.fillStyle = '#c79a5c'; c.fillRect(20, 190, 472, 12); for (let i = 0; i < 12; i++) { c.fillStyle = ['#e9c9a0', '#c98a5a', '#a8d08a', '#f4b0b8'][i % 4]; c.fillRect(40 + i * 36, 166, 18, 26); } post(); });
  cell(34, () => { P(0, 0, 512, 288, '#d8d2c6', 255); tile(40, 40, 0); P(150, 24, 212, 264, '#5b6468'); [160, 260].forEach(x => { P(x, 34, 92, 250, '#8f999d'); for (let i = 8; i < 90; i += 14) P(x + i, 44, 5, 150, '#4b5357'); P(x + 8, 210, 76, 60, '#737d81'); }); for (let i = 0; i < 2; i++) for (let j = 0; j < 5; j++) { P(396 + i * 46, 80 + j * 30, 42, 26, '#c9b27a'); P(404 + i * 46, 88 + j * 30, 26, 4, '#4a3f28'); } P(40, 100, 70, 90, '#eef0ee'); });
  cell(35, () => { inside('#fff0c8', '#c99a58'); c.fillStyle = '#ffb02e'; c.fillRect(20, 26, 472, 46); c.fillStyle = '#8c2414'; for (let i = 0; i < 7; i++) c.fillRect(34 + i * 66, 36, 50, 8), c.fillRect(34 + i * 66, 52, 36, 8); people(2, ['#e8502c', '#ffffff']); c.fillStyle = '#d5dadc'; c.fillRect(20, 200, 330, 88); c.fillStyle = '#f5f7f7'; c.fillRect(20, 194, 330, 9); c.fillStyle = '#3a3d40'; c.fillRect(60, 184, 130, 12); post(); });
  cell(36, () => { stucco(); P(0, 214, 512, 74, '#b9b2a4', 255); P(60, 34, 170, 254, '#9c2f26'); [70, 150].forEach(x => { P(x, 44, 70, 104, '#7c211a'); P(x, 160, 70, 118, '#7c211a'); for (let i = 0; i < 70; i += 12) P(x + i, 44, 4, 104, '#c8584a'); }); win(300, 76, 160, 120, 2); bars(294, 70, 172, 132, '#e6e8e4', 17); pots(296, 284, 180); });
  cell(37, () => { mosaic(); P(300, 40, 130, 248, '#4c6a5c'); P(312, 54, 106, 90, '#3a5548'); P(312, 158, 106, 118, '#3a5548'); win(60, 80, 180, 118, 2); P(446, 90, 34, 44, '#d23b2c'); pots(56, 284, 190); });
  cell(38, () => { tile(); shutter(24, 330, '#6f8a93'); P(376, 40, 112, 248, '#d3d6d6'); P(386, 52, 92, 224, '#aab0b1'); });
  cell(39, () => { P(0, 0, 512, 288, '#d8c8b4', 255); for (let j = 0; j < 24; j++) for (let i = -1; i < 14; i++) { const g = 0.82 + R() * 0.2; P(i * 38 + (j % 2 ? 19 : 0) + 1.5, j * 12 + 1.5, 35, 9.4, `rgb(${Math.round(196 * g)},${Math.round(100 * g)},${Math.round(76 * g)})`, -1); } });
  // 招牌：上排橫招、下排直招
  const txt = (s, x, y, size, col, w, f = 900) => { c.fillStyle = col; c.font = `${f} ${size}px ${LZF}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, x, y, w); };
  LZ_SIGNS.forEach(([s, bg, fg, sub], i) => put((i % 8) * 512, 1440 + Math.floor(i / 8) * 100, 512, 100, () => { P(0, 0, 512, 100, '#6d7175', 170); P(5, 5, 502, 90, bg, 0); const g = c.createLinearGradient(0, 0, 0, 100); g.addColorStop(0, 'rgba(255,255,255,.2)'); g.addColorStop(1, 'rgba(0,0,0,.12)'); c.fillStyle = g; c.fillRect(5, 5, 502, 90); const n = [...s].length; txt([...s].join(n < 4 ? '　' : ' '), 256, 42, n > 4 ? 54 : 62, fg, 470); txt(sub, 256, 82, 19, fg, 460, 700); }));
  LZ_VERT.forEach((s, i) => put(i * 72, 1840, 72, 208, () => { const [bg, fg] = LZ_VCOL[(i * 5 + (i >> 3)) % 8]; P(0, 0, 72, 208, '#5b6064', 170); P(3, 3, 66, 202, bg, 0); const L = [...s], h = 196 / L.length, z = Math.min(58, h * 0.92); L.forEach((q, k) => txt(q, 36, 8 + h * (k + 0.5), z, fg, 62)); }));
  const t = LZA.tex = new THREE.DataTexture(out, W, H, THREE.RGBAFormat); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = coarse ? 2 : 8; t.needsUpdate = true; return t;
}
function lzMat() {
  if (LZA.mat) return LZA.mat; const m = LZA.mat = new THREE.MeshLambertMaterial({ map: lzAtlas() }); m.userData.tone = 1;
  m.onBeforeCompile = sh => {
    sh.uniforms.uNight = NIGHT; sh.uniforms.uSky = { value: SKYC.z };
    sh.vertexShader = 'attribute vec4 aX; varying vec4 vX; varying vec4 vLp;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vX=aX; vLp=vec4((modelMatrix*vec4(transformed,1.)).xyz,-mvPosition.z);');
    sh.fragmentShader = 'uniform float uNight; uniform vec3 uSky; varying vec4 vX; varying vec4 vLp;\n' + sh.fragmentShader.replace('#include <map_fragment>', `vec4 tx=texture2D(map,vUv); float ti=smoothstep(.72,.95,tx.a), em=1.-smoothstep(.14,.4,tx.a);
 diffuseColor.rgb*=tx.rgb*mix(vec3(1.),vX.rgb,ti); if(em>.0&&vX.a<.5){ float rf=.5+.5*sin(vLp.x*.7+vLp.z*.9+vLp.y*1.3); diffuseColor.rgb=mix(diffuseColor.rgb,uSky*.55+.3,em*rf*.3*(1.-uNight)*step(vX.a,.38)); }
 diffuseColor.rgb*=mix(.76,1.,smoothstep(0.,1.1,vLp.y));`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*.13*(1.-uNight); if(em>.0){ float lu=dot(tx.rgb,vec3(.33)); if(vX.a>.5) totalEmissiveRadiance+=tx.rgb*(.34+uNight*.62)*em; else totalEmissiveRadiance+=mix(vec3(1.,.72,.4),tx.rgb*1.5,.35+step(.38,vX.a)*.4)*(.3+lu)*vX.a*2.1*uNight*em; }');
  };
  m.customProgramCacheKey = () => 'lzwall'; return m;
}
// ---------- 批次：四邊形依 48 公尺一格收集；fine＝近看才需要的小零件 ----------
const LZB = { C: new Map(), Z: 64, o: [0, 0, 0, 1, 0], ky: 1, col: new Map() };
const lzUV = i => i < 40 ? [(i % 8) / 8 + 0.0006, Math.floor(i / 8) * 288 / 2048 + 0.001, (i % 8 + 1) / 8 - 0.0006, (Math.floor(i / 8) + 1) * 288 / 2048 - 0.001] : i < 100 ? [((i - 40) % 8) / 8 + 0.0003, (1440 + Math.floor((i - 40) / 8) * 100) / 2048 + 0.0006, ((i - 40) % 8 + 1) / 8 - 0.0003, (1540 + Math.floor((i - 40) / 8) * 100) / 2048 - 0.0006] : [(i - 100) * 72 / 4096 + 0.0002, 1840 / 2048 + 0.0006, (i - 99) * 72 / 4096 - 0.0002, 0.9994];
const lzC = c => { let q = LZB.col.get(c); if (!q) { const n = parseInt(c.slice(1), 16); LZB.col.set(c, q = [n >> 16, n >> 8 & 255, n & 255]); } return q; };
function lzAt(x, z, rot = 0, y = 0) { LZB.o = [x, y, z, Math.cos(rot), Math.sin(rot)]; const i = Math.floor(x / LZB.Z), j = Math.floor(z / LZB.Z), k = i + ',' + j; let q = LZB.C.get(k); if (!q) LZB.C.set(k, q = [null, null]); LZB.cur = q; LZB.f = 0; }
function lzBuf() { const L = LZB.cur; return L[LZB.f] || (L[LZB.f] = { n: 0, cap: 512, p: new Float32Array(512 * 12), u: new Float32Array(512 * 8), m: new Int8Array(512 * 16), x: new Uint8Array(512 * 16) }); }
// 四個角（從外面看逆時針：左下、右下、右上、左上），cell＝圖集格號，lit：0～0.5 窗戶夜裡多亮、1＝招牌
function lzQ(a, b, c, d, cell = 2, col = '#ffffff', lit = 0, uv) {
  const B = lzBuf(), [ox, oy, oz, cs, sn] = LZB.o; if (B.n === B.cap) { B.cap *= 2; ['p', 'u', 'm', 'x'].forEach(k => { const o = B[k]; B[k] = new o.constructor(o.length * 2); B[k].set(o); }); }
  let nx = (b[1] - a[1]) * (d[2] - a[2]) - (b[2] - a[2]) * (d[1] - a[1]), ny = (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]), nz = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]); const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
  const NX = Math.round((nx * cs + nz * sn) * 127), NY = Math.round(ny * 127), NZ = Math.round((-nx * sn + nz * cs) * 127), [u0, v0, u1, v1] = uv || lzUV(cell), q = lzC(col), L = Math.round(lit * 255), k = B.n++, P = [a, b, c, d], U = [u0, v1, u1, v1, u1, v0, u0, v0];
  for (let i = 0; i < 4; i++) { const e = P[i], w = k * 12 + i * 3, r = k * 16 + i * 4; B.p[w] = ox + e[0] * cs + e[2] * sn; B.p[w + 1] = oy + e[1] * LZB.ky; B.p[w + 2] = oz - e[0] * sn + e[2] * cs; B.u[k * 8 + i * 2] = U[i * 2]; B.u[k * 8 + i * 2 + 1] = U[i * 2 + 1]; B.m[r] = NX; B.m[r + 1] = NY; B.m[r + 2] = NZ; B.x[r] = q[0]; B.x[r + 1] = q[1]; B.x[r + 2] = q[2]; B.x[r + 3] = L; }
}
// 方塊：x、z 是中心，y 是底；faces 可指定每一面用哪一格（f 前、s 側、t 頂）
function lzBox(x, y, z, w, h, d, col = '#ffffff', o = {}) {
  const X = w / 2, Z = d / 2, Y = y + h, f = o.f === undefined ? 2 : o.f, s = o.s === undefined ? f : o.s, t = o.t === undefined ? 2 : o.t, L = o.lit || 0, ct = o.ct || col;
  let P = (a, b, c) => [x + a, b, z + c]; if (o.ry) { const C = Math.cos(o.ry), S = Math.sin(o.ry); P = (a, b, c) => [x + a * C + c * S, b, z - a * S + c * C]; }
  lzQ(P(-X, y, Z), P(X, y, Z), P(X, Y, Z), P(-X, Y, Z), f, col, L); if (!o.nb) lzQ(P(X, y, -Z), P(-X, y, -Z), P(-X, Y, -Z), P(X, Y, -Z), o.b === undefined ? f : o.b, col, L);
  lzQ(P(X, y, Z), P(X, y, -Z), P(X, Y, -Z), P(X, Y, Z), s, col, o.sl === undefined ? L : o.sl); lzQ(P(-X, y, -Z), P(-X, y, Z), P(-X, Y, Z), P(-X, Y, -Z), s, col, o.sl === undefined ? L : o.sl);
  if (!o.nt) lzQ(P(-X, Y, Z), P(X, Y, Z), P(X, Y, -Z), P(-X, Y, -Z), t, ct, 0); if (o.bt) lzQ(P(-X, y, -Z), P(X, y, -Z), P(X, y, Z), P(-X, y, Z), 2, col, 0);
}
function lzCyl(x, y, z, r, h, n, cell, col, top = 0, r2 = r) {
  for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, A = [Math.sin(a), Math.cos(a)], B = [Math.sin(b), Math.cos(b)], [u0, v0, u1, v1] = lzUV(cell), U = [u0 + (u1 - u0) * i / n, v0, u0 + (u1 - u0) * (i + 1) / n, v1];
    lzQ([x + A[0] * r, y, z + A[1] * r], [x + B[0] * r, y, z + B[1] * r], [x + B[0] * r2, y + h, z + B[1] * r2], [x + A[0] * r2, y + h, z + A[1] * r2], cell, col, 0, U);
    lzQ([x + A[0] * r2, y + h, z + A[1] * r2], [x + B[0] * r2, y + h, z + B[1] * r2], [x, y + h + top, z], [x, y + h + top, z], 2, col); }
}
function lzFlush(g) {
  const m = lzMat(); LZ.cull = LZ.cull || [];
  LZB.C.forEach(L => L.forEach((B, f) => {
    if (!B) return; const n = B.n, geo = new THREE.BufferGeometry(), ix = new Uint32Array(n * 6); for (let i = 0; i < n; i++) ix.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
    geo.setAttribute('position', new THREE.BufferAttribute(B.p.slice(0, n * 12), 3)); geo.setAttribute('normal', new THREE.BufferAttribute(B.m.slice(0, n * 16), 4, true)); geo.setAttribute('uv', new THREE.BufferAttribute(B.u.slice(0, n * 8), 2)); geo.setAttribute('aX', new THREE.BufferAttribute(B.x.slice(0, n * 16), 4, true)); geo.setIndex(new THREE.BufferAttribute(ix, 1)); geo.computeBoundingSphere();
    const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; o.matrixAutoUpdate = false; o.userData.lz = 1; LZ.cull.push({ o, s: geo.boundingSphere, far: f ? 62 : 1e9, maxAlt: f ? 48 : 0 }); LZ.tri = (LZ.tri || 0) + n * 2; g.add(o);
  })); LZB.C.clear();
}
