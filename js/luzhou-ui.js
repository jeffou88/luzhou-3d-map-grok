'use strict';
// ===== 蘆洲區 3D 觀光地圖互動介面與啟動器（無經營介面，直接進入《豆漿大亨》3D 空拍與散步引擎）=====

window.LZ_CAT = 'all';
window.LZ_SHOW_TAGS = true;
let lzActiveSpot = null;
let lzLoopOn = false;
let lzLastT = 0;

function lzSetTimeMode(mode) {
  S.timeMode = mode;
  if (mode === 'day') S.clock = 10.5 * 60;
  else if (mode === 'sunset') S.clock = 17.85 * 60;
  else S.clock = 20.85 * 60;
  document.querySelectorAll('#lz-time button').forEach(b => b.classList.toggle('on', b.dataset.mode === mode));
  if (typeof droneTags === 'function' && DRONE.on) droneTags();
}

function lzSetCategory(cat) {
  window.LZ_CAT = cat;
  document.querySelectorAll('#lz-cats button').forEach(b => b.classList.toggle('on', b.dataset.cat === cat));
  if (typeof droneTags === 'function' && DRONE.on) droneTags();
}

function lzNearestSpotText(x, z) {
  if (!LZ.spots.length) return '蘆洲區';
  let best = null, bd = Infinity;
  for (let i = 0; i < LZ.spots.length; i++) {
    const sp = LZ.spots[i], d = Math.hypot(sp.x - x, sp.z - z);
    if (d < bd) { bd = d; best = sp; }
  }
  if (!best) return '蘆洲區';
  const m = Math.round(bd * 6.9);
  return '靠近 ' + (best.shortName || best.name) + ' ' + m + 'm';
}

function lzSpeak(text) {
  if (!('speechSynthesis' in window)) { toast('此瀏覽器不支援語音導覽'); return; }
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'zh-TW';
    u.rate = 1.02;
    window.speechSynthesis.speak(u);
    toast('🔊 正在播放繁體中文語音導覽');
  } catch (e) {
    toast('語音導覽無法播放');
  }
}

