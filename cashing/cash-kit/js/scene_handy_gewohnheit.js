// Cashing video #003 "Handy-Gewohnheit": Cash on the bed edge, one continuous performance cut into ~20 shots.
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
import * as SC from "./screens.js";
import { WORDS } from "./words_003.js";

export const DUR = 59.6;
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
// feed swipes (thumb drags up, video scrolls)
const FLICKS = [4.3, 5.25, 6.2, 7.6, 8.7, 15.5, 16.7, 17.9, 19.1, 30.7, 31.7, 32.7];
const ICON = (i, dx = 31, dy = 31) => {
  const [x, y] = SC.iconPos(i);
  return [(x + dx) / 360, 1 - (y + dy) / 780];
};
const TAPS = [
  // [time, u, v, hold] - all inside the thumb's measured reach (u 0.3-0.7, v 0.25-0.5)
  [2.7, ...ICON(SC.CLIPS), 0.08], // reopen the app
  ...[13.0, 13.45, 13.9, 14.35].map((tt, i) => [tt, ...SC.toggleUV(i), 0.08]),
  [35.0, ...ICON(SC.CLIPS), 0.5], // long press -> wiggle
  [36.0, ...ICON(13, 8, 6), 0.08], // remove Clips
  [36.5, ...ICON(14, 8, 6), 0.08], // remove Feed
  [37.0, ...ICON(17, 8, 6), 0.08], // remove Spiele
  [42.7, 0.5, 1 - 528 / 780, 0.1], // "Gewohnheit"
];
const HOMESWIPES = [
  [-0.15, 0.55],
  [33.6, 34.2],
]; // swipe up from near the bottom (go home)
const REST0 = [0.45, 0.3];

function thumbUV(t) {
  if (window.__thumbOv) return window.__thumbOv;
  const REST = t > 39 && t < 48.5 ? [0.42, 0.2] : REST0;
  let u = REST[0],
    v = REST[1],
    lift = 0;
  for (const f of FLICKS) {
    const k = (t - f + 0.12) / 0.62;
    if (k > 0 && k < 1) {
      const s = k < 0.45 ? ease(k / 0.45) : 1 - ease((k - 0.45) / 0.55);
      v = REST[1] + 0.2 * s;
      lift = k < 0.45 ? 0 : Math.sin(((k - 0.45) / 0.55) * Math.PI);
    }
  }
  for (const [a, b] of HOMESWIPES) {
    const k = (t - a) / (b - a);
    if (k > -0.4 && k < 1.4) {
      // approach the bottom edge, drag up, return
      if (k < 0) {
        const p = ease((k + 0.4) / 0.4);
        u = lerp(REST[0], 0.5, p);
        v = lerp(REST[1], 0.16, p);
        lift = Math.sin(p * Math.PI) * 0.8;
      } else if (k < 1) {
        u = 0.5;
        v = lerp(0.16, 0.46, ease(k));
        lift = 0;
      } else {
        const p = ease((k - 1) / 0.4);
        u = lerp(0.5, REST[0], p);
        v = lerp(0.46, REST[1], p);
        lift = Math.sin(p * Math.PI) * 0.8;
      }
    }
  }
  for (const [tp, tu, tv, hold] of TAPS) {
    const a = (t - (tp - 0.38)) / 0.38,
      b = (t - (tp + hold)) / 0.38;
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
      } else {
        const p = ease(b);
        u = lerp(tu, REST[0], p);
        v = lerp(tv, REST[1], p);
        lift = Math.sin(Math.PI * p) * 0.9;
      }
    }
  }
  return { u, v, lift };
}
function feedOff(t) {
  let off = 0;
  for (const f of FLICKS) off += 780 * ease((t - f) / 0.45);
  return off;
}

