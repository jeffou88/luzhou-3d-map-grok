'use strict';
// ===== 3D 畫面品質：天空與日夜光影、陰影、水面、地面質感、草叢、路燈、畫質分級與合併繪製 =====

// ---------- 畫質分級 ----------
const GFX = {
  // 四級：極省電給很弱的手機（解析度 0.75 倍、只畫 40 公尺內、富士山圖更小），省電是一般手機，標準、精緻給電腦。
  // 極省電的 id 也是 low，所有「省電少蓋一點零件」的地方都會套用；用 key 分辨。
  tiers: [
    { id: 'low', key: 'min', name: '極省電', pr: 1, shadow: 0, far: 62, near: 16, grass: 0, every: 0 },
    { id: 'low', name: '省電', pr: 1.25, shadow: 0, far: 82, near: 22, grass: 0, every: 0 },
    { id: 'mid', name: '標準', pr: 1.5, shadow: 1024, far: 108, near: 30, grass: 14, every: 3 },
    { id: 'high', name: '精緻', pr: 1.5, shadow: 2048, far: 135, near: 40, grass: 22, every: 2 },
  ],
  auto: null, cur: null, ema: 16, slow: 0, warm: 0,
};
function gfxPick() {
  const want = S.gfx || 'auto';
  if (want !== 'auto') return GFX.tiers.find(t => (t.key || t.id) === want) || GFX.tiers[2];
  if (GFX.auto === null) {
    // 電腦從精緻開始，太慢再降；手機從省電開始（不算影子、解析度 1 倍）；很弱的手機（記憶體 3GB 以下、4 核以下、不支援 WebGL2）直接極省電
    const n = navigator, coarse = window.matchMedia && matchMedia('(pointer: coarse)').matches;
    const weak = (n.deviceMemory && n.deviceMemory <= 3) || (n.hardwareConcurrency && n.hardwareConcurrency <= 4) || (POV.renderer && !POV.renderer.capabilities.isWebGL2);
    GFX.auto = coarse ? (weak ? 0 : 1) : 3;
    let cap = null; try { cap = localStorage.getItem('djGfxCap'); } catch (e) {}           // 這台曾經被收回 3D：之後都從那時降到的等級開始
    if (cap !== null && !isNaN(+cap)) GFX.auto = Math.min(GFX.auto, +cap);
  }
  return GFX.tiers[GFX.auto];
}
function gfxApply() {
  const t = gfxPick(); if (GFX.cur === t) return;
  GFX.cur = t; GFX.warm = 0; GFX.slow = 0;
  POV.fogNear = t.near; POV.fogFar = t.far; POV.cam.far = t.far + 80; if (POV.scene && POV.scene.fog) { POV.scene.fog.near = t.near; POV.scene.fog.far = t.far; }
  POV.renderer.setPixelRatio(Math.min(t.pr, window.devicePixelRatio || 1));
  const sun = POV.sun; sun.castShadow = t.shadow > 0;
  if (t.shadow && sun.shadow.mapSize.x !== t.shadow) { sun.shadow.mapSize.set(t.shadow, t.shadow); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
  povResize();
}
// 自動模式：連續好幾秒太慢就降一級（只降不升，畫面才不會忽好忽壞）
// 省電檔的保險：平均一格超過 24 毫秒（低於約 42 格）連續 2.5 秒，就先關掉一批新加的細節；再不夠快就關第二批。
// 只關「看起來更漂亮」的東西，景物不會少；不管畫質是自動還是自己選的都有效。這次玩的期間不會再打開，免得忽開忽關。
const TRIM = { n: 0, ema: 16, slow: 0, warm: 0 };   // 1：近處草葉石子；2：水面倒影、水燈減半
function trimWatch(dt) {
  if (!GFX.cur || GFX.cur.id !== 'low' || TRIM.n > 1 || dt > 0.25 || document.hidden || (typeof WARM !== 'undefined' && WARM.on)) { TRIM.warm = TRIM.warm > 4 && dt <= 0.25 ? TRIM.warm : 0; return; }
  if ((TRIM.warm += dt) < 4) return;
  TRIM.ema += (dt * 1000 - TRIM.ema) * 0.05; TRIM.slow = TRIM.ema > 24 ? TRIM.slow + dt : 0;
  if (TRIM.slow > 2.5) { TRIM.n++; TRIM.slow = 0; TRIM.ema = 16; TRIM.warm = 2; }
}
function gfxWatch(dt) {
  trimWatch(dt);
  if ((S.gfx || 'auto') !== 'auto' || dt > 0.25 || document.hidden || !GFX.auto) return;   // 已經是最低一級就不再降
  if ((GFX.warm += dt) < 3) return;                            // 剛進 3D 還在編譯，不算
  GFX.ema += (dt * 1000 - GFX.ema) * 0.05;
  GFX.slow = GFX.ema > 30 ? GFX.slow + dt : 0;
  if (GFX.slow > 3) { GFX.auto--; GFX.ema = 16; }
}

// ---------- 地面質感：依世界座標在著色器裡算紋理，不必每塊另外貼圖 ----------
const SURF_KIND = {
  '#86bf5f': 'grass', '#a7d681': 'grass', '#9fd07a': 'grass', '#5aa64a': 'grass', '#c0563f': 'dirt', '#7d8a48': 'grass', '#676c74': 'asphalt', '#b7ada0': 'ballast', '#efdcae': 'sand',
  '#e6ddc9': 'pave', '#d6d0c4': 'pave', '#ddd6c6': 'pave', '#e2dccd': 'pave', '#ebe6d8': 'pave', '#cfc9bd': 'pave',
  '#cbbd9f': 'stone', '#cfc6b3': 'stone', '#ddd6c4': 'dirt', '#d0bf98': 'dirt', '#c4b8a6': 'stone', '#d8cfbd': 'dirt', '#cdbf9f': 'dirt', '#8f7a4c': 'dirt',
};
const SURF_NOISE = `
varying vec3 vSf;
float sfH(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.y); }
float sfN(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(sfH(i),sfH(i+vec2(1.,0.)),f.x),mix(sfH(i+vec2(0.,1.)),sfH(i+vec2(1.,1.)),f.x),f.y); }
`;
const SURF_CODE = {
  snow: `float m=sfN(p*.16)*.6+sfN(p*.5+3.)*.4; c=mix(c*vec3(.8,.885,1.),min(c*1.03,vec3(1.)),m); float dq=p.x*.8+p.y*.5+sfN(p*.35)*3.4, dv=sin(dq*2.6)*.5+sin(dq*5.3+sfN(p*.9)*2.)*.3; c*=1.+vec3(.05,.036,.016)*dv*(1.-smoothstep(12.,40.,vSf.z)); c*=1.+(sfN(p*6.)-.5)*.05*near; c+=step(.985,sfH(floor(p*26.)))*.16*near;`,
  grass: `float m=sfN(p*.13)*.6+sfN(p*.41+7.)*.4; float b=sfN(vec2(p.x*9.,p.y*3.5))*.5+sfN(p*17.)*.5; c=mix(c*vec3(.70,.69,.60),c*vec3(.92,.83,.74),m); c*=1.+(b-.5)*.42*near; c=mix(c,c*vec3(1.16,1.0,.62),smoothstep(.62,.85,sfN(p*.23+31.))*.5);`,
  asphalt: `float g=sfN(p*24.)*.5+sfN(p*47.)*.5; c*=.93+(g-.5)*.34*near; c*=.93+.14*sfN(p*.35); float k=abs(sfN(p*.8+5.)-.5); c*=1.-.16*(1.-smoothstep(.0,.012,k))*near;`,
  pave: `vec2 q=p/.6; vec2 id=floor(q); q=fract(q); float w=.018+vSf.z*.004; vec2 e=min(q,1.-q); float ln=1.-smoothstep(w*.4,w,min(e.x,e.y)); c*=.95+.1*sfH(id)*near+.02; c*=1.-.24*ln*near; c*=.96+.08*sfN(p*.5); c*=1.+(sfN(p*30.)-.5)*.07*near;`,
  stone: `vec2 q=p/vec2(.46,.3); q.x+=mod(floor(q.y),2.)*.5; vec2 id=floor(q); q=fract(q); q+=(vec2(sfN(p*3.),sfN(p*3.+9.))-.5)*.06; float w=.05+vSf.z*.006; vec2 e=min(q,1.-q); float ln=1.-smoothstep(w*.4,w,min(e.x,e.y*.7)); c*=.86+.24*sfH(id)*near+.04; c*=1.-.34*ln*near; c*=1.+(sfN(p*22.)-.5)*.12*near;`,
  sand: `float n2=1.-smoothstep(5.,26.,vSf.z), sw=sfN(p*.42)*.9+sfN(p*1.7+4.)*.13, ph=(p.y*.94+p.x*.34+sw)*31., am=smoothstep(.25,.6,sfN(p*.21+11.))*.75+.25; float r=pow(.5+.5*sin(ph),1.5), dr=cos(ph); c*=1.+((r-.42)*.09+dr*.075)*n2*am; c*=.94+.11*sfN(p*.4); c*=1.+(sfH(floor(p*95.))-.5)*.085*(1.-smoothstep(2.,9.,vSf.z)); c*=1.+(sfN(p*9.)-.5)*.045*near; c+=vec3(1.,.95,.8)*step(.9965,sfH(floor(p*90.)+3.))*.26*(1.-smoothstep(3.,11.,vSf.z)); c*=mix(1.,.72,smoothstep(116.6,118.6,p.y+sin(p.x*.5)*.3));`,
  dirt: `c*=.88+.22*sfN(p*.7); c*=1.+(sfN(p*13.)*.6+sfN(p*31.)*.4-.5)*.34*near;`,
  ballast: `float g=sfN(p*15.); c*=.72+.56*g*near+.28*(1.-near); c*=.94+.12*sfN(p*.8);`,
};
// 近處的草葉：每一小格一根，依鏡頭的高度算出它在地上「蓋住」哪裡，所以走動時會像真的草一樣前後遮擋。只畫 11 公尺內，極省電不畫
const BLADE = { k: { value: 0 } };
const BLADE_CODE = ` if(sfK>0.&&vSf.z<11.){ float gf=(1.-smoothstep(4.,11.,vSf.z))*sfK; vec2 dv=p-sfC.xz; float dl=length(dv); vec2 ax=dv/max(dl,.01),nx=vec2(-ax.y,ax.x); float ln=clamp(dl/max(sfC.y,.3),.35,3.)*(.62+.75*sfN(p*1.9+3.)); const mat2 R=mat2(.829,.559,-.559,.829); vec3 g0=c; c*=1.-.2*gf;
 for(int i=0;i<5;i++){ vec2 q=R*(p-ax*float(4-i)*.043)/.048; q.y+=sin(q.x*.19)*1.3; float rw=sfH(vec2(floor(q.y),7.7))*9.; q.x+=rw; vec2 id=floor(q); float h1=sfH(id+.5),h2=sfH(id+17.3),h3=sfH(id+41.7); vec2 v=(q-id-.15-.7*vec2(h1,h2))*R*.048+ax*float(4-i)*.043; float t=dot(v,ax)/((.035+.055*h3)*ln);
  if(t>0.&&t<1.){ float s=abs(dot(v,nx)-(h2-.5)*.05*t*t),w=.0075*(1.-t*.75)+vSf.z*.0009; c=mix(c,g0*mix(vec3(.72,.78,.7),mix(vec3(1.18,1.2,1.),vec3(1.42,1.3,.95),h1*h1),t),(1.-smoothstep(w*.45,w,s))*gf); } }
 vec2 fi=floor(p/.55); float fh=sfH(fi+3.7); if(fh>.9){ vec2 fv=p-(fi+.25+.5*vec2(sfH(fi+9.1),sfH(fi+5.3)))*.55; float fr=length(fv); float fa=atan(fv.y,fv.x); c=mix(c,fh>.965?vec3(.98,.85,.42):vec3(.96,.95,.93),(1.-smoothstep(.016,.021+vSf.z*.0008,fr*(1.15+.3*cos(fa*5.))))*gf); c=mix(c,vec3(.93,.7,.2),(1.-smoothstep(.005,.008,fr))*gf); } }`;
// 近處的碎石路：每一小格一顆小石子，朝光的一邊亮、另一邊暗
const PEBBLE_CODE = ` if(sfK>0.&&vSf.z<10.){ float gf=(1.-smoothstep(3.5,10.,vSf.z))*sfK; vec3 g0=c; for(int i=0;i<2;i++){ float z=i==0?.095:.052; vec2 q=p/z+float(i)*7.3,id=floor(q); float h1=sfH(id+.5),h2=sfH(id+23.1),h3=sfH(id+51.9); if(h3<.3) continue; vec2 v=(q-id-.5-(vec2(h1,h2)-.5)*.42)*vec2(.85+.4*h2,1.2-.4*h2); float R=.17+.15*h1,r=length(v)/R, e=vSf.z*.02/(z*20.*R);
  c=mix(c,g0*.74,(1.-smoothstep(1.,1.35+e,length(v+vec2(.05,-.06))/R))*gf*.7); c=mix(c,g0*mix(vec3(.84,.86,.9),vec3(1.16,1.13,1.07),h3)*(1.+.19*dot(v/R,vec2(-.6,-.8))),(1.-smoothstep(.85-e,1.+e,r))*gf); } }`;
const GRAIN_CODE = ' if(sfK>0.&&vSf.z<8.){ float gf=(1.-smoothstep(2.5,8.,vSf.z))*sfK, a=sfN(p*70.), b=sfN(p*31.+9.); c*=1.+gf*((a-.5)*.13+(b-.5)*.1-.13*smoothstep(.74,.86,b)); }';   // 石板近看的細顆粒和小凹洞
// 草地上一片片的野花和三葉草：只在雜訊夠高的地方長，走遠了慢慢化成淡淡的顏色；極省電不畫
const WILD_CODE = ` if(sfK>0.&&vSf.z<60.){ float wm=smoothstep(.6,.76,sfN(p*.115+50.)), cl=smoothstep(.58,.7,sfN(p*.19+90.)); c=mix(c,c*vec3(.8,.93,.84),cl*.6*(1.-smoothstep(30.,60.,vSf.z)));
 if(wm>.01){ float wk=sfN(p*.047+20.); vec3 w1=wk<.4?vec3(.98,.97,.93):wk<.52?vec3(.98,.82,.25):wk<.62?vec3(.96,.62,.76):vec3(.7,.6,.93); float wf=1.-smoothstep(13.,34.,vSf.z); c=mix(c,w1*.92,wm*.13*(1.-wf)*(1.-smoothstep(40.,60.,vSf.z)));
  if(wf>.01) for(int i=0;i<2;i++){ float z=i==0?.34:.23; vec2 q=p/z+float(i)*5.7,id=floor(q); float h1=sfH(id+2.5); if(h1>wm*.62) continue; float h2=sfH(id+29.1),h3=sfH(id+61.3); vec2 v=(q-id-.28-.44*vec2(h2,h3))*z; float r=length(v), an=atan(v.y,v.x), R=(.036+.02*h3)*(i==0?1.:.75), e=vSf.z*.0022;
   c=mix(c,c*.72,(1.-smoothstep(R,R*1.9+e,length(v+vec2(.012,-.016))))*.5*wf); c=mix(c,mix(w1,vec3(1.),h2*.3),(1.-smoothstep(R-e,R+e,r*(1.1+.24*cos(an*5.+h2*6.))))*wf); c=mix(c,wk<.52&&wk>=.4?vec3(.85,.5,.12):vec3(.97,.8,.28),(1.-smoothstep(R*.3-e*.4,R*.36+e*.4,r))*wf); } } }`;
const BLADE_MIX = { grass: BLADE_CODE + WILD_CODE, dirt: PEBBLE_CODE, pave: GRAIN_CODE, stone: GRAIN_CODE };
const SURFS = {};
function surf(color, rank = 0) {
  const key = color + '|' + rank; if (SURFS[key]) return SURFS[key];
  const m = new THREE.MeshLambertMaterial({ color }), kind = SURF_KIND[color];
  // 一層層貼在地上的色塊只差幾公釐，遠處深度分不出來會閃爍；用 polygonOffset 固定上下關係
  if (rank) { m.polygonOffset = true; m.polygonOffsetFactor = -rank * 0.12; m.polygonOffsetUnits = -rank * 6; }
  m.userData.col = color;
  if (kind) {
    m.onBeforeCompile = sh => {
      sh.vertexShader = 'varying vec3 vSf;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvec4 sfW=modelMatrix*vec4(transformed,1.); vSf=vec3(sfW.xz,-mvPosition.z);');
      if (BLADE_MIX[kind]) { sh.uniforms.sfC = GLOW.c; sh.uniforms.sfK = BLADE.k; }
      sh.fragmentShader = (BLADE_MIX[kind] ? 'uniform vec3 sfC; uniform float sfK;\n' : '') + SURF_NOISE + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>\n{ vec2 p=vSf.xy; float near=1.-smoothstep(6.,34.,vSf.z); vec3 c=diffuseColor.rgb; ${SURF_CODE[kind]}${BLADE_MIX[kind] || ''} diffuseColor.rgb=c; }`);
    };
    m.customProgramCacheKey = () => 'surf-' + kind;
  }
  return (SURFS[key] = m);
}
function groundY(y) { return y; }
const FLAT_GEO = ['PlaneGeometry', 'ShapeGeometry', 'RingGeometry', 'CircleGeometry'];
// 蓋好之後整理一遍：地面色塊換成有質感的材質、設定誰投影誰受影
function sceneFinish(root) {
  root.updateMatrixWorld(true);
  const dep = {}, flats = new Map(), P = new THREE.Vector3();
  root.traverse(o => {
    if (!o.isMesh) return;
    const m = o.material, one = !Array.isArray(m), flat = o.userData.flat || (FLAT_GEO.includes(o.geometry.type) && Math.abs(o.rotation.x + Math.PI / 2) < 0.01 && o.position.y < 0.03);
    if (flat && one && m.isMeshLambertMaterial && !m.map && !o.isInstancedMesh) { o.material = surf(m.userData.col || '#' + m.color.getHexString(), Math.max(0, Math.round(o.position.y * 1000))); o.receiveShadow = true; o.userData.flat = true;
      P.setFromMatrixPosition(o.matrixWorld); const k = o.material.uuid + '|' + Math.floor(P.x / 48) + ',' + Math.floor(P.z / 48); (flats.get(k) || flats.set(k, []).get(k)).push(o); return; }
    if (!one || m.isMeshBasicMaterial || m.isShaderMaterial) return;
    o.receiveShadow = true;
    if (m.isMeshLambertMaterial && !m.map && !m.transparent && !m.alphaTest && !m._obc && !m.vertexColors && !o.matrixAutoUpdate) { let t = TONED.get(m); if (!t) { TONED.set(m, t = matTone(m.clone())); t.userData = Object.assign({}, m.userData, { tone: 1 }); } o.material = t; }
    const plane = o.geometry.type === 'PlaneGeometry' && !m.alphaTest;
    if (o.userData.noShadow || o.userData.lodFar || (m.transparent && !m.alphaTest) || plane) return;
    o.castShadow = true;
    if (m.alphaTest && m.map && m.isMeshLambertMaterial && m.side === THREE.DoubleSide && o.isInstancedMesh) { leafLight(m); o.receiveShadow = false; }
    if (m.alphaTest && m.map) o.customDepthMaterial = dep[m.uuid] || (dep[m.uuid] = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: m.map, alphaTest: m.alphaTest, side: THREE.DoubleSide }));
  });
  mergeBuckets(root, flats, m => { m.receiveShadow = true; m.userData.flat = true; });
}
// 有洞的葉片貼圖縮小後會越來越透明，遠一點的樹就像掉光葉子；依縮小的程度把不透明度補回來
const leafMip = fs => fs.replace('#include <alphatest_fragment>', '#ifdef USE_MAP\n { vec2 qx=dFdx(vUv)*128.,qy=dFdy(vUv)*128.; float ml=.5*log2(max(max(dot(qx,qx),dot(qy,qy)),1e-8)); float a0=diffuseColor.a; diffuseColor.rgb*=mix(1.,1./max(a0,.34),clamp(ml*.7,0.,1.)); diffuseColor.a*=1.+max(0.,ml)*.42; }\n#endif\n#include <alphatest_fragment>');
// 樹叢、茶樹這種團狀的葉子：表面有一片片葉子的明暗，輪廓參差不齊，不會像光滑的球
function leafyMat(m, f = 9, edge = 0.42) {
  const lo = GFX.cur && GFX.cur.id === 'low';                      // 低畫質：少算兩次雜點
  const old = m.onBeforeCompile, k0 = m.customProgramCacheKey ? m.customProgramCacheKey() : ''; m.onBeforeCompile = function (sh, r) {
    if (old) old.call(this, sh, r); sh.vertexShader = 'varying vec3 vLf,vLn,vLv;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvec4 lfW=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nlfW=instanceMatrix*lfW;\n#endif\nvLf=(modelMatrix*lfW).xyz;\n#ifdef USE_INSTANCING\nvLn=normalMatrix*mat3(instanceMatrix)*normal;\n#else\nvLn=normalMatrix*normal;\n#endif\n vLv=mvPosition.xyz;');
    sh.fragmentShader = `varying vec3 vLf,vLn,vLv;
float lfH(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float lfN(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(lfH(i),lfH(i+vec3(1,0,0)),f.x),mix(lfH(i+vec3(0,1,0)),lfH(i+vec3(1,1,0)),f.x),f.y),mix(mix(lfH(i+vec3(0,0,1)),lfH(i+vec3(1,0,1)),f.x),mix(lfH(i+vec3(0,1,1)),lfH(i+vec3(1,1,1)),f.x),f.y),f.z); }
` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n { float l=log2(1.+max(0.,-vLv.z)*.05),t=fract(l),F=${f.toFixed(1)}*exp2(-floor(l)); float m=lfN(vLf*F); float c=lfN(vLf*${(f * 0.13).toFixed(2)}); ${lo ? 'float a=mix(m,c,t*.5),b=.5*(m+c);' : 'float a=mix(m,lfN(vLf*F*.5),t),b=mix(lfN(vLf*F*2.),m,t);'}
 float rim=abs(dot(normalize(vLn),normalize(vLv))); if(rim<${edge.toFixed(2)}*(.35+a*.9+b*.35)*.9) discard; diffuseColor.rgb*=.62+.5*a*(.6+.4*b)+.34*c; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.2,1.12,.7),smoothstep(.62,.9,b)*.5); }`);
  };
  const key = 'leafy' + (lo ? 'L' : '') + f + edge
 + k0.slice(0, 12); m.customProgramCacheKey = () => key; return m;
}
// 葉片、草葉：不管板子朝哪邊都當成朝上受光（明暗已經算在葉色裡），背光面才不會變成一團黑
function leafLight(m) {
  if (m.userData.leaf) return m; m.userData.leaf = 1; const old = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => { old.call(m, sh, r); sh.vertexShader = sh.vertexShader.replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);'); sh.fragmentShader = leafMip(sh.fragmentShader.replace(/gl_FrontFacing/g, 'true')); };
  const key = 'leaf' + (m.userData.wind || ''); m.customProgramCacheKey = () => key; m.needsUpdate = true; return m;
}
// 夜裡亮著的障子窗、毛玻璃：批次方塊裡「剛好是這幾種窗紙色」的零件，天黑後自己發光
const NIGHT = { value: 0 };
function nightGlow(m) {
  m.onBeforeCompile = sh => {
    sh.uniforms.uNight = NIGHT;
    sh.fragmentShader = 'uniform float uNight;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
#ifdef USE_COLOR
 float gw=step(distance(vColor,vec3(.925,.902,.831)),.012)+step(distance(vColor,vec3(1.,.965,.863)),.012)*1.2; totalEmissiveRadiance+=gw*uNight*vec3(1.,.70,.34)*.85;
 totalEmissiveRadiance+=uNight*(step(distance(vColor,vec3(.2902,.3922,.4745)),.002)*vec3(.78,.55,.27)+step(distance(vColor,vec3(.8863,.3137,.1725)),.004)*vec3(.85,.36,.12)+step(distance(vColor,vec3(.8745,.9020,.9176)),.004)*vec3(.25,.42,.95)+step(distance(vColor,vec3(.9098,.3098,.1333)),.003)*vec3(.62,.24,.05)+(step(distance(vColor,vec3(.9333,.9529,.9647)),.002)+step(distance(vColor,vec3(.8784,.9137,.9373)),.002))*vec3(.10,.16,.46));
#endif`);
  };
  m.customProgramCacheKey = () => 'jpglow';
  return m;
}

