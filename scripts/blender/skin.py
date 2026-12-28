"""Bước 4: da, mắt, mày, mi, tóc của một người → lưới + ảnh cho game. Chạy: skin.py -- tên trong people.py. Ra raw/blender/<ai>.json, <ai>_skin.png, <ai>_hair.png."""
import json
import os
import sys
import bpy
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
import common as c
import hair
from common import K, D2, faces_of, new_mesh, normals, smooth

WHO, SIZE = sys.argv[-1], 1536
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; c.gpu()
B = np.load(os.path.join(c.OUT, WHO + '.npz')); P = B['body']; AL = np.abs(P) * [1, 0, 0] + P * [0, 1, 1]
hand = (AL - K['LeftHand']) @ D2; REF = WHO in ('referee', 'coach')  # luôn mặc đồ dài, cổ áo ôm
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
# chân tóc: nhuộm da đầu theo màu tóc, mép loang bằng nhiễu cho khỏi thành đường kẻ
EYE = B['eyes'][:, 1].mean(); at = me.attributes.new('scalp', 'FLOAT', 'POINT'); g = hair.line(P[used], EYE, WHO); g[(np.abs(P[used][:, 0]) > 0.099) | (P[used][:, 1] < EYE - 0.1)] = -1; at.data.foreach_set('value', g)
sc_, no, co, ad, mr, mx = (n.new('ShaderNode' + t) for t in ('Attribute', 'TexNoise', 'NewGeometry', 'Math', 'MapRange', 'Mix')); sc_.attribute_name = 'scalp'; mx.data_type = 'RGBA'; no.inputs['Scale'].default_value = 800; no.inputs['Detail'].default_value = 4
ad.operation = 'MULTIPLY_ADD'; ad.inputs[1].default_value = 0.03; l.new(co.outputs['Position'], no.inputs['Vector']); l.new(no.outputs[0], ad.inputs[0]); l.new(sc_.outputs['Fac'], ad.inputs[2]); l.new(ad.outputs[0], mr.inputs[0]); mr.inputs[1].default_value, mr.inputs[2].default_value, mr.inputs[4].default_value = 0.008, 0.034, 0.97
l.new(mr.outputs[0], mx.inputs[0]); l.new(tex.outputs[0], mx.inputs[6]); mx.inputs[7].default_value = (*[v ** 2.2 * 0.85 for v in hair.STYLE[WHO]['col']], 1); l.new(mx.outputs[2], em.inputs[0])
look = c.person(WHO)
if hair.STYLE[WHO].get('beard'):  # râu cạo sát: nhuộm mờ cùng màu tóc, lấm tấm
    be, m2, nz, mr2 = (n.new('ShaderNode' + t) for t in ('Attribute', 'Mix', 'TexNoise', 'MapRange')); b_ = me.attributes.new('beard', 'FLOAT', 'POINT'); b_.data.foreach_set('value', hair.beard(P[used], EYE) * hair.STYLE[WHO]['beard']); be.attribute_name = 'beard'; m2.data_type = 'RGBA'
    nz.inputs['Scale'].default_value = 1500; l.new(co.outputs['Position'], nz.inputs['Vector']); mu = n.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; l.new(nz.outputs[0], mr2.inputs[0]); mr2.inputs[1].default_value, mr2.inputs[2].default_value, mr2.inputs[3].default_value = .35, .6, .55
    l.new(be.outputs['Fac'], mu.inputs[0]); l.new(mr2.outputs[0], mu.inputs[1]); l.new(mu.outputs[0], m2.inputs[0]); l.new(mx.outputs[2], m2.inputs[6]); m2.inputs[7].default_value = mx.inputs[7].default_value; l.new(m2.outputs[2], em.inputs[0])
col = bake('EMIT', 1, 'sRGB')
if 'tan' in look: col = col * look['tan']
A = np.load(os.path.join(c.OUT, 'jacket.npz')); new_mesh('cloth', A['v'], A['f'])
for part in ('eyes',): new_mesh(part, B[part], faces_of(B[part + '_f']))
sc.world = sc.world or bpy.data.worlds.new('w'); sc.world.light_settings.distance = 0.05
ao = bake('AO', 48, 'Non-Color')[..., :1]
def save(name, a):
    h, w, d = a.shape; im = bpy.data.images.new(name, w, h, alpha=d == 4); im.alpha_mode = 'STRAIGHT'; px = np.ones((h, w, 4), np.float32); px[..., :d] = np.clip(a, 0, 1); im.pixels.foreach_set(px[::-1].ravel()); im.filepath_raw = os.path.join(c.OUT, name + '.png'); im.file_format = 'PNG'; im.save()
