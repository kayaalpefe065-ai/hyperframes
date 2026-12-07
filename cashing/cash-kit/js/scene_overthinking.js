// Cashing video #004 "Overthinking": Cash on the bed edge, a short chat reply, thought bubbles and loops, facts vs. assumptions.
// Built on the cash-kit scene "scene_bett_handy.js" (grip solver, leg IK, thigh solver, bed dent).
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { createEngine, D } from "./engine.js";
import { buildBedroom } from "./room.js";
import {
  loadCash,
  resetPose,
  rotW,
  bend,
  boneWorld,
  setWorldQuat,
  ik2,
  orientHand,
} from "./cash.js";
import * as SC4 from "./screens4.js";
import * as FXM from "./fx4.js";
import { WORDS } from "./words_004.js";

export const DUR = 50.2;
const E = createEngine({ ao: true, dof: true });
const { scene, camera, renderer, grade, bloom, bokeh } = E;
scene.background = new THREE.Color(0x05060c);
scene.environmentIntensity = 0.15;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const cl = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const ease = (x) => {
  x = cl(x);
  return x * x * (3 - 2 * x);
};
const lerp = (a, b, k) => a + (b - a) * k;
const QS = new URLSearchParams(location.search);

// ---- seat layout ----
const THETA = Math.PI / 2 - 0.3;
const FWD = V(Math.sin(THETA), 0, Math.cos(THETA));
const RIGHT = V(Math.cos(THETA), 0, -Math.sin(THETA)); // side of the .R limbs
const HIP = V(-0.43, 0.585, -0.55);
const SEAT = { x: -0.43, z: -0.55 };

// ---- lights ----
const key = new THREE.SpotLight(0xffc28e, 7, 6, 0.42, 1, 1.5);
key.position.set(-1.6, 1.9, -1.2);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.radius = 4;
key.shadow.normalBias = 0.012;
key.shadow.bias = -0.0008;
const rim = new THREE.SpotLight(0xb4c0f0, 10, 7, 0.55, 1, 1.4);
rim.position.set(-0.9, 2.3, -2.0);
const fill = new THREE.SpotLight(0xe2e0f0, 1.4, 6, 0.9, 1, 1.2);
fill.position.set(1.4, 1.5, 0.6);
const glow = new THREE.PointLight(0xa8c8ff, 0.35, 0.7, 1.6);
const camFill = new THREE.PointLight(0xfff1e2, 0, 2.2, 1.8); // soft light from the lens side for close-ups
scene.add(key, key.target, rim, rim.target, fill, fill.target, glow, camFill);
for (const l of [key, rim, fill]) l.target.position.copy(HIP).add(V(0, 0.45, 0));

// ---- phone ----
const PW = 0.072,
  PH = 0.15,
  PT = 0.0085;
const phone = new THREE.Group();
const body = new THREE.Mesh(
  new RoundedBoxGeometry(PW, PH, PT, 4, 0.0075),
  new THREE.MeshPhysicalMaterial({
    color: 0x16171c,
    roughness: 0.35,
    metalness: 0.6,
    clearcoat: 0.6,
  }),
);
body.castShadow = true;
phone.add(body);
const scv = document.createElement("canvas");
scv.width = 720;
scv.height = 1560;
const stex = new THREE.CanvasTexture(scv);
stex.colorSpace = THREE.SRGBColorSpace;
stex.anisotropy = 8;
const smat = new THREE.MeshBasicMaterial({ map: stex, color: 0xffffff });
const screen = new THREE.Mesh(new THREE.PlaneGeometry(PW - 0.006, PH - 0.008), smat);
screen.position.z = PT / 2 + 0.0004;
phone.add(screen);
scene.add(phone);
const SW = PW - 0.006,
  SH = PH - 0.008;

// ================= TIMELINE =================
// typing on the keyboard: taps every ~0.13 s on keys inside the thumb's reach (u 0.3-0.7, v 0.25-0.5)
function rng(seed) {
  let s = seed >>> 0;
  return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
}
const KEY_ROWS_Y = [448, 494, 540];
function makeTyping(t0, t1, seed) {
  const r = rng(seed);
  const taps = [];
  for (let tt = t0; tt <= t1 + 1e-6; tt += 0.13) {
    const x = 118 + r() * 128,
      y = KEY_ROWS_Y[Math.floor(r() * 3)];
    taps.push([tt, x, y]);
  }
  return taps;
}
const TYPE = [
  {
    t0: 16.2,
    t1: 17.95,
    text: "Hey, alles gut? Hab ich was falsch",
    taps: makeTyping(16.2, 17.95, 7),
  },
  { t0: 34.2, t1: 35.5, text: "Alles okay bei dir?", taps: makeTyping(34.2, 35.5, 11) },
];
const uvOf = ([x, y]) => [x / 360, 1 - y / 780];
const TAPS = [
  // [time, u, v, hold]
  [18.75, ...uvOf(SC4.KEY_DEL), 0.72], // hold delete: the draft disappears
  [35.75, ...uvOf(SC4.KEY_SEND), 0.08], // send
];
const REST0 = [0.45, 0.3];

function thumbUV(t) {
  if (window.__thumbOv) return window.__thumbOv;
  const REST = REST0;
  let u = REST[0],
    v = REST[1],
    lift = 0,
    press = null;
  for (const w of TYPE) {
    const T = w.taps;
    const first = T[0],
      last = T[T.length - 1];
    if (t > first[0] - 0.3 && t < first[0]) {
      const p = ease((t - first[0] + 0.3) / 0.3);
      const [tu, tv] = uvOf([first[1], first[2]]);
      u = lerp(REST[0], tu, p);
      v = lerp(REST[1], tv, p);
      lift = Math.sin(Math.PI * p) * 0.8;
    } else if (t >= first[0] && t < last[0]) {
      let i = 0;
      while (i + 1 < T.length && T[i + 1][0] <= t) i++;
      const p = (t - T[i][0]) / (T[i + 1][0] - T[i][0]);
      const a = uvOf([T[i][1], T[i][2]]),
        b = uvOf([T[i + 1][1], T[i + 1][2]]);
      const e = ease(p);
      u = lerp(a[0], b[0], e);
      v = lerp(a[1], b[1], e);
      lift = Math.sin(Math.PI * p) * 0.55;
      if (p < 0.2) press = [T[i][1], T[i][2]];
    } else if (t >= last[0] && t < last[0] + 0.3) {
      const p = ease((t - last[0]) / 0.3);
      const [tu, tv] = uvOf([last[1], last[2]]);
      u = lerp(tu, REST[0], p);
      v = lerp(tv, REST[1], p);
      lift = Math.sin(Math.PI * p) * 0.8;
      if (p < 0.15) press = [last[1], last[2]];
    }
  }
  for (const [tp, tu, tv, hold] of TAPS) {
    const a = (t - (tp - 0.32)) / 0.32,
      b = (t - (tp + hold)) / 0.32;
    if (a > 0 && b < 1) {
      if (a < 1) {
        const p = ease(a);
        u = lerp(REST[0], tu, p);
        v = lerp(REST[1], tv, p);
        lift = Math.sin(Math.PI * Math.min(1, a * 1.15)) * 0.9;
      } else if (b <= 0) {
        u = tu;
        v = tv;
        lift = 0;
        press = [tu * 360, (1 - tv) * 780];
      } else {
        const p = ease(b);
        u = lerp(tu, REST[0], p);
        v = lerp(tv, REST[1], p);
        lift = Math.sin(Math.PI * p) * 0.9;
      }
    }
  }
  return { u, v, lift, press };
}

// chat state over time
const OLD = [
  [0, "Hahaha du bist so lustig!! Bis morgen?", 1],
  [1, "Hast du morgen Lust auf Kino? Ich lad dich ein!", 1],
];
function chatState(t) {
  const msgs = OLD.slice();
  msgs.push([0, "ok.", cl((t - 0.42) / 0.22)]);
  let typing = t < 0.42 ? 1 : 0;
  let input = "";
  for (const w of TYPE) {
    if (t >= w.t0) {
      const k = cl((t - w.t0) / (w.t1 - w.t0 + 0.08));
      input = w.text.slice(0, Math.round(k * w.text.length));
    }
  }
  if (t >= 18.0 && t < 34.2) {
    // holding delete removes the draft (accelerating)
    const k = cl((t - 18.78) / 0.62);
    const s = TYPE[0].text;
    input = s.slice(0, Math.round(s.length * (1 - k * k)));
  }
  if (t >= 35.8) {
    input = "";
    msgs.push([1, "Alles okay bei dir?", cl((t - 35.8) / 0.22)]);
    if (t >= 36.0 && t < 36.55) typing = cl((t - 36.0) / 0.15);
    msgs.push([0, "Ja klar! War nur grad im Stress, sorry!", cl((t - 36.55) / 0.22)]);
  }
  const kb = (t > 15.8 && t < 19.7) || (t > 33.9 && t < 35.95);
  return {
    msgs,
    typing,
    input,
    kb,
    big: !kb,
    caret: Math.floor(t * 2.2) % 2 === 0 || (t > 16.1 && t < 19.5) || (t > 34.1 && t < 35.8),
    t,
  };
}

