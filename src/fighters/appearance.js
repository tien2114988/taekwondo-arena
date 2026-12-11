import * as THREE from 'three';

/**
 * Mặc võ phục cho mô hình Mixamo:
 *  - toàn bộ mô hình -> võ phục trắng (dobok)
 *  - thêm giáp hộ thân (hogu) xanh/đỏ theo bên
 *  - thêm đai đen ở thắt lưng
 *
 * Giáp và đai bám theo vị trí xương (Spine / Hips) nhưng giữ hướng theo người,
 * tránh lỗi xoay thừa từ xương của rig Mixamo.
 */

const WHITE = 0xf2f4f8;
const BELT = 0x14161c;
const SIDE_COLOR = { chung: 0x2f7ae5, hong: 0xe23b57 };

export function dressFighter(fighter, side) {
  const model = fighter.model;

  model.traverse((o) => {
    if (!o.isMesh) return;
    o.material = new THREE.MeshStandardMaterial({
      color: WHITE,
      roughness: 0.72,
      metalness: 0.03,
    });
    o.castShadow = true;
    o.receiveShadow = true;
  });

  // --- giáp hộ thân ---
  const hoguGeo = new THREE.CylinderGeometry(0.27, 0.24, 0.5, 16, 1, false);
  hoguGeo.scale(1, 1, 0.66);
  const hogu = new THREE.Mesh(
    hoguGeo,
    new THREE.MeshStandardMaterial({
      color: SIDE_COLOR[side],
      roughness: 0.42,
      metalness: 0.08,
      emissive: SIDE_COLOR[side],
      emissiveIntensity: 0.12,
    })
  );
  hogu.castShadow = true;
  hogu.position.set(0, 1.24, 0.03);

  // viền giáp (squash theo depth trong không gian geometry trước khi xoay)
  const trimGeo = new THREE.TorusGeometry(0.255, 0.02, 6, 24);
  trimGeo.scale(1, 0.66, 1);
  const trim = new THREE.Mesh(
    trimGeo,
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 })
  );
  trim.rotation.x = Math.PI / 2;
  trim.position.y = 0.24;
  hogu.add(trim);

  // --- đai đen ---
  const belt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.235, 0.235, 0.11, 16),
    new THREE.MeshStandardMaterial({ color: BELT, roughness: 0.85 })
  );
  belt.scale.z = 0.72;
  belt.castShadow = true;
  belt.position.set(0, 1.0, 0);

  // ruy băng đai
  const tail = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 0.3, 0.02),
    new THREE.MeshStandardMaterial({ color: BELT, roughness: 0.85 })
  );
  tail.position.set(0.05, -0.18, 0.2);
  belt.add(tail);

  const spine = fighter.bones.get('mixamorigSpine1') || fighter.bones.get('mixamorigSpine');
  const hips = fighter.bones.get('mixamorigHips');

  fighter.root.add(hogu, belt);

  const wp = new THREE.Vector3();
  const toLocal = (bone, mesh, offsetY) => {
    if (!bone) return;
    bone.getWorldPosition(wp);
    fighter.root.worldToLocal(wp);
    mesh.position.set(wp.x, wp.y + offsetY, wp.z);
  };

  return function updateGear() {
    toLocal(spine, hogu, 0.02);
    toLocal(hips, belt, 0.12);
    // giữ hướng theo người (root đã xoay sẵn)
    hogu.rotation.set(0, 0, 0);
    belt.rotation.set(0, 0, 0);
  };
}