col += (col.mean(-1, keepdims=True) - col) * 0.14  # ảnh gốc hơi cam dưới đèn sân
save(WHO + '_skin', col * (0.45 + 0.55 * np.clip(ao * 1.12, 0, 1)) ** [0.8, 1.0, 1.05])

# mắt, mày, mi, tóc: ghép vào một ảnh 2048 × 1024
TILE = {'hair': (0, 0, 1024), 'eyes': (1024, 0, 512), 'brows': (1536, 0, 512), 'lashes': (1024, 512, 512)}
atlas = np.zeros((1024, 2048, 4), np.float32); parts = {}
for part, (x, y, s) in TILE.items():
    if part == 'hair': atlas[y:y + s, x:x + s] = hair.strips(hair.STYLE[WHO]['col']); continue
    im = bpy.data.images.load(str(B[part + '_img'][0])); im.scale(s, s); a = np.empty(s * s * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(s, s, 4)[::-1].copy()
    if part != 'eyes':
        w = a[..., 3:] > 0.5; mean = (a[..., :3] * w).sum((0, 1)) / max(1, w.sum()); a[..., :3] = np.where(a[..., 3:] > 0.08, a[..., :3], mean)
        lum = a[..., :3].mean(-1, keepdims=True); dark = {'brows': 0.75, 'lashes': 0.3}[part]; a[..., :3] = (a[..., :3] * 0.35 + lum * 0.65) * dark / max(0.12, float(mean.mean())) * 0.33 * (look.get('light', 1) if part == 'brows' else 1)
    if part == 'lashes': a[..., 3] *= 0.75
    if part == 'eyes':  # ảnh gốc nâu ngả đỏ: đưa về nâu hạt dẻ, tròng sáng hơn chút cho có hồn, lòng trắng ngả ấm
        rgb = a[..., :3]; lum = rgb.mean(-1, keepdims=True); iris = np.clip((rgb.max(-1, keepdims=True) - rgb.min(-1, keepdims=True)) * 4, 0, 1) * (lum < 0.5)
        a[..., :3] = rgb * (1 - iris) + (lum * [1.25, 0.82, 0.52] * 0.8 + rgb * 0.2) * 2.0 * look.get('iris', (1, 1, 1)) * iris; a[..., :3] = np.where(lum > 0.5, a[..., :3] * [1.0, 0.95, 0.88], a[..., :3])
    atlas[y:y + s, x:x + s] = a
    f, u = faces_of(B[part + '_f']), B[part + '_uv']; t = np.concatenate([q[:len(p)] for p, q in zip(f, u)]); print(part, 'uv', t.min(0).round(2), t.max(0).round(2), 'alpha', a[..., 3].mean().round(3))
    parts[part] = (B[part] - [0, 0, 0.0014 * (part == 'eyes')], f, np.stack([(x + np.clip(t[:, 0], 0, 1) * s) / 2048, (y + (1 - np.clip(t[:, 1], 0, 1)) * s) / 1024], 1))
save(WHO + '_hair', atlas)


uvp = np.empty(len(me.loops) * 2); me.uv_layers['pack'].data.foreach_get('uv', uvp); uvp = uvp.reshape(-1, 2); uvp[:, 1] = 1 - uvp[:, 1]
wh = np.empty(len(used), object); 
for f, r in zip(faces, region):
    for i in f: wh[i] = r
res = {'skin': c.export(P[used], normals(ob), faces, uvp, morph=B['blink'][used], tag=list(wh))}
for part in parts:
    v, f, t = parts[part]; o = new_mesh(part, v, f); res[part] = c.export(v, normals(o), f, t, morph=B['lashes_blink'] if part == 'lashes' else None)
if 'tail' in hair.STYLE[WHO]: v, nn, f, t = hair.tail(WHO, EYE); res['tail'] = c.export(v, nn, f, t * [0.5, 1])
v, nn, f, t = hair.grow(WHO, P[used], [q for q, r in zip(faces, region) if r == 'head'], EYE); res['hair'] = c.export(v, nn, f, t * [0.5, 1])
json.dump(res, open(os.path.join(c.OUT, WHO + '_mesh.json'), 'w')); print(WHO, {k: len(v['f']) for k, v in res.items()})