// draws the phone screen for time t, returns brightness 0..1
const g2 = scv.getContext("2d");
function drawScreen(t) {
  const g = g2;
  g.setTransform(2, 0, 0, 2, 0, 0);
  const st = chatState(t);
  st.pressed = thumbUV(t).press;
  SC4.chat4(g, st);
  // face down on the bed from ~38.3 s: screen goes dark
  const b = 1 - cl((t - 38.25) / 0.3);
  if (b < 1) {
    g.fillStyle = `rgba(0,0,0,${1 - b})`;
    g.fillRect(0, 0, 360, 780);
  }
  stex.needsUpdate = true;
  return b;
}

// right-hand modes over time (consecutive keys with different modes blend)
const RH = [
  [0, "HOLD"],
  [37.35, "HOLD"],
  [38.2, "BED"],
  [38.55, "LIFT"],
  [39.15, "THIGH"],
  [999, "THIGH"],
];
const HD = [
  [0, "PHONE"],
  [1.5, "PHONE"],
  [1.85, "PEER"],
  [2.9, "PEER"],
  [3.3, "THINK"],
  [6.2, "THINK"],
  [6.55, "LOOKR"],
  [7.9, "LOOKR"],
  [8.25, "LOOKL"],
  [9.3, "LOOKL"],
  [9.65, "THINK"],
  [11.2, "THINK"],
  [11.5, "PHONE"],
  [13.8, "PHONE"],
  [14.2, "THINK"],
  [15.9, "THINK"],
  [16.2, "PHONE"],
  [19.7, "PHONE"],
  [20.2, "HUNCH"],
  [22.75, "HUNCH"],
  [23.1, "UP"],
  [25.9, "UP"],
  [26.4, "LOOKR"],
  [27.9, "LOOKR"],
  [28.3, "LOOKL"],
  [33.6, "LOOKL"],
  [34.05, "PHONE"],
  [37.3, "PHONE"],
  [37.75, "BED"],
  [38.6, "BED"],
  [39.4, "UP"],
  [999, "UP"],
];
const POSE = {
  PHONE: { hips: 6, spine: 7, chest: 5, cyaw: 4, neck: 12, head: 20, hyaw: 6, hroll: -3 },
  PEER: { hips: 8, spine: 10, chest: 8, cyaw: 4, neck: 10, head: 13, hyaw: 4, hroll: -7 },
  THINK: { hips: 3, spine: 3, chest: 1, cyaw: 2, neck: 0, head: -9, hyaw: 7, hroll: 7 },
  LOOKR: { hips: 3, spine: 3, chest: 1, cyaw: 6, neck: -2, head: -14, hyaw: 20, hroll: 3 },
  LOOKL: { hips: 3, spine: 3, chest: 1, cyaw: -2, neck: -2, head: -14, hyaw: -18, hroll: -3 },
  HUNCH: { hips: 10, spine: 13, chest: 11, cyaw: 3, neck: 14, head: 20, hyaw: 3, hroll: -4 },
  UP: { hips: 3, spine: 4, chest: 2, cyaw: 2, neck: 3, head: -1, hyaw: 2, hroll: 0 },
  BED: { hips: 8, spine: 9, chest: 8, cyaw: 16, neck: 16, head: 26, hyaw: 34, hroll: -4 },
};
function seg(keys, t) {
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, a] = keys[i],
      [t1, b] = keys[i + 1];
    if (t < t1) return a === b ? { a, b: a, w: 0 } : { a, b, w: ease((t - t0) / (t1 - t0)) };
  }
  const l = keys[keys.length - 1][1];
  return { a: l, b: l, w: 0 };
}

// ================= helpers from the kit scene =================
function dentBed(bed) {
  bed.updateMatrixWorld(true);
  bed.traverse((o) => {
    if (!o.isMesh) return;
    const n = (o.material.name || o.name || "").replace(/\.\d+$/, "");
    if (n !== "Duvet" && n !== "Sheet") return;
    const g = o.geometry.clone();
    const p = g.attributes.position;
    const inv = o.matrixWorld.clone().invert();
    const w = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      w.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
      if (w.y < 0.36) continue;
      const dx = (w.x - (SEAT.x + 0.02)) / 0.24,
        dz = (w.z - SEAT.z) / 0.3;
      const r2 = dx * dx + dz * dz;
      if (r2 >= 1) continue;
      const k = (1 - r2) * (1 - r2);
      w.y -= 0.075 * k;
      w.x += 0.008 * k * Math.sign(w.x - SEAT.x);
      w.applyMatrix4(inv);
      p.setXYZ(i, w.x, w.y, w.z);
    }
    g.computeVertexNormals();
    o.geometry = g;
  });
}
function restQ(C, name) {
  C._rq = C._rq || {};
  if (C._rq[name]) return C._rq[name];
  const BL = Object.values(C.bones),
    keep = BL.map((b) => b.quaternion.clone());
  const rp = C.root.position.clone(),
    rr = C.root.rotation.y;
  C.root.position.set(0, 0, 0);
  C.root.rotation.y = 0;
  BL.forEach((b) => b.quaternion.copy(b.userData.rest));
  C.root.updateMatrixWorld(true);
  const q = C.B(name).getWorldQuaternion(new THREE.Quaternion());
  BL.forEach((b, i) => b.quaternion.copy(keep[i]));
  C.root.position.copy(rp);
  C.root.rotation.y = rr;
  C.root.updateMatrixWorld(true);
  return (C._rq[name] = q);
}
const _l = new THREE.Vector3();
function phoneSDF(pw) {
  _l.copy(pw);
  phone.worldToLocal(_l);
  const qx = Math.abs(_l.x) - PW / 2,
    qy = Math.abs(_l.y) - PH / 2,
    qz = Math.abs(_l.z) - PT / 2;
  const out = Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0));
  return out + Math.min(Math.max(qx, qy, qz), 0);
}
const S12 = 1.22;
const GRIP = { palmR: 0.017, thR: 0.0118 * 1.22, thL: [0.03 * 1.22, 0.026 * 1.22, 0.02 * 1.22] };
const SEG = [0.029 * S12, 0.021 * S12, 0.016 * S12];
const RAD = [0.0128 * S12, 0.0118 * S12, 0.0105 * S12];
function curlW(C, name, Nw, a) {
  const b = C.B(name);
  b.updateMatrixWorld(true);
  const p0 = b.getWorldPosition(new THREE.Vector3());
  const dir = b
    .localToWorld(new THREE.Vector3(0, 0.02, 0))
    .sub(p0)
    .normalize();
  const ax = new THREE.Vector3().crossVectors(dir, Nw);
  if (ax.lengthSq() < 1e-8) return;
  rotW(C, name, ax.normalize(), a);
}
const tipOf = (C, b, len) => C.B(b).localToWorld(V(0, len, 0));
const GRIP_EDGE = 0.04;
let C, R;
const FING = (S) => [0, 1, 2, 3].flatMap((f) => [0, 1, 2].map((j) => `f${f}${j}.${S}`));
const THB = (S) => [`th0.${S}`, `th1.${S}`, `th2.${S}`];
const ARM = (S) => [`upper_arm.${S}`, `forearm.${S}`, `hand.${S}`, ...FING(S), ...THB(S)];
function resetBones(names) {
  for (const n of names) {
    const b = C.B(n);
    if (b) b.quaternion.copy(b.userData.rest);
  }
  C.root.updateMatrixWorld(true);
}
const snap = (names) => names.map((n) => C.B(n).quaternion.clone());
// frame <-> quaternion. Hand frame: F (fingers), U (phone long axis), N (palm normal / screen), with F = U x N
function frameQ(F, U, N) {
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(U, N, F));
}
function qFrame(q) {
  return {
    U: V(1, 0, 0).applyQuaternion(q),
    N: V(0, 1, 0).applyQuaternion(q),
    F: V(0, 0, 1).applyQuaternion(q),
  };
}
function ortho(F, N) {
  N = N.clone().normalize();
  F = F.clone()
    .sub(N.clone().multiplyScalar(F.dot(N)))
    .normalize();
  return { F, N, U: new THREE.Vector3().crossVectors(N, F) };
}
// thigh capsule distance (minus nothing)
function capDist(p, a, b) {
  const ab = b.clone().sub(a);
  const k = cl(p.clone().sub(a).dot(ab) / ab.lengthSq());
  return p.distanceTo(a.clone().add(ab.multiplyScalar(k)));
}
const CAPR = 0.088;

