"""Tóc bằng thẻ sợi: nhiều lớp thẻ nhỏ mọc từ da đầu (nền dày → tạo khối → sợi thưa), chân tóc nhuộm thẳng lên da (skin.py), như cách làm tóc cho game. Tự vẽ, không dùng tóc có sẵn."""
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from common import smooth, unit

# góc quanh đầu (0 = trước mặt) → chân tóc cao hơn mắt bao nhiêu mét: trán, thái dương, tóc mai, trên tai, sau tai, gáy
LINE = np.array([(0, .044), (20, .047), (36, .047), (47, .036), (56, .02), (64, .0), (72, -.022), (78, -.012), (84, .018), (104, .02), (114, -.004), (126, -.036), (150, -.062), (180, -.07)])
STYLE = {  # dài (trên, hông), phồng (trên, trước), màu sRGB
    'chung': dict(flow='crop', top=.04, side=.012, lift=.012, front=.016, col=(.15, .134, .126)),
    'hong': dict(flow='back', top=.046, side=.012, lift=.012, front=.015, col=(.225, .165, .125)),
    'referee': dict(flow='part', top=.044, side=.013, lift=.008, front=.006, col=(.15, .142, .138)),
}
KIND = [(0, 6, 85), (6, 12, 46), (12, 16, 17)]  # ô ảnh từ, đến, số sợi: dày, vừa, thưa


def line(p, eye):
    """Khoảng cách (m) từ điểm trên da đầu tới chân tóc; dương = có tóc."""
    az = np.degrees(np.abs(np.arctan2(p[:, 0], p[:, 2] - .004)))
    return p[:, 1] - eye - np.interp(az, LINE[:, 0], LINE[:, 1])


