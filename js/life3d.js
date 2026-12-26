'use strict';
// ===== 活的風景（只在 3D）：鶴群、海鷗、帆船與漁船、跳躍的海豚、水鴨、花田的蝴蝶 =====
// 每一種都併成一個模型、一次畫完，離得遠就不畫；整個檔案出錯時自己關掉，遊戲照常。
const LIFE = { g: null, bad: false, u: { value: 0 } };
function lifeFrame(T) {
  if (LIFE.bad) return; if (GFX.cur && GFX.cur.key === 'min') { if (LIFE.g) LIFE.g.visible = false; return; }   // 極省電：全部不畫
  try { if (!LIFE.g) lifeInit(); lifeStep(T); } catch (e) { LIFE.bad = true; if (LIFE.g) POV.scene.remove(LIFE.g); console.warn('風景動物先關掉', e); }
}

// ---------- 小工具：把幾塊零件併成一個模型，顏色寫在頂點上；flap＝翅膀離肩膀多遠 ----------
const lfC = c => c instanceof THREE.Color ? c : new THREE.Color(c);
function lfMerge(parts) {                                          // 顏色固定的零件，顏色只算一次；直接照索引取點，不先展開
  let n = 0; parts.forEach(([g]) => { n += g.index ? g.index.count : g.attributes.position.count; });
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), fl = new Float32Array(n), V = new THREE.Vector3(), N = new THREE.Matrix3(); let w = 0;
  parts.forEach(([g, M, c, f]) => {
    const ix = g.index && g.index.array, p = g.attributes.position.array, q = g.attributes.normal.array, cnt = ix ? ix.length : p.length / 3, fn = typeof c === 'function', k0 = fn ? null : lfC(c), e = M.elements, m = N.getNormalMatrix(M).elements;
    for (let i = 0; i < cnt; i++, w++) {
      const j = (ix ? ix[i] : i) * 3, a = w * 3, x = p[j], y = p[j + 1], z = p[j + 2], d = 1 / (e[3] * x + e[7] * y + e[11] * z + e[15]), X = (e[0] * x + e[4] * y + e[8] * z + e[12]) * d, Y = (e[1] * x + e[5] * y + e[9] * z + e[13]) * d, Z = (e[2] * x + e[6] * y + e[10] * z + e[14]) * d;
      pos[a] = X; pos[a + 1] = Y; pos[a + 2] = Z; let k = k0; if (fn || f) { V.set(X, Y, Z); if (fn) k = lfC(c(V)); if (f) fl[w] = f(V); } col[a] = k.r; col[a + 1] = k.g; col[a + 2] = k.b;
      const u = q[j], v = q[j + 1], t = q[j + 2], A = m[0] * u + m[3] * v + m[6] * t, B = m[1] * u + m[4] * v + m[7] * t, C = m[2] * u + m[5] * v + m[8] * t, l = 1 / (Math.sqrt(A * A + B * B + C * C) || 1); nor[a] = A * l; nor[a + 1] = B * l; nor[a + 2] = C * l;
    }
  });
  const o = new THREE.BufferGeometry(); [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['flap', fl, 1]].forEach(([k, a, s]) => o.setAttribute(k, new THREE.BufferAttribute(a, s))); return o;
}
const lfM = (x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
const lfBall = (n = 10) => new THREE.SphereGeometry(1, n, Math.max(5, n * 0.7 | 0));
function lfRod(a, b, r0, r1 = r0, n = 6) {                         // 兩點之間一根圓桿
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), D = B.clone().sub(A), L = D.length(), g = new THREE.CylinderGeometry(r1, r0, L, n);
  g.applyMatrix4(new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), D.normalize()), new THREE.Vector3(1, 1, 1))); return g;
}
function lfTris(P, up = 1) {                                       // 一片片三角形（翅膀、帆）
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P.flat(), 3)); g.computeVertexNormals();
  if (up) { const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); } return g;
}
const LF_I = () => new THREE.Matrix4();
// 會拍翅膀的材質：spd 快慢、amp 幅度、glide＝拍幾下滑翔一陣
function lfWing(spd, amp, glide) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  m.onBeforeCompile = sh => {
    sh.uniforms.uLT = LIFE.u;
    sh.vertexShader = 'uniform float uLT; attribute float flap; attribute float aPh;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
 if(abs(flap)>.001){ float w=abs(flap), t=uLT*${spd.toFixed(2)}+aPh*6.283, k=${glide ? 'smoothstep(-.35,.35,sin(uLT*.55+aPh*9.))' : '1.'}; float a=(sin(t)*k+(1.-k)*.22)*${amp.toFixed(2)}, b=(sin(t-.7)*k+(1.-k)*.1)*${amp.toFixed(2)};
  float i=min(w,.5), o=w-i, s=sign(flap); transformed.z+=s*(i*(cos(a)-1.)+o*(cos(b)-1.)); transformed.y+=i*sin(a)+o*sin(b); }`);
    sh.fragmentShader = sh.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*.38;");
  };
  m.customProgramCacheKey = () => 'lfwing' + spd + amp + !!glide; return m;
}
function lfInst(geo, mat, n) {
  const im = new THREE.InstancedMesh(geo, mat, n), a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = hash3(i, n, 5); geo.setAttribute('aPh', new THREE.InstancedBufferAttribute(a, 1));
  im.frustumCulled = false; im.visible = false; im.userData.noShadow = true; LIFE.g.add(im); return im;
}

// ---------- 模型 ----------
function lfCrane() {                                               // 丹頂鶴：頭頂紅、頸與翅尾黑、腳往後伸直；翼展 2.2 公尺
  const W = '#fbfaf5', K = '#23232a', P = [], up = (s, L) => L.map(([x, z]) => [x, 0.05, s * z]);
  P.push([lfBall(12), lfM(0, 0, 0, 0.36, 0.13, 0.125), W], [lfRod([0.28, 0.04, 0], [0.62, 0.1, 0], 0.065, 0.032, 8), LF_I(), W], [lfRod([0.58, 0.095, 0], [0.86, 0.13, 0], 0.034, 0.026, 8), LF_I(), K],
    [lfBall(8), lfM(0.9, 0.14, 0, 0.065, 0.045, 0.04), W], [lfBall(8), lfM(0.9, 0.172, 0, 0.04, 0.022, 0.03), '#d8281e'], [new THREE.ConeGeometry(0.018, 0.2, 5), lfM(1.04, 0.135, 0, 1, 1, 1, 0, 0, -Math.PI / 2), '#8f8a72'],
    [lfRod([-0.3, -0.02, 0.04], [-0.98, -0.05, 0.04], 0.014, 0.009, 4), LF_I(), K], [lfRod([-0.3, -0.02, -0.04], [-0.98, -0.05, -0.04], 0.014, 0.009, 4), LF_I(), K], [lfBall(8), lfM(-0.34, 0.03, 0, 0.17, 0.05, 0.1), K]);
  [-1, 1].forEach(s => {
    const a = up(s, [[0.2, 0.08], [-0.2, 0.08], [0.24, 0.55], [-0.2, 0.55], [0.06, 1.1], [-0.16, 1.04]]), t = (i, j, k) => [a[i], a[j], a[k]];
    P.push([lfTris([t(0, 2, 1), t(1, 2, 3)].flat()), LF_I(), v => v.x < -0.12 ? K : W, v => v.z], [lfTris([t(2, 4, 3), t(3, 4, 5)].flat()), LF_I(), v => Math.abs(v.z) > 0.9 ? K : v.x < -0.12 ? K : W, v => v.z]);
    for (let i = 0; i < 5; i++) { const x = 0.1 - i * 0.055, z = 1.02 - i * 0.05; P.push([lfTris([[x, 0.05, s * z], [x - 0.05, 0.05, s * z], [x - 0.02 - i * 0.02, 0.05, s * (z + 0.24 - i * 0.03)]]), LF_I(), K, v => v.z]); }   // 張開的翼指
  });
  return lfMerge(P);
}
function lfGull() {                                                // 海鷗：白身、灰背、黑翼尖
  const W = '#ffffff', G = '#aeb9c4', K = '#2b2f36', P = [[lfBall(10), lfM(0, 0, 0, 0.23, 0.075, 0.075), W], [lfBall(8), lfM(0.22, 0.03, 0, 0.065, 0.055, 0.05), W], [new THREE.ConeGeometry(0.018, 0.09, 5), lfM(0.31, 0.025, 0, 1, 1, 1, 0, 0, -Math.PI / 2), '#f0a020'], [lfTris([[-0.18, 0.01, 0.03], [-0.18, 0.01, -0.03], [-0.36, 0.01, 0.075], [-0.18, 0.01, -0.03], [-0.36, 0.01, -0.075], [-0.36, 0.01, 0.075]]), LF_I(), W]];
  [-1, 1].forEach(s => { const a = [[0.1, 0.05], [-0.08, 0.05], [0.14, 0.34], [-0.05, 0.34], [-0.08, 0.72]].map(([x, z]) => [x, 0.03, s * z]); P.push([lfTris([a[0], a[2], a[1], a[1], a[2], a[3], a[2], a[4], a[3]]), LF_I(), v => Math.abs(v.z) > 0.6 ? K : G, v => v.z]); });
  return lfMerge(P);
}
function lfFly() {                                                 // 蝴蝶：前翅大、後翅圓，外緣一圈深色
  const P = [[lfBall(6), lfM(0, 0, 0, 0.034, 0.006, 0.006), '#2a2320'], [lfRod([0.03, 0, 0], [0.058, 0.012, 0.014], 0.0012, 0.0012, 3), LF_I(), '#2a2320'], [lfRod([0.03, 0, 0], [0.058, 0.012, -0.014], 0.0012, 0.0012, 3), LF_I(), '#2a2320']];
  const F = [[0.022, 0.004], [0.05, 0.03], [0.062, 0.062], [0.056, 0.082], [0.036, 0.084], [0.012, 0.07], [-0.004, 0.045], [-0.01, 0.004]], H = [[0.0, 0.004], [-0.004, 0.04], [-0.014, 0.058], [-0.034, 0.062], [-0.052, 0.048], [-0.054, 0.028], [-0.036, 0.004]];
  [-1, 1].forEach(s => [F, H].forEach((L, k) => { const cx = k ? -0.022 : 0.022, cz = k ? 0.028 : 0.042, q = f => L.map(([x, z]) => [cx + (x - cx) * f, k ? 0.003 : 0.005, s * (cz + (z - cz) * f)]), a = q(0.78), b = q(1), n = L.length, I = [], O = []; for (let i = 0; i < n; i++) { const j = (i + 1) % n; I.push([cx, k ? 0.003 : 0.005, s * cz], a[i], a[j]); O.push(a[i], b[i], a[j], a[j], b[i], b[j]); } P.push([lfTris(I), LF_I(), k ? '#fff4e2' : '#ffffff', v => v.z * 2], [lfTris(O), LF_I(), '#4a3a38', v => v.z * 2]); }));
  return lfMerge(P);
}
function lfDuck(male) {                                            // 綠頭鴨（公）、花嘴鴨（母）：坐在水面上，尾巴翹
  const B = male ? '#cfcac0' : '#a5835c', C = male ? '#6e4a34' : '#8c6a48', H = male ? '#1f6b46' : '#7c5f43', P = [];
  P.push([lfBall(12), lfM(-0.02, 0.055, 0, 0.2, 0.085, 0.1), v => v.x > 0.08 ? C : v.x < -0.15 ? (male ? '#2b2b2f' : '#8a6a4a') : B], [new THREE.ConeGeometry(0.05, 0.13, 6), lfM(-0.23, 0.1, 0, 1, 1, 1, 0, 0, 1.05), male ? '#f2efe8' : '#8a6a4a'], [lfRod([0.13, 0.08, 0], [0.18, 0.2, 0], 0.042, 0.034, 8), LF_I(), v => male && v.y < 0.135 && v.y > 0.1 ? '#ffffff' : v.y < 0.11 ? C : H], [lfBall(10), lfM(0.195, 0.215, 0, 0.056, 0.047, 0.043), H], [lfBall(8), lfM(0.265, 0.2, 0, 0.044, 0.012, 0.024), male ? '#e3b52e' : '#c07a34']);
  [-1, 1].forEach(s => { P.push([lfBall(8), lfM(-0.05, 0.085, s * 0.072, 0.135, 0.052, 0.034, 0, 0, -0.08), male ? '#a9a49b' : '#8f6e4c'], [lfBall(6), lfM(-0.1, 0.082, s * 0.1, 0.035, 0.018, 0.01), '#3e62b8'], [lfBall(5), lfM(0.215, 0.228, s * 0.036, 0.008, 0.009, 0.007), '#0e0e10']); });
  return lfMerge(P);
}
function lfDolphin() {                                             // 海豚：背深灰、肚白、弓著身體
  const g = new THREE.SphereGeometry(1, 16, 22), p = g.attributes.position; g.rotateZ(-Math.PI / 2);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), t = (x + 1) / 2, c = Math.sqrt(Math.max(1e-5, 1 - x * x)), r = t > 0.9 ? 0.24 * Math.sqrt(Math.max(0, (1 - t) / 0.1)) * 0.5 : t > 0.78 ? 0.12 + (0.9 - t) / 0.12 * 0.16 : 0.05 + 0.25 * Math.pow(Math.sin(Math.min(1, t / 0.6) * Math.PI / 2), 1.6) * (1 - 0.1 * Math.max(0, t - 0.6)); p.setXYZ(i, x * 1.15, p.getY(i) / c * r - x * x * 0.26, p.getZ(i) / c * r * 0.92); }
  g.computeVertexNormals(); const D = '#5d7488', fin = L => lfTris(L, 0);
  return lfMerge([[g, LF_I(), v => v.y + v.x * v.x * 0.2 < -0.06 ? '#eef2f4' : v.y + v.x * v.x * 0.2 < 0.0 ? '#93a6b4' : D], [fin([[0.12, 0.22, 0], [-0.16, 0.24, 0], [-0.2, 0.52, 0], [0.12, 0.22, 0], [-0.2, 0.52, 0], [-0.02, 0.4, 0]]), LF_I(), D],
    [fin([[-1.08, -0.3, 0], [-1.42, -0.42, 0.36], [-1.3, -0.4, 0.02], [-1.08, -0.3, 0], [-1.3, -0.4, -0.02], [-1.42, -0.42, -0.36]]), LF_I(), D], [fin([[0.42, -0.16, 0.2], [0.18, -0.16, 0.2], [0.06, -0.42, 0.46], [0.42, -0.16, -0.2], [0.18, -0.16, -0.2], [0.06, -0.42, -0.46]]), LF_I(), D]]);
}
function lfHull(L, W, H, c0, c1) {                                 // 船身：一截截斷面連起來，船頭尖而翹
  const N = 12, sec = i => { const t = i / N, w = W * Math.pow(Math.sin(Math.PI * (0.16 + t * 0.84)), 0.7) * (t > 0.98 ? 0.05 : 1), y = H * (0.86 + 0.5 * Math.pow(Math.max(0, t - 0.55) / 0.45, 2) + 0.14 * Math.pow(1 - t, 3)), x = (t - 0.5) * L; return [[x, y, w], [x, y * 0.45, w * 0.93], [x - 0.04 * L * t, -0.18 * H, w * 0.5], [x - 0.04 * L * t, -0.18 * H, -w * 0.5], [x, y * 0.45, -w * 0.93], [x, y, -w]]; };
  const T = [], d = []; for (let i = 0; i < N; i++) { const a = sec(i), b = sec(i + 1); for (let j = 0; j < 5; j++) T.push(a[j], a[j + 1], b[j], b[j], a[j + 1], b[j + 1]); const k = q => [q[0], q[1] - H * 0.22, q[2] * 0.95]; d.push(k(a[0]), k(b[0]), k(a[5]), k(a[5]), k(b[0]), k(b[5])); }
  const back = sec(0); T.push(back[0], back[5], back[1], back[1], back[5], back[4], back[1], back[4], back[2], back[2], back[4], back[3]);
  return [[lfTris(T, 0), LF_I(), v => v.y > H * 0.62 ? c1 : v.y > H * 0.5 ? '#f4efe2' : c0], [lfTris(d), LF_I(), '#b98f5c']];
}
function lfSail() {                                                // 打瀨船：兩張大白帆
  const P = lfHull(6.4, 0.95, 0.95, '#5b3a26', '#7a5234'), wood = '#6d4a30';
  [[0.5, 6.4, 3.1, 0.55], [-1.9, 4.6, 2.1, 0.6]].forEach(([x, h, w, y0]) => { const RT = lfM(x, 0, 0, 1, 1, 1, 0, 0.62, 0).multiply(lfM(-x, 0, 0));
    P.push([lfRod([x, 0.5, 0], [x, h + 0.35, 0], 0.075, 0.045, 7), LF_I(), wood], [lfRod([x + 0.1, h, -w * 0.52], [x + 0.1, h, w * 0.52], 0.04, 0.04, 5), RT, wood], [lfRod([x + 0.1, y0 + 0.55, -w * 0.5], [x + 0.1, y0 + 0.55, w * 0.5], 0.035, 0.035, 5), RT, wood]);
    const A = 8, B = 10, q = (i, j) => { const u = i / A * 2 - 1, v = j / B; return [x + 0.16 + 0.75 * (1 - u * u) * Math.sin(Math.PI * (0.12 + v * 0.8)), y0 + 0.55 + (h - y0 - 0.55) * v, u * w * 0.5 * (1 - v * 0.08)]; }, T = [];
    for (let i = 0; i < A; i++) for (let j = 0; j < B; j++) T.push(q(i, j), q(i + 1, j), q(i, j + 1), q(i, j + 1), q(i + 1, j), q(i + 1, j + 1)); const g = lfTris(T, 1), hh = h - y0 - 0.55;
    P.push([g, RT, v => { const s = (v.y - y0 - 0.55) / hh * 5; return Math.abs(s - Math.round(s)) < 0.02 ? '#d9cfb6' : '#fbf6e8'; }]);
  });
  P.push([new THREE.BoxGeometry(1, 0.55, 1.05), lfM(-2.5, 1.05, 0), '#8a6240'], [new THREE.BoxGeometry(1.15, 0.07, 1.2), lfM(-2.5, 1.36, 0), '#4b3324']); lfCrew(P, 1.7, 0.78, 0.1, '#2f5f8f'); return lfMerge(P);
}
function lfTrawl() {                                               // 漁船：白船身藍線、駕駛艙、桅杆掛大漁旗
  const P = lfHull(5.4, 0.98, 1.0, '#c8402f', '#2f6fb0'), C = ['#d8362a', '#f2c230', '#2f7fc0', '#ffffff', '#3c9a5a'];
  P.push([new THREE.BoxGeometry(1.5, 1.05, 1.15), lfM(-0.9, 1.3, 0), v => v.y > 1.36 && v.y < 1.7 ? '#dfe8ee' : '#fbfbf8'], [new THREE.BoxGeometry(1.7, 0.09, 1.32), lfM(-0.85, 1.87, 0), '#2f6fb0'], [new THREE.BoxGeometry(0.03, 0.42, 0.95), lfM(-0.135, 1.5, 0), '#35586e'], [new THREE.BoxGeometry(1.1, 0.42, 0.03), lfM(-0.9, 1.5, 0.585), '#35586e'], [new THREE.BoxGeometry(1.1, 0.42, 0.03), lfM(-0.9, 1.5, -0.585), '#35586e'],
    [lfRod([-0.9, 1.8, 0], [-0.9, 4.1, 0], 0.05, 0.03, 6), LF_I(), '#e9e6da'], [lfRod([2.35, 1.4, 0], [-0.9, 4.05, 0], 0.012, 0.012, 4), LF_I(), '#cfc8b4'], [lfRod([-2.55, 1.0, 0], [-0.9, 4.05, 0], 0.012, 0.012, 4), LF_I(), '#cfc8b4']);
  for (let i = 0; i < 10; i++) { const f = i < 6, t = f ? (i + 0.7) / 6.6 : (i - 5.4) / 4.8, a = f ? [2.35, 1.4] : [-2.55, 1.0], x = a[0] + (-0.9 - a[0]) * t, y = a[1] + (4.05 - a[1]) * t; P.push([lfTris([[x - 0.17, y, 0], [x + 0.17, y + (f ? -0.14 : 0.14), 0], [x, y - 0.42, 0.05]], 0), LF_I(), C[i % 5]]); }
  lfCrew(P, 1.2, 0.8, 0.15, '#e0852f'); return lfMerge(P);
}
function lfCrew(P, x, y, z, c) { P.push([new THREE.BoxGeometry(0.26, 0.42, 0.36), lfM(x, y + 0.3, z), c], [new THREE.BoxGeometry(0.34, 0.34, 0.34), lfM(x, y + 0.69, z), '#f1cda6'], [new THREE.BoxGeometry(0.38, 0.14, 0.38), lfM(x, y + 0.86, z), '#4a3526'], [new THREE.BoxGeometry(0.24, 0.16, 0.3), lfM(x, y + 0.06, z), '#3a4250']); }
// ---------- 擺進世界 ----------
const LF_ZONE = [['花田涼亭', 14], ['四季彩之丘', 18], ['薰衣草田', 16], ['芝櫻花海', 16], ['大紫藤', 10]];
function lifeInit() {
  const g = LIFE.g = new THREE.Group(); POV.scene.add(g); const M = LIFE.M = new THREE.Matrix4(); LIFE.V = new THREE.Vector3(); LIFE.Q = new THREE.Quaternion(); LIFE.E = new THREE.Euler(0, 0, 0, 'YXZ'); LIFE.S = new THREE.Vector3(); LIFE.H = new THREE.Color(); LIFE.W = new THREE.Color('#ffb060');
  LIFE.crane = lfInst(lfCrane(), lfWing(5.2, 0.62, 1), 9); LIFE.gull = lfInst(lfGull(), lfWing(7.5, 0.6, 1), 9); LIFE.fly = lfInst(lfFly(), lfWing(15, 0.95, 0), 40);
  const FC = ['#ffffff', '#ffe27a', '#ffb347', '#9fd0ff', '#f7a8c8'].map(lfC); for (let i = 0; i < 40; i++) LIFE.fly.setColorAt(i, FC[i % 5]);
  const vm = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); LIFE.dol = lfInst(lfDolphin(), new THREE.MeshPhongMaterial({ vertexColors: true, side: THREE.DoubleSide, shininess: 60, specular: '#5a6a74', emissive: '#22303a' }), 3);
  LIFE.duck = [1, 0].map(k => lfInst(lfDuck(k), vm, 16));
  // 水面上的漣漪、船尾浪、海豚濺起的水花：同一張淡淡的圓環
  const ring = canvasTex(128, 128, c => { [[58, 5, 0.5], [44, 3, 0.35], [28, 2, 0.22]].forEach(([r, w, a]) => { c.strokeStyle = `rgba(255,255,255,${a})`; c.lineWidth = w; c.beginPath(); c.arc(64, 64, r, 0, 6.3); c.stroke(); }); }), flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), wm = o => new THREE.MeshBasicMaterial({ map: ring, transparent: true, opacity: o, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -300 });
  LIFE.rip = lfInst(flat.clone(), wm(0.45), 32); LIFE.rip.renderOrder = 2; LIFE.spl = [0, 1, 2, 3, 4, 5].map(() => { const m = new THREE.Mesh(flat, wm(0.8)); m.renderOrder = 2; m.visible = false; m.userData.noShadow = true; g.add(m); return m; });
  const wt = canvasTex(256, 64, c => { for (let i = 0; i < 90; i++) { const u = Math.pow(hash3(i, 2, 3), 1.4), s = i % 2 ? 1 : -1, y = 32 + s * (3 + u * 24) + (hash3(i, 7, 1) - 0.5) * 6; c.fillStyle = `rgba(255,255,255,${0.5 * (1 - u)})`; c.beginPath(); c.ellipse(250 - u * 240, y, 9 - u * 3, 2.2, s * -0.1, 0, 6.3); c.fill(); } }), wk = new THREE.MeshBasicMaterial({ map: wt, transparent: true, depthWrite: false, opacity: 0.8, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -300 });
  const bg = [lfSail(), lfTrawl()], lamp = new THREE.MeshBasicMaterial({ color: '#ffc56a' }); LIFE.lamp = lamp;
  LIFE.boat = Array.from({ length: 12 }, (_, i) => { const k = i % 3 === 1 ? 1 : 0, o = new THREE.Group(), b = new THREE.Mesh(bg[k], vm), w = new THREE.Mesh(flat, wk), l = new THREE.Mesh(LIFE.lb || (LIFE.lb = new THREE.SphereGeometry(0.16, 8, 6)), lamp); w.scale.set(9, 1, 3.4); w.position.set(-5.2, 0.05, 0); w.renderOrder = 2; l.position.set(k ? 0.05 : -1.95, k ? 2.15 : 1.75, 0); o.add(b, w, l); o.visible = false; o.traverse(q => { q.userData.noShadow = true; }); g.add(o); return { o, l, k, z: [128, 137, 148, 160][i % 4], x: i * 54 + hash3(i, 3, 1) * 20, v: (i % 2 ? 1 : -1) * (0.8 + hash3(i, 1, 9) * 0.7), b, w }; });
  // 水鴨住的池子：運河、鏡湖池、阿字池、河口湖、小樽運河、護城河…挑夠寬的，每一處兩三隻
  LIFE.dk = []; const hot = SCENERY.filter(b => b.kind === 'k_saru'), L = KWATER.filter(r => !hot.some(b => b.x0 > r[0] - 1 && b.x0 < r[2] + 1 && b.y0 > r[1] - 1 && b.y0 < r[3] + 1)).filter(r => r[2] - r[0] > 3 && r[3] - r[1] > 2.6 || r[2] - r[0] > 14).filter((r, i) => i % 3 === 0 || r[3] - r[1] > 2.6); L.forEach((r, i) => { for (let k = 0; k < 3; k++) { const rx = Math.min(2.6, (r[2] - r[0]) / 2 - 0.5), rz = Math.min(1.3, Math.max(0.25, (r[3] - r[1]) / 2 - 0.45)), u = 0.15 + 0.7 * hash3(i, k, 21); LIFE.dk.push({ x: Math.max(r[0] + rx + 0.3, Math.min(r[2] - rx - 0.3, r[0] + (r[2] - r[0]) * u)), z: (r[1] + r[3]) / 2, rx, rz, p: hash3(k, i, 3) * 6.28, v: 0.16 + hash3(i, k, 8) * 0.1, m: (i + k) % 2 }); } });
  LIFE.zone = LF_ZONE.map(([n, r]) => { const b = SCENERY.find(q => q.landmark === n); return b && [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, r]; }).filter(Boolean);
}
const lfSet = (im, i, x, y, z, yaw, pitch, roll, s) => { LIFE.V.set(x, y, z); LIFE.Q.setFromEuler(LIFE.E.set(roll, yaw, pitch, 'YZX')); LIFE.S.setScalar(s); im.setMatrixAt(i, LIFE.M.compose(LIFE.V, LIFE.Q, LIFE.S)); };
const lfDone = (im, n) => { im.count = n; im.visible = n > 0; if (n) im.instanceMatrix.needsUpdate = true; };
const lfS = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function lifeStep(T) {
  LIFE.g.visible = true; const p = POV.cam.position, dk = darkness(), F = (POV.fogFar || 60) + 3, H = LIFE.H.copy(POV.scene.fog.color); LIFE.u.value = T % 3600;
  // 鶴群：從一邊飛到另一邊，排成人字形；到了盡頭再從新的地方飛來。晚上不飛
  const per = 34, n = Math.floor(T / per), u = T / per - n; if (LIFE.cn !== n) { LIFE.cn = n; const a = POV.yaw + (hash3(n, 1, 2) - 0.5) * 0.3, r = 26 + hash3(n, 2, 4) * 14; LIFE.ca = { x: p.x - Math.sin(a) * r, z: p.z - Math.cos(a) * r, d: a + Math.PI / 2 * (n % 2 ? 1 : -1) + (hash3(n, 5, 5) - 0.5) * 0.7, y: Math.max(13, p.y + 5) + hash3(n, 3, 3) * 6 }; }
  if (dk < 0.6 && LIFE.ca) { const c = LIFE.ca, dx = -Math.sin(c.d), dz = -Math.cos(c.d), s = (u - 0.5) * 190, yaw = Math.atan2(-dz, dx); for (let i = 0; i < 9; i++) { const k = Math.ceil(i / 2), sd = i % 2 ? 1 : -1, b = s - k * 1.7, w = sd * k * 1.35; lfSet(LIFE.crane, i, c.x + dx * b - dz * w, c.y + Math.sin(T * 0.7 + i) * 0.25 + Math.sin(u * 6.28) * 1.2, c.z + dz * b + dx * w, yaw, 0.04, 0, 1); } lfDone(LIFE.crane, 9); } else lfDone(LIFE.crane, 0);
  // 海鷗、海豚、船：靠近海邊才有
  const sea = p.z > 121 - F - 40; let k = 0;
  if (sea && dk < 0.75) for (let i = 0; i < 9; i++) { const cx = Math.round(p.x / 34) * 34 + (hash3(i, 4, 4) - 0.5) * 30, r = 4 + hash3(i, 1, 1) * 8, w = (i % 2 ? 1 : -1) * (0.32 + hash3(i, 2, 2) * 0.2), a = T * w + i * 2, x = cx + Math.cos(a) * r * 1.4, z = 124 + i % 3 * 3 + Math.sin(a) * r; if (Math.hypot(x - p.x, z - p.z) > F) continue; lfSet(LIFE.gull, k++, x, 4.2 + hash3(i, 3, 3) * 6 + Math.sin(T * 0.6 + i) * 0.7, z, Math.atan2(-Math.cos(a) * w, -Math.sin(a) * 1.4 * w), 0, w > 0 ? 0.35 : -0.35, 1); } lfDone(LIFE.gull, k);
  LIFE.lamp.color.setRGB(0.5 + 0.5 * dk, 0.38 + 0.4 * dk, 0.2 + 0.2 * dk);
  LIFE.boat.forEach((b, i) => { b.o.visible = false; if (!sea) return; const L = 690, x = (((b.x + T * b.v) % L) + L) % L - 100, d = Math.hypot(x - p.x, b.z - p.z); if (d > F + 4) return; b.o.visible = true; b.o.position.set(x, -0.42 + Math.sin(T * 0.9 + i) * 0.07, b.z); b.o.rotation.set(Math.sin(T * 0.8 + i * 2) * 0.035, b.v > 0 ? 0 : Math.PI, Math.sin(T * 0.95 + i) * 0.02, 'YXZ'); b.w.position.y = 0.42 - 0.32 + 0.06; });
  const dp = 12, dn = Math.floor(T / dp), dt = T - dn * dp; k = 0; if (sea && dk < 0.7) {
    if (LIFE.dn !== dn) { LIFE.dn = dn; const a = Math.max(-0.7, Math.min(0.7, Math.atan2(-Math.sin(POV.yaw), 1))); LIFE.da = { x: p.x + a * 14 + (hash3(dn, 1, 6) - 0.5) * 8, z: Math.max(127.5, Math.min(140, p.z + 15)) + hash3(dn, 2, 2) * 3, s: dn % 2 ? 1 : -1 }; }
    const c = LIFE.da; for (let i = 0; i < 3; i++) { const t = (dt - 1.5 - i * 0.55) / 1.7, x0 = c.x + c.s * (i * 1.1 - 3), z = c.z + i * 1.25; if (t > 0 && t < 1) lfSet(LIFE.dol, k++, x0 + c.s * t * 5.4, -0.9 + 8.6 * t * (1 - t), z, c.s > 0 ? 0 : Math.PI, Math.atan2(8.6 * (1 - 2 * t), 5.4) * 0.9, 0, 0.95); [0.06, 0.94].forEach((q, j) => { const m = LIFE.spl[i * 2 + j], e = (t - q) * 1.7; m.visible = e > 0 && e < 1.6; if (m.visible) { m.position.set(x0 + c.s * q * 5.4, -0.22, z); m.scale.setScalar(0.7 + e * 2.6); m.material.opacity = 0.95 * (1 - e / 1.6); } }); }
  } else LIFE.spl.forEach(m => { m.visible = false; }); lfDone(LIFE.dol, k);
  // 水鴨：在自己的水域慢慢繞圈，後面一圈圈漣漪
  const c = [0, 0]; let r = 0; if (p.y < 26) for (const q of LIFE.dk) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d > Math.min(F, 42) || c[q.m] > 15 || r > 31) continue; const a = T * q.v + q.p, x = q.x + Math.cos(a) * q.rx, z = q.z + Math.sin(a) * q.rz, vx = -Math.sin(a) * q.rx, vz = Math.cos(a) * q.rz; lfSet(LIFE.duck[q.m], c[q.m]++, x, 0.02 + Math.sin(T * 1.6 + q.p) * 0.008, z, Math.atan2(-vz, vx), Math.sin(T * 0.9 + q.p * 3) * 0.03, 0, 1.25); lfSet(LIFE.rip, r++, x - vx * 0.05, 0.045, z - vz * 0.05, 0, 0, 0, 0.75 + ((T * 0.45 + q.p) % 1) * 0.7); } LIFE.duck.forEach((im, i) => lfDone(im, c[i])); lfDone(LIFE.rip, r);
  // 蝴蝶：花田附近、白天、低一點才看得到
  k = 0; if (dk < 0.4 && p.y < 16) for (const [zx, zz, zr] of LIFE.zone) { if (Math.hypot(zx - p.x, zz - p.z) > zr + 22) continue; const gx = Math.max(zx - zr, Math.min(zx + zr, p.x - Math.sin(POV.yaw) * 5)), gz = Math.max(zz - zr, Math.min(zz + zr, p.z - Math.cos(POV.yaw) * 5)); for (let i = 0; i < 40; i++) { const W = 16, hx = hash3(i, 1, 7) * W, hz = hash3(i, 2, 7) * W, bx = Math.round((gx - hx) / W) * W + hx, bz = Math.round((gz - hz) / W) * W + hz, t = T * (0.5 + hash3(i, 3, 3) * 0.4) + i * 7, x = bx + Math.sin(t) * 1.5 + Math.sin(t * 2.3) * 0.4, z = bz + Math.cos(t * 0.8) * 1.5, vx = Math.cos(t) * 1.5 + Math.cos(t * 2.3) * 0.92, vz = -Math.sin(t * 0.8) * 1.2; lfSet(LIFE.fly, k++, x, 0.75 + hash3(i, 4, 4) * 0.8 + Math.sin(t * 3.1) * 0.16, z, Math.atan2(-vz, vx), 0.25, 0, 2.1); } break; } lfDone(LIFE.fly, k);
}
