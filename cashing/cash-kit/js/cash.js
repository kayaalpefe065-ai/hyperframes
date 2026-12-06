// Reusable Cash character (GLB from build_cash.py): load, materials, pose helpers
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

function qmarkTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 320;
  const g = c.getContext("2d");
  g.font = "900 250px Montserrat, Arial, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.shadowColor = "rgba(110,170,255,0.9)";
  g.shadowBlur = 14;
  g.fillStyle = "#e6f3ff";
  g.fillText("?", 128, 172);
  const t = new THREE.CanvasTexture(c);
  t.flipY = false;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function knitNormal() {
  // fine knit/fleece normal map, generated once (deterministic)
  const N = 256;
  const c = document.createElement("canvas");
  c.width = c.height = N;
  const g = c.getContext("2d");
  const im = g.createImageData(N, N);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const h = (X, Y) =>
        Math.sin(X * 0.8) * 0.5 + Math.sin(Y * 0.45 + Math.sin(X * 0.4) * 1.2) * 0.5;
      const dx = h(x + 1, y) - h(x - 1, y);
      const dy = h(x, y + 1) - h(x, y - 1);
      const i = (y * N + x) * 4;
      im.data[i] = 128 + dx * 40;
      im.data[i + 1] = 128 + dy * 40;
      im.data[i + 2] = 255;
      im.data[i + 3] = 255;
    }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(14, 14);
  return t;
}

function strandNormal() {
  // fine lengthwise strand grooves for the hair locks (u = around the lock, v = along it)
  const N = 256;
  const c = document.createElement("canvas");
  c.width = c.height = N;
  const g = c.getContext("2d");
  const im = g.createImageData(N, N);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const ph = (x / N) * Math.PI * 2;
      const dx = Math.cos(ph * 23) * 0.6 + Math.cos(ph * 51 + y * 0.02) * 0.4;
      const i = (y * N + x) * 4;
      im.data[i] = 128 + dx * 60;
      im.data[i + 1] = 128;
      im.data[i + 2] = 255;
      im.data[i + 3] = 255;
    }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.flipY = false;
  return t;
}

export async function loadCash(url = "assets/cash.glb") {
  const gltf = await new GLTFLoader().loadAsync(url);
  const root = gltf.scene;
  const knit = knitNormal();
  const M = {
    Skin: new THREE.MeshPhysicalMaterial({
      color: 0xdedad5,
      roughness: 0.48,
      clearcoat: 0.18,
      clearcoatRoughness: 0.45,
      sheen: 0.35,
      sheenRoughness: 0.6,
      sheenColor: new THREE.Color(0xffe8e0),
    }),
    Hoodie: new THREE.MeshPhysicalMaterial({
      color: 0x1d1d21,
      roughness: 0.9,
      sheen: 1.0,
      sheenRoughness: 0.5,
      sheenColor: new THREE.Color(0x7e7e86),
      normalMap: knit,
      normalScale: new THREE.Vector2(0.35, 0.35),
    }),
    Rib: new THREE.MeshPhysicalMaterial({
      color: 0x1a1a1e,
      roughness: 0.9,
      sheen: 0.9,
      sheenRoughness: 0.45,
      sheenColor: new THREE.Color(0x76767e),
      normalMap: knit,
      normalScale: new THREE.Vector2(0.6, 0.6),
    }),
    Pants: new THREE.MeshPhysicalMaterial({
      color: 0x18181b,
      roughness: 0.86,
      sheen: 0.8,
      sheenRoughness: 0.55,
      sheenColor: new THREE.Color(0x6a6a72),
      normalMap: knit,
      normalScale: new THREE.Vector2(0.25, 0.25),
    }),
    Shoe: new THREE.MeshPhysicalMaterial({
      color: 0xf2f1ee,
      roughness: 0.42,
      clearcoat: 0.35,
      clearcoatRoughness: 0.3,
    }),
    Sole: new THREE.MeshPhysicalMaterial({ color: 0xdedcd6, roughness: 0.7 }),
    String: new THREE.MeshPhysicalMaterial({ color: 0xe8e6e2, roughness: 0.75, sheen: 0.4 }),
    Hair: new THREE.MeshPhysicalMaterial({
      color: 0x5c331b,
      roughness: 0.62,
      vertexColors: true,
      sheen: 0.45,
      sheenRoughness: 0.4,
      sheenColor: new THREE.Color(0xb0754a),
      normalMap: strandNormal(),
      normalScale: new THREE.Vector2(0.5, 0.5),
    }),
    QMark: new THREE.MeshBasicMaterial({
      map: qmarkTexture(),
      transparent: true,
      toneMapped: false,
      color: new THREE.Color(0.95, 1.08, 1.32),
      depthWrite: false,
    }),
  };
  root.traverse((o) => {
    if (!o.isMesh) return;
    const n = (o.material?.name || "").replace(/\.\d+$/, "");
    if (M[n]) o.material = M[n];
    o.castShadow = n !== "QMark";
    o.receiveShadow = n !== "QMark";
    if (n === "QMark") o.renderOrder = 2;
    o.frustumCulled = false;
  });
  const bones = {};
  root.traverse((o) => {
    if (o.isBone) {
      bones[o.name] = o;
      o.userData.rest = o.quaternion.clone();
    }
  });
  const B = (n) => bones[n] || bones[n.replace(".", "")] || bones[n.replace(".", "_")];
  return { root, bones, B, materials: M };
}

