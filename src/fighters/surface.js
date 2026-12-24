/** Vật liệu của người: vải và da, viết bằng TSL nên chạy được cả trên WebGPU lẫn WebGL 2. */
import * as THREE from 'three';
import { MeshStandardNodeMaterial, PhysicalLightingModel } from 'three/webgpu';
import { attribute, bitangentViewFrame, diffuseColor, materialColor, mix, normalMap, normalView, normalViewGeometry, positionLocal, positionGeometry, positionViewDirection, texture, uniform, uv, vec3 } from 'three/tsl';
import { weave, pores } from '../core/detail.js';

/** Hướng bề mặt nướng từ Blender cộng thêm chi tiết lặp. */
const layered = (base, detail, times, amount) => { const d = texture(detail, uv().mul(times)).xy.sub(0.5).mul(amount), b = base ? texture(base).xyz : vec3(0.5, 0.5, 1); return normalMap(vec3(b.xy.add(d), b.z)); };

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
      positionLocal.addAssign(attribute('_loose', 'float').mul(w.xyz.add(vec3(p.z, 0, p.x.negate()).mul(w.w)).add(vec3(p.x, 0.12, p.z).mul(w.w.mul(w.w).mul(2).min(0.3)))));
    }
    return super.setupPosition(builder);
  }
}
/** Gắn vật liệu cho trang phục (ảnh màu + nếp vải nướng từ Blender); `wrinkle` = độ nổi của sớ vải (0 = trơn), `skin` = bộ ảnh. */
export function dress(mesh, store, { wrinkle = 0, skin = 'cloth', ...opt }) {
  const m = mesh.material = new Cloth({ map: store.tex[skin], vertexColors: !!mesh.geometry.attributes.color, side: THREE.DoubleSide, ...opt }, !!mesh.geometry.attributes._loose);
  if (wrinkle) m.normalNode = layered(store.tex[skin + '_n'], weave, 44, wrinkle); else m.normalMap = store.tex[skin + '_n'];
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
}

/**
 * Tên đơn vị in đen sau tà áo, dưới mép giáp (WT: chữ Verdana đậm, vùng 30 x 12 cm). Tên dài thì ép hẹp lại cho vừa.
 * @returns {(text:string)=>void} đổi chữ
 */
export function backPrint(...meshes) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), t = new THREE.CanvasTexture(c), p = positionGeometry;
  c.width = 512; c.height = 205;
  t.anisotropy = 8;
  const at = p.xy.sub(vec3(0.15, 0.8, 0).xy).div(vec3(-0.3, 0.12, 1).xy), ink = p.z.lessThan(0).select(texture(t, at).a, 0);
  for (const m of meshes) m.material.colorNode = materialColor.mul(ink.mul(0.94).oneMinus());
  return (text) => {
    g.clearRect(0, 0, 512, 205);
    g.font = '900 150px Verdana, "DejaVu Sans", sans-serif'; g.textAlign = 'center';
    g.fillText(text, 256, 167, 490); // chừa chỗ cho dấu trên dưới
    t.needsUpdate = true;
  };
}

/** Bộ đồ thể thao xanh ngực trắng của người khui sâm panh, tô theo chỗ trên người ở dáng gốc. Cùng số đo với track_color trong shaders/cloth.gdshader của mobile. */
export function trackSuit(mesh, store) {
  const blue = vec3(0.06, 0.36, 0.72), white = vec3(0.8, 0.81, 0.8), p = positionGeometry, x = p.x.abs(), y = p.y;
  const outLeg = x.sub(mix(0.185, 0.09, y.div(0.9))), outArm = x.sub(0.2).mul(0.8).add(y.sub(1.43).mul(0.6)), stripe = p.z.add(0.012).abs().sub(0.017).abs().lessThan(0.009);
  const pants = stripe.and(outLeg.greaterThan(0)).select(white, blue), sleeve = stripe.and(outArm.greaterThan(0)).and(x.greaterThan(0.1)).select(white, blue);
  const chest = y.greaterThan(1.03).and(y.lessThan(x.div(0.12).add(0.5).fract().sub(0.5).abs().mul(0.12).add(1.27))).select(white, blue); // mép răng cưa ngang ngực
  const top = attribute('color', 'vec4').rgb; // ảnh có sẵn cà vạt và giày, màu đỉnh có sẵn quần của trọng tài: mỗi chỗ lấy cái còn lại làm nếp
  mesh.material.vertexColors = false;
  mesh.material.colorNode = y.lessThan(0.075).select(white.mul(top), y.lessThan(0.985).select(pants.mul(texture(store.tex.cloth).rgb), x.greaterThan(0.185).or(y.greaterThan(1.42)).select(sleeve, chest).mul(top)));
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
  const body = model.getObjectByName('body'), old = [], add = [];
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
