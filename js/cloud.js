'use strict';
// ===== 手機號碼存檔同步：換手機、換電腦都能接著玩 =====
// 同一個手機號碼一次只能在一台設備玩：新設備登入後，舊設備下次同步時就會被登出。
// 後台在「點餐系統」Supabase：game_login 登入（接手這個號碼）、game_save 存檔、game_alive 查有沒有被別台接手。
const CL_DEV = 'dj_device', CL_SKIP = 'dj_login_skip';
let clTimer = null, clKicked = false, clBusy = false;

function clDevice() {
  let d = '';
  try { d = localStorage.getItem(CL_DEV) || ''; } catch (e) { /* ignore */ }
  if (!d) {
    d = 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
    try { localStorage.setItem(CL_DEV, d); } catch (e) { /* ignore */ }
  }
  return d;
}
function clSnapshot() { saveGame(); try { return JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { return null; } }
const clFresh = st => !st || ((st.level || 1) <= 1 && ((st.stats && st.stats.served) || 0) < 5);

// 用雲端存檔取代這台的進度：寫進本機存檔後重新載入
function clAdopt(state) {
  resetting = true; // 擋住關頁時的自動存檔，免得舊進度又寫回去
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
  location.reload();
}
async function clUpload() {
  if (!RD.phone || clKicked || resetting) return;
  const st = clSnapshot();
  if (!st) return;
  try {
    const j = await rdCall('game_save', { p_phone: RD.phone, p_device: clDevice(), p_state: st });
    if (j && j.kicked) clOnKicked();
  } catch (e) { /* 網路斷了，下次再存 */ }
}
// 關頁面時盡量送出最後一次存檔
function clBeacon() {
  if (!RD.phone || clKicked || resetting) return;
  const st = clSnapshot();
  if (!st) return;
  const body = JSON.stringify({ p_phone: RD.phone, p_device: clDevice(), p_state: st });
  if (body.length > 60000) return; // keepalive 只能送 64KB 以內，太大就靠定時存檔
  try {
    fetch(RD_API + 'game_save', { method: 'POST', keepalive: true, body,
      headers: { apikey: RD_KEY, Authorization: 'Bearer ' + RD_KEY, 'Content-Type': 'application/json' } });
  } catch (e) { /* ignore */ }
}
async function clAlive() {
  if (!RD.phone || clKicked) return;
  try {
    const j = await rdCall('game_alive', { p_phone: RD.phone, p_device: clDevice() });
    if (j && j.kicked) clOnKicked();
  } catch (e) { /* ignore */ }
}
function clStart() {
  clearInterval(clTimer);
  clTimer = setInterval(clUpload, 30000);
}

const clInfo = st => `等級 Lv${(st && st.level) || 1}・金幣 ${fmt((st && st.coins) || 0)}・<i class="ico-gem"></i>${fmt(Math.floor((st && st.gems) || 0))}`;

// 登入：接手這個號碼，看雲端有沒有存檔
async function clLogin(phone, done) {
  if (clBusy) return;
  clBusy = true;
  try {
    const j = await rdCall('game_login', { p_phone: phone, p_device: clDevice() });
    if (!j || !j.ok) { SFX.error(); toast((j && j.msg) || '暫時無法登入，請再試一次'); return; }
    if (phone !== RD.phone) RD.pend = null;
    RD.phone = phone; RD.view = ''; rdSave();
    clKicked = false;
    try { localStorage.removeItem(CL_SKIP); } catch (e) { /* ignore */ }
    const local = clSnapshot();
    if (j.has_save && j.state) {
      if (clFresh(local)) { clAdopt(j.state); return; }
      if (clFresh(j.state)) { await clUpload(); clStart(); toast('登入成功，進度會自動存到雲端'); if (done) done(); return; }
      // 兩邊都有進度：請玩家選
      showModal(`<div class="lvup"><i class="ico-gem rd-hero-gem"></i></div><h3>要用哪一份進度？</h3>
        <div class="cl-pick"><b>這台設備</b><span>${clInfo(local)}</span></div>
        <div class="cl-pick"><b>雲端存檔</b><span>${clInfo(j.state)}</span></div>
        <p class="cl-warn">沒選的那份會被取代，無法復原。</p>`,
        [{ label: '用這台的', cls: 'pick', fn: async () => { await clUpload(); clStart(); toast('已用這台的進度'); if (done) done(); } },
         { label: '用雲端的', cls: 'pick', fn: () => clAdopt(j.state) }]);
      return;
    }
    await clUpload(); clStart();
    toast('登入成功，進度會自動存到雲端');
    if (done) done();
  } catch (e) { SFX.error(); toast('網路連線失敗，請再試一次'); }
  finally { clBusy = false; }
}
function clLogout() {
  clearInterval(clTimer); clTimer = null;
  RD.phone = ''; RD.pend = null; rdStop(); rdSave();
  try { localStorage.setItem(CL_SKIP, '1'); } catch (e) { /* ignore */ }
}
// 這個號碼已在別台登入
function clOnKicked() {
  if (clKicked) return;
  clKicked = true;
  clearInterval(clTimer); clTimer = null;
  const ph = RD.phone;
  showModal(`<div class="lvup"><i class="ico-phone"></i></div><h3>已在另一台設備登入</h3>
    <p>手機號碼 ${rdMask(ph)} 正在另一台設備上玩，這台先停止存檔。</p>
    <p class="cl-note">在這台繼續的話，會改用最新的雲端進度，另一台會被登出。</p>`,
    [{ label: '登出這台', fn: () => { clLogout(); updateHUD(); if (panel === 'redeem') renderPanel(); } },
     { label: '在這台繼續', cls: 'go', fn: async () => {
        try {
          const j = await rdCall('game_login', { p_phone: ph, p_device: clDevice() });
          if (j && j.ok && j.state) { clAdopt(j.state); return; }
          clKicked = false; clStart();
        } catch (e) { clKicked = false; toast('網路連線失敗，請再試一次'); }
      } }]);
}

// ---------- 開場：請玩家輸入手機號碼（可以先玩再說） ----------
function showLogin() {
  if (document.getElementById('login')) return;
  const t = document.createElement('div');
  t.id = 'login';
  t.innerHTML = `<div class="lg-card" role="dialog" aria-label="輸入手機號碼">
      <div class="lg-title">正大永和豆漿</div>
      <h3>輸入手機號碼，開始玩</h3>
      <p>換手機、換電腦都能接著玩，<br><b>遊戲寶石</b>還能到<b>正大豆漿</b>點餐機折抵消費！</p>
      <input id="lg-phone" type="tel" inputmode="numeric" maxlength="10" placeholder="例：0912345678" autocomplete="tel">
      <div class="lg-btns"><button class="btn" data-lg="skip">先玩再說</button><button class="btn go" data-lg="ok">開始</button></div>
      <p class="lg-note">不用密碼，只用來存進度和折抵，不會傳簡訊。<br>同一個號碼一次只能在一台設備玩。</p>
    </div>`;
  const submit = () => {
    const ph = ($('#lg-phone').value || '').replace(/\D/g, '');
    if (!/^09\d{8}$/.test(ph)) { SFX.error(); toast('請輸入 09 開頭的 10 碼手機號碼'); return; }
    clLogin(ph, () => { t.remove(); document.body.classList.remove('lg-on'); });
  };
  t.addEventListener('click', e => {
    const b = e.target.closest('[data-lg]');
    if (!b) return;
    if (b.dataset.lg === 'skip') { try { localStorage.setItem(CL_SKIP, '1'); } catch (x) { /* ignore */ } t.remove(); document.body.classList.remove('lg-on'); SFX.tap(); return; }
    submit();
  });
  t.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'lg-phone') submit(); });
  document.body.appendChild(t);
  document.body.classList.add('lg-on');
}

function initCloud() {
  let skip = false;
  try { skip = localStorage.getItem(CL_SKIP) === '1'; } catch (e) { /* ignore */ }
  if (RD.phone) { clAlive(); clStart(); }
  else if (!skip) showLogin();
  document.addEventListener('visibilitychange', () => { if (document.hidden) clBeacon(); else clAlive(); });
  window.addEventListener('pagehide', clBeacon);
}