// ---------- 建築質感：看零件顏色判斷是木頭、灰泥、瓦還是玻璃，在著色器裡依世界座標加紋理（不用貼圖、不多繪製次數）----------
// 木頭有木紋和一塊塊深淺不同的板子；灰泥有淡淡的水痕和手抹的痕跡；灰瓦一排排疊、每片深淺不同；茅草一絲絲；玻璃映天光；牆腳略暗
const TONE_FRAG = `
{ vec3 c=diffuseColor.rgb; float d=vTn.w, near=1.-smoothstep(7.,30.,d), mid=1.-smoothstep(24.,60.,d), l=dot(c,vec3(.333)), sat=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b));
 if(d<60.){ vec3 n=vTn.xyz; float up=abs(n.y), u=abs(n.x)>abs(n.z)?vTp.z:vTp.x, v=vTp.y;
 bool warm=c.r>c.g&&c.g>c.b;
 if(up>.3&&up<.985&&n.y>0.){
  vec2 dr=normalize(n.xz+1e-4); float s=dot(vTp.xz,dr), a=dot(vTp.xz,vec2(-dr.y,dr.x));
  if(l>.86&&sat<.09) c*=vec3(1.06,1.08,1.13);
  if(sat<.14&&l<.56){ float r=s/.3, f=fract(r); vec2 id=vec2(floor(r),floor(a/.25)); c*=1.+(sfH(id)-.5)*.26*mid; c*=1.-.34*(1.-smoothstep(0.,.2,f))*near; c*=.93+.16*sfN(vTp.xz*.5); c=mix(c,c*vec3(.92,1.02,.88),smoothstep(.6,.85,sfN(vTp.xz*.9+4.))*.5); }
  else if(warm&&sat>.12&&l<.62){ c*=.80+.4*(sfN(vec2(a*26.,s*2.2))*.6+sfN(vec2(a*60.,s*5.))*.4)*mid+.2*(1.-mid); c*=.90+.18*sfN(vTp.xz*.45); }
 } else if(up<.3){
  if(distance(c,vec3(.29,.392,.475))<.02){ float g=smoothstep(.35,.75,sfN(vec2(u*.55+v*.9,v*.35-u*.2)+d*.02)); c=mix(c,vec3(.62,.76,.86),(.18+.5*g)*mid); }
  else if(distance(c,vec3(.659,.38,.30))<.06){ float r=floor(v/.075), f=fract(v/.075), q=u/.24+mod(r,2.)*.5; c*=1.+(sfH(vec2(floor(q),r))-.5)*.34*mid; c=mix(c,vec3(.80,.74,.66),(1.-min(step(.12,f),step(.05,fract(q))))*.7*near); }
  else if(warm&&sat>.09&&l<.6){ float g=sfN(vec2(u*42.,v*2.6))*.6+sfN(vec2(u*95.,v*6.))*.4; c*=1.+(g-.5)*.42*near; c*=.93+.15*sfH(vec2(floor(u/.21),floor(v/2.4)))*mid; }
  else if(l>.66&&sat<.2){ if(min(c.r,min(c.g,c.b))>.87) c*=vec3(1.2,1.23,1.3); c*=.955+.065*sfN(vec2(u,v)*.9); c*=1.+(sfN(vec2(u*9.,v*7.))-.5)*.05*near; c*=1.-.09*smoothstep(.55,.9,sfN(vec2(u*5.,v*.35)))*mid; }
  else if(sat<.14){ c*=1.+(sfN(vec2(u*13.,v*13.))-.5)*.16*near; }
  c*=mix(.74,1.,smoothstep(-.05,.95,v));
 } }
 diffuseColor.rgb=c; }`;
