import * as THREE from 'three';
import { dress, NOISE } from './fighter.js';

/**
 * Khuôn mặt vẽ từng điểm ảnh trên GPU: lông mày từng sợi, chân râu, viền mi, môi, mắt ướt, lỗ chân lông, chân tóc.
 * Toạ độ lúc bind (mét): tâm mắt E, khe miệng MOUTH; lấy từ scripts/human.mjs, đổi lưới đầu thì phải đổi theo.
 */
const E = [0.03136, 1.70678, 0.08871], R = 0.0171, MOUTH = 1.6272;
const LAND = `const vec3 E = vec3(${E}); const float ER = ${R}; const float MOUTH = ${MOUTH};
float band(float v, float a, float w) { v = (v - a) / w; return exp(-v * v); }
float hairLine(vec3 p) { float y = p.y - E.y, z = p.z - E.z;
  float line = z > -.03 ? .066 - .006 * smoothstep(.03, .055, abs(p.x)) : z > -.075 ? mix(.004, .066, smoothstep(-.075, -.03, z)) : -.055;
  float ear = (length(vec2((z + .078) / .027, (y + .014) / .04)) - 1.) * .03; return abs(p.x) > .062 ? min(y - line, ear) : y - line; }`;

/** Nét riêng của hai võ sĩ. beard: râu 0..1 · brow: độ rậm lông mày · còn lại là mét. */
export const FACES = {
  chung: { tone: 0xffeed8, beard: 0.28, brow: 0.85, jaw: -0.003, nose: 0.001, noseW: -0.0012, ridge: 0.0012, cheek: 0.0015, chin: -0.001 },
  hong: { tone: 0xe6c49a, beard: 0.95, brow: 1.1, jaw: 0.001, nose: 0.004, noseW: 0.0012, ridge: 0.003, cheek: 0.0035, chin: 0 },
};

/** Nắn lưới đầu theo nét riêng để hai người không giống hệt nhau. */
function reshape(geo, f) {
  const p = geo.attributes.position, near = (v, a, w) => Math.exp(-(((v - a) / w) ** 2)), st = THREE.MathUtils.smoothstep;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const a = Math.abs(x), s = Math.sign(x), v = y - E[1], front = st(z, 0.02, 0.07);
    if (y < 1.55 || Math.hypot(a - E[0], v, z - E[2]) < R * 1.02) continue;
    x += s * f.jaw * near(v, -0.085, 0.03) * st(a, 0.015, 0.05);
    x += s * f.noseW * near(a, 0.013, 0.008) * near(v, -0.037, 0.012) * front;
    z += f.nose * near(a, 0, 0.011) * near(v, -0.024, 0.022) * front;
    z += f.ridge * near(a, 0.024, 0.02) * near(v, 0.019, 0.009) * front;
    x += s * f.cheek * near(a, 0.056, 0.016) * near(v, -0.028, 0.016);
    y -= f.chin * st(-v, 0.08, 0.108) * front;
    y += 0.0016 * near(a, 0.025, 0.006) * near(y, MOUTH, 0.008) * front; // khoé miệng
    p.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
}

