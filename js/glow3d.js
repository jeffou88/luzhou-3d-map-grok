'use strict';
// ===== 夜燈與雲影（只在 3D）：整張地圖一張「燈光圖」，燈籠、窗戶、攤車、路燈照亮附近的地面、牆、樹和人；名所由下往上打燈。
// 白天則是雲影慢慢飄過。全部在原本的著色器裡多讀一次貼圖，不多畫任何東西；算不出來就當作沒有燈，遊戲照常。=====
const GLOW = { W: 1400, H: 1260, x0: 0, z0: 0, sx: 1, sz: 1, tex: { value: null }, box: { value: null }, u: { value: null }, c: { value: null } };   // u：x 燈光、y 雲影、z 時間
function glowPatch(R) {
  const C = THREE.ShaderChunk; GLOW.u.value = new THREE.Vector3(); GLOW.c.value = new THREE.Vector3(); shadeInit(); RAIN.u.value = new THREE.Vector4(); GLOW.box.value = new THREE.Vector4(0, 0, 1, 1);
  GLOW.tex.value = new THREE.DataTexture(new Uint8Array(4), 1, 1, THREE.RGBAFormat); GLOW.tex.value.needsUpdate = true;
  if (R.capabilities.maxVaryings < 12) { GLOW.bad = true; return; }   // 很舊的手機：著色器放不下就不加
  C.fog_pars_vertex += '\n#ifdef USE_FOG\nuniform vec3 gC; varying vec3 vGw;\n#endif\n';   // gC：鏡頭位置。three.js 不會把 cameraPosition 傳給 Lambert 材質（永遠是 0），要自己傳
  C.fog_vertex += '\n#ifdef USE_FOG\n vGw = mvPosition.xyz * mat3(viewMatrix) + gC;\n#endif\n';
  C.fog_pars_fragment += '\n#ifdef USE_FOG\nuniform sampler2D gMap; uniform vec4 gBox; uniform vec3 gU; uniform vec4 gR; uniform vec3 gC; uniform sampler2D gS; uniform vec4 gSb; uniform float gK; varying vec3 vGw;\n#endif\n';
  C.emissivemap_fragment += `
#ifdef USE_FOG
${SHADE_GLSL} if(gU.x>.01){ vec4 gl=texture2D(gMap,(vGw.xz-gBox.xy)*gBox.zw); float gh=max(vGw.y,0.);
  totalEmissiveRadiance+=diffuseColor.rgb*gU.x*(gl.rgb*2.4/(1.+gl.rgb*1.6)*exp(-gh*.26)+gl.a*vec3(1.05,.78,.46)*(.25+.75*smoothstep(0.,1.6,gh))*exp(-gh*.035)); }
 if(gU.y>.01){ vec2 gp=vGw.xz*.085+vec2(gU.z*.05,gU.z*.018); float gc=sin(gp.x+1.7*sin(gp.y*.8))+sin(gp.y*1.3-gp.x*.6+1.3*sin(gp.x*.7))+.5*sin(gp.x*2.3+gp.y*1.9); diffuseColor.rgb*=1.-gU.y*smoothstep(.1,1.1,gc)*vec3(.27,.26,.21); }
${RAIN_GLSL}#endif
`;
}
const GLOW_K = {   // 種類：顏色、亮度、範圍（公尺）
  yatai: ['255,150,70', 0.42, 3.4], jihanki: ['190,215,255', 0.5, 3], tourou: ['255,170,80', 0.5, 2.6], senbon: ['255,110,50', 0.3, 2.6], noodle: ['255,180,95', 0.32, 3.4], sento: ['255,190,110', 0.34, 3.6], chaya: ['255,165,80', 0.36, 3.6], house: ['255,190,110', 0.2, 2.9], apt: ['255,200,130', 0.22, 3.4],
  k_ochaya: ['255,150,72', 0.3, 3.2], k_ryokan: ['255,165,80', 0.34, 3.6], k_kabuki: ['255,150,80', 0.4, 4], k_showa: ['255,185,105', 0.32, 3.2], k_kura: ['255,190,110', 0.2, 3], k_sakagura: ['255,175,90', 0.28, 3.4], k_hojo: ['255,180,100', 0.2, 3], k_gassho: ['255,175,90', 0.34, 3.4], k_souko: ['255,185,100', 0.32, 3.4], k_yukiya: ['255,185,105', 0.32, 3.2], k_gzinn: ['255,165,80', 0.36, 3.6], k_gzgate: ['255,170,84', 0.4, 3], k_gztofu: ['255,184,104', 0.5, 3], k_gzroten: ['255,176,96', 0.4, 3.4], k_gzyu: ['255,165,80', 0.34, 3.2], k_gzfall: ['120,160,255', 0.3, 4], k_kamakura: ['255,165,75', 0.4, 2.8], k_matsuri: ['255,140,70', 0.45, 6], k_kibune: ['255,130,55', 0.24, 3.4], k_icecastle: ['110,170,255', 0.5, 5], k_hyobaku: ['90,150,255', 0.5, 5], k_juhyo: ['120,150,255', 0.16, 3],
};
const GLOW_NO = /^(k_field|k_koi|k_wall|k_rock|k_kobune|k_swan|k_saru|k_bridge|k_gzkai|k_gzlamp|k_gzsign|k_gzmono|k_gzyuki|k_fund|k_season|parked|boat|pier|parasol|bamboo|tree|flag|bridge|redbridge|copy|mrt|school)$/;
function glowBuild() {
  const W = GLOW.W, H2 = GLOW.H, x0 = MAP.x0 - 6, z0 = MAP.y0 - 6, w = MAP.x1 - MAP.x0 + 12, d = MAP.y1 - MAP.y0 + 12, sx = W / w, sz = H2 / d;
  const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H2; const q = c.getContext('2d', { willReadFrequently: true }); q.fillStyle = '#000'; q.fillRect(0, 0, W, H2); q.setTransform(sx, 0, 0, sz, -x0 * sx, -z0 * sz); q.globalCompositeOperation = 'lighter'; return q; }, A = mk(), B = mk();
  const spot = (c, x, z, r, col, a) => { const g = c.createRadialGradient(x, z, 0, x, z, r); [[0, 1], [0.25, 0.72], [0.5, 0.32], [0.75, 0.09], [1, 0]].forEach(([t, k]) => g.addColorStop(t, `rgba(${col},${(a * k).toFixed(3)})`)); c.fillStyle = g; c.fillRect(x - r, z - r, r * 2, r * 2); };
  const ring = (c, b, r, col, a) => { const X = b.x1 - b.x0, Z = b.y1 - b.y0, n = Math.max(1, Math.round(X / 2.6)), m = Math.max(1, Math.round(Z / 2.6)); for (let i = 0; i <= n; i++) { const x = b.x0 + X * i / n; spot(c, x, b.y0, r, col, a); spot(c, x, b.y1, r, col, a); } for (let j = 1; j < m; j++) { const z = b.y0 + Z * j / m; spot(c, b.x0, z, r, col, a); spot(c, b.x1, z, r, col, a); } };
  SCENE_LAMPS.forEach(([x, z]) => spot(A, x, z, 5.6, '255,196,120', 0.34)); (LZ.shine || []).forEach(([x, z, r, k, c]) => spot(A, x, z, r, c || '255,196,120', k));
  LP.lots.forEach(l => { const c = Math.cos(l.rot), s = Math.sin(l.rot), o = l.d / 2 - 0.2; for (let i = 0; i < l.n; i++) { const u = -l.w / 2 + (i + 0.5) * l.w / l.n, h = hash3(l.x, l.z, i); if (l.arc) spot(A, l.x + u * c + o * s, l.z - u * s + o * c, 3.2, h < 0.8 ? '255,206,140' : '210,226,255', (l.main ? 0.4 : 0.24) * (0.5 + h * 0.7)); else if (h < 0.3) spot(A, l.x + u * c + (o + 0.6) * s, l.z - u * s + (o + 0.6) * c, 2.8, '255,190,110', 0.26); } });
  Object.entries(LP.marks).forEach(([k, m]) => { const c = Math.cos(m.rot), s = Math.sin(m.rot), T = /temple|lee/.test(k); for (let x = -m.w / 2 + 1; x < m.w / 2; x += 2.4) for (let z = -m.d / 2 + 1; z <= m.d / 2 + 1.4; z += 2.4) { const X = m.x + x * c + z * s, Z = m.z - x * s + z * c; if (T) spot(B, X, Z, 4.2, '255,255,255', 0.3); spot(A, X, Z, 3.4, '255,196,120', T ? 0.16 : 0.24); } });
  const a = A.getImageData(0, 0, W, H2).data, b = B.getImageData(0, 0, W, H2).data, o = new Uint8Array(W * H2 * 4); for (let i = 0; i < o.length; i += 4) { o[i] = a[i]; o[i + 1] = a[i + 1]; o[i + 2] = a[i + 2]; o[i + 3] = Math.min(170, b[i]); }
  const t = new THREE.DataTexture(o, W, H2, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; GLOW.tex.value = t; GLOW.box.value.set(x0, z0, 1 / w, 1 / d); GLOW.on = true;
}
function glowFrame(T) {
  const u = GLOW.u.value; if (!u) return; GLOW.c.value.copy(POV.cam.position); const ok = ownedShops().map(id => id + shopW(id)).join() + (S.fund || []).join(''); if (GLOW.on && GLOW.key !== ok) GLOW.on = false; if (!GLOW.on && !GLOW.bad) { GLOW.key = ok; try { glowBuild(); } catch (e) { GLOW.bad = true; console.warn('夜燈先關掉', e); } }
  const min = GFX.cur && GFX.cur.key === 'min', dk = NIGHT.value, p = POV.cam.position, inn = shopAt(p.x, p.z) && p.y < 4; const hall = gzIn(p.x, p.z) && p.y < 3.4; GLOW.in = (GLOW.in || 0) + ((hall ? 0.8 : 0) - (GLOW.in || 0)) * 0.08; u.x = GLOW.on && !min ? Math.max(dk * (hall ? 0.85 : 1), GLOW.in > 0.02 ? GLOW.in : 0) : 0; u.y = min || inn ? 0 : Math.max(0, 1 - dk * 1.6); u.z = T % 5000;
}
