/** Vật liệu của người: vải và da, viết bằng TSL nên chạy được cả trên WebGPU lẫn WebGL 2. */
import * as THREE from 'three';
import { MeshStandardNodeMaterial, PhysicalLightingModel } from 'three/webgpu';
import { Fn, If, abs, atan, attribute, bool, bitangentViewFrame, diffuseColor, dot, float, floor, fract, frontFacing, length, max, mod, select, sin, smoothstep, step, vec2, materialColor, mix, normalMap, normalView, normalViewGeometry, positionLocal, positionGeometry, positionViewDirection, texture, uniform, uv, vec3 } from 'three/tsl';
import { weave, pores } from '../core/detail.js';
import { BELTS, KITS } from './looks.js';

/** Hướng bề mặt nướng từ Blender cộng thêm chi tiết lặp. */
const layered = (base, detail, times, amount, flat) => { const d = texture(detail, uv().mul(times)).xy.sub(0.5).mul(amount), t = base ? texture(base).xyz : vec3(0.5, 0.5, 1), b = flat ? mix(t, vec3(0.5, 0.5, 1), flat) : t; return normalMap(vec3(b.xy.add(d), b.z)); };
/** Tà áo sau: bỏ nếp nhăn nướng sẵn trong ảnh cho dễ đọc tên, chỉ giữ sớ vải. Cùng số đo với `tail` trong shaders/cloth.gdshader của app. */
const tail = () => smoothstep(0.01, 0.09, attribute('_loose', 'float')).mul(smoothstep(0, 0.02, positionGeometry.z.negate())).mul(0.85);

/**
 * Trang phục. `sway`: vạt áo và đuôi đai trễ theo hông (xyz = lệch, w = góc xoáy khi người xoay),
 * cộng vào trước khi xương kéo da nên phải chen trước `setupPosition` gốc.
 */
export class Cloth extends MeshStandardNodeMaterial {
  static get type() { return 'Cloth'; }
  constructor(opt, loose) { super(opt); this.sway = loose ? uniform(new THREE.Vector4()) : null; }
  setupPosition(builder) {
    const w = this.sway;
    if (w) {
      const p = positionGeometry;
      positionLocal.addAssign(attribute('_loose', 'float').mul(w.xyz.add(vec3(p.z, 0, p.x.negate()).mul(w.w)).add(vec3(p.x, 0.12, p.z).mul(w.w.mul(w.w).mul(2).min(0.06))))); // vải canvas dày: chỉ hé ra một chút, không xoè như váy
    }
    return super.setupPosition(builder);
  }
}
/** Gắn vật liệu cho trang phục (ảnh màu + nếp vải nướng từ Blender); `wrinkle` = độ nổi của sớ vải (0 = trơn), `skin` = bộ ảnh, `jacket` = có tà áo. */
export function dress(mesh, store, { wrinkle = 0, skin = 'cloth', jacket = false, ...opt }) {
  const m = mesh.material = new Cloth({ map: store.tex[skin], vertexColors: !!mesh.geometry.attributes.color, side: THREE.DoubleSide, ...opt }, !!mesh.geometry.attributes._loose);
  if (wrinkle) m.normalNode = layered(store.tex[skin + '_n'], weave, 44, wrinkle, jacket && tail()); else m.normalMap = store.tex[skin + '_n'];
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
}

