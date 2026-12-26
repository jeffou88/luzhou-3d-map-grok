'use strict';
// ===== 光線與氣氛：3D 的色調、飄雪、花瓣、螢火、溫泉煙、花火；2D 的草地深淺、雲影、斜陽、飛鳥、花火 =====
const inSnow = (x, z) => Math.max(0, Math.min(1, Math.min(x - JB.A[0] + 40, JB.A[2] - x, JB.A[3] - z) / 14 + 0.35));   // 在雪國裡的程度（邊界慢慢變）
const FIRE_AT = [[409, 32, -12], [394, 27, -20], [425, 34, -16], [403, 40, -30], [417, 25, -6]];
const fireHour = () => { const h = S.clock / 60 % 24; return h >= 19 && h < 23; };
const FIRE_COL = ['#ffd76a', '#ff7f9e', '#8fd0ff', '#b8f09a', '#e0a8ff', '#ffb070'];
const AT = { steam: [[7.5, -94.5, 6, 1], [16, -94, 2, 0.6], [153, -38, 3, 0.7], [-32, -122, 3, 1], [-32, -106, 3.4, 0.9], [-32, -91, 3, 0.8], [-23.4, -108.7, 2, 0.8], [-26.75, -90.2, 0.6, 0.35], [-42.6, -83.4, 2, 0.75], [-24.75, -85.1, 0.5, 0.4]] };

