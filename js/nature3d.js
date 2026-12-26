'use strict';
// ===== 3D 自然：整張地圖的樹（楓樹、櫸木、銀杏、樟樹）與池裡的錦鯉 =====
// 樹：樹幹與枝條是一節節的錐形圓柱，樹冠是一片片貼著葉子圖的小板子（一張圖裡一小叢葉），全部收成幾個 InstancedMesh；
// 錦鯉：有身形的魚（頭圓、尾柄細），身上畫紅白／大正三色／昭和／黃金等花紋，游的時候身體左右擺、尾鰭跟著甩。
// 只動 3D 走路視角，2D 地圖照舊。

const NAT = { trees: [], koi: [] };
const NAT_SUN = (() => { const l = Math.hypot(6, 12, 9); return { x: 6 / l, y: 12 / l, z: 9 / l }; })();   // 太陽方向（不用 THREE：3D 引擎要進 3D 視角才載入）
function natRand(a, b, c) { let s = (Math.floor(hash3(a, b, c) * 2147483000) % 2147483646) + 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

// ---------- 葉子貼圖（透明底；顏色淡，靠每片板子的顏色染成紅葉、黃葉或綠葉）----------
function natMapleLeaf(c, x, y, r, rot, tone) {   // 一片雞爪槭的葉：七個尖尖的裂片＋葉柄
  c.save(); c.translate(x, y); c.rotate(rot);
  c.fillStyle = `rgb(${tone},${Math.round(tone * 0.97)},${Math.round(tone * 0.93)})`;
  c.beginPath();
  const N = 7;
  for (let i = 0; i <= N * 2; i++) {
    const ang = -Math.PI * 1.36 + (i / (N * 2)) * Math.PI * 1.72;   // 裂片只張開約 310 度，下面留給葉柄
    const rr = i % 2 === 0 ? r * (i === N ? 1 : 0.78 + 0.18 * Math.sin(i)) : r * 0.34;
    const px = Math.cos(ang) * rr, py = Math.sin(ang) * rr;
    if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
  }
  c.closePath(); c.fill();
  c.strokeStyle = `rgba(90,60,50,.35)`; c.lineWidth = 0.8;
  for (let i = 0; i <= N; i++) { const ang = -Math.PI * 1.36 + (i * 2 / (N * 2)) * Math.PI * 1.72; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(ang) * r * 0.75, Math.sin(ang) * r * 0.75); c.stroke(); }
  c.strokeStyle = `rgba(120,70,50,.8)`; c.lineWidth = 1.2; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, r * 0.9); c.stroke();
  c.restore();
}
function natMapleTex(c, w, h) {
  c.clearRect(0, 0, w, h);
  const R = natRand(3, 1, 4);
  for (let i = 0; i < 64; i++) {
    const a = R() * Math.PI * 2, d = Math.sqrt(R()) * 52;
    natMapleLeaf(c, 64 + Math.cos(a) * d, 64 + Math.sin(a) * d * 0.9, 6 + R() * 4, R() * Math.PI * 2, Math.round(165 + R() * 90));
  }
}
function natFallTex(c, w, h) {    // 地上的落葉：淡淡的、圓一點的葉片，平貼地面
  c.clearRect(0, 0, w, h);
  const R = natRand(6, 3, 9);
  for (let i = 0; i < 20; i++) {
    const x = 8 + R() * 112, y = 8 + R() * 112, r = 4 + R() * 2.5, t = Math.round(200 + R() * 50);
    c.save(); c.translate(x, y); c.rotate(R() * 6.28);
    c.fillStyle = `rgb(${t},${Math.round(t * 0.96)},${Math.round(t * 0.92)})`; c.beginPath();
    for (let k = 0; k <= 30; k++) { const a = k / 30 * 6.28, rr = r * (0.82 + 0.18 * Math.cos(a * 5)); c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    c.fill(); c.restore();
  }
}
function natBroadTex(c, w, h) {   // 櫸木／樟樹：細細的枝上一片片卵形葉，前後兩層深淺
  c.clearRect(0, 0, w, h);
  const R = natRand(5, 9, 2);
  c.strokeStyle = 'rgba(110,95,70,.9)'; c.lineWidth = 1.5;
  for (let k = 0; k < 5; k++) { c.beginPath(); c.moveTo(64, 64); c.lineTo(64 + Math.cos(k * 1.3) * 50, 64 + Math.sin(k * 1.3) * 50); c.stroke(); }
  for (let i = 0; i < 110; i++) {
    const a = R() * Math.PI * 2, d = Math.sqrt(R()) * 54, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d;
    const L = 6 + R() * 5, W = L * (0.38 + R() * 0.12), t = Math.round(150 + R() * 105);
    c.save(); c.translate(x, y); c.rotate(a + (R() - 0.5) * 1.2);
    c.fillStyle = `rgb(${Math.round(t * 0.92)},${t},${Math.round(t * 0.86)})`;
    c.beginPath(); c.moveTo(-L / 2, 0); c.quadraticCurveTo(0, -W, L / 2, 0); c.quadraticCurveTo(0, W, -L / 2, 0); c.fill();
    c.strokeStyle = 'rgba(255,255,240,.35)'; c.lineWidth = 0.7; c.beginPath(); c.moveTo(-L / 2, 0); c.lineTo(L / 2, 0); c.stroke();
    c.restore();
  }
}
function natGinkgoTex(c, w, h) {  // 銀杏：一把把扇形的葉
  c.clearRect(0, 0, w, h);
  const R = natRand(8, 2, 6);
  for (let i = 0; i < 80; i++) {
    const a = R() * Math.PI * 2, d = Math.sqrt(R()) * 54, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d;
    const r = 5 + R() * 4, t = Math.round(175 + R() * 80), rot = R() * Math.PI * 2;
    c.save(); c.translate(x, y); c.rotate(rot);
    c.fillStyle = `rgb(${t},${Math.round(t * 0.96)},${Math.round(t * 0.82)})`;
    c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, r, -Math.PI * 0.85, -Math.PI * 0.15); c.closePath(); c.fill();
    c.fillStyle = 'rgba(0,0,0,.12)'; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(-Math.PI / 2) * r, Math.sin(-Math.PI / 2) * r); c.lineTo(Math.cos(-Math.PI * 0.45) * r, Math.sin(-Math.PI * 0.45) * r); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(110,90,40,.8)'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, r * 0.7); c.stroke();
    c.restore();
  }
}
function natBarkTex(c, w, h) {    // 樹皮：直向細裂紋與淡斑（細一點，近看不會一格一格）
  c.fillStyle = '#d4cec4'; c.fillRect(0, 0, w, h);
  const R = natRand(4, 4, 4);
  for (let i = 0; i < 26; i++) { c.fillStyle = `rgba(255,250,240,${0.08 + R() * 0.12})`; c.beginPath(); c.ellipse(R() * w, R() * h, 3 + R() * 6, 5 + R() * 12, 0, 0, 6.28); c.fill(); }
  c.lineCap = 'round';
  for (let i = 0; i < 70; i++) {
    let x = R() * w, y = R() * h; c.strokeStyle = `rgba(55,42,34,${0.18 + R() * 0.32})`; c.lineWidth = 0.6 + R() * 1.1; c.beginPath(); c.moveTo(x, y);
    for (let k = 0; k < 4; k++) { x += (R() - 0.5) * 3; y += 4 + R() * 8; c.lineTo(x, y); }
    c.stroke();
  }
}
function natShadowTex(c, w, h) {  // 樹下的影子：中間深、往外淡掉
  c.clearRect(0, 0, w, h);
  const gr = c.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
  gr.addColorStop(0, 'rgba(20,35,15,.34)'); gr.addColorStop(0.55, 'rgba(20,35,15,.18)'); gr.addColorStop(1, 'rgba(20,35,15,0)');
  c.fillStyle = gr; c.fillRect(0, 0, w, h);
}