// bed placement of the phone (face down on the duvet, right of the hip), fitted to the duvet surface
let BEDP = null;
function fitBedPhone() {
  let best = null;
  for (let r = 0.3; r <= 0.46; r += 0.02)
    for (let f = -0.22; f <= 0.02; f += 0.02) {
      fitBedAt(HIP.clone().add(RIGHT.clone().multiplyScalar(r)).add(FWD.clone().multiplyScalar(f)));
      const sh = boneWorld(C, "upper_arm.R");
      if (BEDP.pos.x > -0.4 || BEDP.pos.distanceTo(sh) > 0.6) continue; // stay on the bed, within reach
      const score = BEDP.lift + Math.abs(BEDP.N.y + 1) * 0.05;
      if (!best || score < best.score) best = { score, c: BEDP.c };
    }
  fitBedAt(best.c);
  // the duvet settles under the phone: smooth the folds locally towards the resting height
  const h0 = BEDP.pos.y - PT / 2 - 0.0015;
  R.bed.updateMatrixWorld(true);
  R.bed.traverse((o) => {
    if (!o.isMesh) return;
    const n = (o.material.name || o.name || "").replace(/\.\d+$/, "");
    if (n !== "Duvet") return;
    const p = o.geometry.attributes.position;
    const inv = o.matrixWorld.clone().invert();
    const w = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      w.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
      if (w.y < 0.4) continue;
      const d = Math.hypot(w.x - best.c.x, w.z - best.c.z);
      if (d > 0.17) continue;
      const k = d < 0.1 ? 1 : 1 - ease((d - 0.1) / 0.07);
      w.y = lerp(w.y, h0 - 0.002, k);
      w.applyMatrix4(inv);
      p.setXYZ(i, w.x, w.y, w.z);
    }
    p.needsUpdate = true;
    o.geometry.computeVertexNormals();
    o.geometry.computeBoundingSphere();
    o.geometry.computeBoundingBox();
  });
  fitBedAt(best.c);
}
function fitBedAt(c) {
  const Fb = RIGHT.clone().multiplyScalar(0.75).add(FWD.clone().multiplyScalar(0.66)).normalize();
  const Ub = new THREE.Vector3().crossVectors(V(0, -1, 0), Fb); // U = N x F
  const meshes = [];
  R.bed.traverse((o) => o.isMesh && meshes.push(o));
  const rc = new THREE.Raycaster();
  const pts = [];
  for (const a of [-0.5, 0, 0.5])
    for (const b of [-0.5, 0, 0.5]) {
      const p = c
        .clone()
        .add(Fb.clone().multiplyScalar(a * PW))
        .add(Ub.clone().multiplyScalar(b * PH));
      rc.set(V(p.x, 2, p.z), V(0, -1, 0));
      const h = rc.intersectObjects(meshes, false)[0];
      pts.push(V(p.x, h ? h.point.y : 0.6, p.z));
    }
  // least-squares plane y = a x + b z + c
  let sx = 0,
    sz = 0,
    sy = 0,
    sxx = 0,
    szz = 0,
    sxz = 0,
    sxy = 0,
    szy = 0;
  const n = pts.length;
  for (const p of pts) {
    sx += p.x;
    sz += p.z;
    sy += p.y;
    sxx += p.x * p.x;
    szz += p.z * p.z;
    sxz += p.x * p.z;
    sxy += p.x * p.y;
    szy += p.z * p.y;
  }
  const M = new THREE.Matrix3().set(sxx, sxz, sx, sxz, szz, sz, sx, sz, n);
  const sol = V(sxy, szy, sy).applyMatrix3(M.clone().invert());
  const plane = (x, z) => sol.x * x + sol.y * z + sol.z;
  const nrm = V(-sol.x, 1, -sol.y).normalize();
  let lift = 0;
  for (const p of pts) lift = Math.max(lift, p.y - plane(p.x, p.z));
  const fr = ortho(Fb, nrm.clone().negate());
  const pos = V(c.x, plane(c.x, c.z) + lift, c.z).add(nrm.clone().multiplyScalar(PT / 2 + 0.0015));
  BEDP = {
    c,
    lift,
    pos,
    F: fr.F,
    U: fr.U,
    N: fr.N,
    q: new THREE.Quaternion().setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(fr.F, fr.U, fr.N),
    ),
    spread: Math.max(...pts.map((p) => p.y)) - Math.min(...pts.map((p) => p.y)),
  };
}

export const ready = (async () => {
  R = await buildBedroom(scene);
  dentBed(R.bed);
  const moon = R.lights.moon;
  moon.target.position.set(-0.45, 0.6, -0.5);
  moon.shadow.mapSize.set(4096, 4096);
  Object.assign(moon.shadow.camera, { left: -1.8, right: 1.8, top: 1.8, bottom: -1.8 });
  moon.shadow.camera.updateProjectionMatrix();
  moon.shadow.normalBias = 0.01;
  moon.intensity = 2.0;
  C = await loadCash();
  scene.add(C.root);
  window.__C = C;
  C.materials.Hoodie.normalMap = null;
  C.materials.Hoodie.needsUpdate = true;
  const decals = [];
  C.root.traverse((o) => o.name === "QMark" && decals.push(o));
  for (const pass of [E.gtao, E.bokeh].filter(Boolean)) {
    const r0 = pass.render.bind(pass);
    pass.render = (...a) => {
      decals.forEach((d) => (d.visible = false));
      r0(...a);
      decals.forEach((d) => (d.visible = true));
    };
  }
  C.root.rotation.y = THETA;
  C.root.position.copy(HIP).sub(V(0, 0.88, 0));
  C.root.updateMatrixWorld(true);
  fitBedPhone();
  initFX();
  await new Promise((r) => setTimeout(r, 1500));
})();

let BEDMESH = null;
const _rc = new THREE.Raycaster();
function duvetClear() {
  if (!BEDMESH) {
    BEDMESH = [];
    R.bed.traverse((o) => o.isMesh && BEDMESH.push(o));
  }
  let m = 9;
  for (const p of phoneCorners()) {
    _rc.set(V(p.x, 2, p.z), V(0, -1, 0));
    const h = _rc.intersectObjects(BEDMESH, false)[0];
    if (h) m = Math.min(m, p.y - h.point.y);
  }
  return m;
}
// ================= character pose =================
let ctx = {};
function torso(t) {
  const s = seg(HD, t);
  const A = POSE[s.a],
    B = POSE[s.b];
  const P = {};
  for (const k in A) P[k] = lerp(A[k], B[k], s.w);
  const breath = Math.sin((t / 3.4) * Math.PI * 2);
  rotW(C, "hips", RIGHT, D(P.hips));
  rotW(C, "spine", RIGHT, D(P.spine + 0.6 * breath));
  rotW(C, "chest", RIGHT, D(P.chest - 1.1 * breath));
  rotW(C, "chest", UP, D(P.cyaw));
  rotW(C, "neck", RIGHT, D(P.neck));
  rotW(C, "head", RIGHT, D(P.head + 1.5 * Math.sin(t * 1.3)));
  rotW(C, "head", UP, D(P.hyaw + 2 * Math.sin(t * 0.8 + 1)));
  rotW(C, "head", FWD, D(P.hroll));
  return breath;
}
function legs() {
  for (const s of [-1, 1]) {
    const S = s > 0 ? "R" : "L";
    const th = boneWorld(C, "thigh." + S);
    const ank = th
      .clone()
      .add(FWD.clone().multiplyScalar(0.47))
      .add(RIGHT.clone().multiplyScalar(s * 0.07));
    ank.y = 0.095;
    ik2(
      C,
      "thigh." + S,
      "shin." + S,
      ank,
      th
        .clone()
        .add(FWD)
        .add(V(0, 0.6, 0))
        .add(RIGHT.clone().multiplyScalar(s * 0.15)),
    );
    const fq = new THREE.Quaternion()
      .setFromAxisAngle(UP, THETA + s * D(-8))
      .multiply(restQ(C, "foot." + S));
    setWorldQuat(C, "foot." + S, fq);
  }
}
const poleR = () =>
  ctx.chest
    .clone()
    .add(RIGHT.clone().multiplyScalar(0.5))
    .add(V(0, -0.5, 0))
    .add(FWD.clone().multiplyScalar(-0.1));
function armTo(wrist, fr, pole = poleR()) {
  resetBones(ARM("R"));
  ik2(C, "upper_arm.R", "forearm.R", wrist, pole);
  orientHand(C, 1, fr.F, fr.N);
  C.root.updateMatrixWorld(true);
}
// phone offset relative to the hand for the current hand orientation (palm thickness search)
const palmPts = (h, F, U) =>
  [0.02, 0.035, 0.05].flatMap((f) =>
    [-0.02, 0, 0.02].map((u) =>
      h.clone().add(F.clone().multiplyScalar(f)).add(U.clone().multiplyScalar(u)),
    ),
  );