// 背景（天空、遠山、富士山）另外畫一張小圖，給遠處的東西淡出時取色
const FOGBG = { map: { value: null }, res: { value: null } };
function fogBgFrame(R) {
  const v = FOGBG.v || (FOGBG.v = new THREE.Vector2()); R.getDrawingBufferSize(v); const w = Math.max(2, Math.round(v.x * 0.35)), h = Math.max(2, Math.round(v.y * 0.35));
  if (!FOGBG.rt) { FOGBG.rt = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false }); FOGBG.map.value = FOGBG.rt.texture; FOGBG.res.value = new THREE.Vector2(); } else if (FOGBG.rt.width !== w || FOGBG.rt.height !== h) FOGBG.rt.setSize(w, h);
  FOGBG.res.value.copy(v); R.setRenderTarget(FOGBG.rt); R.clear(); if (POV.bgScene) R.render(POV.bgScene, POV.cam); R.setRenderTarget(null);
}
function atmosInit() {
  if (AT.g) return; const g = AT.g = new THREE.Group(); POV.scene.add(g);
  // 飄落物：鏡頭周圍一個 26 公尺的方塊，超出就從另一邊補進來；雪、花瓣、螢火共用
  const N = 1100, p = new Float32Array(N * 3), q = new Float32Array(N); for (let i = 0; i < N; i++) { p[i * 3] = hash3(i, 1, 3) * 26; p[i * 3 + 1] = hash3(i, 2, 3) * 11; p[i * 3 + 2] = hash3(i, 3, 3) * 26; q[i] = hash3(i, 4, 3); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); geo.setAttribute('q', new THREE.BufferAttribute(q, 1));
  AT.fu = { uT: { value: 0 }, uC: { value: new THREE.Vector3() }, uS: { value: 0 }, uP: { value: 0 }, uF: { value: 0 }, uH: { value: 600 }, uL: { value: 1 } };
  const m = new THREE.ShaderMaterial({ uniforms: AT.fu, transparent: true, depthWrite: false,
    vertexShader: `attribute float q; uniform float uT,uS,uP,uF,uH; uniform vec3 uC; varying vec3 vC; varying float vA,vR; void main(){
 float snow=step(q,uS), fall=mix(.55+q*.3,.9+fract(q*7.)*.5,snow); float fire=uF*step(.93,q)*(1.-snow);
 vec3 w=position; w.x+=uT*mix(.5,.25,snow)+sin(uT*(.7+q)+q*40.)*.6; w.z+=cos(uT*(.6+q)+q*30.)*.5+uT*.12; w.y-=uT*fall*(1.-fire);
 vec3 b=vec3(26.,11.,26.); w=mod(w-uC,b)-b*.5+uC; w.y+=3.6; if(fire>.5) w.y=.4+q*1.4+sin(uT+q*50.)*.5;
 float on=max(max(snow,step(1.-uP*.3,fract(q*13.7))*(1.-uF)),fire); vec4 v=viewMatrix*vec4(w,1.); gl_Position=projectionMatrix*v;
 float d=-v.z; vA=on*smoothstep(.4,1.6,d)*(1.-smoothstep(10.,14.,d))*step(.02,w.y); vR=uT*(1.+q*2.)+q*30.; vC=mix(mix(vec3(1.,.80,.87),vec3(1.,.90,.94),fract(q*9.)),vec3(1.),snow); if(fire>.5){ vC=vec3(.85,1.,.45); vA*=.5+.5*sin(uT*2.+q*90.); }
 gl_PointSize=uH*mix(.032,.024+fract(q*5.)*.022,snow)/max(d,.5)*1.6*(1.-snow*.15); }`,
    fragmentShader: `uniform float uL; varying vec3 vC; varying float vA,vR; void main(){ vec2 p=gl_PointCoord-.5; float c=cos(vR),s=sin(vR); p=vec2(c*p.x-s*p.y,s*p.x+c*p.y); p.y*=vC.g<.95&&vC.b<.95?1.+abs(sin(vR*.7))*1.6:1.; float a=1.-smoothstep(.26,.5,length(p)); if(vA*a<.02) discard; gl_FragColor=vec4(vC*(vC.b<.5?1.:uL),vA*a*.92); }` });
  AT.fall = new THREE.Points(geo, m); AT.fall.frustumCulled = false; AT.fall.renderOrder = 6; g.add(AT.fall);
  // 溫泉的煙
  const tx = canvasTex(64, 64, c => { const r = c.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,.55)'); r.addColorStop(0.5, 'rgba(255,255,255,.2)'); r.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = r; c.fillRect(0, 0, 64, 64); });
  AT.puff = AT.steam.flatMap(([x, z, r, k], j) => Array.from({ length: 7 }, (_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, depthWrite: false, opacity: 0 })); s.userData.p = [x + (hash3(i, j, 1) - 0.5) * r * 1.5, z + (hash3(j, i, 2) - 0.5) * r, hash3(i, j, 9), k]; g.add(s); return s; }));
  // 花火：每朵一百多個光點往外散開再落下
  AT.fw = FIRE_AT.map((_, k) => { const n = 260, d = new Float32Array(n * 3), e = new Float32Array(n); for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + 0.5) / n, a = i * 2.39996, r = Math.sqrt(1 - y * y), v = 0.86 + hash3(i, k, 1) * 0.28; d[i * 3] = Math.cos(a) * r * v; d[i * 3 + 1] = y * v; d[i * 3 + 2] = Math.sin(a) * r * v; e[i] = hash3(i, k, 4); } const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(d, 3)); bg.setAttribute('e', new THREE.BufferAttribute(e, 1));
    const u = { t: { value: 9 }, col: { value: new THREE.Color() }, c2: { value: new THREE.Color() }, uH: AT.fu.uH }, P = new THREE.Points(bg, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute float e; uniform float t,uH; varying float vA; varying float vE; void main(){ float k=1.-exp(-t*2.2); vec3 p=position*k*15.+vec3(0.,-t*t*.9,0.); vec4 v=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; vE=e; vA=(1.-smoothstep(1.5,2.9,t))*(.7+.3*sin(t*30.+e*60.)); gl_PointSize=max(2.,uH*(.62+.2*e)/-v.z); }', fragmentShader: 'uniform vec3 col,c2; varying float vA,vE; void main(){ float a=1.-smoothstep(.0,.5,length(gl_PointCoord-.5)); gl_FragColor=vec4(mix(col,c2,step(.6,vE))*1.12+a*a*a*a*.12,min(1.,a*vA*1.7)); }' })); P.frustumCulled = false; P.visible = false; P.renderOrder = 7; g.add(P); return { P, u }; });
}
// 第 k 朵花火現在的階段：回傳 [爆開幾秒, 第幾發]（負的＝還在往上升）
const fireAt = (k, T) => { const per = 5.2 + k * 0.9, u = T + k * 1.7, n = Math.floor(u / per); return [u - n * per - 1.1, n]; };
function atmosFrame(T) {
  if (!AT.g) atmosInit(); const p = POV.cam.position, sn = inSnow(p.x, p.z) * (gzIn(p.x, p.z) && p.y < 4.2 ? 0 : 1), dk = darkness(), low = !GFX.cur.shadow, f = POV.scene.fog, u = AT.fu;
  if (sn > 0) { f.color.lerp(AT.w || (AT.w = new THREE.Color('#e9f1f7')), sn * 0.55 * (1 - dk * 0.8)); POV.scene.background.lerp(AT.w, sn * 0.35 * (1 - dk)); }
  AT.fall.position.set(0, 0, 0); u.uT.value = T % 3600; u.uC.value.copy(p); u.uS.value = sn * (low ? 0.4 : 0.85); u.uP.value = 0.16 * (1 - RAIN.w * 0.85); u.uF.value = dk > 0.5 && sn < 0.1 && RAIN.w < 0.3 ? 1 : 0; u.uH.value = POV.renderer.domElement.height / (2 * Math.tan(POV.cam.fov * Math.PI / 360)); u.uL.value = 1 - 0.55 * dk;
  AT.fall.visible = !shopAt(p.x, p.z) || p.y > 4;
  AT.puff.forEach(s => { const [x, z, o, k] = s.userData.p, v = (T * 0.16 + o) % 1; s.visible = Math.hypot(x - p.x, z - p.z) < 45; s.position.set(x + Math.sin(T * 0.4 + o * 9) * 0.4 + v * 0.8, 0.3 + v * 3.4, z); s.scale.setScalar((1.2 + v * 3) * k + 0.6); s.material.opacity = 0.55 * Math.sin(v * Math.PI) * (1 - dk * 0.5); });
  const show = false; AT.fw.forEach((w, k) => { const [t, n] = fireAt(k, T); w.P.visible = show && t > 0 && t < 3; if (!w.P.visible) return; const [x, y, z] = FIRE_AT[k]; w.P.position.set(x + (hash3(n, k, 1) - 0.5) * 12, y + hash3(n, k, 2) * 8, z).sub(p); const q = Math.min(1, 48 / w.P.position.length()); w.P.position.multiplyScalar(q).add(p); w.P.scale.setScalar(q); w.u.t.value = t; w.u.col.value.set(FIRE_COL[(n + k) % 6]); w.u.c2.value.set(FIRE_COL[(n * 2 + k + 1) % 6]); });
}
// 色調：暗部稍微沉、亮部帶一點暖、顏色飽滿些（寫進 three.js 的 CustomToneMapping，幾乎不花效能）
function atmosTone(R) {
  THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', 'vec3 CustomToneMapping( vec3 color ) { vec3 c=clamp(color*toneMappingExposure,0.,1.); float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.16); c=mix(c,c*c*(3.-2.*c),.26); return clamp(c*mix(vec3(.97,.99,1.05),vec3(1.035,1.01,.955),smoothstep(.15,.8,l)),0.,1.); }');
  // 遠處的樹、房子先染上霧色，最後一段再漸漸融進後面的天空和山（取同一個位置的背景顏色），邊緣就不會有白影或點點
  THREE.ShaderChunk.fog_pars_fragment += '\n#ifdef USE_FOG\nuniform sampler2D fogBg; uniform vec2 fogRes;\n#endif\n';
  THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
 float ff = smoothstep(fogNear, fogFar, fogDepth);
 gl_FragColor.rgb = mix(mix(gl_FragColor.rgb, fogColor, ff * .72), texture2D(fogBg, gl_FragCoord.xy / fogRes).rgb, smoothstep(.52, .97, ff));