// ---------- 樹種 ----------
// maple：雞爪槭，低處就分成幾根彎彎的枝，樹冠是一層層的傘；色盤沿用 2D 像素楓樹（PIX_MAPLE）上半／下半
// keyaki：櫸木，掃帚形往上開；ginkgo：銀杏，主幹直到頂、樹冠下寬上窄；kusu：樟樹，圓滾滾很密
const NAT_WARM = ['#f08a3a', '#f6b041', '#f7cd52'];   // 楓樹裡穿插的橘、橘黃、黃
const NAT_GREEN = { keyaki: ['#4f8a3a', '#6aa548', '#88bd5c'], kusu: ['#3d6e34', '#4f8540', '#6a9c50'], ginkgo: ['#d99a1c', '#ecbc38', '#f6d866'] };
function natureTree3(b) {
  const tx = b.tx + 0.5, tz = b.ty + 0.5, s = Math.max(0.55, b.tree);
  let kind;
  if (b.sp) return { x: tx, z: tz, s, kind: b.sp };
  if (b.maple !== undefined) kind = 'maple';
  else { const v = Math.abs(Math.round(b.tx * 7 + b.ty * 13)) % 3; kind = v === 1 ? 'ginkgo' : v === 2 ? 'kusu' : 'keyaki'; }
  if (b.ty > 51 && b.ty < 52 && b.maple === undefined) kind = 'keyaki';   // 南邊整排行道樹統一種櫸木
  return { x: tx, z: tz, s, kind, pal: b.maple };
}