export function dressSkin(mesh, side) {
  const f = FACES[side], blink = { value: 0 };
  mesh.geometry = mesh.geometry.clone();
  reshape(mesh.geometry, f);
  dress(mesh, { roughness: 0.5, color: f.tone, envMapIntensity: 0.5 });
  mesh.castShadow = false; // bóng của áo, mũ đã đủ
  mesh.material.userData.blink = blink;
  mesh.material.onBeforeCompile = (s) => {
    s.uniforms.blink = blink;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vBind; uniform float blink; ${LAND}`)
      // chớp mắt: mi trên trượt xuống quanh nhãn cầu
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vBind = position;
{ vec3 e = vec3(position.x < 0. ? -E.x : E.x, E.yz), d = position - e; float l = length(d), k = blink * step(ER * .995, l) * smoothstep(ER * 1.45, ER * 1.12, l) * smoothstep(-.001, .003, d.y) * step(0., d.z);
  float a = k * .85, c = cos(a), n = sin(a); transformed = e + vec3(d.x, d.y * c - d.z * n, d.y * n + d.z * c) * (1. + .03 * k); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}\n${LAND}\nfloat eyeM, wet;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{ vec3 p = vBind; float ax = abs(p.x), y = p.y - E.y, ed = length(vec3(ax, p.yz) - E), front = smoothstep(.035, .065, p.z) * step(1.58, p.y);
  float pore = vn(p * 420.), blotch = vn(p * 38.);
  vec3 base = diffuseColor.rgb, hair = vec3(.028, .02, .016);
  eyeM = (1. - smoothstep(ER * .992, ER * 1.002, ed)) * front; wet = 0.;
  if (eyeM < .5) {
    base *= vec3(1.) - vec3(.03, .06, .06) * blotch - .07 * pore;
    base = mix(base, base * vec3(1.02, .8, .76), .5 * smoothstep(.45, .8, vn(p * 90.)) * front);
    // hốc mắt, rãnh cười, dưới môi: tối nhẹ cho khuôn mặt có khối
    base *= 1. - .22 * front * band(ax, E.x - .012, .008) * band(y, .002, .012);
    base *= 1. - .16 * front * band(ax - .021 - max(0., -y - .036) * .55, .0, .0035) * smoothstep(-.03, -.04, y) * smoothstep(-.072, -.056, y);
    base *= 1. - .2 * front * band(p.y, MOUTH - .0135, .004) * smoothstep(.02, .008, ax);
    // môi
    float mx = ax / .0265, up = .0105 * (1. - mx * mx) - .0016 * band(ax, 0., .004), lo = .0098 * (1. - mx * mx), my = p.y - MOUTH - .0012 * mx * mx;
    float lip = front * smoothstep(1., .9, mx) * smoothstep(up + .0012, up - .0006, my) * smoothstep(-lo - .0015, -lo + .001, my);
    base = mix(base, vec3(.47, .235, .2) * (.88 + .24 * vn(vec3(p.x * 900., p.y * 120., 1.))), lip * .72);
    base *= 1. - .86 * front * smoothstep(1.16, .98, mx) * band(my, .0012, .0026);
    wet = lip * .5;
    // lông mày: từng sợi chéo ra ngoài
    float bx = (ax - .0115) / .0445, by = y - (.0195 + .0058 * sin(clamp(bx, 0., 1.) * 2.5)), thick = mix(.0052, .0018, smoothstep(.25, 1.05, bx));
    float sb = vn(vec3(ax * 1500. - by * 900., by * 260. + ax * 120., 3.)), sh = smoothstep(-.06, .12, bx) * smoothstep(1.1, .8, bx) * smoothstep(thick * 1.25, thick * .35, abs(by) + (sb - .5) * .0016);
    base = mix(base, hair, front * clamp(sh * (.45 + .75 * sb) * ${f.brow.toFixed(2)}, 0., .95));
    // râu: chấm li ti, dày dần về cằm và quai hàm
    float line = mix(-.062, -.012, smoothstep(.026, .078, ax)), jaw = smoothstep(line + .006, line - .012, y) * smoothstep(-.02, .0, p.z), lipT = 1. - smoothstep(1.18, .98, mx) * smoothstep(up + .003, up, my) * smoothstep(-lo - .004, -lo, my);
    float tash = smoothstep(.03, .024, ax) * smoothstep(-.046, -.052, y) * step(-.075, y) * smoothstep(.0015, .005, ax);
    float dots = smoothstep(.42, .75, vn(p * 1500.)) * .6 + .4 * vn(p * 700.);
    float beard = max(jaw, tash * .9) * lipT * smoothstep(-.135, -.112, y) * step(1.57, p.y);
    base = mix(base, mix(base * vec3(.62, .6, .62), hair, .55 * dots), clamp(beard * ${f.beard.toFixed(2)} * (.42 + .7 * dots), 0., .9));
    // viền mi trên, mi dưới
    float rim = smoothstep(ER * 1.2, ER * 1.05, ed) * front * step(ax, E.x + ER) ;
    base = mix(base, vec3(.035, .02, .018), rim * (y > -.001 ? .88 : .5));
    // chân tóc cạo ngắn dần
    float hl = hairLine(p) + .007 * (vn(vec3(p.x * 700., p.y * 160., p.z * 300.)) - .5) + .004 * (vn(p * 120.) - .5);
    base = mix(base, hair * (.8 + .5 * pore), step(1.6, p.y) * smoothstep(-.003, .006, hl) * mix(.62, .95, smoothstep(-.03, .055, y)));
  } else {
    // bóng mi trên đổ lên nhãn cầu
    base *= mix(.3, .86, smoothstep(.0085, -.003, y));
  }
  diffuseColor.rgb = base; }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = eyeM > .5 ? .07 : roughnessFactor + .2 * vn(vBind * 420.) - .1 * vn(vBind * 38.) - .22 * wet;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
if (eyeM < .5) { // lỗ chân lông
  float h = .00015 * vn(vBind * 650.) + .00014 * vn(vBind.zxy * 210.); vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), r1 = cross(dy, normal), r2 = cross(normal, dx);
  float det = dot(dx, r1); vec2 dh = vec2(dFdx(h), dFdy(h)); float fade = clamp(1. - length(dx) * 1400., 0., 1.);
  normal = normalize(abs(det) * normal - fade * sign(det) * (dh.x * r1 + dh.y * r2)); }`)
      .replace('#include <opaque_fragment>', 'float lum = dot(reflectedLight.directDiffuse, vec3(.33)); if (eyeM < .5) outgoingLight += diffuseColor.rgb * vec3(.12, .045, .02) * (1. - smoothstep(0., .35, lum));\n#include <opaque_fragment>');
  };
  mesh.material.customProgramCacheKey = () => 'skin' + side;
}

/** Tóc ngắn: mép tan thành sợi, bóng dọc theo sợi. */
export function dressHair(mesh) {
  dress(mesh, { roughness: 0.62, envMapIntensity: 0.4 });
  mesh.material.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBind;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBind = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}\n${LAND}\nfloat strand;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{ vec3 p = vBind; float top = smoothstep(.05, .1, p.y - E.y); strand = mix(vn(vec3(p.x * 520., p.y * 70., p.z * 420.)), vn(vec3(p.x * 620. + p.z * 60., p.y * 90., p.z * 70.)), top);
  if (hairLine(p) + .016 * (strand - .55) < .004 || smoothstep(.018, .062, p.y - E.y) < .15 + .7 * strand) discard; // hai bên cạo ngắn, chỉ còn màu chân tóc trên da
  diffuseColor.rgb = mix(vec3(.012, .009, .008), vec3(.05, .038, .032), strand * strand); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = .78 - .35 * strand;');
  };
  mesh.material.customProgramCacheKey = () => 'hair';
}
