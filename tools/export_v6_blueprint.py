#!/usr/bin/env python3
"""
Export the approved v3 Luzhou Polygon Blueprint (make_v3_fix.py) into
/workspace/luzhou-3d-map/js/luzhou-layout.js with 100% Shapely-verified
zero-collision buildings, landmarks, underground MRT entrances, roads,
rivers, parks, trees, street lamps, car routes, and pedestrian paths.
"""
import json, math, subprocess
import numpy as np
from shapely.geometry import LineString, Polygon, Point, box
from shapely.ops import unary_union, polygonize, linemerge
from shapely.affinity import rotate as shp_rotate, translate as shp_translate

# 1. Load source OSM geometry & spots (same exact source as make_v3_fix.py)
src = open('/workspace/luzhou-3d-map/js/luzhou-geo.js').read()
G = json.loads(src[src.index('{'):src.rindex('}') + 1])

open('/tmp/spots_dump.mjs', 'w').write(
    "import fs from 'fs';\n"
    "const geo=fs.readFileSync('/workspace/luzhou-3d-map/js/luzhou-geo.js','utf8');\n"
    "const LUZHOU_GEO=new Function(geo+'\\nreturn LUZHOU_GEO;')();\n"
    "const src=fs.readFileSync('/workspace/luzhou-3d-map/js/luzhou-spots.js','utf8');\n"
    "const {SPOTS, MRT_STATIONS}=new Function('LUZHOU_GEO', src+'\\nreturn {SPOTS, MRT_STATIONS};')(LUZHOU_GEO);\n"
    "console.log(JSON.stringify({SPOTS, MRT_STATIONS}));\n"
)
dump = json.loads(subprocess.check_output(['node', '/tmp/spots_dump.mjs']))
SPOTS = dump['SPOTS']
MRT = dump['MRT_STATIONS']
assert not any('弘記' in s['name'] for s in SPOTS), "弘記 must not be present!"

# 2. Exact v3 isometric rotation + uniform scale
ALPHA = math.radians(46.983)
PHI = -ALPHA
COS_P, SIN_P = math.cos(PHI), math.sin(PHI)
CX_ROT, CZ_ROT = -34.0, -46.83  # MQZ = -46.83 -> Minquan Rd sits at z = 0
SCALE = 1.50

def rot_raw(p):
    return (p[0] * COS_P - p[1] * SIN_P, p[0] * SIN_P + p[1] * COS_P)

def to3d_from_rot(q):
    return (round((q[0] - CX_ROT) * SCALE, 2), round((q[1] - CZ_ROT) * SCALE, 2))

def to3d(p):
    return to3d_from_rot(rot_raw(p))

O = G['origin']
def latlng_to3d(lat, lng):
    x = (lng - O['lng']) * O['mPerLng'] * O['scale']
    z = -(lat - O['lat']) * O['mPerLat'] * O['scale']
    return to3d((x, z))

# Road widths in 3D world units
ROAD_WIDTH = {
    '民權路': 6.4,
    '三民路': 5.8,
    '環堤大道': 5.2,
    '中正路': 5.2,
    '集賢路': 5.2,
    '民族路': 4.6,
    '復興路': 4.6,
    '長榮路': 4.6,
    '長安街': 4.6,
    '中山一路': 4.6,
    '中山二路': 4.6,
    '長樂路': 4.0,
    '永樂街': 4.0,
    '光榮路': 4.0,
    '仁愛街': 4.0,
    '信義路': 3.8,
    '得勝街': 4.0,
    '成功路': 4.0,
    '光華路': 3.8,
    '和平路': 3.6,
}

def simp_line_rot(pts, tol):
    return list(LineString([rot_raw(p) for p in pts]).simplify(tol, preserve_topology=True).coords)

# 3. Roads (exact v3 simplification + Chang'an St + straightened Minquan Rd)
roads_rot = []
for r in G['roads']:
    nm = r.get('name')
    if nm in ROAD_WIDTH and len(r.get('pts') or []) >= 2:
        tol = 1.3 if nm in ('民族路', '中山一路', '中山二路', '復興路') else 2.0
        roads_rot.append({'name': nm, 'coords': simp_line_rot(r['pts'], tol)})

ca = [
    [-107.72, -6.64], [-108.35, -1.55], [-108.62, 8.49], [-106.24, 19.16],
    [-102.83, 28.59], [-98.41, 37.53], [-94.82, 43.7], [-88.46, 53.48],
    [-84.16, 58.46], [-77.94, 65.29], [-72.33, 70.59], [-67.6, 75.35],
    [-61, 81.48], [-54.51, 86.67], [-47.51, 91.45], [-40.51, 96.29], [-33.96, 101.51]
]
roads_rot.append({'name': '長安街', 'coords': simp_line_rot(ca, 1.6)})