function natGinkgoW(f) { const c = 0.45, k = f < c ? (c - f) / c : (f - c) / (1 - c); return Math.max(0.14, Math.sqrt(Math.max(0, 1 - k * k))); }   // 銀杏樹冠在高度 f（0 底～1 頂）的半徑比例
function natGrowTree(t, out) {   // out.br：枝段 [x,y,z, dx,dy,dz, len, r, col]；out.lf：葉片 [x,y,z, nx,ny,nz, size, tree, f]
  const R = natRand(t.x * 3.1, t.z * 1.7, 11), s = t.s, V = THREE.Vector3;
  const P = {
    maple: { H: 3.9 * s + 0.6, R: 1.85 * s + 0.3, fork: 0.22, limbs: 4 + Math.floor(R() * 2), up: 0.62, gnarl: 0.35, cards: 380, card: 0.46, bark: '#5e534d', depth: 3 },
    keyaki: { H: 5.8 * s + 0.6, R: 1.8 * s + 0.2, fork: 0.3, limbs: 5, up: 0.66, gnarl: 0.1, cards: 360, card: 0.62, bark: '#8b857a', depth: 3 },
    kusu: { H: 4.8 * s + 0.6, R: 2.0 * s + 0.2, fork: 0.3, limbs: 4, up: 0.5, gnarl: 0.18, cards: 430, card: 0.66, bark: '#6b5a4a', depth: 3 },
    ginkgo: { H: 5.7 * s + 0.7, R: 1.4 * s + 0.3, fork: 0.84, limbs: 0, up: 1, gnarl: 0.04, cards: 440, card: 0.55, bark: '#7d6d5c', depth: 1 },
  }[t.kind];
  t.H = P.H; t.R = P.R;
  const b0 = out.br.length;
  // 樹冠外形（中心到殼的距離＝1）
  const yb = t.kind === 'ginkgo' ? Math.max(1.5, P.H * 0.2) : 0;
  const cy = t.kind === 'maple' ? P.H * 0.68 : t.kind === 'ginkgo' ? yb + (P.H - yb) * 0.45 : P.H * 0.64;
  const ry = t.kind === 'maple' ? P.H * 0.36 : t.kind === 'ginkgo' ? P.H * 0.42 : P.H * 0.38;
  const shell = (x, y, z) => {
    const dx = x - t.x, dz = z - t.z, dy = y - cy;
    if (t.kind === 'ginkgo') {   // 銀杏：圓潤的蛋形樹冠（12/18 依使用者意見由尖圓錐改圓），下半最寬、頂端圓圓收起
      const f = (y - yb) / (P.H - yb); if (f < 0 || f > 1) return 2;
      return Math.hypot(dx, dz) / (P.R * natGinkgoW(f));
    }
    if (t.kind === 'maple' && dy < 0) return Math.hypot(dx / P.R, dz / P.R, dy / (ry * 0.55));   // 楓樹下面比較平
    if (t.kind === 'keyaki') return Math.hypot(dx / (P.R * (0.75 + 0.25 * Math.max(0, Math.min(1, (dy + ry) / (2 * ry))) * 1.3)), dz / (P.R * (0.75 + 0.33 * Math.max(0, Math.min(1, (dy + ry) / (2 * ry))))), dy / ry);
    return Math.hypot(dx / P.R, dz / P.R, dy / ry);
  };
  const seg = (a, d, len, r, trunk) => { out.br.push([a.x, a.y, a.z, d.x, d.y, d.z, len, r, P.bark, !!trunk]); return a.clone().addScaledVector(d, len); };
  const bend = (d, g) => d.add(new V((R() - 0.5) * g, (R() - 0.3) * g * 0.6, (R() - 0.5) * g)).normalize();
  const tips = [];
  const r0 = (t.kind === 'maple' ? 0.13 : 0.16) * s + 0.05;
  let p = new V(t.x, 0, t.z), d = new V((R() - 0.5) * 0.12, 1, (R() - 0.5) * 0.12).normalize(), r = r0;
  p = seg(p, new V(0, 1, 0), 0.32, r * 1.35);
  const trunkH = P.H * P.fork, nT = t.kind === 'ginkgo' ? 9 : 2;
  for (let i = 0; i < nT; i++) {
    p = seg(p, d, trunkH / nT, r, true); r *= 0.91; bend(d, P.gnarl * 0.6);
    if (t.kind === 'ginkgo' && p.y > yb - 0.3) {   // 銀杏：主幹一路往上，每節一圈短短往上翹的側枝，長度跟著圓錐
      const f = (p.y - yb) / (P.H - yb), L = P.R * natGinkgoW(Math.max(0, Math.min(1, f))) * 0.92, base = R() * 6.28;
      for (let j = 0; j < 3; j++) {
        const a = base + j * 2.09, dd = new V(Math.cos(a), 0.55, Math.sin(a)).normalize();
        const e = seg(p, dd, L, Math.min(r * 0.3, 0.05 * s + 0.012)); tips.push([e, dd, 2]);
      }
    }
  }
  if (t.kind === 'ginkgo') tips.push([p, d.clone(), 2]);
  const grow = (a, dir, len, rr, depth) => {
    const dd = dir.clone();
    let q = a;
    for (let i = 0; i < 2; i++) {
      const nq = q.clone().addScaledVector(dd, len / 2);
      if ((nq.y < cy ? Math.hypot(nq.x - t.x, nq.z - t.z) / P.R : shell(nq.x, nq.y, nq.z)) > 0.82) {   // 枝不准穿出樹冠：碰到殼就停在裡面
        const k = len / 2 * 0.4; q = seg(q, dd, k, rr); tips.push([q, dd, P.depth]); return;
      }
      q = seg(q, dd, len / 2, rr); rr *= 0.8; bend(dd, P.gnarl);
    }
    if (depth >= P.depth) { tips.push([q, dd, depth]); return; }
    const kids = depth === 1 ? 3 : 2;
    for (let k = 0; k < kids; k++) {
      const ang = (k - (kids - 1) / 2) * 0.9 + (R() - 0.5) * 0.4;
      const nd = dd.clone().applyAxisAngle(new V(0, 1, 0), ang * 0.8).add(new V(0, P.up * 0.35 + (R() - 0.4) * 0.3, 0)).normalize();
      grow(q, nd, len * (0.62 + R() * 0.15), rr * 0.75, depth + 1);
      if (k === 0) tips.push([q, dd, depth]);
    }
  };
  for (let i = 0; i < P.limbs; i++) {
    const a = (i / P.limbs) * 6.28 + R() * 0.7, o2 = 1 - P.up;
    const dir = new V(Math.cos(a) * o2, P.up, Math.sin(a) * o2).normalize();
    const L = (t.kind === 'maple' ? P.R * 0.75 : P.H * 0.3) * (0.85 + R() * 0.3);
    grow(p.clone().addScaledVector(d, -r * 0.8), dir, L, r * 0.8, 1);
  }
  const leaf = (x, y, z, size, f) => {
    if (shell(x, y, z) > 1.12) return;
    const n = new V(x - t.x, (y - cy) * 0.6 + 0.5, z - t.z);
    if (n.lengthSq() < 1e-4) n.set(0, 1, 0);
    n.normalize().add(new V((R() - 0.5) * 0.55, (R() - 0.2) * 0.5, (R() - 0.5) * 0.55)).normalize();
    out.lf.push([x, y, z, n.x, n.y, n.z, size, t, f]);
  };
  // 細枝沿線也長葉
  out.br.slice(b0).forEach(([x, y, z, dx, dy, dz, len, r]) => {
    if (y < (t.kind === 'ginkgo' ? yb : P.H * 0.35) || (t.kind !== 'keyaki' && r > 0.07 * s + 0.02)) return;
    for (let u = 0.2; u < 1; u += 0.22) leaf(x + dx * len * u + (R() - 0.5) * 0.35, y + dy * len * u + (R() - 0.3) * 0.3, z + dz * len * u + (R() - 0.5) * 0.35, P.card * (0.75 + R() * 0.35), 0.72 + R() * 0.25);
  });
  tips.forEach(([q, dd, dep]) => {
    const k = dep >= P.depth ? 5 : 2;
    for (let i = 0; i < k; i++) leaf(q.x + (R() - 0.5) * 0.6, q.y + (R() - 0.2) * 0.45, q.z + (R() - 0.5) * 0.6, P.card * (0.8 + R() * 0.4), 0.88 + R() * 0.15);
  });
  // 樹冠底面一層暗葉，從下面往上看才不會空空的
  const yBot = t.kind === 'ginkgo' ? yb + 0.2 : t.kind === 'maple' ? cy - ry * 0.5 : cy - ry * 0.8;
  for (let i = 0; i < P.cards * 0.18; i++) {
    const a = R() * 6.28, rr = Math.sqrt(R()) * P.R * (t.kind === 'ginkgo' ? 0.9 : 0.85), x = t.x + Math.cos(a) * rr, z = t.z + Math.sin(a) * rr;
    if (shell(x, yBot + 0.15, z) > 1.05) continue;
    out.lf.push([x, yBot + R() * 0.3, z, (R() - 0.5) * 0.4, -1, (R() - 0.5) * 0.4, P.card * (0.9 + R() * 0.3), t, 0.42 + R() * 0.12]);
  }
  // 殼上補滿：亂數點投到殼上，往內縮一點，靠外的亮、靠內的暗
  const ylo = t.kind === 'ginkgo' ? yb : P.H * (t.kind === 'maple' ? 0.36 : 0.42);
  for (let i = 0, tries = 0; i < P.cards && tries < P.cards * 10; tries++) {
    const x0 = t.x + (R() * 2 - 1) * P.R * 1.3, z0 = t.z + (R() * 2 - 1) * P.R * 1.3, y0 = ylo + R() * (P.H - ylo);
    const dn = shell(x0, y0, z0);
    if (dn > 1 || dn < (t.kind === 'kusu' ? 0.45 : 0.62)) continue;
    let y = y0;
    if (t.kind === 'maple' && R() < 0.3) y -= 0.2 + R() * 0.25;   // 楓樹的葉一層層往下垂
    leaf(x0, y, z0, P.card * (0.8 + R() * 0.45), Math.min(1.08, 0.5 + 0.58 * dn));
    i++;
  }
}

