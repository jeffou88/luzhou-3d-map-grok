'use strict';
// ===== 名景建築的 3D 零件組：曲面瓦頂（入母屋／寄棟／切妻）、唐破風、石垣、斗栱、欄杆、雕塑 =====
// 只給 meisho.js 的名景用。方塊零件走 jpB 的 lm 批次（比一般房子遠看得到）；曲面一棟併成一個網格，頂點自帶顏色。
// 座標：x 東、y 南、z 高（公尺）；網格內部是 three.js 的 [x, 高, y]。

const shA = (c, d) => shade(c, d);
// 金箔：一張張約 11 公分見方的箔片深淺略有不同，再依看的角度映出天空、地平線的亮帶和地面，走動時光澤會跟著移動
const GOLD_ON = { value: 1 };
function goldLeaf(m) {
  m.onBeforeCompile = sh => {
    sh.uniforms.uGo = GOLD_ON;
    sh.vertexShader = 'varying vec3 vGo,vGn;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vGo=(modelMatrix*vec4(transformed,1.)).xyz; vGn=(vec4(transformedNormal,0.)*viewMatrix).xyz;');
    sh.fragmentShader = 'uniform float uGo; varying vec3 vGo,vGn;\nfloat goH(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.y); }\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
 if(uGo>0.){ vec3 gn=normalize(vGn),gv=vGo-cameraPosition; float gd=length(gv); gv/=gd; if(dot(gn,gv)>0.) gn=-gn;
  vec2 gq=(abs(gn.y)>.7?vGo.xz:vec2(vGo.x+vGo.z,vGo.y))/.11, gi=floor(gq); gq=fract(gq); float near=1.-smoothstep(5.,26.,gd), h=goH(gi+.5), h2=goH(gi+19.7);
  gn=normalize(gn+(vec3(h,h2,goH(gi+7.1))-.5)*.16*near); vec3 r=reflect(gv,gn);
  float sky=smoothstep(-.05,.9,r.y), hz=exp(-pow((r.y-.12)*3.6,2.)), low=smoothstep(.0,-.55,r.y);
  float k=.70+.36*hz+.12*sky-.18*low; k*=1.+(h-.5)*.17*near;
  vec2 e=min(gq,1.-gq); k*=1.-.13*near*(1.-smoothstep(.0,.05+gd*.006,min(e.x,e.y)))*step(gd,14.);
  vec3 c=diffuseColor.rgb; diffuseColor.rgb=c*k*mix(vec3(1.,.84,.6),vec3(1.,.95,1.15),clamp(k*2.-1.,0.,1.)); }`);
  };
  m.customProgramCacheKey = () => 'gold'; return m;
}
let MS_MAT = null;
function msMats() {
  return MS_MAT || (MS_MAT = {
    std: matTone(nightGlow(new THREE.MeshLambertMaterial({ color: '#ffffff', vertexColors: true }))),
    gold: goldLeaf(new THREE.MeshPhongMaterial({ color: '#ffffff', vertexColors: true, specular: '#8a6a2a', shininess: 38, emissive: '#3a2600' })),
    metal: new THREE.MeshPhongMaterial({ color: '#ffffff', vertexColors: true, specular: '#262c2e', shininess: 14 }),
  });
}
const v3n = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const v3s = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const v3x = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mixP = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// 收集三角形的網格；面朝哪邊看法線，頂點順序自動擺對
function msMesh() {
  const P = [], N = [], C = [], cc = new Map(), T = new THREE.Color();
  const col = c => { if (typeof c !== 'string') return c; let r = cc.get(c); if (!r) { T.set(c); cc.set(c, r = [Math.round(T.r * 255), Math.round(T.g * 255), Math.round(T.b * 255)]); } return r; };
  const put = (p, n, c) => { P.push(p[0], p[1], p[2]); N.push(n[0] * 127, n[1] * 127, n[2] * 127); C.push(c[0], c[1], c[2]); };
  const m = {
    P,
    tri(a, b, c, na, nb, nc, ka, kb, kc) {                          // 算式攤開寫、不建暫時的陣列：一座名景有幾萬片，差很多
      ka = col(ka); kb = kb ? col(kb) : ka; kc = kc ? col(kc) : ka;
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      if (Math.abs(x) + Math.abs(y) + Math.abs(z) < 1e-9) return;
      put(a, na, ka); if (x * na[0] + y * na[1] + z * na[2] < 0) { put(c, nc, kc); put(b, nb, kb); } else { put(b, nb, kb); put(c, nc, kc); }
    },
    // 四邊形 a-b-c-d；n 一個法線或四個、k 一個顏色或四個
    quad(a, b, c, d, n, k) {
      const f = Array.isArray(n[0]), g = Array.isArray(k) && k.length === 4, n0 = f ? n[0] : n, n2 = f ? n[2] : n, k0 = g ? k[0] : k, k2 = g ? k[2] : k;
      m.tri(a, b, c, n0, f ? n[1] : n, n2, k0, g ? k[1] : k, k2); m.tri(a, c, d, n0, n2, f ? n[3] : n, k0, k2, g ? k[3] : k);
    },
    // 沿著折線的方形長條（屋脊、欄杆）：pts 是底邊中心
    bar(pts, w, h, k, k2) {
      const n = pts.length, dir = i => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], x = b[0] - a[0], z = b[2] - a[2], l = Math.hypot(x, z) || 1; return [-z / l * w / 2, x / l * w / 2]; };
      const R = pts.map((p, i) => { const d = dir(i); return [[p[0] + d[0], p[1], p[2] + d[1]], [p[0] - d[0], p[1], p[2] - d[1]], [p[0] - d[0], p[1] + h, p[2] - d[1]], [p[0] + d[0], p[1] + h, p[2] + d[1]], v3n([d[0], 0, d[1]])]; });
      for (let i = 0; i < n - 1; i++) { const a = R[i], b = R[i + 1], s = a[4], t = b[4]; m.quad(a[0], b[0], b[3], a[3], [s, t, t, s], k); m.quad(a[1], b[1], b[2], a[2], [[-s[0], 0, -s[2]], [-t[0], 0, -t[2]], [-t[0], 0, -t[2]], [-s[0], 0, -s[2]]], k); m.quad(a[2], a[3], b[3], b[2], [0, 1, 0], k2 || k); m.quad(a[0], a[1], b[1], b[0], [0, -1, 0], k); }
      [[R[0], v3s(pts[0], pts[1])], [R[n - 1], v3s(pts[n - 1], pts[n - 2])]].forEach(([r, d]) => m.quad(r[0], r[1], r[2], r[3], v3n([d[0], 0, d[2]]), k));
    },
    // 旋轉體：prof = [[半徑, 高], ...] 由下往上；flat 讓每一面是平的（八角塔）
    lathe(x, y, prof, seg, k, flat, a0 = 0, sx = 1, sy = 1) {
      const kk = i => typeof k === 'function' ? k(i) : k;
      for (let i = 0; i < prof.length - 1; i++) {
        const [r0, z0] = prof[i], [r1, z1] = prof[i + 1], dz = z1 - z0, dr = r1 - r0, l = Math.hypot(dz, dr) || 1, nr = dz / l, ny = -dr / l;
        for (let j = 0; j < seg; j++) {
          const a = a0 + j / seg * Math.PI * 2, b = a0 + (j + 1) / seg * Math.PI * 2, c = (a + b) / 2, na = flat ? c : a, nb = flat ? c : b, q = (r, t, z) => [x + Math.cos(t) * r * sx, z, y + Math.sin(t) * r * sy], n = t => v3n([Math.cos(t) * nr, ny, Math.sin(t) * nr]);
          m.quad(q(r0, a, z0), q(r0, b, z0), q(r1, b, z1), q(r1, a, z1), [n(na), n(nb), n(nb), n(na)], kk(i));
        }
      }
    },
    post(x, y, z0, z1, r, k, seg = 10) { m.lathe(x, y, [[r, z0], [r, z1]], seg, k); m.lathe(x, y, [[r, z1], [0, z1 + 0.001]], seg, k); },
    rod(a, b, r, k, seg = 6) {
      const d = v3n(v3s(b, a)), u = v3n(v3x(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), v = v3x(d, u), at = (p, t) => { const c = Math.cos(t) * r, s = Math.sin(t) * r; return [p[0] + u[0] * c + v[0] * s, p[1] + u[1] * c + v[1] * s, p[2] + u[2] * c + v[2] * s]; }, n = t => { const c = Math.cos(t), s = Math.sin(t); return [u[0] * c + v[0] * s, u[1] * c + v[1] * s, u[2] * c + v[2] * s]; };
      for (let j = 0; j < seg; j++) { const s = j / seg * Math.PI * 2, t = (j + 1) / seg * Math.PI * 2; m.quad(at(a, s), at(a, t), at(b, t), at(b, s), [n(s), n(t), n(t), n(s)], k); }
    },
    ball(x, y, z, rx, ry, rz, k, seg = 12) {
      const R = Math.max(5, Math.round(seg * 0.6)); const p = (a, t) => [Math.sin(t) * Math.cos(a), Math.cos(t), Math.sin(t) * Math.sin(a)];
      for (let i = 0; i < R; i++) for (let j = 0; j < seg; j++) { const q = [[j, i], [j + 1, i], [j + 1, i + 1], [j, i + 1]].map(([a, t]) => p(a / seg * Math.PI * 2, t / R * Math.PI)); m.quad(...q.map(v => [x + v[0] * rx, z + v[1] * rz, y + v[2] * ry]), q.map(v => v3n([v[0] / rx, v[1] / rz, v[2] / ry])), k); }
    },
    // 平面輪廓往前拉出厚度：at(a, b, o) → 世界座標
    poly(at, pts, o0, o1, k, side) {
      const V = pts.map(p => new THREE.Vector2(p[0], p[1])), T3 = THREE.ShapeUtils.triangulateShape(V, []), a = at(0, 0, 0), o = at(0, 0, 1), n = v3n(v3s(o, a)), nb = n.map(v => -v);
      T3.forEach(([i, j, l]) => { m.tri(at(...pts[i], o1), at(...pts[j], o1), at(...pts[l], o1), n, n, n, k); if (side !== false) m.tri(at(...pts[i], o0), at(...pts[j], o0), at(...pts[l], o0), nb, nb, nb, k); });
      const cw = THREE.ShapeUtils.isClockWise(V) ? 1 : -1;
      pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], dx = q[0] - p[0], dy = q[1] - p[1], e0 = at(0, 0, 0), e1 = at(-dy * cw, dx * cw, 0); m.quad(at(...p, o0), at(...q, o0), at(...q, o1), at(...p, o1), v3n(v3s(e1, e0)), shA(typeof side === 'string' ? side : typeof k === 'string' ? k : '#888888', -10)); });
    },
    done(g, mat) {
      if (!P.length) return null; const G = new THREE.BufferGeometry();
      G.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); G.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(N), 3, true)); G.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(C), 3, true));
      const o = new THREE.Mesh(G, mat); g.add(o); return o;
    },
  };
  return m;
}

// ---------- 雕塑：用距離函數描述外形，再轉成平滑的表面（狛犬、忠犬、金鯱、鳳凰）----------
const sdE = (p, c, r) => { const x = (p[0] - c[0]) / r[0], y = (p[1] - c[1]) / r[1], z = (p[2] - c[2]) / r[2], k0 = Math.hypot(x, y, z), k1 = Math.hypot(x / r[0], y / r[1], z / r[2]); return k1 < 1e-6 ? -Math.min(...r) : k0 * (k0 - 1) / k1; };
const sdC = (p, a, b, r, r2 = r) => { const px = p[0] - a[0], py = p[1] - a[1], pz = p[2] - a[2], bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], h = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz))); return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - (r + (r2 - r) * h); };
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
// sdf([x 右, y 高, z 前])；at 把雕塑座標換成世界座標 [x, 高, y]
const TET = [[1, -1, -1], [-1, -1, 1], [-1, 1, -1], [1, 1, 1]];
// 同一種形狀只算一次：記下雕塑座標裡的頂點和面，下一座只換位置和顏色。
// 鑰匙＝外形程式碼＋範圍＋幾個取樣值（外形程式碼可能用到外面的變數，取樣值不同就當成不同形狀）
const SCULPT = new Map();
function msSculpt(m, sdf, lo, hi, cell, at, colf) {
  const tier = GFX.cur && GFX.cur.id; cell *= tier === 'low' ? 1.45 : tier === 'mid' ? 1.15 : 1;            // 手機省一點
  let key = [cell, lo, hi, sdf].join('|'); for (let i = 0; i < 27; i++) key += '|' + sdf([0, 1, 2].map(a => lo[a] + (hi[a] - lo[a]) * (0.21 + 0.29 * (Math.floor(i / 3 ** a) % 3)))).toFixed(5);
  let L = SCULPT.get(key); if (!L) SCULPT.set(key, L = sculptMesh(sdf, lo, hi, cell));
  const o0 = at([0, 0, 0]), ax = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(a => v3n(v3s(at(a), o0)));
  const V = L.V.map(({ p, g }) => ({ p: at(p), n: v3n([0, 1, 2].map(s => g[0] * ax[0][s] + g[1] * ax[1][s] + g[2] * ax[2][s])), c: colf(p, g) }));
  L.Q.forEach(([a, b, c, d]) => { a = V[a]; b = V[b]; c = V[c]; d = V[d]; m.quad(a.p, b.p, c.p, d.p, [a.n, b.n, c.n, d.n], [a.c, b.c, c.c, d.c]); });
}
function sculptMesh(sdf, lo, hi, cell) {

  const n = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / cell) + 1), [A, B, C] = n, F = new Float32Array(A * B * C), id = (i, j, k) => i + A * (j + B * k), V = new Map();
  // 先粗看一塊 4×4×4：離表面很遠的整塊填同號，不用一格格算，快好幾倍
  const BK = 4, far = BK * 0.5 * 1.7321 * cell * 1.45, P = (i, j, k) => [lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell];
  for (let k0 = 0; k0 < C; k0 += BK) for (let j0 = 0; j0 < B; j0 += BK) for (let i0 = 0; i0 < A; i0 += BK) {
    const d = sdf(P(i0 + 1.5, j0 + 1.5, k0 + 1.5)), skip = Math.abs(d) > far;
    for (let k = k0; k < Math.min(C, k0 + BK); k++) for (let j = j0; j < Math.min(B, j0 + BK); j++) for (let i = i0; i < Math.min(A, i0 + BK); i++) F[id(i, j, k)] = skip ? d : sdf(P(i, j, k));
  }

  const e = cell * 0.4, LV = [], LQ = [];
  const vert = (i, j, k) => {
    const key = id(i, j, k); let v = V.get(key); if (v !== undefined) return v; let x = 0, y = 0, z = 0, c = 0;
    const cr = (a, b, d, a2, b2, d2) => { const f = F[id(i + a, j + b, k + d)], g = F[id(i + a2, j + b2, k + d2)]; if ((f < 0) === (g < 0)) return; const t = f / (f - g); x += a + (a2 - a) * t; y += b + (b2 - b) * t; z += d + (d2 - d) * t; c++; };
    for (const a of [0, 1]) for (const b of [0, 1]) { cr(0, a, b, 1, a, b); cr(a, 0, b, a, 1, b); cr(a, b, 0, a, b, 1); }
    const p = [lo[0] + (i + x / c) * cell, lo[1] + (j + y / c) * cell, lo[2] + (k + z / c) * cell], g = v3n(TET.reduce((q, t) => { const d = sdf([p[0] + t[0] * e, p[1] + t[1] * e, p[2] + t[2] * e]); q[0] += t[0] * d; q[1] += t[1] * d; q[2] += t[2] * d; return q; }, [0, 0, 0]));
    v = LV.push({ p, g }) - 1; V.set(key, v); return v;
  };
  const Q = (a, b, c, d) => LQ.push([a, b, c, d]);
  for (let k = 1; k < C - 1; k++) for (let j = 1; j < B - 1; j++) for (let i = 1; i < A - 1; i++) {
    const s = F[id(i, j, k)] < 0;
    if (s !== (F[id(i + 1, j, k)] < 0)) Q(vert(i, j - 1, k - 1), vert(i, j, k - 1), vert(i, j, k), vert(i, j - 1, k));
    if (s !== (F[id(i, j + 1, k)] < 0)) Q(vert(i - 1, j, k - 1), vert(i, j, k - 1), vert(i, j, k), vert(i - 1, j, k));
    if (s !== (F[id(i, j, k + 1)] < 0)) Q(vert(i - 1, j - 1, k), vert(i, j - 1, k), vert(i, j, k), vert(i - 1, j, k));
  }
  return { V: LV, Q: LQ };
}
const rgbOf = c => [1, 3, 5].map(i => parseInt(c.substr(i, 2), 16));
const mixC = (a, b, t) => { t = Math.max(0, Math.min(1, t)); return [0, 1, 2].map(i => Math.round(a[i] + (b[i] - a[i]) * t)); };

// ---------- 零件組 ----------
function msK(g) {
  const K = kit3(g); K.m = msMesh(); K.gold = msMesh(); K.metal = msMesh();
  const kd = (a, b, c) => { const M = Math.max(a, b, c), s = Math.min(a, b, c), mid = a + b + c - M - s; return M < 0.5 || (M < 1.3 && mid < 0.13) ? 'ls' : 'lm'; };   // 椽子、格子、小斗這類小東西走近才畫
  K.box = (x0, y0, x1, y1, z0, z1, c) => jpB(kd(x1 - x0, z1 - z0, y1 - y0), c, x1 - x0, z1 - z0, y1 - y0, (x0 + x1) / 2, (z0 + z1) / 2, (y0 + y1) / 2);
  K.seg = (a, b, w, h, c) => { const d = v3s(b, a), l = Math.hypot(...d); if (l > 0.001) jpB(kd(w, h, l), c,
 w, h, l, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, Math.atan2(-d[1], d[2]), Math.asin(Math.max(-1, Math.min(1, d[0] / l))), 0); };
  K.end = () => { const M = msMats(); K.m.done(g, M.std); K.gold.done(g, M.gold); K.metal.done(g, M.metal); };
  // 四面牆各自一個座標框：u 沿牆往右、o 往外、z 高；同一段程式畫四面
  K.sides = (x0, y0, x1, y1, fn, which = [0, 1, 2, 3]) => which.forEach(i => {
    const pt = [(u, o, z) => [x0 + u, z, y1 + o], (u, o, z) => [x1 + o, z, y1 - u], (u, o, z) => [x1 - u, z, y0 - o], (u, o, z) => [x0 - o, z, y0 + u]][i];
    const S = { i, len: i % 2 ? y1 - y0 : x1 - x0, pt, box: (u0, u1, o0, o1, z0, z1, c) => { const a = pt(u0, o0, 0), b = pt(u1, o1, 0); K.box(Math.min(a[0], b[0]), Math.min(a[2], b[2]), Math.max(a[0], b[0]), Math.max(a[2], b[2]), z0, z1, c); },
      seg: (a, b, w, h, c) => K.seg(pt(...a), pt(...b), w, h, c), poly: (pts, o0, o1, c, m = K.m) => m.poly((a, b, o) => pt(a, o, b), pts, o0, o1, c),
      post: (u, o, z0, z1, r, c, seg) => { const p = pt(u, o, 0); K.m.post(p[0], p[2], z0, z1, r, c, seg); },
      text: (s, u, z, w, h, c, bg, o = 0.08) => { const p = pt(u, o, z); signPlane1(g, s, p[0], z, p[2], w, h, [0, Math.PI / 2, Math.PI, -Math.PI / 2][i], bg, c); } };
    fn(S);
  });
  K.roof = o => msRoof(K, o); K.kara = o => msKara(K, o); K.shed = o => msShed(K, o); K.ishi = (...a) => msIshi(K, ...a);
  return K;
}
// 只有正面的招牌；字距自動，直書用 \n 分行；bg 給 null 就是透明底
function signPlane1(g, s, x, z, y, w, h, ry, bg, col) {
  const L = s.split('\n'), H = 128 * Math.min(4, Math.max(1, L.length)), W = Math.max(48, Math.min(1024, Math.round(H * w / h)));
  const t = canvasTex(W, H, c => { if (bg) { c.fillStyle = bg; c.fillRect(0, 0, W, H); } c.fillStyle = col; c.textAlign = 'center'; c.textBaseline = 'middle'; const q = Math.min(H / L.length * 0.82, W / Math.max(...L.map(a => a.length)) * 0.92); c.font = `900 ${Math.round(q)}px "Noto Serif TC", "Noto Serif JP", "PMingLiU", serif`; L.forEach((a, i) => c.fillText(a, W / 2, H * (i + 0.53) / L.length)); });
  t.anisotropy = 4; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial(bg ? { map: t } : { map: t, transparent: true, alphaTest: 0.35 })); m.position.set(x, z, y); m.rotation.y = ry; m.userData.noShadow = true; g.add(m); return m;
}
// 格子窗：底板、直條、上下框
function msKoshi(S, u0, u1, z0, z1, n, bar, bg, o = 0.02, hz = 1, bw = 0.045) {
  S.box(u0, u1, o - 0.04, o, z0, z1, bg); const b = bar; S.box(u0 - 0.05, u1 + 0.05, o - 0.02, o + 0.06, z1 - 0.02, z1 + 0.07, b); S.box(u0 - 0.05, u1 + 0.05, o - 0.02, o + 0.06, z0 - 0.07, z0 + 0.02, b); S.box(u0 - 0.06, u0 + 0.02, o - 0.02, o + 0.05, z0, z1, b); S.box(u1 - 0.02, u1 + 0.06, o - 0.02, o + 0.05, z0, z1, b);
  for (let i = 1; i < n; i++) { const u = u0 + (u1 - u0) * i / n; S.box(u - bw / 2, u + bw / 2, o - 0.01, o + 0.035, z0, z1, b); } for (let i = 1; i <= hz; i++) { const z = z0 + (z1 - z0) * i / (hz + 1); S.box(u0, u1, o - 0.01, o + 0.025, z - 0.02, z + 0.02, b); }
}
// 板唐戶：兩扇門，每扇上下三格
function msDoor(S, u0, u1, z0, z1, col, panel, o = 0.03, leaf = 2) { S.box(u0, u1, o - 0.05, o, z0, z1, panel); const w = (u1 - u0) / leaf; for (let i = 0; i < leaf; i++) { const a = u0 + i * w, e = a + w; [[a, a + 0.07], [e - 0.07, e]].forEach(([p, q]) => S.box(p, q, o - 0.02, o + 0.05, z0, z1, col)); [z0, z0 + (z1 - z0) * 0.34, z0 + (z1 - z0) * 0.62, z1 - 0.08].forEach(z => S.box(a, e, o - 0.02, o + 0.045, z, z + 0.08, col)); } }
// 花頭窗（火燈窗）
const katoPts = (u, z, w, h) => { const L = [[-1, 0], [-0.86, 0.5], [-0.8, 0.66], [-0.62, 0.72], [-0.52, 0.86], [-0.3, 0.88], [0, 1]], P = L.map(([a, b]) => [u + a * w / 2, z + b * h]); return P.concat(L.slice(0, -1).reverse().map(([a, b]) => [u - a * w / 2, z + b * h])); };
function msKato(S, u, z, w, h, frame, pane, n = 4) { S.poly(katoPts(u, z - 0.05, w + 0.16, h + 0.14), 0, 0.05, frame); S.poly(katoPts(u, z, w, h), 0, 0.07, pane); for (let i = 1; i < n; i++) { const a = u - w / 2 + w * i / n; S.box(a - 0.02, a + 0.02, 0.05, 0.095, z, z + h * (0.72 + 0.16 * (1 - Math.abs(i / n * 2 - 1))), frame); } S.box(u - w / 2, u + w / 2, 0.05, 0.09, z + h * 0.45, z + h * 0.45 + 0.04, frame); }
// 斗栱：大斗、順牆的肘木、一段段往外挑的肘木，頭上放小斗
function msKumi(S, u, z, s, col, steps = 1, cap) {
  if (GFX.cur && GFX.cur.id === 'low') { S.box(u - 0.38 * s, u + 0.38 * s, 0, 0.34 * s * steps, z + 0.1 * s, z + (0.14 + 0.2 * steps) * s, col); return; }
  const c2 = shA(col, 14), E = cap
 || shA(col, 24); S.box(u - 0.15 * s, u + 0.15 * s, -0.06, 0.2 * s, z, z + 0.14 * s, c2); S.box(u - 0.42 * s, u + 0.42 * s, 0, 0.11 * s, z + 0.14 * s, z + 0.27 * s, col); [-0.36, 0, 0.36].forEach(q => S.box(u + (q - 0.08) * s, u + (q + 0.08) * s, -0.02, 0.14 * s, z + 0.27 * s, z + 0.37 * s, c2));
  for (let i = 1; i <= steps; i++) { const o = 0.34 * s * i, q = z + (0.14 + 0.2 * (i - 1)) * s; S.box(u - 0.06 * s, u + 0.06 * s, 0, o + 0.1 * s, q, q + 0.13 * s, col); S.box(u - 0.065 * s, u + 0.065 * s, o + 0.1 * s, o + 0.115 * s, q + 0.01, q + 0.12 * s, E); S.box(u - 0.09 * s, u + 0.09 * s, o - 0.08 * s, o + 0.1 * s, q + 0.13 * s, q + 0.23 * s, c2); if (i === steps) S.box(u - 0.38 * s, u + 0.38 * s, o - 0.05 * s, o + 0.06 * s, q + 0.23 * s, q + 0.34 * s, col); }
}
// 高欄：柱、三道橫木，四角出頭
function msRail(S, o, z, h, col, sp = 0.8, cap, ends = 0.16) {
  const a = -o, b = S.len + o, n = Math.max(1, Math.round((b - a) / sp)); for (let i = 0; i <= n; i++) { const u = a + (b - a) * i / n; S.box(u - 0.035, u + 0.035, o - 0.035, o + 0.035, z, z + h * (i === 0 || i === n ? 1.12 : 0.9), col); if (cap && (i === 0 || i === n)) S.box(u - 0.05, u + 0.05, o - 0.05, o + 0.05, z + h * 1.12, z + h * 1.12 + 0.09, cap); }
  [[0.12, 0.05], [0.56, 0.04], [0.92, 0.06]].forEach(([t, q], i) => S.box(a - (i === 2 ? ends : 0), b + (i === 2 ? ends : 0), o - q / 2 - 0.005, o + q / 2 + 0.005, z + h * t, z + h * t + q, col));
}

// ---------- 曲面屋頂 ----------
// x0..y1 簷口外緣、z 簷口高、h 屋脊比簷口高多少、ov 出簷、kind：hip 寄棟／iri 入母屋／gable 切妻、dg 妻壁從簷口往內多少、cut 屋面只蓋到這麼深（下層屋頂）
// col 屋面、p 瓦溝間距（0＝檜皮、茅草這種平面）、fas 封簷、wood 椽子、gw 妻壁、bc 破風板、rim 簷口瓦邊
function msRoof(K, o) {
  const tier = GFX.cur && GFX.cur.id; if (tier === 'low') o = Object.assign({}, o, { rsp: 0, disc: 0, p: o.p === 0 ? 0 : Math.max(0.5, (o.p || 0.3) * 1.5), N: Math.min(5, o.N || 5) }); else if (tier === 'mid') o = Object.assign({}, o, { rsp: o.rsp === 0 ? 0 : (o.rsp || 0.26) * 1.4, disc: 0 });   // 省電、標準畫質少一點看不太出來的零件
  const m = o.mesh || K.m, { x0, y0, x1, y1, z, h, kind = 'hip', col } = o, ax = o.ax || (x1 - x0 >= y1 - y0 ? 'x' : 'y'), X = ax === 'x', W = X ? x1 - x0 : y1 - y0, D = X ? y1 - y0 : x1 - x0, H = D / 2;
  const ov = o.ov === undefined ? 1 : o.ov, go = o.go === undefined ? 0.45 : o.go, dG = kind === 'iri' ? (o.dg || H * 0.45) : kind === 'gable' ? 0 : Math.min(H, W / 2), E = kind === 'iri' ? dG - go : dG, cut = o.cut || H, sag = o.sag === undefined ? 0.36 : o.sag, th = o.th || 0.2;
  const lift = o.lift === undefined ? 0.3 : o.lift, Lc = o.Lc || Math.min(W, D) * 0.36, cur = t => t * (1 - sag + sag * t), f = d => z + h * cur(d / H), fp = d => h * (1 - sag + 2 * sag * d / H) / H, L = c => lift * Math.pow(Math.max(0, 1 - c / Lc), 2.2);
  const pt = (u, v, y) => X ? [x0 + u, y, y0 + v] : [x0 + v, y, y0 + u], nm = (nu, ny, nv) => v3n(X ? [nu, ny, nv] : [nv, ny, nu]), p = o.p === undefined ? 0.3 : o.p, rh = o.rh || 0.055, N = o.N || 7;
  const c0 = shA(col, -13), c1 = shA(col, 9), c2 = shA(col, -3), fas = o.fas || '#5b4a3a', rim = o.rim || shA(col, -6), zw = o.zw === undefined ? z - th + ov * 0.12 : o.zw, wood = o.wood || '#6b4f36', flat = !p, C0 = rgbOf(col), CS = o.snow ? rgbOf('#f4f8fb') : null;
  const face = (len, isSide, sgn) => {
    // 沿簷口的一格格：平瓦、隆起的丸瓦
    const U = [], pitch = p || 0.6, n = Math.max(1, Math.round(len / pitch)), st = len / n; for (let i = 0; i < n; i++) { const a = i * st; if (flat) U.push([a, 0]); else U.push([a, 0], [a + st * 0.5, 0], [a + st * 0.6, rh], [a + st * 0.88, rh]); } U.push([len, 0]);
    if (!isSide && kind === 'iri') [E, len - E].forEach(e => { let i = U.findIndex(q => q[0] > e); if (i > 0 && Math.abs(U[i - 1][0] - e) > 0.01) U.splice(i, 0, [e, U[i - 1][1] === U[i][1] ? U[i][1] : 0]); });
    const cE = u => Math.min(u, len - u), place = (u, d, y) => isSide ? pt(sgn < 0 ? d : W - d, u, y) : pt(u, sgn < 0 ? d : D - d, y), nrm = (t, ny, out) => isSide ? nm(sgn * out, ny, t) : nm(t, ny, sgn * out), top = isSide ? Math.min(dG, cut) : Math.min(H, cut);
    for (let i = 0; i < U.length - 1; i++) {
      const [a, ra] = U[i], [b, rb] = U[i + 1]; if (b - a < 1e-4) continue; const mid = cE((a + b) / 2), free = !isSide && kind !== 'hip' && mid > E, dm = u => free ? top : Math.min(top, cE(u)), da = dm(a), db = dm(b), nn = Math.max(1, Math.ceil(Math.max(da, db) / H * N)), tilt = flat ? 0 : Math.max(-1.5, Math.min(1.5, -(rb - ra) / (b - a))), La = L(cE(a)), Lb = L(cE(b)), base = flat ? c2 : ra + rb > rh * 1.5 ? c1 : ra + rb > 0.01 ? c2 : c0;
      for (let j = 0; j < nn; j++) {
        const d0 = da * j / nn, d1 = da * (j + 1) / nn, e0 = db * j / nn, e1 = db * (j + 1) / nn, q = [place(a, d0, f(d0) + La + ra), place(b, e0, f(e0) + Lb + rb), place(b, e1, f(e1) + Lb + rb), place(a, d1, f(d1) + La + ra)];
        let kc = base; if (flat || o.vary) { const v = hash3(Math.round(q[0][0] * 7), Math.round(q[0][2] * 7), j), w = (v - 0.5) * (o.vary || 16); kc = C0.map((s, i2) => Math.max(0, Math.min(255, s + w + (flat ? 0 : ra + rb > rh ? 8 : -10)))); if (CS && o.snow(d0 / H, v)) kc = CS.map(s => s - v * 9); }
        m.quad(...q, [nrm(tilt, 1, fp(d0)), nrm(tilt, 1, fp(e0)), nrm(tilt, 1, fp(e1)), nrm(tilt, 1, fp(d1))], kc);
      }
      // 簷口：瓦邊、封簷板、簷下
      const out = nrm(0, 0, 1), ya = z + La, yb = z + Lb, t1 = flat ? th * 0.7 : th * 0.42; m.quad(place(a, 0, ya + ra), place(b, 0, yb + rb), place(b, 0, yb - t1), place(a, 0, ya - t1), out, CS ? '#eef4f8' : rim); m.quad(place(a, 0, ya - t1), place(b, 0, yb - t1), place(b, 0.03, yb - th), place(a, 0.03, ya - th), out, fas);
      const ia = Math.min(ov, free ? ov : cE(a)), ib = Math.min(ov, free ? ov : cE(b)), sy = (d, l) => (z - th + l) * (1 - d / ov) + zw * d / ov; if (ov > 0.05) m.quad(place(a, 0.03, ya - th), place(b, 0.03, yb - th), place(b, ib, sy(ib, Lb)), place(a, ia, sy(ia, La)), [0, -1, 0], o.sof || shA(wood, 18));
      if (!flat && o.disc !== 0 && ra === rh && rb === rh) { const u = (a + b) / 2, r = st * 0.27, yy = z + L(cE(u)) + rh * 0.4, P6 = [0, 1, 2, 3, 4, 5].map(k => { const t = k * Math.PI / 3; return place(u + Math.cos(t) * r, -0.025, yy + Math.sin(t) * r); }); [[0, 1, 2], [0, 2, 3], [0, 3, 4], [0, 4, 5]].forEach(t => m.tri(...t.map(k => P6[k]), out, out, out, o.dcol || shA(col, 16))); }
    }
    if (o.rsp !== 0 && ov > 0.25) { const sp = o.rsp || 0.26, k = Math.round((len - 0.3) / sp); for (let i = 0; i <= k; i++) { const u = 0.15 + (len - 0.3) * i / k, c = cE(u), di = Math.min(ov, !isSide && kind !== 'hip' && c > E ? ov : c), l = L(c), sy = d => (z - th + l) * (1 - d / ov) + zw * d / ov - 0.05; if (di < 0.15) continue; K.seg(place(u, 0.07, sy(0.07)), place(u, di, sy(di)), sp * 0.36, 0.09, wood); if (o.tip) K.seg(place(u, 0.05, sy(0.05)), place(u, 0.075, sy(0.075)), sp * 0.38, 0.095, o.tip); } }
  };
  face(W, false, -1); face(W, false, 1); if (dG > 0) { face(D, true, -1); face(D, true, 1); }
  const rc = o.rcol || shA(col, -8), rk = o.rk === undefined ? 1 : o.rk, bump = flat ? 0.02 : rh * 0.6, tl = o.tiled !== false && !flat;
  // 妻壁、破風板、懸魚、降棟
  if (kind !== 'hip' && cut >= H) [[-1, E], [1, W - E]].forEach(([s, ue]) => {
    const ug = ue - s * go, d0 = kind === 'iri' ? dG : ov, by = kind === 'iri' ? f(dG) - 0.05 : zw, n = nm(s, 0, 0), M = 7, gw = o.gw || '#f3efe4', bc = o.bc || '#e9e4d6', bh = o.bh || 0.26;
    [0, 1].forEach(side => {
      const V = d => side ? D - d : d; for (let j = 0; j < M; j++) {
        const a = d0 + (H - d0) * j / M, b = d0 + (H - d0) * (j + 1) / M; m.quad(pt(ug, V(a), by), pt(ug, V(b), by), pt(ug, V(b), f(b) - th * 0.6), pt(ug, V(a), f(a) - th * 0.6), n, gw);
        const s0 = E + (H - E) * j / M, s1 = E + (H - E) * (j + 1) / M, la = E > 0 ? 0 : L(0), y0b = f(s0) + la * 0, y1b = f(s1) + la * 0, lf = d => kind === 'gable' ? L(0) : L(E); m.quad(pt(ue, V(s0), y0b + lf(s0)), pt(ue, V(s1), y1b + lf(s1)), pt(ue, V(s1), y1b + lf(s1) - th - bh), pt(ue, V(s0), y0b + lf(s0) - th - bh), n, bc); m.quad(pt(ue, V(s0), y0b + lf(s0) - th - bh), pt(ue, V(s1), y1b + lf(s1) - th - bh), pt(ue - s * 0.1, V(s1), y1b + lf(s1) - th - bh), pt(ue - s * 0.1, V(s0), y0b + lf(s0) - th - bh), [0, -1, 0], bc); m.quad(pt(ue - s * 0.1, V(s0), y0b - th - bh + lf(s0)), pt(ue - s * 0.1, V(s1), y1b - th - bh + lf(s1)), pt(ue - s * 0.1, V(s1), y1b - th + lf(s1)), pt(ue - s * 0.1, V(s0), y0b - th + lf(s0)), nm(-s, 0, 0), bc);
        m.quad(pt(ue, V(s0), y0b - th + lf(s0)), pt(ue, V(s1), y1b - th + lf(s1)), pt(ug, V(s1), y1b - th + lf(s1) * 0.6), pt(ug, V(s0), y0b - th + lf(s0) * 0.6), [0, -1, 0], o.sof || shA(wood, 10));
        m.quad(pt(ue + s * 0.006, V(s0), y0b + lf(s0) + 0.02), pt(ue + s * 0.006, V(s1), y1b + lf(s1) + 0.02), pt(ue + s * 0.006, V(s1), y1b + lf(s1) - th * 0.8), pt(ue + s * 0.006, V(s0), y0b + lf(s0) - th * 0.8), n, flat ? shA(col, -10) : rim);
      }
      if (tl) { const line = (u, a, b, q) => Array.from({ length: 6 }, (_, i) => { const d = a + (b - a) * i / 5; return pt(u, V(d), f(d) + (kind === 'gable' ? L(0) * 0.8 : L(E)) + q); }); m.bar(line(ue - s * 0.09, H, Math.max(E, 0) + 0.02, bump), 0.17, 0.11, rc, c1); if (o.kud !== 0) { const e = kind === 'iri' ? dG * 0.96 : H * 0.12; m.bar(line(ue - s * 0.5, H, e, bump), 0.2 * rk, 0.2 * rk, rc, c1); const q = pt(ue - s * 0.5, V(e), f(e) + 0.02); K.box(q[0] - 0.13 * rk, q[2] - 0.13 * rk, q[0] + 0.13 * rk, q[2] + 0.13 * rk, q[1], q[1] + 0.36 * rk, shA(rc, -8)); } }
    });
    const F = { at: (a, b, oo) => pt(ug + s * oo, H + a, b), base: by, top: f(H) - th, half: H - d0, go, s }; F.box = (a0, a1, o0, o1, za, zb, c) => { const q = F.at(a0, 0, o0), r = F.at(a1, 0, o1); K.box(Math.min(q[0], r[0]), Math.min(q[2], r[2]), Math.max(q[0], r[0]), Math.max(q[2], r[2]), za, zb, c); };
    const gs = o.gg === undefined ? 0.32 : o.gg; if (gs) (o.gcol === KGOLD ? K.gold : m).poly((a, b, oo) => pt(ue + s * oo, H + a, b), [[0, 0], [-0.42, -0.15], [-0.62, -0.5], [-0.36, -0.62], [-0.3, -0.95], [0, -1.25], [0.3, -0.95], [0.36, -0.62], [0.62, -0.5], [0.42, -0.15]].map(([a, b]) => [a * gs, f(H) - th - bh * 0.4 + b * gs]), 0, 0.07, o.gcol || bc);
    if (o.deco) o.deco(F);
  });
  // 隅棟：從妻壁或大棟往四個角，末端翹起
  if (dG > 0) { const top = Math.min(kind === 'iri' ? dG : dG, cut), n = 7; [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([a, b]) => { const P = []; for (let i = 0; i <= n; i++) { const d = top * (1 - i / n); P.push(pt(a ? W - d : d, b ? D - d : d, f(d) + L(d) + bump)); } const e = 0.14; P.push(pt(a ? W + e : -e, b ? D + e : -e, f(0) + L(0) + 0.1 + bump)); if (tl) { m.bar(P, 0.24 * rk, 0.17 * rk, rc, c1); const q = P[n - 1], u = mixP(q, P[n], 0.35); K.box(u[0] - 0.12 * rk, u[2] - 0.12 * rk, u[0] + 0.12 * rk, u[2] + 0.12 * rk, u[1], u[1] + 0.34 * rk, shA(rc, -8)); } else m.bar(P, 0.3, o.sumi || 0.05, shA(col, -8)); }); }
  // 大棟：熨斗瓦、白漆線、冠瓦，兩端鬼瓦
  if (cut >= H && o.ridge !== 0) {
    const e = kind === 'hip' ? H : E, a = Math.min(e - 0.05, W / 2 - 0.12), b = Math.max(W - e + 0.05, W / 2 + 0.12), n = 8, R = q => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, w = Math.pow(Math.abs(t * 2 - 1), 3); return pt(a + (b - a) * t, H, f(H) + q + w * lift * 0.3); }), rh2 = (o.rhh || 0.36) * rk;
    if (tl) { m.bar(R(-0.03), 0.4 * rk, rh2 * 0.4, rc); m.bar(R(rh2 * 0.4 - 0.03), 0.3 * rk, rh2 * 0.12, o.line || shA(rc, 26)); m.bar(R(rh2 * 0.52 - 0.03), 0.28 * rk, rh2 * 0.3, rc); m.bar(R(rh2 * 0.82 - 0.03), 0.2 * rk, rh2 * 0.24, shA(rc, 6), c1);
      if (o.oni !== 0) [0, n].forEach(i => { const q = R(0)[i], s = i ? 1 : -1; m.poly((aa, bb, oo) => X ? [q[0] + s * oo, q[1] + bb, q[2] + aa] : [q[0] + aa, q[1] + bb, q[2] + s * oo], [[-0.36, -0.2], [-0.3, 0.18], [-0.2, 0.42], [0, 0.62], [0.2, 0.42], [0.3, 0.18], [0.36, -0.2]].map(v => [v[0] * rk, v[1] * rk]), -0.02, 0.14, shA(rc, -10)); });
    } else if (o.ridge) o.ridge(R(0), pt); else m.bar(R(-0.05), 0.42 * rk, 0.2 * rk, shA(col, -12));
  }
  return { ridge: f(H), f, H, W, D, pt, E };
}
// 單斜的庇（向拜、店前的簷）：沿 S 那面牆，從 zt（牆邊）斜到 zb（外緣）
function msShed(K, { S, u0, u1, o0 = 0, o1, zt, zb, col, p = 0.3, th = 0.14, fas = '#5b4a3a', wood = '#6b4f36', rsp = 0.3, rh = 0.05, lift = 0 }) {
  const m = K.m, len = u1 - u0, n = Math.max(1, Math.round(len / (p || 0.6))), st = len / n, U = [], N = 4, k = (zt - zb) / (o1 - o0), up = S.pt(0, 1, 0), zr = S.pt(0, 0, 0), out = v3n(v3s(up, zr)), al = v3n(v3s(S.pt(1, 0, 0), zr)), L = u => lift * Math.pow(Math.abs(u / len * 2 - 1), 4), yy = t => zt - (zt - zb) * (t * 1.18 - 0.18 * t * t);
  for (let i = 0; i < n; i++) { const a = i * st; if (p) U.push([a, 0], [a + st * 0.5, 0], [a + st * 0.6, rh], [a + st * 0.88, rh]); else U.push([a, 0]); } U.push([len, 0]);
  for (let i = 0; i < U.length - 1; i++) { const [a, ra] = U[i], [b, rb] = U[i + 1], tilt = p ? Math.max(-1.5, Math.min(1.5, -(rb - ra) / (b - a))) : 0, nn = v3n([0, 1, 2].map(q => al[q] * tilt + (q === 1 ? 1 : 0) + out[q] * k)), c = p ? (ra + rb > rh * 1.5 ? shA(col, 9) : shA(col, ra + rb > 0.01 ? -3 : -13)) : shA(col, Math.round((hash3(i, u0, zt) - 0.5) * 12));
    for (let j = 0; j < N; j++) { const s = j / N, t = (j + 1) / N, P = (u, r, q) => S.pt(u0 + u, o0 + (o1 - o0) * q, yy(q) + r + L(u) * q); m.quad(P(a, ra, s), P(b, rb, s), P(b, rb, t), P(a, ra, t), nn, c); }
    const e = (u, r) => S.pt(u0 + u, o1, zb + r + L(u)); m.quad(e(a, ra), e(b, rb), e(b, -th), e(a, -th), out, p ? shA(col, -6) : fas); m.quad(e(a, -th), e(b, -th), S.pt(u0 + b, o0, zt - th - (zt - zb) * 0.25), S.pt(u0 + a, o0, zt - th - (zt - zb) * 0.25), [0, -1, 0], shA(wood, 18)); }
  [0, len].forEach((u, i) => { const s = i ? 1 : -1, nv = al.map(q => q * s); for (let j = 0; j < N; j++) { const a = j / N, b = (j + 1) / N, P = (q, d) => S.pt(u0 + u, o0 + (o1 - o0) * q, yy(q) + L(u) * q + d); m.quad(P(a, 0.05), P(b, 0.05), P(b, -th), P(a, -th), nv, fas); } });
  if (rsp) { const r = Math.round(len / rsp); for (let i = 0; i <= r; i++) { const u = u0 + 0.08 + (len - 0.16) * i / r; S.seg([u, o0, zt - th - (zt - zb) * 0.25 - 0.04], [u, o1 - 0.05, zb - th - 0.04 + L(u - u0)], 0.07, 0.08, wood); } }
}
// 唐破風：中間拱起、兩端反翹的弓形屋頂；ax＝往哪邊伸（'y' 正面朝南北、'x' 朝東西），s＝正面方向
function msKara(K, { c, w, a0, a1, z, h, ax = 'y', s = 1, col, p = 0.26, th = 0.16, fas = '#efe9da', fh = 0.3, fill, gold = KGOLD, ridge = 1 }) {
  const m = K.m, Y = ax === 'y', pr = u => { const a = Math.min(1, Math.abs(u)); return 0.5 + 0.5 * Math.cos(Math.PI * Math.pow(a, 0.92)) + 0.13 * Math.pow(a, 7); }, pt = (u, d, y) => Y ? [c + u * w, y, d] : [d, y, c + u * w], N = 22, len = Math.abs(a1 - a0), n = Math.max(2, Math.round(len / p)), dir = Math.sign(a1 - a0), rh = 0.045, U = [];
  for (let i = 0; i < n; i++) { const a = i / n; U.push([a, 0], [a + 0.5 / n, 0], [a + 0.6 / n, rh], [a + 0.88 / n, rh]); } U.push([1, 0]);
  const X = i => -1.06 + 2.12 * i / N, y = u => z + h * pr(u / 1.06), nrm = (u, t) => { const e = 0.02, dy = (y(u + e) - y(u - e)) / (2 * e * w); return v3n(Y ? [-dy, 1, t] : [t, 1, -dy]); };
  for (let i = 0; i < N; i++) { const a = X(i), b = X(i + 1); for (let j = 0; j < U.length - 1; j++) { const [d0, r0] = U[j], [d1, r1] = U[j + 1], q0 = a0 + (a1 - a0) * d0, q1 = a0 + (a1 - a0) * d1, t = -(r1 - r0) / Math.max(0.01, Math.abs(q1 - q0)) * dir * 0.9; m.quad(pt(a, q0, y(a) + r0), pt(b, q0, y(b) + r0), pt(b, q1, y(b) + r1), pt(a, q1, y(a) + r1), [nrm(a, t), nrm(b, t), nrm(b, t), nrm(a, t)], shA(col, r0 + r1 > rh * 1.5 ? 9 : r0 + r1 > 0.01 ? -3 : -13)); }
    m.quad(pt(a, a0, y(a) - th), pt(b, a0, y(b) - th), pt(b, a1, y(b) - th), pt(a, a1, y(a) - th), [0, -1, 0], '#6b5236');
    [[a1, s, fh]].forEach(([q, ss, hh]) => { const o = v3n(Y ? [0, 0, ss] : [ss, 0, 0]), F = q + ss * 0.02, taper = u => hh * (1.1 - 0.35 * Math.abs(u)); m.quad(pt(a, F, y(a) + 0.05), pt(b, F, y(b) + 0.05), pt(b, F, y(b) - th * 0.8), pt(a, F, y(a) - th * 0.8), o, shA(col, -10)); m.quad(pt(a, F + ss * 0.03, y(a) - th * 0.7), pt(b, F + ss * 0.03, y(b) - th * 0.7), pt(b, F + ss * 0.03, y(b) - th - taper(b)), pt(a, F + ss * 0.03, y(a) - th - taper(a)), o, fas); m.quad(pt(a, F + ss * 0.03, y(a) - th - taper(a)), pt(b, F + ss * 0.03, y(b) - th - taper(b)), pt(b, F - ss * 0.15, y(b) - th - taper(b)), pt(a, F - ss * 0.15, y(a) - th - taper(a)), [0, -1, 0], shA(fas, -14)); if (fill) m.quad(pt(a, q - ss * 0.2, z - th), pt(b, q - ss * 0.2, z - th), pt(b, q - ss * 0.2, y(b) - th), pt(a, q - ss * 0.2, y(a) - th), o, fill); });
  }
  const F = a1 + s * 0.06; if (gold) { K.gold.poly((a, b, o) => pt(a / w, F + s * o, b), [[0, 0.1], [-0.35, -0.02], [-0.5, -0.24], [-0.2, -0.24], [0, -0.44], [0.2, -0.24], [0.5, -0.24], [0.35, -0.02]].map(([a, b]) => [a * fh * 1.8, z + h - th - fh * 0.55 + b * fh * 1.8]), 0, 0.05, gold); [-1, 1].forEach(q => K.gold.poly((a, b, o) => pt(a / w, F + s * o, b), [[0, 0], [0.42, 0.06], [0.42, 0.3], [0, 0.34]].map(([a, b]) => [q * (w * 1.02 - a * fh * 2), z + h * 0.13 - th - fh * 0.72 + b * fh * 1.4]), 0, 0.04, gold)); }
  if (ridge) { const R = q => [0, 1].map(t => pt(0, a0 + (a1 - a0) * t + (t ? s * 0.08 : 0), z + h + q)); m.bar(R(0), 0.3, 0.14, shA(col, -8)); m.bar(R(0.14), 0.2, 0.12, shA(col, 4)); }
}
// 石垣：越往上越陡的弧線（扇勾配）、大小不一的石塊、四角算木積
function msIshi(K, x0, y0, x1, y1, z0, z1, bat, pal = ['#8f897c', '#a39c8d', '#7f796d', '#b1aa9a', '#97907f'], rh = 0.55) {
  const m = K.m, H = z1 - z0, n = Math.max(1, Math.round(H / rh)), e = z => bat * Math.pow(Math.max(0, 1 - (z - z0) / H), 1.7), dark = '#4f4a42';
  K.sides(x0, y0, x1, y1, S => {
    const L = S.len; for (let r = 0; r < n; r++) {
      const za = z0 + H * r / n, zb = z0 + H * (r + 1) / n, ea = e(za), eb = e(zb), sl = (ea - eb) / (zb - za), nr = v3n(v3s(S.pt(0, 1, sl), S.pt(0, 0, 0))), P = (u, z, o) => S.pt(u, e(z) + o, z); m.quad(P(-ea, za, -0.06), P(L + ea, za, -0.06), P(L + eb, zb, -0.06), P(-eb, zb, -0.06), nr, dark);
      let u = -ea, i = 0; while (u < L + ea - 0.05) {
        const first = i === 0, v = hash3(r * 7 + i, S.i * 13 + Math.round(x0), Math.round(z0 * 3)), w = first ? ((r + S.i) % 2 ? 1.15 : 0.6) : 0.55 + v * 0.65; let b = Math.min(L + ea, u + w); if (L + ea - b < 0.5) b = L + ea; const last = b >= L + ea - 0.01, c = shA(pal[Math.floor(hash3(i, r, S.i + 5) * pal.length)], first || last ? 10 : Math.round((v - 0.5) * 10)), k = 0.03, j = (hash3(i, r, 9) - 0.5) * 0.12, A = P(u + k, za + k, 0), B = P(b - k, za + k, 0), t = q => q <= -ea + 0.01 ? -eb : q >= L + ea - 0.01 ? L + eb : q + j, C = P(t(b) - k, zb - k, 0), D = P(t(u) + k, zb - k, 0), cen = mixP(mixP(A, C, 0.5), mixP(B, D, 0.5), 0.5), out = (q, o) => [q[0] + (cen[0] - q[0]) * 0.1 + nr[0] * o, q[1] + (cen[1] - q[1]) * 0.12 + nr[1] * o, q[2] + (cen[2] - q[2]) * 0.1 + nr[2] * o], I = [A, B, C, D].map(q => out(q, 0.05));
        m.quad(...I, nr, c); [[A, B, I[1], I[0]], [B, C, I[2], I[1]], [C, D, I[3], I[2]], [D, A, I[0], I[3]]].forEach((q, x) => { const mm = mixP(q[0], q[1], 0.5), nq = v3n([0, 1, 2].map(a => (mm[a] - cen[a]) * 1.2 + nr[a] * 0.9)); m.quad(...q, nq, shA(c, x === 0 ? -20 : -8)); }); u = b; i++;
      }
    }
  });
  m.quad([x0, z1, y0], [x1, z1, y0], [x1, z1, y1], [x0, z1, y1], [0, 1, 0], '#b3ac9c');
}
// 相輪：露盤、伏鉢、九輪、水煙、寶珠
function msSorin(K, x, y, z, h, col = '#7f7244', r = 0.42) {
  const m = K.metal; K.box(x - r * 1.05, y - r * 1.05, x + r * 1.05, y + r * 1.05, z - 0.15, z + h * 0.045, shA(col, -6)); m.lathe(x, y, [[r * 0.85, z + h * 0.045], [r * 0.8, z + h * 0.08], [r * 0.45, z + h * 0.115], [r * 0.7, z + h * 0.14], [r * 0.15, z + h * 0.15]], 12, col); m.post(x, y, z, z + h * 0.97, 0.055, col, 8);
  for (let i = 0; i < 9; i++) { const q = r * (1 - i * 0.045), a = z + h * (0.19 + i * 0.062); m.lathe(x, y, [[q * 0.82, a], [q, a + h * 0.006], [q, a + h * 0.02], [q * 0.82, a + h * 0.026]], 14, i % 2 ? col : shA(col, 8)); [0, 1, 2, 3].forEach(k => m.rod([x, a + h * 0.013, y], [x + Math.cos(k * Math.PI / 2) * q * 0.85, a + h * 0.013, y + Math.sin(k * Math.PI / 2) * q * 0.85], 0.02, col, 4)); }
  const a = z + h * 0.76; [0, Math.PI / 2].forEach(t => m.poly((u, v, o) => [x + Math.cos(t) * u - Math.sin(t) * o, v, y + Math.sin(t) * u + Math.cos(t) * o], [[0, a], [r * 0.6, a + h * 0.03], [r * 0.5, a + h * 0.07], [r * 0.25, a + h * 0.1], [0, a + h * 0.15], [-r * 0.25, a + h * 0.1], [-r * 0.5, a + h * 0.07], [-r * 0.6, a + h * 0.03]], -0.015, 0.015, shA(col, 10))); m.ball(x, y, z + h * 0.93, r * 0.2, r * 0.2, r * 0.18, col, 10); m.lathe(x, y, [[r * 0.24, z + h * 0.955], [r * 0.2, z + h * 0.98], [0, z + h]], 10, shA(col, 12));
}
// 金鯱、鳳凰（剪影拉出厚度，遠看輪廓清楚）
const SHACHI = [[-0.42, 0], [0.3, 0], [0.42, 0.18], [0.34, 0.36], [0.12, 0.42], [0.02, 0.62], [0.06, 0.9], [0.26, 1.12], [0.44, 1.2], [0.24, 1.26], [0.3, 1.46], [0.08, 1.32], [-0.06, 1.5], [-0.1, 1.24], [-0.24, 0.98], [-0.3, 0.7], [-0.46, 0.62], [-0.36, 0.46], [-0.5, 0.3]];
function msShachi(K, x, y, z, s, dir, ax = 'x', col = '#f0c040') { K.gold.poly((a, b, o) => ax === 'x' ? [x - dir * a * s, z + b * s, y + o * s] : [x + o * s, z + b * s, y - dir * a * s], SHACHI, -0.13, 0.13, col); K.gold.ball(x, y, z + 0.22 * s, 0.26 * s, 0.24 * s, 0.24 * s, col, 8); }
function msHouou(K, x, y, z, s, ry = 0, col = '#f2c648') {
  const m = K.gold, c = Math.cos(ry), n = Math.sin(ry), at = (a, b, o) => [x + (a * c - o * n) * s, z + b * s, y + (a * n + o * c) * s];   // a：頭的方向
  m.rod(at(0.02, 0, 0.09), at(0.05, 0.42, 0.07), 0.025 * s, col); m.rod(at(0.02, 0, -0.09), at(0.05, 0.42, -0.07), 0.025 * s, col);
  msSculpt(m, p => { let d = sdE(p, [0.02, 0.58, 0], [0.32, 0.2, 0.19]); d = smin(d, sdC(p, [0.24, 0.68, 0], [0.32, 1.02, 0], 0.1, 0.06), 0.12); d = smin(d, sdE(p, [0.36, 1.1, 0], [0.11, 0.09, 0.08]), 0.06); d = smin(d, sdC(p, [0.42, 1.09, 0], [0.56, 1.03, 0], 0.035, 0.01), 0.03); return smin(d, sdC(p, [0.34, 1.16, 0], [0.24, 1.3, 0], 0.03, 0.012), 0.03); }, [-0.4, 0.3, -0.28], [0.62, 1.38, 0.28], 0.055, p => at(p[0], p[1], p[2]), () => rgbOf(col));
  [-1, 1].forEach(q => m.poly((a, b, o) => at(a + o * 0.2, b, q * (0.16 + (b - 0.6) * 0.55) + o), [[0.2, 0.6], [0.22, 0.86], [0.08, 1.2], [-0.1, 1.42], [-0.16, 1.22], [-0.3, 1.24], [-0.3, 1.04], [-0.44, 1], [-0.36, 0.82], [-0.3, 0.62]], -0.02, 0.02, shA(col, 6)));
  [[-1.05, 1.5], [-1.2, 1.1], [-0.8, 1.68]].forEach(([a, b], i) => m.poly((u, v, o) => at(u, v, o + (i - 1) * 0.05), [[-0.22, 0.6], [-0.55, 0.78 + i * 0.05], [a, b], [a - 0.08, b + 0.12], [a + 0.14, b + 0.1], [-0.45, 0.98 + i * 0.05], [-0.18, 0.72]], -0.015, 0.015, shA(col, i * 5)));
}
