"""Người trần: dáng, khuôn mặt, da, mày của từng nhân vật, dựng bằng MPFB (lưới và ảnh da MakeHuman, CC0)."""
import os
import bpy
from bl_ext.user_default.mpfb.services import HumanService, LocationService, TargetService

DATA = LocationService.get_user_data()
TARGETS = os.path.join(LocationService.get_mpfb_data('targets'))

# face: tên dáng MPFB → mức. 'x|' = áp cho cả hai bên trái phải
PEOPLE = {
    'chung': dict(
        macro=dict(gender=1.0, age=0.55, muscle=0.8, weight=0.36, proportions=0.9, height=0.62, race=dict(asian=0.72, caucasian=0.28, african=0.0)),
        face={'head/head-oval': 0.25, 'head/head-rectangular': 0.25, 'head/head-fat-decr': 0.35, 'head/head-scale-horiz-decr': 0.35, 'chin/chin-bones-incr': 0.55, 'chin/chin-width-decr': 0.15, 'chin/chin-triangle': 0.2, 'chin/chin-prominent-incr': 0.35,
              'cheek/x|cheek-bones-incr': 0.45, 'cheek/x|cheek-volume-decr': 0.35, 'nose/nose-scale-horiz-decr': 0.5, 'nose/nose-greek-incr': 0.35, 'nose/nose-point-width-decr': 0.3, 'nose/nose-flaring-decr': 0.35, 'nose/nose-scale-depth-incr': 0.1, 'nose/nose-volume-decr': 0.25,
              'eyes/x|eye-scale-incr': 0.15, 'eyes/x|eye-height2-incr': 0.2, 'eyes/x|eye-bag-decr': 0.6, 'eyes/x|eye-corner2-up': 0.25, 'eyebrows/eyebrows-angle-up': 0.55, 'eyebrows/eyebrows-trans-down': 0.25,
              'mouth/mouth-angles-up': 0.25, 'mouth/mouth-scale-vert-decr': 0.2, 'mouth/mouth-scale-horiz-decr': 0.12, 'mouth/mouth-lowerlip-volume-decr': 0.25, 'mouth/mouth-upperlip-volume-decr': 0.2,
              'neck/neck-double-decr': 0.8, 'neck/neck-scale-depth-decr': 0.35, 'neck/measure-neck-circ-decr': 0.1, 'ears/x|ear-wing-decr': 0.6, 'ears/x|ear-scale-decr': 0.25},
        skin='young_asian_male', brows='eyebrow009', lashes='eyelashes01'),
    'hong': dict(
        macro=dict(gender=1.0, age=0.55, muscle=0.82, weight=0.36, proportions=0.9, height=0.6, race=dict(asian=0.12, caucasian=0.75, african=0.13)),
        face={'head/head-oval': 0.15, 'head/head-fat-decr': 0.35, 'head/head-scale-vert-decr': 0.15, 'head/head-scale-horiz-decr': 0.15, 'chin/chin-prominent-incr': 0.2, 'chin/chin-bones-incr': 0.75, 'chin/chin-jaw-drop-decr': 0.3, 'chin/chin-width-decr': 0.15, 'chin/chin-cleft-incr': 0.2,
              'nose/nose-point-width-decr': 0.3, 'nose/nose-scale-horiz-decr': 0.25, 'nose/nose-scale-depth-decr': 0.15, 'nose/nose-volume-decr': 0.35, 'nose/nose-hump-decr': 0.2, 'nose/nose-point-up': 0.15,
              'cheek/x|cheek-bones-incr': 0.5, 'cheek/x|cheek-volume-decr': 0.35, 'eyes/x|eye-scale-incr': 0.2, 'eyes/x|eye-height2-incr': 0.15, 'eyes/x|eye-bag-decr': 0.6, 'eyes/x|eye-push1-out': 0.25,
              'eyebrows/eyebrows-trans-backward': 0.35, 'eyebrows/eyebrows-angle-up': 0.35, 'eyebrows/eyebrows-trans-down': 0.3, 'mouth/mouth-angles-up': 0.3, 'mouth/mouth-scale-vert-decr': 0.1,
              'neck/neck-double-decr': 0.8, 'neck/neck-scale-depth-decr': 0.3, 'neck/measure-neck-circ-decr': 0.1, 'ears/x|ear-wing-decr': 0.6},
        skin='young_caucasian_male2', brows='eyebrow009', lashes='eyelashes01'),
    'referee': dict(
        macro=dict(gender=1.0, age=0.64, muscle=0.6, weight=0.48, proportions=0.75, height=0.58, race=dict(asian=0.8, caucasian=0.2, african=0.0)),
        face={'head/head-square': 0.2, 'head/head-oval': 0.2, 'head/head-fat-decr': 0.35, 'nose/nose-scale-horiz-decr': 0.4, 'nose/nose-flaring-decr': 0.3, 'nose/nose-volume-decr': 0.2, 'cheek/x|cheek-volume-decr': 0.2, 'cheek/x|cheek-bones-incr': 0.3, 'chin/chin-bones-incr': 0.35, 'chin/chin-prominent-incr': 0.2,
              'mouth/mouth-angles-up': 0.3, 'eyes/x|eye-scale-incr': 0.2, 'eyes/x|eye-height2-incr': 0.2, 'eyes/x|eye-bag-decr': 0.4, 'eyebrows/eyebrows-angle-up': 0.3, 'neck/neck-double-decr': 0.7, 'neck/measure-neck-circ-decr': 0.1, 'ears/x|ear-wing-decr': 0.6},
        skin='middleage_asian_male', brows='eyebrow009', lashes='eyelashes01'),
    'coach': dict(  # thầy trong cốt truyện: ngoài năm mươi, mặt vuông, râu quai nón; không trùng mặt võ sĩ nào
        macro=dict(gender=1.0, age=0.72, muscle=0.7, weight=0.56, proportions=0.75, height=0.58, race=dict(asian=0.45, caucasian=0.5, african=0.05)),
        face={'head/head-square': 0.55, 'head/head-age-incr': 0.35, 'head/head-scale-horiz-incr': 0.15, 'chin/chin-bones-incr': 0.6, 'chin/chin-width-incr': 0.35, 'chin/chin-prominent-incr': 0.3, 'cheek/x|cheek-bones-incr': 0.4,
              'nose/nose-hump-incr': 0.35, 'nose/nose-scale-vert-incr': 0.2, 'nose/nose-flaring-decr': 0.2, 'eyes/x|eye-bag-decr': 0.2, 'eyebrows/eyebrows-trans-down': 0.35, 'mouth/mouth-angles-up': 0.35,
              'neck/neck-double-decr': 0.7, 'neck/measure-neck-circ-decr': 0.1, 'ears/x|ear-wing-decr': 0.5},
        skin='middleage_caucasian_male', brows='eyebrow012', lashes='eyelashes01', tan=(0.90, 0.80, 0.70)),
    # mười người dưới để đa dạng: Hàn, Đông Nam Á, Tây Phi, Trung Đông, Bắc Âu và năm nữ; dáng mặt tự chỉnh, không theo người thật
    'minjun': dict(
        macro=dict(gender=1.0, age=0.5, muscle=0.78, weight=0.42, proportions=0.9, height=0.6, race=dict(asian=0.95, caucasian=0.05, african=0.0)),
        face={'head/head-round': 0.3, 'head/head-fat-decr': 0.1, 'head/head-scale-horiz-decr': 0.1, 'chin/chin-bones-incr': 0.3, 'chin/chin-prominent-incr': 0.2, 'chin/chin-height-decr': 0.2,
              'cheek/x|cheek-bones-incr': 0.35, 'nose/nose-scale-horiz-decr': 0.3, 'nose/nose-flaring-decr': 0.3, 'nose/nose-greek-incr': 0.15, 'nose/nose-volume-decr': 0.2,
              'eyes/x|eye-bag-decr': 0.6, 'eyes/x|eye-corner2-up': 0.3, 'eyebrows/eyebrows-angle-up': 0.35, 'mouth/mouth-angles-up': 0.35,
              'neck/neck-double-decr': 0.8, 'neck/neck-scale-depth-decr': 0.2, 'ears/x|ear-wing-decr': 0.5},
        skin='young_asian_male', brows='eyebrow010', lashes='eyelashes01'),
    'kofi': dict(
        macro=dict(gender=1.0, age=0.52, muscle=0.86, weight=0.36, proportions=0.92, height=0.62, race=dict(asian=0.0, caucasian=0.12, african=0.88)),
        face={'head/head-oval': 0.35, 'head/head-fat-decr': 0.4, 'head/head-scale-horiz-decr': 0.2, 'chin/chin-bones-incr': 0.55, 'chin/chin-prominent-incr': 0.3, 'chin/chin-width-decr': 0.1,
              'cheek/x|cheek-bones-incr': 0.55, 'cheek/x|cheek-volume-decr': 0.25, 'nose/nose-scale-horiz-decr': 0.35, 'nose/nose-flaring-decr': 0.35, 'nose/nose-volume-decr': 0.2,
              'mouth/mouth-lowerlip-volume-decr': 0.35, 'mouth/mouth-upperlip-volume-decr': 0.3, 'mouth/mouth-angles-up': 0.35, 'eyes/x|eye-bag-decr': 0.6, 'eyes/x|eye-scale-incr': 0.1, 'eyebrows/eyebrows-angle-up': 0.3,
              'neck/neck-double-decr': 0.8, 'ears/x|ear-wing-decr': 0.6, 'ears/x|ear-scale-decr': 0.2},
        skin='young_african_male', brows='eyebrow009', lashes='eyelashes01'),
    'omar': dict(
        macro=dict(gender=1.0, age=0.58, muscle=0.82, weight=0.38, proportions=0.9, height=0.6, race=dict(asian=0.22, caucasian=0.68, african=0.10)),
        face={'head/head-oval': 0.35, 'head/head-fat-decr': 0.35, 'head/head-scale-horiz-decr': 0.25, 'chin/chin-bones-incr': 0.5, 'chin/chin-prominent-incr': 0.3, 'chin/chin-triangle': 0.2,
              'cheek/x|cheek-bones-incr': 0.35, 'cheek/x|cheek-volume-decr': 0.4, 'nose/nose-hump-incr': 0.35, 'nose/nose-scale-depth-incr': 0.25, 'nose/nose-scale-horiz-decr': 0.3, 'nose/nose-point-down': 0.15,
              'eyes/x|eye-bag-decr': 0.5, 'eyes/x|eye-scale-incr': 0.15, 'eyebrows/eyebrows-trans-down': 0.35, 'eyebrows/eyebrows-angle-up': 0.25, 'mouth/mouth-angles-up': 0.25,
              'neck/neck-double-decr': 0.8, 'neck/neck-scale-depth-decr': 0.2, 'ears/x|ear-wing-decr': 0.5},
        skin='middleage_caucasian_male', brows='eyebrow012', lashes='eyelashes01', tan=(0.80, 0.70, 0.60)),
    'nils': dict(
        macro=dict(gender=1.0, age=0.5, muscle=0.8, weight=0.36, proportions=0.92, height=0.64, race=dict(asian=0.0, caucasian=1.0, african=0.0)),
        face={'head/head-rectangular': 0.4, 'head/head-fat-decr': 0.45, 'head/head-scale-horiz-decr': 0.2, 'chin/chin-bones-incr': 0.6, 'chin/chin-prominent-incr': 0.35, 'chin/chin-width-incr': 0.1,
              'cheek/x|cheek-bones-incr': 0.45, 'cheek/x|cheek-volume-decr': 0.45, 'nose/nose-scale-horiz-decr': 0.4, 'nose/nose-point-up': 0.1, 'nose/nose-volume-decr': 0.3,
              'eyes/x|eye-bag-decr': 0.6, 'eyes/x|eye-scale-incr': 0.1, 'eyebrows/eyebrows-trans-down': 0.35, 'mouth/mouth-angles-up': 0.25, 'mouth/mouth-scale-vert-decr': 0.2,
              'neck/neck-double-decr': 0.8, 'ears/x|ear-wing-decr': 0.6},
        skin='young_caucasian_male', brows='eyebrow009', lashes='eyelashes01', light=2.6, iris=(0.55, 0.85, 1.15)),
    'linh': dict(
        macro=dict(gender=0.0, age=0.48, muscle=0.62, weight=0.36, proportions=0.9, height=0.6, cupsize=0.2, firmness=0.8, race=dict(asian=0.86, caucasian=0.14, african=0.0)),
        face={'head/head-oval': 0.45, 'head/head-fat-decr': 0.2, 'chin/chin-width-decr': 0.3, 'chin/chin-triangle': 0.3, 'chin/chin-prominent-incr': 0.15, 'cheek/x|cheek-bones-incr': 0.25,
              'nose/nose-scale-horiz-decr': 0.4, 'nose/nose-greek-incr': 0.2, 'nose/nose-flaring-decr': 0.3, 'nose/nose-volume-decr': 0.25, 'eyes/x|eye-scale-incr': 0.25, 'eyes/x|eye-height2-incr': 0.2, 'eyes/x|eye-bag-decr': 0.7, 'eyes/x|eye-corner2-up': 0.25,
              'eyebrows/eyebrows-angle-up': 0.3, 'mouth/mouth-angles-up': 0.35, 'neck/neck-double-decr': 0.8, 'ears/x|ear-wing-decr': 0.6, 'ears/x|ear-scale-decr': 0.2},
        skin='young_asian_female', brows='eyebrow002', lashes='eyelashes02'),
    'anna': dict(
        macro=dict(gender=0.0, age=0.5, muscle=0.64, weight=0.36, proportions=0.9, height=0.62, cupsize=0.2, firmness=0.8, race=dict(asian=0.05, caucasian=0.95, african=0.0)),
        face={'head/head-oval': 0.4, 'head/head-fat-decr': 0.3, 'chin/chin-width-decr': 0.2, 'chin/chin-prominent-incr': 0.2, 'chin/chin-bones-incr': 0.2, 'cheek/x|cheek-bones-incr': 0.4, 'cheek/x|cheek-volume-decr': 0.2,
              'nose/nose-scale-horiz-decr': 0.3, 'nose/nose-point-up': 0.2, 'nose/nose-volume-decr': 0.3, 'eyes/x|eye-scale-incr': 0.15, 'eyes/x|eye-bag-decr': 0.7,
              'eyebrows/eyebrows-angle-up': 0.25, 'mouth/mouth-angles-up': 0.35, 'neck/neck-double-decr': 0.8, 'ears/x|ear-wing-decr': 0.6},
        skin='young_caucasian_female', brows='eyebrow002', lashes='eyelashes02', light=1.9, iris=(0.6, 0.95, 0.85)),
    'ada': dict(
        macro=dict(gender=0.0, age=0.5, muscle=0.68, weight=0.36, proportions=0.92, height=0.62, cupsize=0.2, firmness=0.8, race=dict(asian=0.0, caucasian=0.15, african=0.85)),
        face={'head/head-oval': 0.45, 'head/head-fat-decr': 0.3, 'chin/chin-width-decr': 0.2, 'chin/chin-prominent-incr': 0.25, 'cheek/x|cheek-bones-incr': 0.5, 'nose/nose-scale-horiz-decr': 0.35, 'nose/nose-flaring-decr': 0.35,
              'eyes/x|eye-scale-incr': 0.2, 'eyes/x|eye-bag-decr': 0.7, 'eyes/x|eye-corner2-up': 0.2, 'mouth/mouth-lowerlip-volume-decr': 0.3, 'mouth/mouth-upperlip-volume-decr': 0.25, 'mouth/mouth-angles-up': 0.35,
              'eyebrows/eyebrows-angle-up': 0.3, 'neck/neck-double-decr': 0.8, 'ears/x|ear-wing-decr': 0.6},
        skin='young_african_female', brows='eyebrow002', lashes='eyelashes02'),
    'mina': dict(
        macro=dict(gender=0.0, age=0.5, muscle=0.62, weight=0.37, proportions=0.9, height=0.6, cupsize=0.2, firmness=0.8, race=dict(asian=0.3, caucasian=0.62, african=0.08)),
        face={'head/head-oval': 0.4, 'head/head-fat-decr': 0.2, 'chin/chin-width-decr': 0.25, 'chin/chin-prominent-incr': 0.2, 'cheek/x|cheek-bones-incr': 0.35, 'nose/nose-scale-horiz-decr': 0.35, 'nose/nose-hump-incr': 0.12, 'nose/nose-volume-decr': 0.25,
              'eyes/x|eye-scale-incr': 0.3, 'eyes/x|eye-bag-decr': 0.7, 'eyebrows/eyebrows-angle-up': 0.2, 'mouth/mouth-angles-up': 0.35, 'neck/neck-double-decr': 0.8, 'ears/x|ear-wing-decr': 0.6},
        skin='young_caucasian_female2', brows='eyebrow003', lashes='eyelashes02', tan=(0.86, 0.76, 0.67)),
    'bao': dict(
        macro=dict(gender=1.0, age=0.54, muscle=0.84, weight=0.37, proportions=0.88, height=0.58, race=dict(asian=0.8, caucasian=0.05, african=0.15)),
        face={'head/head-square': 0.35, 'head/head-fat-decr': 0.3, 'head/head-scale-horiz-decr': 0.15, 'chin/chin-bones-incr': 0.6, 'chin/chin-prominent-incr': 0.3, 'chin/chin-width-incr': 0.15,
              'cheek/x|cheek-bones-incr': 0.55, 'cheek/x|cheek-volume-decr': 0.3, 'nose/nose-scale-horiz-decr': 0.2, 'nose/nose-flaring-decr': 0.2, 'nose/nose-volume-decr': 0.2,
              'eyes/x|eye-scale-incr': 0.2, 'eyes/x|eye-height2-incr': 0.15, 'eyes/x|eye-bag-decr': 0.6, 'eyebrows/eyebrows-angle-up': 0.45, 'eyebrows/eyebrows-trans-down': 0.35, 'mouth/mouth-angles-up': 0.3, 'mouth/mouth-scale-horiz-incr': 0.15,
              'neck/neck-double-decr': 0.8, 'ears/x|ear-wing-decr': 0.5},
        skin='young_asian_male', brows='eyebrow012', lashes='eyelashes01', tan=(0.86, 0.77, 0.68)),
    'thu': dict(
        macro=dict(gender=0.0, age=0.5, muscle=0.66, weight=0.39, proportions=0.88, height=0.58, cupsize=0.2, firmness=0.8, race=dict(asian=0.8, caucasian=0.06, african=0.14)),
        face={'head/head-round': 0.4, 'head/head-fat-decr': 0.05, 'chin/chin-width-decr': 0.1, 'chin/chin-height-decr': 0.25, 'chin/chin-prominent-incr': 0.15, 'cheek/x|cheek-bones-incr': 0.4,
              'nose/nose-scale-horiz-decr': 0.2, 'nose/nose-scale-vert-decr': 0.2, 'nose/nose-point-up': 0.2, 'nose/nose-flaring-decr': 0.2, 'eyes/x|eye-scale-incr': 0.35, 'eyes/x|eye-height2-incr': 0.3, 'eyes/x|eye-bag-decr': 0.7,
              'eyebrows/eyebrows-angle-up': 0.15, 'mouth/mouth-angles-up': 0.4, 'mouth/mouth-lowerlip-volume-incr': 0.1, 'neck/neck-double-decr': 0.8, 'ears/x|ear-wing-decr': 0.6},
        skin='young_asian_female', brows='eyebrow003', lashes='eyelashes02', tan=(0.88, 0.79, 0.70)),
}


def asset(kind, name, ext):
    d = os.path.join(DATA, kind, name)
    return os.path.join(d, next(f for f in sorted(os.listdir(d)) if f.endswith(ext)))


def make(who, blink=False):
    """Trả về (lưới gốc, {eyes, brows, lashes}); mét, đứng trên z = 0, mặt nhìn về -Y."""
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
    for part, kind, name in (('eyes', 'eyes', 'high-poly'), ('brows', 'eyebrows', p['brows']), ('lashes', 'eyelashes', p['lashes'])):
        parts[part] = HumanService.add_mhclo_asset(asset(kind, name, '.mhclo'), base, asset_type=kind.capitalize(), subdiv_levels=0, material_type='GAMEENGINE')
    return base, parts