function natureTreesFlush(g) {
  if (!NAT.trees.length) return;
  const out = { br: [], lf: [] };
  NAT.trees.forEach(t => natGrowTree(t, out));
  const Q = new THREE.Quaternion(), V = new THREE.Vector3(), Sc = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), M = new THREE.Matrix4(), C = new THREE.Color(), C2 = new THREE.Color();
  // 枝幹
  const bark = jpMat('natbark', 64, 128, natBarkTex, 2, 3);
  [[0.74, false], [0.91, true]].forEach(([top, trunk]) => {   // 枝：收得快；主幹：一節節慢慢收，接縫不會一格一格
    const list = out.br.filter(b => b[9] === trunk); if (!list.length) return;
    const bgeo = new THREE.CylinderGeometry(top, 1, 1, 8, 1, false); bgeo.translate(0, 0.5, 0);
    const bim = new THREE.InstancedMesh(bgeo, bark, list.length);
    list.forEach(([x, y, z, dx, dy, dz, len, r, col], i) => {
      Q.setFromUnitVectors(UP, V.set(dx, dy, dz).normalize());
      M.compose(V.set(x, y, z), Q, Sc.set(r, len + r * 0.12, r)); bim.setMatrixAt(i, M);
      bim.setColorAt(i, C.set(col).offsetHSL(0, 0, (hash3(Math.round(x * 4), Math.round(z * 4), 2) - 0.5) * 0.05));
    });
    bim.frustumCulled = false; g.add(bim);
  });
  // 葉片：依貼圖分三組
  const groups = { maple: [], broad: [], ginkgo: [] };
  out.lf.forEach(l => { const t = l[7]; (t.kind === 'maple' ? groups.maple : t.kind === 'ginkgo' ? groups.ginkgo : groups.broad).push(l); });
  const lgeo = new THREE.PlaneGeometry(1, 1);
  const texOf = { maple: natMapleTex, broad: natBroadTex, ginkgo: natGinkgoTex };
  Object.entries(groups).forEach(([key, list]) => {
    if (!list.length) return;
    const m = jpMat('natleaf_' + key, 128, 128, texOf[key], 1, 1, { side: THREE.DoubleSide, alphaTest: 0.5, alphaToCoverage: true });
    const cap = POV.renderer && POV.renderer.capabilities; if (cap && cap.getMaxAnisotropy) m.map.anisotropy = Math.min(8, cap.getMaxAnisotropy());
    const im = new THREE.InstancedMesh(lgeo, m, list.length * 2);
    const qz = new THREE.Quaternion(), qx = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
    list.forEach(([x, y, z, nx, ny, nz, size, t, f], i0) => {
      Q.setFromUnitVectors(Z, V.set(nx, ny, nz)); qz.setFromAxisAngle(Z, hash3(x * 5, y * 7, z * 3) * 6.28); Q.multiply(qz);
      M.compose(V.set(x, y, z), Q, Sc.set(size, size, size)); im.setMatrixAt(i0 * 2, M);
      Q.multiply(qx); M.compose(V.set(x, y, z), Q, Sc.set(size * 0.85, size * 0.85, size)); im.setMatrixAt(i0 * 2 + 1, M);   // 再插一片垂直的，側看才不會變一條線
      const i = i0 * 2;
      const hf = Math.max(0, Math.min(1, y / t.H));                       // 高度比例
      const sun = Math.max(0, nx * NAT_SUN.x + ny * NAT_SUN.y + nz * NAT_SUN.z);
      const lit = Math.min(1.12, f * (0.82 + 0.18 * sun) * (0.9 + 0.15 * hf));
      if (t.kind === 'maple') {                                             // 上半用 top 色盤、下半漸層到 bottom
        const P = PIX_MAPLE[t.pal % PIX_MAPLE.length], j = 2 + Math.floor(hash3(x, z, 3) * 2.99);
        C.set(P.top[Math.min(4, j)]); C2.set(P.bottom[Math.min(4, j)]); C.lerp(C2, Math.max(0, 1 - hf * 1.3));
        const hv = hash3(x * 2, y * 3, z * 5 + 7);                          // 紅葉裡夾一些橘、黃的葉叢
        const red = t.pal % PIX_MAPLE.length !== 1 && t.pal < 4; if (red && hv < 0.22) C.set(NAT_WARM[Math.floor(hv / 0.22 * 2.99)]);
        else if (red && hv > 0.86) C.set('#e2403a');   // 也留幾叢亮紅，保住楓紅
      } else {
        const pal = NAT_GREEN[t.kind], j = Math.floor(hash3(x * 3, z, y) * 2.99);
        C.set(pal[j]);
        if (t.kind === 'keyaki' && hash3(x, y * 2, 9) < 0.12) C.set('#a8913c');   // 櫸木秋天偶爾一叢轉黃
      }
      if (t.kind === 'maple' || t.kind === 'ginkgo') C.offsetHSL(0, 0.12, 0.04);
      C.multiplyScalar((t.kind === 'maple' ? Math.max(0.86, lit) : lit) * 1.08); im.setColorAt(i, C); im.setColorAt(i + 1, C.multiplyScalar(0.94));   // 楓葉在樹冠裡面也不要暗到發黑
    });
    im.frustumCulled = false; g.add(im);
  });
  // 樹下：影子，楓樹與銀杏下再鋪一圈落葉
  const sh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: canvasTex(64, 64, natShadowTex), transparent: true, depthWrite: false }), NAT.trees.length);
  NAT.trees.forEach((t, i) => {
    Q.setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
    M.compose(V.set(t.x + 0.35, 0.011 + i * 0.00002, t.z + 0.45), Q, Sc.set(t.R * 2.3, t.R * 2.1, 1)); sh.setMatrixAt(i, M);
  });
  sh.renderOrder = -1; g.add(sh);
  const fallen = NAT.trees.filter(t => t.kind === 'maple' || t.kind === 'ginkgo');
  if (fallen.length) {
    const per = 26, fm = jpMat('natleaf_fall', 128, 128, natFallTex, 1, 1, { side: THREE.DoubleSide, alphaTest: 0.5 });
    const gm = jpMat('natleaf_gfall', 128, 128, natGinkgoTex, 1, 1, { side: THREE.DoubleSide, alphaTest: 0.5 });
    [[fallen.filter(t => t.kind === 'maple'), fm], [fallen.filter(t => t.kind === 'ginkgo'), gm]].forEach(([list, m]) => {
      if (!list.length) return;
      const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), m, list.length * per);
      let n = 0;
      list.forEach(t => {
        const R = natRand(t.x, t.z, 31);
        for (let k = 0; k < per; k++) {
          const a = R() * 6.28, d = Math.pow(R(), 0.7) * t.R * 1.15, x = t.x + Math.cos(a) * d, z = t.z + Math.sin(a) * d;
          Q.setFromEuler(new THREE.Euler(-Math.PI / 2, 0, R() * 6.28, 'XYZ'));
          M.compose(V.set(x, 0.013 + (k % 7) * 0.0012, z), Q, Sc.set(0.55 + R() * 0.2, 0.55 + R() * 0.2, 1)); im.setMatrixAt(n, M);
          if (t.kind === 'maple') { const P = PIX_MAPLE[t.pal % PIX_MAPLE.length]; C.set(P.bottom[1 + Math.floor(R() * 3)]); }
          else C.set(NAT_GREEN.ginkgo[Math.floor(R() * 3)]);
          C.multiplyScalar(0.88 + R() * 0.12); im.setColorAt(n, C); n++;
        }
      });
      im.frustumCulled = false; g.add(im);
    });
  }
  NAT.trees = [];
}

