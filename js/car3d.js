'use strict';
// ===== 路上汽車的細節：玻璃和烤漆映出天空、門縫、把手、輪拱、車牌、車上的貨 =====
// 反射直接用天空的顏色算，不必另外拍環境圖；極省電不算。零件併成一個網格。
function carShine(m, amt, base, bus) {
  if (m.userData.shine) return m; m.userData.shine = bus ? 'b' : amt;
  m.onBeforeCompile = sh => {
    const U = SKYC.uni || {}; sh.uniforms.rZ = U.uZ || { value: new THREE.Color('#3d8fe0') }; sh.uniforms.rH = U.uH || { value: new THREE.Color('#cfe9f8') }; sh.uniforms.rK = BLADE.k; sh.uniforms.rN = NIGHT;
    if (bus) sh.vertexShader = 'varying vec3 vCp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vCp=position;');
    sh.fragmentShader = (bus ? 'varying vec3 vCp; ' : '') + 'uniform vec3 rZ,rH; uniform float rK,rN;\n' + sh.fragmentShader.replace('#include <envmap_fragment>', `#include <envmap_fragment>
 if(rK>.5){ vec3 cv=normalize(vViewPosition),rr=reflect(-cv,normal),rw=normalize((vec4(rr,0.)*viewMatrix).xyz); float an=atan(rw.z,rw.x),hl=.1+.05*sin(an*7.)+.035*sin(an*17.+1.); float fr=pow(1.-max(dot(normal,cv),0.),4.);
  vec3 sk=mix(rH,rZ,smoothstep(.05,.75,rw.y)); sk=mix(sk,vec3(1.)*(1.-rN*.85),.55*smoothstep(.5,.75,sin(an*3.+rw.y*5.)*.5+.5)*smoothstep(.15,.4,rw.y)*(1.-smoothstep(.6,.9,rw.y))); sk=mix(rH*vec3(.34,.38,.32),sk,smoothstep(hl-.02,hl+.02,rw.y)); sk=mix(rH*.3,sk,smoothstep(-.06,.0,rw.y));
  outgoingLight=mix(outgoingLight,sk,clamp(${base.toFixed(3)}+fr*${amt.toFixed(3)},0.,.9)); }${bus ? ` vec2 bq=vec2(vCp.x/.36,vCp.y); float bi=floor(bq.x),bh=fract(sin(bi*12.7+vCp.z*.0)*437.5); vec2 bd=vec2((fract(bq.x)-.5)*.36,bq.y-.96-.03*bh); float sl=max(1.-smoothstep(.066,.076,max(abs(bd.x),abs(bd.y))),(1.-smoothstep(.085,.095,abs(bd.x)))*step(bd.y,-.06))*step(.38,bh); float st=(1.-smoothstep(.12,.13,abs(bd.x)))*step(vCp.y,.86); outgoingLight+=vec3(1.,.76,.44)*rN*(.4+.34*smoothstep(.75,1.35,vCp.y))*(1.-.78*max(sl,st*.55));` : ''}`);
  };
  m.customProgramCacheKey = () => 'shine' + amt + base + (bus ? 'b' : ''); return m;
}
function carExtras(car, K, kind, bv) {
  const P = [], L = K.L, B = (c, w, h, d, x, y, z) => P.push([new THREE.BoxGeometry(w, h, d), lfM(x, y, z), c]), C = (c, r0, r1, h, x, y, z, n = 14) => P.push([new THREE.CylinderGeometry(r0, r1, h, n), lfM(x, y, z), c]);
  const side = 0.417, belt = CAR_Y(K.beltZ || 13.4), seam = shadeHex(K.body, -70), bus = kind.startsWith('bus'), X = L / 2 + bv, U = u => u - L / 2, alu = '#cdd3d8';
  [-1, 1].forEach(sd => {
    const z = sd * side; if (!bus) { K.wins.forEach((w, i) => { const a = U(w[0][0]) - 0.025, b = U(w[3][0]) + 0.02; [a, b].forEach(x => { if (Math.abs(x) < L / 2 - 0.06) B(seam, 0.007, belt - 0.3, 0.004, x, (belt + 0.29) / 2, z); }); B(alu, 0.075, 0.016, 0.014, a + 0.075, belt - 0.075, z); }); B(seam, L - 0.24, 0.006, 0.004, 0, 0.29, z); }
    else { B('#2f343a', 0.36, 0.006, 0.006, U(2.62), 0.27, z + sd * 0.012); [2.44, 2.62, 2.8].forEach(u => B(seam, 0.008, belt - 0.27, 0.01, U(u), (belt + 0.27) / 2, z + sd * 0.012)); [0.9, 1.35, 1.8].forEach(u => { B(seam, 0.38, 0.006, 0.006, U(u), 0.36, z); B(seam, 0.38, 0.006, 0.006, U(u), 0.27, z); }); for (let u = 0.15; u < L; u += 0.55) B('#ffb347', 0.05, 0.02, 0.012, U(u), CAR_Y(30.4), sd * 0.384); }
    K.wheels.forEach(u => { P.push([new THREE.TorusGeometry(0.178, 0.017, 6, 14, Math.PI), lfM(U(u), 0.17, z), '#2a2d31']); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.2832; P.push([new THREE.BoxGeometry(0.018, 0.07, 0.006), lfM(U(u) + Math.cos(a) * 0.045, 0.155 + Math.sin(a) * 0.045, sd * 0.429, 1, 1, 1, 0, 0, a - Math.PI / 2), '#5b6168']); } C('#8c939a', 0.02, 0.02, 0.012, U(u), 0.155, 0, 8); P[P.length - 1][1] = lfM(U(u), 0.155, sd * 0.43, 1, 1, 1, Math.PI / 2); });
    B('#ff9d3b', 0.012, 0.03, 0.06, X + 0.008, CAR_Y(carProfZ(K.prof, L - 0.001)) - 0.155, sd * 0.31);
  });
  // 車牌（輕型車黃底、遊覽車綠底白字）、水箱罩橫條、尾門縫和把手、天線、雨刷
  const pc = bus ? '#2f7d4f' : '#f2c83a', pt = bus ? '#ffffff' : '#25282c'; [1, -1].forEach(s => { B(pc, 0.008, 0.075, 0.15, s * (X + 0.006), 0.235, 0); for (let i = 0; i < 4; i++) B(pt, 0.004, 0.032, 0.018, s * (X + 0.011), 0.227, (i - 1.5) * 0.031); B(pt, 0.004, 0.01, 0.06, s * (X + 0.011), 0.261, 0); });
  const fz = CAR_Y(carProfZ(K.prof, L - 0.001)); [-0.012, 0.004].forEach(o => B(alu, 0.006, 0.006, 0.27, X + 0.016, fz - 0.118 + o, 0)); if (kind !== 'truck') { B(seam, 0.004, 0.006, 0.6, -X - 0.001, belt - 0.05, 0); B(alu, 0.012, 0.018, 0.16, -X - 0.004, belt - 0.13, 0); }
  if (kind === 'kei' || kind === 'kei2') { P.push([new THREE.CylinderGeometry(0.004, 0.006, 0.22, 5), lfM(U(0.2), CAR_Y(22) + 0.1, 0.22, 1, 1, 1, 0, 0, 0.5), '#2a2d31']); }
  if (kind === 'kei') [-0.26, 0.26].forEach(z => { B(alu, 0.72, 0.014, 0.02, U(0.56), CAR_Y(22.4) + 0.045, z); [0.24, 0.88].forEach(u => B('#5b6168', 0.03, 0.04, 0.02, U(u), CAR_Y(22.4) + 0.022, z)); });
  if (kind === 'van') { // 車頂一杯大豆漿
    const y = CAR_Y(24.2), x = U(0.62); B('#8b5a2b', 0.34, 0.03, 0.34, x, y + 0.03, 0); C('#fffaf0', 0.125, 0.095, 0.27, x, y + 0.18, 0, 20); C('#d7261e', 0.119, 0.107, 0.1, x, y + 0.19, 0, 20); C('#ffffff', 0.135, 0.135, 0.03, x, y + 0.33, 0, 20); C('#f4eee0', 0.1, 0.12, 0.035, x, y + 0.36, 0, 20); P.push([new THREE.CylinderGeometry(0.012, 0.012, 0.2, 8), lfM(x + 0.04, y + 0.44, 0, 1, 1, 1, 0, 0, -0.25), '#e8593b']);
    [[1.05, -0.2], [1.05, 0.2]].forEach(([u, z]) => B('#5b6168', 0.03, 0.012, 0.03, U(u) - 0.02, y + 0.012, z));
  }
  if (kind === 'truck') { // 貨台上的蔬果箱、一袋黃豆
    const y = CAR_Y(K.bedFloor) + 0.012, bx = [['#c79a5c', 0.2, 0.17, '#e8762c'], ['#c79a5c', 0.2, -0.17, '#7fb24a'], ['#b98a4e', 0.47, 0.17, '#d23b2f'], ['#c79a5c', 0.47, -0.17, '#f1c93b']];
    bx.forEach(([c, u, z, f], q) => { const x = U(u); [-1, 1].forEach(s => { [0.03, 0.075, 0.12].forEach(h => { B(c, 0.23, 0.034, 0.012, x, y + h, z + s * 0.14); B(c, 0.012, 0.034, 0.28, x + s * 0.112, y + h, z); }); }); B('#6d4a28', 0.21, 0.09, 0.26, x, y + 0.05, z); for (let i = 0; i < 12; i++) P.push([lfBall(6), lfM(x - 0.075 + (i % 3) * 0.075, y + 0.115 + hash3(i, q, 2) * 0.03, z - 0.1 + Math.floor(i / 3) * 0.066, 0.04, 0.038, 0.04), f]); });
    [[0.72, 0.16], [0.72, -0.14]].forEach(([u, z], i) => { P.push([lfBall(10), lfM(U(u), y + 0.1, z, 0.1, 0.12, 0.13), '#d8c39a']); C('#b99f70', 0.045, 0.03, 0.05, U(u), y + 0.225, z, 8); });
  }
  if (bus) { // 車頂冷氣、天窗、行李箱線、兩端行先牌（夜裡會亮）
    const y = CAR_Y(32) + 0.01; [[0.75, 0.7], [2.05, 0.5]].forEach(([u, w]) => { B('#dfe3e6', w, 0.09, 0.5, U(u), y + 0.045, 0); for (let i = 0; i < 6; i++) B('#8c939a', w * 0.08, 0.006, 0.42, U(u) + (i - 2.5) * w * 0.14, y + 0.092, 0); });
    const led = mesh(new THREE.BoxGeometry(0.02, 0.085, 0.46), CAR3_MATS.led || (CAR3_MATS.led = new THREE.MeshBasicMaterial({ color: '#ffae42' })), L / 2 + bv * 0.6 - 0.02, CAR_Y(29.6), 0); car.add(led); B('#15181b', 0.018, 0.12, 0.52, L / 2 + bv * 0.6 - 0.022, CAR_Y(29.6), 0);
    [-1, 1].forEach(s => { B('#22262b', 0.03, 0.13, 0.05, X - 0.05, CAR_Y(26.6), s * 0.47); B('#22262b', 0.016, 0.016, 0.13, X - 0.06, CAR_Y(29.4), s * 0.42); });
  }
  car.add(new THREE.Mesh(lfMerge(P), CAR3_MATS.extra || (CAR3_MATS.extra = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 30 }))));
}
