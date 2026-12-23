"""Người trần: dáng, khuôn mặt, da, tóc của từng nhân vật, dựng bằng MPFB (lưới và ảnh da MakeHuman, CC0)."""
import os
import bpy
from bl_ext.user_default.mpfb.services import HumanService, LocationService, TargetService

DATA = LocationService.get_user_data()
TARGETS = os.path.join(LocationService.get_mpfb_data('targets'))

# face: tên dáng MPFB → mức. 'x|' = áp cho cả hai bên trái phải
PEOPLE = {
    'chung': dict(
        macro=dict(gender=1.0, age=0.56, muscle=0.72, weight=0.44, proportions=0.85, height=0.62, race=dict(asian=0.85, caucasian=0.15, african=0.0)),
        face={'head/head-oval': 0.3, 'head/head-square': 0.2, 'chin/chin-bones-incr': 0.25, 'chin/chin-jaw-drop-decr': 0.2, 'chin/chin-width-decr': 0.2, 'nose/nose-scale-horiz-decr': 0.35, 'nose/nose-hump-incr': 0.15, 'nose/nose-greek-incr': 0.2,
              'eyes/x|eye-scale-decr': 0.05, 'eyebrows/eyebrows-trans-down': 0.2, 'eyebrows/eyebrows-angle-down': 0.1, 'head/head-fat-decr': 0.3, 'mouth/mouth-scale-horiz-incr': 0.15, 'cheek/x|cheek-volume-decr': 0.35, 'neck/neck-scale-horiz-incr': 0.25, 'ears/x|ear-wing-decr': 0.4},
        skin='young_asian_male', hair='short02', flat=0.055, brows='eyebrow012', lashes='eyelashes01'),
    'hong': dict(
        macro=dict(gender=1.0, age=0.55, muscle=0.75, weight=0.44, proportions=0.85, height=0.6, race=dict(asian=0.12, caucasian=0.73, african=0.15)),
        face={'head/head-rectangular': 0.4, 'chin/chin-prominent-incr': 0.25, 'chin/chin-bones-incr': 0.3, 'nose/nose-hump-incr': 0.4, 'nose/nose-scale-vert-incr': 0.15, 'cheek/x|cheek-bones-incr': 0.35, 'cheek/x|cheek-volume-decr': 0.45,
              'eyebrows/eyebrows-trans-down': 0.25, 'neck/neck-scale-horiz-incr': 0.35, 'ears/x|ear-wing-decr': 0.4},
        skin='young_caucasian_male', hair='short01', brows='eyebrow009', lashes='eyelashes01'),
    'referee': dict(
        macro=dict(gender=1.0, age=0.72, muscle=0.55, weight=0.55, proportions=0.7, height=0.58, race=dict(asian=0.75, caucasian=0.25, african=0.0)),
        face={'head/head-square': 0.35, 'nose/nose-scale-horiz-decr': 0.2, 'ears/x|ear-wing-decr': 0.4, 'neck/neck-scale-horiz-incr': 0.25},
        skin='middleage_asian_male', hair='short04', brows='eyebrow012', lashes='eyelashes01'),
}


def asset(kind, name, ext):
    d = os.path.join(DATA, kind, name)
    return os.path.join(d, next(f for f in sorted(os.listdir(d)) if f.endswith(ext)))


def make(who, blink=False):
    """Trả về (lưới gốc, {eyes, brows, lashes, hair}); mét, đứng trên z = 0, mặt nhìn về -Y."""
    p = PEOPLE[who]
    macro = TargetService.get_default_macro_info_dict()
    macro.update(p['macro'])
    base = HumanService.create_human(macro_detail_dict=macro)
    for k, v in p['face'].items():
        for side in ('l-', 'r-') if 'x|' in k else ('',):
            TargetService.load_target(base, os.path.join(TARGETS, k.replace('x|', side) + '.target.gz'), weight=v)
    if blink:
        for r, w in p['macro']['race'].items():
            for sd in ('left', 'right'): TargetService.load_target(base, os.path.join(TARGETS, 'expression/units', r, f'eye-{sd}-closure.target.gz'), weight=w)
    HumanService.set_character_skin(asset('skins', p['skin'], '.mhmat'), base, skin_type='GAMEENGINE')
    parts = {}
    for part, kind, name in (('eyes', 'eyes', 'high-poly'), ('brows', 'eyebrows', p['brows']), ('lashes', 'eyelashes', p['lashes']), ('hair', 'hair', p['hair'])):
        parts[part] = HumanService.add_mhclo_asset(asset(kind, name, '.mhclo'), base, asset_type=kind.capitalize(), subdiv_levels=0, material_type='GAMEENGINE')
    return base, parts
