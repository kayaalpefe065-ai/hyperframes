// Phone screen UIs for Cashing videos (generic apps, no real logos). Drawn in a 360x780 coordinate space.
const cl = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const ease = (x) => {
  x = cl(x);
  return x * x * (3 - 2 * x);
};
const back = (x) => {
  x = cl(x);
  const c = 1.7;
  return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2);
};
const HF = "Montserrat, sans-serif";

export const APPS = [
  ["Kamera", "#5b6170", "cam"],
  ["Fotos", "#e8a23d", "flower"],
  ["Karten", "#3fa66b", "pin"],
  ["Wetter", "#3d8ee8", "sun"],
  ["Uhr", "#2b2d36", "clock"],
  ["Notizen", "#e8c53d", "lines"],
  ["Musik", "#e0455f", "note"],
  ["Mail", "#3d7be8", "mail"],
  ["Kalender", "#f0f0f4", "cal"],
  ["Rechner", "#3b3e48", "plus"],
  ["Podcasts", "#9b4fd6", "mic"],
  ["Lernen", "#2fb39a", "book"],
  ["Shop", "#ff8a3d", "bag"],
  ["Clips", "#ff3d7f", "play"],
  ["Feed", "#ff5a36", "heart"],
  ["Dateien", "#3d8ee8", "lines"],
  ["Fitness", "#3fbf5f", "heart"],
  ["Spiele", "#8f5cf0", "star"],
  ["Kontakte", "#8a8d98", "bubble"],
  ["Tipps", "#e8a23d", "sun"],
];
export const DISTRACT = [13, 14, 17]; // Clips, Feed, Spiele
export const CLIPS = 13;
const DOCK = [
  ["Telefon", "#3fbf5f", "phone"],
  ["Chat", "#3fbf8f", "bubble"],
  ["Browser", "#3d8ee8", "globe"],
  ["Einst.", "#8a8d98", "gear"],
];

