"""Dùng chung: đổi trục, đưa người MakeHuman về khung xương của game, dựng/đọc lưới. Toạ độ trong các hàm là của game (Y lên, mặt nhìn +Z)."""
import json
import os
import bmesh
import bpy
import numpy as np
from mathutils import Vector
try:
    from bl_ext.user_default.mpfb.services import HumanService  # chỉ bước 1 cần
except ImportError:
    HumanService = None

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'raw', 'blender')  # kết quả trung gian cho build-character.mjs
os.makedirs(OUT, exist_ok=True)
K = {k: np.array(v) for k, v in json.load(open(os.path.join(OUT, 'pose.json'))).items()}
D1, D2 = (lambda a: a / np.linalg.norm(a))(K['LeftForeArm'] - K['LeftArm']), (lambda a: a / np.linalg.norm(a))(K['LeftHand'] - K['LeftForeArm'])


def to_game(co):
    co = np.asarray(co); return np.stack([co[:, 0], co[:, 2], -co[:, 1]], 1)


def to_bl(co):
    co = np.asarray(co); return np.stack([co[:, 0], -co[:, 2], co[:, 1]], 1)


def smooth(a, b, v):
    t = np.clip((np.asarray(v) - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def coords(ob, evaluated=False):
    me = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh() if evaluated else ob.data
    a = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', a)
    return to_game(a.reshape(-1, 3))


def set_coords(ob, p):
    ob.data.vertices.foreach_set('co', to_bl(p).ravel()); ob.data.update()


def new_mesh(name, v, f, uv=None):
    me = bpy.data.meshes.new(name); me.from_pydata(to_bl(v).tolist(), [], [list(map(int, q)) for q in f])
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    if uv is not None: me.uv_layers.new(name='UVMap').data.foreach_set('uv', np.asarray(uv, float).ravel())
    me.shade_smooth()
    return ob


def rot_between(a, b):
    a, b = unit(a), unit(b); v, c = np.cross(a, b), a @ b
    k = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + k + k @ k / (1 + c)


def conform(base, parts):
    """Uốn người theo khung xương K của game. Trả về ({tên: toạ độ}, trọng số theo xương Mixamo của lưới gốc, khớp trước khi uốn)."""
    rig = HumanService.add_builtin_rig(base, 'mixamo'); rig.data.pose_position = 'REST'
    for m in list(base.modifiers):
        if m.type != 'ARMATURE': base.modifiers.remove(m)
    p = coords(base, True); s = 1.8 / base_height(base, p)
    J = {b.name.split(':')[1]: to_game([b.head_local])[0] * s for b in rig.data.bones}
    child = {'Arm': 'ForeArm', 'ForeArm': 'Hand', 'UpLeg': 'Leg', 'Leg': 'Foot', 'Foot': 'ToeBase'}
    M, dz = {}, K['Head'][2] - J['Head'][2]
    for n in J:
        side = 'Left' if n.startswith('Left') else 'Right' if n.startswith('Right') else ''
        k = n[len(side):]
        if n not in K:  # ngón tay, ngón chân, đỉnh đầu theo xương mẹ
            continue
        R, src, dst = np.eye(3), J[n], K[n]
        if k in child:
            a, b = J[side + child[k]] - J[n], K[side + child[k]] - K[n]
            u = unit(a); R = rot_between(a, b) if k != 'Foot' else np.eye(3)
            if k != 'Foot': R = R @ (np.eye(3) + np.outer(u, u) * (np.linalg.norm(b) / np.linalg.norm(a) - 1))
        elif k != 'Hand':  # thân, cổ, vai: giữ đường cong lưng của người thật, chỉ dời đều theo trục trước sau
            dst = np.array([dst[0] if side else 0, dst[1], src[2] + dz - {'Neck': 0.012, 'Head': 0.026}.get(n, 0)]); src = np.array([src[0] if side else 0, src[1], src[2]])
        M[n] = (R, src, dst)
    for sd in ('Left', 'Right'): M[sd + 'Hand'] = (rot_between(J[sd + 'HandMiddle1'] - J[sd + 'Hand'], K[sd + 'Hand'] - K[sd + 'ForeArm']), J[sd + 'Hand'], K[sd + 'Hand'])
    for sd in ('Left', 'Right'): M[sd + 'ToeBase'] = M[sd + 'Foot']
    def owner(n):
        b = rig.data.bones['mixamorig:' + n]
        while b.name.split(':')[1] not in M: b = b.parent
        return b.name.split(':')[1]
    def bend(ob, q):
        gi = {g.index: owner(g.name.split(':')[1]) for g in ob.vertex_groups if g.name.startswith('mixamorig:')}
        names = sorted(M); W = np.zeros((len(q), len(names)))
        for v in ob.data.vertices:
            for g in v.groups:
                if g.group in gi: W[v.index, names.index(gi[g.group])] += g.weight
        W[W.sum(1) == 0, names.index('Hips' if gi else 'Head')] = 1  # mắt, mày không có xương riêng: theo đầu
        W /= W.sum(1, keepdims=True)
        out = np.zeros_like(q)
        for i, n in enumerate(names):
            R, a, b = M[n]; out += W[:, i:i + 1] * ((q - a) @ R.T + b)
        return out, dict(zip(names, W.T))
    res, W = {}, None
    res['body'], W = bend(base, fist(base, rig, p * s, s))
    for k, o in parts.items(): res[k] = bend(o, coords(o, True) * s)[0]
    return res, W


CURL = {'Index': (0.8, 1.15, 0.75), 'Middle': (0.95, 1.2, 0.8), 'Ring': (1.05, 1.25, 0.8), 'Pinky': (1.1, 1.25, 0.8), 'Thumb': (0.45, 0.65, 0.7)}


def fist(base, rig, p, s):
    """Nắm hờ hai bàn tay, từng đốt ngón xoay quanh trục ngang bàn tay."""
    gi = {g.name.split(':')[1]: g.index for g in base.vertex_groups if g.name.startswith('mixamorig:')}
    W = np.zeros((len(p), len(base.vertex_groups)))
    for v in base.data.vertices:
        for g in v.groups: W[v.index, g.group] = g.weight
    head = lambda n: to_game([rig.data.bones['mixamorig:' + n].head_local])[0] * s
    def turn(ax, a):
        k = np.array([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]]); return np.eye(3) + np.sin(a) * k + (1 - np.cos(a)) * k @ k
    out = p.copy()
    for sd in ('Left', 'Right'):
        h = sd + 'Hand'; along = unit(head(h + 'Middle1') - head(h)); across = unit(head(h + 'Index1') - head(h + 'Pinky1')); palm = unit(np.cross(along, across)) * (1 if sd == 'Right' else -1)
        ax0 = -unit(np.cross(along, palm))
        for f, ang in CURL.items():
            ax, R, t = ax0, np.eye(3), np.zeros(3)
            for i, a in enumerate(ang, 1):
                if f == 'Thumb': ax = -unit(np.cross(head(h + f + '3') - head(h + f + '1'), palm + across * 0.9))
                o = head(h + f + str(i)); r = turn(ax, a) if i > 1 or f == 'Thumb' else turn(ax, a) @ rot_between(head(h + f + '2') - o, along); R2 = R @ r; t = R @ (o - r @ o) + t; R = R2
                w = W[:, gi[h + f + str(i)]][:, None]; out += w * (p @ R.T + t - p)
    return out


def group(base, name):
    i = base.vertex_groups[name].index
    return np.array([any(g.group == i for g in v.groups) for v in base.data.vertices])


def base_height(base, p):
    b = p[group(base, 'body')]; return b[:, 1].max() - b[:, 1].min()


g2b = lambda p: Vector((p[0], -p[2], p[1]))


def cut(bm, p, n, where=lambda v: True, clear=True):
    """Cắt lưới bằng mặt phẳng qua p; bỏ phần phía n nếu clear."""
    geom = [x for x in bm.faces if where(x.calc_center_median())]
    es = {e for f in geom for e in f.edges}; vs = {v for f in geom for v in f.verts}
    bmesh.ops.bisect_plane(bm, geom=list(vs) + list(es) + geom, dist=1e-5, plane_co=g2b(p), plane_no=g2b(n), clear_outer=clear)


def piece(P, F, keep):
    """Lấy phần lưới có mọi đỉnh thoả keep."""
    bm = bmesh.new(); vs = [bm.verts.new(g2b(p)) for p in P]
    for q in F:
        if all(keep(P[i]) for i in q): bm.faces.new([vs[i] for i in q])
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    return bm


def finish(bm, name):
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0015)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); me.shade_smooth()
    return ob