function attachPhone(fr) {
  const h = boneWorld(C, "hand.R");
  phone.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(fr.F, fr.U, fr.N));
  const knF = boneWorld(C, "f10.R").sub(h).dot(fr.F);
  const place = (b) => {
    phone.position
      .copy(h)
      .add(fr.F.clone().multiplyScalar(knF + GRIP_EDGE - PW / 2))
      .add(fr.U.clone().multiplyScalar(0.045))
      .add(fr.N.clone().multiplyScalar(b));
    phone.updateMatrixWorld(true);
  };
  const pp = palmPts(h, fr.F, fr.U);
  let pb = 0.012;
  for (; pb < 0.04; pb += 0.0005) {
    place(pb);
    if (pp.every((q) => phoneSDF(q) >= GRIP.palmR)) break;
  }
  place(pb);
  return phone.position.clone().sub(h); // offset hand -> phone
}
function holdPose(breath, t) {
  const headP = boneWorld(C, "head")
    .add(V(0, 0.1, 0))
    .add(FWD.clone().multiplyScalar(0.06));
  const w = ctx.chest
    .clone()
    .add(FWD.clone().multiplyScalar(0.29))
    .add(RIGHT.clone().multiplyScalar(0.02))
    .add(V(0, -0.11 + 0.004 * breath + 0.006 * Math.sin(t * 2.1), 0));
  const N = headP.clone().sub(w).normalize();
  const U = UP.clone()
    .sub(N.clone().multiplyScalar(UP.dot(N)))
    .normalize();
  const F = new THREE.Vector3().crossVectors(U, N);
  return { wrist: w, F, U, N };
}
// thigh points that the phone/hand must clear
function thighClear(pts) {
  let m = 9;
  for (const S of ["L", "R"]) {
    const a = boneWorld(C, "thigh." + S),
      b = boneWorld(C, "shin." + S);
    for (const p of pts) m = Math.min(m, capDist(p, a, b) - CAPR);
  }
  return m;
}
function phoneCorners() {
  const out = [];
  for (const x of [-1, 0, 1])
    for (const y of [-1, 0, 1])
      for (const z of [-1, 1])
        out.push(phone.localToWorld(V((x * PW) / 2, (y * PH) / 2, (z * PT) / 2)));
  return out;
}
function lapPose(breath) {
  const headP = boneWorld(C, "head").add(V(0, 0.05, 0));
  const w = ctx.chest
    .clone()
    .add(FWD.clone().multiplyScalar(0.25))
    .add(RIGHT.clone().multiplyScalar(0.03))
    .add(V(0, -0.34 + 0.003 * breath, 0));
  const toHead = headP.clone().sub(w).normalize();
  const N = toHead.lerp(UP, 0.45).normalize();
  const U = FWD.clone()
    .sub(N.clone().multiplyScalar(FWD.dot(N)))
    .normalize();
  const F = new THREE.Vector3().crossVectors(U, N);
  const fr = { F, U, N };
  for (let i = 0; i < 8; i++) {
    armTo(w, fr);
    attachPhone(fr);
    const h = boneWorld(C, "hand.R");
    const m = thighClear([
      ...phoneCorners(),
      ...palmPts(h, F, U).map((p) => p.add(N.clone().multiplyScalar(-0.012))),
    ]);
    if (m > 0.006) break;
    w.y += Math.max(0.004, 0.006 - m);
  }
  return { wrist: w, F, U, N };
}
function bedPose() {
  const fr = { F: BEDP.F, U: BEDP.U, N: BEDP.N };
  let w = BEDP.pos
    .clone()
    .sub(BEDP.N.clone().multiplyScalar(0.03))
    .sub(BEDP.F.clone().multiplyScalar(0.02));
  for (let i = 0; i < 2; i++) {
    armTo(w, fr);
    const off = attachPhone(fr);
    w = BEDP.pos.clone().sub(off);
  }
  return { wrist: w, ...fr };
}
function thighPose() {
  const th = boneWorld(C, "thigh.R"),
    kn = boneWorld(C, "shin.R");
  const w = th
    .clone()
    .lerp(kn, 0.62)
    .add(V(0, 0.085, 0))
    .add(RIGHT.clone().multiplyScalar(0.01));
  const fr = ortho(
    kn
      .clone()
      .sub(th)
      .normalize()
      .add(V(0, -0.35, 0))
      .add(RIGHT.clone().multiplyScalar(-0.25)),
    V(0, -1, 0).add(RIGHT.clone().multiplyScalar(0.2)),
  );
  const pole = ctx.chest
    .clone()
    .add(RIGHT.clone().multiplyScalar(0.5))
    .add(V(0, -0.3, 0))
    .add(FWD.clone().multiplyScalar(-0.3));
  for (let i = 0; i < 14; i++) {
    armTo(w, fr, pole);
    relaxFingers("R");
    let m = 9;
    for (let f = 0; f < 4; f++)
      for (let j = 0; j < 3; j++)
        m = Math.min(m, capDist(tipOf(C, `f${f}${j}.R`, SEG[j]), th, kn) - CAPR - RAD[j]);
    m = Math.min(m, capDist(boneWorld(C, "hand.R").add(V(0, -0.02, 0)), th, kn) - CAPR - 0.02);
    if (m > -0.002) break;
    w.y += Math.max(0.004, -m);
  }
  return { wrist: w, ...fr, pole };
}
function relaxFingers(S) {
  for (let f = 0; f < 4; f++)
    for (let j = 0; j < 3; j++) bend(C, `f${f}${j}.${S}`, (0.28 + 0.04 * f) * (j ? 1.1 : 0.7));
  for (const n of [`th1.${S}`, `th2.${S}`]) bend(C, n, 0.15);
  C.root.updateMatrixWorld(true);
}
function modePose(m, breath, t) {
  if (m === "HOLD") return { ...holdPose(breath, t), g: 1 };
  if (m === "LAP") return { ...lapPose(breath), g: 1 };
  if (m === "BED") return { ...bedPose(), g: 1 };
  if (m === "LIFT") {
    const b = bedPose();
    b.wrist.add(V(0, 0.075, 0));
    return { ...b, g: 0 };
  }
  return { ...thighPose(), g: 0 };
}
const ATT = new Set(["HOLD", "LAP", "BED"]);

function solveFingers(N, cap) {
  for (let f = 0; f < 4; f++) {
    const names = [0, 1, 2].map((j) => `f${f}${j}.R`);
    for (let j = 0; j < 3; j++) {
      const b = C.B(names[j]);
      const q0 = b.quaternion.clone();
      let best = 0,
        free = false;
      for (let a = -0.8; a <= cap + 1e-6; a += 0.025) {
        b.quaternion.copy(q0);
        b.updateMatrixWorld(true);
        curlW(C, names[j], N, a);
        let hit = false;
        for (let k = j; k < 3 && !hit; k++)
          for (const u of [0.35, 0.7, 1])
            if (phoneSDF(tipOf(C, names[k], SEG[k] * u)) < RAD[k] * 0.97) {
              hit = true;
              break;
            }
        if (hit) {
          if (free) break;
          continue;
        }
        free = true;
        best = a;
      }
      b.quaternion.copy(q0);
      b.updateMatrixWorld(true);
      curlW(C, names[j], N, best);
    }
  }
}
function solveThumb(fr, target) {
  const { F, U, N } = fr;
  const tb = THB("R").map((n) => C.B(n));
  const q0 = tb.map((b) => b.quaternion.clone());
  const pose = (a, bb, c) => {
    tb.forEach((b, i) => b.quaternion.copy(q0[i]));
    rotW(C, "th0.R", F, a);
    rotW(C, "th0.R", U, bb);
    tb[0].updateMatrixWorld(true);
    curlW(C, "th1.R", N, c);
    curlW(C, "th2.R", N, c * 0.9);
  };
  const cost = () => {
    let pen = 0;
    for (let i = 0; i < 3; i++)
      for (const u of [0.5, 1]) {
        const g = phoneSDF(tipOf(C, THB("R")[i], GRIP.thL[i] * u)) - GRIP.thR;
        if (g < -0.0005) pen -= g;
      }
    return (
      tipOf(C, "th2.R", GRIP.thL[2]).distanceTo(target.p) +
      pen * 30 +
      (target.gap != null
        ? Math.abs(phoneSDF(tipOf(C, "th2.R", GRIP.thL[2])) - GRIP.thR - target.gap) * 2
        : 0)
    );
  };
  let best = [0, 0, 0.3],
    bc = 1e9;
  for (let a = -1.2; a <= 1.2; a += 0.1)
    for (let bb = -1.2; bb <= 1.2; bb += 0.1)
      for (let c = -0.2; c <= 1.2; c += 0.2) {
        pose(a, bb, c);
        const k = cost();
        if (k < bc) {
          bc = k;
          best = [a, bb, c];
        }
      }
  const [a1, b1, c1] = best;
  for (let a = a1 - 0.1; a <= a1 + 0.1; a += 0.025)
    for (let bb = b1 - 0.1; bb <= b1 + 0.1; bb += 0.025)
      for (let c = c1 - 0.2; c <= c1 + 0.2; c += 0.05) {
        pose(a, bb, c);
        const k = cost();
        if (k < bc) {
          bc = k;
          best = [a, bb, c];
        }
      }
  pose(...best);
  window.__thumbErr = bc;
}