function lzOpenSpot(id) {
  const sp = LZ.spotMap.get(id);
  if (!sp) return;
  lzActiveSpot = sp;
  const card = document.getElementById('lz-card');
  if (!card) return;
  const isSoy = sp.category === 'soy';
  const mapUrl = sp.googleMapsUrl || ('https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(sp.name + ' ' + (sp.address || '新北市蘆洲區')));
  const orderBtn = sp.orderUrl
    ? '<a class="lz-btn lz-btn-order" href="' + sp.orderUrl + '" target="_blank" rel="noopener">🛒 快一點先點餐</a>'
    : '';
  card.classList.toggle('is-soy', isSoy);
  card.innerHTML =
    '<div class="lz-card-head">' +
      '<div><span class="lz-badge ' + (isSoy ? 'soy' : '') + '">' + (sp.icon || '📍') + ' ' + (sp.badge || '蘆洲地標') + '</span>' +
      '<h3>' + sp.name + '</h3></div>' +
      '<button id="lz-card-close" aria-label="關閉">✕</button>' +
    '</div>' +
    '<p class="lz-desc">' + (sp.highlight || '') + '</p>' +
    '<div class="lz-meta">' +
      '<div><b>📍 地址</b><span>' + (sp.address || '新北市蘆洲區') + '</span></div>' +
      '<div><b>🕒 營業</b><span>' + (sp.openHours || '依現場公告為準') + '</span></div>' +
      (sp.mrt ? '<div><b>🚇 交通</b><span>' + sp.mrt + '</span></div>' : '') +
      (sp.stayMinutes ? '<div><b>⏱️ 建議停留</b><span>約 ' + sp.stayMinutes + ' 分鐘</span></div>' : '') +
    '</div>' +
    '<div class="lz-actions">' +
      orderBtn +
      '<button class="lz-btn lz-btn-primary" id="lz-act-walk">🚶 在此散步</button>' +
      '<button class="lz-btn" id="lz-act-fly">🚁 空拍飛過去</button>' +
      (sp.guideLine ? '<button class="lz-btn" id="lz-act-voice">🔊 語音導覽</button>' : '') +
      '<a class="lz-btn" href="' + mapUrl + '" target="_blank" rel="noopener">🗺️ Google 地圖</a>' +
    '</div>';
  card.classList.remove('hidden');
  document.getElementById('lz-card-close').onclick = lzCloseSpot;
  document.getElementById('lz-act-walk').onclick = () => lzWalkAtSpot(sp.id);
  document.getElementById('lz-act-fly').onclick = () => lzFlyToSpot(sp.id);
  const vb = document.getElementById('lz-act-voice');
  if (vb) vb.onclick = () => lzSpeak(sp.guideLine);
}

function lzCloseSpot() {
  lzActiveSpot = null;
  const card = document.getElementById('lz-card');
  if (card) card.classList.add('hidden');
}

function lzOpenSpotPicker() {
  const modal = document.getElementById('modal');
  if (!modal) return;
  const groups = [
    ['🥛 正大永和豆漿', LZ.spots.filter(s => s.category === 'soy')],
    ['🏛️ 蘆洲景點與古蹟', LZ.spots.filter(s => s.category === 'attraction')],
    ['🍜 切仔麵老店', LZ.spots.filter(s => s.category === 'noodle')],
    ['🏮 夜市與在地美食', LZ.spots.filter(s => s.category === 'market')],
  ];
  modal.innerHTML =
    '<div class="modal-box lz-picker">' +
      '<h3>📍 蘆洲 16 處景點與美食</h3>' +
      '<div class="lz-pick-scroll">' +
        groups.map(([title, list]) =>
          '<div class="lz-pick-sec">' + title + '</div>' +
          '<div class="lz-pick-grid">' +
            list.map(sp => '<button class="lz-pick-item ' + (sp.category === 'soy' ? 'soy' : '') + '" data-id="' + sp.id + '">' + (sp.icon || '📍') + ' ' + (sp.shortName || sp.name) + '</button>').join('') +
          '</div>'
        ).join('') +
      '</div>' +
      '<div class="modal-btns"><button class="btn go" id="lz-pick-close">繼續探索</button></div>' +
    '</div>';
  modal.classList.remove('hidden');
  modal.querySelectorAll('.lz-pick-item').forEach(b => {
    b.onclick = () => {
      modal.classList.add('hidden');
      lzOpenSpot(b.dataset.id);
      lzFlyToSpot(b.dataset.id);
    };
  });
  document.getElementById('lz-pick-close').onclick = () => modal.classList.add('hidden');
}

function lzFlyToSpot(id) {
  const sp = LZ.spotMap.get(id);
  if (!sp || !POV.a) return;
  if (!DRONE.on) droneStart(POV.a, null, false);
  const o = { id: sp.id, name: sp.shortName || sp.name, cx: sp.x, cy: sp.z, w: 12, h: 7 };
  droneAuto(true, o);
  toast('🚁 空拍機飛往「' + o.name + '」');
}

let lzHere = null;   // 剛抵達的景點：走開之前說明卡都先介紹它
// 景點正面看得到整棟、又站得住的位置
function lzSpotFront(sp) {
  const rot = sp.rot || 0;
  let best = null, bs = 1e9;   // 站在正面看得到整棟的地方：由近到遠、由中間到兩側找一個走得到的點
  for (let f = 4.6; f < 13; f += 0.5) for (let e = -4; e <= 4; e += 0.5) { const o = sp.d / 2 + f, x = sp.x + Math.sin(rot) * o + Math.cos(rot) * e, z = sp.z + Math.cos(rot) * o - Math.sin(rot) * e, k = Math.abs(f - Math.max(5.5, sp.w * 0.72)) + Math.abs(Math.abs(e) - 2) * 0.5; if (k >= bs || !walkFree(x, z, x, z)) continue; let see = 1; for (let t = 0; t < 1; t += 0.04) { const g = lpAt(x + (sp.x + Math.sin(rot) * sp.d / 2 - x) * t, z + (sp.z + Math.cos(rot) * sp.d / 2 - z) * t); if (g === 3 || g === 8 || (g === 7 && t < 0.88)) { see = 0; break; } } if (see && !LP.lots.some(l => { const dx = x - l.x, dz = z - l.z; if (dx * dx + dz * dz > 400) return false; const c = Math.cos(l.rot), s = Math.sin(l.rot); return Math.abs(dx * c - dz * s) < l.w / 2 + 0.4 && Math.abs(dx * s + dz * c) < l.d / 2 + 0.4; }) && !LZ.trees.some(q => Math.hypot(q[0] - x, q[1] - z) < 1.8) && !SCENE_LAMPS.some(q => Math.hypot(q[0] - x, q[1] - z) < 1)) { bs = k; best = [x, z]; } }
  return best || [sp.x + Math.sin(rot) * (sp.d / 2 + 5), sp.z + Math.cos(rot) * (sp.d / 2 + 5)];
}

function lzWalkAtSpot(id) {
  const sp = LZ.spotMap.get(id);
  if (!sp || !POV.a) return;
  lzCloseSpot();
  if (DRONE.on) droneStop(true);
  // 降落在地標前方的開闊街道上，略偏斜角讓整棟建築招牌與街景一次入鏡、絕不貼牆
  const rot = sp.rot || 0;
  [POV.a.x, POV.a.y] = lzSpotFront(sp);
  POV.yaw = id === 'breeze-canal' ? rot + Math.PI - 0.5 : Math.atan2(-(sp.x - POV.a.x), -(sp.z - POV.a.y));   // 運河是看水，不是看涼亭
  lzHere = [id, POV.a.x, POV.a.y];
  POV.pitch = -0.02;
  POV.lookY = 0; POV.lookP = 0;
  walkShow(true);
  toast('🚶 已抵達「' + (sp.shortName || sp.name) + '」，開始第一人稱散步！');
}

function lzWalkAsPedestrian(p) {
  if (!p || !POV.a) return;
  lzCloseSpot();
  if (DRONE.on) droneStop(true);
  POV.a.x = p.x;
  POV.a.y = p.z;
  POV.yaw = p.yaw || 0;
  POV.pitch = -0.02;
  POV.lookY = 0; POV.lookP = 0;
  walkShow(true);
  toast('🚶 換成這位路人的視角，開始散步！');
}

function lzSetStartView() {
  if (!POV.a) return;
  if (!DRONE.on) droneStart(POV.a, null, false);
  droneAuto(false);
  DRONE.rise = 0;
  DRONE.v = [0, 0, 0];
  // 初始視角：民權路開闊車道中央、正大永和豆漿正大店正對面，高度 3 公尺，平視微俯看向店面與街景
  const sp = LZ.spotMap.get('zhengda-main');
  const tx = sp ? sp.x : 93.34, tz = sp ? sp.z : 6.8;
  // 沿民權路往西退開一段，斜看店面與前方街景，避免鏡頭貼在招牌上
  const x = tx - 9, z = -1.6;
  DRONE.p = [x, 2.7, z];
  POV.yaw = Math.atan2(-(tx - x), -(tz - z));
  POV.pitch = -0.06;
  POV.lookY = 0; POV.lookP = 0;
}

function lzSetOverview() {
  if (!POV.a) return;
  if (!DRONE.on) droneStart(POV.a, null, false);
  droneAuto(false);
  DRONE.rise = 0;
  DRONE.v = [0, 0, 0];
  // 黃金鳥瞰機位：正南偏東高空俯瞰完整 54×42 蘆洲方塊微縮地圖（左見微風運河與成蘆橋，中見蘆洲李宅，右見湧蓮寺／夜市／正大店／福安宮）
  DRONE.p = [-10, 260, 295];
  POV.yaw = 0.02;
  POV.pitch = -0.80;
  POV.lookY = 0; POV.lookP = 0;
}

function lzShare() {
  const url = location.href;
  const text = '來逛「蘆洲區 3D 互動觀光地圖」！用空拍機飛過湧蓮寺、福安宮、蘆洲李宅、微風運河與正大永和豆漿，還能點路人進街景散步：' + url;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => toast('🔗 已複製分享連結與文案！')).catch(() => toast('🔗 網址：' + url));
  } else {
    toast('🔗 網址：' + url);
  }
}