function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}
function glyph(g, kind, cx, cy, s, col = "#fff") {
  g.save();
  g.translate(cx, cy);
  g.fillStyle = col;
  g.strokeStyle = col;
  g.lineWidth = s * 0.12;
  g.lineCap = "round";
  g.lineJoin = "round";
  const k = s / 2;
  switch (kind) {
    case "play":
      g.beginPath();
      g.moveTo(-k * 0.45, -k * 0.6);
      g.lineTo(k * 0.65, 0);
      g.lineTo(-k * 0.45, k * 0.6);
      g.closePath();
      g.fill();
      break;
    case "star": {
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5,
          r = i % 2 ? k * 0.32 : k * 0.75;
        g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      g.closePath();
      g.fill();
      break;
    }
    case "heart":
      g.beginPath();
      g.moveTo(0, k * 0.6);
      g.bezierCurveTo(-k * 1.1, -k * 0.1, -k * 0.5, -k * 0.85, 0, -k * 0.3);
      g.bezierCurveTo(k * 0.5, -k * 0.85, k * 1.1, -k * 0.1, 0, k * 0.6);
      g.fill();
      break;
    case "bag":
      rr(g, -k * 0.55, -k * 0.2, k * 1.1, k * 0.85, k * 0.12);
      g.fill();
      g.beginPath();
      g.arc(0, -k * 0.2, k * 0.3, Math.PI, 0);
      g.stroke();
      break;
    case "cam":
      rr(g, -k * 0.65, -k * 0.4, k * 1.3, k * 0.9, k * 0.15);
      g.fill();
      g.fillStyle = "#5b6170";
      g.beginPath();
      g.arc(0, k * 0.05, k * 0.28, 0, 7);
      g.fill();
      break;
    case "flower":
      for (let i = 0; i < 6; i++) {
        g.fillStyle = ["#ff5a5a", "#ffb13d", "#ffe14d", "#5fd36b", "#4da3ff", "#a36bff"][i];
        g.beginPath();
        g.ellipse(
          Math.cos((i * Math.PI) / 3) * k * 0.35,
          Math.sin((i * Math.PI) / 3) * k * 0.35,
          k * 0.3,
          k * 0.18,
          (i * Math.PI) / 3,
          0,
          7,
        );
        g.fill();
      }
      break;
    case "pin":
      g.beginPath();
      g.arc(0, -k * 0.2, k * 0.42, Math.PI, 0);
      g.lineTo(0, k * 0.7);
      g.closePath();
      g.fill();
      g.fillStyle = "#3fa66b";
      g.beginPath();
      g.arc(0, -k * 0.2, k * 0.16, 0, 7);
      g.fill();
      break;
    case "sun":
      g.beginPath();
      g.arc(0, 0, k * 0.35, 0, 7);
      g.fill();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        g.beginPath();
        g.moveTo(Math.cos(a) * k * 0.5, Math.sin(a) * k * 0.5);
        g.lineTo(Math.cos(a) * k * 0.72, Math.sin(a) * k * 0.72);
        g.stroke();
      }
      break;
    case "clock":
      g.beginPath();
      g.arc(0, 0, k * 0.65, 0, 7);
      g.fill();
      g.strokeStyle = "#2b2d36";
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(0, -k * 0.42);
      g.moveTo(0, 0);
      g.lineTo(k * 0.3, k * 0.1);
      g.stroke();
      break;
    case "lines":
      for (let i = 0; i < 3; i++) {
        g.beginPath();
        g.moveTo(-k * 0.5, -k * 0.35 + i * k * 0.35);
        g.lineTo(k * 0.5, -k * 0.35 + i * k * 0.35);
        g.stroke();
      }
      break;
    case "note":
      g.beginPath();
      g.arc(-k * 0.2, k * 0.35, k * 0.2, 0, 7);
      g.fill();
      g.beginPath();
      g.moveTo(-k * 0.02, k * 0.35);
      g.lineTo(-k * 0.02, -k * 0.55);
      g.lineTo(k * 0.45, -k * 0.4);
      g.stroke();
      break;
    case "mail":
      rr(g, -k * 0.65, -k * 0.42, k * 1.3, k * 0.84, k * 0.1);
      g.fill();
      g.strokeStyle = "#3d7be8";
      g.beginPath();
      g.moveTo(-k * 0.6, -k * 0.36);
      g.lineTo(0, k * 0.08);
      g.lineTo(k * 0.6, -k * 0.36);
      g.stroke();
      break;
    case "cal":
      g.fillStyle = "#e0455f";
      g.font = `800 ${k * 0.45}px ${HF}`;
      g.textAlign = "center";
      g.fillText("SA", 0, -k * 0.3);
      g.fillStyle = "#1b1c22";
      g.font = `800 ${k * 0.85}px ${HF}`;
      g.fillText("5", 0, k * 0.55);
      break;
    case "plus":
      g.beginPath();
      g.moveTo(-k * 0.45, 0);
      g.lineTo(k * 0.45, 0);
      g.moveTo(0, -k * 0.45);
      g.lineTo(0, k * 0.45);
      g.stroke();
      break;
    case "mic":
      rr(g, -k * 0.18, -k * 0.6, k * 0.36, k * 0.75, k * 0.18);
      g.fill();
      g.beginPath();
      g.arc(0, -k * 0.05, k * 0.38, 0.2, Math.PI - 0.2);
      g.stroke();
      break;
    case "book":
      rr(g, -k * 0.55, -k * 0.5, k * 1.1, k * 1.0, k * 0.08);
      g.fill();
      g.strokeStyle = "#2fb39a";
      g.beginPath();
      g.moveTo(0, -k * 0.45);
      g.lineTo(0, k * 0.45);
      g.stroke();
      break;
    case "phone":
      g.rotate(-0.6);
      rr(g, -k * 0.2, -k * 0.55, k * 0.4, k * 1.1, k * 0.15);
      g.fill();
      break;
    case "bubble":
      g.beginPath();
      g.ellipse(0, -k * 0.05, k * 0.62, k * 0.48, 0, 0, 7);
      g.fill();
      g.beginPath();
      g.moveTo(-k * 0.35, k * 0.25);
      g.lineTo(-k * 0.5, k * 0.6);
      g.lineTo(-k * 0.05, k * 0.38);
      g.fill();
      break;
    case "globe":
      g.beginPath();
      g.arc(0, 0, k * 0.6, 0, 7);
      g.stroke();
      g.beginPath();
      g.ellipse(0, 0, k * 0.25, k * 0.6, 0, 0, 7);
      g.moveTo(-k * 0.6, 0);
      g.lineTo(k * 0.6, 0);
      g.stroke();
      break;
    case "gear":
      for (let i = 0; i < 8; i++) {
        g.save();
        g.rotate((i * Math.PI) / 4);
        g.fillRect(-k * 0.12, -k * 0.7, k * 0.24, k * 0.3);
        g.restore();
      }
      g.beginPath();
      g.arc(0, 0, k * 0.48, 0, 7);
      g.fill();
      g.fillStyle = "#8a8d98";
      g.beginPath();
      g.arc(0, 0, k * 0.2, 0, 7);
      g.fill();
      break;
  }
  g.restore();
}
function icon(g, app, x, y, s, alpha = 1, label = true) {
  const [name, col, gl] = app;
  g.save();
  g.globalAlpha *= alpha;
  const gr = g.createLinearGradient(x, y, x, y + s);
  gr.addColorStop(0, col);
  gr.addColorStop(1, shade(col, -0.18));
  g.fillStyle = gr;
  rr(g, x, y, s, s, s * 0.24);
  g.fill();
  glyph(g, gl, x + s / 2, y + s / 2, s * 0.62, col === "#f0f0f4" ? "#1b1c22" : "#fff");
  if (label) {
    g.fillStyle = "rgba(255,255,255,0.92)";
    g.font = `600 12.5px sans-serif`;
    g.textAlign = "center";
    g.fillText(name, x + s / 2, y + s + 16);
  }
  g.restore();
}
function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(v + (k < 0 ? v * k : (255 - v) * k))));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
function status(g, dark = true) {
  g.fillStyle = dark ? "rgba(255,255,255,0.92)" : "#111";
  g.font = `800 17px ${HF}`;
  g.textAlign = "left";
  g.fillText("23:47", 26, 30);
  g.textAlign = "right";
  g.fillRect(318, 18, 22, 11);
  g.fillRect(341, 21, 2, 5);
  for (let i = 0; i < 4; i++) g.fillRect(278 + i * 6, 26 - i * 3, 4, 4 + i * 3);
}
function wallpaper(g, a = "#1d2550", b = "#3b1f4f") {
  const gr = g.createLinearGradient(0, 0, 360, 780);
  gr.addColorStop(0, a);
  gr.addColorStop(1, b);
  g.fillStyle = gr;
  g.fillRect(0, 0, 360, 780);
  g.fillStyle = "rgba(255,255,255,0.05)";
  g.beginPath();
  g.arc(300, 160, 150, 0, 7);
  g.fill();
  g.beginPath();
  g.arc(40, 620, 190, 0, 7);
  g.fill();
}
export const ICON_S = 62;
export function iconPos(i) {
  const c = i % 4,
    r = Math.floor(i / 4);
  return [29 + c * 80, 92 + r * 104];
}

