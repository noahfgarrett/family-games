import { W, H, S, maps } from "./game.js";
import { tone } from "./audio.js";
const colors = [
  "#1466ed",
  "#ea3626",
  "#23a754",
  "#ffbc00",
  "#9746d5",
  "#ef7610",
  "#00b1b8",
  "#eb5096",
  "#4b5664",
  "#be1f24",
  "#018592",
  "#875248",
  "#a1388a",
  "#66851d",
  "#ce5426",
  "#535275",
  "#4a566b",
];
const wood = new Image();
wood.src = "./art/maple.webp";
function rect(c, x, y, w, h, r, fill, stroke, lw = 1) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = fill;
  c.fill();
  if (stroke) {
    c.lineWidth = lw;
    c.strokeStyle = stroke;
    c.stroke();
  }
}
function circle(c, x, y, r, col) {
  c.fillStyle = col;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}
function grad(c, y, h, ...stops) {
  const g = c.createLinearGradient(0, y, 0, y + h);
  stops.forEach((col, i) => g.addColorStop(i / (stops.length - 1), col));
  return g;
}
function backdrop(canvas, map) {
  const c = canvas.getContext("2d");
  c.setTransform(2, 0, 0, 2, 0, 0);
  rect(c, 0, 0, W, H, 0, "#facf95");
  if (wood.naturalWidth) c.drawImage(wood, 0, 0, W, H);
  rect(c, 0, 0, W, H, 0, "#fff4dd4a");
  for (let i = 0; i < 6; i++) {
    rect(c, 0, 96 * i, W, 1, 0, "#8c4a1233");
    rect(c, 0, 96 * i + 1, W, 1, 0, "#ffffff65");
  }
  c.save();
  c.shadowColor = "#592b0bbe";
  c.shadowBlur = 22;
  c.lineWidth = 20;
  c.strokeStyle = "#50301e";
  c.strokeRect(-9, -9, W + 18, H + 18);
  c.restore();
  for (const { x, y } of map.blocks) {
    c.save();
    c.shadowColor = "#55240e88";
    c.shadowBlur = 17;
    c.shadowOffsetX = 9;
    c.shadowOffsetY = 15;
    rect(c, x + 2, y + 2, 62, 62, 5, "#674124");
    c.restore();
  }
  for (const { x, y } of map.blocks) {
    const dark = (x / S + y / S) % 3 === 0;
    rect(
      c,
      x + 1,
      y + 1,
      62,
      63,
      5,
      grad(c, y, 65, "#955129", "#542d1b", "#81431d"),
      "#522a19",
    );
    rect(
      c,
      x + 1,
      y - 6,
      62,
      61,
      6,
      dark ? "#9c6543" : "#efc28a",
      "#673318",
      1.6,
    );
    c.save();
    c.clip();
    if (wood.naturalWidth) {
      c.globalAlpha = 0.46;
      c.globalCompositeOperation = "multiply";
      c.drawImage(wood, x * 0.65, y * 0.6, 150, 130, x, y - 6, 64, 64);
    }
    c.restore();
    rect(
      c,
      x + 3,
      y - 4,
      58,
      57,
      5,
      grad(c, y, 52, "#fff8", "#fff1", "#511c0015"),
      "#fff6",
      1.5,
    );
    rect(c, x + 5, y - 3, 54, 2, 1, "#fff5");
  }
}
function tank(c, t, x, y) {
  const col = colors[t.color];
  c.save();
  c.translate(x, y);
  c.save();
  c.rotate(t.body);
  for (const a of [-19, 10]) {
    rect(c, -22, a, 44, 10, 3, "#272529", "#1c1513", 1.5);
    for (let i = -20; i <= 19; i += 5)
      rect(
        c,
        i,
        a + 0.5,
        3,
        9,
        1,
        grad(c, a, 9, "#393939", "#75706a", "#383533"),
      );
  }
  rect(c, -21, -13, 42, 26, 4, col, "#1d2430", 1.7);
  rect(c, -20, -13, 40, 26, 4, grad(c, -13, 26, "#fff9", "#0001", "#0006"));
  for (const a of [-12, 8]) {
    rect(c, 16, a, 4, 5, 1, "#fff6bf");
    rect(c, -21, a, 3, 5, 1, "#dc3817");
  }
  c.restore();
  c.rotate(t.angle);
  rect(c, 8, -4.5, 26, 10, 2, col, "#172331", 1.5);
  rect(c, 9, -4, 25, 9, 1, grad(c, -4, 9, "#fff1", "#fff9", "#0001", "#0007"));
  rect(c, 30, -6, 7, 12, 1.5, col, "#22252b", 1.5);
  rect(
    c,
    31,
    -5,
    5,
    10,
    1,
    grad(c, -6, 12, "#fff2", "#fff9", "#0001", "#0007"),
  );
  rect(c, -15, -13, 30, 28, 7, col, "#122035", 1.5);
  rect(
    c,
    -14,
    -12,
    28,
    26,
    6,
    grad(c, -12, 26, "#fff8", "#fff0", "#0002", "#0006"),
  );
  rect(c, -13, -11, 26, 22, 5, col, "#ffffff8c");
  for (const a of [-5, 1]) rect(c, a, -11, 3.4, 22, 0.5, "#fffff4e0");
  c.restore();
}
export function renderer(canvas, s, me, host) {
  const c = canvas.getContext("2d", { alpha: false });
  c.scale(2, 2);
  const base = document.createElement("canvas");
  base.width = W * 2;
  base.height = H * 2;
  backdrop(base, maps[s.map]);
  if (!wood.complete)
    wood.addEventListener("load", () => backdrop(base, maps[s.map]), {
      once: true,
    });
  let bits = [],
    trails = [],
    shots = new Map();
  const positions = s.tanks.map((t) => ({ ...t, tx: t.x, ty: t.y }));
  function effects(events) {
    for (const [kind, x, y, angle] of events) {
      tone(kind);
      const n = { boom: 24, fire: 4, ping: 4, hit: 10 }[kind];
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2,
          v = 30 + Math.random() * 160;
        const life =
          (kind === "boom" ? 0.54 : kind === "fire" ? 0.12 : 0.24) *
          (0.6 + 0.4 * Math.random());
        const start = kind === "fire" ? 36 : 0;
        bits.push({
          x: x + start * Math.cos(angle || 0),
          y: y + start * Math.sin(angle || 0),
          dx: Math.cos(a) * v,
          dy: Math.sin(a) * v,
          life,
          max: life,
          size: kind === "boom" ? 17 : 7,
          col: ["#fffac1", "#ff9b11", "#fff", "#f35917"][i % 4],
        });
      }
    }
  }
  function paint(dt) {
    const ease = host ? 1 : 1 - Math.exp(-dt * 32);
    c.drawImage(base, 0, 0, W, H);
    trails = trails.filter((b) => (b.life -= dt) > 0);
    for (const b of trails) {
      c.save();
      c.translate(b.x, b.y);
      c.rotate(b.body);
      c.globalAlpha = (0.28 * b.life) / 3;
      for (const j of [-18, 10]) rect(c, -1, j, 4, 9, 1, "#78442c");
      c.restore();
    }
    s.tanks.forEach((t, i) => {
      const p = positions[i];
      p.x += (t.x - p.x) * ease;
      p.y += (t.y - p.y) * ease;
      const { x, y } = p;
      if (!t.hp) {
        circle(c, x, y, 17, "#5d351737");
        return;
      }
      if (Math.hypot(x - p.tx, y - p.ty) > 8) {
        trails.push({ x, y, body: t.body, life: 3 });
        p.tx = x;
        p.ty = y;
      }
      if (t === me) {
        c.save();
        c.translate(x, y);
        c.rotate(t.angle);
        for (let j = 0; j < 4; j++) circle(c, 47 + j * 13, 0, 2.4, "#fff9");
        c.restore();
        circle(c, x, y, 29, "#ffffff4a");
        c.lineWidth = 2.8;
        c.strokeStyle = "#fff";
        c.stroke();
      }
      c.save();
      c.translate(x + 3, y + 5);
      c.rotate(t.body);
      c.shadowColor = "#3c1907aa";
      c.shadowBlur = 9;
      rect(c, -21, -19, 44, 40, 6, "#4725068c");
      c.restore();
      tank(c, t, x, y);
    });
    const next = new Map();
    for (const b of s.shots) {
      const prev = shots.get(b.id) || b;
      const x = prev.x + (b.x - prev.x) * ease,
        y = prev.y + (b.y - prev.y) * ease;
      next.set(b.id, { x, y });
      circle(c, x + 2, y + 4, 6, "#54230c66");
      circle(c, x, y, 7, "#192231");
      circle(c, x, y, 5.7, colors[b.color]);
      circle(c, x - 1.4, y - 1.8, 2.5, "#ffffea");
    }
    shots = next;
    for (const p of bits) {
      p.life -= dt;
      p.x += p.dx * dt;
      p.y += p.dy * dt;
      if (p.life <= 0) continue;
      circle(c, p.x, p.y, (p.size * p.life) / p.max, p.col);
    }
    bits = bits.filter((p) => p.life > 0);
    s.tanks.forEach((t, i) => {
      if (!t.hp) return;
      const p = positions[i],
        self = t === me;
      const name = self ? "YOU" : t.cpu ? "CPU" : t.name;
      c.font = "bold 14px Inter, sans-serif";
      const width = Math.max(42, Math.min(106, c.measureText(name).width + 14));
      const x = Math.max(width / 2 + 3, Math.min(W - width / 2 - 3, p.x)),
        y = p.y < 58 ? p.y + 41 : p.y - 41;
      c.textAlign = "center";
      rect(
        c,
        x - width / 2,
        y - 11,
        width,
        22,
        7,
        self ? "#0b61d8" : t.cpu ? "#902721" : "#192839",
        self ? "white" : "#fff8",
        1.5,
      );
      c.fillStyle = "#fff";
      c.fillText(name, x, y + 3, width - 8);
      for (let j = 0; j < t.hp; j++)
        rect(
          c,
          x - 15 + 10.5 * j,
          y + 6,
          9,
          3,
          1,
          j === 0 && t.hp === 1 ? "#ffbe71" : "#5af6ad",
        );
    });
  }
  return { effects, paint };
}