// 貴船的石階：天黑後被兩排燈籠照成暖黃色（只在那一小塊地方，照著坡度算離地高度）
const KB_GLOW = `if(uNight>.01){ vec3 kq=vTp-vec3(45.5,0.,-107.2); if(abs(kq.x)<7.&&kq.z<2.5&&kq.z>-17.){ float kh=kq.y-clamp(-kq.z/11.2,0.,1.)*5.6, kl=abs(kq.x)-2.3; totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.56,.2)*uNight*.95*exp(-kl*kl*.3)*(1.-smoothstep(.2,2.6,kh))*smoothstep(2.5,0.,kq.z)*(.75+.25*cos(kq.z*7.854)); } }`;
// 和紙拉門、窗：近看有細木格；晚上屋裡的燈有遠有近，每一段亮度不同，不再是一整片死白
const SHOJI = { value: 1 };
const SHOJI_GLSL = `
#ifdef USE_COLOR
if(uShoji>0.&&distance(vColor,vec3(.925,.902,.831))<.012&&abs(vTn.y)<.3){ float sd=vTn.w, su=abs(vTn.x)>abs(vTn.z)?vTp.z:vTp.x, sn=1.-smoothstep(9.,24.,sd);
 vec2 sg=vec2(su/.21,vTp.y/.27), sf=min(fract(sg),1.-fract(sg))*vec2(.21,.27); float sw=.006+sd*.0011, sl=1.-smoothstep(sw*.6,sw*1.4,min(sf.x,sf.y));
 float lamp=.38+.48*smoothstep(.2,.85,sfN(vec2(su*.62,floor(vTp.y/2.6)*3.7+floor((abs(vTn.x)>abs(vTn.z)?vTp.x:vTp.z)*.5)))); lamp*=.82+.3*sfN(vec2(su*1.7,vTp.y*1.9));
 vec3 sk=(1.-sl*sn*vec3(.5,.58,.66)); diffuseColor.rgb*=sk; totalEmissiveRadiance*=lamp*vec3(1.,.86,.66)*sk*(1.-.55*sl*sn); }
#endif
`;
// 晴空塔的點燈（粹＝藍、雅＝紫、幟＝橘，輪流換，還有一道光由下往上掃）；東京鐵塔由下往上打的暖橘光
const TWR = { value: null };
const TWR_GLSL = `if(uNight>.01&&vTp.x>434.&&vTp.y>2.2){ vec2 ta=abs(vTp.xz-vec2(482.,82.4)); if(max(ta.x,ta.y)<4.6){ float ts=pow(.5+.5*sin(vTp.y*.17-uTw.w),8.); diffuseColor.rgb*=mix(vec3(1.),uTw.rgb*.55+.05,uNight); totalEmissiveRadiance=diffuseColor.rgb*uNight*(.75+.75*smoothstep(4.,34.,vTp.y))+vec3(.5,.55,.6)*ts*uNight*.5; }
 ta=abs(vTp.xz-vec2(442.,84.)); if(max(ta.x,ta.y)<6.5) totalEmissiveRadiance+=diffuseColor.rgb*uNight*vec3(1.,.62,.3)*(.34+.4*exp(-vTp.y*.1)+.12*sin(vTp.y*.5-uTw.w*.7)); }
`;
function matTone(m) {
  if (m.userData.tone) return m; const old = m._obc, ck = m.customProgramCacheKey; m.userData.tone = 1;
  m.onBeforeCompile = function (sh, r) {
    if (old) old.call(this, sh, r);
    sh.vertexShader = 'varying vec3 vTp; varying vec4 vTn;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
 vec4 tnW=vec4(transformed,1.);
 #ifdef USE_INSTANCING
 tnW=instanceMatrix*tnW;
 #endif
 vTp=(modelMatrix*tnW).xyz; vTn=vec4(normalize((vec4(transformedNormal,0.)*viewMatrix).xyz),-mvPosition.z);`);
    sh.fragmentShader = SURF_NOISE.replace('varying vec3 vSf;', 'varying vec3 vTp; varying vec4 vTn;') + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>' + TONE_FRAG);
    if (old) sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + KB_GLOW + TWR_GLSL).replace('#include <lightmap_fragment>', SHOJI_GLSL + '#include <lightmap_fragment>'); if (old) { sh.uniforms.uShoji = SHOJI; sh.uniforms.uTw = TWR; TWR.value = TWR.value || new THREE.Vector4(0.25, 0.65, 1, 0); sh.fragmentShader = 'uniform float uShoji; uniform vec4 uTw;\n' + sh.fragmentShader; }
  };
  const key = 'tone' + (old ? 'glow' : ''); m.customProgramCacheKey = () => key; return m;
}
const TONED = new Map();                                            // 原材質 → 有質感的分身（會動的車、水車還是用原來的，紋理才不會在上面滑）

// ---------- 合併繪製：不會動、同材質的小網格併成一個，繪製次數大減 ----------
// 能併的材質：不透明、沒有貼圖；顏色質感都一樣的就算同一種
function matSig(m) {
  if (!m || Array.isArray(m) || m.map || m.transparent || m.vertexColors || m.alphaTest || !(m.isMeshLambertMaterial || m.isMeshPhongMaterial || m.isMeshBasicMaterial)) return null;
  if (typeof POV !== 'undefined' && m === POV.tramWin) return m.uuid;
  return [m.type, m.color.getHexString(), m.shininess, m.specular && m.specular.getHexString(), m.side, m.fog, m.emissive && m.emissive.getHexString(), m.userData.shine].join();
}
// 一台車、一節車廂：整組零件依材質併成幾塊
function mergeGroup(root) {
  root.updateMatrixWorld(true); const B = new Map();
  root.traverse(o => { if (!o.isMesh || o.children.length || !o.geometry.attributes.normal) return; const k = matSig(o.material); if (k) (B.get(k) || B.set(k, []).get(k)).push(o); });
  mergeBuckets(root, B); root.traverse(o => { if (o !== root) { o.updateMatrix(); o.matrixAutoUpdate = false; } }); return root;
}
// 純色零件（顏色不同、其他都一樣）烤成一塊，顏色存在頂點上：電車一節從 18 次繪圖變 7 次。會變色的車窗、有貼圖或透明的不動
const BAKEM = {};
function bakePhong(root) {
  try {
    const A = { p: [], b: [] }; root.updateMatrixWorld(true);
    root.children.forEach(o => { const m = o.material, g = o.geometry; if (!o.isMesh || o.isInstancedMesh || o.children.length || !o.visible || Array.isArray(m) || m === POV.tramWin || m.map || m.transparent || m.vertexColors || m._obc || m.alphaTest || m.side !== THREE.FrontSide || m.opacity !== 1 || !g.attributes.normal || g.attributes.color || o.renderOrder) return;
      if (m.isMeshPhongMaterial && !m.emissive.getHex() && !m.emissiveMap && !m.envMap) A.p.push(o); else if (m.isMeshBasicMaterial && m.fog) A.b.push(o); });
    [['p', () => new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 40 })], ['b', () => new THREE.MeshBasicMaterial({ vertexColors: true })]].forEach(([k, mk]) => {
      const L = A[k]; if (L.length < 2) return; const inv = root.matrixWorld.clone().invert(), geo = bakeGeo(L.map(o => [o.geometry, new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld), o.material.color])); geo.deleteAttribute('uv');
      L.forEach(o => { root.remove(o); o.geometry.dispose(); }); const m = new THREE.Mesh(geo, BAKEM[k] || (BAKEM[k] = mk())); m.matrixAutoUpdate = false; root.add(m);
    });
  } catch (e) { console.warn('車身零件沒合併，照原樣畫', e); }
  return root;
}
// 店裡的桌椅、櫃台：純色、不會動的方塊整間烤成一塊（每家店各自一塊，看不到的店整塊不畫）
function bakeShop(root, anims, skip) {
  try {
    root.children.slice().forEach(ig => {
      ig.updateMatrixWorld(true); const objs = []; ig.traverse(o => objs.push(o)); const no = new Set(skip || []);
      const snap = () => objs.map(o => { if (o.matrixAutoUpdate) o.updateMatrix(); const c = o.material && o.material.color; return o.matrix.elements.join() + o.visible + (c ? c.getHex() : ''); }), s0 = snap(), dyn = new Set();
      [1.7, 9.3, 23.1].forEach(t => { anims.forEach(f => f(t)); snap().forEach((s, i) => { if (s !== s0[i]) dyn.add(objs[i]); }); });
      const moving = o => { for (let p = o; p && p !== ig; p = p.parent) if (dyn.has(p) || no.has(p) || p.userData.dyn || p.userData.ui || !p.visible) return true; return false; }, B = new Map();
      objs.forEach(o => { const m = o.material, q = o.geometry; if (!o.isMesh || o.isInstancedMesh || o.children.length || Array.isArray(m) || !m.isMeshLambertMaterial || m.map || m.transparent || m.vertexColors || m._obc || m.alphaTest || m.side !== THREE.FrontSide || m.emissive.getHex() || m.userData.shine || !q.attributes.normal || q.attributes.color || o.renderOrder || moving(o)) return;
        const k = [o.castShadow, o.receiveShadow, !!o.userData.noShadow, m.fog].join(); (B.get(k) || B.set(k, []).get(k)).push(o); });
      ig.updateMatrixWorld(true); const inv = ig.matrixWorld.clone().invert();
      B.forEach(L => { if (L.length < 4) return; const geo = bakeGeo(L.map(o => [o.geometry, new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld), o.material.color])); geo.deleteAttribute('uv');
        const m = new THREE.Mesh(geo, L[0].material.fog ? BAKEM.l || (BAKEM.l = new THREE.MeshLambertMaterial({ vertexColors: true })) : new THREE.MeshLambertMaterial({ vertexColors: true, fog: false })); m.castShadow = L[0].castShadow; m.receiveShadow = L[0].receiveShadow; m.userData.noShadow = L[0].userData.noShadow; m.matrixAutoUpdate = false; ig.add(m); L.forEach(o => { o.parent.remove(o); o.geometry.dispose(); }); });
    });
  } catch (e) { console.warn('店內沒合併，照原樣畫', e); }
}
function mergeStatic(root, anims) {
  root.updateMatrixWorld(true);
  const objs = []; root.traverse(o => objs.push(o));
  // 試跑幾個時間點，位置有變或會藏起來的（連同底下的）就是會動的，不併
  const snap = () => objs.map(o => { o.updateMatrix(); return o.matrix.elements.join() + o.visible; }), s0 = snap(), dyn = new Set();
  [1.7, 9.3, 23.1].forEach(t => { anims.forEach(f => f(t)); snap().forEach((s, i) => { if (s !== s0[i]) dyn.add(objs[i]); }); });
  if (POV.schoolClock) dyn.add(POV.schoolClock.h).add(POV.schoolClock.m);
  const moving = o => { for (let p = o; p && p !== root; p = p.parent) if (dyn.has(p) || p.userData.dyn) return true; return false; };
  const B = new Map(), P = new THREE.Vector3();
  objs.forEach(o => {
    if (!o.isMesh || o.isInstancedMesh || o.children.length || Array.isArray(o.material) || !o.visible || o.userData.flat || moving(o)) return;
    const sg = matSig(o.material); if (!sg) return;
    const g = o.geometry; if (!g.attributes.normal || g.morphAttributes.position || (g.type === 'PlaneGeometry' && !o.material.isMeshBasicMaterial)) return;
    P.setFromMatrixPosition(o.matrixWorld);
    const k = sg + '|' + Math.floor(P.x / 24) + ',' + Math.floor(P.z / 24);
    (B.get(k) || B.set(k, []).get(k)).push(o);
  });
  mergeBuckets(root, B);
  tintStatic(root, moving);
  root.traverse(o => { if (o !== root && !moving(o)) { o.updateMatrix(); o.matrixAutoUpdate = false; } });   // 不會動的不用每幀重算位置
}
// 上面併完還是一色一次；只差在顏色的再烤成一塊（顏色存在頂點上），一條街的房子從一百多次變十幾次
let TINTM = null;
function tintStatic(root, moving) {
  try {
    root.updateMatrixWorld(true); const B = new Map(), P = new THREE.Vector3(), inv = root.matrixWorld.clone().invert();
    root.traverse(o => {
      const m = o.material, g = o.geometry; if (!o.isMesh || o.isInstancedMesh || o.children.length || Array.isArray(m) || !m.isMeshLambertMaterial || !o.visible || o.userData.flat || o.userData.lodFar || o.renderOrder || o.customDepthMaterial) return;
      if (m.map || m.transparent || m.alphaTest || m.vertexColors || m._obc || m.polygonOffset || m.userData.shine || m.userData.tone || m.side !== THREE.FrontSide || m.opacity !== 1 || !m.fog || m.emissive.getHex() || m.customProgramCacheKey !== THREE.Material.prototype.customProgramCacheKey) return;
      if (!g.attributes.normal || g.attributes.color || g.morphAttributes.position || FLAT_GEO.includes(g.type) || o.matrixWorld.determinant() < 0 || moving(o)) return;
      if (!g.boundingSphere) g.computeBoundingSphere(); P.copy(g.boundingSphere.center).applyMatrix4(o.matrixWorld);
      const k = !!o.userData.noShadow + '|' + Math.floor(P.x / 24) + ',' + Math.floor(P.z / 24); (B.get(k) || B.set(k, []).get(k)).push(o);
    });
    B.forEach(L => {
      if (L.length < 2) return; const geo = bakeGeo(L.map(o => [o.geometry, new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld), o.material.color])); geo.deleteAttribute('uv');
      const m = new THREE.Mesh(geo, TINTM || (TINTM = matTone(new THREE.MeshLambertMaterial({ vertexColors: true })))); m.matrixAutoUpdate = false; if (L[0].userData.noShadow) m.userData.noShadow = true; L.forEach(o => { o.parent.remove(o); o.geometry.dispose(); }); root.add(m);
    });
  } catch (e) { console.warn('街景顏色沒合併，照原樣畫', e); }
}
// 小招牌、名牌：原本每面一張貼圖、各畫一次；拼進共用的大圖，同一區的一次畫完
function atlasSigns(root) {
  const G = new Map(), P = new THREE.Vector3(), V = new THREE.Vector3(), N = new THREE.Vector3(), PAD = 6;
  root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), M = new THREE.Matrix4(), NM = new THREE.Matrix3();
  root.traverse(o => {
    const m = o.material; if (!o.isMesh || o.isInstancedMesh || o.children.length || o.matrixAutoUpdate || !o.visible || o.geometry.type !== 'PlaneGeometry' || !(m.isMeshLambertMaterial || (m.isMeshBasicMaterial && m.fog && m.depthWrite && m.blending === THREE.NormalBlending && !m.polygonOffset)) || !m.map || (m._obc && !o.userData.glowSign) || m.opacity !== 1 || o.userData.dyn) return;
    const t = m.map, i = t.image; if (!i || i.nodeName !== 'CANVAS' || t.wrapS !== THREE.ClampToEdgeWrapping || t.repeat.x !== 1 || t.repeat.y !== 1 || (i.width > 520 ? i.width > 1200 || i.height > 200 : i.height > 400)) return;   // 長條的攤位布簾（焼きそば…）也收
    const k = [!!o.userData.glowSign, m.type, m.isMeshBasicMaterial ? m.color.getHex() : 0, m.transparent, m.alphaTest, m.side, o.renderOrder, !!o.userData.noShadow, o.receiveShadow].join(); (G.get(k) || G.set(k, []).get(k)).push(o);
  });
  const pages = [...G.values()]; for (let n = 0; n < pages.length; n++) one(pages[n]);
  function one(L) {
    if (L.length < 3) return;
    // 由高到矮一排排放，前面的排還有空位就先塞；一張放不下的留到下一張
    const all = [...new Set(L.map(o => o.material.map.image))].sort((a, b) => b.height - a.height), AW0 = all.some(c => c.width > 520) ? 1920 : 1024, at = new Map(), rows = []; let H = 0, W = 0;
    for (const c of all) {
      const w = c.width + PAD * 2, q = c.height + PAD * 2; let r = rows.find(r => r.x + w <= AW0);
      if (!r) { if (H + q > 2048) continue; rows.push(r = { x: 0, y: H }); H += q; }
      at.set(c, [r.x + PAD, r.y + PAD]); r.x += w; W = Math.max(W, r.x);
    }
    const im = all.filter(c => at.has(c)), rest = L.filter(o => !at.has(o.material.map.image)); if (rest.length) { L = L.filter(o => at.has(o.material.map.image)); pages.push(rest); if (L.length < 3) return; }
    // 底色先照各自的邊緣往外塗一圈，縮小時才不會混到隔壁
    const tex = canvasTex(W, H, () => {}, 1), g = tex.image.getContext('2d'), put = only => { at.forEach(([a, b], c) => { if (only && c !== only || !only && c.late) return; g.clearRect(a - PAD, b - PAD, c.width + PAD * 2, c.height + PAD * 2); [[-PAD, 0], [PAD, 0], [0, -PAD], [0, PAD]].forEach(([u, v]) => { g.save(); g.beginPath(); g.rect(a - PAD, b - PAD, c.width + PAD * 2, c.height + PAD * 2); g.clip(); g.drawImage(c, a + u, b + v); g.restore(); }); g.clearRect(a, b, c.width, c.height); g.drawImage(c, a, b); }); tex.needsUpdate = true; };
    put(); im.forEach(c => { if (c.late) { if (!DEFER.on) put(c); c.late.push(() => put(c)); } });   // 還沒畫好、或明體字晚到的：畫好再補進大圖
    const m = L[0].material.clone(); m.map = tex; if (L[0].userData.glowSign) dtGlowMat(m); tex.anisotropy = Math.max(...L.map(o => o.material.map.anisotropy));
    // 整個小鎮共用這張大圖（同樣的招牌只存一份），形狀照 44 公尺一格分開，看不到的格子不畫
    const C = new Map(); L.forEach(o => { P.setFromMatrixPosition(o.matrixWorld); const k = Math.floor(P.x / 44) + ',' + Math.floor(P.z / 44); (C.get(k) || C.set(k, []).get(k)).push(o); });
    C.forEach(L => {
    const pos = [], nor = [], uv = [], ix = [];
    L.forEach(o => {
      const c = o.material.map.image, [a, b] = at.get(c), e = o.geometry.attributes, s = pos.length / 3; M.multiplyMatrices(inv, o.matrixWorld); NM.getNormalMatrix(M);
      for (let i = 0; i < e.position.count; i++) { V.fromBufferAttribute(e.position, i).applyMatrix4(M); N.fromBufferAttribute(e.normal, i).applyMatrix3(NM).normalize(); pos.push(V.x, V.y, V.z); nor.push(N.x, N.y, N.z); uv.push((a + e.uv.getX(i) * c.width) / W, 1 - (b + (1 - e.uv.getY(i)) * c.height) / H); }
      const f = M.determinant() < 0, q = o.geometry.index; for (let i = 0; i < q.count; i += 3) ix.push(s + q.getX(i), s + q.getX(i + (f ? 2 : 1)), s + q.getX(i + (f ? 1 : 2)));
      o.parent.remove(o); o.geometry.dispose();
    });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(ix);
    const r = new THREE.Mesh(geo, m); r.userData.noShadow = L[0].userData.noShadow; r.receiveShadow = L[0].receiveShadow; r.renderOrder = L[0].renderOrder; r.matrixAutoUpdate = false; root.add(r);
    });
  }
}
function mergeBuckets(root, B, done) {
  const inv = root.matrixWorld.clone().invert(), M = new THREE.Matrix4(), N = new THREE.Matrix3();
  B.forEach(L => {
    if (L.length < 2) return;
    let n = 0; L.forEach(o => { n += o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count; });
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let w = 0;
    L.forEach(o => {
      const g = o.geometry, p = g.attributes.position, q = g.attributes.normal, ix = g.index, c = ix ? ix.count : p.count;
      M.multiplyMatrices(inv, o.matrixWorld); N.getNormalMatrix(M); const e = M.elements, f = N.elements, flip = M.determinant() < 0;
      for (let i = 0; i < c; i++) {
        const j0 = flip ? i - i % 3 + [0, 2, 1][i % 3] : i, j = ix ? ix.getX(j0) : j0, x = p.getX(j), y = p.getY(j), z = p.getZ(j), a = q.getX(j), b = q.getY(j), d = q.getZ(j);
        pos[w] = e[0] * x + e[4] * y + e[8] * z + e[12]; pos[w + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; pos[w + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
        const nx = f[0] * a + f[3] * b + f[6] * d, ny = f[1] * a + f[4] * b + f[7] * d, nz = f[2] * a + f[5] * b + f[8] * d, l = Math.hypot(nx, ny, nz) || 1;
        nor[w] = nx / l; nor[w + 1] = ny / l; nor[w + 2] = nz / l; w += 3;
      }
      o.parent.remove(o); g.dispose();
    });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    const m = new THREE.Mesh(geo, L[0].material); root.add(m); m.matrixAutoUpdate = false; if (done) done(m);
  });
}

// ---------- 天空：漸層、太陽、月亮、星星、流動的雲 ----------
const SKY_KEYS = [ // 時刻、天頂、地平線、日光色、日光強度、天光色、地面反光色、天光強度
  [0, '#070c22', '#16203c', '#9db4e8', 0.26, '#8fa2dc', '#3a3c50', 0.68], [4.6, '#0a1130', '#1c2747', '#9db4e8', 0.24, '#92a4dc', '#3a3c50', 0.66],
  [5.8, '#3a5a9a', '#f0a487', '#ffb27a', 0.34, '#c7b8d2', '#5d4e4a', 0.56], [7.2, '#5b9fe0', '#f6e2c4', '#ffe0b0', 0.55, '#e2ebf6', '#a8987c', 0.62],
  [10, '#3d8fe0', '#cfe9f8', '#fff3dc', 0.62, '#e6f1ff', '#b3a68c', 0.62], [15, '#3f8fdc', '#d3e8f4', '#ffeccb', 0.62, '#e8f0fb', '#b3a68c', 0.62],
  [16.8, '#4a7fc4', '#fbd9a4', '#ffc987', 0.6, '#ecdfd6', '#a08a70', 0.6], [18, '#39508f', '#eca27c', '#ff9d63', 0.46, '#cdb0bd', '#7a625c', 0.56],
  [19, '#1b2452', '#8a5a78', '#c98aa0', 0.2, '#9a94c0', '#3c3642', 0.52], [20, '#0a1230', '#1d294c', '#a8bdf0', 0.26, '#92a4dc', '#3a3c50', 0.68], [24, '#070c22', '#16203c', '#9db4e8', 0.26, '#8fa2dc', '#3a3c50', 0.68]];
const SKYC = {};
// 銀河不會動：開頭算一次存成一張小圖（橫軸沿著銀河、縱軸是離中線多遠），之後每格只查圖。存平方根，暗部才不會有色階
function milkyTex() {
  const w = 512, h = 64, o = new Uint8Array(w * h * 4), sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const R = new Float32Array(65536); for (let i = 0; i < 65536; i++) { const v = Math.sin(i * 12.9898 + 4.1) * 43758.5453; R[i] = v - Math.floor(v); }
  const n = (x, y) => { x += 64; y += 64; const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const k = (j & 255) * 256, l = (j + 1 & 255) * 256, a = i & 255, b = i + 1 & 255; return (R[k + a] * (1 - f) + R[k + b] * f) * (1 - g) + (R[l + a] * (1 - f) + R[l + b] * f) * g; };
  const F = (x, y) => n(x, y) * 0.5 + n(x * 2.03 + 17, y * 2.03 + 17) * 0.25 + n(x * 4.12 + 31, y * 4.12 + 31) * 0.125 + n(x * 8.4 + 9, y * 8.4 + 9) * 0.0625;
  let row = 0; const line = j => { for (let i = 0; i < w; i++) {
    const s = (j + 0.5) / h - 0.5, a = ((i + 0.5) / w - 0.5) * 6.2832 * 1.35, y = s * 1.7, s2 = s * s, bw = Math.exp(-s2 * 17) - 0.0143, f1 = F(a * 4.2 + 3, y * 4.2 + 3), f2 = F(a * 10 + 21, y * 10 + 21);
    const du = sm(0.42, 0.68, f2 + 0.22 * Math.exp(-s2 * 160)) * Math.exp(-s2 * 55), gl = bw * sm(0.22, 0.8, f1) * (0.55 + 0.9 * f2) * (1 - 0.72 * du) * 0.52, m = sm(0.35, 0.75, f1) * Math.exp(-s2 * 60), p = (j * w + i) * 4;
    [[0.34, 0.95], [0.42, 0.68], [0.82, 0.72]].forEach(([A, B], c) => { o[p + c] = Math.min(255, Math.sqrt(Math.max(0, (A + (B - A) * m) * gl)) * 255); }); o[p + 3] = 255;
  } };
  const t = new THREE.DataTexture(o, w, h, THREE.RGBAFormat); t.wrapS = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  SKYC.bake = () => { line(row++); line(row++); if (row >= h) { t.needsUpdate = true; SKYC.bake = null; } };   // 進場後每格算兩行，不佔進場時間；極省電不算
  return t;
}
function skyInit() {
  POV.bgScene = new THREE.Scene();
  // 遠山在 50 公尺：極省電、省電的視距比它短，會被切出一個大洞。畫遠景時把視距放遠，畫完放回去
  { let f = 0; POV.bgScene.onBeforeRender = (r, s, cam) => { f = cam.far; if (f < 950) { cam.far = 950; cam.updateProjectionMatrix(); } }; POV.bgScene.onAfterRender = (r, s, cam) => { if (cam.far !== f) { cam.far = f; cam.updateProjectionMatrix(); } }; }
  const C = () => new THREE.Color();
  Object.assign(SKYC, { z: C(), h: C(), s: C(), hs: C(), hg: C(), dir: new THREE.Vector3(0, 1, 0), t: C(), keys: SKY_KEYS.map(k => k.map(v => typeof v === 'string' ? new THREE.Color(v) : v)) });
  SKYC.uni = { uZ: { value: SKYC.z }, uH: { value: new THREE.Color() }, uS: { value: SKYC.s }, uD: { value: SKYC.dir }, uN: NIGHT, uT: { value: 0 }, uV: { value: 0 }, uM: { value: 0 }, uK: BLADE.k, uW: { value: milkyTex() } };
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: SKYC.uni,
    vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; }',
    fragmentShader: `uniform sampler2D uW; uniform vec3 uZ,uH,uS,uD; uniform float uN,uT,uV,uM,uK; varying vec3 vD;
float h(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.y); }
float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*n(p); p=p*2.03+17.; a*=.5; } return s; }
void main(){ vec3 d=normalize(vD); float y=max(d.y,0.); vec3 c=mix(uH,uZ,pow(smoothstep(0.,.75,y),.62));
 float sd=max(dot(d,uD),0.); float day=1.-uM;
 c+=uS*(pow(sd,8.)*.16+pow(sd,90.)*.35)*day*(1.-uV); c=mix(c,vec3(1.,.97,.86),smoothstep(.9988,.9994,sd)*day);
 if(uM>.01){ float ce=max(.35,length(d.xz)); vec2 sq=vec2(ce*1.25,.8/ce); vec2 q=vec2(atan(d.z,d.x)*38.,d.y*62.); vec2 i=floor(q); float r=h(i); vec2 o=fract(q)-.5-(vec2(h(i+3.),h(i+7.))-.5)*.6; float st=step(.93,r)*smoothstep(.11,.0,length(o*sq))*(.6+.4*sin(uT*2.+r*90.)); c+=st*uM*smoothstep(.06,.3,y)*mix(vec3(1.,.86,.7),vec3(.78,.88,1.),h(i+13.));
  float up=smoothstep(.05,.3,y)*uM;
  if(uK>.5&&up>0.){                                                                          // 細星、銀河、亮星的十字光、流星
   vec3 bn=vec3(.8197,.5123,.2561); float bs=dot(d,bn)+.05*sin(d.x*5.),bw=exp(-bs*bs*17.);
   vec2 q2=vec2(atan(d.z,d.x)*92.,d.y*148.); vec2 i2=floor(q2); float r2=h(i2+5.); vec2 o2=fract(q2)-.5-(vec2(h(i2+3.),h(i2+7.))-.5)*.6; c+=vec3(.75,.82,1.)*step(.9-.16*bw,r2)*smoothstep(.2,.0,length(o2*sq))*(.3+.4*h(i2+11.))*up;
   if(abs(bs)<.5){ vec3 mw=texture2D(uW,vec2(atan(dot(d,vec3(-.2172,-.1357,.9666)),dot(d,vec3(-.53,.848,0.)))*.15915+.5,bs+.5)).rgb; c+=mw*mw*1.2*up*(1.-smoothstep(.72,.98,sd)); }
   vec2 q3=vec2(atan(d.z,d.x)*9.,d.y*13.); vec2 i3=floor(q3); float r3=h(i3+31.); if(r3>.8){ vec2 o3=(fract(q3)-.5-(vec2(h(i3+3.),h(i3+7.))-.5)*.5)*vec2(length(d.xz)*1.45,1.); o3.y/=max(.35,length(d.xz)); float l3=length(o3); float tw=.7+.3*sin(uT*3.1+r3*400.); vec3 sc=mix(vec3(1.,.8,.6),vec3(.7,.84,1.),h(i3+17.)); c+=sc*up*tw*(smoothstep(.022,.0,l3)*1.3+exp(-l3*38.)*.35+exp(-abs(o3.x)*150.-abs(o3.y)*16.)*.4+exp(-abs(o3.y)*150.-abs(o3.x)*16.)*.4); }
   float mi=floor(uT/9.),mp=fract(uT/9.)*9./.95; if(mp<1.){ float ma=h(vec2(mi,3.))*6.283,ms=h(vec2(mi,8.))>.5?1.:-1.; vec3 a0=normalize(vec3(cos(ma),.62+.4*h(vec2(mi,5.)),sin(ma))),tv=vec3(-sin(ma)*ms,-.42,cos(ma)*ms); tv=normalize(tv-a0*dot(tv,a0)); float s1=atan(dot(d,tv),dot(d,a0)),hd=mp*.62,w=abs(dot(d,cross(a0,tv))); float tl=smoothstep(hd-.26,hd,s1)*step(s1,hd); c+=vec3(.86,.93,1.)*(exp(-w*620.)*tl*tl*1.3+exp(-length(vec2(s1-hd,w))*210.)*1.2)*up*sin(mp*3.1416); }
  }
 float md=smoothstep(.9982,.9988,sd); vec3 mc=vec3(.97,.95,.86)*(.74+.26*smoothstep(.3,.62,n(d.xy*52.+4.)*.65+n(d.xy*120.)*.35)); c=mix(c,mc,md*uM); c+=vec3(.5,.56,.75)*pow(sd,40.)*.3*uM; }
 if(y>.015){ vec2 p=d.xz/(d.y+.16)*1.5+vec2(uT*.006,uT*.002); float f=fbm(p); float k=smoothstep(.47,.78,f)*smoothstep(.015,.2,y); if(k>.002){ float lit=clamp((f-fbm(p+uD.xz*.22))*2.6+.62,0.,1.); vec3 cl=mix(mix(uZ,uH,.55)*.82,vec3(1.)*(.55+.45*day)*mix(uS,vec3(1.),.45),lit); cl=mix(cl,uH*.7,uM*.8); c=mix(c,cl,k*.86*(1.-uM*.45)); } }
 c=mix(c,uH,uV*.75); gl_FragColor=vec4(c,1.); }` });
  POV.sky = new THREE.Mesh(new THREE.SphereGeometry(420, 32, 20), m); POV.sky.frustumCulled = false; POV.sky.renderOrder = -10; POV.bgScene.add(POV.sky);
}
// 每幀：依遊戲時鐘算天色、太陽方向、光線強度
function skyFrame(T) {
  const t = S.clock / 60 % 24, K = SKYC.keys; let i = 0; while (i < K.length - 2 && t >= K[i + 1][0]) i++;
  const a = K[i], b = K[i + 1], f = Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0]))), dk = darkness();
  SKYC.z.copy(a[1]).lerp(b[1], f); SKYC.h.copy(a[2]).lerp(b[2], f); SKYC.s.copy(a[3]).lerp(b[3], f); SKYC.hs.copy(a[5]).lerp(b[5], f); SKYC.hg.copy(a[6]).lerp(b[6], f);
  const night = t < 5.2 || t > 19, g = (t - 5) / 14 * Math.PI;                              // 太陽早上在東邊（+x）、中午偏南（+z）；晚上換月亮
  if (night) SKYC.dir.set(-0.45, 0.62, 0.55); else SKYC.dir.set(Math.cos(g), Math.max(0.1, Math.sin(g) * 0.95), 0.42); SKYC.dir.normalize();
  POV.scene.background.copy(SKYC.h); POV.scene.fog.color.copy(SKYC.h);
  const low = Math.max(0, 1 - Math.abs(t - 6) / 1.6, 1 - Math.abs(t - 17.9) / 1.7); POV.scene.fog.color.lerp(SKYC.hz || (SKYC.hz = new THREE.Color('#7f93ad')), 0.42 * (1 - NIGHT.value)); if (low) POV.scene.fog.color.lerp(SKYC.haze || (SKYC.haze = new THREE.Color('#77697c')), low * 0.68); // 晨昏時遠景退成灰紫色，不要比天空還亮
  POV.sun.color.copy(SKYC.s); POV.sun.intensity = a[4] + (b[4] - a[4]) * f; POV.hemi.intensity = a[7] + (b[7] - a[7]) * f;
  if (typeof ATMOS !== 'undefined' && ATMOS.fogC) { ATMOS.hemiS.copy(SKYC.hs); ATMOS.hemiG.copy(SKYC.hg); } else { POV.hemi.color.copy(SKYC.hs); POV.hemi.groundColor.copy(SKYC.hg); }
  NIGHT.value = dk; SKYC.uni.uM.value = Math.max(0, Math.min(1, (dk - 0.55) / 0.45)); SKYC.uni.uT.value = T; if (SKYC.bake && BLADE.k.value > 0 && !POV.loading) SKYC.bake();
}
function skyLate() {                                             // 竹林裡的霧（townAtmos）算完之後，天空跟著同一個霧色
  const F1 = POV.fogFar || 60; SKYC.uni.uH.value.copy(POV.scene.background); SKYC.uni.uV.value = Math.max(0, Math.min(1, (F1 - POV.scene.fog.far) / Math.max(1, F1 - 30)));
  POV.sky.position.copy(POV.cam.position);
}

// ---------- 太陽的影子：只算鏡頭附近一圈，跟著鏡頭走 ----------
const SHADOW_R = 27;
let shadowN = 0;
function shadowFrame() {
  const sun = POV.sun, t = GFX.cur; if (!t.shadow) return;
  const R = DRONE.on ? Math.round(Math.min(130, SHADOW_R + Math.max(0, POV.cam.position.y - 9) * 1.15) / 9) * 9 : SHADOW_R, sc = sun.shadow.camera; if (sc.right !== R) { sc.left = sc.bottom = -R; sc.right = sc.top = R; sc.far = 90 + R * 1.6; sc.updateProjectionMatrix(); }   // 飛高時影子範圍跟著放大
  if (shadowN++ % t.every) return;
  if (shadowN % 40 === 1) Object.values(POV.locals).forEach(l => l.traverse(o => { if (o.isMesh && !o.material.transparent && !o.material.isMeshBasicMaterial) { o.castShadow = true; o.receiveShadow = true; } }));
  const c = POV.cam.position, fx = -Math.sin(POV.yaw), fz = -Math.cos(POV.yaw), st = R * 2 / t.shadow * 8; // 對齊到格子，走路時影子邊緣才不會抖
  const ah = DRONE.on ? Math.min(46, 8 + c.y * 1.3) : 13, x = Math.round((c.x + fx * ah) / st) * st, z = Math.round((c.z + fz * ah) / st) * st;
  sun.target.position.set(x, 0, z); sun.position.set(x, 0, z).addScaledVector(SKYC.dir, 45 + (R - SHADOW_R) * 0.8); sun.target.updateMatrixWorld();
  POV.renderer.shadowMap.needsUpdate = true;
}

// ---------- 水面：海與河 ----------
function buildWater() {
  const u = POV.waterU = { uT: { value: 0 }, uZ: { value: SKYC.z }, uH: { value: SKYC.uni.uH.value }, uS: { value: SKYC.s }, uD: { value: SKYC.dir }, uL: { value: 1 }, fogNear: { value: 12 }, fogFar: { value: 60 }, fogBg: FOGBG.map, scr: MIRROR.u.scr, uK: MIRROR.u.uK };
  const m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: true, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -240,   // 池底的色塊有自己的 polygonOffset，水面要壓過它，遠處才不會露出池底
    vertexShader: MIRROR_GLSL.vs + 'varying vec3 vW; varying float vZ; void main(){ vB=aB; vF=aW; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vec4 p=viewMatrix*w; vZ=-p.z; gl_Position=projectionMatrix*p; }',
    fragmentShader: `uniform vec3 uZ,uH,uS,uD; uniform float uT,uL,fogNear,fogFar; uniform sampler2D fogBg; uniform mat4 projectionMatrix; varying vec3 vW; varying float vZ;
