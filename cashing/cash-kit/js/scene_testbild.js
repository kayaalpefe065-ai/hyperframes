import * as THREE from "three";
import { createEngine, D } from "./engine.js";
import { buildBedroom } from "./room.js";
import { loadCash, resetPose, rotW, aim, curlHand, boneWorld, orientHand } from "./cash.js";
const E = createEngine({ ao: true, dof: true });
const { scene, camera, renderer, grade, bloom, bokeh } = E;
scene.background = new THREE.Color(0x05060c);
scene.environmentIntensity = 0.18;
// character light: warm key motivated by the bedside lamp, cool rim from the window
const key = new THREE.SpotLight(0xffc89a, 6, 7, 0.6, 0.9, 1.4);
key.position.set(-1.2, 2.0, 1.7);
key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
key.shadow.radius = 8;
key.shadow.bias = -0.001;
const rimL = new THREE.SpotLight(0x9fb4ff, 14, 7, 0.5, 0.9, 1.4);
rimL.position.set(1.4, 2.2, -1.6);
scene.add(key, key.target, rimL, rimL.target);
let C;
export const ready = (async () => {
  await buildBedroom(scene);
  C = await loadCash();
  scene.add(C.root);
  window.__C = C;
  C.root.position.set(0.1, 0, 0.2);
  C.root.rotation.y = -0.15;
  key.target.position.set(0.1, 1.1, 0.2);
  rimL.target.position.set(0.1, 1.2, 0.2);
  await new Promise((r) => setTimeout(r, 1500)); // textures
})();
export function renderAt(t) {
  if (!C) return;
  resetPose(C);
  C.root.updateMatrixWorld(true);
  // relaxed standing pose: weight on the left leg, soft knees, arms loose and slightly bent
  const Y = new THREE.Vector3(0, 1, 0),
    X = new THREE.Vector3(1, 0, 0),
    Z = new THREE.Vector3(0, 0, 1);
  rotW(C, "hips", Z, D(2.5));
  rotW(C, "spine", Z, -D(2));
  rotW(C, "chest", Z, -D(1.5));
  rotW(C, "chest", X, D(3));
  rotW(C, "head", Z, D(3));
  rotW(C, "head", X, D(4));
  for (const s of [-1, 1]) {
    const S = s > 0 ? "R" : "L";
    aim(C, "upper_arm." + S, new THREE.Vector3(-s * 0.16, -1, s > 0 ? 0.08 : -0.02));
    aim(C, "forearm." + S, new THREE.Vector3(-s * 0.1, -1, s > 0 ? 0.42 : 0.25));
    {
      const f = boneWorld(C, "hand." + S)
        .sub(boneWorld(C, "forearm." + S))
        .normalize();
      rotW(C, "forearm." + S, f, s * D(window.__tw ?? 0));
    }
    orientHand(C, s, new THREE.Vector3(-s * 0.15, -1, 0.15), new THREE.Vector3(-s * 1, 0, 0.1));
    curlHand(C, s, 0.55, 0.7);
    // legs: slight bend, toes out
    aim(C, "thigh." + S, new THREE.Vector3(s * (s < 0 ? 0.02 : 0.08), -1, s < 0 ? 0.0 : 0.06));
    aim(C, "shin." + S, new THREE.Vector3(s * 0.01, -1, s < 0 ? -0.04 : -0.1));
    rotW(C, "thigh." + S, Y, -s * D(7));
  }
  const views = [
    {
      pos: new THREE.Vector3(-0.05, 1.12, 1.98),
      look: new THREE.Vector3(0.05, 0.95, 0.2),
      fov: 50,
      ap: 0.0012,
    },
    {
      pos: new THREE.Vector3(1.45, 1.35, 1.85),
      look: new THREE.Vector3(0.0, 0.95, 0.15),
      fov: 46,
      ap: 0.0016,
    },
    {
      pos: new THREE.Vector3(0.55, 1.6, 1.32),
      look: new THREE.Vector3(0.1, 1.42, 0.2),
      fov: 35,
      ap: 0.005,
    },
  ];
  const ov = window.__camOverride && window.__camOverride(t);
  const cam = ov || views[Math.min(2, Math.round(t))];
  camera.position.copy(cam.pos);
  camera.fov = cam.fov || 34;
  camera.updateProjectionMatrix();
  camera.lookAt(cam.look);
  renderer.toneMappingExposure = 1.0;
  grade.uniforms.uSat.value = 1.05;
  grade.uniforms.uCon.value = 1.06;
  grade.uniforms.uVig.value = 0.32;
  bloom.strength = 0.18;
  const head = boneWorld(C, "head");
  bokeh.uniforms.focus.value = camera.position.distanceTo(head);
  bokeh.uniforms.aperture.value = cam.ap ?? 0.002;
  bokeh.uniforms.maxblur.value = 0.008;
  E.composer.render();
}
window.__THREE = THREE;
