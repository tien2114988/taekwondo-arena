"""Bước 5: trải UV và nướng nếp vải (normal) + màu × bóng khuất cho toàn bộ trang phục. Ra raw/blender/cloth.json, cloth.png, cloth_n.png."""
import json
import os
import sys
import bmesh
import bpy
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
import common as c
from common import K, coords, faces_of, new_mesh, normals, press, smooth, under

SIZE, AO_N = 2048, int(os.environ.get('AO', 64))
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; c.gpu()
G, H = np.load(os.path.join(c.OUT, 'gear.npz')), json.load(open(os.path.join(c.OUT, 'helmet.json')))
WHITE, BLACK = (0.77, 0.78, 0.8), (0.022, 0.022, 0.025)
COL = dict(jacket=WHITE, pants=WHITE, vest=(0.88, 0.88, 0.89), glove=(0.84, 0.84, 0.85), sock=(0.62, 0.63, 0.65), panel=(0.9,) * 3, helmet=(0.9,) * 3, chin=(0.05,) * 3, belt=BLACK, shirt=(0.8, 0.83, 0.87), collar=(0.82, 0.85, 0.89), tie=(0.42, 0.02, 0.03), strapbelt=BLACK, shoe=(0.02, 0.02, 0.022))
REF = ('shirt', 'collar', 'tie', 'strapbelt', 'shoe')
low, high = {}, {}


def active(o):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o


def mod(o, kind, **kw):
    active(o); m = o.modifiers.new('m', kind)
    for k, v in kw.items(): setattr(m, k, v)
    bpy.ops.object.modifier_apply(modifier='m')


def tuck(v, f):
    """Quần thu vào dưới vạt áo cho khỏi thò ra ngoài; vuốt phẳng gấu và đáy quần."""
    ed = np.unique(np.sort(np.concatenate([f[:, [i, (i + 1) % 4]] for i in range(4)]), 1), axis=0); k = np.maximum(1 - smooth(0.17, 0.27, v[:, 1]), smooth(0.13, 0.07, np.abs(v[:, 0])) * smooth(0.76, 0.82, v[:, 1]))[:, None]; v = v.copy(); y0 = v[:, 1].copy()
    deg = np.bincount(ed.ravel(), minlength=len(v))[:, None]
    for _ in range(60):
        s = np.zeros_like(v); np.add.at(s, ed[:, 0], v[ed[:, 1]]); np.add.at(s, ed[:, 1], v[ed[:, 0]]); v += (s / deg - v) * k * 0.6
    v[:, 1] -= 0.03 * (1 - smooth(0.12, 0.27, y0))  # vuốt làm gấu co lên, kéo lại
    t = new_mesh('t', v, f); q = v - normals(t) * (0.02 * smooth(0.76, 0.82, v[:, 1]) * smooth(0.03, 0.1, np.abs(v[:, 0])))[:, None]; bpy.data.objects.remove(t); return q


for n in ('jacket', 'pants'):
    d = np.load(os.path.join(c.OUT, n + '.npz')); f0 = faces_of(d['f0']); vh = d['v'] if n == 'pants' else press(d['v']); vl = vh[:len(d['v0'])]
    if n == 'jacket': u = np.minimum(under(vl), under(vl + [0, 0.05, 0])); w = np.array([min(u[q]) for q in f0]); f0 = [q for q, k in zip(f0, w) if k < 0.98]  # khuất hẳn dưới giáp thì bỏ, chừa 5 cm sát mép cho lúc giơ tay
    else: f0 = [q for q in f0 if vl[q, 1].min() < 0.985]; vh = tuck(vh, d['f']); vl = vh[:len(vl)]
    low[n] = new_mesh(n, vl, f0); high[n] = new_mesh(n + '_h', vh, d['f']); mod(high[n], 'SUBSURF', levels=1)
e = {}
for q in np.load(os.path.join(c.OUT, 'jacket.npz'))['f0']:  # mép cổ áo để viền đen
    q = q[q >= 0]
    for a, b in zip(q, np.roll(q, -1)): k = (min(a, b), max(a, b)); e[k] = e.get(k, 0) + 1
J = coords(low['jacket']); rim = {i for k, v in e.items() if v == 1 for i in k if J[i][1] > 1.33 and abs(J[i][0]) < 0.14}; seg = np.array([(J[a], J[b]) for (a, b), v in e.items() if v == 1 and a in rim and b in rim])
def to_rim(p):
    a, d = seg[:, 0], seg[:, 1] - seg[:, 0]; t = np.clip(((p - a) * d).sum(1) / (d * d).sum(1), 0, 1); return np.sqrt((((a + t[:, None] * d) - p) ** 2).sum(1).min())
