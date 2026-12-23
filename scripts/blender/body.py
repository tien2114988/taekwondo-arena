"""Bước 1: dựng người trần từng nhân vật, đưa về khung xương của game, lưu raw/blender/<ai>.npz."""
import os
import sys
import bpy
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
import common as c
import people

for o in list(bpy.data.objects): bpy.data.objects.remove(o)


def faces(ob, keep=None):
    uv = ob.data.uv_layers[0].data
    ps = [p for p in ob.data.polygons if keep is None or all(keep[i] for i in p.vertices)]
    tri = lambda a: list(a) + [-1] * (4 - len(a))
    return np.array([tri(p.vertices) for p in ps]), np.array([[uv[l].uv[:] for l in p.loop_indices] + [(0, 0)] * (4 - len(p.vertices)) for p in ps])


def images(ob):
    return [n.image.filepath_from_user() for m in ob.data.materials for n in m.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image and 'diffuse' in n.name.lower() + n.label.lower() + os.path.basename(n.image.filepath).lower() or n.type == 'TEX_IMAGE' and n.image][:1]


for who in sys.argv[sys.argv.index('--') + 1:]:
    base, parts = people.make(who)
    keep, out = c.group(base, 'body'), {}
    out['body_f'], out['body_uv'] = faces(base, keep)
    for k, o in parts.items(): out[k + '_f'], out[k + '_uv'] = faces(o); out[k + '_img'] = images(o)
    out['body_img'] = images(base)
    pos, W = c.conform(base, parts)
    flat = people.PEOPLE[who].get('flat', 0)
    if flat:  # ép tóc bớt phồng nhưng luôn nằm trên da đầu
        o = np.array([0, 1.7, 0.02]); h, s = pos['hair'] - o, pos['body'][np.unique(out['body_f'][out['body_f'] >= 0])] - o; s = s[(s[:, 1] > -0.1) & (np.abs(s[:, 0]) < 0.1)]
        rh, rs = np.linalg.norm(h, axis=1), np.linalg.norm(s, axis=1); dirs = (h / rh[:, None]) @ (s / rs[:, None]).T; skull = np.array([rs[np.argsort(-q)[:4]].max() for q in dirs])
        k = flat * c.smooth(1.68, 1.76, pos['hair'][:, 1]); up = c.smooth(1.66, 1.70, pos['hair'][:, 1]); pos['hair'] = o + h * (np.maximum(rh * (1 - k), (skull + 0.005) * up) / rh)[:, None]
    for k, v in pos.items(): out[k] = v
    digit = {g.index: 1.0 for g in base.vertex_groups if 'HandThumb' in g.name and g.name[-1] != '1' or 'Hand' in g.name and g.name[-1] in '23' and 'Thumb' not in g.name}
    digit.update({g.index: 0.75 for g in base.vertex_groups if g.name.endswith('HandThumb1')})
    out['digit'] = np.array([sum(g.weight * digit.get(g.group, 0) for g in v.groups) for v in base.data.vertices])
    # nhắm mắt: khung hình phụ lấy từ biểu cảm có sẵn
    base, parts = people.make(who, blink=True); shut, _ = c.conform(base, parts)
    out['blink'] = shut['body'] - pos['body']; seen = np.unique(out['body_f'][out['body_f'] >= 0]); near = [seen[np.argsort(((pos['body'][seen] - p) ** 2).sum(1))[:3]] for p in pos['lashes']]
    out['lashes_blink'] = np.array([out['blink'][i].mean(0) for i in near])
    out['Wn'], out['W'] = list(W), np.stack(list(W.values()), 1)
    np.savez(os.path.join(c.OUT, who + '.npz'), **out)
    print(who, {k: v.shape for k, v in out.items() if hasattr(v, 'shape')}, [out[k] for k in out if k.endswith('_img')])
