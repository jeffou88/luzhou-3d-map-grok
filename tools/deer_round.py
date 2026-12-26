# 小鹿模型：0.02 方塊 → 細分（SUB）並磨圓（高斯 SIG、門檻 KEEP）；目前用：python tools/deer_round.py assets/deer.glb assets/deer_round.glb 3 3.5 0.5，顏色（白尾巴、屁股愛心）直接烘進每個面
import struct, json, sys, numpy as np
src, dst = sys.argv[1], sys.argv[2]
SUB = int(sys.argv[3]) if len(sys.argv) > 3 else 2
SIG = float(sys.argv[4]) if len(sys.argv) > 4 else 1.5

b = open(src, 'rb').read()
jl = struct.unpack('<I', b[12:16])[0]; js = json.loads(b[20:20 + jl]); bin0 = 20 + jl + 8
def acc(i):
    a = js['accessors'][i]; v = js['bufferViews'][a['bufferView']]; off = bin0 + v.get('byteOffset', 0) + a.get('byteOffset', 0)
    n = a['count'] * {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}[a['type']]
    dt = {5125: np.uint32, 5126: np.float32, 5121: np.uint8}[a['componentType']]
    return np.frombuffer(b[off:off + n * np.dtype(dt).itemsize], dtype=dt)
pr = js['meshes'][0]['primitives'][0]
idx = acc(pr['indices']).reshape(-1, 3); pos = acc(pr['attributes']['POSITION']).reshape(-1, 3).astype(np.float64)
col = acc(pr['attributes']['COLOR_0']).reshape(-1, 4)[:, :3].astype(int)

S0 = 0.02; O = pos.min(0); N = np.round((pos.max(0) - O) / S0).astype(int)
T = pos[idx]; nrm = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); ax = np.argmax(np.abs(nrm), 1)
cen = T.mean(1)
# 每個面屬於哪一格（面中心往法向量兩側各半格）
occ = np.zeros(N, bool)
# 沿 x 做奇偶填滿：x 面在 (y,z) 格上的平面位置
fx = ax == 0
cell = np.floor((cen - O) / S0).astype(int)
plane = np.round((cen - O) / S0).astype(int)
cols = {}
for t in np.nonzero(fx)[0]:
    j, k = cell[t, 1], cell[t, 2]; cols.setdefault((j, k), set()).add(plane[t, 0])
for (j, k), ps in cols.items():
    ps = sorted(ps)
    for a, c in zip(ps[0::2], ps[1::2]): occ[a:c, j, k] = True
print('voxels', occ.sum())
# 每格顏色：該格所有面的頂點顏色取眾數
votes = {}
for t in range(len(idx)):
    a = ax[t]; p = cell[t].copy(); s = np.sign(nrm[t, a])
    p[a] = plane[t, a] - (1 if s > 0 else 0)  # 法向量朝外：格子在法向量反方向那側
    key = tuple(p)
    for v in idx[t]: votes.setdefault(key, []).append(tuple(col[v]))
vcol = np.zeros(tuple(N) + (3,), int); has = np.zeros(N, bool)
for key, cs in votes.items():
    if not all(0 <= key[i] < N[i] for i in range(3)) or not occ[key]: continue
    u, c = np.unique(np.array(cs), axis=0, return_counts=True); vcol[key] = u[np.argmax(c)]; has[key] = True

# 細分＋磨圓
up = occ.repeat(SUB, 0).repeat(SUB, 1).repeat(SUB, 2)
up = np.pad(up, 4)
def blur(a, s):
    r = int(np.ceil(s * 3)); x = np.arange(-r, r + 1); k = np.exp(-x * x / (2 * s * s)); k /= k.sum()
    out = a.astype(np.float32)
    for d in range(3): out = np.apply_along_axis(lambda m: np.convolve(m, k, 'same'), d, out)
    return out
bl = blur(up, SIG)
KEEP = float(sys.argv[5]) if len(sys.argv) > 5 else 0.3
new = (up & (bl > KEEP)) | (bl > 0.62)
print('fine voxels', up.sum(), '->', new.sum())
S1 = S0 / SUB; O1 = O - 4 * S1
# 新表面格的顏色：最近的原始有色格
cc = np.argwhere(has); ccen = O + (cc + 0.5) * S0; ccol = vcol[has]
surf = new & ~(np.roll(new, 1, 0) & np.roll(new, -1, 0) & np.roll(new, 1, 1) & np.roll(new, -1, 1) & np.roll(new, 1, 2) & np.roll(new, -1, 2))
sc = np.argwhere(surf); scen = O1 + (sc + 0.5) * S1
fcol = np.zeros(new.shape + (3,), int)
for i in range(0, len(sc), 2000):
    d = ((scen[i:i + 2000, None, :] - ccen[None]) ** 2).sum(2); fcol[tuple(sc[i:i + 2000].T)] = ccol[np.argmin(d, 1)]

# 跟 deer.js 一樣的部位切法（不讓合併的面跨過部位邊界）
def part(x, y, z):
    if y < 0.21: return 1 + (0 if x > -0.12 else 2) + (1 if z > 0 else 0)
    if y > 0.5 and x > -0.06: return 5
    return 0