// 3D 畫布點擊偵測：點路人立刻切換第一人稱散步、點地標開啟觀光資訊卡
function lzBindCanvasClick() {
  const canvas = document.getElementById('povcanvas');
  if (!canvas) return;
  let downPos = null;
  canvas.addEventListener('pointerdown', e => { downPos = { x: e.clientX, y: e.clientY }; });
  canvas.addEventListener('pointerup', e => {
    if (!downPos || !POV.cam || !LZ.clickables.length) return;
    const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
    downPos = null;
    if (dist > 6) return;
    const rect = canvas.getBoundingClientRect(), who = DRONE.on || POV.a ? crowdPick(e.clientX, e.clientY, rect) : null;
    if (who) { lzWalkAsPedestrian({ x: who.x, z: who.z, yaw: who.r + Math.PI }); return; }
    const ndc = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, POV.cam);
    const hits = ray.intersectObjects(LZ.clickables, false);
    if (!hits.length) return;
    for (let i = 0; i < hits.length; i++) {
      const ud = hits[i].object.userData;
      if (ud && ud.spotId) { lzOpenSpot(ud.spotId); return; }
    }
  });
}

// 第一人稱靠近地標自動浮出 1 句導覽詞＋一鍵朗讀
let lzLastNearId = null;
function lzCheckFpvNearby() {
  const bar = document.getElementById('lz-fpv-guide');
  if (!bar) return;
  if (!POV.active || DRONE.on || !POV.a) { bar.classList.add('hidden'); return; }
  let best = null, bd = 18;
  for (let i = 0; i < LZ.spots.length; i++) {
    const sp = LZ.spots[i], d = Math.hypot(sp.x - POV.a.x, sp.z - POV.a.y);
    if (d < bd) { bd = d; best = sp; }
  }
  if (lzHere) { if (Math.hypot(POV.a.x - lzHere[1], POV.a.y - lzHere[2]) < 5) best = LZ.spotMap.get(lzHere[0]); else lzHere = null; }
  if (!best) { bar.classList.add('hidden'); lzLastNearId = null; return; }
  if (lzLastNearId !== best.id) {
    lzLastNearId = best.id;
    bar.innerHTML =
      '<div class="lz-fg-txt"><b>' + (best.icon || '📍') + ' ' + best.name + '</b><span>' + (best.guideLine || best.highlight || '') + '</span></div>' +
      '<div class="lz-fg-btns">' +
        (best.guideLine ? '<button id="lz-fg-say">🔊</button>' : '') +
        '<button id="lz-fg-info">詳情</button>' +
      '</div>';
    const sb = document.getElementById('lz-fg-say');
    if (sb) sb.onclick = () => lzSpeak(best.guideLine);
    document.getElementById('lz-fg-info').onclick = () => lzOpenSpot(best.id);
  }
  bar.classList.remove('hidden');
}

