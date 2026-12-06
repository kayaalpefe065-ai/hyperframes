// Preview: Cash sits on the bed edge and scrolls on his phone (5 s, two shots)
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

const E = createEngine({ ao: true, dof: true });
const { scene, camera, renderer, grade, bloom, bokeh } = E;
scene.background = new THREE.Color(0x05060c);
scene.environmentIntensity = 0.15;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

// ---- seat layout (bed long edge at x = -0.32) ----
const THETA = Math.PI / 2 - 0.3; // facing +x, turned a little towards the room
const FWD = V(Math.sin(THETA), 0, Math.cos(THETA));
const RIGHT = V(Math.cos(THETA), 0, -Math.sin(THETA));
const HIP = V(-0.43, 0.585, -0.55); // centre between the hip joints
const SEAT = { x: -0.43, z: -0.55 };

// ---- lights for the character: warm lamp key, cool window rim, soft fill so the black clothes read ----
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
const glow = new THREE.PointLight(0xa8c8ff, 0.35, 0.7, 1.6); // phone screen spill
scene.add(key, key.target, rim, rim.target, fill, fill.target, glow);
for (const l of [key, rim, fill]) l.target.position.copy(HIP).add(V(0, 0.45, 0));

// ---- phone: rounded body + live scrolling feed ----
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
scv.width = 360;
scv.height = 780;
const stex = new THREE.CanvasTexture(scv);
stex.colorSpace = THREE.SRGBColorSpace;
const screen = new THREE.Mesh(
  new THREE.PlaneGeometry(PW - 0.006, PH - 0.008),
  new THREE.MeshBasicMaterial({ map: stex }),
);
screen.position.z = PT / 2 + 0.0004;
phone.add(screen);
scene.add(phone);
const CARD = ["#e85d75", "#4fb0c6", "#f2b84b", "#8c7ae6", "#5cc98a", "#e8875d", "#5d8ce8"];
function drawFeed(off) {
  const g = scv.getContext("2d");
  g.fillStyle = "#0d0f16";
  g.fillRect(0, 0, 360, 780);
  const ch = 300;
  const first = Math.floor(off / ch);
  for (let i = first - 1; i < first + 4; i++) {
    const y = i * ch - off + 40;
    const c = CARD[((i % CARD.length) + CARD.length) % CARD.length];
    const gr = g.createLinearGradient(0, y, 0, y + ch);
    gr.addColorStop(0, c);
    gr.addColorStop(1, "#1a1c2a");
    g.fillStyle = gr;
    g.beginPath();
    g.roundRect(14, y + 10, 332, ch - 20, 22);
    g.fill();
    g.fillStyle = "rgba(255,255,255,0.85)";
    g.fillRect(34, y + ch - 70, 180, 14);
    g.fillStyle = "rgba(255,255,255,0.5)";
    g.fillRect(34, y + ch - 46, 120, 10);
    g.beginPath();
    g.arc(310, y + ch - 60, 16, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = "#0d0f16";
  g.fillRect(0, 0, 360, 36);
  g.fillStyle = "rgba(255,255,255,0.8)";
  g.font = "600 20px sans-serif";
  g.fillText("23:47", 24, 26);
  stex.needsUpdate = true;
}

// ---- bed dent under the hips (static: he sits for the whole shot) ----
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
      // elliptical dent around the seat, stretched towards the edge where the thighs leave the bed
      const dx = (w.x - (SEAT.x + 0.02)) / 0.24,
        dz = (w.z - SEAT.z) / 0.3;
      const r2 = dx * dx + dz * dz;
      if (r2 >= 1) continue;
      const k = (1 - r2) * (1 - r2);
      w.y -= 0.075 * k;
      w.x += 0.008 * k * Math.sign(w.x - SEAT.x); // material pushed outwards a touch
      w.applyMatrix4(inv);
      p.setXYZ(i, w.x, w.y, w.z);
    }
    g.computeVertexNormals();
    o.geometry = g;
  });
}

// rest-pose world orientation of a bone (in root space), for keeping feet flat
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

