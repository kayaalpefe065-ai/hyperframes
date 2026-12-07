// Visual metaphors for Cashing video #004: thought bubbles, thought loops, facts vs. assumptions panels.
import * as THREE from "three";
const cl = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const ease = (x) => {
  x = cl(x);
  return x * x * (3 - 2 * x);
};
export const back = (x) => {
  x = cl(x);
  const c = 1.7;
  return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2);
};
const HF = "Montserrat, sans-serif";
const INK = "#1c2033";

// ---------- billboard with its own canvas ----------
export function billboard(scene, w, h, res = 512) {
  const cv = document.createElement("canvas");
  cv.width = res;
  cv.height = Math.round((res * h) / w);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: true,
    alphaTest: 0.04,
    toneMapped: true,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.visible = false;
  m.renderOrder = 5;
  scene.add(m);
  const g = cv.getContext("2d");
  return { m, cv, g, tex, w, h, sx: cv.width / w };
}

// cloud-shaped thought bubble outline in a S x S canvas (fills most of it)
function cloud(g, S, fill = "#f6f6fa", stroke = INK) {
  const c = S / 2,
    r = S * 0.3;
  const bumps = 9;
  g.beginPath();
  for (let i = 0; i <= bumps; i++) {
    const a0 = (i / bumps) * Math.PI * 2,
      a1 = ((i + 1) / bumps) * Math.PI * 2;
    const am = (a0 + a1) / 2;
    const p0 = [c + Math.cos(a0) * r * 1.18, c + Math.sin(a0) * r * 0.98];
    const pm = [c + Math.cos(am) * r * 1.5, c + Math.sin(am) * r * 1.28];
    const p1 = [c + Math.cos(a1) * r * 1.18, c + Math.sin(a1) * r * 0.98];
    if (i === 0) g.moveTo(...p0);
    if (i < bumps) g.quadraticCurveTo(pm[0], pm[1], p1[0], p1[1]);
  }
  g.closePath();
  g.fillStyle = fill;
  g.fill();
  g.lineWidth = S * 0.022;
  g.strokeStyle = stroke;
  g.stroke();
}

