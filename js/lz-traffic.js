'use strict';
// ===== 車流規則：車道、路口、轉彎、跟車（只算位置，畫面在 lz-life.js）=====
// 車子總數固定：到路口就直行或轉彎接到下一條路，只有地圖最外緣才會離開、再從另一個外緣進來。
const TRF = { L: [], q: [], entry: [], pool: [], fr: 0, im: {}, g: null, bad: false };
const TRF_KIND = ['kei', 'kei2', 'kei3', 'kei', 'kei4', 'van', 'kei5', 'truck', 'kei2', 'truck2', 'bus', 'kei3', 'bus2'];
// 長、高、寬。照台灣常見的車換算（人 1.1＝170 公分）：小客車 4.2 公尺、小貨車 4.6 公尺、中型公車 9 公尺、機車 1.85 公尺
const TRF_DIM = { kei: [2.7, 0.98, 1.13], kei2: [2.45, 0.98, 1.1], van: [2.85, 1.24, 1.1], truck: [3, 1.26, 1.12], bus: [5.8, 2.05, 1.46], bike: [1.2, 1.07, 0.45] };
TRF_DIM.kei3 = TRF_DIM.kei5 = TRF_DIM.kei; TRF_DIM.kei4 = TRF_DIM.kei2; TRF_DIM.truck2 = TRF_DIM.truck; TRF_DIM.bus2 = TRF_DIM.bus;
const trfLen = k => TRF_DIM[k][0];
const trfH = (r, k) => (r.bike && r.w > 4.4 ? 0.38 : trfLen(k) / 2);   // 大路上機車左右錯開排兩列，前後只要留半台的距離
function trfProj(P, cum, x, z) { let bd = 1e9, bs = 0; for (let i = 0; i + 1 < P.length; i++) { const l = cum[i + 1] - cum[i] || 1, ux = (P[i + 1][0] - P[i][0]) / l, uz = (P[i + 1][1] - P[i][1]) / l, t = Math.max(0, Math.min(l, (x - P[i][0]) * ux + (z - P[i][1]) * uz)), d = Math.hypot(P[i][0] + ux * t - x, P[i][1] + uz * t - z); if (d < bd) { bd = d; bs = cum[i] + t; } } return bs; }
function trfAt(r, s, o) { const C = r.cum, P = r.P; let i = o && o.i < C.length - 1 && C[o.i] <= s ? o.i : 0; while (i < C.length - 2 && C[i + 1] < s) i++; if (o) o.i = i; const l = C[i + 1] - C[i] || 1, ux = (P[i + 1][0] - P[i][0]) / l, uz = (P[i + 1][1] - P[i][1]) / l, t = s - C[i]; return [P[i][0] + ux * t, P[i][1] + uz * t, ux, uz]; }
function trfPath(P, off) {                                         // 路中線往右移成車道，轉折處修圓
  const D = P.slice(1).map((p, i) => { const l = Math.hypot(p[0] - P[i][0], p[1] - P[i][1]) || 1; return [(p[0] - P[i][0]) / l, (p[1] - P[i][1]) / l]; }); let Q = P.map((p, i) => { const a = D[Math.max(0, i - 1)], b = D[Math.min(D.length - 1, i)], nx = -a[1] - b[1], nz = a[0] + b[0], m = Math.max(0.6, (nx * nx + nz * nz) / 2); return [p[0] + nx / m * off, p[1] + nz / m * off]; });
  for (let k = 0; k < 2; k++) { const R = [Q[0]]; for (let i = 1; i < Q.length - 1; i++) { [[Q[i - 1], 1], [Q[i + 1], 0]].forEach(([n]) => { const dx = n[0] - Q[i][0], dz = n[1] - Q[i][1], l = Math.hypot(dx, dz) || 1, t = Math.min(l * 0.4, k ? 0.9 : 3); R.push([Q[i][0] + dx / l * t, Q[i][1] + dz / l * t]); }); } R.push(Q[Q.length - 1]); Q = R; }
  return Q;
}
function trfTurn(A, sA, B, sB) {                                   // 從 A 車道彎進 B 車道的弧線
  let xA = 1e9, xB = -1e9, bd = 0.45; if (A.ri !== B.ri) for (let a = Math.max(0, sA - 14); a < Math.min(A.len, sA + 3); a += 0.4) { const p = trfAt(A, a); for (let b = Math.max(0, sB - 3); b < Math.min(B.len, sB + 14); b += 0.4) { const q = trfAt(B, b), d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < bd) { bd = d; xA = a; xB = b; } } }   // 兩條車道實際交叉的點：要在那之前開始彎、過了才接上
  const sOut = Math.max(0.2, Math.min(Math.min(A.len, sA) - B.w / 2 - 0.7, xA - 1.5)), sIn = Math.min(B.len - 1, Math.max(sB + A.w / 2 + 0.7, xB + 1.5)), p = trfAt(A, sOut), e = trfAt(B, sIn), cr = p[2] * e[3] - p[3] * e[2]; let c = [(p[0] + e[0]) / 2, (p[1] + e[1]) / 2];
  if (Math.abs(cr) > 0.25) { const t = ((e[0] - p[0]) * e[3] - (e[1] - p[1]) * e[2]) / cr; if (t > 0 && t < 14) c = [p[0] + p[2] * t, p[1] + p[3] * t]; } else if (p[2] * e[2] + p[3] * e[3] < 0) c = [c[0] + p[2] * 2.4, c[1] + p[3] * 2.4];
  const pts = [], cum = [0]; for (let i = 0; i <= 12; i++) { const t = i / 12, a = (1 - t) * (1 - t), b = 2 * t * (1 - t), d = t * t; pts.push([p[0] * a + c[0] * b + e[0] * d, p[1] * a + c[1] * b + e[1] * d]); if (i) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); }
  return { B, sOut, sIn, pts, cum, len: cum[12], left: cr < -0.3 };
}
function trafficPlan() {
  const L = TRF.L = [], edge = p => p[0] < LP.x0 + 14 || p[0] > LP.x1 - 14 || p[1] < LP.z0 + 34 || p[1] > LP.z1 - 14;
  LP.roads.forEach((r, ri) => { if (r.lane || r.w < 4) return; [false, true].forEach(bike => [1, -1].forEach(dir => { const off = bike ? r.w * 0.5 - 0.37 : r.w * 0.17, P = trfPath(dir > 0 ? r.pts : r.pts.slice().reverse(), off), cum = [0]; for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); L.push({ ri, dir, bike, w: r.w, P, cum, len: cum[cum.length - 1], stops: [], cars: [], v0: r.w > 4.4 ? (bike ? 6.4 : 6) : (bike ? 4.8 : 4.4) }); })); });
  // 兩個路口靠得太近、中間停不下一台車，就當成同一個大路口一起管
  const has = i => L.some(l => l.ri === i); TRF.q = LP.junc.filter(q => [...q.R].filter(has).length > 1).map(j => ({ x: j.x, z: j.z, J: [j], R: new Set([...j.R].filter(has)) }));
  for (let i = 0; i < TRF.q.length; i++) for (let j = i + 1; j < TRF.q.length; j++) { const a = TRF.q[i], b = TRF.q[j]; if (![...a.R].some(r => b.R.has(r)) || !a.J.some(p => b.J.some(o => Math.hypot(p.x - o.x, p.z - o.z) < 14))) continue; a.J.push(...b.J); b.R.forEach(r => a.R.add(r)); a.x = a.J.reduce((s, p) => s + p.x, 0) / a.J.length; a.z = a.J.reduce((s, p) => s + p.z, 0) / a.J.length; TRF.q.splice(j, 1); j = i; }
  TRF.q.forEach(q => {
    q.J.forEach(j => { j.q = q; }); q.g = {}; q.occ = []; q.w = [0, 0, 0]; q.nw = [0, 0, 0]; q.inc = new Map(); q.ninc = new Map(); q.sig = [...q.R].some(i => LP.roads[i].w > 4.4); const at = (l, j) => trfProj(l.P, l.cum, j.x, j.z), oth = (j, ri) => Math.max(...[...j.R].filter(i => i !== ri && has(i)).map(i => LP.roads[i].w));
    const span = l => { const S = q.J.filter(j => j.R.has(l.ri)).map(j => [at(l, j), oth(j, l.ri) / 2]); return [Math.min(...S.map(p => p[0] - p[1])) - 3.1, Math.max(...S.map(p => p[0] + p[1])) + 0.6, Math.max(...S.map(p => p[0]))]; };
    const side = (l, s, pad) => { const p = trfAt(l, s), m = l.bike ? 0.3 : 0.65; return [...q.R].some(i => i !== l.ri && [m, -m].some(e => lpNear(LP.roads[i].pts, p[0] - p[3] * e, p[1] + p[2] * e)[0] < LP.roads[i].w / 2 + pad)); };
    L.forEach(A => { if (!q.R.has(A.ri)) return; let [s, out, sL] = span(A); if (s < 2) return; for (let k = 0; k < 16 && s > 3 && side(A, s, 0.4); k++) s -= 0.5; for (let k = 0; k < 16 && out < A.len - 6 && side(A, out, 0.1); k++) out += 0.5; const st = { s, out, q, g: 0, ri: A.ri, thru: A.len - sL > 9, turns: [] };
      L.forEach(B => { if (B.bike !== A.bike || B.ri === A.ri) return; const j = q.J.find(j => j.R.has(A.ri) && j.R.has(B.ri)); if (!j) return; const e = span(B); if (B.len - e[2] > 9) st.turns.push({ ...trfTurn(A, at(A, j), B, at(B, j)), sA: at(A, j), out: Math.max(e[1], at(B, j) + A.w / 2 + 0.7) }); });
      if (!st.thru && !st.turns.length) { const B = L.find(l => l.ri === A.ri && l.bike === A.bike && l.dir !== A.dir); st.turns.push({ ...trfTurn(A, A.len, B, 0), sA: A.len, out: 0 }); } st.s = Math.max(1, Math.min(st.s, ...st.turns.map(t => t.sOut - 0.3))); trfPaths(A, st); A.stops.push(st); });
    // 每條路線要走到哪裡，車尾才算真的離開路口
    const all = L.flatMap(l => l.stops.filter(k => k.q === q).flatMap(k => (k.thru ? [k.path] : []).concat(k.turns.map(t => t.path)))); all.forEach(k => { k.rel = Math.max(k.rel, ...all.filter(p => p.A !== k.A).map(p => trfHit(p, k)[0] + 0.3)); });
    // 哪幾條路可以同時綠燈：主要走向不會互相擦撞的排在一起，最多分三輪
    const S = []; L.forEach(l => { const st = !l.bike && l.stops.find(k => k.q === q); if (st) S.push([l.ri, st.thru ? [st.path] : st.turns.map(t => t.path)]); }); const G = [[], [], []], hit = (a, b) => { let n = 0; S.forEach(x => { if (x[0] === a) S.forEach(y => { if (y[0] === b) x[1].forEach(p => y[1].forEach(k => { if (trfHit(p, k)[0] >= 0) n++; })); }); }); return n; };
    [...q.R].sort((a, b) => LP.roads[b].w - LP.roads[a].w).forEach(i => { const c = G.map(g => g.reduce((n, j) => n + hit(i, j), 0)), k = c.indexOf(Math.min(...c)); G[k].push(i); q.g[i] = k; }); q.n = Math.max(2, G.filter(g => g.length).length); L.forEach(l => l.stops.forEach(st => { if (st.q === q) st.g = q.g[l.ri]; }));
  });
  L.forEach(r => r.stops.forEach(st => st.turns.forEach(t => { const b = t.B.stops.find(k => k.q === st.q); t.sB = b ? b.s : -99; })));
  L.forEach(r => { r.stops.sort((a, b) => a.s - b.s); const last = r.stops[r.stops.length - 1]; r.opp = L.find(l => l.ri === r.ri && l.bike === r.bike && l.dir !== r.dir); if (last && !last.thru) return; if (edge(r.P[r.P.length - 1])) r.exit = true; else r.ut = trfTurn(r, r.len, r.opp, 0); });
  // 相鄰路口的綠燈連動：同一條路上靠得近的，差幾秒接著亮
  TRF.q.forEach(q0 => { if (q0.ph !== undefined) return; q0.ph = q0.x * 0.37; const Q = [q0]; while (Q.length) { const a = Q.shift(); TRF.q.forEach(b => { if (b.ph !== undefined) return; const r = [...a.R].find(i => b.R.has(i)), d = Math.hypot(a.x - b.x, a.z - b.z); if (r === undefined || d > 45) return; b.ph = a.ph + (a.g[r] - b.g[r]) * 14 - d / 12; Q.push(b); }); } });
  TRF.entry = L.filter(r => edge(r.P[0]));
  L.forEach((r, i) => { if (r.ut && !r.stops.length) return; const gap = r.bike ? (r.w > 4.4 ? 15 : 20) : (r.w > 4.4 ? 25 : 33); for (let s = 3 + lpRnd(i, 3, 70) * 6; s < r.len - 4; s += gap * (0.7 + lpRnd(s, i, 71) * 0.8)) { if (r.stops.some(q => s > q.s - 1.5 && s < q.out + 2)) continue; const k = r.bike ? 'bike' : TRF_KIND[Math.floor(lpRnd(s, i, 73) * (r.w > 4.4 ? 13 : 9.9))]; r.cars.unshift({ s, v: 0, vk: 0.85 + lpRnd(i, s, 72) * 0.3, k, h: trfH(r, k), c: Math.floor(lpRnd(i, s, 74) * 9), on: r, i: 0 }); } });
}
const lzLight = (q, ri, T) => { if (q.q) q = q.q; if (!q.g || !(ri in q.g)) return 2; const D = q.n > 2 ? 11.5 : 14, t = (T + q.ph + 900 + (q.n - q.g[ri]) * D) % (D * q.n); return t < D - 3.5 ? 2 : t < D - 1.5 ? 1 : 0; };
const trfDens = r => r.cars.length * (r.bike ? 1.7 : 3.6) / r.len;
const trfJam = (r, s0) => { let e = r.len, n = 0; for (const s of r.stops) if (s.s > s0) { e = s.s; break; } for (const c of r.cars) if (c.s > s0 && c.s < e) n++; return n * (r.bike ? (r.w > 4.4 ? 1.26 : 1.7) : 3.6) / Math.max(8, e - s0); };   // 過路口後那一段路有多滿（1＝全滿）
function trfPick(st, o, no) {                                     // 直走還是轉彎：車多的路少去
  const W = st.turns.filter(t => t !== no || (st.turns.length === 1 && !st.thru)).map(t => [t, (o.h > 2 ? (t.B.w > 4.4 ? (st.thru ? 0.1 : 0.4) : 0.0001) : 0.4) * (t.left ? (t.B.bike ? 0.3 : 0.6) : 1) * Math.max(0.02, 0.45 - trfJam(t.B, t.sIn))]); if (st.thru && no !== null) W.push([null, 0.5 * Math.max(0.06, Math.min(1, 1.35 - 2 * trfJam(o.on, st.out)))]); if (!W.length) return st.thru ? null : st.turns[0]; let u = Math.random() * W.reduce((a, b) => a + b[1], 0); for (const [t, w] of W) if ((u -= w) <= 0) return t; return W[W.length - 1][0];
}
const trfRes = (q, B) => q.inc.get(B) || 0;                         // 這個路口已經訂好要轉進 B 車道的車，總共佔多長
// 每台車在路口裡要走的路線（直行一條、每個轉彎各一條），兩兩比對會不會擦撞
function trfPaths(A, st) {
  const mk = (t, f, rel) => { const p = [], d = []; f((x, z, s) => { p.push([x, z]); d.push(s); }); return { A, t, p, d, rel, s0: st.s, c: new Map(), cb: new Map() }; }, run = (l, a, b, o, put) => { for (let s = a; ; s += 0.4) { const e = Math.min(s, b), q = trfAt(l, e); put(q[0], q[1], e - a + o); if (s >= b) break; } };
  st.path = mk(null, put => run(A, st.s, Math.min(A.len, st.out + 7), 0, put), st.out - st.s);
  st.turns.forEach(t => { t.path = mk(t, put => { run(A, st.s, t.sOut, 0, put); const o = t.sOut - st.s; t.pts.forEach(([x, z], i) => put(x, z, o + t.cum[i])); run(t.B, t.sIn, Math.min(t.B.len, Math.max(t.sIn, t.out) + 7), o + t.len, put); }, t.sOut - st.s + t.len + Math.max(0, t.out - t.sIn)); });
  const P = (st.thru ? [st.path] : []).concat(st.turns.map(t => t.path)); st.turns.forEach(t => { t.div = P.length > 1 ? Math.max(...P.filter(p => p !== t.path).map(p => trfHit(p, t.path)[0])) - (t.sOut - st.s) : 0; });
}
function trfHit(P, Q, bus) {                                           // [Q 走到哪裡之後就不再擋到 P（沒有交會＝-1）, P 走到哪裡才會碰到]
  const M = bus ? P.cb : P.c; let e = M.get(Q); if (e) return e; const a = P.A, b = Q.A, same = a.ri === b.ri && a.dir === b.dir && a !== b && !P.t && !Q.t, side = a.ri === b.ri && a.dir === b.dir && P.t && Q.t && P.t.B.ri === Q.t.B.ri && P.t.B.dir === Q.t.B.dir, thr = a.bike && b.bike ? 0.6 : a.bike || b.bike ? (side ? 0.62 : 0.82) + (bus ? 0.4 : 0) : bus ? 1.4 : 1.2, near = (p, q) => Math.abs(p[0] - q[0]) < thr && Math.hypot(p[0] - q[0], p[1] - q[1]) < thr;
  const join = (P.t ? P.t.B : a) === (Q.t ? Q.t.B : b), pd = !join ? 1e9 : (P.t ? P.t.sOut - P.s0 + P.t.len : Q.t.sIn - P.s0) - 0.4; e = [-1, 0];   // 匯進同一條車道：進了車道之後是跟車，不用再算
  if (!same) { for (let i = Q.p.length - 1; i >= 0 && e[0] < 0; i--) if (P.p.some((p, k) => P.d[k] <= pd && near(p, Q.p[i]))) e[0] = Q.d[i]; if (e[0] >= 0) e[1] = P.d[Math.max(0, P.p.findIndex(p => Q.p.some(q => near(p, q))))]; }
  M.set(Q, e); return e;
}
const trfProg = o => (o.left ? o.bt.sOut - o.box.s + o.bt.len + o.s - o.bt.sIn : o.s - o.box.s);
function trfClash(P, st, o) {                                     // 路口裡還有沒有會擦撞的車；對方在我開到交會點之前就會走完的不算
  for (const c of st.q.occ) { if (c === o || c.bp.A === P.A) continue; const [e, f] = trfHit(P, c.bp, trfLen(c.k) > 4 || trfLen(o.k) > 4); if (e < 0) continue; const rest = e + 0.3 - trfProg(c) + trfLen(c.k) / 2; if (rest > 0 && !(c.v > 1.5 && rest < c.v * (Math.sqrt(o.v * o.v + 6.8 * Math.max(0, f - 0.4)) - o.v) / 3.4 * 0.7)) return true; } return false;
}
const trfPast = (c, q, sB) => (c.box && c.box.q === q) || c.s > sB;   // 已經過了停止線的才算前車；還在線前等紅燈的不算
const trfUse = (B, k) => trfH(B, k) * 2 + (B.bike ? 0.5 : 0.8);
function trfFits(B, q, sB, out, o) {                              // 過了路口到下一個停止線之間，全部擠緊後還塞不塞得下這一台
  let end = B.exit ? 1e9 : B.ut ? B.ut.sOut : B.len; for (const s of B.stops) if (s.s > out) { end = s.s; break; }
  const me = trfUse(B, o.k); let use = me + (q ? trfRes(q, B) : 0); for (const c of B.cars) if (c !== o && trfPast(c, q, sB) && c.s - c.h < end) use += trfUse(B, c.k); return use <= end - out || (use < me + 0.01 && end - out > 2);   // 公車比兩個路口的間隔還長時，前面全空就讓它過
}
function trfRoom(t, o, q) {                                       // 彎進去的地方有沒有空位；同一條車道可以一台接一台轉
  const s0 = t.sIn - t.len, sB = q ? t.sB : -99, h = trfH(t.B, o.k); if (!trfFits(t.B, q, sB, t.sIn, o)) return false;
  for (const c of t.B.cars) if (c !== o && trfPast(c, q, sB) && (c.s - c.h < s0 + h + 0.8 || (c.v < 0.5 && c.s - c.h < t.sIn))) return false; return true;
}
function trfGo(r, st, o, T) {
  const q = st.q, lt = q.sig ? lzLight(q, st.ri, T) : 2, left = o.go && o.go.left; if (lt === 0 || (lt === 1 && o.v < 2 && !left)) return false;
  if (!q.sig && q.w.some((w, i) => i !== st.g && w > 3 && w > (o.pw || 0))) return false;   // 沒號誌的路口：讓等比較久的那邊先走
  const P = o.go ? o.go.path : st.path, f = q.first; if (f && f.o !== o && f.o.aw > (o.aw || 0) && f.P.A !== P.A && trfHit(f.P, P)[0] >= 0) return false;   // 同一個綠燈裡等最久的先走
  if (trfClash(P, st, o)) { if (o.aw > 5 && (!q.nf || o.aw > q.nf.o.aw)) q.nf = { o, P }; if (!q.sig) q.nw[st.g] = Math.max(q.nw[st.g], o.pw || 0); return false; }
  if (!o.go) return trfFits(r, q, st.s, st.out, o);
  if (left && r.opp) { const sO = r.len - o.go.sA; if (r.opp.cars.some(c => !c.go && !c.tu && c.v > 0.6 && c.s > sO - 9 && c.s < sO + 2 && ((c.pl && c.pl.q === q) || (c.box && c.box.q === q)))) return false; } return trfRoom(o.go, o, q);
}
const trfBook = (m, B, o) => m.set(B, (m.get(B) || 0) + trfUse(B, o.k));
function trfMove(r, o, t) { r.cars.splice(r.cars.indexOf(o), 1); o.s = t.sIn - t.len + Math.max(0, o.s - t.sOut); o.tu = t; o.bt = t; o.left = true; o.on = t.B; o.h = trfH(t.B, o.k); o.i = 0; o.pl = o.go = null; r.tail = o; const C = t.B.cars; let i = 0; while (i < C.length && C[i].s > o.s && trfPast(C[i], o.box && o.box.q, t.sB || -99)) i++; C.splice(i, 0, o); }
function trafficStep(dt, T, me) {
  TRF.fr++; TRF.q.forEach(q => { q.w = q.nw; q.nw = [0, 0, 0]; q.first = q.nf; q.nf = null; q.inc = q.ninc; q.ninc = new Map(); });
  TRF.L.forEach(r => {
    let lead = null; const tp = o => o.bt.len + o.s - o.bt.sIn; if (r.tail && (r.tail.on !== r.tail.bt.B || tp(r.tail) - r.tail.h > (r.tail.bt.div === undefined ? 1.4 : Math.max(0.4, r.tail.bt.div)))) r.tail = null;
    for (const o of r.cars.slice()) {
      if (o.f === TRF.fr) { lead = o; continue; } o.f = TRF.fr; const h = o.h, g0 = r.bike ? 0.35 : 0.6; let v = r.v0 * o.vk; o.wait = false; if (o.tu) v = Math.min(v, 3.2); o.jam = (o.box || o.tu) && o.v === 0 && !o.hold ? (o.jam || 0) + dt : 0; if (lead) v = Math.min(v, Math.max(0, ((lead.tu && lead.box && !(o.box && o.box.q === lead.box.q) ? Math.max(lead.s - lead.h, lead.tu.sB + g0) : lead.s - lead.h) - o.s - h - g0) * 1.3));
      if (r.tail && r.tail !== o) { const t = r.tail.bt, p = t.sOut + tp(r.tail) - r.tail.h; if (o.s < t.sOut) v = Math.min(v, Math.max(0, (p - o.s - h - g0) * 1.3)); }
      if (!o.box) for (const st of r.stops) { const d = st.s - o.s - h; if (d < -0.4) continue; if (d > 14) break; if (o.pl !== st) { o.pl = st; o.go = trfPick(st, o); o.pw = o.aw = 0; }
        if (o.go) v = Math.min(v, 2.8 + Math.max(0, d) * 0.5); if (d > 6) break; if (trfGo(r, st, o, T)) { if (d < 0.35 + o.v * o.v / 16) { o.box = st; o.left = false; o.bp = o.go ? o.go.path : st.path; st.q.occ.push(o); if (o.go) { trfBook(st.q.inc, o.go.B, o); trfBook(st.q.ninc, o.go.B, o); } } else if (st.q.sig === false) v = Math.min(v, 2.4 + d * 0.5); } else { v = Math.min(v, Math.max(0, d * 1.25)); if (d < 0.8) { o.wait = true; if (!st.q.sig || lzLight(st.q, st.ri, T) === 2) { o.pw += dt; o.aw += dt; } if (o.pw > (o.go && o.go.left ? 2.5 : 6)) { o.pw = 0; o.go = trfPick(st, o, o.go); } } } break; }
      if (o.box && !o.tu && !o.go) for (const st of r.stops) if (st.q !== o.box.q && st.s > o.s) { v = Math.min(v, Math.sqrt(12 * Math.max(0, st.s - o.s - h - 0.4)) + 0.3); break; }   // 還沒離開上一個路口，先為下一個停止線減速
      if (r.ut) { const d = r.ut.sOut - o.s; if (d < 8) { v = Math.min(v, 1.6 + Math.max(0, d) * 0.5); if (!trfRoom(r.ut, o)) v = Math.min(v, Math.max(0, d - 0.3)); } }
      if (o.hold) v = 0; o.v += Math.max(-9 * dt, Math.min(3.4 * dt, v - o.v)); if (o.v < 0.02) o.v = 0; o.s += o.v * dt; if (o.tu && o.s >= o.tu.sIn) o.tu = null;
      if (o.box) { const b = o.box; if (o.go && o.pl === b && !o.tu) { trfBook(b.q.ninc, o.go.B, o); if (o.s >= o.go.sOut) trfMove(r, o, o.go); } else if (trfProg(o) - trfLen(o.k) / 2 > o.bp.rel || (!o.tu && r.stops.some(k => k !== b && k.q !== b.q && k.s > o.s && k.s - o.s - h < 0.5))) { b.q.occ.splice(b.q.occ.indexOf(o), 1); o.box = null; o.left = false; } }
      if (r.ut && o.s >= r.ut.sOut && o.on === r) trfMove(r, o, r.ut); else if (r.exit && o.s > r.len) { r.cars.splice(r.cars.indexOf(o), 1); TRF.pool.push([o, r.bike]); o.box = o.pl = o.go = null; continue; }
      const p = trfPos(o.on, o); o.x = p[0]; o.z = p[1]; o.ux = p[2]; o.uz = p[3];
      if (me) { const dx = p[0] - me.x, dz = p[1] - me.z, ah = -(dx * p[2] + dz * p[3]), la = -dx * -p[3] + -dz * p[2], blk = ah > -h && ah < h + 2.2 && Math.abs(la) < (r.bike ? 0.6 : 0.95); o.hold = blk; o.ht = blk ? (o.ht || 0) + dt : 0; if (o.ht > 1.6) o.st = la >= 0 ? -1.15 : 1.15; if (!blk && (ah < -h - 1 || ah > 9)) o.st = 0; } else { o.hold = false; o.st = 0; }   // 有人站在路上：先停，再慢慢繞過去
      o.sh = (o.sh || 0) + Math.max(-dt, Math.min(dt, (o.st || 0) - (o.sh || 0))); if (r.bike) { const w = r.w > 4.4 ? 0.18 : 0; if (lead && lead !== o && lead.s - o.s < 3) o.sd = -(lead.sd || 1); o.la = (o.la || 0) + Math.max(-dt * 0.6, Math.min(dt * 0.6, (o.sd || 1) * w - (o.la || 0))); } else if (o.h > 2) o.la = -0.12; if (o.on === r) lead = o;
    }
  });
  if (TRF.pool.length && TRF.entry.length) TRF.pool = TRF.pool.filter(([o, bike]) => { const E = TRF.entry.filter(r => r.bike === bike && (r.w > 4.4 || !/bus/.test(o.k)) && (!r.cars.length || r.cars[r.cars.length - 1].s > 7) && !(me && Math.hypot(r.P[0][0] - me.x, r.P[0][1] - me.z) < 45)); if (!E.length) return true; const r = E.reduce((a, b) => (trfDens(a) <= trfDens(b) ? a : b)); o.s = 0; o.v = 2; o.r = undefined; o.on = r; o.h = trfH(r, o.k); o.i = 0; o.tu = null; o.left = false; o.sh = 0; o.hold = false; r.cars.push(o); return false; });
}
function trfPos(r, o) { let p; if (o.tu && o.s < o.tu.sIn) { const t = o.tu, d = Math.max(0, t.len - (t.sIn - o.s)); let i = 0; while (i < 11 && t.cum[i + 1] < d) i++; const l = t.cum[i + 1] - t.cum[i] || 1, k = (d - t.cum[i]) / l, a = t.pts[i], b = t.pts[i + 1]; p = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, (b[0] - a[0]) / l, (b[1] - a[1]) / l]; } else p = trfAt(r, o.s, o); const e = (o.sh || 0) + (o.la || 0); if (e) { p[0] -= p[3] * e; p[1] += p[2] * e; } return p; }
if (typeof module !== 'undefined') module.exports = { TRF, trafficPlan, trafficStep, lzLight };