// ---------- 錦鯉 ----------
// 花紋貼圖 128×64：u＝魚身長度（0 尾 → 1 頭）、v＝繞身體一圈（0.5＝背脊、兩邊往下到腹部）
const KOI_KINDS = [
  { base: '#f6f1e8', red: '#d8321f', black: null },      // 紅白
  { base: '#f6f1e8', red: '#e0401f', black: '#1c1a1a' }, // 大正三色
  { base: '#1e1c1c', red: '#d93a20', black: null, white: '#f4efe6' }, // 昭和三色
  { base: '#e8a21c', metal: true },                     // 黃金
  { base: '#f0812a', metal: true },                     // 橙黃金
  { base: '#f6f1e8', red: '#d8321f', tancho: true },    // 丹頂
  { base: '#7f8fa6', asagi: true },                     // 淺黃
  { base: '#a26a3a' },                                  // 茶鯉
];
function koiTex(kind, seed) {
  return canvasTex(128, 64, (c, w, h) => {
    const K = KOI_KINDS[kind], R = natRand(seed, kind, 3);
    c.fillStyle = K.base; c.fillRect(0, 0, w, h);
    const blob = (u, v, ru, rv, col) => {   // 背上左右對稱一塊斑（v 以 0.5 為中心）
      c.fillStyle = col; c.beginPath();
      for (let i = 0; i <= 24; i++) { const a = i / 24 * 6.28, wob = 1 + (R() - 0.5) * 0.35; c.lineTo((u + Math.cos(a) * ru * wob) * w, (0.5 + (v + Math.sin(a) * rv * wob)) * h); }
      c.fill();
    };
    if (K.red && !K.tancho) for (let i = 0; i < 3; i++) blob(0.25 + i * 0.22 + R() * 0.08, (R() - 0.5) * 0.08, 0.08 + R() * 0.05, 0.16 + R() * 0.08, K.red);
    if (K.red && !K.tancho && R() < 0.8) blob(0.86, 0, 0.07, 0.12, K.red);     // 頭頂
    if (K.tancho) blob(0.88, 0, 0.045, 0.07, K.red);                            // 丹頂：只有頭頂一個紅圓
    if (K.black) for (let i = 0; i < 5; i++) blob(0.2 + R() * 0.55, (R() - 0.5) * 0.3, 0.025 + R() * 0.02, 0.04 + R() * 0.03, K.black);
    if (K.white) for (let i = 0; i < 3; i++) blob(0.2 + R() * 0.6, (R() - 0.5) * 0.25, 0.06, 0.12, K.white);
    if (K.asagi) { c.fillStyle = '#e8763a'; c.fillRect(0, 0, w, h * 0.16); c.fillRect(0, h * 0.84, w, h * 0.16); for (let x = 4; x < w * 0.82; x += 6) for (let y = 14; y < 50; y += 6) { c.fillStyle = 'rgba(40,60,90,.35)'; c.fillRect(x, y, 4, 3); } }
    if (K.metal) { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,250,225,.16)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); }
    // 鱗片：淡淡的一格格
    c.strokeStyle = 'rgba(0,0,0,.07)'; c.lineWidth = 1;
    for (let x = 6; x < w * 0.82; x += 5) for (let y = 3; y < h; y += 5) { c.beginPath(); c.arc(x + ((y / 5) % 2) * 2.5, y, 2.6, -1.2, 1.2); c.stroke(); }
    // 眼睛（在頭兩側）
    c.fillStyle = '#121212'; [0.22, 0.78].forEach(v => { c.beginPath(); c.arc(w * 0.93, h * v, 1.8, 0, 6.28); c.fill(); });
  });
}
function koiBodyGeo(L) {           // 頭圓、背寬、尾柄細的魚身（沿 +x 是頭）
  const geo = new THREE.SphereGeometry(1, 22, 12);
  geo.rotateZ(-Math.PI / 2);       // 兩極改到 ±x
  const p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), t = (x + 1) / 2, c = Math.sqrt(Math.max(1e-6, 1 - x * x));
    const prof = t < 0.62 ? 0.16 + 0.84 * Math.pow(Math.sin(t / 0.62 * Math.PI / 2), 1.3) : Math.sqrt(Math.max(0, 1 - Math.pow((t - 0.62) / 0.38, 2.2)));
    const ny = y / c, nz = z / c;
    p.setXYZ(i, x * L / 2, ny * prof * L * 0.11 * (ny > 0 ? 1 : 0.9), nz * prof * L * 0.115);
    uv.setXY(i, t, 0.5 + Math.atan2(nz, ny) / (Math.PI * 2));
  }
  geo.computeVertexNormals();
  geo.userData.base = Float32Array.from(p.array);
  return geo;
}
function koiFinShape(kind) {       // 尾鰭（兩片長長的鰭、中間凹）、胸鰭（圓扇）
  const s = new THREE.Shape();
  if (kind === 'tail') { s.moveTo(0, 0); s.quadraticCurveTo(-0.5, 0.3, -1, 0.55); s.quadraticCurveTo(-0.75, 0.1, -0.8, 0); s.quadraticCurveTo(-0.75, -0.1, -1, -0.55); s.quadraticCurveTo(-0.5, -0.3, 0, 0); }
  else { s.moveTo(0, 0); s.quadraticCurveTo(-0.2, 0.9, -0.9, 0.75); s.quadraticCurveTo(-0.7, 0.2, 0, 0); }
  return new THREE.ShapeGeometry(s, 8);
}
// 把幾片鰭併成一個模型；第一片是尾鰭，記下原本的位置給 natureKoiFrame 擺動用
function koiFins(L) {
  const P = [], N = [], X = [], v = new THREE.Vector3(), nm = new THREE.Matrix3(); let n0 = 0;
  L.forEach(([g, m], j) => { const p = g.attributes.position, q = g.attributes.normal, s = P.length / 3; nm.getNormalMatrix(m); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); P.push(v.x, v.y, v.z); v.fromBufferAttribute(q, i).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z); } const ix = g.index.array, f = m.determinant() < 0; for (let i = 0; i < ix.length; i += 3) X.push(s + ix[i], s + ix[i + (f ? 2 : 1)], s + ix[i + (f ? 1 : 2)]); if (!j) n0 = p.count; });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(X);
  g.userData.base = P.slice(0, n0 * 3); g.userData.n = n0; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Math.max(...P.map(Math.abs)) * 2.2); return g;
}
// 一池錦鯉：area＝{ inside(x,z) 在池裡、cx, cz, ax, az 游動範圍半徑 }，y＝游的深度
function natureKoiPond(g, area, n, y, L, seed) {
  const tailG = koiFinShape('tail'), pecG = koiFinShape('pec');
  for (let i = 0; i < n; i++) {
    const R = natRand(seed, i, 5), kind = (i + seed) % KOI_KINDS.length, len = L * (0.8 + R() * 0.4);
    const K = KOI_KINDS[kind], finCol = K.metal ? K.base : K.asagi ? '#f09060' : K.base === '#1e1c1c' ? '#3a3434' : '#f8f2ea';
    const f = new THREE.Group(); f.userData.dyn = true;   // 會游的：合併靜態場景時不能把牠固定住
    const geo = koiBodyGeo(len), body = new THREE.Mesh(geo, new THREE.MeshPhongMaterial({ map: koiTex(kind, seed * 10 + i), color: '#a9c9c2', shininess: K.metal ? 35 : 25, specular: K.metal ? '#777777' : '#444444' }));
    f.add(body);
    const finM = new THREE.MeshLambertMaterial({ color: new THREE.Color(finCol).multiply(new THREE.Color('#a9c9c2')), transparent: true, opacity: 0.62, side: THREE.DoubleSide, depthWrite: false });
    const fins = [[tailG, lfM(0, 0, 0, len * 0.3, len * 0.28, 1)]];   // 四片鰭併成一個模型一次畫完；尾鰭每幀直接擺頂點
    [1, -1].forEach(sd => {   // 胸鰭：頭後面左右各一片，往外往後張開，壓扁在水平面附近
      fins.push([pecG, lfM(len * 0.2, -len * 0.03, len * 0.07 * sd, len * 0.15, len * 0.13 * sd, 1, Math.PI / 2 - 0.25 * sd)]);
    });
    fins.push([pecG, lfM(len * 0.1, len * 0.075, 0, len * 0.32, len * 0.07, 1)]); const tail = koiFins(fins); f.add(new THREE.Mesh(tail, finM));   // 背鰭
    f.position.y = y; g.add(f);
    NAT.koi.push({ f, body, geo, tail, len, area, y, w1: 0.09 + R() * 0.07, w2: 0.16 + R() * 0.1, p1: R() * 6.28, p2: R() * 6.28, p3: R() * 6.28, p4: R() * 6.28, dir: R() < 0.5 ? 1 : -1, wag: 0 });
  }
}
function natureKoiPos(k, T) {      // 兩組正弦疊起來的路線，彎來彎去但不會出池
  const A = k.area, t = T * k.dir;
  return [A.cx + A.ax * (0.7 * Math.sin(t * k.w1 + k.p1) + 0.3 * Math.sin(t * k.w2 * 1.7 + k.p2)),
    A.cz + A.az * (0.7 * Math.sin(t * k.w1 * 1.31 + k.p3) + 0.3 * Math.cos(t * k.w2 + k.p4))];
}
function natureKoiFrame(T) {
  const kp = POV.cam.position; NAT.koi.forEach(k => {
    if (Math.hypot(k.f.position.x - kp.x, k.f.position.z - kp.z) > 48 && k.lastT !== undefined) return;   // 離遠了看不到，不用算擺尾
    const [x, z] = natureKoiPos(k, T), [x2, z2] = natureKoiPos(k, T + 0.15);
    const dx = x2 - x, dz = z2 - z, sp = Math.hypot(dx, dz) / 0.15;
    k.f.position.set(x, k.y + Math.sin(T * 0.7 + k.p1) * 0.006, z);
    const head = Math.atan2(-dz, dx), prev = k.f.rotation.y, d = Math.atan2(Math.sin(head - prev), Math.cos(head - prev));
    k.f.rotation.y = head; k.f.rotation.z = Math.sin(T * 0.5 + k.p2) * 0.04;
    // 身體擺動：越往尾巴擺越大，速度快擺得快；轉彎時整條往內彎
    const dt = k.lastT === undefined ? 0 : Math.max(0, Math.min(0.1, T - k.lastT)); k.lastT = T;
    k.ph = (k.ph || k.p1) + dt * (2.2 + Math.min(1, sp) * 3);   // 擺尾相位一點點累加：慢慢擺，游快才稍微快一點（不能用 T×速度，速度一變就會亂抖）
    const ph = k.ph, base = k.geo.userData.base, p = k.geo.attributes.position, L = k.len;
    const curl = Math.max(-0.6, Math.min(0.6, d * 8));
    for (let i = 0; i < p.count; i++) {
      const bx = base[i * 3], tt = 0.5 - bx / L;            // 0 頭 → 1 尾
      const amp = Math.pow(Math.max(0, tt), 1.8) * L * 0.09;
      p.setZ(i, base[i * 3 + 2] + amp * Math.sin(ph - tt * 4.2) + curl * tt * tt * L * 0.12);
    }
    p.needsUpdate = true;
    const tz = L * 0.09 * Math.sin(ph - 4.2) + curl * L * 0.12, tz2 = L * 0.09 * Math.sin(ph - 3.8) + curl * L * 0.1;
    const ta = Math.atan2(tz - tz2, L * 0.1) * 1.6, tc = Math.cos(ta), ts = Math.sin(ta), q = k.tail.attributes.position, tb = k.tail.userData.base; for (let i = 0; i < k.tail.userData.n; i++) { const bx = tb[i * 3]; q.setX(i, bx * tc - L * 0.47); q.setZ(i, tz - bx * ts); } q.needsUpdate = true;
  });
}