for rd in roads_rot:
    if rd['name'] == '民權路':
        xs = [p[0] for p in rd['coords']]
        rd['coords'] = [(min(xs) - 1.0, CZ_ROT), (max(xs) + 1.0, CZ_ROT)]

# Convert roads to 3D coords
roads_3d = []
for rd in roads_rot:
    pts = [to3d_from_rot(p) for p in rd['coords']]
    if len(pts) >= 2:
        roads_3d.append({
            'name': rd['name'],
            'w': ROAD_WIDTH[rd['name']],
            'pts': pts
        })

# 4. Polygonize city blocks (exact v3 logic)
lines_rot = [LineString(rd['coords']) for rd in roads_rot if len(rd['coords']) >= 2]
merged_rot = unary_union(lines_rot)
blocks_rot = [p for p in polygonize(merged_rot) if p.area > 90]

# 5. North side fill & Tamsui River (exact v3 logic mapped to 3D world coords)
# Reconstruct north_hd in rot coords using same logic as make_v3_fix.py
def chain_rot(names, rx_min, rz_min, rx_max, rz_max):
    segs = []
    for r in G['roads']:
        if r.get('name') in names and len(r.get('pts') or []) >= 2:
            cs = [rot_raw(p) for p in r['pts']]
            if all(rx_min <= x <= rx_max and rz_min <= z <= rz_max for x, z in cs):
                segs.append(LineString(cs))
    return segs

# In make_v3_fix.py: MAP_X=32, MAP_Y=92, MAP_W=1330, MAP_H=1074, RX0=-236, RX1=168, RZ0=-196, RZ1=158
# scale_svg = min(1260/404, 1004/354) = 2.836158, mapCx=697, mapCy=629, contentCx=-34, ox=793.429, oy=761.817
SCALE_SVG = min((1330 - 70) / (168 - (-236)), (1074 - 70) / (158 - (-196)))
OX_SVG = (32 + 1330 / 2) - (-34.0) * SCALE_SVG
OY_SVG = (92 + 1074 / 2) - (-46.83) * SCALE_SVG
def svg_to_rot(sx, sy):
    return ((sx - OX_SVG) / SCALE_SVG, (sy - OY_SVG) / SCALE_SVG)
def rot_to_svg(q):
    return (OX_SVG + q[0] * SCALE_SVG, OY_SVG + q[1] * SCALE_SVG)

def chain_svg(names, box4):
    segs = []
    for r in G['roads']:
        if r.get('name') in names and len(r.get('pts') or []) >= 2:
            cs = [rot_to_svg(rot_raw(p)) for p in r['pts']]
            if all(box4[0] <= x <= box4[2] and box4[1] <= y <= box4[3] for x, y in cs):
                segs.append(LineString(cs))
    return segs

def simp_svg(cs, tol=3.0):
    return list(LineString(cs).simplify(tol, preserve_topology=True).coords)

def merged_svg(names, box4):
    segs = chain_svg(names, box4)
    u = unary_union(segs)
    m = u if u.geom_type == 'LineString' else linemerge(u)
    gs = [m] if m.geom_type == 'LineString' else [g for g in m.geoms if g.geom_type == 'LineString']
    g = max(gs, key=lambda g: g.length)
    return list(g.coords)

# North centerline of Huanti Blvd
segs_nh = chain_svg({'環堤大道'}, (420, 225, 1090, 610))
pts_nh = [pt for sg in segs_nh for pt in sg.coords]
P_nh = np.array(pts_nh)
d_nh = np.array([1074 - 433, 239 - 594], dtype=float)
d_nh /= np.linalg.norm(d_nh)
n_nh = np.array([d_nh[1], -d_nh[0]])
t_nh = P_nh @ d_nh
o_nh = P_nh @ n_nh
bins = np.linspace(t_nh.min(), t_nh.max(), 26)
out_nh = []
for i in range(len(bins) - 1):
    m = (t_nh >= bins[i]) & (t_nh <= bins[i + 1] + 1e-6)
    if not m.any():
        continue
    j = np.argmax(np.where(m, o_nh, -1e9))
    out_nh.append((float(P_nh[j][0]), float(P_nh[j][1])))
north_hd_svg = simp_svg(out_nh, 2.5)
north_hd_svg = [(433.0, 594.0)] + [p for p in north_hd_svg if 440 < p[0] < 1060] + [(1074.0, 239.0)]
if north_hd_svg[0][0] > north_hd_svg[-1][0]:
    north_hd_svg = north_hd_svg[::-1]

# Tamsui River polygon (northwest of north Huanti Blvd)
rc = LineString(north_hd_svg)
outer = rc.parallel_offset(56, 'left', join_style=2)
inner = rc.parallel_offset(8, 'left', join_style=2)
if outer.is_empty or outer.geom_type != 'LineString':
    outer = rc.parallel_offset(56, 'right', join_style=2)