// ---- home screen. opt.remove[i] 0..1 (shrinks away), opt.wiggle 0..1, opt.reflow 0..1, opt.t
export function home(g, opt = {}) {
  wallpaper(g);
  status(g);
  const rm = opt.remove || {};
  const kept = APPS.map((_, i) => i).filter((i) => !DISTRACT.includes(i));
  for (let i = 0; i < APPS.length; i++) {
    let [x, y] = iconPos(i);
    const r = rm[i] || 0;
    if (DISTRACT.includes(i) && opt.reflow >= 1) continue;
    if (!DISTRACT.includes(i) && opt.reflow > 0) {
      const [x2, y2] = iconPos(kept.indexOf(i));
      const u = ease(opt.reflow);
      x += (x2 - x) * u;
      y += (y2 - y) * u;
    }
    const s = ICON_S * (1 - ease(r));
    if (s < 1) continue;
    g.save();
    const w = opt.wiggle || 0;
    if (w > 0) {
      g.translate(x + ICON_S / 2, y + ICON_S / 2);
      g.rotate(w * 0.045 * Math.sin(opt.t * 26 + i * 1.7));
      g.translate(-x - ICON_S / 2, -y - ICON_S / 2);
    }
    const o = (ICON_S - s) / 2;
    icon(g, APPS[i], x + o, y + o, s, 1 - ease(r) * 0.5, r < 0.3);
    if (w > 0.3 && DISTRACT.includes(i) && r < 0.2) {
      g.fillStyle = "rgba(240,240,245,0.95)";
      g.beginPath();
      g.arc(x + 3, y + 3, 11, 0, 7);
      g.fill();
      g.fillStyle = "#222";
      g.fillRect(x - 3, y + 1.5, 12, 3);
    }
    g.restore();
  }
  // dock
  g.fillStyle = "rgba(255,255,255,0.14)";
  rr(g, 14, 672, 332, 92, 30);
  g.fill();
  DOCK.forEach((a, i) => icon(g, a, 29 + i * 80, 687, ICON_S, 1, false));
  if (opt.wiggle > 0.3) {
    g.fillStyle = "rgba(255,255,255,0.9)";
    rr(g, 262, 40, 78, 30, 15);
    g.fill();
    g.fillStyle = "#222";
    g.font = `800 14px ${HF}`;
    g.textAlign = "center";
    g.fillText("Fertig", 301, 60);
  }
}