// small icons for the "ten reasons" swarm
const ICONS = ["?", "!", "angry", "clock", "dots", "x", "sad", "heartb", "?", "!"];
function icon(g, kind, cx, cy, s) {
  g.save();
  g.translate(cx, cy);
  g.lineCap = "round";
  g.lineJoin = "round";
  g.strokeStyle = INK;
  g.fillStyle = INK;
  g.lineWidth = s * 0.09;
  const k = s / 2;
  if (kind === "?" || kind === "!") {
    g.fillStyle = kind === "?" ? "#e8453c" : "#e88f2a";
    g.font = `900 ${s * 1.1}px ${HF}`;
    g.textAlign = "center";
    g.fillText(kind, 0, s * 0.38);
  } else if (kind === "angry" || kind === "sad") {
    g.fillStyle = kind === "angry" ? "#ff7a59" : "#7fa8ff";
    g.beginPath();
    g.arc(0, 0, k, 0, 7);
    g.fill();
    g.stroke();
    g.fillStyle = INK;
    g.beginPath();
    g.arc(-k * 0.35, -k * 0.1, k * 0.11, 0, 7);
    g.arc(k * 0.35, -k * 0.1, k * 0.11, 0, 7);
    g.fill();
    g.beginPath();
    if (kind === "angry") {
      g.moveTo(-k * 0.6, -k * 0.5);
      g.lineTo(-k * 0.15, -k * 0.3);
      g.moveTo(k * 0.6, -k * 0.5);
      g.lineTo(k * 0.15, -k * 0.3);
    }
    g.moveTo(-k * 0.35, k * 0.45);
    g.quadraticCurveTo(0, k * 0.15, k * 0.35, k * 0.45);
    g.stroke();
  } else if (kind === "clock") {
    g.fillStyle = "#fff";
    g.beginPath();
    g.arc(0, 0, k, 0, 7);
    g.fill();
    g.stroke();
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -k * 0.6);
    g.moveTo(0, 0);
    g.lineTo(k * 0.45, k * 0.2);
    g.stroke();
  } else if (kind === "dots") {
    for (let i = -1; i <= 1; i++) {
      g.beginPath();
      g.arc(i * k * 0.6, 0, k * 0.2, 0, 7);
      g.fill();
    }
  } else if (kind === "x") {
    g.strokeStyle = "#e8453c";
    g.lineWidth = s * 0.16;
    g.beginPath();
    g.moveTo(-k * 0.6, -k * 0.6);
    g.lineTo(k * 0.6, k * 0.6);
    g.moveTo(k * 0.6, -k * 0.6);
    g.lineTo(-k * 0.6, k * 0.6);
    g.stroke();
  } else if (kind === "heartb") heart(g, 0, 0, s * 0.9, 0.8);
  g.restore();
}
// heart, optionally split along a zig-zag crack (split 0..1)
function heart(g, cx, cy, s, split = 0, col = "#ff4f6d") {
  const path = (side) => {
    g.beginPath();
    const k = s / 2;
    g.moveTo(cx, cy + k * 0.85);
    if (side <= 0) {
      g.bezierCurveTo(
        cx - k * 1.15,
        cy + k * 0.05,
        cx - k * 0.95,
        cy - k * 0.95,
        cx,
        cy - k * 0.45,
      );
    }
    if (side === 0)
      g.bezierCurveTo(
        cx + k * 0.95,
        cy - k * 0.95,
        cx + k * 1.15,
        cy + k * 0.05,
        cx,
        cy + k * 0.85,
      );
    if (side > 0) {
      g.moveTo(cx, cy - k * 0.45);
      g.bezierCurveTo(
        cx + k * 0.95,
        cy - k * 0.95,
        cx + k * 1.15,
        cy + k * 0.05,
        cx,
        cy + k * 0.85,
      );
    }
    if (side !== 0) {
      // crack line back up
      const zz = [
        [0, 0.85],
        [-0.12, 0.45],
        [0.1, 0.15],
        [-0.1, -0.15],
        [0, -0.45],
      ];
      for (const [x, y] of zz) g.lineTo(cx + x * k, cy + y * k);
    }
    g.closePath();
  };
  g.lineWidth = s * 0.06;
  g.strokeStyle = INK;
  g.fillStyle = col;
  if (split <= 0.001) {
    path(0);
    g.fill();
    g.stroke();
    return;
  }
  for (const side of [-1, 1]) {
    g.save();
    g.translate(side * s * 0.16 * split, s * 0.05 * split);
    g.rotate(side * 0.28 * split);
    path(side);
    g.fill();
    g.stroke();
    g.restore();
  }
}

// small swarm bubble: icon i
export function drawSmall(bb, i) {
  const { g, cv } = bb;
  const S = cv.width;
  g.clearRect(0, 0, S, S);
  cloud(g, S);
  icon(g, ICONS[i % ICONS.length], S / 2, S / 2, S * 0.36);
}