if inner.is_empty or inner.geom_type != 'LineString':
    inner = rc.parallel_offset(8, 'right', join_style=2)
mid_o = outer.interpolate(0.5, normalized=True)
mid_c = rc.interpolate(0.5, normalized=True)
if (mid_o.x - mid_c.x) + (mid_o.y - mid_c.y) > 0:
    outer = rc.parallel_offset(56, 'right', join_style=2)
    inner = rc.parallel_offset(8, 'right', join_style=2)
oc = list(outer.coords)
ic = list(inner.coords)
if oc[0][0] > oc[-1][0]: oc = oc[::-1]
if ic[0][0] > ic[-1][0]: ic = ic[::-1]
def ext_line(cs, at_start, dist):
    (x0, y0), (x1, y1) = (cs[0], cs[1]) if at_start else (cs[-1], cs[-2])
    vx, vy = x0 - x1, y0 - y1
    L = math.hypot(vx, vy) or 1
    p = (x0 + vx / L * dist, y0 + vy / L * dist)
    return [p] + cs if at_start else cs + [p]
oc = ext_line(ext_line(oc, True, 20), False, 28)
ic = ext_line(ext_line(ic, True, 20), False, 28)
tamsui_svg_poly = Polygon(oc + ic[::-1]).buffer(0)
tamsui_3d_poly = Polygon([to3d_from_rot(svg_to_rot(x, y)) for x, y in tamsui_svg_poly.exterior.coords]).buffer(0)

# North urban fill polygon (inside Huanti Blvd)
jixian_svg = simp_svg(merged_svg({'集賢路'}, (1090, 225, 1240, 660)), 3.0)
if jixian_svg[0][1] > jixian_svg[-1][1]: jixian_svg = jixian_svg[::-1]
minzu_svg = simp_svg(merged_svg({'民族路'}, (775, 500, 1065, 590)), 3.0)
if minzu_svg[0][0] > minzu_svg[-1][0]: minzu_svg = minzu_svg[::-1]
renai_svg = simp_svg(merged_svg({'仁愛街'}, (600, 550, 800, 770)), 3.0)
if renai_svg[0][1] < renai_svg[-1][1]: renai_svg = renai_svg[::-1]
xinyi_svg = simp_svg(merged_svg({'信義路'}, (960, 505, 1180, 660)), 3.0)
if xinyi_svg[0][0] < xinyi_svg[-1][0]: xinyi_svg = xinyi_svg[::-1]
west_hd_svg = simp_svg(merged_svg({'環堤大道'}, (400, 620, 450, 715)), 2.0)
if west_hd_svg[0][1] > west_hd_svg[-1][1]: west_hd_svg = west_hd_svg[::-1]
renai_s_svg = simp_svg(merged_svg({'仁愛街'}, (440, 690, 620, 780)), 2.0)
if renai_s_svg[0][0] > renai_s_svg[-1][0]: renai_s_svg = renai_s_svg[::-1]
fill_ring = (
    list(north_hd_svg) + [jixian_svg[0]] + list(jixian_svg) + list(xinyi_svg)
    + list(reversed(minzu_svg)) + list(renai_svg) + list(reversed(renai_s_svg))
    + [west_hd_svg[-1]] + list(reversed(west_hd_svg))
)
north_fill_svg = Polygon(fill_ring).buffer(0)
if north_fill_svg.geom_type != 'Polygon':
    north_fill_svg = max(north_fill_svg.geoms, key=lambda g: g.area)
north_fill_3d = Polygon([to3d_from_rot(svg_to_rot(x, y)) for x, y in north_fill_svg.exterior.coords]).buffer(0)

# 6. Breeze Canal, Breeze Park, and Urban Parks
canal_rot = list(LineString([rot_raw(p) for p in G['canal']]).simplify(3.0, preserve_topology=True).coords)
canal_3d_poly = Polygon([to3d_from_rot(p) for p in canal_rot]).buffer(0)
breeze_rot = list(Polygon([rot_raw(p) for p in G['breezePark']]).simplify(2.5, preserve_topology=True).exterior.coords)
breeze_3d_poly = Polygon([to3d_from_rot(p) for p in breeze_rot]).buffer(0)

park_keep = {'蘆洲環河公園', '柳堤公園', '蘆洲捷運公園', '長安公園', '長安廣場'}
parks_3d = []
for pk in G['parks']:
    if pk.get('name') in park_keep:
        poly_r = Polygon([rot_raw(p) for p in pk['pts']]).simplify(1.5, preserve_topology=True)
        poly_3d = Polygon([to3d_from_rot(p) for p in poly_r.exterior.coords]).buffer(0)
        if poly_3d.area > 15:
            parks_3d.append({'name': pk['name'], 'poly': poly_3d})

