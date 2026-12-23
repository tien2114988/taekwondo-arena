import * as THREE from 'three';
import { NOISE } from './fighter.js';

/** Bỏ các lưới không thuộc nhân vật này (GLB chứa chung cả võ sĩ lẫn trọng tài). */
export function keepOnly(model, names) {
  const drop = [];
  model.traverse((o) => { if (o.isSkinnedMesh && !names.includes(o.name)) drop.push(o); });
  for (const o of drop) o.removeFromParent();
}

/** Da, mắt, tóc của một người. Trả về các lưới có dáng nhắm mắt. */
export function dressSkin(model, store, who) {
  const part = (n) => model.getObjectByName(`${n}_${who}`), skin = part('skin'), eyes = part('eyes'), hair = part('hair');
  skin.material = new THREE.MeshStandardMaterial({ map: store.tex[who + '_skin'], roughness: 0.52, envMapIntensity: 0.6 });
  skin.material.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBind;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBind = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor += .16 * (vn(vBind * 420.) - .5) - .12 * vn(vBind * 38.);')
      // lỗ chân lông, mờ dần khi nhìn xa
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ float h = .00011 * vn(vBind * 650.) + .0001 * vn(vBind.zxy * 210.); vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), r1 = cross(dy, normal), r2 = cross(normal, dx);
  float det = dot(dx, r1), fade = clamp(1. - length(dx) * 1400., 0., 1.); normal = normalize(abs(det) * normal - fade * sign(det) * (dFdx(h) * r1 + dFdy(h) * r2)); }`)
      // ánh sáng thấm qua da: vùng tối ngả đỏ
      .replace('#include <opaque_fragment>', 'float lum = dot(reflectedLight.directDiffuse, vec3(.33)); outgoingLight += diffuseColor.rgb * vec3(.1, .035, .018) * (1. - smoothstep(0., .35, lum));\n#include <opaque_fragment>');
  };
  skin.material.customProgramCacheKey = () => 'skin';
  // mắt, mày, mi, tóc chung một ảnh; ô chứa nhãn cầu (xem scripts/blender/skin.py) thì ướt bóng
  const fine = (opt) => new THREE.MeshStandardMaterial({ map: store.tex[who + '_hair'], alphaTest: 0.4, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.6, envMapIntensity: 0.5, ...opt });
  eyes.material = fine();
  eyes.material.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n if (vMapUv.x > .5 && vMapUv.x < .75 && vMapUv.y < .5) roughnessFactor = .08;'); };
  eyes.material.customProgramCacheKey = () => 'eyes';
  hair.material = fine();
  hair.castShadow = true;
  for (const m of [skin, eyes, hair]) { m.receiveShadow = true; m.frustumCulled = false; }
  return [skin, eyes];
}
