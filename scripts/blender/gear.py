"""Bước 3: giáp thân, đai, mũ, găng, tất. Giáp dựng thành tấm cong ôm thân; mũ là khối SDF (scripts/helmet.mjs) làm mịn trong Blender. Lưu gear.npz."""
import os
import sys
import bmesh
import bpy
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
import common as c
from common import ARMHOLE, K, D2, cut, faces_of, finish, hull, normals, press, piece, smooth, sub, unit
from mathutils import Vector
from mathutils.bvhtree import BVHTree

for o in list(bpy.data.objects): bpy.data.objects.remove(o)
sc, out = bpy.context.scene, {}
B = np.load(os.path.join(c.OUT, 'chung.npz')); P = B['body']; F = faces_of(B['body_f'])
A = np.load(os.path.join(c.OUT, 'jacket.npz')); JK = press(A['v'])  # dây vai, đai nằm trên mặt áo đã thả mô phỏng
skin = BVHTree.FromPolygons([Vector(p) for p in P], [q for q in F if all(abs(P[i][0]) < 0.235 and 0.9 < P[i][1] < 1.62 for i in q)])
tree = BVHTree.FromPolygons([Vector(p) for p in JK], [q.tolist() for q in A['f'] if (np.abs(JK[q][:, 0]) < 0.26).all()])
near = lambda v, a, w: np.exp(-(((v - a) / w) ** 2))


def grid(fn, nu, nv, wrap=False):
    u, v = np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nv)); p = fn(u.ravel(), v.ravel())
    f = [(j * nu + i, j * nu + i + 1, (j + 1) * nu + i + 1, (j + 1) * nu + i) for j in range(nv - 1) for i in range(nu - 1)]
    return p, f