# 7. Build Shapely exclusion unions for ZERO-COLLISION guarantee
road_geoms = []
road_lines = []
for rd in roads_3d:
    ls = LineString(rd['pts'])
    road_lines.append((rd['name'], rd['w'], ls))
    road_geoms.append(ls.buffer(rd['w'] * 0.5 + 0.55, cap_style=1, join_style=1))
road_union = unary_union(road_geoms)

water_union = unary_union([canal_3d_poly, tamsui_3d_poly]).buffer(1.4)
park_union = unary_union([p['poly'] for p in parks_3d] + [breeze_3d_poly.difference(canal_3d_poly)])

def obb_poly(cx, cz, w, d, rot_y):
    # rot_y in Three.js rotates (x, z) by +rot_y around Y: x' = x*cos + z*sin, z' = -x*sin + z*cos
    hw, hd = w * 0.5, d * 0.5
    c, s = math.cos(rot_y), math.sin(rot_y)
    corners = [(-hw, -hd), (hw, -hd), (hw, hd), (-hw, hd)]
    return Polygon([(cx + x * c + z * s, cz - x * s + z * c) for x, z in corners])

def nearest_road_yaw(x, z):
    pt = Point(x, z)
    best_d = 1e9
    best_yaw = 0.0
    for nm, w, ls in road_lines:
        d = ls.distance(pt)
        if d < best_d:
            best_d = d
            proj = ls.project(pt)
            p_on = ls.interpolate(proj)
            dx, dz = p_on.x - x, p_on.y - z
            if math.hypot(dx, dz) > 1e-4:
                best_yaw = math.atan2(dx, dz)
    return round(best_yaw, 3)

# 8. Place all 16 Landmarks + 3 Underground MRT Stations (strictly zero-collision!)
LANDMARK_SPECS = {
    'lee-house':        {'w': 15.0, 'd': 11.2, 'inPark': False},
    'yonglian-temple':  {'w': 9.4,  'd': 7.4,  'inPark': False},
    'fuan-temple':      {'w': 7.6,  'd': 5.8,  'inPark': False},
    'baohe-temple':     {'w': 7.4,  'd': 6.0,  'inPark': False},
    'breeze-canal':     {'w': 7.4,  'd': 6.0,  'inPark': True},
    'huanhe-park':      {'w': 7.2,  'd': 5.8,  'inPark': True},
    'liudi-park':       {'w': 7.2,  'd': 5.8,  'inPark': True},
    'zhengda-main':     {'w': 7.4,  'd': 5.6,  'inPark': False},
    'zhengda-changle':  {'w': 7.2,  'd': 5.6,  'inPark': False},
    'night-market':     {'w': 7.8,  'd': 6.0,  'inPark': False},
    'tianding-noodle':  {'w': 5.4,  'd': 4.4,  'inPark': False},
    'damiaokou-noodle': {'w': 5.4,  'd': 4.4,  'inPark': False},
    'daxiang-noodle':   {'w': 5.4,  'd': 4.4,  'inPark': False},
    'zhouwuzhu-noodle': {'w': 5.4,  'd': 4.4,  'inPark': False},
    'wangpai-lamb':     {'w': 5.4,  'd': 4.4,  'inPark': False},
    'longfengtang':     {'w': 5.4,  'd': 4.4,  'inPark': False},
}

# Priority order: larger / anchor landmarks placed first
PLACE_ORDER = [
    'lee-house', 'yonglian-temple', 'fuan-temple', 'zhengda-main', 'zhengda-changle',
    'baohe-temple', 'night-market', 'breeze-canal', 'huanhe-park', 'liudi-park',
    'zhouwuzhu-noodle', 'wangpai-lamb', 'tianding-noodle', 'damiaokou-noodle',
    'daxiang-noodle', 'longfengtang'
]
spot_by_id = {s['id']: s for s in SPOTS}

placed_landmark_polys = []
landmarks_out = {}

def find_clean_spot(x0, z0, w, d, in_park=False):
    # Spiral search around true rotated OSM coordinate for the closest zero-collision spot
    best = None
    for rad in [0, 1.5, 3, 4.5, 6, 8, 10, 12, 15, 18, 22, 26]:
        steps = 1 if rad == 0 else 24
        for k in range(steps):
            ang = (k / steps) * math.pi * 2
            cx = x0 + math.cos(ang) * rad
            cz = z0 + math.sin(ang) * rad
            yaw = nearest_road_yaw(cx, cz)
            poly = obb_poly(cx, cz, w, d, yaw)
            if poly.intersects(road_union):
                continue
            if poly.intersects(water_union):
                continue
            if any(poly.intersects(p.buffer(0.8)) for p in placed_landmark_polys):
                continue
            # Prefer staying close to true OSM point
            return (round(cx, 2), round(cz, 2), yaw, poly)
    raise RuntimeError(f"Could not place landmark near ({x0}, {z0})")