/** Chấm cảm biến in trên giáp và mũ (như giáp điện tử thi đấu) cùng ba vạch chéo làm dấu ở ngực và trán, trả về 0..1. Theo chỗ trên người ở dáng gốc, cùng số đo với print() trong shaders/gear.gdshader của app. */
const sensor = Fn(([p0, helmet]) => {
  const p = vec3(p0.x, select(p0.y.lessThan(0.6), p0.y.add(1.72), p0.y), p0.z).toVar(), th = atan(p.x, p.z).toVar(); // mũ cầm tay đã dời gốc
  const cell = select(helmet, vec2(0.0125, 0.0108), vec2(0.024, 0.0208)).toVar(), g = vec2(th.mul(select(helmet, 0.1, 0.15)), p.y).div(cell).toVar(), odd = mod(floor(g.y), 2).mul(0.5).toVar();
  const c = floor(vec2(g.x.add(odd), g.y)).toVar(), at = c.add(0.5).sub(vec2(odd, 0)).mul(cell).toVar(), a = abs(at.x).div(select(helmet, 0.1, 0.15)).toVar();
  const big = select(helmet, smoothstep(0.35, 0.8, a).mul(smoothstep(1.782, 1.79, at.y)).mul(smoothstep(1.835, 1.8, at.y)).mul(smoothstep(2.4, 1.9, a)).mul(0.0038),
    smoothstep(0.4, 0.85, a).mul(smoothstep(1.082, 1.09, at.y)).mul(smoothstep(1.325, 1.24, at.y)).mul(smoothstep(1.62, 1.45, a)).mul(0.0078));
  const d = length(fract(vec2(g.x.add(odd), g.y)).sub(0.5).mul(cell)), dot_ = smoothstep(big, big.sub(0.0012), d).mul(step(0.0012, big));
  const q = select(helmet, vec2(p.x.div(0.021), p.y.sub(1.75).div(0.008)), vec2(p.x.div(0.036), p.y.sub(1.262).div(0.017))).toVar(), s = q.x.sub(q.y.mul(0.35)).toVar();
  const mark = step(abs(q.y), 1).mul(step(abs(s), 1.2)).mul(step(fract(s.add(1.2).div(0.86)), 0.62)).mul(step(0, p.z));
  return max(dot_, mark);
});
/** Giáp và mũ: da nhân tạo lấm tấm trên mút, không bóng như nhựa đúc. */
export function armour(mesh, store, color, helmet) {
  dress(mesh, store, { roughness: helmet ? 0.52 : 0.66, color, wrinkle: helmet ? 0.12 : 0.2, envMapIntensity: helmet ? 0.8 : 0.55 });
  const m = mesh.material, p = positionGeometry, worn = cloud(p.mul(1.4)).sub(0.5).toVar(); // chỗ sậm chỗ nhạt vì đã dùng nhiều
  m.colorNode = mix(materialColor.rgb.mul(worn.mul(0.22).add(0.98)), vec3(0.72, 0.74, 0.77), sensor(p, bool(helmet)).mul(step(0.35, materialColor.b.add(materialColor.r).mul(4)).mul(0.88)));
}

