// Phone screens for Cashing video #004 (overthinking): chat with keyboard. 360x780 coordinate space.
const cl = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const back = (x) => {
  x = cl(x);
  const c = 1.7;
  return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2);
};
const HF = "Montserrat, sans-serif";
function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}
function status(g) {
  g.fillStyle = "rgba(255,255,255,0.92)";
  g.font = `800 17px ${HF}`;
  g.textAlign = "left";
  g.fillText("23:47", 26, 30);
  g.fillRect(318, 18, 22, 11);
  g.fillRect(341, 21, 2, 5);
  for (let i = 0; i < 4; i++) g.fillRect(278 + i * 6, 26 - i * 3, 4, 4 + i * 3);
}
function wrap(g, txt, maxW) {
  const words = txt.split(" ");
  const lines = [];
  let cur = "";
  for (const w of words) {
    const tst = cur ? cur + " " + w : w;
    if (g.measureText(tst).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else cur = tst;
  }
  if (cur) lines.push(cur);
  return lines;
}

// keyboard layout (bottom row holds delete and send, inside the thumb's reach)
export const KB_Y0 = 428;
const ROWS = ["QWERTZUIOP", "ASDFGHJKL", "YXCVBNM"];
export const KEY_DEL = [177, 583];
export const KEY_SEND = [228, 583];
function keyboard(g, pressed) {
  g.fillStyle = "#1b1e27";
  g.fillRect(0, KB_Y0 - 8, 360, 780 - KB_Y0 + 8);
  g.font = `600 17px sans-serif`;
  g.textAlign = "center";
  ROWS.forEach((row, r) => {
    const n = row.length,
      kw = 31,
      gap = 4.4;
    const x0 = (360 - (n * kw + (n - 1) * gap)) / 2;
    for (let i = 0; i < n; i++) {
      const x = x0 + i * (kw + gap),
        y = KB_Y0 + r * 46;
      const on =
        pressed && Math.abs(pressed[0] - (x + kw / 2)) < 18 && Math.abs(pressed[1] - (y + 20)) < 23;
      g.fillStyle = on ? "#6b7286" : "#3a3f4e";
      rr(g, x, y, kw, 40, 6);
      g.fill();
      g.fillStyle = "#fff";
      g.fillText(row[i], x + kw / 2, y + 26);
    }
  });
  const by = KB_Y0 + 3 * 46;
  const keys = [
    [10, 50, "123", "#2c303c"],
    [64, 86, "", "#3a3f4e"],
    [154, 46, "del", "#2c303c"],
    [204, 48, "send", "#3d7be8"],
    [256, 94, "", "#3a3f4e"],
  ];
  for (const [x, w, lab, col] of keys) {
    const on =
      pressed && pressed[0] > x && pressed[0] < x + w && Math.abs(pressed[1] - (by + 20)) < 23;
    g.fillStyle = on ? "#6b7286" : col;
    rr(g, x, by, w, 40, 6);
    g.fill();
    g.fillStyle = "#fff";
    if (lab === "del") {
      const cx = x + w / 2,
        cy = by + 20;
      g.beginPath();
      g.moveTo(cx - 13, cy);
      g.lineTo(cx - 6, cy - 9);
      g.lineTo(cx + 12, cy - 9);
      g.lineTo(cx + 12, cy + 9);
      g.lineTo(cx - 6, cy + 9);
      g.closePath();
      g.fill();
      g.strokeStyle = "#2c303c";
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(cx - 1, cy - 4);
      g.lineTo(cx + 7, cy + 4);
      g.moveTo(cx + 7, cy - 4);
      g.lineTo(cx - 1, cy + 4);
      g.stroke();
    } else if (lab === "send") {
      const cx = x + w / 2,
        cy = by + 20;
      g.beginPath();
      g.moveTo(cx, cy - 11);
      g.lineTo(cx + 9, cy);
      g.lineTo(cx + 3, cy);
      g.lineTo(cx + 3, cy + 10);
      g.lineTo(cx - 3, cy + 10);
      g.lineTo(cx - 3, cy);
      g.lineTo(cx - 9, cy);
      g.closePath();
      g.fill();
    } else if (lab) {
      g.font = `600 15px sans-serif`;
      g.fillText(lab, x + w / 2, by + 26);
    }
  }
  g.textAlign = "left";
}

// st.kb: keyboard shown; st: { msgs: [[me, text, p]], typing: 0..1, input: string, caret: bool, pressed: [x,y]|null, t, hi: index of a message to highlight }
export function chat4(g, st) {
  g.fillStyle = "#0b0d12";
  g.fillRect(0, 0, 360, 780);
  // messages, stacked from the bottom of the message area upwards
  g.font = `600 ${st.big ? 23 : 18}px sans-serif`;
  const items = [];
  for (const [me, txt, p] of st.msgs) {
    if (p <= 0) continue;
    const lh = st.big ? 30 : 24;
    const lines = wrap(g, txt, st.big ? 236 : 214);
    const w = Math.max(...lines.map((l) => g.measureText(l).width)) + 32;
    items.push({ me, lines, w, h: 22 + lines.length * lh, p, lh });
  }
  const tp = st.typing || 0;
  const kb = st.kb !== false;
  const IY = kb ? 388 : 700; // input bar top
  // without keyboard the newest message sits mid-screen (above the burned-in caption); older ones scroll up under the header
  let y = kb ? IY - 6 : 440;
  if (tp > 0) y -= 52;
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i];
    it.y = y - it.h;
    y = it.y - 12;
  }
  // few messages without keyboard: the conversation starts under the header (like real chat apps)
  if (!kb && items.length) {
    const top = items[0].y,
      dy = 132 - top;
    if (dy < 0) for (const it of items) it.y += dy;
    st._typingY =
      (items.length ? items[items.length - 1].y + items[items.length - 1].h + 12 : 132) +
      (dy < 0 ? 0 : 0);
  }
  for (const it of items) {
    const x = it.me ? 340 - it.w : 20;
    const k = back(it.p);
    const ax = x + (it.me ? it.w : 0),
      ay = it.y + it.h;
    g.save();
    g.translate(ax, ay);
    g.scale(k, k);
    g.translate(-ax, -ay);
    g.fillStyle = it.me ? "#3d7be8" : "#262a36";
    rr(g, x, it.y, it.w, it.h, 20);
    g.fill();
    g.fillStyle = "#fff";
    it.lines.forEach((l, j) => g.fillText(l, x + 16, it.y + 8 + it.lh * 0.92 + j * it.lh));
    g.restore();
  }
  if (tp > 0) {
    const k = back(tp);
    g.save();
    const ty = st._typingY != null ? st._typingY : IY - 52;
    g.translate(20, ty + 36);
    g.scale(k, k);
    g.translate(-20, -(ty + 36));
    g.fillStyle = "#262a36";
    rr(g, 20, ty, 74, 38, 19);
    g.fill();
    for (let i = 0; i < 3; i++) {
      g.fillStyle = `rgba(255,255,255,${0.35 + 0.55 * Math.max(0, Math.sin(st.t * 9 - i * 0.9))})`;
      g.beginPath();
      g.arc(42 + i * 15, ty + 19, 5, 0, 7);
      g.fill();
    }
    g.restore();
  }
  // header on top of the scrolled messages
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
  g.fillStyle = st.typing > 0 ? "#3fbf8f" : "rgba(255,255,255,0.5)";
  g.font = `500 13px sans-serif`;
  g.fillText(st.typing > 0 ? "schreibt ..." : "online", 92, 94);
  // input field
  g.fillStyle = "#151821";
  g.fillRect(0, IY, 360, kb ? 40 : 80);
  g.fillStyle = "#262a36";
  rr(g, 14, IY + 3, 332, 34, 17);
  g.fill();
  g.font = `600 16px sans-serif`;
  if (st.input) {
    g.fillStyle = "#fff";
    let s = st.input;
    while (g.measureText(s).width > 300) s = s.slice(1);
    g.fillText(s, 30, IY + 26);
    if (st.caret) g.fillRect(31 + g.measureText(s).width, IY + 12, 2, 18);
  } else {
    g.fillStyle = "rgba(255,255,255,0.4)";
    g.fillText("Nachricht", 30, IY + 26);
    if (st.caret) {
      g.fillStyle = "#fff";
      g.fillRect(29, IY + 12, 2, 18);
    }
  }
  if (kb) keyboard(g, st.pressed);
}