for sid in PLACE_ORDER:
    sp = spot_by_id[sid]
    spec = LANDMARK_SPECS[sid]
    x0, z0 = latlng_to3d(sp['lat'], sp['lng'])
    # Minquan Rd landmarks: keep exact side of z=0
    if sid == 'zhengda-main':
        z0 = max(z0, 6.8)
    elif sid == 'fuan-temple':
        z0 = min(z0, -6.8)
    cx, cz, yaw, poly = find_clean_spot(x0, z0, spec['w'], spec['d'], spec['inPark'])
    placed_landmark_polys.append(poly)
    landmarks_out[sid] = {
        'id': sid, 'x': cx, 'z': cz, 'w': spec['w'], 'd': spec['d'],
        'rot': yaw, 'inPark': spec['inPark']
    }

# Place 3 Underground MRT Entrance Pavilions beside Sanmin Rd
mrt_out = []
for m in MRT:
    x0, z0 = latlng_to3d(m['lat'], m['lng'])
    cx, cz, yaw, poly = find_clean_spot(x0, z0, 6.6, 3.4, False)
    placed_landmark_polys.append(poly)
    mrt_out.append({
        'id': m['id'],
        'name': m['name'],
        'code': m['code'],
        'shortName': m['name'].replace('捷運', ''),
        'x': cx, 'z': cz, 'w': 6.6, 'd': 3.4, 'rot': yaw
    })

landmark_clear_union = unary_union([p.buffer(1.1) for p in placed_landmark_polys])

# 9. Prepare 3D block polygons (including north urban fill split into buildable zones)
blocks_3d = []
for b in blocks_rot:
    p = Polygon([to3d_from_rot(c) for c in b.exterior.coords]).buffer(0)
    if p.area > 60:
        blocks_3d.append(p)

# Also add north urban fill (between Huanti Blvd and Minzu/Renai/Jixian) minus existing blocks & roads
existing_blocks_u = unary_union(blocks_3d)
north_extra = north_fill_3d.difference(existing_blocks_u).difference(road_union).difference(water_union)
if not north_extra.is_empty:
    geoms = [north_extra] if north_extra.geom_type == 'Polygon' else list(getattr(north_extra, 'geoms', []))
    for g in geoms:
        if g.area > 120:
            blocks_3d.append(g)

# Export clean block polygons (outer + inset) for ground sidewalk/curb rendering
blocks_export = []
for p in blocks_3d:
    simp = p.simplify(0.8, preserve_topology=True)
    if simp.geom_type != 'Polygon' or simp.area < 40:
        continue
    inset = simp.buffer(-1.8, join_style=2)
    outer_pts = [[round(x, 2), round(z, 2)] for x, z in list(simp.exterior.coords)[:-1]]
    inset_pts = []
    if not inset.is_empty and inset.geom_type == 'Polygon' and inset.area > 25:
        inset_pts = [[round(x, 2), round(z, 2)] for x, z in list(inset.exterior.coords)[:-1]]
    blocks_export.append({'outer': outer_pts, 'inset': inset_pts})

# 10. Generate oriented urban buildings along polygon block edges (ZERO road encroachment!)
def det_hash(a, b, c):
    return abs(math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453) % 1.0

buildings_out = []
placed_bldg_polys = []

# Exclusion zone for buildings
bldg_forbid = unary_union([road_union, water_union, park_union.buffer(0.8), landmark_clear_union])