// ---- short-video feed (generic "Clips" app). off = scroll offset in px, style per video index
const VID = [
  ["#ff3d7f", "#4a1a6b", "blob"],
  ["#36c5f0", "#123a6b", "rings"],
  ["#ffb13d", "#6b2a12", "stripes"],
  ["#5fd36b", "#0f4a3a", "stars"],
  ["#a36bff", "#2a1a6b", "blob"],
  ["#ff6a3d", "#5a1030", "rings"],
];
function video(g, i, y, t, kind) {
  const [a, b, k0] = VID[((i % VID.length) + VID.length) % VID.length];
  const k = kind || k0;
  g.save();
  g.beginPath();
  g.rect(0, y, 360, 780);
  g.clip();
  const gr = g.createLinearGradient(0, y, 0, y + 780);
  gr.addColorStop(0, a);
  gr.addColorStop(1, b);
  g.fillStyle = gr;
  g.fillRect(0, y, 360, 780);
  const cx = 180,
    cy = y + 360;
  if (k === "blob" || k === "funny") {
    const bounce = Math.abs(Math.sin(t * (k === "funny" ? 5 : 2.4)));
    const sq = k === "funny" ? 1 + 0.25 * (1 - bounce) : 1;
    const by = cy + 40 - bounce * (k === "funny" ? 140 : 50);
    g.fillStyle = "rgba(0,0,0,0.2)";
    g.beginPath();
    g.ellipse(cx, cy + 150, 80 * (0.6 + 0.4 * (1 - bounce)), 14, 0, 0, 7);
    g.fill();
    g.fillStyle = k === "funny" ? "#ffd84d" : "rgba(255,255,255,0.88)";
    g.beginPath();
    g.ellipse(cx, by, 90 * sq, 90 / sq, 0, 0, 7);
    g.fill();
    g.fillStyle = "#1b1c22";
    for (const s of [-1, 1]) {
      g.beginPath();
      g.ellipse(cx + s * 30, by - 15, 11, k === "funny" ? 4 + 9 * bounce : 14, 0, 0, 7);
      g.fill();
    }
    g.beginPath();
    g.arc(cx, by + 18, 34, 0.15, Math.PI - 0.15);
    g.lineWidth = 7;
    g.strokeStyle = "#1b1c22";
    g.stroke();
    if (k === "funny") {
      g.fillStyle = "#fff";
      g.font = `900 46px ${HF}`;
      g.textAlign = "center";
      g.save();
      g.translate(cx + 95, y + 190);
      g.rotate(0.25 + 0.06 * Math.sin(t * 9));
      g.fillText("HAHA", 0, 0);
      g.restore();
    }
  } else if (k === "rings") {
    for (let r = 0; r < 6; r++) {
      g.strokeStyle = `rgba(255,255,255,${0.5 - r * 0.07})`;
      g.lineWidth = 10;
      g.beginPath();
      g.arc(cx, cy, 30 + r * 34 + ((t * 40) % 34), 0, 7);
      g.stroke();
    }
  } else if (k === "stripes") {
    g.fillStyle = "rgba(255,255,255,0.22)";
    for (let s = -8; s < 12; s++) {
      g.save();
      g.translate(((t * 60) % 60) + s * 60, y);
      g.rotate(0.5);
      g.fillRect(0, -200, 26, 1400);
      g.restore();
    }
  } else if (k === "stars" || k === "new") {
    for (let s = 0; s < 9; s++) {
      const a = s * 2.4 + t * 0.8;
      const r = 40 + ((s * 37) % 120);
      g.save();
      g.translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.9);
      g.rotate(t * 2 + s);
      glyph(g, "star", 0, 0, 30 + (s % 3) * 16, "rgba(255,255,255,0.85)");
      g.restore();
    }
    if (k === "new") {
      const p = back(cl((t % 100) * 3));
      g.save();
      g.translate(cx, cy);
      g.scale(p, p);
      g.fillStyle = "#ffd84d";
      rr(g, -95, -48, 190, 96, 26);
      g.fill();
      g.fillStyle = "#1b1c22";
      g.font = `900 58px ${HF}`;
      g.textAlign = "center";
      g.fillText("NEU", 0, 21);
      g.restore();
    }
  }
  // right action rail + caption
  g.fillStyle = "rgba(255,255,255,0.95)";
  g.beginPath();
  g.arc(320, y + 395, 21, 0, 7);
  g.fill();
  glyph(g, "heart", 320, y + 470, 40, "rgba(255,255,255,0.95)");
  g.font = `800 12px ${HF}`;
  g.textAlign = "center";
  g.fillText(`${12 + ((i * 7) % 80)},${(i * 3) % 10}K`, 320, y + 503);
  glyph(g, "bubble", 320, y + 545, 38, "rgba(255,255,255,0.95)");
  g.fillText(`${200 + ((i * 53) % 700)}`, 320, y + 578);
  g.textAlign = "left";
  g.font = `800 17px ${HF}`;
  g.fillText(`@clip_${((i * 37) % 900) + 100}`, 18, y + 680);
  g.fillStyle = "rgba(255,255,255,0.78)";
  g.fillRect(18, y + 694, 210, 9);
  g.fillRect(18, y + 710, 150, 9);
  g.restore();
}
export function feed(g, off, t, kinds = {}) {
  g.fillStyle = "#000";
  g.fillRect(0, 0, 360, 780);
  const first = Math.floor(off / 780);
  for (let i = first; i <= first + 1; i++) video(g, i, i * 780 - off, t, kinds[i]);
  // top tabs
  g.fillStyle = "rgba(255,255,255,0.6)";
  g.font = `800 16px ${HF}`;
  g.textAlign = "center";
  g.fillText("Folge ich", 130, 66);
  g.fillStyle = "#fff";
  g.fillText("Für dich", 232, 66);
  g.fillRect(212, 74, 40, 3);
  // bottom bar
  g.fillStyle = "rgba(0,0,0,0.85)";
  g.fillRect(0, 734, 360, 46);
  g.fillStyle = "rgba(255,255,255,0.9)";
  for (let i = 0; i < 5; i++) {
    if (i === 2) {
      rr(g, 158, 744, 44, 28, 8);
      g.fill();
    } else g.fillRect(40 + i * 70, 752, 18, 14);
  }
  status(g);
}