// signed distance from a world point to the phone box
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
const S12 = 1.22; // hand mesh scale used in the build
const GRIP = { palmR: 0.017, thR: 0.0118 * 1.22, thL: [0.03 * 1.22, 0.026 * 1.22, 0.02 * 1.22] };
const SEG = [0.029 * S12, 0.021 * S12, 0.016 * S12];
const RAD = [0.0128 * S12, 0.0118 * S12, 0.0105 * S12];
// curl a finger/thumb segment towards the palm normal Nw (world). The bones' own X axis is rolled, so the axis is built from the segment direction.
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
function tipOf(C, b, len) {
  return C.B(b).localToWorld(V(0, len, 0));
}

const LS = Number(new URLSearchParams(location.search).get("ls") ?? 1);
const GRIP_EDGE = Number(new URLSearchParams(location.search).get("ge") ?? 0.04);
let C, R;
const ARM = (S) => [
  `upper_arm.${S}`,
  `forearm.${S}`,
  `hand.${S}`,
  ...[0, 1, 2, 3].flatMap((f) => [0, 1, 2].map((j) => `f${f}${j}.${S}`)),
  `th0.${S}`,
  `th1.${S}`,
  `th2.${S}`,
];
function resetArm(S) {
  for (const n of ARM(S)) {
    const b = C.B(n);
    if (b) b.quaternion.copy(b.userData.rest);
  }
  C.root.updateMatrixWorld(true);
}
export const ready = (async () => {
  R = await buildBedroom(scene);
  dentBed(R.bed);
  // moonlight: finer shadow map focused on the bed area (coarse texels drew jagged light patches on the hoodie)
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
  // pocket stays visible: its weights now follow the hoodie
  for (const m of [C.materials.Hoodie]) {
    m.normalMap = null;
    m.needsUpdate = true;
  }
  // decals must not enter the AO/depth passes (they produced patchy shading on the hoodie)
  const decals = [];
  if (new URLSearchParams(location.search).get("noq"))
    C.root.traverse((o) => {
      if (o.name === "QMark") o.visible = false;
    });
  C.root.traverse((o) => {
    if (o.name === "QMark") decals.push(o);
  });
  for (const pass of [E.gtao, E.bokeh].filter(Boolean)) {
    const r0 = pass.render.bind(pass);
    pass.render = (...a) => {
      decals.forEach((d) => (d.visible = false));
      r0(...a);
      decals.forEach((d) => (d.visible = true));
    };
  } // its rigid weights show through when he bends forward
  C.root.rotation.y = THETA;
  C.root.position.copy(HIP).sub(V(0, 0.88, 0));
  C.root.updateMatrixWorld(true);
  await new Promise((r) => setTimeout(r, 1500));
})();

// ---- timing ----
// shot A 0-2.6 s: medium push-in from the room; shot B 2.6-5 s: over-the-shoulder onto the screen
const CUT = 2.6;
const FLICKS = [0.55, 1.45, 2.2, 3.15, 3.9, 4.55];
function scrollAt(t) {
  let off = 0;
  for (const f of FLICKS) off += 300 * ease((t - f) / 0.45);
  return off;
}
function thumbSwipe(t) {
  // 0..1 travel of the current swipe (thumb drags up the screen, then lifts and returns)
  let s = 0,
    lift = 0;
  for (const f of FLICKS) {
    const u = (t - f + 0.12) / 0.62;
    if (u > 0 && u < 1) {
      s = u < 0.45 ? ease(u / 0.45) : 1 - ease((u - 0.45) / 0.55);
      lift = u < 0.45 ? 0 : Math.sin(((u - 0.45) / 0.55) * Math.PI);
    }
  }
  return { s, lift };
}

