/** Vật liệu của người: vải và da, viết bằng TSL nên chạy được cả trên WebGPU lẫn WebGL 2. */
import * as THREE from 'three';
import { MeshStandardNodeMaterial, PhysicalLightingModel } from 'three/webgpu';
import { attribute, bitangentViewFrame, diffuseColor, normalMap, normalView, normalViewGeometry, positionLocal, positionGeometry, positionViewDirection, texture, uniform, uv, vec3 } from 'three/tsl';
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

/** Ánh sáng thấm qua da: chỗ chuyển từ sáng sang tối mềm và ngả đỏ, kênh đỏ thấm xa nhất. */
class SkinLight extends PhysicalLightingModel {
  direct(input, builder) {
    super.direct(input, builder);
    const n = normalViewGeometry.dot(input.lightDirection), w = vec3(0.32, 0.16, 0.1), soft = n.add(w).div(w.add(1)).saturate().sub(normalView.dot(input.lightDirection).saturate()).max(0);
    input.reflectedLight.directDiffuse.addAssign(soft.mul(input.lightColor).mul(diffuseColor.rgb).mul(vec3(1, 0.86, 0.8)).div(Math.PI));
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

/** Da, mắt, tóc của một người. Trả về các lưới có dáng nhắm mắt. */
export function dressSkin(model, store, who) {
  const part = (n) => model.getObjectByName(`${n}_${who}`), skin = part('skin'), eyes = part('eyes'), hair = part('hair');
  skin.material = new Skin({ map: store.tex[who + '_skin'], envMapIntensity: 0.6 });
  skin.material.normalNode = layered(null, pores, 22, 0.16);
  skin.material.roughnessNode = texture(pores, uv().mul(22)).w.mul(-0.1).add(0.56).add(diffuseColor.g.smoothstep(0.02, 0.12).oneMinus().mul(0.5)); // chân tóc thì lì, không bóng như da
  // mắt, mày, mi, tóc chung một ảnh; ô chứa nhãn cầu (xem scripts/blender/skin.py) thì ướt bóng
  const fine = (T, opt) => new T({ map: store.tex[who + '_hair'], alphaTest: 0.4, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.6, envMapIntensity: 0.5, ...opt });
  eyes.material = fine(MeshStandardNodeMaterial, { transparent: true, alphaTest: 0.03, alphaToCoverage: false }); // mày, mi mềm: vẽ chồng lên da
  const t = uv();
  eyes.material.roughnessNode = t.x.greaterThan(0.5).and(t.x.lessThan(0.75)).and(t.y.lessThan(0.5)).select(0.08, 0.6);
  hair.material = fine(Hair, { roughness: 1, envMapIntensity: 0.6, alphaTest: 0.3 });
  hair.castShadow = true;
  for (const m of [skin, eyes, hair]) { m.receiveShadow = true; m.frustumCulled = false; }
  return [skin, eyes];
}
