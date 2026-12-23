"""Bước 2: may áo, quần võ phục từ chính thân người rồi thả mô phỏng vải cho ra nếp thật. Chạy: uniform.py -- pants | jacket  (song song được). Lưu raw/blender/<mảnh>.npz."""
import os
import sys
import bmesh
import bpy
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
import common as c
from common import K, D1, D2, cut, finish, normals, piece, smooth, sub, unit

for o in list(bpy.data.objects): bpy.data.objects.remove(o)
sc = bpy.context.scene
B = np.load(os.path.join(c.OUT, 'chung.npz'))
P = B['body']; F = [[i for i in q if i >= 0] for q in B['body_f']]
FRAMES = int(os.environ.get('FRAMES', 34))
WHAT = sys.argv[-1]


def axis(p, a, b):
    """(vị trí dọc trục 0..1, điểm trên trục, véc tơ hướng ra)"""
    d = b - a; t = np.clip((p - a) @ d / (d @ d), 0, 1.2)[:, None]; q = a + t * d
    return t[:, 0], q, p - q


def even(ob, faces):
    """Chia lại lưới thành ô vuông đều: lưới người dày ở ngực, tay sẽ làm vải dúm."""
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    print(bpy.ops.object.quadriflow_remesh(use_preserve_boundary=True, use_preserve_sharp=False, smooth_normals=False, mode='FACES', target_faces=faces, seed=1), len(ob.data.polygons))
    bpy.ops.object.shade_smooth()


def edge_dist(ob):
    """Khoảng cách tới gấu gần nhất."""
    bm = bmesh.new(); bm.from_mesh(ob.data); rim = c.to_game([v.co[:] for v in bm.verts if v.is_boundary]); bm.free(); q = c.coords(ob)
    return np.sqrt(np.min([((q - r) ** 2).sum(1) for r in rim], 0))


def drape(ob, colliders, pin, grow, stiff):
    g = ob.vertex_groups.new(name='pin')
    for i in np.nonzero(pin > 0.01)[0]: g.add([int(i)], float(pin[i]), 'REPLACE')
    h = ob.vertex_groups.new(name='hem')  # sát gấu thì vải không rộng thêm, khỏi dợn sóng như viền ren
    y = c.coords(ob)[:, 1]; near = np.array([1 - smooth(0.02, 0.06, np.abs(y - 1.012)) for y in y]) if WHAT == 'jacket' else pin
    for i, d in enumerate(edge_dist(ob)): h.add([i], float(max(1 - smooth(0.015, 0.09, d), smooth(0, 0.3, near[i]))), 'REPLACE')
    for o in colliders:
        o.modifiers.new('col', 'COLLISION'); o.collision.thickness_outer = 0.004; o.collision.cloth_friction = 12
    m = ob.modifiers.new('cloth', 'CLOTH'); s = m.settings; s.quality = 7; s.mass = 0.22; s.air_damping = 2.5
    s.tension_stiffness = s.compression_stiffness = 18; s.shear_stiffness = 6; s.bending_stiffness = stiff; s.tension_damping = s.compression_damping = 12
    s.vertex_group_mass = 'pin'; s.vertex_group_shrink = 'hem'; s.shrink_min = -grow; s.shrink_max = 0; s.pin_stiffness = 1
    k = m.collision_settings; k.collision_quality = 3; k.distance_min = 0.003; k.use_self_collision = True; k.self_distance_min = 0.0025
    m.point_cache.frame_end = FRAMES; sc.frame_end = FRAMES
    for f in range(1, FRAMES + 1): sc.frame_set(f)
    bpy.context.view_layer.objects.active = ob; bpy.ops.object.modifier_apply(modifier='cloth'); sc.frame_set(1)


def save(ob, low):
    np.savez(os.path.join(c.OUT, WHAT + '.npz'), v=c.coords(ob), f=np.array([p.vertices[:] for p in ob.data.polygons]), v0=c.to_game([v.co[:] for v in low.vertices]), f0=np.array([list(p.vertices) + [-1] * (4 - len(p.vertices)) for p in low.polygons]))
    print(WHAT, len(ob.data.polygons)); sys.stdout.flush(); os._exit(0)


body = c.new_mesh('body', P, F)

# ---------- quần ----------
bm = piece(P, F, lambda p: 0.0 < p[1] < 1.12 and abs(p[0]) < 0.32 and (p[1] < 0.95 or abs(p[0]) < 0.24))
cut(bm, (0, 0.092, 0), (0, -1, 0)); cut(bm, (0, 1.045, 0), (0, 1, 0))
pants = finish(bm, 'pants')
p, n = c.coords(pants), normals(pants)
hip = smooth(0.8, 0.95, p[:, 1]); side = np.where(p[:, 0] > 0, 1, -1)
leg = p.copy()
for sd, nm in ((1, 'Left'), (-1, 'Right')):
    m = side == sd; a, k, f = K[nm + 'UpLeg'], K[nm + 'Leg'], K[nm + 'Foot'] + np.array([0, 0, 0.012])
    up = p[:, 1] > k[1]
    for sel, x, y, r0, r1 in ((m & up, a, k, 0.1, 0.082), (m & ~up, k, f, 0.082, 0.086)):
        t, q, v = axis(p[sel], x, y); r = np.linalg.norm(v, axis=1); R = r0 + (r1 - r0) * np.clip(t, 0, 1)
        leg[sel] = q + unit(v) * np.maximum(r + 0.012, R)[:, None]
