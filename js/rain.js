'use strict';
// ===== 陣雨：雨絲、濕亮的地面、雨後的彩虹（2D 和 3D）=====
// 什麼時候下只看遊戲的日子和時間，不用存檔；第一天不下（新手教學）。出錯就自己關掉，極省電只留地圖上的雨。
const RAIN = { w: 0, wet: 0, bow: 0, bad: false, said: 0, g: null, force: null, u: { value: null } };
function rainSpan(d) { if (d < 2 || hash3(d, 3, 95) > 0.45) return null; const a = 500 + hash3(d, 5, 97) * 480; return [a, a + 100 + hash3(d, 7, 99) * 60]; }   // 早上八點多到傍晚之間，下一兩個小時
function rainNow() {
  const S1 = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, m = S.clock, q = rainSpan(S.day || 1);
  if (RAIN.force) { Object.assign(RAIN, RAIN.force); return; } if (!q) { RAIN.w = RAIN.wet = RAIN.bow = 0; return; } const [a, b] = q;
  RAIN.w = S1(a, a + 14, m) * (1 - S1(b - 12, b, m)); RAIN.wet = S1(a + 2, a + 22, m) * (1 - S1(b + 15, b + 80, m)); RAIN.bow = S1(b - 6, b + 8, m) * (1 - S1(b + 55, b + 85, m)) * (1 - darkness());
  const k = m > a && m < b ? 1 : m >= b && m < b + 30 && RAIN.bow > 0.3 ? 2 : 0; if (k && RAIN.said !== k + S.day * 10 && !PHOTO.on) { const old = RAIN.said; RAIN.said = k + S.day * 10; if (k === 1) toast('🌧️ 下起陣雨了'); else if (old) toast('🌈 雨停了，坐空拍機上去看彩虹！'); }
}
// ---------- 2D ----------
function rain2D(c, T, dk) {
  rainNow(); if (RAIN.bad || (RAIN.w < 0.02 && RAIN.wet < 0.02)) return;
  try {
    const X = VIEW.x0, Y = VIEW.y0, w = VIEW.x1 - X, h = VIEW.y1 - Y, k = 1 / CAM.scale, mod = (a, b) => ((a % b) + b) % b, R = RAIN.w, low = GFX.cur && GFX.cur.key === 'min' ? 0.5 : 1; c.save();
    // 店裡不淋雨：把每間店的範圍挖掉
    c.beginPath(); c.rect(X, Y, w, h); ownedShops().forEach(id => { const d = SHOP_DEFS[id], W1 = shopW(id), p = (x, y, u) => { const q = iso(d.ox + x, d.oy + y); return [q.x, q.y - u]; }; [[0, H, 0], [0, H, WALL_H], [0, 0, WALL_H], [W1, 0, WALL_H], [W1, 0, 0], [W1, H, 0]].forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](...p(...q))); c.closePath(); }); c.clip('evenodd');
    c.fillStyle = `rgba(38,54,86,${(0.2 * RAIN.wet * (1 - dk * 0.6)).toFixed(3)})`; c.fillRect(X, Y, w, h);
    if (R > 0.02) {
      const n = Math.round(Math.min(150, w * h * CAM.scale * CAM.scale / 2600) * R * low); [[0, 0.34, 1.1, 15], [1, 0.55, 1.5, 22]].forEach(([l, a, lw, L]) => { c.strokeStyle = `rgba(228,240,255,${a * (1 - dk * 0.35)})`; c.lineWidth = lw * k; c.lineCap = 'round'; c.beginPath(); for (let i = l; i < n; i += 2) { const v = 620 + hash3(i, 1, 5) * 260, t = T * v * k, x = X + mod(hash3(i, 2, 5) * w - t * 0.2, w), y = Y + mod(hash3(i, 3, 5) * h + t, h), s = L * k; c.moveTo(x, y); c.lineTo(x - s * 0.2, y + s); } c.stroke(); });
      c.lineWidth = 1.1 * k; for (let i = 0; i < n * 0.45; i++) { const per = 0.5 + hash3(i, 4, 5) * 0.4, u = T / per + hash3(i, 5, 5), m = Math.floor(u), f = u - m, x = X + hash3(i, m % 997, 6) * w, y = Y + hash3(m % 991, i, 7) * h, r = (1.5 + f * 6) * k; c.strokeStyle = `rgba(235,245,255,${(0.5 * (1 - f)).toFixed(2)})`; c.beginPath(); c.ellipse(x, y, r, r * 0.5, 0, 0, 6.3); c.stroke(); }
    }
    c.restore();
  } catch (e) { RAIN.bad = true; console.warn('雨先關掉', e); }
}
// ---------- 3D ----------
// 地面濕掉：顏色變深、斜著看會映出天空，晚上映出燈光；加在 glow3d.js 的同一段著色器裡
const RAIN_GLSL = `
 if(gR.x>.01){ float rg=1.-smoothstep(.06,.3,abs(vGw.y)); if(rg>.01){ vec3 rv=normalize(gC-vGw); float rf=pow(1.-clamp(rv.y,0.,1.),2.),rn=sin(vGw.x*.9+1.6*sin(vGw.z*.7))+sin(vGw.z*1.1+1.3*sin(vGw.x*.6)),rp=smoothstep(.45,.95,rn)*gR.x*(diffuseColor.g>diffuseColor.r*1.12?.18:1.); rg*=gR.x;
  diffuseColor.rgb*=1.-rg*(.3+.3*rp); totalEmissiveRadiance+=gR.yzw*rg*rf*(.16+.95*rp);
  if(gU.x>.01){ vec2 rd=-normalize(rv.xz+1e-4)*2.4; totalEmissiveRadiance+=texture2D(gMap,(vGw.xz+rd-gBox.xy)*gBox.zw).rgb*gU.x*rg*(.1+.95*rp)*(.35+.65*rf); } } }
`;
function rainInit() {
  const g = RAIN.g = new THREE.Group(); POV.scene.add(g); const N = 900, p = new Float32Array(N * 6), e = new Float32Array(N * 2); for (let i = 0; i < N; i++) for (let j = 0; j < 2; j++) { const o = (i * 2 + j) * 3; p[o] = hash3(i, 1, 11) * 22; p[o + 1] = hash3(i, 2, 11) * 12; p[o + 2] = hash3(i, 3, 11) * 22; e[i * 2 + j] = j; }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(p, 3)); G.setAttribute('e', new THREE.BufferAttribute(e, 1)); const u = RAIN.ru = { uT: { value: 0 }, uC: { value: new THREE.Vector3() }, uA: { value: 0 }, uH: { value: 600 }, uN: { value: 0 } };
  RAIN.ln = new THREE.LineSegments(G, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, vertexShader: 'attribute float e; uniform float uT,uN; uniform vec3 uC; varying float vA; void main(){ vec3 b=vec3(22.,12.,22.),w=position; float s=9.+position.x*.16; w.y-=uT*s; w.x+=uT*.9; w=mod(w-uC,b)-b*.5+uC; w.y+=2.5; w.y+=e*.55; w.x-=e*.055; vec4 v=viewMatrix*vec4(w,1.); gl_Position=projectionMatrix*v; float d=-v.z; vA=smoothstep(.7+uN,2.+uN,d)*(1.-smoothstep(8.,11.,d))*step(0.,w.y)*(1.-e*.75); }', fragmentShader: 'uniform float uA; varying float vA; void main(){ gl_FragColor=vec4(.84,.9,.98,vA*uA); }' }));
  const M = 170, P = new Float32Array(M * 3); for (let i = 0; i < M; i++) { P[i * 3] = hash3(i, 1, 13); P[i * 3 + 1] = hash3(i, 2, 13); P[i * 3 + 2] = hash3(i, 3, 13); } const Q = new THREE.BufferGeometry(); Q.setAttribute('position', new THREE.BufferAttribute(P, 3));
  RAIN.sp = new THREE.Points(Q, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, vertexShader: 'uniform float uT,uH; uniform vec3 uC; varying float vF,vA,vS; void main(){ float q=uT*(1.6+position.y)+position.y*9.,n=floor(q); vF=q-n; vec2 r=fract(position.xz+vec2(n*.6180339,n*.7548776))*15.; r=mod(r-uC.xz,15.)-7.5+uC.xz; vec4 v=viewMatrix*vec4(r.x,.05,r.y,1.); gl_Position=projectionMatrix*v; float d=-v.z; vA=smoothstep(.6,1.4,d)*(1.-smoothstep(5.,7.5,d)); vS=clamp(uC.y/max(length(uC.xz-r),.1),.16,1.); gl_PointSize=uH*.17/max(d,.5); }', fragmentShader: 'uniform float uA; varying float vF,vA,vS; void main(){ vec2 p=(gl_PointCoord-.5)*2.; p.y/=vS; float l=length(p),r=.2+vF*.7,a=smoothstep(.16,.0,abs(l-r))*(1.-vF)*vA*uA*1.5; if(a<.02) discard; gl_FragColor=vec4(.88,.94,1.,a); }' }));
  // 彩虹：遠處一道圓弧，前面的房子和樹會擋住它
  const B = new THREE.RingGeometry(0.86, 1, 72, 1, 0, Math.PI), uv = B.attributes.position, rr = new Float32Array(uv.count); for (let i = 0; i < uv.count; i++) rr[i] = (Math.hypot(uv.getX(i), uv.getY(i)) - 0.86) / 0.14; B.setAttribute('r', new THREE.BufferAttribute(rr, 1));
  RAIN.bw = new THREE.Mesh(B, new THREE.ShaderMaterial({ uniforms: { uA: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'attribute float r; varying float vR,vY; void main(){ vR=r; vY=position.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform float uA; varying float vR,vY; void main(){ vec3 c=clamp(abs(fract(vec3(.0,.667,.333)+(1.-vR)*.78+.02)*6.-3.)-1.,0.,1.); c=mix(c,vec3(1.,.97,.93),.38); gl_FragColor=vec4(c,uA*smoothstep(0.,.35,vR)*smoothstep(1.,.86,vR)*smoothstep(.02,.35,vY)); }' }));
  [RAIN.ln, RAIN.sp, RAIN.bw].forEach(o => { o.frustumCulled = false; o.userData.noShadow = true; g.add(o); }); RAIN.ln.renderOrder = RAIN.sp.renderOrder = 6; RAIN.bw.renderOrder = -1;
}
function rainFrame(T) {
  if (RAIN.bad) return; try {
    rainNow(); const v = RAIN.u.value; if (GFX.cur && GFX.cur.key === 'min') { if (RAIN.g) RAIN.g.visible = false; if (RAIN.sky) RAIN.sky.visible = false; if (v) v.x = 0; return; }
    const on = RAIN.w > 0.01 || RAIN.wet > 0.01 || RAIN.bow > 0.01; if (!on) { if (RAIN.g) RAIN.g.visible = false; if (RAIN.sky) RAIN.sky.visible = false; if (v) v.x = 0; if (RAIN.ex) { POV.renderer.toneMappingExposure = 1.02; RAIN.ex = false; } return; }
    if (!RAIN.g) rainInit(); RAIN.g.visible = true; const p = POV.cam.position, dk = darkness(), sn = inSnow(p.x, p.z), inn = shopAt(p.x, p.z) && p.y < 4, R = RAIN.w * (sn > 0.3 ? 0 : 1), f = POV.scene.fog.color, gy = RAIN.c || (RAIN.c = new THREE.Color('#8c9aa8')), u = RAIN.ru;
    const g = R * 0.6 * (1 - dk * 0.85); f.lerp(gy, g); POV.scene.background.lerp(gy, g); POV.renderer.toneMappingExposure = 1.02 * (1 - 0.13 * R * (1 - dk * 0.5)); RAIN.ex = true;
    if (!RAIN.sky && POV.bgScene) { const q = RAIN.sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color() }, a: { value: 0 } }, transparent: true, depthTest: false, depthWrite: false, vertexShader: 'varying float y; void main(){ y=position.y; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'uniform vec3 c; uniform float a; varying float y; void main(){ gl_FragColor=vec4(c*(1.-.16*y),a); }' })); q.frustumCulled = false; q.renderOrder = 99; POV.bgScene.add(q); }   // 天空和遠山蒙上灰雲
    if (RAIN.sky) { const q = RAIN.sky, k = R * 0.78 * (1 - dk * 0.45); q.visible = k > 0.01; q.material.uniforms.a.value = k; q.material.uniforms.c.value.copy(gy).multiplyScalar(1 - dk * 0.88); }
    if (v) v.set(sn > 0.3 ? 0 : RAIN.wet, f.r * 0.62, f.g * 0.63, f.b * 0.66);
    u.uT.value = T % 600; u.uN.value = SAL.on ? 1.9 : POV.a && POV.a.kind === 'tram' ? 0.7 : 0; u.uC.value.copy(p); u.uH.value = AT.fu.uH.value; u.uA.value = 0.6 * R * (1 - dk * 0.35); RAIN.ln.visible = R > 0.02 && !inn; RAIN.sp.visible = R > 0.02 && !inn && p.y < 9; RAIN.ln.geometry.setDrawRange(0, GFX.cur.shadow ? 1800 : 1300);
    const F = (POV.fogFar || 60) * 0.94, s = S.clock < 720 ? -1 : 1; RAIN.bw.visible = RAIN.bow > 0.02 && sn < 0.3; if (RAIN.bw.visible) { const a = s * 1.2, dx = Math.sin(a), dz = -Math.cos(a); RAIN.bw.position.set(p.x + dx * F * 0.8, p.y * 0.6 - F * 0.1, p.z + dz * F * 0.8); RAIN.bw.rotation.y = -a; RAIN.bw.scale.setScalar(F * 0.56); RAIN.bw.material.uniforms.uA.value = 0.6 * RAIN.bow; }
  } catch (e) { RAIN.bad = true; if (RAIN.g) POV.scene.remove(RAIN.g); if (RAIN.u.value) RAIN.u.value.x = 0; console.warn('雨先關掉', e); }
}
// ---------- 下雨撐傘：在店外的路人、遊客 ----------
const RAIN_UM = ['#f4f7fa', '#2f5fa8', '#d8433a', '#f0b43a', '#3f8f6a', '#2f3440', '#e88aa8', '#7fb7d8'];
function rainUm(a) {                                               // 這個人現在要不要撐傘：要就回傳傘的顏色
  if (RAIN.w < 0.25 || RAIN.bad || a.sit || a.carry) return null; const V = a.look.vox; if (!V || V.umbrella) return null;
  if (!a.out && a.x > -0.6 && a.y > -0.6 && a.x < W - 0.4 && a.y < H - 0.3) return null; if (a.out && JSNOWY(a.x, a.y)) return null;   // 店裡、雪國不用撐
  if (!a.look.um) a.look.um = RAIN_UM[Math.floor(Math.random() * RAIN_UM.length)]; return a.look.um;
}
function rainUm2D(c, a, p) {
  const col = rainUm(a); if (!col) return; const k = a.look.vox.kid ? 0.8 : 1; blit(c, sprite('um' + col + k, -30, -92, 60, 100, g => {
    g.fillStyle = '#4a4f58'; g.fillRect(10 * k, -44 * k, 1.8, 26 * k); wagasa2D(g, 3 * k, -43 * k, 22 * k, col, true); }), p.x, p.y);
}
function rainUm3D(A, a) {
  const col = rainUm(a); if (!col) { if (A.ru) A.ru.visible = false; return; }
  if (!A.ru) { const G = RAIN.gu || (RAIN.gu = {}), m = A.ru = new THREE.Mesh(G[col] || (G[col] = wagasa3(col, true)), umMat()); m.userData.shared = true; m.position.set(-4 * VU, 22.6 * VU, 2 * VU); m.rotation.set(0.1, 0, 0.1); A.g.add(m); }
  A.ru.visible = true; A.armL.rotation.x = -1.9;
}