at = low['jacket'].data.attributes.new('neck', 'FLOAT', 'POINT'); at.data.foreach_set('value', [to_rim(p) for p in J])
for n in ('vest', 'belt', 'glove', 'sock', 'panel') + REF: low[n] = new_mesh(n, G[n], faces_of(G[n + '_f'])); high.setdefault(n)
# giáp: hai đường may dọc ngực, hai đường bên sườn, một đường ngang trên bụng; cạnh rãnh có mũi chỉ
hp = high['panel'] = new_mesh('panel_h', G['panel'], faces_of(G['panel_f'])); mod(hp, 'SUBSURF', levels=3, subdivision_type='SIMPLE'); p = coords(hp); th, y = np.arctan2(p[:, 0], p[:, 2]), p[:, 1]; r = np.hypot(p[:, 0], p[:, 2])
line_x = np.min([np.abs(np.abs(th) - a - b * (y - 1.05)) * r for a, b in ((0.62, 0.25), (1.38, 0.0), (2.1, 0.0))], 0); line_y = np.where(np.abs(th) < 0.62 + 0.25 * (y - 1.05), np.abs(y - 1.135), 1); gap = np.minimum(line_x, line_y); run = np.where(line_x < line_y, y, th * r)
c.set_coords(hp, p - normals(hp) * (0.0024 * np.exp(-(gap / 0.0026) ** 2) - 0.0012 * np.exp(-(((gap - 0.0075) / 0.0011) ** 2)) * (np.sin(run * 1100) > -0.3))[:, None])
high['helmet'] = new_mesh('helmet_h', H['helmet']['v'], H['helmet']['f']); mod(high['helmet'], 'SMOOTH', iterations=3)
def light(src, name, faces):
    o = bpy.data.objects.new(name, src.data.copy()); sc.collection.objects.link(o); mod(o, 'DECIMATE', ratio=faces / len(o.data.polygons)); return o
v = coords(high['helmet']); low['helmet'] = light(high['helmet'], 'helmet', 11000)
low['chin'] = new_mesh('chin', H['strap']['v'], H['strap']['f']); mod(low['chin'], 'DECIMATE', ratio=0.25); high['chin'] = None
for n, r in (('shoe', 0.3), ('glove', 1.0)):
    if r < 1: mod(low[n], 'DECIMATE', ratio=r)

# ---------- UV chung một ảnh ----------
names = list(low); tmp = []
for i, n in enumerate(names):
    o = low[n]; o.data.uv_layers.new(name='UVMap'); t = o.copy(); t.data = o.data.copy(); sc.collection.objects.link(t); tmp.append(t)
bpy.ops.object.select_all(action='DESELECT')
for t in tmp: t.select_set(True)
bpy.context.view_layer.objects.active = tmp[0]; bpy.ops.object.join(); J1 = tmp[0]
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.0, scale_to_bounds=False)
bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
uv = np.empty(len(J1.data.loops) * 2); J1.data.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); at = 0
for n in names:  # mặt trong, mảnh nhỏ ít thấy: cho ít điểm ảnh hơn
    k = len(low[n].data.loops); uv[at:at + k] *= {'helmet': 1.15, 'panel': 0.8, 'belt': 0.8, 'shoe': 0.7, 'shirt': 0.7, 'strapbelt': 0.6, 'tie': 0.8, 'chin': 0.8}.get(n, 1.0); at += k
J1.data.uv_layers.active.data.foreach_set('uv', uv.ravel()); active(J1)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.uv.pack_islands(rotate=True, scale=True, margin=0.0022, margin_method='FRACTION', shape_method='AABB'); bpy.ops.object.mode_set(mode='OBJECT')
J1.data.uv_layers.active.data.foreach_get('uv', uv.ravel() if False else (buf := np.empty(uv.size))); uv = buf.reshape(-1, 2); at = 0; UV = {}
for n in names: k = len(low[n].data.loops); UV[n] = uv[at:at + k]; low[n].data.uv_layers[0].data.foreach_set('uv', UV[n].ravel()); at += k
bpy.data.objects.remove(J1); print('UV xong, phủ', len(uv)); sys.stdout.flush()