const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _v = new THREE.Vector3();
export function resetPose(C) {
  for (const b of Object.values(C.bones)) b.quaternion.copy(b.userData.rest);
}
// rotate a bone about a WORLD axis (on top of its current pose)
export function rotW(C, name, axis, ang) {
  const b = C.B(name);
  if (!b) return;
  b.parent.getWorldQuaternion(_q);
  _q2.setFromAxisAngle(axis, ang);
  // local = parent^-1 * Rw * parent * local
  const inv = _q.clone().invert();
  b.quaternion.premultiply(_q).premultiply(_q2).premultiply(inv);
  b.updateMatrixWorld(true);
}
// aim a bone (its +Y axis) at a world direction, blended by k
export function aim(C, name, dirW, k = 1) {
  const b = C.B(name);
  if (!b) return;
  b.updateMatrixWorld(true);
  const cur = new THREE.Vector3(0, 1, 0)
    .applyQuaternion(b.getWorldQuaternion(new THREE.Quaternion()))
    .normalize();
  const want = dirW.clone().normalize();
  const full = new THREE.Quaternion().setFromUnitVectors(cur, want);
  const part = new THREE.Quaternion().slerp(full, k);
  const ax = new THREE.Vector3(part.x, part.y, part.z);
  const s = ax.length();
  if (s < 1e-6) return;
  rotW(C, name, ax.divideScalar(s), 2 * Math.atan2(s, part.w));
}
// bend a bone about its own local X axis (fingers, knees, elbows)
export function bend(C, name, ang) {
  const b = C.B(name);
  if (!b) return;
  _q2.setFromAxisAngle(new THREE.Vector3(1, 0, 0), ang);
  b.quaternion.multiply(_q2);
}
export function curlHand(C, side, k, thumb = 0.6) {
  const S = side > 0 ? "R" : "L";
  for (let f = 0; f < 4; f++)
    for (let j = 0; j < 3; j++) bend(C, `f${f}${j}.${S}`, k * (j === 0 ? 0.9 : 1.1));
  for (let j = 1; j < 3; j++) bend(C, `th${j}.${S}`, k * thumb * 0.6);
}
export function boneWorld(C, name) {
  return C.B(name).getWorldPosition(new THREE.Vector3());
}