${MIRROR_GLSL.fs}
float h(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.y); }
float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y); }
float wv(vec2 p,float s){ return n(p*.55+vec2(0.,-uT*.35))*s+n(p*1.7+vec2(uT*.5,uT*.22))*.34+n(p*4.3-vec2(uT*.7,-uT*.4))*.13; }
void main(){ vec2 p=vW.xz; float sea=0.; float e=.07+vZ*.004, s=mix(.25,.9,sea);
 float a=wv(p,s); vec3 N=normalize(vec3((a-wv(p+vec2(e,0.),s))/e*.32,1.,(a-wv(p+vec2(0.,e),s))/e*.32)); N=normalize(mix(vec3(0.,1.,0.),N,1./(1.+vZ*.02)));
 vec3 V=normalize(cameraPosition-vW), R=reflect(-V,N); R.y=abs(R.y);
 float fr=.04+.96*pow(1.-max(dot(N,V),0.),5.); vec3 sk=mix(uH,uZ,pow(smoothstep(0.,.75,R.y),.62));
 { vec3 Q=reflect(-V,normalize(mix(vec3(0.,1.,0.),N,mix(.16,.5,sea)))); Q.y=abs(Q.y); vec4 r=projectionMatrix*viewMatrix*vec4(Q,0.); vec2 b=r.xy/r.w*.5+.5; vec2 k=smoothstep(vec2(0.),vec2(.12),b)*smoothstep(vec2(0.),vec2(.12),1.-b); if(r.w>0.) sk=mix(sk,texture2D(fogBg,b).rgb,k.x*k.y); }
${MIRROR_GLSL.use} vec3 shal=mix(vec3(.30,.55,.52),vec3(.36,.76,.74),sea), deep=mix(vec3(.13,.33,.36),vec3(.05,.27,.42),sea); float dp=mix(.6,smoothstep(119.,128.,p.y),sea);
 vec3 c=mix(shal,deep,dp)*(uL*.9+.1)*(.86+a*.22); c=mix(c,sk,clamp(mix(.12+.2*uK+(.95-.15*uK)*pow(1.-V.y,3.2-.7*uK),fr*.9+.06,sea),0.,.93));
 c+=uS*pow(max(dot(R,uD),0.),220.)*1.6; c+=uS*pow(max(dot(R,uD),0.),24.)*.12;
 float sh=p.y-119.5+sin(p.x*.45)*.35+sin(uT*.5+p.x*.12)*.45; float fo=0.; for(int i=0;i<3;i++){ float o=float(i)*1.5+fract(uT*.07)*1.5; float q=sh-(4.5-o); fo+=smoothstep(.42,.0,abs(q))*smoothstep(.36,.62,n(p*2.6+uT*.2))*(o/4.5+.15); } fo+=smoothstep(.5,.0,abs(sh))*.85;
 float near=0.;
 c=mix(c,vec3(1.)*(uL*.85+.15),clamp(fo*sea+near,0.,.92));
 float al=mix(.82,mix(.55,.97,smoothstep(-.2,2.5,sh)),sea); c=mix(c,uH,smoothstep(fogNear,fogFar,vZ)); gl_FragColor=vec4(c,mix(al,1.,smoothstep(fogNear,fogFar,vZ))); }` });
  return m;
}

// ---------- 草叢：只種在鏡頭附近的格子，走到哪長到哪 ----------
const GRASS = { cell: 4, r: 4, cache: new Map(), key: '' };
function grassInit() {
  const p = [], n = [], c = [], A = new THREE.Color('#4f8a34'), B = new THREE.Color('#b9d873');
  for (let k = 0; k < 14; k++) {
    const a = k * 2.4, r = 0.02 + (k % 4) * 0.04, x = Math.cos(a) * r, z = Math.sin(a) * r, b = a + 0.9, w = 0.008, h = 0.07 + (k * 37 % 10) * 0.008, tx = x + Math.cos(a) * 0.05, tz = z + Math.sin(a) * 0.05;
    p.push(x - Math.cos(b) * w, 0, z - Math.sin(b) * w, x + Math.cos(b) * w, 0, z + Math.sin(b) * w, tx, h, tz); for (let j = 0; j < 3; j++) { n.push(0, 1, 0); const q = j === 2 ? B : A; c.push(q.r, q.g, q.b); }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); GRASS.uT = { value: 0 };
  m.onBeforeCompile = sh => { sh.uniforms.uT = GRASS.uT; sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\n transformed.x+=sin(uT*1.8+instanceMatrix[3].x*.9+instanceMatrix[3].z*.6)*position.y*.22;\n#endif'); };
  m.userData.wind = 1; leafLight(m);
  const im = new THREE.InstancedMesh(geo, m, 81 * 34); im.frustumCulled = false; im.receiveShadow = true; im.count = 0; POV.scene.add(im); GRASS.im = im;
}
function grassCell(i, j) {
  const k = i + ',' + j; let L = GRASS.cache.get(k); if (L) return L; L = [];
  for (let q = 0; q < 34; q++) {
    const x = (i + hash3(i * 7 + q, j, 3)) * GRASS.cell, z = (j + hash3(i, j * 5 + q, 8)) * GRASS.cell;
    if (isPaved(x, z)) continue; L.push(x, z, 0.75 + hash3(q, i, j) * 0.9, hash3(j, q, i) * 6.28);
  }
  GRASS.cache.set(k, L); if (GRASS.cache.size > 700) GRASS.cache.delete(GRASS.cache.keys().next().value); return L;
}
function grassFrame(T) {
  const im = GRASS.im, t = GFX.cur; GRASS.uT.value = T; im.visible = t.grass > 0; if (!t.grass) return;
  const ci = Math.floor(POV.cam.position.x / GRASS.cell), cj = Math.floor(POV.cam.position.z / GRASS.cell), key = ci + ',' + cj + t.id; if (key === GRASS.key) return; GRASS.key = key;
  let n = 0; const e = im.instanceMatrix.array;
  for (let i = ci - 4; i <= ci + 4; i++) for (let j = cj - 4; j <= cj + 4; j++) {
    if (Math.hypot(i - ci, j - cj) > 4.4) continue; const L = grassCell(i, j);
    for (let q = 0; q < Math.min(L.length, t.grass * 4); q += 4) { const s = L[q + 2], c = Math.cos(L[q + 3]) * s, d = Math.sin(L[q + 3]) * s, o = n++ * 16; e[o] = c; e[o + 1] = 0; e[o + 2] = -d; e[o + 3] = 0; e[o + 4] = 0; e[o + 5] = s; e[o + 6] = 0; e[o + 7] = 0; e[o + 8] = d; e[o + 9] = 0; e[o + 10] = c; e[o + 11] = 0; e[o + 12] = L[q]; e[o + 13] = -0.02; e[o + 14] = L[q + 1]; e[o + 15] = 1; }
  }
  im.count = n; im.instanceMatrix.needsUpdate = true;
}

// ---------- 路燈：晚上燈罩亮、地上有一圈光 ----------
function buildLamps(g) {
  const L = SCENE_LAMPS, M = new THREE.Matrix4();
  const poleParts = [
    [new THREE.CylinderGeometry(0.035, 0.05, 2.5, 8), new THREE.Matrix4().makeTranslation(0, 1.25, 0), new THREE.Color('#3a4046')],
    [new THREE.CylinderGeometry(0.09, 0.11, 0.12, 8), new THREE.Matrix4().makeTranslation(0, 0.06, 0), new THREE.Color('#3a4046')],
    [new THREE.CylinderGeometry(0.02, 0.19, 0.12, 8), new THREE.Matrix4().makeTranslation(0, 2.82, 0), new THREE.Color('#3a4046')],
  ];
  const poleGeo = typeof bakeGeo === 'function' ? bakeGeo(poleParts) : new THREE.CylinderGeometry(0.035, 0.05, 2.5, 8).translate(0, 1.25, 0);
  const poleMat = typeof bakeGeo === 'function' ? new THREE.MeshLambertMaterial({ vertexColors: true }) : mat('#3a4046');
  const shadeGeo = new THREE.CylinderGeometry(0.13, 0.09, 0.26, 8);
  POV.lampM = new THREE.MeshBasicMaterial({ color: '#f3efe2' });
  const cells = new Map();
  L.forEach(p => { const k = Math.floor(p[0] / 90) + ',' + Math.floor(p[1] / 90); (cells.get(k) || cells.set(k, []).get(k)).push(p); });
  cells.forEach(C => {
    const imP = new THREE.InstancedMesh(poleGeo, poleMat, C.length);
    const imS = new THREE.InstancedMesh(shadeGeo, POV.lampM, C.length);
    let sx = 0, sz = 0;
    C.forEach(([x, z], i) => {
      M.makeTranslation(x, 0, z); imP.setMatrixAt(i, M);
      M.makeTranslation(x, 2.63, z); imS.setMatrixAt(i, M);
      sx += x; sz += z;
    });
    const sph = new THREE.Sphere(new THREE.Vector3(sx / C.length, 1.5, sz / C.length), 68);
    [imP, imS].forEach(im => {
      im.frustumCulled = false; im.userData.lz = 1; g.add(im);
      if (typeof LZ !== 'undefined' && LZ.cull) LZ.cull.push({ o: im, s: sph, far: 110, maxAlt: 55, fr: 1 });
    });
  });
  const tex = canvasTex(64, 64, c => { const r = c.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.42)'); r.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = r; c.fillRect(0, 0, 64, 64); });
  POV.poolM = new THREE.MeshBasicMaterial({ map: tex, color: '#ffc46a', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -200, fog: false });
  const pool = new THREE.InstancedMesh(new THREE.PlaneGeometry(5.6, 5.6).rotateX(-Math.PI / 2), POV.poolM, L.length);
  L.forEach(([x, z], i) => { M.makeTranslation(x, 0.03, z); pool.setMatrixAt(i, M); });
  pool.frustumCulled = false; pool.renderOrder = 2; pool.userData.lz = 1; g.add(pool); POV.pool = pool;
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(L.flatMap(([x, z]) => [x, 2.63, z]), 3));
  POV.haloM = new THREE.PointsMaterial({ map: tex, size: 1.7, color: '#ffd08a', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }); POV.halo = new THREE.Points(pg, POV.haloM); g.add(POV.halo);
}

// 地圖外圍的樹林：遠一點的地方不再是空空的草地
function buildFarWoods(g) {
  const L = [], col = ['#5f8f45', '#6d9a4a', '#4f7f3e', '#c8792f', '#b9562c', '#d3a13a', '#7ba552'];
  for (let i = 0; i < 5200; i++) { const x = MAP.x0 - 85 + hash3(i, 1, 41) * (MAP.x1 - MAP.x0 + 170), z = MAP.y0 - 85 + hash3(i, 2, 43) * (MAP.y1 - MAP.y0 + 60); if ((x > MAP.x0 - 4 && x < MAP.x1 + 4 && z > MAP.y0 - 4) || (z > 108)) continue; if (JSNOWY(Math.max(x, MAP.x0 + 1), Math.max(z, MAP.y0 + 2))) { L.push([x, z, 1.1 + hash3(i, 3, 5) * 1.7, i % 3 ? '#e6eef4' : '#8fa9a4']); continue; } if (Math.abs(z - (H + 3)) < 5) continue; L.push([x, z, 1.1 + hash3(i, 3, 5) * 1.7, col[Math.floor(hash3(i, 4, 6) * col.length)]]); }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), Sc = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), C = new THREE.Color();
  try { const [fg, fm] = farTreeKit(), ft = new THREE.InstancedMesh(fg, fm, L.length); L.forEach(([x, z, s, c], i) => { C.set(c).offsetHSL(0, 0, (hash3(i, 7, 7) - 0.5) * 0.08 + 0.05).multiplyScalar(1.32); const w = 0.88 + hash3(i, 5, 9) * 0.3; M.compose(V.set(x, -0.03, z), Q.setFromAxisAngle(UP, hash3(i, 9, 9) * 6.283), Sc.set(s * w, s * (0.9 + hash3(i, 6, 9) * 0.28), s * w)); ft.setMatrixAt(i, M); ft.setColorAt(i, C); }); ft.frustumCulled = false; ft.userData.noShadow = true; g.add(ft); return; } catch (e) { console.warn('外圍樹林用舊的樹', e); }
  const geo = new THREE.IcosahedronGeometry(1, 1), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.82 + hash3(Math.round(p.getX(i) * 50), Math.round(p.getY(i) * 50), Math.round(p.getZ(i) * 50)) * 0.36; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } geo.computeVertexNormals();
  const im = new THREE.InstancedMesh(geo, leafyMat(new THREE.MeshLambertMaterial({ color: '#ffffff' }), 5), L.length * 2), tr = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.18, 1, 6), mat('#6b4a2e'), L.length);
  L.forEach(([x, z, s, c], i) => { C.set(c).offsetHSL(0, 0, (hash3(i, 7, 7) - 0.5) * 0.08); [[0, 1, 1.75], [0.5, 0.72, 2.35]].forEach(([o, k, y], j) => { M.compose(V.set(x + o * s * 0.6, y * s * 0.8 + 0.5, z + o * s * 0.3), Q.setFromAxisAngle(UP, i + j), Sc.set(s * k, s * k * 1.05, s * k)); im.setMatrixAt(i * 2 + j, M); im.setColorAt(i * 2 + j, C); }); M.compose(V.set(x, s * 0.6, z), Q, Sc.set(s, s * 1.2, s)); tr.setMatrixAt(i, M); });
  im.frustumCulled = tr.frustumCulled = false; im.userData.noShadow = tr.userData.noShadow = true; g.add(im, tr);
}

// ---------- 進場與每幀 ----------
function sceneInit() {
  skyInit(); grassInit();
  const R = POV.renderer; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.shadowMap.autoUpdate = false;
  const s = POV.sun.shadow; s.camera.left = s.camera.bottom = -SHADOW_R; s.camera.right = s.camera.top = SHADOW_R; s.camera.near = 1; s.camera.far = 90; s.bias = -0.0006; s.normalBias = 0.035; POV.scene.add(POV.sun.target);
}
function sceneWorld(g) { /* Luzhou world built in lzBuildWorld3D */ }
let sceneLast = 0;
function sceneFrame(T) {
  const now = performance.now(), dt = sceneLast ? (now - sceneLast) / 1000 : 0.016; sceneLast = now;
  gfxWatch(dt); gfxApply(); skyFrame(T);
  if (typeof townAtmos === 'function') townAtmos(); skyLate();
  const f = POV.scene.fog, dk = NIGHT.value, u = POV.waterU;
  if (u) { u.uT.value = T; u.uL.value = 1 - 0.78 * dk; u.fogNear.value = f.near; u.fogFar.value = f.far; mirrorFrame(); }
  BLADE.k.value = GOLD_ON.value = SHOJI.value = GFX.cur.key === 'min' || TRIM.n > 0 ? 0 : 1;
  if (POV.lampM) { POV.lampM.color.setRGB(0.95 + 0.05 * dk, 0.93 - 0.05 * dk, 0.88 - 0.28 * dk); POV.poolM.opacity = 0.42 * dk; POV.haloM.opacity = 0.7 * dk; POV.pool.visible = dk > 0.02 && (!POV.cam || POV.cam.position.y < 60); POV.halo.visible = dk > 0.02; }
  grassFrame(T); shadowFrame();
}
