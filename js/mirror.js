'use strict';
// ===== 水面倒影：水是最後才畫的，畫水之前先把已經畫好的畫面複製一份，水面再把反射的方向投到對岸，取那裡的顏色 =====
// 不用把場景再畫一次；同一格只複製一次，看不到水就不複製。極省電不做；出錯就關掉，水面回到原來的樣子。
const MIRROR = { bad: false, on: false, tex: null, w: 0, h: 0, n: -1, u: { scr: { value: null }, uK: { value: 0 } } };
const MIRROR_GLSL = {
  vs: 'attribute vec4 aB; attribute vec4 aW; varying vec4 vB; varying vec4 vF;',            // aB＝水面範圍（中心 x,z、半寬、半深；半深是負的＝橢圓），aW＝水裡的建築正面（x0,x1,z,有沒有）
  // 從 p 往 d 走，多遠會碰到對岸
  fs: `uniform sampler2D scr; uniform float uK; varying vec4 vB; varying vec4 vF;
float shoreD(vec2 p,vec2 d){ vec2 q=p-vB.xy; float t; if(vB.w<0.){ vec2 r=vec2(vB.z,-vB.w), a=q/r, b=d/r; float A=dot(b,b),B=dot(a,b),C=dot(a,a)-1.; t=(-B+sqrt(max(B*B-A*C,0.)))/A; } else { vec2 s=vec2(d.x<0.?-1.:1.,d.y<0.?-1.:1.); vec2 k=(s*vB.zw-q)/(s*max(abs(d),vec2(1e-4)))*s*s; t=min(k.x,k.y); }
 if(vF.w>0.&&d.y<-.001&&p.y>vF.z){ float k=(vF.z-p.y)/d.y, x=p.x+d.x*k; if(x>vF.x&&x<vF.y) t=min(t,k); } return max(t,.05); }`,
  use: ` if(uK>0.&&sea<.5){ vec3 Q=reflect(-V,normalize(mix(vec3(0.,1.,0.),N,.055))); Q.y=abs(Q.y); float hl=max(length(Q.xz),1e-3), t=shoreD(p,Q.xz/hl)/hl+.15; vec4 r=projectionMatrix*viewMatrix*vec4(vW+Q*t,1.); vec2 b=r.xy/r.w*.5+.5; vec2 k=smoothstep(vec2(0.),vec2(.06),b)*smoothstep(vec2(0.),vec2(.1),1.-b); if(r.w>0.) sk=mix(sk,texture2D(scr,b).rgb*.93,k.x*k.y*uK); }\n`,
};
function mirrorBox(geo, B, W) { const n = geo.attributes.position.count, f = (v) => new THREE.Float32BufferAttribute([].concat(...Array(n).fill(v)), 4); geo.setAttribute('aB', f(B)); geo.setAttribute('aW', f(W || [0, 0, 0, 0])); }
function mirrorKW(r, i) {                                          // 第 i 塊水面屬於哪個池子
  if (i >= KWN && i < JW0) return [[KPOND.cx, KPOND.cy, KPOND.rx, -KPOND.ry], [252.6, 262.6, 27.4, 1]];
  if (i >= JW0 && i < JW1) return [[JLAKE.cx, JLAKE.cy, JLAKE.rx, -JLAKE.ry]];
  return [[(r[0] + r[2]) / 2, (r[1] + r[3]) / 2, (r[2] - r[0]) / 2, (r[3] - r[1]) / 2]];
}
function mirrorGrab(R) {                                           // 每塊水面要畫之前呼叫：這一格還沒複製過就複製
  const M = MIRROR; if (M.bad || !M.want || R.getRenderTarget() || M.n === R.info.render.frame) return;
  try {
    const s = R.getDrawingBufferSize(M.v || (M.v = new THREE.Vector2())); let fresh = false;
    if (!M.tex || M.w !== s.x || M.h !== s.y) { fresh = true; if (M.tex) M.tex.dispose(); M.w = s.x; M.h = s.y; const t = M.tex = new THREE.DataTexture(null, s.x, s.y, THREE.RGBFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; M.u.scr.value = t; }
    M.n = R.info.render.frame; const now = performance.now(); if (!fresh && GFX.cur.id === 'low' && now - M.t < 28) return; M.t = now;                 // 省電檔：隔一格才更新，倒影晚一格看不出來
    const gl = R.getContext(), q = R.properties.get(M.tex).__webglTexture;
    if (fresh || !q) R.copyFramebufferToTexture(M.o || (M.o = new THREE.Vector2()), M.tex);
    else { R.state.activeTexture(gl.TEXTURE0); R.state.bindTexture(gl.TEXTURE_2D, q); gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, M.w, M.h); R.state.unbindTexture(); }   // 沿用同一塊記憶體，不用每格重新配置

  } catch (e) { M.bad = true; M.u.uK.value = 0; console.warn('水面倒影先關掉', e); }
}
function mirrorFrame() { const M = MIRROR; M.want = !M.bad && GFX.cur && GFX.cur.key !== 'min' && (GFX.cur.id !== 'low' || TRIM.n < 2); M.u.uK.value = M.want && M.tex ? 1 : 0; }