const rnd = (c) => { const q = fract(c.mul(vec3(0.1031, 0.103, 0.0973))), r = q.add(dot(q, q.yxz.add(33.33))); return fract(r.x.add(r.y).mul(r.z)); };
const cloud = Fn(([at]) => {
  const p = at.mul(8).add(30).toVar(), c = floor(p).toVar(), g = fract(p), f = g.mul(g).mul(g.mul(-2).add(3)).toVar(), h = (x, y, z) => rnd(c.add(vec3(x, y, z)));
  return mix(mix(mix(h(0, 0, 0), h(1, 0, 0), f.x), mix(h(0, 1, 0), h(1, 1, 0), f.x), f.y), mix(mix(h(0, 0, 1), h(1, 0, 1), f.x), mix(h(0, 1, 1), h(1, 1, 1), f.x), f.y), f.z);
});
/** Hoạ tiết của võ phục, tô theo chỗ trên người ở dáng gốc. Cùng cách tính với art_color trong shaders/cloth.gdshader của app. */
const paint = Fn(([art, p, col, fold]) => {
  const x = abs(p.x).toVar(), arm = dot(vec2(x.sub(0.2), float(1.43).sub(p.y)), vec2(0.6, 0.8)).toVar(), sleeve = x.greaterThan(0.2).and(p.y.greaterThan(0.85)).and(arm.greaterThan(0)).toVar();
  const up = select(sleeve, float(0.62).sub(arm), p.y).toVar(), out = col.toVar(); // up: cách gấu bao xa
  const n = cloud(p.mul(vec3(2.6, 1.1, 2.6))).add(cloud(p.mul(5)).mul(0.5)).sub(0.75).toVar(), cut = (v, a, b) => smoothstep(b, a, v).oneMinus(); // giảm dần từ b tới a
  If(art.lessThan(1.5), () => {
    const h = up.add(n.mul(0.7)), k = select(sleeve, cut(h, 0.42, 0.3), cut(h, 0.6, 0.42));
    out.assign(mix(col, mix(vec3(1, 0.62, 0.05), vec3(0.75, 0.05, 0.01), smoothstep(0.12, 0.5, h)).mul(fold), k));
  }).ElseIf(art.lessThan(2.5), () => {
    const sky = mix(mix(vec3(0.012, 0.014, 0.06), vec3(0.22, 0.05, 0.42), smoothstep(-0.12, 0.3, n)), vec3(0.05, 0.4, 0.62), smoothstep(0.12, 0.42, cloud(p.mul(1.7).add(0.4)).sub(0.45)).mul(0.8));
    const q = p.mul(46), r = fract(sin(dot(floor(q), vec3(12.99, 78.23, 37.72))).mul(43758.55));
    out.assign(sky.mul(fold.mul(0.6).add(0.4)).add(step(0.955, r).mul(cut(length(fract(q).sub(0.5)), 0.42, 0.1)).mul(vec3(0.9, 0.95, 1))));
  }).ElseIf(art.lessThan(3.5), () => {
    const side = select(sleeve, float(1), smoothstep(0.1, 0.17, x)), band = sin(up.mul(58).add(n.mul(9)).add(x.mul(16)));
    out.assign(mix(col, mix(vec3(0.95, 0.38, 0.03).mul(fold), vec3(0.02, 0.018, 0.02), smoothstep(0.25, 0.45, band)), side.mul(cut(up, 0.75, 0.55))));
  }).Else(() => { // vảy xếp so le, dày ở gấu quần, cổ tay rồi thưa dần lên người
    const g = select(sleeve, vec2(p.z, up), vec2(atan(x.sub(0.12), p.z.add(0.012)).mul(0.09), p.y)).mul(vec2(30, 19)).toVar();
    const c = fract(vec2(g.x.add(mod(floor(g.y), 2).mul(0.5)), g.y)).sub(vec2(0.5, 1)), d = length(c.mul(vec2(1, 0.95))).toVar(), h = up.add(n.mul(0.35)), k = select(sleeve, cut(h, 0.44, 0.2), cut(h, 0.78, 0.3));
    const gold = mix(vec3(0.62, 0.26, 0.01), vec3(1, 0.7, 0.1), smoothstep(0.1, 0.85, d)).mul(fold.mul(0.75).add(0.45));
    out.assign(mix(col, select(d.greaterThan(0.86), vec3(0.09, 0.04, 0.01), gold), k));
  });
  return out;
});

/**
 * Võ phục, đai (looks.js) và tên đơn vị in sau tà áo, dưới mép giáp (chữ Verdana đậm, vùng 34 x 13,6 cm; tên dài thì ép hẹp lại cho vừa).
 * @returns {{print:(text:string)=>void, wear:(code:string)=>void}} đổi chữ, đổi đồ ("võ phục.đai", mã lạ hoặc trống thì đồ thường)
 */