// big scenario bubbles. kind: "said" | "mad" | "broke"; u: animation 0..1 within its beat
export function drawScenario(bb, kind, u, t) {
  const { g, cv } = bb;
  const S = cv.width;
  g.clearRect(0, 0, S, S);
  cloud(g, S);
  const c = S / 2;
  g.save();
  if (kind === "said") {
    // his own message, then red scribbles and question marks around it
    g.fillStyle = "#3d7be8";
    g.beginPath();
    g.roundRect(c - S * 0.28, c - S * 0.12, S * 0.56, S * 0.2, S * 0.07);
    g.fill();
    g.fillStyle = "#fff";
    g.font = `700 ${S * 0.052}px sans-serif`;
    g.textAlign = "center";
    g.fillText("Hast du morgen", c, c - S * 0.035);
    g.fillText("Lust auf Kino?", c, c + S * 0.035);
    const k = ease((u - 0.15) / 0.5);
    g.strokeStyle = "#e8453c";
    g.lineWidth = S * 0.018;
    g.beginPath();
    g.ellipse(c, c - S * 0.02, S * 0.33, S * 0.15, -0.08, 0, Math.PI * 2 * k);
    g.stroke();
    g.fillStyle = "#e8453c";
    g.font = `900 ${S * 0.12}px ${HF}`;
    const q = [
      [c + S * 0.3, c - S * 0.17, 0.35],
      [c - S * 0.31, c + S * 0.16, 0.55],
      [c + S * 0.22, c + S * 0.2, 0.75],
    ];
    for (const [x, y, s0] of q) {
      const p = back((u - s0) / 0.2);
      if (p <= 0) continue;
      g.save();
      g.translate(x, y);
      g.scale(p, p);
      g.fillText("?", 0, S * 0.04);
      g.restore();
    }
  } else if (kind === "mad") {
    // her avatar gets angry: brows drop, face turns red, steam puffs
    const k = ease(u / 0.45);
    const r = S * 0.17;
    const col = `rgb(${232 + 18 * k},${93 - 30 * k},${154 - 90 * k})`;
    g.fillStyle = col;
    g.beginPath();
    g.arc(c, c + S * 0.02, r, 0, 7);
    g.fill();
    g.lineWidth = S * 0.014;
    g.strokeStyle = INK;
    g.stroke();
    g.fillStyle = "#fff";
    g.font = `900 ${S * 0.1}px ${HF}`;
    g.textAlign = "center";
    g.fillText("L", c, c - S * 0.05);
    g.fillStyle = INK;
    g.beginPath();
    g.arc(c - r * 0.38, c + r * 0.25, r * 0.09, 0, 7);
    g.arc(c + r * 0.38, c + r * 0.25, r * 0.09, 0, 7);
    g.fill();
    g.lineWidth = S * 0.018;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(c - r * 0.6, c + r * (0.02 - 0.08 * k));
    g.lineTo(c - r * 0.18, c + r * (0.02 + 0.12 * k));
    g.moveTo(c + r * 0.6, c + r * (0.02 - 0.08 * k));
    g.lineTo(c + r * 0.18, c + r * (0.02 + 0.12 * k));
    g.moveTo(c - r * 0.3, c + r * 0.65);
    g.quadraticCurveTo(c, c + r * (0.65 - 0.25 * k), c + r * 0.3, c + r * 0.65);
    g.stroke();
    // steam puffs
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1;
      const ph = (t * 1.6 + i * 0.5) % 1;
      const a = k * Math.sin(ph * Math.PI);
      g.fillStyle = `rgba(150,160,180,${0.8 * a})`;
      g.beginPath();
      g.arc(
        c + side * (r * 1.15 + ph * S * 0.05),
        c - r * 0.6 - ph * S * 0.1,
        S * (0.03 + ph * 0.03),
        0,
        7,
      );
      g.fill();
    }
  } else if (kind === "broke") {
    heart(g, c, c + S * 0.02, S * 0.36, ease((u - 0.45) / 0.25));
    // small shards fly off when it breaks
    const p = cl((u - 0.5) / 0.4);
    if (p > 0)
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i - 2) * 0.55;
        g.fillStyle = `rgba(255,79,109,${1 - p})`;
        g.beginPath();
        g.arc(
          c + Math.cos(a) * S * (0.1 + 0.2 * p),
          c + Math.sin(a) * S * (0.05 + 0.16 * p),
          S * 0.015,
          0,
          7,
        );
        g.fill();
      }
  }
  g.restore();
}