// zoom an app window between its icon rect (u=0) and full screen (u=1)
export function appZoom(g, u, drawApp, iconIdx = 13) {
  const [ix, iy] = iconPos(iconIdx);
  const k = ease(u);
  const x = ix * (1 - k),
    y = iy * (1 - k),
    w = ICON_S + (360 - ICON_S) * k,
    h = ICON_S + (780 - ICON_S) * k;
  g.save();
  rr(g, x, y, w, h, 16 + (1 - k) * 0);
  g.clip();
  g.translate(x, y);
  g.scale(w / 360, h / 780);
  drawApp(g);
  g.restore();
  if (k < 0.5) {
    g.globalAlpha = 1 - k * 2;
    icon(g, APPS[iconIdx], x, y, w, 1, false);
    g.globalAlpha = 1;
  }
}

// notification banners stacked from the top; n[i] = 0..1 slide-in progress
const NOTES = [
  ["Chat", "#3fbf8f", "bubble", "Lena", "Bist du noch wach?"],
  ["Clips", "#ff3d7f", "play", "Clips", "12 neue Videos für dich"],
  ["Spiele", "#8f5cf0", "star", "Spiele", "Deine Belohnung wartet!"],
  ["Shop", "#ff8a3d", "bag", "Shop", "Nur heute: -50 %"],
];
export function banners(g, prog) {
  prog.forEach((p, i) => {
    if (p <= 0) return;
    const k = back(p);
    const y = 46 + i * 86 - (1 - k) * 120;
    g.save();
    g.globalAlpha = cl(p * 3);
    g.fillStyle = "rgba(246,246,250,0.96)";
    rr(g, 10, y, 340, 76, 20);
    g.fill();
    const [, col, gl, title, txt] = NOTES[i];
    g.fillStyle = col;
    rr(g, 22, y + 16, 44, 44, 11);
    g.fill();
    glyph(g, gl, 44, y + 38, 26);
    g.fillStyle = "#111";
    g.font = `800 16px ${HF}`;
    g.textAlign = "left";
    g.fillText(title, 78, y + 33);
    g.fillStyle = "#666";
    g.font = `600 12px sans-serif`;
    g.textAlign = "right";
    g.fillText("jetzt", 338, y + 31);
    g.fillStyle = "#222";
    g.font = `500 15px sans-serif`;
    g.textAlign = "left";
    g.fillText(txt, 78, y + 55);
    g.restore();
  });
}