export function costume(pants, ...jackets) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), t = new THREE.CanvasTexture(c), p = positionGeometry;
  c.width = 512; c.height = 205;
  t.anisotropy = 8;
  const tint = uniform(new THREE.Color(1, 1, 1)), light = uniform(0), art = uniform(0), [trim, belt, edge] = [0, 0, 0].map(() => uniform(new THREE.Vector4())); // w = 0: giữ màu đen có sẵn trong ảnh
  const color = (inked) => Fn(() => {
    const pic = (inked ? mix(materialColor.rgb, vec3(0.768, 0.783, 0.799), tail()) : materialColor.rgb).toVar(), col = pic.mul(tint).toVar();
    If(trim.w.add(belt.w).add(edge.w).greaterThan(0), () => {
      const x = abs(p.x).toVar(), y = p.y, black = smoothstep(0.025, 0.06, max(pic.r, max(pic.g, pic.b))).oneMinus().toVar();
      If(art.greaterThan(0.5), () => { col.assign(mix(paint(art, p, col, pic.g.mul(1.2)), col, black)); });
      If(y.greaterThan(1.2), () => { col.assign(mix(col, trim.rgb, black.mul(trim.w))); }).ElseIf(y.greaterThan(0.7).and(x.lessThan(0.3)), () => {
        const b = select(edge.w.greaterThan(0).and(select(y.greaterThan(0.93), y.lessThan(1), p.x.greaterThan(0))), edge, belt);
        col.assign(mix(col, b.rgb, black.mul(b.w)));
      });
      const leg = x.sub(mix(0.185, 0.09, y.div(0.9))), arm = x.sub(0.2).mul(0.8).add(y.sub(1.43).mul(0.6)), onLeg = y.greaterThan(0.12).and(y.lessThan(0.9));
      const stripe = abs(p.z.add(0.012)).lessThan(0.014).and(select(onLeg, leg.greaterThan(0), y.greaterThan(1).and(arm.greaterThan(0)).and(x.greaterThan(0.1)))).and(abs(art.sub(2)).greaterThan(0.5));
      col.assign(mix(col, trim.rgb.mul(pic), select(stripe, trim.w, 0)));
    });
    if (!inked) return col;
    const at = p.xy.sub(vec2(0.17, 0.788)).div(vec2(-0.34, 0.136));
    return mix(col, vec3(light), select(p.z.lessThan(0).and(frontFacing), texture(t, at).a, 0).mul(0.94));
  })();
  for (const m of [pants, ...jackets]) m.material.colorNode = color(m !== pants); // quần không in chữ: tà áo hất lên là lộ
  const paintIn = (u, hex) => { const k = new THREE.Color(hex || 0); u.value.set(k.r, k.g, k.b, hex ? 1 : 0); };
  return {
    print(text) {
      g.clearRect(0, 0, 512, 205);
      g.font = '900 150px Verdana, "DejaVu Sans", sans-serif'; g.textAlign = 'center';
      g.fillText(text, 256, 167, 490); // chừa chỗ cho dấu trên dưới
      t.needsUpdate = true;
    },
    wear(code = '') {
      const [k, b] = code.split('.'), kit = Object.hasOwn(KITS, k) ? KITS[k] : KITS.trang, sash = Object.hasOwn(BELTS, b) ? BELTS[b] : BELTS.den;
      tint.value.set(kit[1]); paintIn(trim, kit[2]); art.value = kit[3] || 0;
      paintIn(belt, sash[1]); paintIn(edge, sash[2]);
      light.value = +(tint.value.g < 0.2); // áo tối thì chữ trắng
    },
  };
}

