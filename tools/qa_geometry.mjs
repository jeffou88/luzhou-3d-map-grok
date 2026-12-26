import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { LZ_V6_DATA } = require('../js/luzhou-layout.js');

const spotsSrc = fs.readFileSync(new URL('../js/luzhou-spots.js', import.meta.url), 'utf8');
const worldSrc = fs.readFileSync(new URL('../js/luzhou-world.js', import.meta.url), 'utf8');

let failed = false;
const check = (cond, msg) => {
  if (!cond) { console.error('FAIL:', msg); failed = true; }
  else { console.log('PASS:', msg); }
};

check(LZ_V6_DATA.version === 'v6-polygon-blueprint', 'v6 polygon blueprint loaded');
check(Object.keys(LZ_V6_DATA.landmarks).length === 16, '16 landmarks present');
check(LZ_V6_DATA.mrtStations.length === 3, '3 underground MRT entrances present');
check(LZ_V6_DATA.buildings.length >= 200, 'buildings populated: ' + LZ_V6_DATA.buildings.length);
check(LZ_V6_DATA.trees.length >= 150, 'trees populated: ' + LZ_V6_DATA.trees.length);
check(!spotsSrc.includes('弘記'), 'zero 弘記 in luzhou-spots.js');
check(!spotsSrc.includes('正大分店') && !spotsSrc.includes('長樂店'), '長樂豆漿 naming clean in luzhou-spots.js');
check(spotsSrc.includes('name: "長樂豆漿"'), 'zhengda-changle named 長樂豆漿');
check(worldSrc.includes("'長樂豆漿'") && !worldSrc.includes('長樂分店'), '長樂豆漿 signboard clean in luzhou-world.js');
check(!worldSrc.includes('mrtTrain') && !worldSrc.includes('mrtStripMat'), 'zero surface MRT train or track strip');

// Verify all required road names present
const roadNames = new Set(LZ_V6_DATA.roads.map(r => r.name));
for (const req of ['民權路', '民族路', '復興路', '長榮路', '三民路', '集賢路', '環堤大道', '長安街', '中山一路', '中山二路', '中正路', '得勝街', '成功路', '永樂街', '長樂路']) {
  check(roadNames.has(req), 'road present: ' + req);
}

// Verify Minquan Rd is horizontal at z = 0
const mq = LZ_V6_DATA.roads.find(r => r.name === '民權路');
check(mq && mq.pts.every(p => Math.abs(p[1]) < 0.01), '民權路 horizontal at z = 0');

// Verify 0 building OBB corners inside any road segment distance < halfWidth
function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2)) : 0;
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}
let roadCornerHits = 0;
for (const b of LZ_V6_DATA.buildings) {
  const c = Math.cos(b.rot), s = Math.sin(b.rot), hw = b.w / 2, hd = b.d / 2;
  const corners = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([x, z]) => [b.x + x * c + z * s, b.z - x * s + z * c]);
  outer: for (const [px, pz] of corners) {
    for (const rd of LZ_V6_DATA.roads) {
      const lim = rd.w * 0.5;
      for (let i = 0; i < rd.pts.length - 1; i++) {
        if (segDist(px, pz, rd.pts[i][0], rd.pts[i][1], rd.pts[i + 1][0], rd.pts[i + 1][1]) < lim) {
          roadCornerHits++;
          break outer;
        }
      }
    }
  }
}
check(roadCornerHits === 0, '0 buildings intersecting road pavement (hits=' + roadCornerHits + ')');

if (failed) process.exit(1);
console.log('ALL v6 QA CHECKS PASSED!');