def normals(ob):
    n = np.empty(len(ob.data.vertices) * 3); ob.data.vertices.foreach_get('normal', n); return to_game(n.reshape(-1, 3))


def sub(ob, n, kind='CATMULL_CLARK'):
    m = ob.modifiers.new('s', 'SUBSURF'); m.levels = m.render_levels = n; m.subdivision_type = kind; m.boundary_smooth = 'PRESERVE_CORNERS'
    bpy.context.view_layer.objects.active = ob; bpy.ops.object.modifier_apply(modifier='s')


def hull(y, th):
    """Bán kính thân (đã làm phẳng chỗ lõm) theo cao độ và góc quanh thân, 0 = trước ngực. Giáp ôm theo khối này."""
    a = 0.166 + 0.012 * smooth(1.1, 1.36, y); b = 0.119 + 0.012 * smooth(1.1, 1.3, y) - 0.012 * smooth(1.38, 1.5, y); cz = 0.006 - 0.006 * smooth(1.2, 1.45, y)
    e = 2.5; r = (np.abs(np.sin(th) / a) ** e + np.abs(np.cos(th) / b) ** e) ** (-1 / e)
    return np.stack([r * np.sin(th), y, r * np.cos(th) + cz], -1)


ARMHOLE = 0.155  # nách giáp khoét sâu bao nhiêu; nông hơn nách áo thì vải thò ra ngoài giáp


