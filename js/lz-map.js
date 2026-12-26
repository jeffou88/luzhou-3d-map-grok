'use strict';
// ===== 右上角：目前所在的路名＋小地圖（點路名那一條可以收合）=====
const MM = { open: true, t: 0, nt: 0, base: null, lab: null, name: '' };
// 站的地方叫什麼：馬路 → 路口 → 巷內 → 公園／水岸
function lzPlaceName(x, z) {
  const near = []; let lane = false, side = null, sd = 26;
  const chk = r => { let d = 1e9; for (let i = 0; i + 1 < r.pts.length; i++) { const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1], vx = bx - ax, vz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz || 1))); d = Math.min(d, Math.hypot(ax + vx * t - x, az + vz * t - z)); }
    if (r.lane) { if (d < r.w / 2 + 0.6) lane = true; return; } if (d < sd) { sd = d; side = r.name; } if (d < r.w / 2 + 2.2) near.push([d, r.name]); };
  LP.roads.forEach(chk); LP.ped.forEach(chk);
  const N = [...new Set(near.sort((a, b) => a[0] - b[0]).map(q => q[1]))]; if (N.length > 1) return `${N[0]}・${N[1]}口`; if (N.length) return N[0];
  const g = lpAt(x, z); if (LP.greens.some(q => Math.hypot(q.x - x, q.z - z) < q.r)) return side ? `${side}旁公園` : '社區公園'; if (LP.canalC.some(p => Math.hypot(p[0] - x, p[1] - z) < 24)) return '微風運河'; if (g === 5) return '淡水河'; if (side) return side + (lane ? '巷內' : '旁'); return g === 4 ? '河濱綠地' : '蘆洲區';
}
function lzMapBase() {
  const W = LP.W, H = LP.H, cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.width = W; cv.height = H; const im = g.createImageData(W, H), P = [[236, 230, 218], [255, 255, 255], [222, 216, 204], [211, 199, 182], [184, 217, 160], [150, 200, 232], [243, 223, 176], [224, 138, 106]]; let c = 0;
  for (let i = 0; i < W * H; i++) { if (LP.G[i] < 8) c = LP.G[i]; const p = P[c]; im.data[i * 4] = p[0]; im.data[i * 4 + 1] = p[1]; im.data[i * 4 + 2] = p[2]; im.data[i * 4 + 3] = 255; } g.putImageData(im, 0, 0); MM.base = cv;
  MM.lab = []; LP.roads.concat(LP.ped).forEach(r => { if (r.lane) return; let acc = 34; lzWalkLine(r.pts, (ax, az, ux, uz, l) => { for (let t = 0; t < l; t += 2) { acc += 2; if (acc < 62 && !(r.pts.length === 2 && t > l / 2 && acc > 10)) continue; const x = ax + ux * t, z = az + uz * t; if (MM.lab.some(q => Math.hypot(q[0] - x, q[1] - z) < 16)) continue; let a = Math.atan2(uz, ux); if (a > Math.PI / 2) a -= Math.PI; if (a < -Math.PI / 2) a += Math.PI; MM.lab.push([x, z, a, r.name]); acc = 0; } }); });
}
function lzMapDraw() {
  const cv = document.getElementById('lz-map-cv'), D = Math.min(2, devicePixelRatio || 1), S0 = cv.clientWidth; if (!S0) return; if (!MM.base) lzMapBase(); if (cv.width !== Math.round(S0 * D)) cv.width = cv.height = Math.round(S0 * D);
  const g = cv.getContext('2d'), p = POV.cam.position, span = Math.min(560, 120 + Math.max(0, p.y - 2) * 2.4), k = S0 / span, X = x => (x - p.x) * k + S0 / 2, Y = z => (z - p.z) * k + S0 / 2; g.setTransform(D, 0, 0, D, 0, 0); g.fillStyle = '#ece6da'; g.fillRect(0, 0, S0, S0); g.drawImage(MM.base, X(LP.x0), Y(LP.z0), (LP.x1 - LP.x0) * k, (LP.z1 - LP.z0) * k);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; const far = span > 330;
  g.font = '700 10px "Noto Sans TC","Microsoft JhengHei",sans-serif'; const put = []; if (!far) MM.lab.forEach(([x, z, a, n]) => { const u = X(x), v = Y(z); if (u < -30 || v < -30 || u > S0 + 30 || v > S0 + 30 || put.some(q => Math.hypot(q[0] - u, q[1] - v) < (q[2] === n ? 80 : 30))) return; put.push([u, v, n]); g.save(); g.translate(u, v); g.rotate(a); g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeText(n, 0, 0); g.fillStyle = '#3c4a5c'; g.fillText(n, 0, 0); g.restore(); });
  LZ.spots.forEach(s => { const u = X(s.x), v = Y(s.z); if (u < 4 || v < 4 || u > S0 - 4 || v > S0 - 4) return; const R = far ? 4 : 8, soy = s.category === 'soy'; g.beginPath(); g.arc(u, v, R, 0, 7); g.fillStyle = soy ? '#231a15' : '#c0392b'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = soy ? '#e8c47a' : '#fff'; g.stroke(); if (!far) { g.font = '10px sans-serif'; g.fillText(s.icon || '•', u, v + 0.5); } });
  g.save(); g.translate(S0 / 2, S0 / 2); g.rotate(-POV.yaw); g.beginPath(); g.moveTo(0, -10); g.lineTo(7, 8); g.lineTo(0, 4); g.lineTo(-7, 8); g.closePath(); g.fillStyle = '#1f7ae0'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); g.fill(); g.restore();
  g.font = '800 11px sans-serif'; g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeText('北', S0 / 2, 9); g.fillStyle = '#c0392b'; g.fillText('北', S0 / 2, 9);
}
function lzMapFrame(T) {
  if (!LP.G || !POV.cam) return; const p = POV.cam.position;
  if (T - MM.nt > 0.3) { MM.nt = T; const n = lzPlaceName(p.x, p.z); if (n !== MM.name) { MM.name = n; document.getElementById('lz-road').textContent = n; } }
  if (MM.open && T - MM.t > 0.1) { MM.t = T; lzMapDraw(); }
}
function lzMapToggle(on) { MM.open = on; MM.t = 0; document.getElementById('lz-map').classList.toggle('closed', !on); const b = document.getElementById('lz-map-btn'); b.setAttribute('aria-expanded', on); document.getElementById('lz-map-st').textContent = on ? '收起地圖 ▴' : '小地圖 ▾'; try { localStorage.setItem('lzMap', on ? '1' : '0'); } catch (e) { /* 無痕模式存不了就算了 */ } }
{ const narrow = window.innerWidth <= 640; let on = !narrow; try { const saved = localStorage.getItem('lzMap'); if (saved !== null) on = saved === '1'; } catch (e) { /* 同上 */ } lzMapToggle(on); document.getElementById('lz-map-btn').onclick = e => { e.currentTarget.blur(); lzMapToggle(!MM.open); }; }
