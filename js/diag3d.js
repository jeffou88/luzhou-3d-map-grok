'use strict';
// ===== 3D 診斷記錄 =====
// 真手機進 3D 出問題時，模擬器重現不了，所以每一步都記在手機上（localStorage）：
// 就算畫面卡住、整頁重新整理，記錄還在。網址加 ?diag，或上次 3D 沒開成功時，會自動跳出診斷頁讓玩家截圖。
// 診斷頁只在測試網址或網址加 ?diag 時自動跳出；正式網址的一般玩家只記錄、不打擾
const D3 = { on: /[?&]diag\b/.test(location.search), k: 'dj3dDiag', kl: 'dj3dLast', t0: 0, cur: null, runs: null, iv: 0, px: 0, drew: 0, lastF: 0 };
function d3load() { try { return JSON.parse(localStorage.getItem(D3.k)) || []; } catch (e) { return []; } }
function d3save() { try { localStorage.setItem(D3.k, JSON.stringify(D3.runs.slice(-3))); } catch (e) {} }
function d3now() { return Math.round((performance.now() - D3.t0) / 100) / 10; }
function d3(step, x) {
  if (!D3.cur) return;
  D3.cur.s.push([d3now(), step, x == null ? '' : typeof x === 'string' ? x : JSON.stringify(x)]);
  if (D3.cur.s.length > 160) D3.cur.s.splice(40, 1);
  d3save();
}
function d3mark(s) { try { localStorage.setItem(D3.kl, d3now() + 's ' + s); } catch (e) {} }   // 最後一個動作（每次覆蓋，當掉時知道停在哪）
function d3dev() {
  const n = navigator;
  return { ua: n.userAgent, scr: `${screen.width}x${screen.height}@${(window.devicePixelRatio || 1).toFixed(2)}`, vp: `${innerWidth}x${innerHeight}`, mem: n.deviceMemory || '?', cpu: n.hardwareConcurrency || '?' };
}
function d3start() {
  D3.runs = d3load(); D3.t0 = performance.now(); D3.wi = -1; D3.wt = 0; D3.drew = 0; D3.px = 0; D3.lastF = 0;
  D3.cur = { at: new Date().toLocaleString('zh-TW', { hour12: false }), dev: d3dev(), last: '', s: [] };
  try { D3.cur.last = localStorage.getItem(D3.kl) || ''; localStorage.removeItem(D3.kl); } catch (e) {}
  D3.runs.push(D3.cur); d3('開始進 3D');
  clearInterval(D3.iv); D3.iv = setInterval(d3tick, 2000);
}
function d3gl(R) {
  try {
    const gl = R.getContext(), dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const ex = gl.getSupportedExtensions() || [];
    d3('顯示卡', {
      gpu: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER), ver: gl.getParameter(gl.VERSION),
      w2: R.capabilities.isWebGL2, tex: gl.getParameter(gl.MAX_TEXTURE_SIZE), rb: gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),
      vu: gl.getParameter(gl.MAX_VERTEX_UNIFORM_VECTORS), fu: gl.getParameter(gl.MAX_FRAGMENT_UNIFORM_VECTORS), tu: gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS),
      prec: R.capabilities.precision, par: ex.includes('KHR_parallel_shader_compile'), aa: gl.getContextAttributes().antialias,
      tier: GFX.cur ? GFX.cur.id : (GFX.tiers[gfxPick ? GFX.tiers.indexOf(gfxPick()) : 0] || {}).id,
    });
  } catch (e) { d3('顯示卡讀取失敗', String(e && e.message || e)); }
}
function d3info() {
  const R = POV.renderer; if (!R) return {};
  const i = R.info, gl = R.getContext(), m = performance.memory;
  return { pov: POV.active ? 1 : 0, warm: WARM.on ? `${WARM.i}/${WARM.n}` : 0, drew: D3.drew, geo: i.memory.geometries, tex: i.memory.textures, prog: (i.programs || []).length,
    calls: i.render.calls, tri: i.render.triangles, lost: gl.isContextLost() ? 1 : 0, pr: R.getPixelRatio(), heap: m ? Math.round(m.usedJSHeapSize / 1048576) : '?' };
}
function d3tick() {
  if (!D3.cur || !POV.renderer) return;
  const t = d3now(), x = d3info();
  if (t < 90 || x.lost) d3('狀態', x);
  // 看門狗：3D 被收回、或進 3D 40 秒還沒畫出畫面，就先退回 2D，不讓玩家卡在白畫面
  if (POV.active && x.lost) { d3('偵測到 3D 被收回，退回 2D'); povGiveUp('3D 畫面被手機收回了，先切回 2D'); return; }
  // 著色器一直有進度就繼續等（慢手機可能要一兩分鐘）；45 秒完全沒動、或 3 分鐘還畫不出來才放棄
  if (WARM.i !== D3.wi) { D3.wi = WARM.i; D3.wt = t; }
  if (POV.active && !D3.drew && (t - (D3.wt || 0) > 45 || t > 180)) { d3('太久沒進度，退回 2D'); povGiveUp('3D 開不起來，先切回 2D'); return; }
  if (t > 300 && !POV.active) clearInterval(D3.iv);
}
function povGiveUp(msg) {
  GFX.auto = 0; GFX.cur = null;
  try { if (POV.active) exitPOV(); } catch (e) { console.error(e); }
  toast(msg);
  if (D3.on) setTimeout(d3show, 1500);
}
// 畫完一格之後讀畫面正中間的顏色：看得出是真的畫出東西，還是一片白
function d3afterDraw() {
  if (!D3.cur) return;
  if (!D3.drew) d3('第一次畫出 3D 畫面');
  D3.drew++;
  if (D3.drew === 1 || D3.drew === 30 || D3.drew === 300) {
    try {
      const R = POV.renderer, gl = R.getContext(), p = new Uint8Array(4), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
      gl.readPixels(w >> 1, h >> 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p);
      const q = new Uint8Array(4); gl.readPixels(w >> 2, h >> 2, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, q);
      d3('第 ' + D3.drew + ' 格顏色', { c: [...p].join(','), q: [...q].join(','), buf: `${w}x${h}` });
    } catch (e) { d3('讀顏色失敗', String(e.message)); }
  }
}
window.addEventListener('error', e => { if (D3.cur && (POV.active || POV.loading)) d3('錯誤', `${e.message} @${(e.filename || '').split('/').pop()}:${e.lineno}`); });
window.addEventListener('unhandledrejection', e => { if (D3.cur && (POV.active || POV.loading)) d3('錯誤(promise)', String(e.reason && e.reason.message || e.reason)); });
document.addEventListener('visibilitychange', () => { if (D3.cur && POV.active) d3(document.hidden ? '切到背景' : '回到前景'); });
window.addEventListener('pagehide', () => { if (D3.cur && POV.active) d3('離開頁面'); });