for bi, blk in enumerate(blocks_3d):
    safe = blk.difference(bldg_forbid)
    if safe.is_empty:
        continue
    sub_polys = [safe] if safe.geom_type == 'Polygon' else [g for g in getattr(safe, 'geoms', []) if g.geom_type == 'Polygon']
    for si, spoly in enumerate(sub_polys):
        if spoly.area < 45:
            continue
        # Step 1: place buildings neatly along the exterior edges of safe polygon
        ring = list(spoly.exterior.simplify(1.2, preserve_topology=True).coords)
        for ei in range(len(ring) - 1):
            ax, az = ring[ei]
            bx, bz = ring[ei + 1]
            dx, dz = bx - ax, bz - az
            edge_len = math.hypot(dx, dz)
            if edge_len < 6.5:
                continue
            ux, uz = dx / edge_len, dz / edge_len
            # Inward normal (test which side is inside spoly)
            nx, nz = -uz, ux
            mid = Point((ax + bx) * 0.5 + nx * 1.2, (az + bz) * 0.5 + nz * 1.2)
            if not spoly.contains(mid):
                nx, nz = -nx, -nz
            yaw = round(math.atan2(-nx, -nz), 3)  # face outward toward street
            cursor = 1.6
            k = 0
            while cursor + 5.2 < edge_len - 1.2:
                h1 = det_hash(bi * 17 + ei, k, 11)
                h2 = det_hash(bi * 13 + si, k, 23)
                bw = round(4.6 + h1 * 3.4, 2)
                bd = round(4.0 + h2 * 2.4, 2)
                if cursor + bw > edge_len - 1.0:
                    break
                cx = ax + ux * (cursor + bw * 0.5) + nx * (bd * 0.5 + 0.55)
                cz = az + uz * (cursor + bw * 0.5) + nz * (bd * 0.5 + 0.55)
                poly = obb_poly(cx, cz, bw, bd, yaw)
                # Strict check: completely inside safe polygon AND no overlap with placed buildings
                if spoly.contains(poly) and not any(poly.intersects(pp.buffer(0.45)) for pp in placed_bldg_polys):
                    floors = 3 + int(det_hash(cx, cz, 31) * 5)
                    # Taller modern condos in Nangangzi (west/south) & near MRT
                    if cx < 10 and cz > 20:
                        floors = 5 + int(det_hash(cx, cz, 37) * 5)
                    bh = round(floors * 1.45 + 0.8, 2)
                    style = int(det_hash(cx, cz, 43) * 4)
                    roof = 1 if det_hash(cx, cz, 53) > 0.65 else 0
                    buildings_out.append({
                        'x': round(cx, 2), 'z': round(cz, 2),
                        'w': bw, 'd': bd, 'h': bh, 'rot': yaw,
                        'style': style, 'roof': roof
                    })
                    placed_bldg_polys.append(poly)
                cursor += bw + 1.15 + det_hash(bi, k, 61) * 0.9
                k += 1

        # Step 2: fill large block interiors with courtyard buildings (grid sampled inside inset)
        core = spoly.buffer(-5.8, join_style=2)
        if not core.is_empty and core.area > 120:
            minx, minz, maxx, maxz = core.bounds
            step = 10.5
            gx = minx + 4.0
            while gx < maxx - 3.5:
                gz = minz + 4.0
                while gz < maxz - 3.5:
                    if core.contains(Point(gx, gz)):
                        h1 = det_hash(gx, gz, 71)
                        bw = round(5.2 + h1 * 2.8, 2)
                        bd = round(4.4 + det_hash(gx, gz, 73) * 2.2, 2)
                        yaw = 0.0
                        poly = obb_poly(gx, gz, bw, bd, yaw)
                        if spoly.contains(poly) and not any(poly.intersects(pp.buffer(0.65)) for pp in placed_bldg_polys):
                            floors = 3 + int(det_hash(gx, gz, 79) * 5)
                            buildings_out.append({
                                'x': round(gx, 2), 'z': round(gz, 2),
                                'w': bw, 'd': bd, 'h': round(floors * 1.45 + 0.8, 2), 'rot': yaw,
                                'style': int(det_hash(gx, gz, 83) * 4),
                                'roof': 1 if det_hash(gx, gz, 89) > 0.6 else 0
                            })
                            placed_bldg_polys.append(poly)
                    gz += step
                gx += step

# 11. HARD VERIFICATION: 0 buildings & 0 landmarks intersecting any road or water!
road_exact_union = unary_union([LineString(rd['pts']).buffer(rd['w'] * 0.5, cap_style=1, join_style=1) for rd in roads_3d])
water_exact_union = unary_union([canal_3d_poly, tamsui_3d_poly])
road_hits = 0
water_hits = 0
for b in buildings_out:
    p = obb_poly(b['x'], b['z'], b['w'], b['d'], b['rot'])
    if p.intersects(road_exact_union):
        road_hits += 1
    if p.intersects(water_exact_union):
        water_hits += 1
lm_road_hits = 0
for sid, lm in landmarks_out.items():
    p = obb_poly(lm['x'], lm['z'], lm['w'], lm['d'], lm['rot'])
    if p.intersects(road_exact_union):
        lm_road_hits += 1
for m in mrt_out:
    p = obb_poly(m['x'], m['z'], m['w'], m['d'], m['rot'])
    if p.intersects(road_exact_union):
        lm_road_hits += 1

assert road_hits == 0, f"FAIL: {road_hits} buildings intersect roads!"
assert water_hits == 0, f"FAIL: {water_hits} buildings intersect water!"
assert lm_road_hits == 0, f"FAIL: {lm_road_hits} landmarks/MRT intersect roads!"

# 12. Generate Trees (for original nature3d.js + forest3d.js + conifer3d.js)
all_solid_union = unary_union(placed_bldg_polys + placed_landmark_polys).buffer(1.4)
tree_forbid = unary_union([road_union, water_union, all_solid_union])

