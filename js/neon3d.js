'use strict';
// ===== 霓虹電器街：燈管招牌（直立招牌、燈管圖案、街口拱門），晚上發光、微微閃動、在牆邊暈開 =====
// 整條街的招牌畫在同一張圖、一次畫完；光暈再一次。極省電不畫光暈；出錯就關掉。
const NEO = { g: null, bad: false, k: { value: 0 }, t: { value: 0 } };
const NEO_COL = ['#ff3d78', '#35d8ff', '#ffb52e', '#b86bff', '#3dffa0', '#ff6a3d'];
const NEO_TXT = ['拉麵', '電玩城', '卡拉OK', '豆漿', '模型', '動漫館', '喫茶', '相機'];
const neoRows = () => SCENERY.filter(b => b.kind === 'k_neon');
function neoAtlas() {
  return canvasTex(1024, 1024, c => {
    c.fillStyle = '#0c0d14'; c.fillRect(0, 0, 1024, 1024); c.lineJoin = c.lineCap = 'round'; c.textAlign = 'center'; c.textBaseline = 'middle';
    const tube = (col, w, f) => { c.shadowColor = col; c.shadowBlur = w * 3; c.strokeStyle = col; c.lineWidth = w; f(); c.shadowBlur = w; c.strokeStyle = shade(col, 60); c.lineWidth = w * 0.5; f(); c.shadowBlur = 0; };
    const rr = (x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
    // 直立招牌：上排 8 個，128×448
    NEO_TXT.forEach((t, i) => {
      const x = i * 128, col = NEO_COL[i % 6], c2 = NEO_COL[(i + 1) % 6], L = t.endsWith('OK') ? [...t.slice(0, -2), 'OK'] : [...t], n = L.length, st = Math.min(118, 392 / n);
      tube(c2, 5, () => { rr(x + 12, 12, 104, 424, 20); c.stroke(); });
      L.forEach((s, j) => { const y = 224 + (j - (n - 1) / 2) * st, z = Math.min(86, st * 0.86); c.font = `900 ${s.length > 1 ? 56 : z}px "Noto Serif TC","Noto Sans TC",sans-serif`; tube(col, 5, () => c.strokeText(s, x + 64, y)); c.fillStyle = shade(col, 80); c.globalAlpha = 0.85; c.fillText(s, x + 64, y); c.globalAlpha = 1; });
    });
    // 燈管圖案：第二排 4 個，256×256
    const at = (i, f) => { c.save(); c.translate(i * 256 + 128, 448 + 128); f(); c.restore(); }, P = f => () => { c.beginPath(); f(); c.stroke(); };
    at(0, () => { tube('#ffb52e', 9, P(() => { c.moveTo(-88, 0); c.lineTo(88, 0); c.moveTo(-80, 4); c.bezierCurveTo(-74, 70, -40, 84, 0, 84); c.bezierCurveTo(40, 84, 74, 70, 80, 4); })); tube('#ff3d78', 7, P(() => { [-40, 0, 40].forEach(x => { c.moveTo(x, -22); c.bezierCurveTo(x - 20, -44, x + 20, -60, x, -88); }); })); tube('#35d8ff', 6, P(() => { c.moveTo(30, -8); c.lineTo(104, -74); c.moveTo(50, -8); c.lineTo(112, -58); })); });   // 拉麵
    at(1, () => { tube('#35d8ff', 9, P(() => { c.moveTo(-60, -40); c.lineTo(60, -40); c.bezierCurveTo(112, -40, 112, 66, 74, 66); c.bezierCurveTo(48, 66, 44, 26, 20, 26); c.lineTo(-20, 26); c.bezierCurveTo(-44, 26, -48, 66, -74, 66); c.bezierCurveTo(-112, 66, -112, -40, -60, -40); })); tube('#ff3d78', 7, P(() => { c.moveTo(-74, -6); c.lineTo(-38, -6); c.moveTo(-56, -24); c.lineTo(-56, 12); })); tube('#3dffa0', 7, P(() => { c.moveTo(60, -16); c.arc(50, -16, 9, 0, 6.29); c.moveTo(78, 4); c.arc(68, 4, 9, 0, 6.29); })); });   // 遊戲手把
    at(2, () => { tube('#ff6a3d', 9, P(() => { c.moveTo(-70, 20); c.lineTo(-76, -76); c.lineTo(-34, -48); c.quadraticCurveTo(0, -58, 34, -48); c.lineTo(76, -76); c.lineTo(70, 20); c.bezierCurveTo(60, 96, -60, 96, -70, 20); })); tube('#ffb52e', 6, P(() => { c.moveTo(-42, 4); c.quadraticCurveTo(-28, -14, -14, 4); c.moveTo(14, 4); c.quadraticCurveTo(28, -14, 42, 4); c.moveTo(-14, 34); c.quadraticCurveTo(-6, 46, 0, 34); c.quadraticCurveTo(6, 46, 14, 34); c.moveTo(-104, 20); c.lineTo(-62, 24); c.moveTo(-100, 48); c.lineTo(-60, 42); c.moveTo(104, 20); c.lineTo(62, 24); c.moveTo(100, 48); c.lineTo(60, 42); })); });   // 招財貓
    at(3, () => { tube('#3dffa0', 9, P(() => { c.moveTo(-50, -40); c.lineTo(-36, 88); c.lineTo(36, 88); c.lineTo(50, -40); c.closePath(); c.moveTo(-60, -44); c.lineTo(60, -44); })); tube('#ff3d78', 7, P(() => { c.moveTo(6, -50); c.lineTo(22, -102); c.lineTo(48, -108); })); c.font = '900 58px "Noto Serif TC",serif'; tube('#ffb52e', 4, () => c.strokeText('豆', 0, 22)); c.fillStyle = '#ffe9a8'; c.fillText('豆', 0, 22); });   // 豆漿杯
    // 街口拱門 1024×192、素色鐵柱
    tube('#ff3d78', 8, () => { rr(14, 718, 996, 172, 40); c.stroke(); }); tube('#35d8ff', 5, () => { rr(32, 736, 960, 136, 28); c.stroke(); });
    c.font = '900 104px "Noto Serif TC",serif'; [...'豆漿電器街'].forEach((s, i) => { const x = 212 + i * 150, col = NEO_COL[[2, 2, 1, 1, 1][i]]; tube(col, 6, () => c.strokeText(s, x, 806)); c.fillStyle = shade(col, 90); c.fillText(s, x, 806); }); tube('#3dffa0', 6, P(() => { [92, 932].forEach(x => { for (let k = 0; k < 5; k++) { const a = k * 2.513 - 1.571; c[k ? 'lineTo' : 'moveTo'](x + Math.cos(a) * 34, 806 + Math.sin(a) * 34); } c.closePath(); }); }));
    c.fillStyle = '#5a6068'; c.fillRect(0, 960, 1024, 64);
  });
}
function neoInit() {
  const P = [], U = [], F = [], I = [], hP = [], hU = [], hC = [], hI = [], col = new THREE.Color();
  // 一塊有厚度的招牌：中心 (x,y,z)，寬 w 高 h，axis 'x' 表示板面朝東西、'z' 表示朝南北；uv 是圖上的位置；兩面都有字
  const quad = (a, b, c, d, u, f) => { const n = P.length / 3; P.push(...a, ...b, ...c, ...d); U.push(u[0], u[1], u[2], u[1], u[2], u[3], u[0], u[3]); for (let i = 0; i < 4; i++) F.push(f); I.push(n, n + 1, n + 2, n, n + 2, n + 3); }, GR = [0.01, 0.01, 0.02, 0.02];
  const sign = (x, y, z, w, h, axis, u, ph, hc, faces = [1, -1]) => {
    const t = 0.05, X = axis === 'x', p = (o, s, e) => X ? [x + e, y + o, z - s] : [x + s, y + o, z + e];   // s：沿板面、e：離板面
    faces.forEach(q => quad(p(-h / 2, -q * w / 2, q * t), p(-h / 2, q * w / 2, q * t), p(h / 2, q * w / 2, q * t), p(h / 2, -q * w / 2, q * t), u, ph));
    [[w / 2, 1], [-w / 2, -1]].forEach(([s, q]) => quad(p(-h / 2, s, q * t), p(-h / 2, s, -q * t), p(h / 2, s, -q * t), p(h / 2, s, q * t), GR, -1)); quad(p(h / 2, -w / 2, t), p(h / 2, w / 2, t), p(h / 2, w / 2, -t), p(h / 2, -w / 2, -t), GR, -1); quad(p(-h / 2, -w / 2, -t), p(-h / 2, w / 2, -t), p(-h / 2, w / 2, t), p(-h / 2, -w / 2, t), GR, -1);
    if (!hc) return; const n = hP.length / 3, a = w / 2 + 0.75, b = h / 2 + 0.75; col.set(hc); [[-b, -a], [-b, a], [b, a], [b, -a]].forEach(([o, s], i) => { hP.push(...p(o, s, 0)); hU.push(i === 1 || i === 2 ? 1 : 0, i > 1 ? 1 : 0); hC.push(col.r, col.g, col.b); }); hI.push(n, n + 1, n + 2, n, n + 2, n + 3);
  };
  const uvV = i => [i / 8 + 0.002, 1 - 448 / 1024 + 0.002, (i + 1) / 8 - 0.002, 0.998], uvI = i => [i / 4 + 0.002, 1 - 704 / 1024 + 0.002, (i + 1) / 4 - 0.002, 1 - 448 / 1024 - 0.002], uvG = [0.004, 1 - 900 / 1024, 0.996, 1 - 708 / 1024];
  neoRows().forEach((b, i) => {
    const N = b.y1 < -3, f = N ? b.y1 : b.y0, s = N ? 1 : -1, v = (b.v || 0) + (N ? 0 : 3), k = v % 8, x = N ? b.x0 + 0.55 : b.x1 - 0.55;
    sign(x, 4.75, f + s * 0.72, 0.86, 2.95, 'x', uvV(k), v * 1.7, NEO_COL[(k + 1) % 6]);
    if (v % 3 !== 1) sign((b.x0 + b.x1) / 2 + (N ? 0.7 : -0.7), 5.05, f + s * 0.2, 1.7, 1.7, 'z', uvI((v * 3 + (N ? 0 : 1)) % 4), v * 2.3 + 1, NEO_COL[(v + 2) % 6], [s]);
  });
  // 街口拱門：兩根鐵柱撐一塊大招牌
  const post = (x, z) => { const w = 0.1, h = 4.2; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, c]) => { const q = (e, y) => [x + a * w + (c ? e * c * w : 0), y, z + c * w - (a ? e * a * w : 0)]; quad(q(-1, 0), q(1, 0), q(1, h), q(-1, h), GR, -1); }); };
  const R = neoRows(), gx = Math.min(...R.map(b => b.x0)) - 1.6, gz = -3.9; [-3.1, 3.1].forEach(d => post(gx, gz + d)); sign(gx, 4.55, gz, 6.4, 1.2, 'x', uvG, 3, '#ff3d78');
  const geo = (p, u, ix) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); return g; };
  const g1 = geo(P, U, I); g1.setAttribute('aF', new THREE.Float32BufferAttribute(F, 1)); const m1 = new THREE.MeshBasicMaterial({ map: neoAtlas() });
  m1.onBeforeCompile = sh => { sh.uniforms.uNk = NEO.k; sh.uniforms.uNt = NEO.t;
    sh.vertexShader = 'attribute float aF; varying float vF;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vF=aF;');
    sh.fragmentShader = 'uniform float uNk,uNt; varying float vF;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
 if(vF<-.5) diffuseColor.rgb*=mix(1.,.28,uNk);
 else { float fl=.93+.07*sin(uNt*2.3+vF*3.); if(fract(vF*.37)>.82) fl*=1.-.55*step(.93,sin(uNt*1.3+vF)*sin(uNt*17.+vF*5.)); diffuseColor.rgb=diffuseColor.rgb*mix(.8,1.22*fl,uNk)+(1.-uNk)*vec3(.075,.08,.1); }`); }; m1.customProgramCacheKey = () => 'neon';
  const a = new THREE.Mesh(g1, m1), g2 = geo(hP, hU, hI); g2.setAttribute('color', new THREE.Float32BufferAttribute(hC, 3));
  const soft = canvasTex(64, 64, c => { const G = c.createImageData(64, 64); for (let j = 0; j < 64; j++) for (let i = 0; i < 64; i++) { const x = Math.max(0, Math.abs(i - 31.5) / 31.5 - 0.35) / 0.65, y = Math.max(0, Math.abs(j - 31.5) / 31.5 - 0.55) / 0.45, k = Math.pow(Math.max(0, 1 - Math.hypot(x, y)), 1.8), o = (j * 64 + i) * 4; G.data[o] = G.data[o + 1] = G.data[o + 2] = 255; G.data[o + 3] = 255 * k; } c.putImageData(G, 0, 0); });
  const h = new THREE.Mesh(g2, new THREE.MeshBasicMaterial({ map: soft, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  h.renderOrder = 3; [a, h].forEach(o => { o.userData.noShadow = true; o.matrixAutoUpdate = false; }); NEO.h = h; NEO.g = new THREE.Group(); NEO.g.add(a, h); NEO.box = [gx, Math.max(...R.map(b => b.x1))]; POV.scene.add(NEO.g);
}
function neoFrame(T) {
  if (NEO.bad) return;
  try {
    const R = NEO.R || (NEO.R = neoRows()); if (!R.length) { NEO.bad = true; return; }
    const c = POV.cam.position, F = (POV.fogFar || 60) + 8, x0 = R[0].x0 - 2, x1 = R[R.length - 1].x1, d = Math.hypot(Math.max(x0 - c.x, 0, c.x - x1), c.z + 3.9), on = d < F;
    if (!on) { if (NEO.g) NEO.g.visible = false; return; }
    if (!NEO.g) neoInit(); NEO.g.visible = true; const dk = darkness(); NEO.k.value = dk; NEO.t.value = T % 1000; NEO.h.visible = dk > 0.05 && GFX.cur.key !== 'min'; NEO.h.material.opacity = dk * 0.5;
  } catch (e) { NEO.bad = true; if (NEO.g) POV.scene.remove(NEO.g); console.warn('霓虹招牌先關掉', e); }
}