// ---------- 診斷頁 ----------
function d3show() {
  const runs = d3load();
  const fmt = r => [`■ ${r.at}`, `手機 ${r.dev.scr} 視窗 ${r.dev.vp} 記憶體 ${r.dev.mem}GB 核心 ${r.dev.cpu}`, r.dev.ua, r.last ? `上一次最後動作：${r.last}` : '', ...r.s.map(([t, s, x]) => `${t}s ${s} ${x}`)].filter(Boolean).join('\n');
  let last = ''; try { last = localStorage.getItem(D3.kl) || ''; } catch (e) {}
  const txt = runs.length ? runs.slice(-2).map(fmt).join('\n\n') + (last ? `\n\n最後動作：${last}` : '') : '還沒有 3D 記錄：先點空拍或 3D 進一次，再回來看。';
  let el = document.getElementById('d3diag');
  if (!el) {
    el = document.createElement('div'); el.id = 'd3diag';
    el.innerHTML = '<div class="d3h"><b>3D 診斷記錄</b><span>請截圖傳給 Claude</span><button data-a="copy">複製</button><button data-a="close">關閉</button></div><pre></pre>';
    document.body.appendChild(el);
    el.querySelector('[data-a=close]').onclick = () => el.remove();
    el.querySelector('[data-a=copy]').onclick = () => { try { navigator.clipboard.writeText(el.querySelector('pre').textContent); toast('已複製'); } catch (e) {} };
  }
  el.querySelector('pre').textContent = txt;
}
// ?diag：一步完成——開機好了自動進 3D，畫面下半部即時顯示記錄，跑完或被收回會停在記錄上，直接截圖就好
function d3live() {
  let el = document.getElementById('d3diag'); if (!el) { d3show(); el = document.getElementById('d3diag'); }
  el.classList.add('live');
  const tick = () => {
    if (!document.getElementById('d3diag')) return;
    const r = D3.cur; let last = ''; try { last = localStorage.getItem(D3.kl) || ''; } catch (e) {}
    const st = r ? r.s.filter(q => q[1] === '狀態') : [], gpu = r && r.s.find(q => q[1] === '顯示卡');
    const lines = r ? [`■ ${r.at}  ${r.dev.scr} 記憶體 ${r.dev.mem}GB`, r.dev.ua.replace(/^Mozilla\/5\.0 /, ''), gpu ? `顯示卡 ${gpu[2]}` : '',
      ...r.s.filter(q => q[1] !== '狀態' && q[1] !== '顯示卡').map(([t, s, x]) => `${t}s ${s} ${x}`), st.length ? `${st[st.length - 1][0]}s 目前 ${st[st.length - 1][2]}` : ''].filter(Boolean) : ['準備進 3D…'];
    if (last) lines.push('最後動作：' + last);
    const done = r && (D3.drew >= 30 || r.s.some(q => /收回|退回|離開 3D/.test(q[1])) && !POV.retryA && !r.s.some(q => /重試/.test(q[1])));
    lines.push(done ? '✅ 記錄完成，請截圖傳給 Claude' : '⏳ 3D 準備中，請等到出現「記錄完成」再截圖（' + (r ? d3now() : 0) + ' 秒）');
    const pre = el.querySelector('pre'); pre.textContent = lines.join('\n');
    if (!done) setTimeout(tick, 1000);
  };
  tick();
}
if (/[?&]diag\b/.test(location.search)) {
  D3.on = true;
  const go = () => {
    const ld = document.getElementById('loading');
    if (ld && !ld.classList.contains('done') && !ld.classList.contains('hidden')) return setTimeout(go, 500);   // 等開機畫面收掉
    setTimeout(() => {
      document.querySelectorAll('[data-lg=skip],[data-gt=ok]').forEach(b => b.click());
      try { hidePanelModal(); } catch (e) {} try { document.getElementById('modal').classList.add('hidden'); } catch (e) {}
      d3live(); try { droneEnter(); } catch (e) { d3('進 3D 失敗', String(e.message)); }
    }, 1500);
  };
  setTimeout(go, 1000);
}
// 上次 3D 沒開成功（整頁重新載入）：測試網址開機就把診斷頁打開
setTimeout(() => { let f = null; try { f = localStorage.getItem('dj3dTry'); } catch (e) {} if (f && D3.on && !/[?&]diag\b/.test(location.search)) setTimeout(d3show, 2500); }, 500);