def strips(col, seed=3, w=128, h=512):
    """Ảnh 1024²: 16 dải sợi, gốc ở trên."""
    rng, out = np.random.default_rng(seed), np.zeros((1024, 1024, 4), np.float32); x, t = np.arange(w)[None], np.linspace(0, 1, h)[:, None]
    for a, b, n in KIND:
        for k in range(a, b):
            rgb, al = np.ones((h, w, 3), np.float32) * col, np.zeros((h, w), np.float32)
            for i in range(n):
                x0 = rng.uniform(10, w - 10); lean, bow = rng.normal(0, 7), rng.normal(0, 8); tip = x0 + (w / 2 - x0) * rng.uniform(0, .45) + lean
                end = rng.uniform(.62, 1); s = np.clip(t / end, 0, 1); c = np.clip(x0 + (tip - x0) * s + bow * np.sin(np.pi * s), 3, w - 4)
                r = rng.uniform(1.0, 1.9) * (1 - .75 * s ** 3); m = np.clip(r + .5 - np.abs(x - c), 0, 1) * (t < end) * (t > rng.uniform(0, .07 if n > 50 else .16))  # gốc so le, khỏi thành răng cưa ở chân tóc
                shade = rng.uniform(.7, 1.4) * (.75 + .35 * s); rgb = rgb * (1 - m[..., None]) + np.array(col) * shade[..., None] * m[..., None]; al = np.maximum(al, m)
            y, z = (k // 8) * h, (k % 8) * w; out[y:y + h, z:z + w, :3] = rgb; out[y:y + h, z:z + w, 3] = al
    return out


def grow(who, P, faces, eye):
    """Trả về (đỉnh, pháp tuyến, mặt, uv 0..1 với v = 0 ở gốc)."""
    st, rng = STYLE[who], np.random.default_rng(11)
    tri = np.array([t for f in faces for t in ([f[0], f[1], f[2]], [f[0], f[2], f[3]] if len(f) > 3 else None) if t]); A, B, C = P[tri[:, 0]], P[tri[:, 1]], P[tri[:, 2]]
    mid = (A + B + C) / 3; ok = (mid[:, 1] > eye - .09) & (line(mid, eye) > -.02) & (np.hypot(mid[:, 0] / .096, (mid[:, 2] - .005) / .13) < 1.06); tri, A, B, C = tri[ok], A[ok], B[ok], C[ok]
    tree = BVHTree.FromPolygons([Vector(p) for p in P], tri.tolist()); area = np.linalg.norm(np.cross(B - A, C - A), axis=1); top = P[:, 1].max(); whorl = np.array([.012, top - .012, -.062]); mid0 = np.array([0, eye + .03, 0])
    def near(q):
        h, n = tree.find_nearest(Vector(q))[:2]; h, n = np.array(h), np.array(n); return h, unit(n if n @ (h - mid0) > 0 else -n)
    def sample(n):
        i = rng.choice(len(tri), n, p=area / area.sum()); u = rng.random((n, 2)); m = u.sum(1) > 1; u[m] = 1 - u[m]; return A[i] + (B[i] - A[i]) * u[:, :1] + (C[i] - A[i]) * u[:, 1:]
    def flow(p, n):
        up = smooth(.045, .085, p[1] - eye); side = np.sign(p[0]) or 1.; out = p - whorl; fan = np.array([out[0] * .7 + .004, out[1] - .02, out[2]])
        if st['flow'] == 'crop': d = unit(fan) * up + np.array([side * .05, -1, .25 * np.sign(p[2] + .02)]) * (1 - up)
        elif st['flow'] == 'back': d = np.array([.42 + p[0] * 3, .15, -1]) * up + np.array([0, -.8, -.6]) * (1 - up)
        else: d = np.array([-1., .1, -.25] if p[0] < .034 else [.8, -.7, -.3]) * up + np.array([0, -1, -.3]) * (1 - up)
        if st['flow'] != 'crop' and p[2] < -.05: d = unit(d) * .3 + unit(fan) * .7
        if st['flow'] == 'crop': f = smooth(.0, .07, p[2]) * up; d = d * (1 - f) + np.array([.8, .45, .1]) * f  # mái vuốt lệch lên, không phủ trán
        a = .38 * np.sin(p[0] * 95 + p[2] * 60) + .22 * np.sin(p[2] * 150 - p[0] * 40 + 2) + rng.normal(0, .16); d = d - n * (d @ n); d = unit(d); return d * np.cos(a) + np.cross(n, d) * np.sin(a)
    V, N, F, T = [], [], [], []
    def card(p, kind, length, width, lift, seg=3):
        n0 = near(p)[1]; q, ps, ns = p, [], []; ka, kb, _ = KIND[kind]; roll = rng.normal(0, .3); k = rng.integers(ka, kb); k -= k % 8 == 7; d = None  # cột cuối sát ô mắt: nhìn xa lem lòng trắng thành đốm
        for i in range(seg + 1):
            t = i / seg; h, n = near(q); e = flow(h, n); d = e if d is None else unit(d * .55 + e * .45); ps.append(h + n * (.0006 + lift * (1 - (1 - t) ** 2) * (1 - .35 * t * t))); ns.append(n); q = h + d * length / seg
        ps = np.array(ps); tan = unit(np.gradient(ps, axis=0)); b = len(V)
        for i in range(seg + 1):
            t = i / seg; s = unit(np.cross(tan[i], ns[i])); s = s * np.cos(roll) + ns[i] * np.sin(roll); w = width * (.9 + .2 * t - .45 * t ** 3) / 2
            for sg in (-1, 1): V.append(ps[i] + s * w * sg + ns[i] * abs(w * np.sin(roll)) * .8); N.append(unit(ns[i] + tan[i] * .25 + s * sg * .3)); 
            if i: j = b + 2 * i; F.append([j - 2, j - 1, j + 1, j]); T.extend([(k % 8 + e, k // 8 + g) for e, g in ((.03, (i - 1) / seg), (.97, (i - 1) / seg), (.97, t), (.03, t))])
    for kind, count, wide, high in ((0, 820, .017, .25), (1, 1000, .013, .8), (2, 220, .011, 1.25)):
        for p in sample(count):
            g = line(p[None], eye)[0]
            if g < (.003 if kind == 0 else .006): continue
            up = smooth(.045, .1, p[1] - eye); fr = smooth(.03, .09, p[2]) * up; edge = smooth(0, .03, g)
            L = (st['side'] + (st['top'] - st['side']) * up) * rng.uniform(.75, 1.15) * (.55 + .45 * edge); lift = (.0016 + (st['lift'] * up + st['front'] * fr) * high) * rng.uniform(.6, 1.25) * (.35 + .65 * edge)
            if up < .5 and g > .026: kind_, w, L, lift = 0, .012, .014 + .01 * smooth(.026, .06, g), .002  # hai bên, sau gáy: phủ kín, nằm sát
            elif up < .5: kind_, w, L, lift = 1, .006, .011, .0012
            elif kind == 0 and g < .02: kind_, w = 2, .008  # viền trán: thưa dần
            else: kind_, w = kind, wide * (.6 + .4 * up)
            if up < .35 and g < .016: continue  # hai bên cạo ngắn: chỉ còn chân tóc nhuộm trên da
            card(p, kind_, L, w, lift)
    uv = np.array(T, float); uv[:, 0] /= 8; uv[:, 1] /= 2
    return np.array(V), np.array(N), F, uv