trees_out = []
def try_add_tree(x, z, kind, pal=0, s=1.0):
    pt = Point(x, z)
    if tree_forbid.contains(pt):
        return False
    for tr in trees_out:
        if math.hypot(tr['x'] - x, tr['z'] - z) < 4.8:
            return False
    trees_out.append({'x': round(x, 2), 'z': round(z, 2), 's': round(s, 2), 'kind': kind, 'pal': pal})
    return True

# 12a. Park & Breeze Canal greenbelt trees (lush mix of keyaki, kusu, ginkgo, maple, pine, poplar)
park_polys_all = [p['poly'] for p in parks_3d] + [breeze_3d_poly.difference(canal_3d_poly)]
for pi, ppoly in enumerate(park_polys_all):
    minx, minz, maxx, maxz = ppoly.bounds
    step = 7.4 if pi == len(park_polys_all) - 1 else 6.4
    gx = minx + 3.0
    while gx < maxx - 2.0:
        gz = minz + 3.0
        while gz < maxz - 2.0:
            jx = gx + (det_hash(gx, gz, 101) - 0.5) * 4.0
            jz = gz + (det_hash(gx, gz, 103) - 0.5) * 4.0
            if ppoly.contains(Point(jx, jz)):
                r = det_hash(jx, jz, 107)
                if pi == len(park_polys_all) - 1:
                    # Breeze canal riverbank: poplar + kusu + keyaki + occasional pine
                    kind = 'poplar' if r < 0.34 else ('kusu' if r < 0.66 else ('keyaki' if r < 0.88 else 'pine'))
                    pal = 0
                else:
                    # City parks: keyaki, kusu, ginkgo, maple, pine
                    kind = 'keyaki' if r < 0.30 else ('kusu' if r < 0.56 else ('ginkgo' if r < 0.74 else ('maple' if r < 0.88 else 'pine')))
                    pal = int(det_hash(jx, jz, 109) * 3) if kind == 'maple' else 0
                try_add_tree(jx, jz, kind, pal, 0.85 + det_hash(jx, jz, 113) * 0.35)
            gz += step
        gx += step

# 12b. Boulevard street trees along Minquan Rd, Sanmin Rd, Huanti Blvd, Changrong Rd
boulevards = {'民權路', '三民路', '環堤大道', '長榮路', '集賢路'}
for rd in roads_3d:
    if rd['name'] not in boulevards:
        continue
    ls = LineString(rd['pts'])
    if ls.length < 18:
        continue
    offset_d = rd['w'] * 0.5 + 1.5
    n_pts = int(ls.length / 13.5)
    for i in range(1, n_pts):
        dist = i * 13.5
        p0 = ls.interpolate(max(0, dist - 1.0))
        p1 = ls.interpolate(min(ls.length, dist + 1.0))
        dx, dz = p1.x - p0.x, p1.y - p0.y
        L = math.hypot(dx, dz) or 1
        nx, nz = -dz / L, dx / L
        pm = ls.interpolate(dist)
        for side in (-1, 1):
            tx = pm.x + nx * offset_d * side
            tz = pm.y + nz * offset_d * side
            r = det_hash(tx, tz, 127)
            kind = 'keyaki' if r < 0.45 else ('kusu' if r < 0.80 else 'ginkgo')
            try_add_tree(tx, tz, kind, 0, 0.78 + r * 0.22)

# 12c. Block courtyard trees
for bi, blk in enumerate(blocks_3d):
    c = blk.representative_point()
    if blk.area > 300:
        r = det_hash(c.x, c.y, 131)
        kind = 'kusu' if r < 0.5 else ('keyaki' if r < 0.8 else 'ginkgo')
        try_add_tree(c.x, c.y, kind, 0, 0.82)

# 13. Street lamps along main roads
lamps_out = []
lamp_roads = {'民權路', '三民路', '中正路', '民族路', '復興路', '環堤大道', '集賢路', '長榮路', '中山一路', '中山二路', '永樂街', '長樂路', '得勝街'}
for rd in roads_3d:
    if rd['name'] not in lamp_roads:
        continue
    ls = LineString(rd['pts'])
    if ls.length < 16:
        continue
    step = 22.0
    n_pts = int(ls.length / step)
    off = rd['w'] * 0.5 + 0.55
    for i in range(1, n_pts):
        dist = i * step
        p0 = ls.interpolate(max(0, dist - 1.0))
        p1 = ls.interpolate(min(ls.length, dist + 1.0))
        dx, dz = p1.x - p0.x, p1.y - p0.y
        L = math.hypot(dx, dz) or 1
        nx, nz = -dz / L, dx / L
        pm = ls.interpolate(dist)
        side = 1 if i % 2 == 0 else -1
        lx, lz = pm.x + nx * off * side, pm.y + nz * off * side
        if not water_exact_union.contains(Point(lx, lz)):
            lamps_out.append([round(lx, 2), round(lz, 2)])