def slab(name, p, f, thick, bevel, seg=3):
    """Tấm mút: đắp dày rồi bo tròn mép."""
    ob = c.new_mesh(name, p, f); bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    m = ob.modifiers.new('d', 'SOLIDIFY'); m.thickness = thick; m.offset = 1; m.use_even_offset = True
    m = ob.modifiers.new('b', 'BEVEL'); m.width = bevel; m.segments = seg; m.limit_method = 'ANGLE'; m.angle_limit = 0.9
    m = ob.modifiers.new('n', 'WEIGHTED_NORMAL')
    for m in list(ob.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
    return ob


def tube(name, pts, r, n=8, flat=1.0, up=None):
    """Dây tròn hoặc dẹt chạy theo đường gấp khúc."""
    pts = np.asarray(pts, float); t = unit(np.gradient(pts, axis=0)); v, f = [], []
    for i, (p, d) in enumerate(zip(pts, t)):
        a = up[i] if up is not None else np.array([0, 1.0, 0.001]); s = unit(np.cross(d, a)); a = np.cross(s, d)
        for k in range(n): w = 2 * np.pi * k / n; v.append(p + s * np.cos(w) * r * flat + a * np.sin(w) * r)
    for i in range(len(pts) - 1): f += [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for k in range(n)]
    f += [tuple(range(n))[::-1], tuple(range((len(pts) - 1) * n, len(pts) * n))]
    return c.new_mesh(name, v, f)


def keep(name, *obs):
    """Gộp các mảnh rồi lưu."""
    v, f, k = [], [], 0
    for o in obs:
        bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()  # mặt nào cũng quay ra ngoài
        q = c.coords(o); v.append(q); f += [[i + k for i in p.vertices] for p in o.data.polygons]; k += len(q)
    m = max(map(len, f)); out[name] = np.concatenate(v); out[name + '_f'] = np.array([q + [-1] * (m - len(q)) for q in f])
    print(name, len(out[name]), len(f))


# ---------- giáp: tấm màu ôm trước và hai bên sườn, hở lưng ----------
END = 2.62  # góc dừng ở lưng
top_y = lambda th: 1.412 - 0.062 * smooth(1.0, 0.7, np.abs(th)) - ARMHOLE * near(np.abs(th), 1.52, 0.42) - 0.012 * smooth(2.0, 2.5, np.abs(th))
bot_y = lambda th: 1.048 + 0.02 * smooth(0.5, 1.6, np.abs(th)) + 0.008 * smooth(1.8, 2.6, np.abs(th))
def panel(u, v, off=0.012):
    th = (u * 2 - 1) * END; y = bot_y(th) + (top_y(th) - bot_y(th)) * v
    p = hull(y, th); n = unit(np.stack([np.sin(th) * 1.0, 0 * y, np.cos(th) * 1.25], -1)); return p + n * off
p, f = grid(panel, 73, 19); shell = slab('panel', p, f, 0.022, 0.009)

# viền trắng chạy quanh mép tấm giáp
rim = np.concatenate([panel(np.linspace(0, 1, 90), np.ones(90), 0.022), panel(np.ones(16), np.linspace(1, 0, 16), 0.022)[1:], panel(np.linspace(1, 0, 90), np.zeros(90), 0.022)[1:], panel(np.zeros(16), np.linspace(0, 1, 16), 0.022)[1:]])
edge = tube('rim', rim, 0.007, 8, 1.3)

# vai trắng: hai dải bản rộng vắt qua vai, nối yếm trước với lưng
def cast(p, d):
    h, b = tree.ray_cast(Vector(p + d * 0.4), Vector(-d)), skin.ray_cast(Vector(p + d * 0.4), Vector(-d))
    return max([np.array(h[0])] * bool(h[0]) + [np.array(b[0]) + d * 0.012] * bool(b[0]) + [p], key=lambda q: q @ d)
pipes = []
def strap(s):
    def fn(u, v):
        res = []
        for a, b in zip(u, v):
            ph = -1.5 + 3.1 * b  # quanh trục ngang của vai: trước → đỉnh → sau
            x = s * (0.06 + 0.108 * a + 0.022 * abs(ph) * (0.35 - a)); o = np.array([x, 1.392, -0.006]); d = np.array([0, np.cos(ph), np.sin(-ph)])
            res.append(cast(o, d) + d * 0.0045)
        return np.array(res)
    p, f = grid(fn, 9, 31); q = p.reshape(31, 9, 3)
    for _ in range(6): q[1:-1] = q[1:-1] * 0.5 + (q[:-2] + q[2:]) * 0.25; q[:, 1:-1] = q[:, 1:-1] * 0.5 + (q[:, :-2] + q[:, 2:]) * 0.25
    pipes.extend(tube('pipe', q[:, k] + [s * (0.002 if k else -0.002), 0.007, 0], 0.0042, 6) for k in (0, -1))  # viền màu giáp chạy dọc hai mép vai
    return slab('strap', q.reshape(-1, 3), f if s > 0 else [t[::-1] for t in f], 0.013, 0.005)
def yoke(front):  # yếm trắng ngang ngực trên / lưng trên
    def fn(u, v):
        w = 0.98 if front else 0.8; th = (u * 2 - 1) * w + (0 if front else np.pi); lo = 1.335 + 0.057 * smooth(0.72, 0.95, np.abs(th)) if front else 1.392; y = lo + v * (1.446 - lo - (0.026 if front else 0.0) * near(u, 0.5, 0.2))
        p = hull(y, th); d = unit(np.stack([np.sin(th), 0 * y, np.cos(th) * 1.25], -1)); return p + d * (0.012 - 0.003 * v)[:, None]
    t = np.linspace(0.16, 0.84, 30); q = fn(t, np.ones(30)); q[:, 2] += 0.007 if front else -0.007; pipes.append(tube('pipe', q, 0.0042, 6))
    return slab('yoke', *grid(fn, 33, 7), 0.015, 0.006)  # yếm trước bản rộng, che ngực trên như giáp thi đấu
# dây chéo sau lưng
laces = []
for i in range(5):
    for s in (1, -1):
        y0, y1 = 1.09 + i * 0.062, 1.135 + i * 0.062; t = np.linspace(0, 1, 9); th = np.pi + s * (0.5 - t) * 2 * (np.pi - END); y = y0 + (y1 - y0) * t
        pp = hull(y, th); pp[:, 2] -= 0.017 + 0.003 * s; laces.append(tube('lace', pp, 0.0065, 6, 0.6))
keep('vest', edge, strap(1), strap(-1), yoke(True), yoke(False), *laces)
keep('panel', shell, *pipes)

# ---------- đai ----------
TH = np.linspace(0, 2 * np.pi, 65)
RB = np.array([max(np.hypot(*(cast(np.array([0, y, 0.004]), np.array([np.sin(t), 0, np.cos(t)])) - [0, y, 0.004])[[0, 2]]) for y in (0.995, 1.012, 1.03)) for t in TH[:-1]])
RB = np.minimum(RB, np.median(RB) * 1.45)
for _ in range(4): RB = np.maximum(RB, (np.roll(RB, 1) + np.roll(RB, -1)) / 2) * 0.5 + (np.roll(RB, 1) + np.roll(RB, -1)) * 0.25
RB = np.append(RB, RB[0])
def beltwrap(off, dy, tilt):
    def fn(u, v):
        th = u * 2 * np.pi; r = np.interp(th, TH, RB) + off
        return np.stack([np.sin(th) * r, 1.012 + dy + (v - 0.5) * 0.04 + tilt * np.sin(th), np.cos(th) * r + 0.004], 1)
    return slab('belt', *grid(fn, 65, 4), 0.0055, 0.0022, 2)
hem = 0.0015
front = RB[0] + 0.004 + hem
def ribbon(path, w, thick=0.006):
    path = np.asarray(path, float); t = np.linspace(0, 1, 26); s = np.linspace(0, 1, len(path)); ctr = np.stack([np.interp(t, s, path[:, i]) for i in range(3)], 1)
    for _ in range(5): ctr[1:-1] = ctr[1:-1] * 0.5 + (ctr[:-2] + ctr[2:]) * 0.25
    d = unit(np.gradient(ctr, axis=0)); side = unit(np.cross(d, [0, 0, 1.0]))
    v = np.concatenate([[q - k * w / 2, q, q + k * w / 2] for q, k in zip(ctr, side)]); f = [(i * 3 + j, i * 3 + j + 1, i * 3 + j + 4, i * 3 + j + 3) for i in range(25) for j in range(2)]
    return slab('tail', v, f, thick, 0.002, 2)
zf = front + 0.012
knot = c.new_mesh('knot', *grid(lambda u, v: np.stack([(u - 0.5) * 0.05, 1.012 + (v - 0.5) * 0.046, zf + 0.017 * np.sqrt(np.clip(1 - (2 * u - 1) ** 2 * 0.9, 0, 1)) * np.sqrt(np.clip(1 - (2 * v - 1) ** 2 * 0.9, 0, 1))], 1), 13, 9))
keep('belt', beltwrap(hem, 0.002, 0.003), beltwrap(hem + 0.006, -0.003, -0.002), knot,
     ribbon([[0.01, 1.012, zf + 0.006], [0.045, 0.985, zf + 0.014], [0.066, 0.9, zf + 0.022], [0.075, 0.79, zf + 0.026]], 0.038), ribbon([[-0.01, 1.01, zf + 0.004], [-0.04, 0.98, zf + 0.012], [-0.05, 0.91, zf + 0.02], [-0.062, 0.81, zf + 0.024]], 0.038))

# ---------- găng hở ngón, tất cảm biến hở mũi chân ----------
H = K['LeftHand']; ab = lambda p: np.array([abs(p[0]), p[1], p[2]]); at = lambda p: (ab(p) - H) @ D2
palm_f = [q for q in F if B['digit'][q].mean() < 0.42]  # chừa ngón
bm = piece(P, palm_f, lambda p: abs(p[0]) > 0.4 and -0.07 < at(p) < 0.125)
for s in (1, -1):
    m = np.array([s, 1, 1]); w = lambda v, s=s: v.x * s > 0
    cut(bm, (H + D2 * 0.086) * m, D2 * m, w); cut(bm, (H - D2 * 0.05) * m, -D2 * m, w)
glove = finish(bm, 'glove'); q = c.coords(glove); h = np.array([at(p) for p in q])
c.set_coords(glove, q + normals(glove) * (0.0035 + 0.004 * smooth(-0.005, 0.02, h) * smooth(0.086, 0.07, h) + 0.0015 * near(h, -0.02, 0.012))[:, None]); sub(glove, 1); keep('glove', glove)
bm = piece(P, F, lambda p: p[1] < 0.2)
cut(bm, (0, 0.15, 0), (0, 1, 0)); cut(bm, (0, 0.03, 0.118), (0, 0.12, 1))
sock = finish(bm, 'sock'); q = c.coords(sock); q = q + normals(sock) * (0.0035 - 0.013 * smooth(0.075, 0.11, q[:, 1]))[:, None];  # cổ tất thu nhỏ cho khỏi chọc qua ống quần
q[:, 1] = np.maximum(q[:, 1], 0.0165); c.set_coords(sock, q); keep('sock', sock)

# ---------- trọng tài: cổ áo, cà vạt, thắt lưng, giày ----------
v0, f0 = A['v'][:len(A['v0'])], faces_of(A['f0']); shirt = c.new_mesh('shirt', v0, [q for q in f0 if (v0[q, 1] > 0.998).all()])
bib = finish(piece(P, F, lambda p: 1.3 < p[1] < 1.545 and abs(p[0]) < 0.125 and p[2] > -0.09), 'bib'); q = c.coords(bib); c.set_coords(bib, q + normals(bib) * 0.002); keep('shirt', shirt, bib)
tree = BVHTree.FromPolygons([Vector(p) for p in A['v']], [q.tolist() for q in A['f'] if (np.abs(A['v'][q][:, 0]) < 0.24).all()])
def flap(u, v):  # cổ áo gập
    th = 0.16 + (2 * np.pi - 0.32) * u; fr = np.exp(-((np.minimum(th, 2 * np.pi - th) / 0.75) ** 2)); r = 0.066 + 0.036 * v
    return np.stack([np.sin(th) * (r + 0.004), 1.55 - 0.034 * v - 0.03 * fr - 0.034 * v * fr + 0.006 * np.cos(th - np.pi), np.cos(th) * (r + 0.004 * v) - 0.004 + 0.006 * fr], 1)
def tie(u, v):
    y = 1.488 - 0.42 * v; w = (0.018 + 0.026 * smooth(0.05, 0.85, v)) * (1 - smooth(0.93, 1.0, v) * 0.9); x = (u - 0.5) * 2 * w
    z = np.array([max(cast(np.array([k * ww, yy, 0.02]), np.array([0, 0, 1.0]))[2] for k in (-0.9, 0, 0.9)) for yy, ww in zip(y, w)]); return np.stack([x, y, z + 0.014 - 1.5 * x ** 2 + 0.008 * smooth(0.06, 0.0, v)], 1)
tp, tf = grid(tie, 7, 40); tp = tp.reshape(40, 7, 3)
for _ in range(4): tp[1:-1, :, 2] = tp[1:-1, :, 2] * 0.5 + (tp[:-2, :, 2] + tp[2:, :, 2]) * 0.25
kn = lambda u, v: np.stack([(u - 0.5) * (0.046 - 0.02 * v), 1.512 - 0.036 * v, 0.002 + tp[0, 3, 2] + 0.011 * np.sqrt(np.clip(1 - (2 * u - 1) ** 2 * 0.9, 0, 1))], 1)
keep('collar', slab('collar', *grid(flap, 41, 5), 0.0022, 0.0008, 1)); keep('tie', slab('tie', tp.reshape(-1, 3), tf, 0.0035, 0.0012, 2), slab('knot', *grid(kn, 9, 5), 0.004, 0.0015, 2))
RB = np.array([np.hypot(*(cast(np.array([0, 1.015, 0.004]), np.array([np.sin(t), 0, np.cos(t)])) - [0, 1.015, 0.004])[[0, 2]]) for t in TH]); RB += 0.007
for _ in range(4): RB[:-1] = np.maximum(RB[:-1], (np.roll(RB[:-1], 1) + np.roll(RB[:-1], -1)) / 2)
RB[-1] = RB[0]
keep('strapbelt', beltwrap(0, 0, 0))
bm = piece(P, F, lambda p: p[1] < 0.2); cut(bm, (0, 0.105, 0), (0, 1, 0)); bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary]); shoe = finish(bm, 'shoe')
bpy.context.view_layer.objects.active = shoe
def closed(grow):  # nở ra cho kẽ ngón chân dính lại, đúc lại lưới rồi thu về
    c.set_coords(shoe, c.coords(shoe) + normals(shoe) * grow); m = shoe.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = 0.0065; bpy.ops.object.modifier_apply(modifier='r')
    m = shoe.modifiers.new('s', 'SMOOTH'); m.iterations = 12; bpy.ops.object.modifier_apply(modifier='s')
closed(0.012); q = c.coords(shoe) - normals(shoe) * 0.004
q[:, 2] += 0.02 * smooth(0.06, 0.15, q[:, 2]); q[:, 1] = np.maximum(q[:, 1], 0.012); c.set_coords(shoe, q); shoe.data.shade_smooth(); keep('shoe', shoe)

np.savez(os.path.join(c.OUT, 'gear.npz'), **out)