function rightArm(t, breath) {
  const s = seg(RH, t);
  const A = modePose(s.a, breath, t);
  const B = s.b === s.a ? A : modePose(s.b, breath, t);
  const w = s.w;
  const wrist = A.wrist.clone().lerp(B.wrist, w);
  const pair = new Set([s.a, s.b]);
  if (pair.has("BED") && (pair.has("HOLD") || pair.has("LAP")))
    wrist.y += (pair.has("LAP") ? 0.13 : 0.07) * Math.sin(Math.PI * w);
  const q = frameQ(A.F, A.U, A.N).slerp(frameQ(B.F, B.U, B.N), w);
  const fr = qFrame(q);
  const g = lerp(A.g, B.g, w);
  const wTh = (s.a === "THIGH" ? 1 - w : 0) + (s.b === "THIGH" ? w : 0);
  const pole = wTh > 0 ? poleR().lerp(thighPose().pole, wTh) : poleR();
  armTo(wrist, fr, pole);
  const attached = ATT.has(s.a) && ATT.has(s.b);
  if (attached) {
    attachPhone(fr);
    if (!(s.a === "BED" && s.b === "BED") && !(pair.has("BED") && w >= 0.999))
      for (let i = 0; i < 10; i++) {
        const m = Math.min(pair.has("BED") ? duvetClear() : 9, thighClear(phoneCorners()) - 0.004);
        if (m > 0.0012) break;
        wrist.y += 0.0015 - m + 0.002;
        armTo(wrist, fr, pole);
        attachPhone(fr);
      }
  } else {
    phone.position.copy(BEDP.pos);
    phone.quaternion.copy(BEDP.q);
    phone.updateMatrixWorld(true);
  }
  // fingers: contact solver (grip strength caps the curl) blended with the relaxed thigh pose
  const FN = FING("R"),
    TN = THB("R");
  let solved = null,
    relaxed = null;
  if (wTh < 1) {
    solveFingers(fr.N, lerp(0.3, 1.75, g));
    // thumb target: on the screen (hand modes) or pinching the side edge (bed), released towards a relaxed spot
    const uvTarget = (mode) => {
      if (mode === "BED")
        return {
          p: phone.position.clone().add(fr.F.clone().multiplyScalar(-(PW / 2 + GRIP.thR * 0.9))),
          gap: 0,
        };
      const tu = thumbUV(t);
      return {
        p: phone.position
          .clone()
          .add(fr.F.clone().multiplyScalar((tu.u - 0.5) * SW))
          .add(fr.U.clone().multiplyScalar((tu.v - 0.5) * SH))
          .add(fr.N.clone().multiplyScalar(PT / 2 + GRIP.thR + 0.0005 + 0.009 * tu.lift)),
        gap: 0.009 * tu.lift,
      };
    };
    const ma = ATT.has(s.a) ? s.a : "BED",
      mb = ATT.has(s.b) ? s.b : "BED";
    const ta = uvTarget(ma),
      tb = uvTarget(mb);
    const tg = { p: ta.p.clone().lerp(tb.p, w), gap: lerp(ta.gap, tb.gap, w) };
    if (g < 1) {
      const h = boneWorld(C, "hand.R");
      const relaxedP = h
        .clone()
        .add(fr.F.clone().multiplyScalar(0.03))
        .add(fr.N.clone().multiplyScalar(-0.035))
        .add(fr.U.clone().multiplyScalar(0.05));
      tg.p.lerp(relaxedP, 1 - g);
      tg.gap = null;
    }
    solveThumb(fr, tg);
    solved = snap([...FN, ...TN]);
  }
  if (wTh > 0) {
    resetBones([...FN, ...TN]);
    relaxFingers("R");
    relaxed = snap([...FN, ...TN]);
  }
  [...FN, ...TN].forEach((n, i) => {
    const qq =
      solved && relaxed ? solved[i].clone().slerp(relaxed[i], wTh) : (solved || relaxed)[i];
    C.B(n).quaternion.copy(qq);
  });
  C.root.updateMatrixWorld(true);
  return { fr, attached, g, wTh };
}

function leftArm() {
  const thL = boneWorld(C, "thigh.L"),
    knL = boneWorld(C, "shin.L");
  const restL = thL
    .clone()
    .lerp(knL, 0.62)
    .add(V(0, 0.085, 0))
    .add(RIGHT.clone().multiplyScalar(-0.01));
  const poseL = () => {
    ik2(
      C,
      "upper_arm.L",
      "forearm.L",
      restL,
      ctx.chest
        .clone()
        .add(RIGHT.clone().multiplyScalar(-0.5))
        .add(V(0, -0.3, 0))
        .add(FWD.clone().multiplyScalar(-0.3)),
    );
    orientHand(
      C,
      -1,
      knL
        .clone()
        .sub(thL)
        .normalize()
        .add(V(0, -0.35, 0))
        .add(RIGHT.clone().multiplyScalar(0.25)),
      V(0, -1, 0).add(RIGHT.clone().multiplyScalar(-0.2)),
    );
    relaxFingers("L");
    let m = 9;
    for (let f = 0; f < 4; f++)
      for (let j = 0; j < 3; j++)
        m = Math.min(m, capDist(tipOf(C, `f${f}${j}.L`, SEG[j]), thL, knL) - CAPR - RAD[j]);
    m = Math.min(m, capDist(boneWorld(C, "hand.L").add(V(0, -0.02, 0)), thL, knL) - CAPR - 0.02);
    return m;
  };
  for (let i = 0; i < 14; i++) {
    resetBones(ARM("L"));
    const m = poseL();
    if (m > -0.002) break;
    restL.y += Math.max(0.004, -m);
  }
  C.root.updateMatrixWorld(true);
}

// ================= shots =================
function scr(o) {
  // camera relative to the phone frame: o.d along the screen normal, o.du along its long axis, o.df across
  return (u, k) => {
    const d = lerp(o.d0, o.d1 ?? o.d0, u);
    const pos = k.ph
      .clone()
      .add(k.N.clone().multiplyScalar(d))
      .add(k.U.clone().multiplyScalar(o.du))
      .add(k.F.clone().multiplyScalar(o.df));
    const look = k.ph.clone().add(k.U.clone().multiplyScalar(-(o.ld ?? 0.012)));
    const up = k.U.clone().applyAxisAngle(pos.clone().sub(look).normalize(), o.roll || 0);
    return { pos, look, up, fov: o.fov ?? 40, focus: k.ph, ap: 0.0012, fill: o.fill ?? 0, scr: 1 };
  };
}
const at = (x, y, z) => V(x, y, z);
const hipOff = (r, f, y) =>
  HIP.clone().add(RIGHT.clone().multiplyScalar(r)).add(FWD.clone().multiplyScalar(f)).setY(y);
const SC_ = (df, roll = 0, extra = {}) =>
  scr({
    d0: 0.28,
    d1: 0.255,
    du: 0.06,
    df: Math.abs(df) + 0.02,
    fov: 36,
    fill: 0,
    ld: 0.0,
    roll,
    ...extra,
  });
const rollUp = (pos, look, r) => UP.clone().applyAxisAngle(look.clone().sub(pos).normalize(), r);
// face-relative point: r to his right, f forward, y up
const fr3 = (k, r, f, y) =>
  k.head
    .clone()
    .add(RIGHT.clone().multiplyScalar(r))
    .add(FWD.clone().multiplyScalar(f))
    .add(V(0, y, 0));