q = (p + n * 0.01) * hip[:, None] + leg * (1 - hip[:, None])
q[:, 0] = np.where(np.abs(p[:, 0]) < 0.004, p[:, 0], np.where(side > 0, np.maximum(q[:, 0], 0.004), np.minimum(q[:, 0], -0.004)))
c.set_coords(pants, q)
if WHAT == 'pants':
    sub(pants, 1); low = pants.data.copy(); sub(pants, 1)
    q = c.coords(pants); drape(pants, [body], np.maximum(smooth(0.99, 1.02, q[:, 1]), 0.7 * (1 - smooth(0.0, 0.05, edge_dist(pants))) * (q[:, 1] < 0.3)), 0.085, 0.5); save(pants, low)

# ---------- áo ----------
bm = piece(P, F, lambda p: p[1] > 0.93 and p[1] < 1.62 and (abs(p[0]) > 0.24 or p[1] > 0.96))
W0 = 0.99
for s in (1, -1):
    m = np.array([s, 1, 1]); cut(bm, (K['LeftHand'] - D2 * 0.03) * m, D2 * m, where=lambda v: v.x * s > 0.26)
cut(bm, (0, W0, 0), (0, -1, 0), where=lambda v: abs(v.x) < 0.26)
SL = 0.5
for s in (1, -1): cut(bm, (0, 1.365, 0), (-s, SL, 0), where=lambda v: v.x * s > -0.01 and v.z > 1.34 and abs(v.x) < 0.14, clear=False)
cut(bm, (0, 1.512, -0.05), (0, 1, 0.35), where=lambda v: abs(v.x) < 0.16 and v.z > 1.42, clear=False)
def open_neck(v):
    x, y, z = abs(v.x), v.z, -v.y; back = (y - 1.512) + (z + 0.05) * 0.35
    return y > 1.36 and x < (y - 1.365) * SL and (z > -0.012 or back > 0)
bmesh.ops.delete(bm, geom=[f for f in bm.faces if open_neck(f.calc_center_median())], context='FACES')
# vạt áo: kéo dài mép eo xuống rồi xẻ hai bên hông
loop = [e for e in bm.edges if e.is_boundary and all(abs(v.co.z - W0) < 1e-4 and abs(v.co.x) < 0.26 for v in e.verts)]
RINGS = 9
for i in range(1, RINGS + 1):
    new = bmesh.ops.extrude_edge_only(bm, edges=loop)['geom']; vs = [v for v in new if isinstance(v, bmesh.types.BMVert)]; loop = [e for e in new if isinstance(e, bmesh.types.BMEdge)]
    k0, k1 = ((i - 1) / RINGS) ** 0.7, (i / RINGS) ** 0.7
    for v in vs: v.co.z = W0 - 0.235 * i / RINGS; v.co.x *= (1 + 0.3 * k1) / (1 + 0.3 * k0); v.co.y *= (1 + 0.42 * k1) / (1 + 0.42 * k0)
bm.verts.ensure_lookup_table(); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
for s in (1, -1):
    low = [v for v in bm.verts if v.co.z < 0.9 and v.co.x * s > 0.1]; best = min((v for v in low), key=lambda v: abs(np.arctan2(v.co.y + 0.0, abs(v.co.x))) + (v.co.z - 0.755) * 5)
    line, v = [], best
    while v:  # leo theo cạnh đứng từ gấu áo
        e = max(v.link_edges, key=lambda e: e.other_vert(v).co.z - v.co.z); o = e.other_vert(v)
        if o.co.z > 0.915: break
        line.append(e); v = o
    bmesh.ops.split_edges(bm, edges=line)
jacket = finish(bm, 'jacket')
p, n = c.coords(jacket), normals(jacket)
ax = np.abs(p) * [1, 0, 0] + p * [0, 1, 1]; sg = np.where(p[:, 0] > 0, 1, -1)
q = p + n * (0.012 * smooth(1.0, 1.06, p[:, 1]) + 0.004)[:, None]
up = (ax - K['LeftForeArm']) @ unit(D1 + D2) < 0
arm = smooth(0.03, 0.11, (ax - K['LeftArm']) @ D1) * (ax[:, 0] > 0.19)
sl = ax.copy()
for sel, a, b, r0, r1 in ((up, K['LeftArm'], K['LeftForeArm'], 0.062, 0.056), (~up, K['LeftForeArm'], K['LeftHand'], 0.056, 0.051)):
    t, o, v = axis(ax[sel], a, b); r = np.linalg.norm(v, axis=1); sl[sel] = o + unit(v) * np.maximum(r + 0.012, r0 + (r1 - r0) * np.clip(t, 0, 1))[:, None]
sl[:, 0] *= sg; q = q * (1 - arm[:, None]) + sl * arm[:, None]
c.set_coords(jacket, q); even(jacket, 5600); low = jacket.data.copy(); sub(jacket, 1)
q = c.coords(jacket)
pin = (1 - smooth(0.014, 0.024, np.abs(q[:, 1] - 1.012))) * (np.abs(q[:, 0]) < 0.26)
drape(jacket, [body, pants], pin, 0.085, 0.5); save(jacket, low)