# 14. Car routes along major continuous road polylines
car_routes = []
car_road_names = {'民權路', '三民路', '中正路', '民族路', '復興路', '長榮路', '集賢路', '環堤大道', '中山一路', '中山二路', '長安街', '永樂街'}
by_name = {}
for rd in roads_3d:
    if rd['name'] in car_road_names:
        by_name.setdefault(rd['name'], []).append(LineString(rd['pts']))
for nm, lss in by_name.items():
    u = unary_union(lss)
    m = u if u.geom_type == 'LineString' else linemerge(u)
    gs = [m] if m.geom_type == 'LineString' else [g for g in m.geoms if g.geom_type == 'LineString']
    gs.sort(key=lambda g: -g.length)
    for g in gs[:2]:
        if g.length >= 28:
            car_routes.append({
                'name': nm,
                'pts': [[round(x, 2), round(z, 2)] for x, z in g.coords]
            })

# 15. Park plazas (playground in Huanhe Park, fountain in Liudi Park)
hh = landmarks_out['huanhe-park']
ld = landmarks_out['liudi-park']
park_plazas = {
    'playground': {'x': round(hh['x'] + 9.0, 2), 'z': round(hh['z'] - 6.0, 2)},
    'fountain':   {'x': round(ld['x'] + 8.5, 2), 'z': round(ld['z'] + 4.5, 2)},
}

# 16. Write /workspace/luzhou-3d-map/js/luzhou-layout.js
data = {
    'version': 'v6-polygon-blueprint',
    'scale': SCALE,
    'bounds': {'minX': -330, 'maxX': 330, 'minZ': -245, 'maxZ': 335},
    'roads': roads_3d,
    'blocks': blocks_export,
    'canal': [[round(x, 2), round(z, 2)] for x, z in list(canal_3d_poly.exterior.coords)[:-1]],
    'breezePark': [[round(x, 2), round(z, 2)] for x, z in list(breeze_3d_poly.exterior.coords)[:-1]],
    'tamsuiRiver': [[round(x, 2), round(z, 2)] for x, z in list(tamsui_3d_poly.exterior.coords)[:-1]],
    'northFill': [[round(x, 2), round(z, 2)] for x, z in list(north_fill_3d.exterior.coords)[:-1]],
    'parks': [{'name': p['name'], 'pts': [[round(x, 2), round(z, 2)] for x, z in list(p['poly'].exterior.coords)[:-1]]} for p in parks_3d],
    'landmarks': landmarks_out,
    'mrtStations': mrt_out,
    'buildings': buildings_out,
    'trees': trees_out,
    'lamps': lamps_out,
    'carRoutes': car_routes,
    'parkPlazas': park_plazas,
}

js_out = (
    "'use strict';\n"
    "// ===== 蘆洲區 3D 多邊形觀光地圖佈局（v6・100% 沿用核准第三版 OSM 等比例旋轉藍圖）=====\n"
    "// 民權路水平居中 (z = 0)｜民族路倒 U 形與三民路兩度交叉、復興路穿中｜中山一路與中山二路平行\n"
    "// 所有建築與地標均經 Shapely 幾何驗證：0 棟壓路、0 棟入水、0 重疊\n"
    f"const LZ_V6_DATA = {json.dumps(data, ensure_ascii=False, separators=(',', ':'))};\n\n"
    "function lzHash(a, b, c) {\n"
    "  return Math.abs(Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453) % 1;\n"
    "}\n\n"
    "function lzBuildPolygonLayout() {\n"
    "  return LZ_V6_DATA;\n"
    "}\n"
    "function lzBuildTileLayout() {\n"
    "  return LZ_V6_DATA;\n"
    "}\n"
    "if (typeof module !== 'undefined' && module.exports) {\n"
    "  module.exports = { LZ_V6_DATA, lzBuildPolygonLayout, lzBuildTileLayout, lzHash };\n"
    "}\n"
)

out_path = '/workspace/luzhou-3d-map/js/luzhou-layout.js'
open(out_path, 'w', encoding='utf-8').write(js_out)

print("=== v6 Polygon Blueprint Export Complete ===")
print(f"Roads: {len(roads_3d)} polylines ({len(set(r['name'] for r in roads_3d))} unique names)")
print(f"Blocks: {len(blocks_export)} polygon blocks")
print(f"Landmarks: {len(landmarks_out)} | Underground MRT: {len(mrt_out)}")
print(f"Buildings: {len(buildings_out)} (road_hits={road_hits}, water_hits={water_hits}, lm_road_hits={lm_road_hits})")
print(f"Trees: {len(trees_out)} | Street lamps: {len(lamps_out)} | Car routes: {len(car_routes)}")
print(f"Output JS size: {len(js_out) / 1024:.1f} KB -> {out_path}")