const SHOTS = [
  // ---- hook: the short reply arrives in the first frame
  {
    t: 0,
    cam: scr({ d0: 0.3, d1: 0.255, du: 0.06, df: 0.07, fov: 36, fill: 0, ld: 0.0 }),
    hook: 1,
  },
  // ---- his reaction: leans in (front close, push)
  {
    t: 1.55,
    cam: (u, k) => ({
      pos: fr3(k, 0.1, 1.2, -0.3).lerp(fr3(k, 0.08, 1.05, -0.28), u),
      look: k.head.clone().add(V(0, -0.2, 0)),
      fov: 40,
      focus: k.head,
      ap: 0.0025,
      fill: 0.9,
    }),
    hook: 1,
  },
  // ---- ten reasons pop up around his head (low angle)
  {
    t: 3.0,
    cam: (u, k) => ({
      pos: fr3(k, -0.25, 1.35, -0.12).lerp(fr3(k, -0.2, 1.2, -0.1), u),
      look: k.head.clone().add(V(0, 0.12, 0)),
      fov: 44,
      focus: k.head,
      ap: 0.002,
      fill: 0.7,
    }),
  },
  // ---- orbit through the swarm
  {
    t: 4.6,
    cam: (u, k) => {
      const a = lerp(0.95, -0.35, u);
      const dir = FWD.clone()
        .multiplyScalar(Math.cos(a))
        .add(RIGHT.clone().multiplyScalar(Math.sin(a)));
      return {
        pos: k.head
          .clone()
          .add(dir.multiplyScalar(1.55))
          .add(V(0, 0.02, 0)),
        look: k.head.clone().add(V(0, 0.14, 0)),
        fov: 46,
        focus: k.head,
        ap: 0.002,
        fill: 0.6,
      };
    },
  },
  // ---- "Hab ich etwas Falsches gesagt?" bubble on his right
  {
    t: 6.42,
    cam: (u, k) => {
      const pos = fr3(k, 0.72, 1.05, 0.02).lerp(fr3(k, 0.62, 0.9, 0.02), u);
      const look = k.head.clone().lerp(FXP.A, 0.5);
      return { pos, look, fov: 42, focus: k.head.clone().lerp(FXP.A, 0.5), ap: 0.0016, fill: 0.7 };
    },
  },
  // ---- "Ist die Person sauer?" bubble on his left, dutch tilt
  {
    t: 8.12,
    cam: (u, k) => {
      const pos = fr3(k, -0.72, 1.05, 0.05).lerp(fr3(k, -0.64, 0.92, 0.04), u);
      const look = k.head.clone().lerp(FXP.B, 0.5);
      return {
        pos,
        look,
        up: rollUp(pos, look, -0.1),
        fov: 42,
        focus: k.head.clone().lerp(FXP.B, 0.5),
        ap: 0.0016,
        fill: 0.7,
      };
    },
  },
  // ---- "kaputtgemacht?" bubble above, low push-in
  {
    t: 9.5,
    cam: (u, k) => {
      const pos = fr3(k, 0.05, 1.15, -0.3).lerp(fr3(k, 0.04, 0.95, -0.26), u);
      const look = k.head.clone().lerp(FXP.C, 0.55);
      return { pos, look, fov: 44, focus: k.head.clone().lerp(FXP.C, 0.5), ap: 0.0016, fill: 0.7 };
    },
  },
  // ---- reality: just "ok."
  { t: 11.38, cam: SC_(0.05, 0, { d0: 0.3, d1: 0.24 }) },
  // ---- alone in the room
  {
    t: 12.6,
    cam: (u) => ({
      pos: at(1.2, 2.05, 0.9).lerp(at(1.1, 2.0, 0.8), u),
      look: at(-0.4, 0.85, -0.6),
      fov: 40,
      focus: HIP.clone().add(V(0, 0.4, 0)),
      ap: 0.0012,
    }),
  },
  // ---- "Das nennt man Overthinking": the loop draws itself (low front)
  {
    t: 13.98,
    cam: (u, k) => ({
      pos: hipOff(0.15, 1.22, 0.95).lerp(hipOff(0.1, 1.0, 1.0), u),
      look: k.head.clone().add(V(0, 0.12, 0)),
      fov: 44,
      focus: k.head,
      ap: 0.002,
      fill: 0.8,
    }),
  },
  // ---- types an anxious message
  { t: 16.07, cam: SC_(0.06) },
  // ---- profile from his left, loop circling
  {
    t: 18.05,
    cam: (u, k) => ({
      pos: hipOff(-1.35, 0.7, 1.3).lerp(hipOff(-1.25, 0.64, 1.28), u),
      look: k.head.clone().add(V(0, -0.05, 0)),
      fov: 42,
      focus: k.head,
      ap: 0.003,
      fill: 0.6,
    }),
  },
  // ---- worries multiply, room darkens (pull back, high)
  {
    t: 19.85,
    cam: (u, k) => ({
      pos: hipOff(0.55, 1.35, 1.1).lerp(hipOff(0.75, 1.7, 1.22), u),
      look: k.head.clone().add(V(0, 0.1, 0)),
      fov: 46,
      focus: k.head,
      ap: 0.0018,
      fill: 0.5,
    }),
  },
  // ---- the trick: snap, he looks up (front push)
  {
    t: 22.95,
    cam: (u, k) => ({
      pos: hipOff(0.05, 1.12, 1.22).lerp(hipOff(0.04, 0.88, 1.21), u),
      look: k.head.clone().lerp(k.ph, 0.12),
      fov: 36,
      focus: k.head,
      ap: 0.0025,
      fill: 0.9,
    }),
  },
  // ---- facts vs assumptions, both panels (front wide)
  {
    t: 24.84,
    cam: (u) => ({
      pos: ANCH.clone()
        .add(FWD.clone().multiplyScalar(lerp(2.1, 1.95, u)))
        .add(V(0, 0.08, 0)),
      look: ANCH.clone().add(V(0, 0.16, 0)),
      fov: 46,
      focus: ANCH.clone().add(FWD.clone().multiplyScalar(0.3)),
      ap: 0.0012,
      fill: 0.7,
    }),
  },
  // ---- "Fakten": close on the facts panel and him
  {
    t: 26.35,
    cam: (u, k) => {
      const m = k.head.clone().lerp(FXP.PA, 0.45);
      return {
        pos: m
          .clone()
          .add(FWD.clone().multiplyScalar(lerp(1.3, 1.18, u)))
          .add(RIGHT.clone().multiplyScalar(0.36))
          .add(V(0, -0.02, 0)),
        look: m,
        fov: 40,
        focus: m,
        ap: 0.0014,
        fill: 0.7,
      };
    },
  },
  // ---- "Vermutungen": close on the assumptions panel and him
  {
    t: 28.2,
    cam: (u, k) => {
      const m = k.head.clone().lerp(FXP.PB, 0.45);
      return {
        pos: m
          .clone()
          .add(FWD.clone().multiplyScalar(lerp(1.3, 1.18, u)))
          .add(RIGHT.clone().multiplyScalar(-0.36))
          .add(V(0, -0.02, 0)),
        look: m,
        fov: 40,
        focus: m,
        ap: 0.0014,
        fill: 0.7,
      };
    },
  },
  // ---- the assumptions get crossed out (closer on the panel, him in frame)
  {
    t: 29.4,
    cam: (u, k) => {
      const m = FXP.PB.clone().lerp(k.head, 0.28);
      return {
        pos: m
          .clone()
          .add(FWD.clone().multiplyScalar(lerp(1.4, 1.26, u)))
          .add(RIGHT.clone().multiplyScalar(-0.1))
          .add(V(0, 0.02, 0)),
        look: m,
        fov: 40,
        focus: FXP.PB,
        ap: 0.0012,
        fill: 0.7,
      };
    },
  },
  // ---- only the facts stay (front, push)
  {
    t: 31.7,
    cam: (u) => ({
      pos: ANCH.clone()
        .add(FWD.clone().multiplyScalar(lerp(2.05, 1.85, u)))
        .add(V(0, 0.08, 0)),
      look: ANCH.clone().add(V(0, 0.15, 0)),
      fov: 46,
      focus: ANCH.clone().add(FWD.clone().multiplyScalar(0.3)),
      ap: 0.0014,
      fill: 0.7,
    }),
  },
  // ---- he simply asks
  { t: 34.12, cam: SC_(-0.06, 0, { d0: 0.29, d1: 0.26 }) },
  // ---- puts the phone face down on the bed
  {
    t: 37.3,
    cam: (u, k) => ({
      pos: hipOff(0.75, 1.85, 1.32).lerp(hipOff(0.68, 1.7, 1.3), u),
      look: k.head.clone().lerp(BEDP.pos, 0.5),
      fov: 42,
      focus: k.head,
      ap: 0.0016,
      fill: 0.5,
    }),
  },
  // ---- back in the present: right side, warm
  {
    t: 39.4,
    cam: (u, k) => ({
      pos: hipOff(0.9, 0.8, 1.16).lerp(hipOff(0.8, 0.72, 1.14), u),
      look: k.head.clone(),
      fov: 38,
      focus: k.head,
      ap: 0.0025,
      fill: 0.5,
    }),
  },
  // ---- calm high wide
  {
    t: 41.1,
    cam: (u) => ({
      pos: at(1.2, 2.05, 0.9).lerp(at(1.08, 2.0, 0.75), u),
      look: at(-0.4, 0.8, -0.6),
      fov: 40,
      focus: HIP.clone().add(V(0, 0.4, 0)),
      ap: 0.0012,
    }),
  },
  // ---- front-left medium
  {
    t: 43.2,
    cam: (u, k) => ({
      pos: hipOff(-0.42, 1.4, 1.2).lerp(hipOff(-0.36, 1.25, 1.18), u),
      look: k.head.clone(),
      fov: 44,
      focus: k.head,
      ap: 0.0022,
    }),
  },
  // ---- end: slow push-in, head low in frame under the end card
  {
    t: 45.45,
    cam: (u, k) => ({
      pos: hipOff(0.12, 1.85, 1.2).lerp(hipOff(0.08, 1.4, 1.18), u),
      look: k.head.clone().add(V(0, 0.16, 0)),
      fov: 38,
      focus: k.head,
      ap: 0.0022,
    }),
  },
];
export const SHOT_TIMES = SHOTS.map((s) => s.t);
function shotAt(t) {
  let i = 0;
  while (i + 1 < SHOTS.length && t >= SHOTS[i + 1].t) i++;
  const t1 = i + 1 < SHOTS.length ? SHOTS[i + 1].t : DUR;
  return {
    i,
    s: SHOTS[i],
    u:
      ease((t - SHOTS[i].t) / (t1 - SHOTS[i].t)) * 0.5 +
      cl((t - SHOTS[i].t) / (t1 - SHOTS[i].t)) * 0.5,
  };
}