// 主渲染迴圈
function lzTick(now) {
  if (!lzLoopOn) return;
  requestAnimationFrame(lzTick);
  const dt = Math.min(0.05, lzLastT ? (now - lzLastT) / 1000 : 0.016);
  lzLastT = now;
  const T = now / 1000;
  if (POV.active && POV.renderer && POV.a) {
    povFrame(dt, T);
    if (!DRONE.on && typeof droneTags === 'function') droneTags();
    lzCheckFpvNearby();
    lzMapFrame(T);
  }
}

// 供自動化驗收與快捷控制使用的 API
window.LZ_API = {
  setTimeMode: lzSetTimeMode,
  setCategory: lzSetCategory,
  openSpot: lzOpenSpot,
  closeSpot: lzCloseSpot,
  flyToSpot: lzFlyToSpot,
  walkAtSpot: lzWalkAtSpot,
  setOverview: lzSetOverview,
  setCamera: (x, y, z, yaw, pitch, isFpv = false) => {
    if (!POV.a) return;
    if (isFpv) {
      if (DRONE.on) droneStop(true);
      POV.a.x = x; POV.a.y = z;
      POV.yaw = yaw; POV.pitch = pitch; POV.lookY = 0; POV.lookP = 0;
      walkShow(true);
    } else {
      if (!DRONE.on) droneStart(POV.a, null, false);
      droneAuto(false); DRONE.rise = 0; DRONE.v = [0, 0, 0];
      DRONE.p = [x, y, z];
      POV.yaw = yaw; POV.pitch = pitch; POV.lookY = 0; POV.lookP = 0;
    }
    povFrame(0.016, performance.now() / 1000);
  },
  getSpot: id => LZ.spotMap.get(id),
};

async function lzBoot() {
  // 綁定頂部觀光地圖控制項
  document.querySelectorAll('#lz-cats button').forEach(b => { b.onclick = () => lzSetCategory(b.dataset.cat); });
  document.querySelectorAll('#lz-time button').forEach(b => { b.onclick = () => lzSetTimeMode(b.dataset.mode); });
  const sh = document.getElementById('lz-share'); if (sh) sh.onclick = lzShare;
  const tb = document.getElementById('lz-tags-btn');
  if (tb) tb.onclick = () => {
    window.LZ_SHOW_TAGS = !window.LZ_SHOW_TAGS;
    tb.classList.toggle('on', window.LZ_SHOW_TAGS);
    tb.setAttribute('aria-pressed', String(window.LZ_SHOW_TAGS));
    if (typeof droneTags === 'function') droneTags();
    toast(window.LZ_SHOW_TAGS ? '🏷️ 已顯示地標標籤' : '🏷️ 已隱藏地標標籤');
  };
  const ov = document.getElementById('lz-overview'); if (ov) ov.onclick = () => { lzCloseSpot(); lzSetOverview(); toast('🗺️ 回到蘆洲全區鳥瞰'); };
  const rl = document.getElementById('lz-reload'); if (rl) rl.onclick = () => location.reload();

  try {
    const [startX, startZ] = [0, 0];
    const walker = { kind: 'walk', id: 0, pax: '遊客', look: (typeof randomLook === 'function') ? randomLook() : {}, x: startX, y: startZ };
    await enterPOV(walker);
    lzBindCanvasClick();
    // 預設以《豆漿大亨》空拍機鳥瞰全蘆洲
    droneStart(walker, null, false);
    walkShow(true); lzSetStartView();
    lzLoopOn = true;
    requestAnimationFrame(lzTick);
  } catch (e) {
    console.error('蘆洲 3D 地圖啟動失敗', e);
    toast('3D 地圖載入失敗：' + (e && e.message ? e.message : e), 8000);
  } finally {
    const ld = document.getElementById('loading');
    if (ld) ld.classList.add('done');
    if (window.LD_TIP) clearInterval(window.LD_TIP);
  }
}

window.addEventListener('DOMContentLoaded', lzBoot);
