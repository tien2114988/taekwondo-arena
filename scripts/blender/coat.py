"""Áo võ phục đủ thân (áo trong cloth.py bỏ phần khuất dưới giáp) cho lúc nhận huy chương. Ra raw/blender/coat.json, coat.png, coat_n.png."""
import json
import os
import sys
import bpy
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
import common as c
from common import coords, faces_of, new_mesh, normals

SIZE = 1024
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; c.gpu()
WHITE, BLACK = (0.77, 0.78, 0.8), (0.022, 0.022, 0.025)
d = np.load(os.path.join(c.OUT, 'jacket.npz')); f0 = faces_of(d['f0']); vl = d['v'][:len(d['v0'])]


def active(o):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o


low, high = new_mesh('coat', vl, f0), new_mesh('coat_h', d['v'], d['f'])
active(high); high.modifiers.new('m', 'SUBSURF').levels = 1; bpy.ops.object.modifier_apply(modifier='m')
e = {}  # mép cổ áo để viền đen
for q in f0:
    for a, b in zip(q, np.roll(q, -1)): k = (min(a, b), max(a, b)); e[k] = e.get(k, 0) + 1
seg = np.array([(vl[a], vl[b]) for (a, b), v in e.items() if v == 1 and all(vl[i][1] > 1.33 and abs(vl[i][0]) < 0.14 for i in (a, b))])
def to_rim(p):
    a, u = seg[:, 0], seg[:, 1] - seg[:, 0]; t = np.clip(((p - a) * u).sum(1) / (u * u).sum(1), 0, 1); return np.sqrt((((a + t[:, None] * u) - p) ** 2).sum(1).min())
low.data.attributes.new('neck', 'FLOAT', 'POINT').data.foreach_set('value', [to_rim(p) for p in vl])

low.data.uv_layers.new(name='UVMap'); active(low)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.0); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale()
bpy.ops.uv.pack_islands(rotate=True, scale=True, margin=0.004, margin_method='FRACTION', shape_method='AABB'); bpy.ops.object.mode_set(mode='OBJECT')

img = {k: bpy.data.images.new(k, SIZE, SIZE, float_buffer=k == 'n') for k in ('n', 'ao', 'col')}
for k in ('n', 'ao'): img[k].colorspace_settings.name = 'Non-Color'
img['n'].generated_color = (0.5, 0.5, 1, 1); img['ao'].generated_color = (1, 1, 1, 1); img['col'].generated_color = (*WHITE, 1)
m = bpy.data.materials.new('coat'); m.use_nodes = True; t, l = m.node_tree.nodes, m.node_tree.links; t.clear()
out, em, tgt, a, r, x = (t.new('ShaderNode' + n) for n in ('OutputMaterial', 'Emission', 'TexImage', 'Attribute', 'MapRange', 'Mix')); t.active = tgt
a.attribute_name = 'neck'; x.data_type = 'RGBA'; r.inputs[1].default_value, r.inputs[2].default_value = 0.0265, 0.0275
l.new(a.outputs['Fac'], r.inputs[0]); l.new(r.outputs[0], x.inputs[0]); x.inputs[6].default_value, x.inputs[7].default_value = (*BLACK, 1), (*WHITE, 1); l.new(x.outputs[2], em.inputs[0]); l.new(em.outputs[0], out.inputs[0])
low.data.materials.append(m)
B = np.load(os.path.join(c.OUT, 'chung.npz')); skin = new_mesh('skin', B['body'], faces_of(B['body_f']))
sc.world = sc.world or bpy.data.worlds.new('w'); sc.world.light_settings.distance = 0.09
def bake(kind, key, src=None, samples=1):
    active(low); tgt.image = img[key]; sc.cycles.samples = samples
    if src: src.select_set(True)
    bpy.ops.object.bake(type=kind, use_clear=False, margin=6, use_selected_to_active=bool(src), **(dict(cage_extrusion=0.006, max_ray_distance=0.016) if src else {}))
bake('EMIT', 'col'); bake('NORMAL', 'n', high)
bake('AO', 'ao', high, 64)


def px(k): b = np.empty(SIZE * SIZE * 4, np.float32); img[k].pixels.foreach_get(b); return b.reshape(SIZE, SIZE, 4)
col, nrm = px('col').copy(), px('n').copy(); col[..., :3] *= (0.42 + 0.58 * np.clip(px('ao')[..., :3].mean(-1, keepdims=True) * 1.1, 0, 1)) ** [0.92, 0.96, 1.0]; col[..., 3] = nrm[..., 3] = 1
for k, b in (('coat', col), ('coat_n', nrm)):
    im = bpy.data.images.new(k + '_o', SIZE, SIZE); im.colorspace_settings.name = 'Non-Color' if k == 'coat_n' else 'sRGB'; im.pixels.foreach_set(np.clip(b, 0, 1).ravel()); im.filepath_raw = os.path.join(c.OUT, k + '.png'); im.file_format = 'PNG'; im.save()
uv = np.empty(len(low.data.loops) * 2); low.data.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); uv[:, 1] = 1 - uv[:, 1]
json.dump(c.export(coords(low), normals(low), [list(p.vertices) for p in low.data.polygons], uv), open(os.path.join(c.OUT, 'coat.json'), 'w')); print('coat', len(low.data.polygons)); sys.stdout.flush(); os._exit(0)
