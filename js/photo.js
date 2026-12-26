'use strict';
// ===== 拍照：把眼前的風景存成一張乾淨的照片 =====
// 照片是另外畫的一張圖，只有場景本身：按鈕、說明、對話泡泡、金額、「3D」標籤都不會畫進去。
const PHOTO = { want: false, on: false, url: null, blob: null };

function photoShoot() {
  if (PHOTO.on || PHOTO.want) return;
  const f = document.createElement('div'); f.className = 'ph-flash'; document.body.appendChild(f); setTimeout(() => f.remove(), 420);
  if (POV.active) PHOTO.want = true; else photo2D();                // 3D 要等這一幀畫完才拿得到畫面（photo3D）
}
// 地圖：用乾淨模式重畫一張
function photo2D() {
  const cv = document.createElement('canvas'), k = Math.max(DPR, Math.min(2, 2400 / Math.max(CW, CH))); cv.width = Math.round(CW * k); cv.height = Math.round(CH * k);
  const c = cv.getContext('2d'), hits = HITS; PHOTO.on = true;
  try { render(c, CW, CH, k, T); } finally { PHOTO.on = false; HITS = hits; }
  photoDone(cv);
}
// 3D：povScenery 畫完畫面後呼叫；用兩倍解析度、藏起點餐泡泡再畫一次
function photo3D(draw) {
  PHOTO.want = false;
  const R = POV.renderer, pr = R.getPixelRatio(), hid = [];
  POV.scene.traverse(o => { if (o.userData.ui && o.visible) { o.visible = false; hid.push(o); } });
  R.setPixelRatio(Math.max(pr, 2)); draw();
  const src = R.domElement, cv = document.createElement('canvas'); cv.width = src.width; cv.height = src.height; cv.getContext('2d').drawImage(src, 0, 0);
  hid.forEach(o => { o.visible = true; }); R.setPixelRatio(pr); draw();
  photoDone(cv);
}
function photoDone(cv) {
  cv.toBlob(b => {
    if (!b) { toast('這張沒拍好，再按一次試試'); return; }
    photoClose(); PHOTO.blob = b; PHOTO.url = URL.createObjectURL(b);
    const d = new Date(), z = n => String(n).padStart(2, '0'); PHOTO.name = `蘆洲3D_${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}_${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}.jpg`;
    let file = null; try { file = new File([b], PHOTO.name, { type: 'image/jpeg' }); } catch (e) { /* 舊瀏覽器沒有 File，就只給下載 */ }
    const share = file && navigator.canShare && navigator.canShare({ files: [file] });
    const el = document.createElement('div'); el.id = 'photo'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '拍好的照片');
    el.innerHTML = `<img alt="剛拍的照片"><div class="ph-btns"><button class="btn go" data-a="save">💾 存照片</button>${share ? '<button class="btn" data-a="share">📤 分享</button>' : ''}<button class="btn" data-a="close">繼續逛</button></div><small>手機也可以長按照片儲存</small>`;
    el.querySelector('img').src = PHOTO.url;
    el.onclick = e => {
      const a = e.target.dataset.a; if (!a && e.target !== el) return;
      if (a === 'save') { const l = document.createElement('a'); l.href = PHOTO.url; l.download = PHOTO.name; document.body.appendChild(l); l.click(); l.remove(); toast('照片存好了'); }
      else if (a === 'share') navigator.share({ files: [file] }).catch(() => {});
      else photoClose();
    };
    document.body.appendChild(el);
  }, 'image/jpeg', 0.93);
}
function photoClose() { const e = document.getElementById('photo'); if (e) e.remove(); if (PHOTO.url) { URL.revokeObjectURL(PHOTO.url); PHOTO.url = PHOTO.blob = null; } }
['btn-photo', 'pov-photo', 'stroll-photo'].forEach(id => { if (document.getElementById(id)) document.getElementById(id).onclick = e => { e.currentTarget.blur(); photoShoot(); }; });
window.addEventListener('keydown', e => { if (e.code === 'Escape') photoClose(); else if (e.code === 'KeyP' && POV.active && !e.repeat && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) photoShoot(); });