#endif`;
  glowPatch(R); const base = sh => { sh.uniforms.fogBg = FOGBG.map; sh.uniforms.fogRes = FOGBG.res; sh.uniforms.gMap = GLOW.tex; sh.uniforms.gBox = GLOW.box; sh.uniforms.gU = GLOW.u; sh.uniforms.gR = RAIN.u; sh.uniforms.gC = GLOW.c; sh.uniforms.gS = SHADE.tex; sh.uniforms.gSb = SHADE.box; sh.uniforms.gK = SHADE.u; };
  Object.defineProperty(THREE.Material.prototype, 'onBeforeCompile', { configurable: true, get() { return this._obc || base; }, set(f) { const h = function (sh, r) { base(sh); f.call(this, sh, r); }; h.toString = () => f.toString(); this._obc = h; } });
  R.toneMapping = THREE.CustomToneMapping; R.toneMappingExposure = 1.02;
}

// ---------- 2D ----------
function grassTone(c) {                                            // 草地：大塊深淺、零星小花
  const C = 13; for (let i = Math.floor(MAP.x0 / C); i * C < MAP.x1; i++) for (let j = Math.floor(MAP.y0 / C); j * C < MAP.y1 - 14; j++) {
    const x = (i + hash3(i, j, 1)) * C, y = (j + hash3(j, i, 2)) * C, p = iso(x, y); if (!inView(p.x, p.y, 420)) continue; const a = 5 + hash3(i, j, 3) * 7, h = hash3(i, j, 4);
    [1, 0.72, 0.45].forEach(k => { isoEllipse(c, x, y, a * k, a * k * (0.6 + h * 0.5)); fs(c, h > 0.55 ? 'rgba(178,214,96,.13)' : h > 0.2 ? 'rgba(48,120,62,.11)' : 'rgba(214,196,96,.12)', null); });
    if (CAM.scale < 0.35 || h < 0.35 || h > 0.8) continue; const col = ['#ffffff', '#ffe27a', '#f4a3c8', '#c9b0f0'][Math.floor(hash3(j, i, 7) * 4)];
    for (let q = 0; q < 9; q++) { const fx = x + (hash3(q, i, j) - 0.5) * 7, fy = y + (hash3(j, q, i) - 0.5) * 7, r = iso(fx, fy); if (!inView(r.x, r.y, 10) || isPaved(fx, fy)) continue; c.fillStyle = '#4f8f3a'; c.fillRect(r.x, r.y - 3, 1.4, 4); c.fillStyle = col; c.fillRect(r.x - 1.6, r.y - 5.4, 4.6, 3); }
  }
}
function atmos2D(c, T, dk) {
  const w = VIEW.x1 - VIEW.x0, h = VIEW.y1 - VIEW.y0, mod = (a, b) => ((a % b) + b) % b;
  if (dk < 0.6) {                                                  // 雲影慢慢飄過
    const PX = 1500, PY = 900; for (let i = Math.floor((VIEW.x0 - T * 14) / PX) - 1; i * PX + T * 14 < VIEW.x1 + 400; i++) for (let j = Math.floor(VIEW.y0 / PY) - 1; j * PY < VIEW.y1 + 300; j++) { const x = i * PX + T * 14 + hash3(i, j, 1) * 900, y = j * PY + hash3(j, i, 2) * 600; [[0, 0, 300], [210, 34, 210], [-200, 40, 190]].forEach(([a, b, r]) => { if (x + a + r < VIEW.x0 || x + a - r > VIEW.x1 || y + b + r < VIEW.y0 || y + b - r > VIEW.y1) return; c.save(); c.translate(x + a, y + b); c.scale(1, 0.5); const g = c.createRadialGradient(0, 0, r * 0.3, 0, 0, r); g.addColorStop(0, `rgba(24,44,80,${0.12 * (1 - dk)})`); g.addColorStop(1, 'rgba(24,44,80,0)'); c.fillStyle = g; c.fillRect(-r, -r, r * 2, r * 2); c.restore(); }); }
  }
  const hr = S.clock / 60 % 24, gold = Math.max(0, 1 - Math.abs(hr - 6.4) / 1.6, 1 - Math.abs(hr - 17.2) / 1.7);
  if (gold > 0) { const g = c.createLinearGradient(VIEW.x0, VIEW.y0, VIEW.x1, VIEW.y1); g.addColorStop(0, `rgba(255,190,96,${0.24 * gold})`); g.addColorStop(0.55, `rgba(255,150,96,${0.1 * gold})`); g.addColorStop(1, `rgba(120,80,150,${0.14 * gold})`); c.fillStyle = g; c.fillRect(VIEW.x0, VIEW.y0, w, h); }
  // 飄雪（雪國）、花瓣（其他地方）：看畫面上那一點落在哪一區
  const k = 1 / CAM.scale, n = Math.min(220, Math.round(w * h * CAM.scale * CAM.scale / 5200));
  for (let i = 0; i < n; i++) {
    const v = 26 + hash3(i, 3, 1) * 30, x = VIEW.x0 + mod(hash3(i, 1, 1) * w + (T * v * 0.45 + Math.sin(T + i) * 14) * k, w), y = VIEW.y0 + mod(hash3(i, 2, 1) * h + T * v * k, h), gx = (x / 32 + y / 16) / 2, gy = (y / 16 - x / 32) / 2;
    if (JSNOWY(gx, gy)) { c.fillStyle = 'rgba(255,255,255,.92)'; const r = (1.4 + hash3(i, 5, 1) * 1.8) * k; c.fillRect(x, y, r, r); }
    else if (i % 5 === 0 && gx < MAP.x1) { c.save(); c.translate(x, y); c.rotate(T * 1.4 + i); c.fillStyle = 'rgba(255,196,214,.85)'; c.beginPath(); c.ellipse(0, 0, 3.2 * k, 1.7 * k, 0, 0, 7); c.fill(); c.restore(); }
  }
  AT.steam.forEach(([x, z, r, s], j) => { const q = iso(x, z); if (!inView(q.x, q.y, 200)) return; for (let i = 0; i < 6; i++) { const v = (T * 0.16 + hash3(i, j, 9)) % 1, px = q.x + (hash3(i, j, 1) - 0.5) * r * 44 + v * 16, py = q.y + (hash3(j, i, 2) - 0.5) * r * 14 - v * 70; c.fillStyle = `rgba(255,255,255,${0.26 * Math.sin(v * Math.PI)})`; c.beginPath(); c.ellipse(px, py, (12 + v * 24) * s, (9 + v * 15) * s, 0, 0, 7); c.fill(); } });
  if (dk < 0.5) { for (let f = 0; f < 2; f++) { const L = w + 900, bx = VIEW.x0 - 300 + mod(T * (34 + f * 9) + f * 700, L), by = VIEW.y0 + h * (0.16 + f * 0.27) + Math.sin(T * 0.3 + f) * 40; c.strokeStyle = 'rgba(255,255,255,.92)'; c.lineWidth = 2.4 * Math.min(2, k); c.lineCap = 'round'; for (let i = 0; i < 5; i++) { const x = bx - Math.abs(i - 2) * 26, y = by + (i - 2) * 17, a = Math.sin(T * 7 + i) * 5; c.beginPath(); c.moveTo(x - 9, y - a); c.quadraticCurveTo(x - 4, y - 3, x, y); c.quadraticCurveTo(x + 4, y - 3, x + 9, y - a); c.stroke(); } } }
  if (fireHour()) FIRE_AT.forEach(([x, y, z], q) => { const [t, m] = fireAt(q, T), b = iso(x, z), px = b.x + (hash3(m, q, 1) - 0.5) * 260, py = b.y - y * 13; if (!inView(px, py, 400)) return; if (t < 0) { c.fillStyle = '#ffe9a8'; c.fillRect(px, b.y + (py - b.y) * (1 + t / 1.1), 3, 12); return; } if (t > 2.6) return; const e = 1 - Math.exp(-t * 2.2), al = Math.max(0, 1 - t / 2.6), C1 = FIRE_COL[(m + q) % 6], C2 = FIRE_COL[(m * 2 + q + 1) % 6]; glow(c, px, py, 190 * e + 30, '255,220,170', 0.28 * al); c.globalAlpha = al; for (let i = 0; i < 96; i++) { const a = i * 2.399, r = Math.sqrt((i + 0.5) / 96) * 150 * e; c.fillStyle = i % 3 ? C1 : C2; c.beginPath(); c.arc(px + Math.cos(a) * r, py + Math.sin(a) * r + t * t * 9, 2.6, 0, 7); c.fill(); } c.globalAlpha = 1; });
}
