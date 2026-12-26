'use strict';
// ===== 店面風格：牆、地板、招牌一次換掉（2D、3D 同一組顏色），只換外觀，不影響客人和寶石 =====
// 顏色直接蓋掉 SHOP_DEFS 裡的那幾格，畫圖的地方都不用改。每家店各買各的，買過可以隨時換回來。
// wall：左上、左磁磚、右上、右磁磚；floor：外場深淺、廚房深淺
const LOOKS = [
  { id: 'mach', n: '京町家', e: '🍵', price: 20000, d: '焦茶木牆、藺草色地板，招牌像老茶舖', wall: ['#efe4cc', '#7a5a42', '#e6d9bd', '#6c4e38'], floor: ['#cdbf8e', '#dbcfa4', '#b9ab7c', '#c7ba8d'], sign: ['#2f2a26', '#f3e3c0', '#120f0d'] },
  { id: 'ice', n: '老冰果室', e: '🍧', price: 50000, d: '薄荷綠磁磚、磨石子地，阿公那一輩的味道', wall: ['#f6faf3', '#8fcfc0', '#ecf4ea', '#7fbfb1'], floor: ['#dcd8cd', '#cfe3da', '#c6c3b8', '#b9d0c6'], sign: ['#1f8f7d', '#fff3c9', '#0c4a40'] },
  { id: 'sakura', n: '櫻花小店', e: '🌸', price: 90000, d: '淡粉牆面配奶油色地板，春天整年不打烊', wall: ['#fff4f5', '#f2b6c6', '#fbe9ec', '#e8a5b7'], floor: ['#f0d6cd', '#fbefe9', '#e2c4bb', '#eedcd4'], sign: ['#d3628a', '#ffffff', '#7a2546'] },
  { id: 'sea', n: '海邊小屋', e: '🌊', price: 150000, d: '白牆藍磚，好像轉角就是湯海町', wall: ['#fbfdff', '#7fb0da', '#edf4fa', '#6fa0cb'], floor: ['#d5e2ea', '#f1f7fa', '#bccdd8', '#d3e0e8'], sign: ['#25609f', '#ffffff', '#0f3157'] },
  { id: 'yoru', n: '深夜食堂', e: '🌙', price: 250000, d: '暗木牆、暖黃字，越晚越有味道', wall: ['#5a4b40', '#3a2e27', '#4f4138', '#322721'], floor: ['#94795f', '#a68b70', '#786250', '#87705c'], sign: ['#191411', '#ffa552', '#000000'] },
  { id: 'gold', n: '金碧輝煌', e: '👑', price: 500000, d: '朱紅配金箔，老字號的大場面', wall: ['#fbeecb', '#b93227', '#f3e2b6', '#a42a20'], floor: ['#e2c07a', '#f2deaf', '#c9a660', '#dcc18c'], sign: ['#8e1b16', '#ffd75a', '#3f0705'] },
];
const LOOK_KEYS = ['wall', 'floor', 'floorFlat', 'floorVox', 'board', 'boardText', 'boardInk'], LOOK_BASE = {}, LOOK_TRY = {};
Object.keys(SHOP_DEFS).forEach(id => { LOOK_BASE[id] = {}; LOOK_KEYS.forEach(k => { LOOK_BASE[id][k] = SHOP_DEFS[id][k]; }); });
const lookNow = id => LOOK_TRY[id] !== undefined ? LOOK_TRY[id] : (S.shops[id] && S.shops[id].look) || '';
function lookSync() {
  Object.keys(SHOP_DEFS).forEach(id => { const l = LOOKS.find(q => q.id === lookNow(id)); Object.assign(SHOP_DEFS[id], l ? { wall: l.wall, floor: l.floor, floorFlat: l.floor, floorVox: l.floor, board: l.sign[0], boardText: l.sign[1], boardInk: l.sign[2] } : LOOK_BASE[id]); });
}
const lookOwn = id => S.shops[CUR].looks || (S.shops[CUR].looks = []);
function lookUse(id) {
  const l = LOOKS.find(q => q.id === id), sh = S.shops[CUR], own = lookOwn();
  if (l && !own.includes(id)) { if (S.coins < l.price) { SFX.error(); toast('金幣不足'); return; } S.coins -= l.price; S.fin.land += l.price; own.push(id); SFX.levelUp(); confetti(); closePanel(); toast(`${l.e} 「${SHOP_DEFS[CUR].name}」換上${l.n}風格！`); } else { SFX.buy(); renderPanel(); }
  delete LOOK_TRY[CUR]; sh.look = id; lookSync(); saveGame(); updateHUD(); if (panel) renderPanel();
}
// 先試再買：收起面板看六秒，再換回來
let lookT = 0;
function lookTry(id) {
  const sid = CUR, l = LOOKS.find(q => q.id === id); LOOK_TRY[sid] = id; lookSync(); closePanel(); SFX.tap(); toast(`${l.e} 試看「${l.n}」，六秒後換回來`); clearTimeout(lookT);
  lookT = setTimeout(() => { delete LOOK_TRY[sid]; lookSync(); if (!panel && !POV.active && CUR === sid && document.getElementById('modal').classList.contains('hidden')) furTab = 'look', openPanel('furniture'); }, 6000);
}
function lookHTML() {
  const now = (S.shops[CUR].look || ''), own = lookOwn(), chip = (w, f, s) => `<span class="emo look" style="background:linear-gradient(${s[0]} 0 26%,${w[0]} 26% 56%,${w[1]} 56% 74%,${f[0]} 74%)"><i style="color:${s[1]}">店</i></span>`, B = LOOK_BASE[CUR];
  const row = (c, id, n, d, r) => `<div class="card">${c}<div class="info"><b>${n}</b><small>${d}</small></div>${r}</div>`, use = id => now === id ? '<span class="tag own">使用中</span>' : `<button class="btn go" data-act="look" data-id="${id}">換上</button>`;
  return `<div class="sec">店面風格</div><p class="hint">牆面、地板和招牌整組換掉，走進 3D 也看得到。每家店分開買，買過的隨時能換。</p>` + row(chip(B.wall, B.floorVox, [B.board, B.boardText]), '', '開店時的樣子', '最熟悉的那一間', use('')) +
    LOOKS.map(l => row(chip(l.wall, l.floor, l.sign), l.id, `${l.e} ${l.n}`, l.d, own.includes(l.id) ? use(l.id) : `<div class="staff-btns"><button class="btn" data-act="looktry" data-id="${l.id}">試看</button>${priceBtn('look', `data-id="${l.id}"`, l.price, '換裝')}</div>`)).join('');
}
