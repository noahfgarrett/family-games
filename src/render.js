import { S, advanceShell } from "./game.js";
import { tone } from "./audio.js";
import { scene3D, colors, VWidth, VHeight, arenaView, tilt } from "./scene.js";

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
  const { width: W, height: H } = map;
  const c = canvas.getContext("2d");
  c.setTransform(2, 0, 0, 2, 0, 0);
  rect(c, 0, 0, W, H, 0, "#facf95");
  if (wood.naturalWidth) c.drawImage(wood, 0, 0, W, H);
  rect(c, 0, 0, W, H, 0, "#fff4dd4a");
  for (let i = 0; i * 96 < H; i++) {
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
      c.drawImage(
        wood,
        (x / W) * (wood.naturalWidth - 150),
        (y / H) * (wood.naturalHeight - 130),
        150,
        130,
        x,
        y - 6,
        64,
        64,
      );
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
  const { width: W, height: H } = s.arena;
  const { toX, toY, point, scale } = arenaView(s.arena);
  const world = scene3D(canvas, s, me, wood);
  const overlay = canvas.nextElementSibling;
  let base;
  if (!world) {
    canvas.hidden = true;
    canvas.style.display = "none";
    base = document.createElement("canvas");
    base.width = W * 2;
    base.height = H * 2;
    backdrop(base, s.arena);
  }
  const c = overlay.getContext("2d");
  overlay.width = VWidth * 1.5;
  overlay.height = VHeight * 1.5;
  c.scale(1.5, 1.5);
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
    c.clearRect(0, 0, VWidth, VHeight);
    trails = trails.filter((b) => (b.life -= dt) > 0);
    s.tanks.forEach((t, i) => {
      const p = positions[i];
      p.x += (t.x - p.x) * ease;
      p.y += (t.y - p.y) * ease;
      const { x, y } = p;
      if (!t.hp) return;
      if (Math.hypot(x - p.tx, y - p.ty) > 8) {
        trails.push({ x, y, body: t.body, life: 3 });
        p.tx = x;
        p.ty = y;
      }
    });
    const next = new Map();
    for (const b of s.shots) {
      const prev = shots.get(b.id) || b;
      const x = prev.x + (b.x - prev.x) * ease,
        y = prev.y + (b.y - prev.y) * ease;
      next.set(b.id, { x, y });
      if (prev !== b) {
        const tail = prev.tail || [];
        tail.unshift({ x: prev.x, y: prev.y });
        if (tail.length > 14) tail.pop();
        next.get(b.id).tail = tail;
      }
    }
    shots = next;
    if (world) world.render(positions, trails, shots);
    else {
      c.save();
      c.translate(toX(0), toY(0));
      c.scale(1 / scale, Math.cos(tilt) / scale);
      c.drawImage(base, 0, 0, W, H);
      s.tanks.forEach((t, i) => {
        if (t.hp) tank(c, t, positions[i].x, positions[i].y);
      });
      for (const b of s.shots) {
        circle(c, b.x, b.y, 8, colors[b.color]);
      }
      c.restore();
    }
    for (const [id, p] of shots) {
      for (let i = 1; i < (p.tail?.length || 0); i += 2) {
        const q = p.tail[i];
        circle(c, toX(q.x), toY(q.y), 5 - i * 0.25, "#ffffff99");
      }
    }
    if (me.hp) {
      const a = me.angle;
      const p = positions[s.tanks.indexOf(me)];
      const guide = {
        x: p.x,
        y: p.y,
        vx: 430 * Math.cos(a),
        vy: 430 * Math.sin(a),
        bounce: 2,
      };
      let cursor = null;
      for (let i = 0; i < 56; i++) {
        advanceShell(guide, s.arena, 1 / 60);
        if (guide.bounce < 2 && !cursor) cursor = { ...guide };
        if (guide.bounce < 0) break;
        if (i > 4 && i % 3 === 0) {
          circle(
            c,
            toX(guide.x),
            toY(guide.y),
            guide.bounce === 2 ? 3.8 : 2.9,
            "#0f244b88",
          );
          circle(
            c,
            toX(guide.x),
            toY(guide.y),
            guide.bounce === 2 ? 2.6 : 1.9,
            guide.bounce === 2 ? "#fff" : "#ffcd64",
          );
        }
      }
      const tx = toX((cursor || guide).x),
        ty = toY((cursor || guide).y);
      c.strokeStyle = "#143460";
      c.lineWidth = 4;
      c.beginPath();
      c.arc(tx, ty, 12, 0, Math.PI * 2);
      c.stroke();
      c.strokeStyle = "white";
      c.lineWidth = 2;
      c.stroke();
      for (let i = 0; i < 4; i++) {
        c.save();
        c.translate(tx, ty);
        c.rotate((i * Math.PI) / 2);
        rect(c, 7, -2, 13, 4, 2, "#fff", "#143460", 1.4);
        c.restore();
      }
    }
    for (const p of bits) {
      p.life -= dt;
      p.x += p.dx * dt;
      p.y += p.dy * dt;
      if (p.life <= 0) continue;
      circle(c, toX(p.x), toY(p.y), (p.size * p.life) / p.max, p.col);
    }
    bits = bits.filter((p) => p.life > 0);
    s.tanks.forEach((t, i) => {
      if (!t.hp) return;
      const p = positions[i],
        self = t === me;
      if (t.cpu) {
        const cx = toX(p.x),
          cy = toY(p.y) + 32 / scale;
        rect(c, cx - 21, cy - 1, 42, 7, 3, "#48372d99");
        for (let j = 0; j < t.hp; j++)
          rect(c, cx - 19 + j * 13, cy, 12, 5, 2, "#ff563b");
        return;
      }
      const name = self ? "YOU" : t.name;
      c.font = "bold 17px Inter, sans-serif";
      const width = Math.max(56, Math.min(128, c.measureText(name).width + 14));
      const x = Math.max(width / 2, Math.min(VWidth - width / 2, toX(p.x))),
        y = toY(p.y) + (p.y < 60 ? 46 : -48) / scale;
      c.textAlign = "center";
      rect(
        c,
        x - width / 2,
        y - 13,
        width,
        26,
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
  return { effects, paint, point, dispose: () => world?.dispose() };
}