// settings: notifications per app; off[i] = 0..1 toggle progress
export const SET_ROWS = [
  ["Clips", "#ff3d7f", "play"],
  ["Spiele", "#8f5cf0", "star"],
  ["Shop", "#ff8a3d", "bag"],
  ["Feed", "#ff5a36", "heart"],
  ["Kalender", "#f0f0f4", "cal"],
];
export const SET_Y0 = 405,
  SET_DY = 63,
  SET_SX = 200;
export function settings(g, off) {
  g.fillStyle = "#0d0f16";
  g.fillRect(0, 0, 360, 780);
  status(g);
  g.fillStyle = "#fff";
  g.font = `900 33px ${HF}`;
  g.textAlign = "left";
  g.fillText("Mitteilungen", 22, 250);
  g.fillStyle = "rgba(255,255,255,0.55)";
  g.font = `500 15px sans-serif`;
  g.fillText("Welche Apps dürfen dich stören?", 22, 284);
  g.fillStyle = "#171a24";
  rr(g, 12, SET_Y0 - 40, 336, SET_ROWS.length * SET_DY + 8, 20);
  g.fill();
  SET_ROWS.forEach(([name, col, gl], i) => {
    const y = SET_Y0 + i * SET_DY;
    g.fillStyle = col;
    rr(g, 26, y - 23, 40, 40, 10);
    g.fill();
    glyph(g, gl, 46, y - 3, 25, col === "#f0f0f4" ? "#1b1c22" : "#fff");
    g.fillStyle = "#fff";
    g.font = `800 18px ${HF}`;
    g.textAlign = "left";
    g.fillText(name, 80, y + 4);
    g.fillStyle = (off[i] || 0) > 0.5 ? "rgba(255,255,255,0.35)" : "rgba(130,230,150,0.9)";
    g.font = `800 14px ${HF}`;
    g.fillText((off[i] || 0) > 0.5 ? "AUS" : "AN", 282, y + 4);
    const k = ease(off[i] || 0);
    const on = 1 - k;
    g.fillStyle = `rgb(${Math.round(52 + (70 - 52) * k)},${Math.round(199 + (74 - 199) * k)},${Math.round(89 + (88 - 89) * k)})`;
    rr(g, SET_SX, y - 20, 66, 36, 18);
    g.fill();
    g.fillStyle = "#fff";
    g.beginPath();
    g.arc(SET_SX + 18 + 30 * on, y - 2, 15, 0, 7);
    g.fill();
    if (i < SET_ROWS.length - 1) {
      g.fillStyle = "rgba(255,255,255,0.08)";
      g.fillRect(80, y + 29, 254, 1);
    }
  });
}
export function toggleUV(i) {
  return [(SET_SX + 33) / 360, 1 - (SET_Y0 + i * SET_DY - 2) / 780];
}

