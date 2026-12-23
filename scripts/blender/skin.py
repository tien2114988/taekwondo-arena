"""Bước 4: da, mắt, mày, mi, tóc của một người → lưới + ảnh cho game. Chạy: skin.py -- chung|hong|referee. Ra raw/blender/<ai>.json, <ai>_skin.png, <ai>_hair.png."""
import json
import os
import sys
import bpy
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
import common as c
from common import K, D2, faces_of, new_mesh, normals, smooth

WHO, SIZE = sys.argv[-1], 1536
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; c.gpu()
B = np.load(os.path.join(c.OUT, WHO + '.npz')); P = B['body']; AL = np.abs(P) * [1, 0, 0] + P * [0, 1, 1]
hand = (AL - K['LeftHand']) @ D2; REF = WHO == 'referee'
head_ok = ((P[:, 1] > 1.462) | ((P[:, 1] > 1.35) & (P[:, 2] > 0.02))) & (AL[:, 0] < 0.135)
if REF: head_ok &= (P[:, 1] > 1.5) & (AL[:, 0] < 0.1) & ((P[:, 1] > 1.545) | (np.hypot(P[:, 0], P[:, 2]) < 0.075))
hand_ok = (hand > (-0.05 if REF else 0.0)) & (AL[:, 0] > 0.42); foot_ok = (P[:, 1] < 0.12) & (P[:, 2] > 0.075) & (not REF)
F, UV = B['body_f'], B['body_uv']
def pick(ok): return [i for i, q in enumerate(F) if ok[q[q >= 0]].all()]
order = [(pick(head_ok), 1.0, 'head'), (pick(hand_ok), 0.5, 'hand'), (pick(foot_ok), 0.45, 'foot')]
ids = [i for l, _, _ in order for i in l]; region = [n for l, _, n in order for _ in l]
used, inv = np.unique(F[ids][F[ids] >= 0], return_inverse=True); remap = {int(v): i for i, v in enumerate(used)}
faces = [[remap[int(v)] for v in F[i] if v >= 0] for i in ids]; uv = np.concatenate([UV[i][:len(f)] for i, f in zip(ids, faces)])
ob = new_mesh('skin', P[used], faces, uv); me = ob.data; me.uv_layers[0].name = 'src'; new = me.uv_layers.new(name='pack'); me.uv_layers.active = new
k = np.repeat([{"head": 1.0, "hand": 0.5, "foot": 0.45}[r] for r in region], [len(f) for f in faces])[:, None]
new.data.foreach_set('uv', (uv * k).ravel())
bpy.context.view_layer.objects.active = ob; ob.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
bpy.ops.uv.pack_islands(rotate=True, scale=True, margin=0.006, margin_method='FRACTION'); bpy.ops.object.mode_set(mode='OBJECT')

# vật liệu nguồn: ảnh da gốc theo UV cũ, nướng sang UV mới
m = bpy.data.materials.new('m'); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; n.clear(); me.materials.append(m)
out, em, tex, um, tgt = (n.new('ShaderNode' + t) for t in ('OutputMaterial', 'Emission', 'TexImage', 'UVMap', 'TexImage'))
um.uv_map = 'src'; tex.image = bpy.data.images.load(str(B['body_img'][0])); l.new(um.outputs[0], tex.inputs[0]); l.new(tex.outputs[0], em.inputs[0]); l.new(em.outputs[0], out.inputs[0])
def bake(kind, samples, cs):
    im = bpy.data.images.new(kind, SIZE, SIZE, float_buffer=False); im.colorspace_settings.name = cs; tgt.image = im; n.active = tgt; sc.cycles.samples = samples
    bpy.ops.object.bake(type=kind, margin=8, use_clear=True); a = np.empty(SIZE * SIZE * 4, np.float32); im.pixels.foreach_get(a); return a.reshape(SIZE, SIZE, 4)[::-1, :, :3]
col = bake('EMIT', 1, 'sRGB')
A = np.load(os.path.join(c.OUT, 'jacket.npz')); new_mesh('cloth', A['v'], A['f'])
for part in ('eyes',): new_mesh(part, B[part], faces_of(B[part + '_f']))
sc.world = sc.world or bpy.data.worlds.new('w'); sc.world.light_settings.distance = 0.05
ao = bake('AO', 48, 'Non-Color')[..., :1]
def save(name, a):
    h, w, d = a.shape; im = bpy.data.images.new(name, w, h, alpha=d == 4); im.alpha_mode = 'STRAIGHT'; px = np.ones((h, w, 4), np.float32); px[..., :d] = np.clip(a, 0, 1); im.pixels.foreach_set(px[::-1].ravel()); im.filepath_raw = os.path.join(c.OUT, name + '.png'); im.file_format = 'PNG'; im.save()
save(WHO + '_skin', col * (0.45 + 0.55 * np.clip(ao * 1.12, 0, 1)) ** [0.8, 1.0, 1.05])

# mắt, mày, mi, tóc: ghép vào một ảnh 2048 × 1024
TILE = {'hair': (0, 0, 1024), 'eyes': (1024, 0, 512), 'brows': (1536, 0, 512), 'lashes': (1024, 512, 512)}
atlas = np.zeros((1024, 2048, 4), np.float32); parts = {}
for part, (x, y, s) in TILE.items():
    im = bpy.data.images.load(str(B[part + '_img'][0])); im.scale(s, s); a = np.empty(s * s * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(s, s, 4)[::-1].copy()
    if part != 'eyes':
        w = a[..., 3:] > 0.5; mean = (a[..., :3] * w).sum((0, 1)) / max(1, w.sum()); a[..., :3] = np.where(a[..., 3:] > 0.08, a[..., :3], mean)
        lum = a[..., :3].mean(-1, keepdims=True); dark = {'hair': 0.42, 'brows': 0.75, 'lashes': 0.3}[part]; a[..., :3] = (a[..., :3] * 0.35 + lum * 0.65) * dark / max(0.12, float(mean.mean())) * 0.33
    atlas[y:y + s, x:x + s] = a
    f, u = faces_of(B[part + '_f']), B[part + '_uv']; t = np.concatenate([q[:len(p)] for p, q in zip(f, u)]); print(part, 'uv', t.min(0).round(2), t.max(0).round(2), 'alpha', a[..., 3].mean().round(3))
    parts[part] = (B[part] - [0, 0, 0.0009 * (part == 'eyes')], f, np.stack([(x + np.clip(t[:, 0], 0, 1) * s) / 2048, (y + (1 - np.clip(t[:, 1], 0, 1)) * s) / 1024], 1))
save(WHO + '_hair', atlas)


uvp = np.empty(len(me.loops) * 2); me.uv_layers['pack'].data.foreach_get('uv', uvp); uvp = uvp.reshape(-1, 2); uvp[:, 1] = 1 - uvp[:, 1]
wh = np.empty(len(used), object); 
for f, r in zip(faces, region):
    for i in f: wh[i] = r
res = {'skin': c.export(P[used], normals(ob), faces, uvp, morph=B['blink'][used], tag=list(wh))}
for part in parts:
    v, f, t = parts[part]; o = new_mesh(part, v, f); res[part] = c.export(v, normals(o), f, t, morph=B['lashes_blink'] if part == 'lashes' else None)
json.dump(res, open(os.path.join(c.OUT, WHO + '_mesh.json'), 'w')); print(WHO, {k: len(v['f']) for k, v in res.items()})