// ================= captions & overlays (DOM) =================
const CHUNKS = (() => {
  const out = [];
  let cur = null;
  WORDS.forEach(([w, s, e], i) => {
    const maxW = s < 4 ? 2 : 3;
    const prevEnd = i > 0 ? /[.,:?!]$/.test(WORDS[i - 1][0]) : true;
    const len = cur ? cur.words.map((x) => x[0]).join(" ").length + w.length : 0;
    if (!cur || prevEnd || cur.words.length >= maxW || len > 16) {
      cur = { words: [], s };
      out.push(cur);
    }
    cur.words.push([w.replace(/[.,:]$/, ""), s, e]);
    cur.e = e;
  });
  out.forEach((c, i) => {
    const n = out[i + 1];
    c.end = n && n.s - c.e < 0.7 ? n.s : c.e + 0.45;
  });
  return out;
})();
const $ = (id) => document.getElementById(id);
function overlays(t) {
  const cap = $("cap");
  if (cap) {
    const c = CHUNKS.find((c) => t >= c.s - 0.04 && t < c.end);
    if (!c) cap.style.opacity = 0;
    else {
      cap.style.opacity = 1;
      const p = cl((t - c.s + 0.04) / 0.12);
      cap.style.transform = `translate(-50%,-50%) scale(${0.86 + 0.14 * ease(p)})`;
      cap.innerHTML = c.words
        .map(
          ([w, s], i) =>
            `<span class="${t >= s - 0.02 && (i === c.words.length - 1 || t < c.words[i + 1][1] - 0.02) ? "on" : ""}">${w}</span>`,
        )
        .join(" ");
    }
  }
  // tip badges
  const B = [[23.05, 24.8, "1", "einfacher Trick", true]];
  const bd = $("badge");
  if (bd) {
    const b = B.find(([a, e]) => t >= a && t < e);
    if (!b) bd.style.opacity = 0;
    else {
      const p = cl((t - b[0]) / 0.25),
        q = cl((b[1] - t) / 0.2);
      bd.style.opacity = Math.min(p * 1.5, q, 1);
      bd.style.transform = `translateX(-50%) scale(${0.8 + 0.2 * ease(p)})`;
      bd.innerHTML = `<b>${b[2]}</b><span>${b[3]}</span>`;
      bd.classList.toggle("big", !!b[4]);
    }
  }
  const en = $("end");
  if (en) {
    const p = cl((t - 45.8) / 0.35);
    en.style.opacity = p;
    en.style.transform = `translateX(-50%) translateY(${(1 - ease(p)) * 40}px)`;
  }
}

// ================= thought bubbles, loops, panels =================
let FX = null,
  ANCH = null;
const FXP = { A: V(), B: V(), C: V(), PA: V(), PB: V() };
const SMALL_A = [62, -62, 100, -100, 132, -132, 40, -40, 160, -160];
const SMALL_Y = [0.26, 0.12, 0.02, 0.34, 0.18, 0.05, 0.42, 0.38, 0.1, 0.24];
const SMALL_T = SMALL_A.map((_, i) => 3.25 + i * 0.29);
function initFX() {
  ANCH = HIP.clone()
    .add(V(0, 0.73, 0))
    .add(FWD.clone().multiplyScalar(0.06));
  FX = {
    small: SMALL_A.map((_, i) => {
      const b = FXM.billboard(scene, 0.12, 0.12, 256);
      FXM.drawSmall(b, i);
      b.tex.needsUpdate = true;
      return b;
    }),
    A: FXM.billboard(scene, 0.3, 0.3),
    B: FXM.billboard(scene, 0.3, 0.3),
    C: FXM.billboard(scene, 0.3, 0.3),
    PA: FXM.billboard(scene, 0.34, 0.27),
    PB: FXM.billboard(scene, 0.34, 0.27),
    loops: [
      FXM.makeLoop(scene, 0xffd84d, 0.3),
      FXM.makeLoop(scene, 0xff8a3d, 1.9),
      FXM.makeLoop(scene, 0xff4f6d, 3.7),
    ],
  };
  FX.loops.forEach((m, i) => m.material.color.multiplyScalar([1.7, 1.6, 1.6][i]));
}
function spinAngle(t) {
  const base = 0.7 * t;
  const x = t - 19.9;
  const extra = x <= 0 ? 0 : x < 2.6 ? (x * x) / (2 * 2.6) : 1.3 + (x - 2.6);
  return base + 0.7 * 2.2 * extra;
}
function smallPos(i, t, F) {
  const a = D(SMALL_A[i]) + 0.4 * (t - 3);
  const dir = FWD.clone()
    .multiplyScalar(Math.cos(a))
    .add(RIGHT.clone().multiplyScalar(Math.sin(a)));
  return F.clone()
    .add(dir.multiplyScalar(0.3))
    .add(V(0, SMALL_Y[i], 0));
}
function fxPositions(F) {
  FXP.A.copy(F)
    .add(RIGHT.clone().multiplyScalar(0.32))
    .add(FWD.clone().multiplyScalar(0.28))
    .add(V(0, 0.17, 0));
  FXP.B.copy(F)
    .add(RIGHT.clone().multiplyScalar(-0.32))
    .add(FWD.clone().multiplyScalar(0.28))
    .add(V(0, 0.15, 0));
  FXP.C.copy(F)
    .add(FWD.clone().multiplyScalar(0.2))
    .add(V(0, 0.4, 0));
  FXP.PA.copy(ANCH)
    .add(RIGHT.clone().multiplyScalar(0.19))
    .add(FWD.clone().multiplyScalar(0.45))
    .add(V(0, 0.27, 0));
  FXP.PB.copy(ANCH)
    .add(RIGHT.clone().multiplyScalar(-0.19))
    .add(FWD.clone().multiplyScalar(0.45))
    .add(V(0, 0.27, 0));
}
// pop in (back-ease scale), pop out (shrink); returns scale 0..~1.1
const popK = (t, a, b, inD = 0.22, outD = 0.16) =>
  t < a || t > b ? 0 : Math.min(FXM.back((t - a) / inD), 1 - ease((t - (b - outD)) / outD) * 1);