// chat conversation; n = number of shown bubbles (fractional = pop-in)
export function chat(g, n, t) {
  g.fillStyle = "#0b0d12";
  g.fillRect(0, 0, 360, 780);
  g.fillStyle = "#151821";
  g.fillRect(0, 0, 360, 110);
  status(g);
  g.fillStyle = "#e85d9a";
  g.beginPath();
  g.arc(60, 76, 20, 0, 7);
  g.fill();
  g.fillStyle = "#fff";
  g.font = `900 18px ${HF}`;
  g.textAlign = "center";
  g.fillText("L", 60, 83);
  g.textAlign = "left";
  g.font = `800 20px ${HF}`;
  g.fillText("Lena", 92, 74);
  g.fillStyle = "#3fbf8f";
  g.font = `500 13px sans-serif`;
  g.fillText("online", 92, 94);
  const B = [
    [0, "Bist du noch wach?"],
    [1, "Jaa, wieso?"],
    [0, "Du MUSST dir das"],
    [0, "Video ansehen!!"],
  ];
  let y = 170;
  B.forEach(([me, txt], i) => {
    const p = cl(n - i);
    if (p <= 0) return;
    g.save();
    g.font = `600 19px sans-serif`;
    const w = g.measureText(txt).width + 34;
    const x = me ? 340 - w : 20;
    const k = back(p);
    g.translate(x + (me ? w : 0), y + 22);
    g.scale(k, k);
    g.translate(-(x + (me ? w : 0)), -(y + 22));
    g.fillStyle = me ? "#3d7be8" : "#262a36";
    rr(g, x, y, w, 46, 20);
    g.fill();
    g.fillStyle = "#fff";
    g.fillText(txt, x + 17, y + 30);
    g.restore();
    y += 58;
  });
  if (n > B.length - 0.2) {
    g.fillStyle = "#262a36";
    rr(g, 20, y, 74, 40, 20);
    g.fill();
    for (let i = 0; i < 3; i++) {
      g.fillStyle = `rgba(255,255,255,${0.4 + 0.5 * Math.max(0, Math.sin(t * 8 - i))})`;
      g.beginPath();
      g.arc(42 + i * 15, y + 20, 5, 0, 7);
      g.fill();
    }
  }
  g.fillStyle = "#151821";
  g.fillRect(0, 700, 360, 80);
  g.fillStyle = "#262a36";
  rr(g, 16, 714, 280, 42, 21);
  g.fill();
  g.fillStyle = "rgba(255,255,255,0.4)";
  g.font = `500 15px sans-serif`;
  g.fillText("Nachricht", 34, 740);
}

// lock screen with the "why?" prompt; card 0..1, pick 0..1 (highlight chip 1)
export const CHIPS = ["Langeweile", "Gewohnheit", "Etwas Wichtiges"];
export const CHIP_Y = [470, 528, 586];
export function lock(g, card, pick) {
  wallpaper(g, "#121a3a", "#2a1440");
  status(g);
  g.fillStyle = "rgba(255,255,255,0.85)";
  g.font = `700 17px sans-serif`;
  g.textAlign = "center";
  g.fillText("Samstag, 5. Dezember", 180, 108);
  g.fillStyle = "#fff";
  g.font = `900 88px ${HF}`;
  g.fillText("23:47", 180, 196);
  if (card > 0) {
    const k = back(card);
    g.save();
    g.globalAlpha = cl(card * 2.5);
    g.translate(180, 470);
    g.scale(0.85 + 0.15 * k, 0.85 + 0.15 * k);
    g.translate(-180, -470);
    g.fillStyle = "rgba(255,255,255,0.13)";
    rr(g, 18, 262, 324, 368, 28);
    g.fill();
    g.fillStyle = "#ffd84d";
    g.beginPath();
    g.arc(180, 310, 24, 0, 7);
    g.fill();
    g.fillStyle = "#1b1c22";
    g.font = `900 30px ${HF}`;
    g.fillText("?", 180, 321);
    g.fillStyle = "#fff";
    g.font = `900 25px ${HF}`;
    g.fillText("Warum willst du", 180, 372);
    g.fillText("dein Handy gerade", 180, 402);
    g.fillText("benutzen?", 180, 432);
    CHIPS.forEach((c, i) => {
      const hi = i === 1 ? ease(pick) : 0;
      g.fillStyle = hi > 0 ? `rgba(255,216,77,${0.18 + 0.82 * hi})` : "rgba(255,255,255,0.18)";
      rr(g, 52, CHIP_Y[i] - 20, 256, 44, 22);
      g.fill();
      g.fillStyle = hi > 0.5 ? "#1b1c22" : "#fff";
      g.font = `800 18px ${HF}`;
      g.fillText(c, 180, CHIP_Y[i] + 8);
    });
    g.restore();
  }
  g.fillStyle = "rgba(255,255,255,0.7)";
  g.font = `600 14px sans-serif`;
  g.fillText("Zum Entsperren nach oben wischen", 180, 742);
  g.fillRect(130, 760, 100, 5);
}
