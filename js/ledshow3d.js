'use strict';
// ===== 摩天輪的夜間燈光秀：輪圈和輻條上一顆顆 LED，五種圖案輪流變換。位置固定、顏色和亮度全在顯示卡上算，一次畫完 =====
const LED = { t: { value: 0 }, k: { value: 0 }, h: { value: 600 } };
function ledWheel(R) {
  const P = [], put = (r, a) => { const x = Math.cos(a) * r * R, y = Math.sin(a) * r * R; P.push(x, y, 0.66, x, y, -0.66); };
  [[1, 120], [0.88, 96], [0.4, 48]].forEach(([r, n]) => { for (let i = 0; i < n; i++) put(r, i / n * 6.2832); });
  for (let i = 0; i < 24; i++) for (let j = 0; j < 13; j++) { if (i % 2 && j < 4) continue; put(0.1 + j * 0.067, i / 24 * 6.2832); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  const m = new THREE.ShaderMaterial({ uniforms: { t: LED.t, k: LED.k, h: LED.h, R: { value: R } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float t,k,h,R; varying vec3 vC;
vec3 hue(float x){ return clamp(abs(fract(x+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.); }
vec4 pat(float n,float r,float a,float tt){ float i;
 if(n<.5){ i=.55+.45*sin(a*3.+tt*2.); return vec4(hue(a/6.2832+tt*.08),i); }                                   // 彩虹轉動
 if(n<1.5){ i=pow(.5+.5*sin(r*11.-tt*3.4),3.); return vec4(mix(vec3(.25,.7,1.),vec3(1.,.35,.75),r),i); }          // 一圈圈往外
 if(n<2.5){ i=smoothstep(.1,.9,sin(a*4.+r*7.-tt*2.2)); return vec4(mix(vec3(1.,.75,.25),vec3(1.,.3,.2),i),i); }    // 螺旋
 if(n<3.5){ float f=.42+.5*abs(cos(a*3.+tt*.25)); i=1.-smoothstep(.0,.14,abs(r-f)); i=max(i,.75*(1.-smoothstep(f-.1,f,r))); return vec4(mix(vec3(1.,.85,.4),vec3(1.,.45,.7),smoothstep(.15,.7,r)),i); }   // 櫻花
 i=pow(.5+.5*sin(a*37.+r*53.+tt*2.6),6.); return vec4(mix(vec3(.7,.85,1.),vec3(1.,.95,.75),fract(a*7.3+r*3.1)),i*1.25); }   // 星光
void main(){ float r=length(position.xy)/R,a=atan(position.y,position.x),q=t/9.,n=floor(mod(q,5.)),f=smoothstep(.86,1.,fract(q)); vec4 A=pat(n,r,a,t),B=pat(mod(n+1.,5.),r,a,t); vec3 c=mix(A.rgb*A.a,B.rgb*B.a,f);
 vec4 mv=modelViewMatrix*vec4(position,1.); gl_Position=k<.03?vec4(2.,2.,2.,1.):projectionMatrix*mv; float d=max(.5,-mv.z); vC=c*k*(1.-smoothstep(48.,68.,d)); gl_PointSize=clamp(h*.36/d,3.,46.); }`,
    fragmentShader: 'varying vec3 vC; void main(){ float r=length(gl_PointCoord-.5)*2.; if(r>1.) discard; float a=1.-r; gl_FragColor=vec4(vC*(a*a*.55+smoothstep(.42,.2,r)),1.); }' });
  const o = new THREE.Points(g, m); o.renderOrder = 3; o.userData.noShadow = true; return o;
}
// 晴空塔：兩層甲板繞圈的光點、塔身往上跑的光、天線頂的白色閃光。不受霧影響，塔頂在夜空裡也看得到
const LED_TW = { x: 482, z: 82.4, c: [[0.25, 0.65, 1], [0.72, 0.36, 1], [1, 0.42, 0.02]], o: null, col: null };
function ledTower() {
  const P = [], F = [], add = (x, y, z, a, k) => { P.push(x, y, z); F.push(a, k); };
  [[2.32, 34.2, 48, 0], [2.02, 32.9, 40, 0], [1.5, 39.7, 32, 0]].forEach(([r, y, n]) => { for (let i = 0; i < n; i++) { const a = i / n * 6.2832; add(Math.cos(a) * r, y, Math.sin(a) * r, i / n, 0); } });
  for (let i = 0; i < 8; i++) for (let y = 3; y < 31; y += 1.4) { const a = i / 8 * 6.2832, r = 1.06 + 2.55 * Math.pow(Math.max(0, 1 - y / 40), 1.45); add(Math.cos(a) * r, y, Math.sin(a) * r, y / 31 + i * 0.03, 1); }
  for (let y = 40.6; y < 47; y += 0.8) add(0, y, 0, y * 0.05, 2); add(0, 51, 0, 0, 3);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aF', new THREE.Float32BufferAttribute(F, 2));
  const m = new THREE.ShaderMaterial({ uniforms: { t: LED.t, k: LED.k, h: LED.h, col: { value: LED_TW.col = new THREE.Color() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute vec2 aF; uniform float t,k,h; uniform vec3 col; varying vec3 vC; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); gl_Position=k<.03?vec4(2.,2.,2.,1.):projectionMatrix*mv; float i,s=1.; vec3 c=col; if(aF.y<.5){ i=.25+pow(fract(aF.x*3.-t*.12),4.)*1.1; c=mix(col,vec3(1.),.35); } else if(aF.y<1.5) i=pow(fract(aF.x-t*.16),9.)*1.2; else if(aF.y<2.5){ i=.75; c=mix(col,vec3(1.),.5); s=1.7; } else { i=step(.82,fract(t*.55))*1.2; c=vec3(1.); s=3.; } vC=c*i*k; gl_PointSize=clamp(h*.4*s/max(.5,-mv.z),3.,60.); }',
    fragmentShader: 'varying vec3 vC; void main(){ float r=length(gl_PointCoord-.5)*2.; if(r>1.) discard; float a=1.-r; gl_FragColor=vec4(vC*(a*a*.6+smoothstep(.4,.15,r)),1.); }' });
  const o = LED_TW.o = new THREE.Points(g, m); o.position.set(LED_TW.x, 0, LED_TW.z); o.renderOrder = 3; o.userData.noShadow = true; POV.scene.add(o);
}
function ledFrame(T) {
  LED.t.value = T % 4500; LED.k.value = GFX.cur && GFX.cur.key === 'min' ? 0 : darkness(); LED.h.value = POV.renderer.domElement.height;
  const c = POV.cam.position, near = Math.hypot(c.x - LED_TW.x, c.z - LED_TW.z) < (POV.fogFar || 60) + 6; if (near && !LED_TW.o) ledTower(); if (LED_TW.o) LED_TW.o.visible = near;
  const q = T / 16, i = Math.floor(q) % 3, f = Math.max(0, (q % 1 - 0.8) / 0.2), A = LED_TW.c[i], B = LED_TW.c[(i + 1) % 3], v = A.map((x, j) => x + (B[j] - x) * f); if (TWR.value) TWR.value.set(v[0], v[1], v[2], T % 4500 * 1.1); if (LED_TW.col) LED_TW.col.setRGB(v[0], v[1], v[2]);
}