// world orientation helpers
export function setWorldQuat(C, name, qW) {
  const b = C.B(name);
  const pq = b.parent.getWorldQuaternion(new THREE.Quaternion());
  b.quaternion.copy(pq.invert().multiply(qW));
  b.updateMatrixWorld(true);
}
// analytic two-bone IK: upper/lower bones, end = world target for the lower bone's tail, pole = world point the joint bends towards
export function ik2(C, upper, lower, target, pole) {
  const A = boneWorld(C, upper),
    Bp = boneWorld(C, lower);
  const lb = C.B(lower);
  lb.updateMatrixWorld(true);
  if (!lb.userData.len) {
    // length of the lower bone = distance to its first child
    const ch = lb.children.find((c) => c.isBone);
    lb.userData.len = ch ? ch.position.length() : 0.25;
  }
  const l1 = A.distanceTo(Bp),
    l2 = lb.userData.len;
  const toT = target.clone().sub(A);
  const d = Math.min(Math.max(toT.length(), 1e-4), l1 + l2 - 1e-4);
  const dir = toT.normalize();
  const cosA = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d);
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
  const pv = pole.clone().sub(A);
  const perp = pv.sub(dir.clone().multiplyScalar(pv.dot(dir))).normalize();
  const elbow = A.clone()
    .add(dir.clone().multiplyScalar(l1 * cosA))
    .add(perp.multiplyScalar(l1 * sinA));
  aim(C, upper, elbow.clone().sub(A));
  aim(C, lower, target.clone().sub(boneWorld(C, lower)));
  return elbow;
}
// hand frame: F = finger direction, T = towards the thumb, N = palm normal (out of the palm)
export function handFrame(C, side) {
  const S = side > 0 ? "R" : "L";
  const h = boneWorld(C, "hand." + S);
  const F = boneWorld(C, "f10." + S)
    .sub(h)
    .normalize();
  const T0 = boneWorld(C, "th1." + S).sub(h);
  const T = T0.sub(F.clone().multiplyScalar(T0.dot(F))).normalize();
  const N = new THREE.Vector3()
    .crossVectors(F, T)
    .multiplyScalar(side > 0 ? 1 : -1)
    .normalize();
  return { h, F, T, N };
}
// orient a hand so its fingers point along Fw and its palm faces Nw (world). Uses the rest frame from the model build:
// at rest the fingers follow the arm and the palm normal is (-side,0,0) rotated with the arm.
function handRest(C, side) {
  C._hr = C._hr || {};
  if (C._hr[side]) return C._hr[side];
  const S = side > 0 ? "R" : "L";
  const BL = Object.values(C.bones);
  const keep = BL.map((b) => b.quaternion.clone());
  BL.forEach((b) => b.quaternion.copy(b.userData.rest));
  C.root.updateMatrixWorld(true);
  const rq = C.root.getWorldQuaternion(new THREE.Quaternion()).invert();
  const h = boneWorld(C, "hand." + S),
    fa = boneWorld(C, "forearm." + S);
  const F0 = h.clone().sub(fa).applyQuaternion(rq).normalize();
  const N0 = new THREE.Vector3(-side, 0, 0).applyQuaternion(
    new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), F0),
  );
  const q0 = rq.clone().multiply(C.B("hand." + S).getWorldQuaternion(new THREE.Quaternion()));
  BL.forEach((b, i) => b.quaternion.copy(keep[i]));
  C.root.updateMatrixWorld(true);
  return (C._hr[side] = { F0, N0, q0 });
}
export function orientHand(C, side, Fw, Nw, k = 1) {
  const S = side > 0 ? "R" : "L";
  const r = handRest(C, side);
  const rqW = C.root.getWorldQuaternion(new THREE.Quaternion());
  const rqI = rqW.clone().invert();
  const F = Fw.clone().applyQuaternion(rqI).normalize();
  let N = Nw.clone().applyQuaternion(rqI);
  N.sub(F.clone().multiplyScalar(N.dot(F))).normalize();
  const m0 = new THREE.Matrix4().makeBasis(
    r.F0,
    r.N0,
    new THREE.Vector3().crossVectors(r.F0, r.N0),
  );
  const m1 = new THREE.Matrix4().makeBasis(F, N, new THREE.Vector3().crossVectors(F, N));
  const Q = new THREE.Quaternion().setFromRotationMatrix(m1.multiply(m0.invert()));
  const target = rqW.clone().multiply(Q).multiply(r.q0);
  const cur = C.B("hand." + S).getWorldQuaternion(new THREE.Quaternion());
  setWorldQuat(C, "hand." + S, cur.slerp(target, k));
}