export function renderAt(t) {
  if (!C) return;
  resetPose(C);
  C.root.updateMatrixWorld(true);
  const breath = Math.sin((t / 3.4) * Math.PI * 2);
  const sw = thumbSwipe(t);

  // torso: leaning forward over the phone, breathing, small head motion that follows the feed
  rotW(C, "hips", RIGHT, D(6));
  rotW(C, "spine", RIGHT, D(7 + 0.6 * breath));
  rotW(C, "chest", RIGHT, D(5 - 1.1 * breath));
  rotW(C, "chest", UP, D(4));
  rotW(C, "neck", RIGHT, D(12));
  rotW(C, "head", RIGHT, D(20 + 1.5 * Math.sin(t * 1.3)));
  rotW(C, "head", UP, D(6 + 2 * Math.sin(t * 0.8 + 1)));
  rotW(C, "head", FWD, D(-3));

  // legs: two-bone IK, ankles on the floor, knees forward, feet flat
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
        .add(FWD.clone().multiplyScalar(1))
        .add(V(0, 0.6, 0))
        .add(RIGHT.clone().multiplyScalar(s * 0.15)),
    );
    const fq = new THREE.Quaternion()
      .setFromAxisAngle(UP, THETA + s * D(-8))
      .multiply(restQ(C, "foot." + S));
    setWorldQuat(C, "foot." + S, fq);
  }

  // right arm: phone in front of the chest, screen towards the face
  const chest = boneWorld(C, "chest");
  const headP = boneWorld(C, "head")
    .add(V(0, 0.1, 0))
    .add(FWD.clone().multiplyScalar(0.06));
  const wristR = chest
    .clone()
    .add(FWD.clone().multiplyScalar(0.29))
    .add(RIGHT.clone().multiplyScalar(0.02))
    .add(V(0, -0.11 + 0.004 * breath, 0));
  wristR.add(V(0, 0.006 * Math.sin(t * 2.1), 0));
  ik2(
    C,
    "upper_arm.R",
    "forearm.R",
    wristR,
    chest
      .clone()
      .add(RIGHT.clone().multiplyScalar(0.5))
      .add(V(0, -0.5, 0))
      .add(FWD.clone().multiplyScalar(-0.1)),
  );
  const N = headP.clone().sub(wristR).normalize(); // palm (and screen) towards the eyes
  const U = UP.clone()
    .sub(N.clone().multiplyScalar(UP.dot(N)))
    .normalize(); // phone long axis
  const F = new THREE.Vector3().crossVectors(N, U).normalize(); // fingers across the back, towards his left
  if (F.dot(RIGHT) > 0) F.negate();
  orientHand(C, 1, F, N);
  // ---- grip: phone back across the palm, far long edge just past the knuckles, fingers wrap round it, thumb on the glass ----
  const h = boneWorld(C, "hand.R");
  const X = new THREE.Vector3().crossVectors(U, N);
  phone.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, U, N));
  const knF = boneWorld(C, "f10.R").sub(h).dot(F);
  const placePhone = (b) => {
    phone.position
      .copy(h)
      .add(F.clone().multiplyScalar(knF + GRIP_EDGE - PW / 2))
      .add(U.clone().multiplyScalar(0.045))
      .add(N.clone().multiplyScalar(b));
    phone.updateMatrixWorld(true);
  };
  // palm thickness: lowest offset at which no palm probe penetrates the back of the phone
  const palmPts = [0.02, 0.035, 0.05].flatMap((f) =>
    [-0.02, 0, 0.02].map((u) =>
      h.clone().add(F.clone().multiplyScalar(f)).add(U.clone().multiplyScalar(u)),
    ),
  );
  let pb = 0.012;
  for (; pb < 0.04; pb += 0.0005) {
    placePhone(pb);
    if (palmPts.every((q) => phoneSDF(q) >= GRIP.palmR)) break;
  }
  placePhone(pb);
  // fingers: solve each joint in turn (knuckle, middle, tip) until its pad touches the phone - wraps the edge, never penetrates
  for (let f = 0; f < 4; f++) {
    const names = [0, 1, 2].map((j) => `f${f}${j}.R`);
    for (let j = 0; j < 3; j++) {
      const b = C.B(names[j]);
      const q0 = b.quaternion.clone();
      let best = 0,
        free = false;
      for (let a = -0.8; a <= 1.75; a += 0.025) {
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
  // thumb: search base swing + bend so the tip rests on the screen at the swipe position, no thumb point inside the phone
  {
    const tb = ["th0.R", "th1.R", "th2.R"].map((n) => C.B(n));
    const q0 = tb.map((b) => b.quaternion.clone());
    const target = phone.position
      .clone()
      .add(F.clone().multiplyScalar(-PW / 2 + 0.026))
      .add(U.clone().multiplyScalar(-0.02 + 0.04 * sw.s))
      .add(N.clone().multiplyScalar(PT / 2 + GRIP.thR + 0.0005 + 0.013 * sw.lift));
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
          const g = phoneSDF(tipOf(C, ["th0.R", "th1.R", "th2.R"][i], GRIP.thL[i] * u)) - GRIP.thR;
          if (g < -0.0005) pen -= g;
        }
      const tg = phoneSDF(tipOf(C, "th2.R", GRIP.thL[2])) - GRIP.thR;
      return (
        tipOf(C, "th2.R", GRIP.thL[2]).distanceTo(target) +
        pen * 30 +
        Math.abs(tg - 0.013 * sw.lift) * 2
      );
    };
    let best = [0, 0, 0],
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

  // left hand rests on the left thigh, palm down, fingers relaxed over the knee side
  const thL = boneWorld(C, "thigh.L"),
    knL = boneWorld(C, "shin.L");
  const restL = thL
    .clone()
    .lerp(knL, 0.62)
    .add(V(0, 0.085, 0))
    .add(RIGHT.clone().multiplyScalar(-0.01));
  const capR = 0.088;
  const capD = (p) => {
    const a = thL,
      b = knL,
      ab = b.clone().sub(a);
    const k = Math.min(1, Math.max(0, p.clone().sub(a).dot(ab) / ab.lengthSq()));
    return p.distanceTo(a.clone().add(ab.multiplyScalar(k)));
  };
  const poseL = () => {
    ik2(
      C,
      "upper_arm.L",
      "forearm.L",
      restL,
      chest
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
    for (let f = 0; f < 4; f++)
      for (let j = 0; j < 3; j++) bend(C, `f${f}${j}.L`, LS * (0.28 + 0.04 * f) * (j ? 1.1 : 0.7));
    for (const n of ["th1.L", "th2.L"]) bend(C, n, 0.15);
    C.root.updateMatrixWorld(true);
    let m = 9;
    for (let f = 0; f < 4; f++)
      for (let j = 0; j < 3; j++)
        m = Math.min(m, capD(tipOf(C, `f${f}${j}.L`, SEG[j])) - capR - RAD[j]);
    m = Math.min(m, capD(boneWorld(C, "hand.L").add(V(0, -0.02, 0))) - capR - 0.02);
    return m;
  };
  for (let i = 0; i < 14; i++) {
    resetArm("L");
    const m = poseL();
    if (m > -0.002) break;
    restL.y += Math.max(0.004, -m);
  }
  C.root.updateMatrixWorld(true);

  // phone screen content + its light spill
  drawFeed(scrollAt(t));
  glow.position.copy(phone.position).add(N.clone().multiplyScalar(0.17));

  // ---- camera ----
  const headW = boneWorld(C, "head").add(V(0, 0.08, 0));
  let pos, look, fov, focus;
  if (t < CUT) {
    const u = ease(t / CUT);
    pos = V(1.18, 1.1, 0.05).lerp(V(0.92, 1.06, -0.22), u);
    look = V(-0.3, 0.86, -0.52).lerp(V(-0.22, 0.92, -0.5), u);
    fov = 40;
    focus = headW;
  } else {
    const u = ease((t - CUT) / (5 - CUT));
    // profile from his left, at hand height: phone, hands and the screen light on his face
    const P0 = HIP.clone()
      .add(RIGHT.clone().multiplyScalar(-0.88))
      .add(FWD.clone().multiplyScalar(0.38));
    const P1 = HIP.clone()
      .add(RIGHT.clone().multiplyScalar(-0.74))
      .add(FWD.clone().multiplyScalar(0.34));
    P0.y = 1.02;
    P1.y = 1.0;
    pos = P0.lerp(P1, u);
    look = phone.position.clone().lerp(boneWorld(C, "head").add(V(0, 0.05, 0)), 0.35);
    fov = 36;
    focus = phone.position;
  }
  camera.position.copy(pos);
  camera.fov = fov;
  camera.updateProjectionMatrix();
  camera.lookAt(look);
  const dq = new URLSearchParams(location.search).get("cam");
  if (dq === "hand") {
    camera.position
      .copy(phone.position)
      .add(N.clone().multiplyScalar(0.32))
      .add(RIGHT.clone().multiplyScalar(0.12))
      .add(V(0, 0.05, 0));
    camera.fov = 30;
    camera.updateProjectionMatrix();
    camera.lookAt(phone.position);
    focus = phone.position;
  }
  if (dq === "handb") {
    camera.position
      .copy(phone.position)
      .add(N.clone().multiplyScalar(-0.3))
      .add(FWD.clone().multiplyScalar(0.15))
      .add(V(0, -0.05, 0));
    camera.fov = 30;
    camera.updateProjectionMatrix();
    camera.lookAt(phone.position);
    focus = phone.position;
  }
  if (dq === "lhand") {
    const p = boneWorld(C, "hand.L");
    camera.position
      .copy(p)
      .add(RIGHT.clone().multiplyScalar(-0.45))
      .add(FWD.clone().multiplyScalar(0.2))
      .add(V(0, 0.1, 0));
    camera.fov = 30;
    camera.updateProjectionMatrix();
    camera.lookAt(p);
    focus = p;
  }
  const ov = window.__camOverride && window.__camOverride(t);
  if (ov) {
    camera.position.copy(ov.pos);
    camera.fov = ov.fov || 34;
    camera.updateProjectionMatrix();
    camera.lookAt(ov.look);
  }
  renderer.toneMappingExposure = 1.05;
  grade.uniforms.uSat.value = 1.05;
  grade.uniforms.uCon.value = 1.06;
  grade.uniforms.uVig.value = 0.34;
  bloom.strength = 0.22;
  bokeh.uniforms.focus.value = camera.position.distanceTo(focus);
  bokeh.uniforms.aperture.value = t < CUT ? 0.0022 : 0.004;
  bokeh.uniforms.maxblur.value = 0.008;
  E.composer.render();
}

// QA probe: penetration and contact numbers for the current frame
export function qa() {
  const out = {};
  for (let f = 0; f < 4; f++)
    for (let j = 0; j < 3; j++) {
      const n = `f${f}${j}.R`;
      out[n] = +(phoneSDF(tipOf(C, n, SEG[j])) - RAD[j]).toFixed(4);
    }
  out.thumb = +(phoneSDF(tipOf(C, "th2.R", GRIP.thL[2])) - GRIP.thR).toFixed(4);
  out.thumbErr = +(window.__thumbErr || 0).toFixed(4);
  let mn = 9;
  for (let f = 0; f < 4; f++)
    for (let j = 0; j < 3; j++)
      for (const u of [0.35, 0.7, 1])
        mn = Math.min(mn, phoneSDF(tipOf(C, `f${f}${j}.R`, SEG[j] * u)) - RAD[j]);
  out.minFingerGap = +mn.toFixed(4);
  for (const S of ["R", "L"]) {
    out["toeY" + S] = +C.B("toe." + S)
      .localToWorld(V(0, 0, 0))
      .y.toFixed(3);
    out["ankleY" + S] = +boneWorld(C, "foot." + S).y.toFixed(3);
    out["knee" + S] = boneWorld(C, "shin." + S)
      .toArray()
      .map((x) => +x.toFixed(3));
  }
  out.cam = camera.position.toArray().map((x) => +x.toFixed(3));
  out.camToHead = +camera.position.distanceTo(boneWorld(C, "head")).toFixed(3);
  out.camInCollider = R.colliders.some((b) => b.containsPoint(camera.position));
  return out;
}
window.__THREE = THREE;
window.__qa = qa;
window.__E = E;