// draws the phone screen for time t, returns brightness 0..1
const g2 = scv.getContext("2d");
function drawScreen(t) {
  const g = g2;
  g.setTransform(2, 0, 0, 2, 0, 0);
  const off = feedOff(t);
  const fd = (gg) => SC.feed(gg, off, t);
  let b = 1;
  if (t < 0.62) {
    SC.home(g, { t });
    SC.appZoom(g, 1 - ease((t + 0.12) / 0.74), fd);
  } else if (t < 2.75) SC.home(g, { t });
  else if (t < 3.15) {
    SC.home(g, { t });
    SC.appZoom(g, ease((t - 2.75) / 0.4), fd);
  } else if (t < 11.0) fd(g);
  else if (t < 12.35) {
    fd(g);
    SC.banners(
      g,
      [11.05, 11.4, 11.75, 12.05].map((s) => cl((t - s) / 0.35)),
    );
  } else if (t < 15.1) {
    const k = ease((t - 12.35) / 0.32);
    const offs = [13.0, 13.45, 13.9, 14.35].map((s) => cl((t - s - 0.02) / 0.22));
    g.save();
    g.translate(-360 * k, 0);
    fd(g);
    SC.banners(g, [1, 1, 1, 1]);
    g.restore();
    g.save();
    g.translate(360 * (1 - k), 0);
    SC.settings(g, offs);
    g.restore();
  } else if (t < 20.45) fd(g);
  else if (t < 21.75) SC.chat(g, (t - 20.5) * 3.2, t);
  else if (t < 22.85) SC.feed(g, off, t, { [Math.round(off / 780)]: "funny" });
  else if (t < 25.0) SC.feed(g, off, t - 22.85, { [Math.round(off / 780)]: "new" });
  else if (t < 29.2) {
    fd(g);
    b = 1 - cl((t - 25.3) / 0.3);
  } else if (t < 33.6) {
    fd(g);
    b = cl((t - 29.2) / 0.25);
  } else if (t < 38.6) {
    SC.home(g, {
      t,
      wiggle: cl((t - 35.25) / 0.2) * (1 - cl((t - 37.9) / 0.2)),
      remove: { 13: cl((t - 36.05) / 0.3), 14: cl((t - 36.55) / 0.3), 17: cl((t - 37.05) / 0.3) },
      reflow: cl((t - 37.35) / 0.45),
    });
    if (t < 34.0) SC.appZoom(g, 1 - ease((t - 33.6) / 0.4), fd);
    b = 1 - cl((t - 38.7) / 0.25);
  } else if (t < 48.2) {
    SC.lock(g, cl((t - 40.75) / 0.4), cl((t - 42.72) / 0.25));
    b = t < 40.3 ? 0 : cl((t - 40.3) / 0.15) * (1 - cl((t - 47.8) / 0.4));
  } else {
    g.fillStyle = "#000";
    g.fillRect(0, 0, 360, 780);
    b = 0;
  }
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
  [25.0, "HOLD"],
  [25.85, "BED"],
  [26.2, "LIFT"],
  [26.8, "THIGH"],
  [28.25, "THIGH"],
  [28.75, "LIFT"],
  [29.05, "BED"],
  [29.75, "HOLD"],
  [38.7, "HOLD"],
  [39.45, "LAP"],
  [51.0, "LAP"],
  [51.85, "BED"],
  [52.2, "LIFT"],
  [52.8, "THIGH"],
  [999, "THIGH"],
];
const HD = [
  [0, "PHONE"],
  [1.15, "PHONE"],
  [1.45, "AWAY"],
  [1.9, "AWAY"],
  [2.3, "PHONE"],
  [9.3, "PHONE"],
  [9.9, "UP"],
  [10.8, "UP"],
  [11.3, "PHONE"],
  [24.85, "PHONE"],
  [25.35, "BED"],
  [26.3, "BED"],
  [26.9, "UP"],
  [27.4, "UP"],
  [27.9, "BED"],
  [28.5, "BED"],
  [29.6, "PHONE"],
  [38.6, "PHONE"],
  [39.3, "LAPP"],
  [45.3, "LAPP"],
  [46.1, "UP"],
  [49.6, "UP"],
  [50.1, "LAPP"],
  [50.9, "LAPP"],
  [51.3, "BED"],
  [52.4, "BED"],
  [53.1, "UP"],
  [999, "UP"],
];
const POSE = {
  PHONE: { hips: 6, spine: 7, chest: 5, cyaw: 4, neck: 12, head: 20, hyaw: 6, hroll: -3 },
  LAPP: { hips: 7, spine: 10, chest: 8, cyaw: 3, neck: 20, head: 28, hyaw: 4, hroll: -2 },
  UP: { hips: 3, spine: 4, chest: 2, cyaw: 2, neck: 3, head: -1, hyaw: 2, hroll: 0 },
  AWAY: { hips: 5, spine: 5, chest: 3, cyaw: 7, neck: 4, head: 5, hyaw: 30, hroll: 2 },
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
const SHOTS = [
  // ---- hook: action from frame 1, bright close-ups, no text cards ----
  {
    t: 0,
    cam: scr({ d0: 0.29, d1: 0.26, du: 0.06, df: 0.08, fov: 36, fill: 0, ld: 0.0 }),
    hook: 1,
  },
  {
    t: 1.18,
    cam: (u, k) => ({
      pos: hipOff(0.45, 1.0, 1.14).lerp(hipOff(0.38, 0.9, 1.13), u),
      look: k.head.clone().lerp(k.ph, 0.28),
      fov: 36,
      focus: k.head,
      ap: 0.0025,
      fill: 0.9,
    }),
    hook: 1,
  },
  {
    t: 2.28,
    cam: scr({ d0: 0.28, d1: 0.255, du: 0.05, df: 0.1, fov: 36, fill: 0, roll: 0.035, ld: 0.0 }),
    hook: 1,
  },
  // ---- profile from his left
  {
    t: 3.75,
    cam: (u, k) => ({
      pos: hipOff(-0.9, 0.42, 1.1).lerp(hipOff(-0.8, 0.38, 1.08), u),
      look: k.ph.clone().lerp(k.head, 0.5),
      fov: 42,
      focus: k.ph,
      ap: 0.0035,
    }),
  },
  // ---- front push-in
  {
    t: 7.05,
    cam: (u, k) => ({
      pos: hipOff(0.05, 1.55, 1.25).lerp(hipOff(0.03, 1.05, 1.22), u),
      look: k.head.clone().lerp(k.ph, 0.28),
      fov: 34,
      focus: k.head,
      ap: 0.0025,
      fill: 0.5,
    }),
  },
  // ---- Erstens: notifications (screen)
  { t: 11.0, cam: SC_(0.06) },
  // ---- wide room
  {
    t: 15.05,
    cam: (u) => ({
      pos: at(1.75, 1.55, 1.55).lerp(at(1.6, 1.5, 1.4), u),
      look: at(-0.35, 0.85, -0.6),
      fov: 40,
      focus: HIP.clone().add(V(0, 0.4, 0)),
      ap: 0.0015,
    }),
  },
  // ---- low angle, screen light on him
  {
    t: 17.4,
    cam: (u, k) => ({
      pos: k.ph
        .clone()
        .add(FWD.clone().multiplyScalar(0.62))
        .add(RIGHT.clone().multiplyScalar(0.16))
        .add(V(0, -0.06, 0))
        .lerp(
          k.ph
            .clone()
            .add(FWD.clone().multiplyScalar(0.54))
            .add(RIGHT.clone().multiplyScalar(0.12))
            .add(V(0, -0.05, 0)),
          u,
        ),
      look: k.head.clone().lerp(k.ph, 0.28),
      fov: 40,
      focus: k.head,
      ap: 0.003,
      fill: 0.5,
    }),
  },
  // ---- quick screen cuts
  { t: 20.45, cam: SC_(-0.07, 0.06) },
  { t: 21.75, cam: SC_(0.07, -0.07) },
  { t: 22.85, cam: SC_(-0.04, 0, { d0: 0.3, d1: 0.24 }) },
  // ---- puts the phone face down on the bed (front-right medium)
  {
    t: 24.95,
    cam: (u, k) => ({
      pos: hipOff(0.75, 1.85, 1.32).lerp(hipOff(0.68, 1.7, 1.3), u),
      look: k.head.clone().lerp(BEDP.pos, 0.5),
      fov: 42,
      focus: k.head,
      ap: 0.0016,
    }),
  },
  // ---- closer: the phone on the duvet beside him, the urge, he picks it up
  {
    t: 27.5,
    cam: (u, k) => ({
      pos: hipOff(1.0, 1.05, 1.0).lerp(hipOff(0.92, 0.95, 0.98), u),
      look: k.head.clone().lerp(BEDP.pos, 0.4),
      fov: 44,
      focus: BEDP.pos.clone().lerp(k.head, 0.4),
      ap: 0.002,
      fill: 0.6,
    }),
  },
  // ---- slow orbit (habit)
  {
    t: 30.35,
    cam: (u, k) => {
      const a = lerp(0.75, -0.45, u);
      const dir = FWD.clone()
        .multiplyScalar(Math.cos(a))
        .add(RIGHT.clone().multiplyScalar(Math.sin(a)));
      return {
        pos: k.head.clone().add(dir.multiplyScalar(1.3)).setY(1.22),
        look: k.head.clone().lerp(k.ph, 0.3),
        fov: 42,
        focus: k.head,
        ap: 0.0025,
      };
    },
  },
  // ---- Zweitens: home screen
  { t: 33.95, cam: SC_(-0.06) },
  // ---- Drittens: lowers the phone (medium front-left)
  {
    t: 38.6,
    cam: (u, k) => ({
      pos: hipOff(-0.42, 1.4, 1.2).lerp(hipOff(-0.36, 1.25, 1.18), u),
      look: k.head.clone().lerp(k.ph, 0.25),
      fov: 44,
      focus: k.head,
      ap: 0.0022,
    }),
  },
  // ---- lock screen with the question
  { t: 40.35, cam: SC_(-0.06, 0, { d0: 0.29, d1: 0.26 }) },
  // ---- thinking: right side
  {
    t: 44.0,
    cam: (u, k) => ({
      pos: hipOff(0.9, 0.8, 1.16).lerp(hipOff(0.8, 0.72, 1.14), u),
      look: k.head.clone().lerp(k.ph, 0.28),
      fov: 38,
      focus: k.head,
      ap: 0.0025,
    }),
  },
  // ---- high wide
  {
    t: 48.35,
    cam: (u) => ({
      pos: at(1.2, 2.05, 0.9).lerp(at(1.08, 2.0, 0.75), u),
      look: at(-0.4, 0.8, -0.6),
      fov: 40,
      focus: HIP.clone().add(V(0, 0.4, 0)),
      ap: 0.0012,
    }),
  },
  // ---- decides: puts the phone away
  {
    t: 50.95,
    cam: (u, k) => ({
      pos: hipOff(0.85, 1.75, 1.3).lerp(hipOff(0.78, 1.6, 1.28), u),
      look: k.head.clone().lerp(BEDP.pos, 0.45),
      fov: 42,
      focus: k.head,
      ap: 0.0016,
    }),
  },
  // ---- end: slow push-in, head low in frame under the end card
  {
    t: 54.65,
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
  const B = [
    [8.2, 10.9, "3", "Veränderungen", true],
    [11.1, 15.0, "1", "Benachrichtigungen aus"],
    [34.1, 38.5, "2", "Apps vom Startbildschirm"],
    [38.75, 44.0, "3", "Frag dich: Warum?"],
  ];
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
    const p = cl((t - 55.0) / 0.35);
    en.style.opacity = p;
    en.style.transform = `translateX(-50%) translateY(${(1 - ease(p)) * 40}px)`;
  }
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
  const isScr = !!SHOTS[shotAt(t).i].cam(0, {
    ph: phone.position.clone(),
    N: V(0, 0, 1),
    U: V(0, 1, 0),
    F: V(1, 0, 0),
    head: V(),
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