function place(bb, pos, s, op = 1) {
  bb.m.visible = s > 0.01 && op > 0.01;
  bb.m.position.copy(pos);
  bb.m.quaternion.copy(camera.quaternion);
  bb.m.scale.setScalar(Math.max(s, 0.001));
  bb.m.material.opacity = op;
}
function fxUpdate(t, F, isScr) {
  const all = [...FX.small, FX.A, FX.B, FX.C, FX.PA, FX.PB];
  if (isScr) {
    all.forEach((b) => (b.m.visible = false));
    FX.loops.forEach((m) => (m.visible = false));
    return;
  }
  // swarm of small bubbles (3.25 - 6.45)
  FX.small.forEach((b, i) => place(b, smallPos(i, t, F), popK(t, SMALL_T[i], 6.45, 0.22, 0.2)));
  // scenario bubbles; all burst at 11.4
  const burst = (t0) =>
    t < t0 ? [1, 1] : [1 + 0.35 * ease((t - t0) / 0.22), 1 - cl((t - t0) / 0.22)];
  const sc = [
    [FX.A, "said", 6.45, 8.12, FXP.A],
    [FX.B, "mad", 8.12, 9.5, FXP.B],
    [FX.C, "broke", 9.5, 11.62, FXP.C],
  ];
  for (const [b, kind, a, e, p] of sc) {
    let s = popK(t, a, e, 0.22, kind === "broke" ? 0.001 : 0.16),
      op = 1;
    if (kind === "broke" && t >= 11.4) {
      const [k, o] = burst(11.4);
      s = k;
      op = o;
    }
    place(b, p, s, op);
    if (b.m.visible) {
      FXM.drawScenario(b, kind, (t - a) / (e - a - (kind === "broke" ? 0.2 : 0)), t);
      b.tex.needsUpdate = true;
    }
  }
  // facts vs assumptions panels (24.95 - 34.1)
  const sa = popK(t, 24.95, 34.13, 0.25, 0.001);
  const sbk = popK(t, 25.12, 34.13, 0.25, 0.001) * (1 - ease((t - 33.45) / 0.45));
  place(FX.PA, FXP.PA, sa);
  place(FX.PB, FXP.PB, sbk);
  if (FX.PA.m.visible) {
    FXM.drawFacts(FX.PA, Math.max(0, Math.sin(cl((t - 26.4) / 0.9) * Math.PI)));
    FX.PA.tex.needsUpdate = true;
  }
  if (FX.PB.m.visible) {
    const S0 = [30.35, 31.45, 32.6];
    FXM.drawAssume(
      FX.PB,
      S0.map((s) => cl((t - s) / 0.35)),
      S0.map((s) => cl((t - s - 0.5) / 0.4)),
      t,
    );
    FX.PB.tex.needsUpdate = true;
  }
  // thought loops around the head (14.0 - 23.35), snap away when the trick starts
  const L = [
    [14.0, 1.2, 1.0, [0, 0]],
    [19.95, 0.9, 1.12, [0.22, -0.16]],
    [20.9, 0.9, 0.9, [-0.18, 0.2]],
  ];
  const snap = 1 - ease((t - 23.05) / 0.28);
  const ang = spinAngle(t);
  FX.loops.forEach((m, i) => {
    const [t0, dur, sc0, [tx, tz]] = L[i];
    m.visible = t >= t0 && t < 23.35;
    if (!m.visible) return;
    FXM.setLoopDraw(m, (t - t0) / dur);
    m.position.copy(F).add(V(0, 0.2, 0));
    m.rotation.set(tx, ang * (i === 1 ? -1.25 : 1 + 0.2 * i), tz);
    const pulse = 1 + (i ? 0.03 * Math.sin(t * 7 + i) : 0);
    m.scale.setScalar(sc0 * pulse * Math.max(snap, 0.001));
    m.material.opacity = snap;
  });
}
// room lights dim while the worries multiply, snap back for the trick
let LBASE = null;
function roomLight(t) {
  if (!LBASE)
    LBASE = {
      key: key.intensity,
      lamp: R.lights.lamp.intensity,
      desk: R.lights.desk ? R.lights.desk.intensity : 0,
    };
  const d = t < 23.0 ? 1 - 0.45 * ease((t - 19.95) / 2.4) : 0.55 + 0.45 * ease((t - 23.0) / 0.3);
  key.intensity = LBASE.key * d;
  R.lights.lamp.intensity = LBASE.lamp * d;
  if (R.lights.desk) R.lights.desk.intensity = LBASE.desk * d;
  return d;
}

// ================= render =================
export function renderAt(t) {
  if (!C) return;
  resetPose(C);
  C.root.updateMatrixWorld(true);
  const breath = torso(t);
  C.root.updateMatrixWorld(true);
  legs();
  ctx.chest = boneWorld(C, "chest");
  const arm = rightArm(t, breath);
  leftArm();
  const bright = drawScreen(t);
  smat.color.setScalar(1);
  glow.position.copy(phone.position).add(arm.fr.N.clone().multiplyScalar(0.17));
  glow.intensity = 0.35 * bright * (arm.attached ? 1 : 0);
  const F0 = boneWorld(C, "head").add(V(0, 0.15, 0));
  fxPositions(F0);
  roomLight(t);
  const isScr = !!SHOTS[shotAt(t).i].cam(0, {
    ph: phone.position.clone(),
    N: V(0, 0, 1),
    U: V(0, 1, 0),
    F: V(1, 0, 0),
    head: F0.clone(),
  }).scr;
  if (isScr) glow.intensity *= 0.3;

  // camera
  const { i, s, u } = shotAt(t);
  const head = boneWorld(C, "head").add(V(0, 0.15, 0));
  const k = {
    ph: phone.position.clone(),
    N: V(0, 0, 1).applyQuaternion(phone.quaternion),
    U: V(0, 1, 0).applyQuaternion(phone.quaternion),
    F: V(1, 0, 0).applyQuaternion(phone.quaternion),
    head,
  };
  const c = s.cam(u, k);
  const dq = QS.get("cam");
  camera.up.copy(c.up || UP);
  camera.position.copy(c.pos);
  camera.fov = c.fov;
  camera.updateProjectionMatrix();
  camera.lookAt(c.look);
  let focus = c.focus;
  const ov = window.__camOverride && window.__camOverride(t);
  if (ov) {
    camera.up.copy(UP);
    camera.position.copy(ov.pos);
    camera.fov = ov.fov || 34;
    camera.updateProjectionMatrix();
    camera.lookAt(ov.look);
    focus = ov.look;
  }
  if (dq === "hand") {
    camera.up.copy(UP);
    camera.position
      .copy(k.ph)
      .add(RIGHT.clone().multiplyScalar(0.3))
      .add(V(0, 0.12, 0))
      .add(FWD.clone().multiplyScalar(0.15));
    camera.fov = 30;
    camera.updateProjectionMatrix();
    camera.lookAt(k.ph);
    focus = k.ph;
  }
  camera.updateMatrixWorld(true);
  fxUpdate(t, F0, isScr);
  // soft lens-side fill (stronger in the hook)
  camFill.position.copy(camera.position).add(V(0, 0.15, 0));
  camFill.intensity = c.fill ?? 0.6;
  renderer.toneMappingExposure = c.scr ? 1.0 : s.hook ? 1.16 : 1.12;
  grade.uniforms.uSat.value = s.hook ? 1.12 : 1.05;
  grade.uniforms.uCon.value = 1.06;
  grade.uniforms.uVig.value = s.hook ? 0.26 : 0.34;
  bloom.strength = 0.22;
  bokeh.uniforms.focus.value = camera.position.distanceTo(focus);
  bokeh.uniforms.aperture.value = c.ap ?? 0.002;
  bokeh.uniforms.maxblur.value = 0.008;
  E.composer.render();
  overlays(t);
  ctx.shot = i;
  ctx.arm = arm;
}

// QA probe
export function qa() {
  const out = { shot: ctx.shot };
  let mn = 9;
  if (ctx.arm.attached || ctx.arm.wTh < 1) {
    for (let f = 0; f < 4; f++)
      for (let j = 0; j < 3; j++)
        for (const u of [0.35, 0.7, 1])
          mn = Math.min(mn, phoneSDF(tipOf(C, `f${f}${j}.R`, SEG[j] * u)) - RAD[j]);
    out.minFingerGap = +mn.toFixed(4);
    out.thumb = +(phoneSDF(tipOf(C, "th2.R", GRIP.thL[2])) - GRIP.thR).toFixed(4);
    out.thumbErr = +(window.__thumbErr || 0).toFixed(4);
  }
  out.attached = ctx.arm.attached;
  out.phoneThigh = +thighClear(phoneCorners()).toFixed(4);
  // phone vs duvet: lowest corner height above the duvet under it
  const meshes = [];
  R.bed.traverse((o) => o.isMesh && meshes.push(o));
  const rc = new THREE.Raycaster();
  let dmin = 9,
    dmax = -9;
  for (const p of phoneCorners()) {
    rc.set(V(p.x, 2, p.z), V(0, -1, 0));
    const h = rc.intersectObjects(meshes, false)[0];
    if (h) {
      dmin = Math.min(dmin, p.y - h.point.y);
      dmax = Math.max(dmax, p.y - h.point.y);
    }
  }
  out.phoneDuvet = +dmin.toFixed(4);
  out.phoneDuvetMax = +dmax.toFixed(4);
  if (!ctx.arm.attached)
    out.bedPhoneVsWrist = +boneWorld(C, "hand.R").distanceTo(BEDP.pos).toFixed(3);
  out.handR = boneWorld(C, "hand.R")
    .toArray()
    .map((x) => +x.toFixed(3));
  out.cam = camera.position.toArray().map((x) => +x.toFixed(3));
  out.camToHead = +camera.position.distanceTo(boneWorld(C, "head").add(V(0, 0.08, 0))).toFixed(3);
  out.camInCollider = R.colliders.some((b) => b.containsPoint(camera.position));
  let cb = 9;
  for (const b of Object.values(C.bones))
    cb = Math.min(cb, camera.position.distanceTo(b.getWorldPosition(new THREE.Vector3())));
  out.camToBone = +cb.toFixed(3);
  out.bedSpread = +BEDP.spread.toFixed(4);
  return out;
}
window.__THREE = THREE;
window.__qa = qa;
window.__E = E;