/** Bộ đồ thể thao xanh ngực trắng của người khui sâm panh (`sauna`: áo khoác kín màu xám bạc sọc cam để chạy cho ra mồ hôi), tô theo chỗ trên người ở dáng gốc. Cùng số đo với track_color trong shaders/cloth.gdshader của mobile. */
export function trackSuit(mesh, store, sauna = false) {
  const blue = sauna ? vec3(0.17, 0.18, 0.2) : vec3(0.06, 0.36, 0.72), white = sauna ? vec3(0.95, 0.3, 0.04) : vec3(0.8, 0.81, 0.8), p = positionGeometry, x = p.x.abs(), y = p.y;
  const outLeg = x.sub(mix(0.185, 0.09, y.div(0.9))), outArm = x.sub(0.2).mul(0.8).add(y.sub(1.43).mul(0.6)), stripe = p.z.add(0.012).abs().sub(0.017).abs().lessThan(0.009);
  const pants = stripe.and(outLeg.greaterThan(0)).select(white, blue), sleeve = stripe.and(outArm.greaterThan(0)).and(x.greaterThan(0.1)).select(white, blue);
  const chest = y.greaterThan(1.03).and(y.lessThan(x.div(0.12).add(0.5).fract().sub(0.5).abs().mul(0.12).add(1.27))).select(sauna ? blue : white, blue); // mép răng cưa ngang ngực
  const top = attribute('color', 'vec4').rgb; // ảnh có sẵn cà vạt và giày, màu đỉnh có sẵn quần của trọng tài: mỗi chỗ lấy cái còn lại làm nếp
  mesh.material.vertexColors = false;
  mesh.material.colorNode = y.lessThan(0.075).select(vec3(0.8, 0.81, 0.8).mul(top), y.lessThan(0.985).select(pants.mul(texture(store.tex.cloth).rgb), x.greaterThan(0.185).or(y.greaterThan(1.42)).select(sleeve, chest).mul(top)));
}

/** Ánh sáng thấm qua da: chỗ chuyển từ sáng sang tối mềm và ngả đỏ, kênh đỏ thấm xa nhất. */
class SkinLight extends PhysicalLightingModel {
  direct(input, builder) {
    super.direct(input, builder);
    const n = normalViewGeometry.dot(input.lightDirection), w = vec3(0.32, 0.16, 0.1), soft = n.add(w).div(w.add(1)).saturate().sub(normalView.dot(input.lightDirection).saturate()).max(0);
    input.reflectedLight.directDiffuse.addAssign(soft.mul(input.lightColor).mul(diffuseColor.rgb).mul(vec3(1, 0.86, 0.8)).div(Math.PI));
  }
  /** Bóng trên da ấm lên (máu dưới da) thay vì tím theo sàn, cộng chút sáng từ phía máy quay để hốc mắt, dưới mũi không đen kịt. */
  indirect(builder) {
    const { irradiance, reflectedLight } = builder.context, face = normalViewGeometry.z.saturate();
    irradiance.assign(irradiance.mix(irradiance.dot(vec3(0.3, 0.55, 0.15)).mul(vec3(1.12, 0.98, 0.9)), 0.75));
    super.indirect(builder);
    reflectedLight.indirectDiffuse.addAssign(diffuseColor.rgb.mul(vec3(0.3, 0.26, 0.235)).mul(face.mul(0.8).add(0.2)));
  }
}
class Skin extends MeshStandardNodeMaterial {
  static get type() { return 'Skin'; }
  setupLightingModel() { return new SkinLight(); }
}

/** Tóc: bóng chạy ngang theo hướng sợi (Kajiya–Kay), hai lớp: lớp ngoài trắng gắt, lớp trong ngả màu tóc. Hướng sợi = chiều dọc của thẻ tóc. */
class HairLight extends PhysicalLightingModel {
  direct({ lightDirection, lightColor, reflectedLight }) {
    const t = bitangentViewFrame.normalize(), h = lightDirection.add(positionViewDirection).normalize(), n = normalView.dot(lightDirection), lit = n.add(0.3).div(1.3).saturate();
    const lobe = (shift, sharp) => { const d = t.add(normalView.mul(shift)).normalize().dot(h); return d.mul(d).oneMinus().max(0.0001).sqrt().pow(sharp); };
    reflectedLight.directDiffuse.addAssign(lightColor.mul(diffuseColor.rgb).mul(lit).div(Math.PI));
    reflectedLight.directSpecular.addAssign(lightColor.mul(lit).mul(lobe(0.12, 90).mul(0.012).add(diffuseColor.rgb.mul(lobe(-0.1, 22)).mul(0.22))));
  }
  indirect(builder) { super.indirect(builder); builder.context.reflectedLight.indirectDiffuse.addAssign(diffuseColor.rgb.mul(0.3)); }
}
class Hair extends MeshStandardNodeMaterial {
  static get type() { return 'Hair'; }
  setupLightingModel() { return new HairLight(); }
}