# 面的顏色：白尾巴、屁股後面的白色愛心（原本 deerVertCol 的規則，改成烘進模型）
def facecol(c, x, y, z, back):
    r, g, bb = c
    if x < -0.41 and r + g + bb < 150: return (248, 244, 232)
    if x < -0.3 and r + g + bb > 600:
        X = z / 0.105; Y = (y - 0.395) / 0.085; h = (X * X + Y * Y - 1) ** 3 - X * X * Y ** 3
        if not back or h > 0: return (172, 105, 58)
    return (r, g, bb)

P, C, I = [], [], []
dims = new.shape
for a in range(3):
    u, v = [d for d in range(3) if d != a]
    for s in (1, -1):
        nb = np.roll(new, -s, a)
        if s == 1: nb[tuple(slice(-1, None) if d == a else slice(None) for d in range(3))] = False
        else: nb[tuple(slice(0, 1) if d == a else slice(None) for d in range(3))] = False
        vis = new & ~nb
        for i in range(dims[a]):
            sl = [slice(None)] * 3; sl[a] = i
            m = vis[tuple(sl)]
            if not m.any(): continue
            fc = fcol[tuple(sl)]
            key = np.full(m.shape, -1, np.int64)
            for (p, q) in np.argwhere(m):
                g = [0, 0, 0]; g[a] = i; g[u] = p; g[v] = q
                c3 = O1 + (np.array(g) + 0.5) * S1; c3[a] += s * 0.5 * S1
                back = a == 0 and s == -1 and c3[0] < -0.37
                cl = facecol(tuple(fc[p, q]), c3[0], c3[1], c3[2], back)
                key[p, q] = ((cl[0] * 256 + cl[1]) * 256 + cl[2]) * 8 + part(*c3)
            done = np.zeros(m.shape, bool)
            H, W = m.shape
            for p in range(H):
                q = 0
                while q < W:
                    if key[p, q] < 0 or done[p, q]: q += 1; continue
                    k = key[p, q]; w = 1
                    while q + w < W and key[p, q + w] == k and not done[p, q + w]: w += 1
                    h = 1
                    while p + h < H and (key[p + h, q:q + w] == k).all() and not done[p + h, q:q + w].any(): h += 1
                    done[p:p + h, q:q + w] = True
                    cl = ((k // 8) >> 16 & 255, (k // 8) >> 8 & 255, (k // 8) & 255)
                    wa = i + (1 if s == 1 else 0)
                    corners = []
                    for (du, dv) in ((0, 0), (h, 0), (h, w), (0, w)):
                        g = [0.0, 0.0, 0.0]; g[a] = wa; g[u] = p + du; g[v] = q + dv
                        corners.append(O1 + np.array(g) * S1)
                    n0 = len(P)
                    P.extend(corners); C.extend([cl] * 4)
                    # 繞向讓法向量朝外
                    e1 = corners[1] - corners[0]; e2 = corners[2] - corners[0]; nz = np.cross(e1, e2)[a]
                    tri = [(0, 1, 2), (0, 2, 3)] if (nz > 0) == (s > 0) else [(0, 2, 1), (0, 3, 2)]
                    for t3 in tri: I.extend(n0 + x for x in t3)
                    q += w
P = np.array(P, np.float32); P[:, 1] -= P[:, 1].min()  # 磨圓後蹄子離地一格，貼回地面
C = np.array(C, np.uint8); C = np.concatenate([C, np.full((len(C), 1), 255, np.uint8)], 1); I = np.array(I, np.uint32)
print('verts', len(P), 'tris', len(I) // 3, 'bbox', P.min(0), P.max(0))

pb, cb, ib = P.tobytes(), C.tobytes(), I.tobytes()
def pad4(x, c=b'\0'): return x + c * (-len(x) % 4)
binb = pad4(ib) + pad4(pb) + pad4(cb)
o1 = len(pad4(ib)); o2 = o1 + len(pad4(pb))
gj = {'asset': {'version': '2.0', 'generator': 'deer_round.py'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0}],
      'meshes': [{'primitives': [{'attributes': {'POSITION': 1, 'COLOR_0': 2}, 'indices': 0, 'mode': 4}]}],
      'buffers': [{'byteLength': len(binb)}],
      'bufferViews': [{'buffer': 0, 'byteOffset': 0, 'byteLength': len(ib)}, {'buffer': 0, 'byteOffset': o1, 'byteLength': len(pb)}, {'buffer': 0, 'byteOffset': o2, 'byteLength': len(cb)}],
      'accessors': [{'bufferView': 0, 'componentType': 5125, 'count': len(I), 'type': 'SCALAR'},
                    {'bufferView': 1, 'componentType': 5126, 'count': len(P), 'type': 'VEC3', 'min': P.min(0).tolist(), 'max': P.max(0).tolist()},
                    {'bufferView': 2, 'componentType': 5121, 'normalized': True, 'count': len(C), 'type': 'VEC4'}]}
jb = pad4(json.dumps(gj, separators=(',', ':')).encode(), b' ')
out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(jb) + 8 + len(binb)) + struct.pack('<II', len(jb), 0x4E4F534A) + jb + struct.pack('<II', len(binb), 0x004E4942) + binb
open(dst, 'wb').write(out)
print('bytes', len(out))