def under(p):
    """0..1: điểm nằm dưới tấm giáp sâu bao nhiêu (1 = khuất hẳn)."""
    th = np.abs(np.arctan2(p[:, 0], p[:, 2])); y = p[:, 1]
    ax, ay = np.abs(p[:, 0]) - K['LeftArm'][0], y - K['LeftArm'][1]  # ống tay sát nách nằm ngoài giáp, chừa ra
    sleeve = smooth(0.02, 0.07, ax * D1[0] + ay * D1[1]) * smooth(0.13, 0.16, np.abs(p[:, 0])) * smooth(0.145, 0.115, ax * D1[1] - ay * D1[0])
    return (1 - sleeve) * smooth(1.04, 1.075, y) * smooth(1.43, 1.40, y + ARMHOLE * np.exp(-(((th - 1.52) / 0.42) ** 2))) * smooth(2.66, 2.5, th) * (np.abs(p[:, 0]) < 0.24)


def press(p):
    """Ép vải nằm gọn trong mặt trong của giáp."""
    q = p.copy(); th = np.arctan2(p[:, 0], p[:, 2]); h = hull(p[:, 1], th); r, R = np.hypot(p[:, 0], p[:, 2]), np.hypot(h[:, 0], h[:, 2]) + 0.006
    k = under(p) * np.clip((r - R) / np.maximum(r, 1e-6), 0, 1); q[:, 0] *= 1 - k; q[:, 2] *= 1 - k
    return q


faces_of = lambda a: [[int(i) for i in q if i >= 0] for q in a]


def person(who):
    """Phần khai trong people.py, không cần MPFB."""
    import ast
    t = ast.parse(open(os.path.join(os.path.dirname(__file__), 'people.py')).read())
    d = next(n.value for n in t.body if isinstance(n, ast.Assign) and n.targets[0].id == 'PEOPLE'); return eval(compile(ast.Expression(d), 'people', 'eval'))[who]


def gpu():
    p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'METAL'; p.get_devices()
    for d in p.devices: d.use = True
    bpy.context.scene.cycles.device = 'GPU'


def export(v, n, faces, uv, morph=None, tag=None, col=None):
    """Tách đỉnh theo UV, chia tam giác; mảng số gọn cho build-character.mjs (UV gốc ở góc trên trái)."""
    key, src, uvs, tri, li = {}, [], [], [], 0
    for f in faces:
        ix = []
        for i in f:
            k = (i, round(float(uv[li][0]), 5), round(float(uv[li][1]), 5)); li += 1
            if k not in key: key[k] = len(src); src.append(i); uvs.append(k[1:])
            ix.append(key[k])
        for j in range(1, len(ix) - 1): tri.append([ix[0], ix[j], ix[j + 1]])
    r = {'p': np.asarray(v)[src].round(5).tolist(), 'n': np.asarray(n)[src].round(4).tolist(), 'uv': uvs, 'f': tri}
    if morph is not None: r['morph'] = np.asarray(morph)[src].round(5).tolist()
    if tag is not None: r['tag'] = [tag[i] for i in src]
    return r