/** Bỏ các lưới không thuộc nhân vật này (GLB chứa chung cả võ sĩ lẫn trọng tài). */
export function keepOnly(model, names) {
  const drop = [];
  model.traverse((o) => { if (o.isSkinnedMesh && !names.includes(o.name)) drop.push(o); });
  for (const o of drop) o.removeFromParent();
}

/** Đổi gương mặt: bỏ da, mắt, tóc cũ, gắn lưới của người mới vào cùng bộ xương. */
export function swapHead(model, from, who) {
  const body = model.getObjectByName('body') || model.getObjectByName('suit'), old = [], add = [];
  model.traverse((o) => { if (/^(skin|eyes|hair|tail)_/.test(o.name)) old.push(o); });
  from.traverse((o) => { if (o.isSkinnedMesh && o.name.endsWith('_' + who)) add.push(o); });
  for (const o of old) { o.removeFromParent(); o.material.dispose(); }
  for (const o of add) { const m = new THREE.SkinnedMesh(o.geometry, o.material); m.name = o.name; m.bind(body.skeleton, body.bindMatrix); body.parent.add(m); }
}

/** Da, mắt, tóc của một người. Trả về các lưới có dáng nhắm mắt. */
export function dressSkin(model, store, who) {
  const part = (n) => model.getObjectByName(`${n}_${who}`), skin = part('skin'), eyes = part('eyes'), hair = part('hair'), tail = part('tail'); // tail: đuôi tóc thò ra dưới mũ
  skin.material = new Skin({ map: store.tex[who + '_skin'], envMapIntensity: 0.6 });
  skin.material.normalNode = layered(null, pores, 46, 0.1);
  skin.material.roughnessNode = texture(pores, uv().mul(46)).w.mul(-0.1).add(0.56).add(diffuseColor.g.smoothstep(0.02, 0.12).oneMinus().mul(0.5)); // chân tóc thì lì, không bóng như da
  // mắt, mày, mi, tóc chung một ảnh; ô chứa nhãn cầu (xem scripts/blender/skin.py) thì ướt bóng
  const fine = (T, opt) => new T({ map: store.tex[who + '_hair'], alphaTest: 0.4, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.6, envMapIntensity: 0.5, ...opt });
  eyes.material = fine(MeshStandardNodeMaterial, { transparent: true, alphaTest: 0.03, alphaToCoverage: false }); // mày, mi mềm: vẽ chồng lên da
  const t = uv(), ball = t.x.greaterThan(0.5).and(t.x.lessThan(0.75)).and(t.y.lessThan(0.5));
  // hốc mắt khuất đèn trần: bù sáng cho mắt có hồn, tối dần dưới mi trên, thêm đốm đèn trong tròng
  const lid = normalViewGeometry.y.smoothstep(0, 0.42).mul(0.75).oneMinus(), glint = normalViewGeometry.dot(vec3(-0.17, 0.2, 0.965)).max(0).pow(900).mul(0.8);
  eyes.material.emissiveNode = ball.select(texture(store.tex[who + '_hair']).rgb.mul(vec3(0.3, 0.27, 0.23)).mul(lid).add(glint), vec3(0));
  eyes.material.roughnessNode = ball.select(0.08, 0.6);
  hair.material = fine(Hair, { roughness: 1, envMapIntensity: 0.6, alphaTest: 0.3 });
  hair.castShadow = true;
  if (tail) { tail.material = hair.material; tail.castShadow = tail.receiveShadow = true; tail.frustumCulled = false; }
  for (const m of [skin, eyes, hair]) { m.receiveShadow = true; m.frustumCulled = false; }
  return [skin, eyes];
}
