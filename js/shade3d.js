'use strict';
// ===== 建築的柔和影子（3D，各級畫質）：整張地圖預先畫一張「影子圖」，地面和牆腳讀一次貼圖就有影子，不用每格重算 =====
const SHADE = { tex: { value: null }, u: { value: 0 }, box: { value: null }, on: false, bad: false };
const SHADE_NO = /^(k_field|k_koi|k_kobune|k_swan|k_saru|k_bridge|parked|boat|pier|bamboo|tree|flag|bridge|redbridge|school|mrt)$/;
const SHADE_GLSL = ` if(gK>.01&&vGw.y<1.2&&vGw.y>-.12){ float sv=texture2D(gS,(vGw.xz-gSb.xy)*gSb.zw).r; diffuseColor.rgb*=1.-gK*sv*(1.-smoothstep(.05,1.2,vGw.y)*.85)*vec3(.62,.56,.44); }\n`;
function shadeInit() { SHADE.box.value = new THREE.Vector4(0, 0, 1, 1); const t = SHADE.tex.value = new THREE.DataTexture(new Uint8Array(4), 1, 1, THREE.RGBAFormat); t.needsUpdate = true; }
function shadeBuild() {
  const W = 1600, H2 = 1440, x0 = MAP.x0 - 6, z0 = MAP.y0 - 6, w = MAP.x1 - MAP.x0 + 12, d = MAP.y1 - MAP.y0 + 12, c = document.createElement('canvas'); c.width = W; c.height = H2; const q = c.getContext('2d', { willReadFrequently: true });
  q.fillStyle = '#000'; q.fillRect(0, 0, W, H2); q.setTransform(W / w, 0, 0, H2 / d, -x0 * W / w, -z0 * H2 / d);
  LP.lots.concat(LP.sheds, Object.values(LP.marks)).forEach(l => { const h = Math.min(4, (l.H || 5) * 0.4); for (let k = 3; k >= 0; k--) { const e = 0.1 + k * 0.3; q.fillStyle = `rgba(255,255,255,${k ? 0.17 : 0.5})`; [0, -0.4 * h].forEach(o => { q.beginPath(); lpRect(l.x, l.z + o, l.w + e * 2, l.d + e * 2 - (l.arc ? 1.6 : 0), l.rot).forEach(([x, z], i) => i ? q.lineTo(x, z) : q.moveTo(x, z)); q.fill(); }); } });   // 太陽偏南：影子往北邊長一點
  const a = q.getImageData(0, 0, W, H2).data, o = new Uint8Array(W * H2); for (let i = 0; i < o.length; i++) o[i] = a[i * 4];
  const t = new THREE.DataTexture(o, W, H2, THREE.LuminanceFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; if (SHADE.tex.value) SHADE.tex.value.dispose(); SHADE.tex.value = t; SHADE.box.value.set(x0, z0, 1 / w, 1 / d); SHADE.on = true;
}
function shadeFrame() {
  if (SHADE.bad) return; const k = ownedShops().map(id => id + shopW(id)).join(); if (!SHADE.on || SHADE.key !== k) { SHADE.key = k; try { shadeBuild(); } catch (e) { SHADE.bad = true; SHADE.u.value = 0; console.warn('建築影子先關掉', e); return; } }
  SHADE.u.value = (GFX.cur && GFX.cur.shadow ? 0.45 : 1) * (1 - darkness() * 0.6) * (1 - RAIN.w * 0.45);   // 有即時影子的畫質：只留牆腳淡淡一圈
}