# ---------- nướng ----------
img = {k: bpy.data.images.new(k, SIZE, SIZE, float_buffer=k == 'n') for k in ('n', 'ao', 'col')}
for k in ('n', 'ao'): img[k].colorspace_settings.name = 'Non-Color'
img['n'].generated_color = (0.5, 0.5, 1, 1); img['ao'].generated_color = (1, 1, 1, 1); img['col'].generated_color = (*WHITE, 1)  # mặt quá nhỏ không nướng tới thì trắng, không thành vết đen
def material(n):
    m = bpy.data.materials.new(n); m.use_nodes = True; t, l = m.node_tree.nodes, m.node_tree.links; t.clear(); out, em, tgt = t.new('ShaderNodeOutputMaterial'), t.new('ShaderNodeEmission'), t.new('ShaderNodeTexImage'); tgt.name = 'tgt'; t.active = tgt
    em.inputs[0].default_value = (*COL[n], 1); l.new(em.outputs[0], out.inputs[0])
    if n == 'jacket':
        a, r, x = t.new('ShaderNodeAttribute'), t.new('ShaderNodeMapRange'), t.new('ShaderNodeMix'); a.attribute_name = 'neck'; x.data_type = 'RGBA'; r.inputs[1].default_value, r.inputs[2].default_value = 0.0265, 0.0275
        l.new(a.outputs['Fac'], r.inputs[0]); l.new(r.outputs[0], x.inputs[0]); x.inputs[6].default_value, x.inputs[7].default_value = (*BLACK, 1), (*WHITE, 1); l.new(x.outputs[2], em.inputs[0])
    return m
for n, o in low.items(): o.data.materials.append(material(n))
B = np.load(os.path.join(c.OUT, 'chung.npz')); skin = new_mesh('skin', B['body'], faces_of(B['body_f']))
sc.world = sc.world or bpy.data.worlds.new('w'); sc.world.light_settings.distance = 0.09
def bake(n, kind, key, src=None, samples=1, **kw):
    o = low[n]; active(o); o.hide_render = False; o.data.materials[0].node_tree.nodes['tgt'].image = img[key]; sc.cycles.samples = samples
    if src: src.select_set(True); src.hide_render = False
    bpy.ops.object.bake(type=kind, use_clear=False, margin=6, use_selected_to_active=bool(src), **(dict(cage_extrusion=0.006, max_ray_distance=0.016) if src else {}), **kw)
for n in names:
    for o in list(low.values()) + [h for h in high.values() if h]: o.hide_render = True
    bake(n, 'EMIT', 'col')
    if high[n]: bake(n, 'NORMAL', 'n', high[n], 1)
    mates = [m for m in names if (m in REF) == (n in REF) or (n in REF and m == 'pants')]
    for m in mates:
        if m != n and {m, n} != {'jacket', 'pants'}: (high[m] or low[m]).hide_render = False
    if n in ('helmet', 'chin'): low['vest'].hide_render = True
    skin.hide_render = n in ('helmet', 'pants', 'jacket')
    bake(n, 'AO', 'ao', high[n], AO_N); print(n, len(low[n].data.polygons)); sys.stdout.flush()


def px(k): a = np.empty(SIZE * SIZE * 4, np.float32); img[k].pixels.foreach_get(a); return a.reshape(SIZE, SIZE, 4)
ao = px('ao')[..., :3].mean(-1, keepdims=True); out = px('col').copy(); lin = 0.42 + 0.58 * np.clip(ao * 1.1, 0, 1)
out[..., :3] *= lin ** [0.92, 0.96, 1.0]; out[..., 3] = 1
nrm = px('n').copy(); nrm[..., 3] = 1
for k, a in (('cloth', out), ('cloth_n', nrm)):
    im = bpy.data.images.new(k, SIZE, SIZE); im.colorspace_settings.name = 'Non-Color' if k == 'cloth_n' else 'sRGB'; im.pixels.foreach_set(np.clip(a, 0, 1).ravel()); im.filepath_raw = os.path.join(c.OUT, k + '.png'); im.file_format = 'PNG'; im.save()
res = {}
for n in names:
    t = UV[n].copy(); t[:, 1] = 1 - t[:, 1]; res[n] = c.export(coords(low[n]), normals(low[n]), [list(p.vertices) for p in low[n].data.polygons], t)
json.dump(res, open(os.path.join(c.OUT, 'cloth.json'), 'w')); print({k: len(v['f']) for k, v in res.items()})