// facts / assumptions panels. strike: [0..1] per assumption line, fade 0..1 per line
export const ASSUME = ["Sie ist sauer.", "Ich hab was falsch gemacht.", "Sie mag mich nicht mehr."];
export function drawFacts(bb, glow) {
  const { g, cv } = bb;
  const W = cv.width,
    H = cv.height;
  g.clearRect(0, 0, W, H);
  g.fillStyle = "rgba(14,40,28,0.92)";
  g.beginPath();
  g.roundRect(6, 6, W - 12, H - 12, W * 0.07);
  g.fill();
  g.lineWidth = W * 0.016;
  g.strokeStyle = `rgba(80,220,140,${0.7 + 0.3 * glow})`;
  g.stroke();
  // check badge
  const r = W * 0.075;
  g.fillStyle = "#3fd47f";
  g.beginPath();
  g.arc(W * 0.16, H * 0.2, r, 0, 7);
  g.fill();
  g.strokeStyle = "#0b2a18";
  g.lineWidth = W * 0.022;
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(W * 0.16 - r * 0.45, H * 0.2);
  g.lineTo(W * 0.16 - r * 0.1, H * 0.2 + r * 0.35);
  g.lineTo(W * 0.16 + r * 0.5, H * 0.2 - r * 0.35);
  g.stroke();
  g.fillStyle = "#7dffb2";
  g.font = `900 ${W * 0.1}px ${HF}`;
  g.textAlign = "left";
  g.fillText("FAKTEN", W * 0.28, H * 0.2 + W * 0.036);
  g.fillStyle = "#fff";
  g.font = `700 ${W * 0.072}px ${HF}`;
  g.fillText("Lena hat", W * 0.1, H * 0.5);
  g.fillText("„ok.“ geschrieben.", W * 0.1, H * 0.5 + W * 0.1);
  g.fillStyle = "rgba(255,255,255,0.55)";
  g.font = `600 ${W * 0.056}px ${HF}`;
  g.fillText("Mehr weißt du nicht.", W * 0.1, H * 0.82);
}
export function drawAssume(bb, strike, fade, t) {
  const { g, cv } = bb;
  const W = cv.width,
    H = cv.height;
  g.clearRect(0, 0, W, H);
  // foggy, wobbly panel
  g.save();
  g.beginPath();
  const n = 40;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const wob = 1 + 0.025 * Math.sin(a * 5 + t * 2.2) + 0.015 * Math.sin(a * 9 - t * 3);
    const x = W / 2 + Math.cos(a) * W * 0.47 * wob * Math.abs(Math.cos(a)) ** 0.3;
    const y = H / 2 + Math.sin(a) * H * 0.46 * wob * Math.abs(Math.sin(a)) ** 0.3;
    if (i) g.lineTo(x, y);
    else g.moveTo(x, y);
  }
  g.closePath();
  g.fillStyle = "rgba(48,26,78,0.9)";
  g.fill();
  g.lineWidth = W * 0.014;
  g.setLineDash([W * 0.035, W * 0.025]);
  g.strokeStyle = "rgba(200,160,255,0.9)";
  g.stroke();
  g.restore();
  g.fillStyle = "#d9b8ff";
  g.font = `900 ${W * 0.085}px ${HF}`;
  g.textAlign = "center";
  g.fillText("VERMUTUNGEN", W / 2, H * 0.22);
  g.font = `700 ${W * 0.058}px ${HF}`;
  ASSUME.forEach((s, i) => {
    const a = 1 - (fade[i] || 0);
    if (a <= 0) return;
    const y = H * (0.42 + i * 0.17);
    g.fillStyle = `rgba(255,255,255,${0.92 * a})`;
    g.fillText(s, W / 2, y);
    const k = strike[i] || 0;
    if (k > 0) {
      const w = g.measureText(s).width;
      g.strokeStyle = `rgba(255,90,90,${a})`;
      g.lineWidth = W * 0.014;
      g.beginPath();
      g.moveTo(W / 2 - w / 2 - 6, y - W * 0.018);
      g.lineTo(W / 2 - w / 2 - 6 + (w + 12) * ease(k), y - W * 0.018);
      g.stroke();
    }
  });
}

// ---------- thought loops: tangled glowing rings around the head ----------
export function makeLoop(scene, color, seed) {
  const pts = [];
  const N = 400;
  for (let i = 0; i <= N; i++) {
    const u = (i / N) * Math.PI * 4;
    const r = 0.3 + 0.055 * Math.sin(2.5 * u + seed) + 0.02 * Math.sin(7 * u + seed * 2);
    pts.push(
      new THREE.Vector3(Math.cos(u) * r, 0.055 * Math.sin(3.5 * u + seed * 1.7), Math.sin(u) * r),
    );
  }
  const curve = new THREE.CatmullRomCurve3(pts, true);
  const geo = new THREE.TubeGeometry(curve, 900, 0.0055, 8, true);
  const mat = new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: true });
  const m = new THREE.Mesh(geo, mat);
  m.visible = false;
  m.userData.total = geo.index.count;
  m.userData.pts = curve.getSpacedPoints(300);
  scene.add(m);
  return m;
}
export function setLoopDraw(m, k) {
  const tot = m.userData.total;
  const n = Math.floor((tot * cl(k)) / 6) * 6;
  m.geometry.setDrawRange(0, n);
}
