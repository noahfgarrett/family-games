export const W = 960,
  H = 576,
  S = 64;
export const maps = [
  {
    name: "Block Fort",
    rows: [
      "...............",
      "...##.....##...",
      ".#.....#.....#.",
      ".....#...#.....",
      "..##.#...#.##..",
      ".....#...#.....",
      ".#.....#.....#.",
      "...##.....##...",
      "...............",
    ],
  },
  {
    name: "Switchback",
    rows: [
      "...............",
      "..#....#....#..",
      "..#.##...##.#..",
      ".......#.......",
      "....#..#..#....",
      ".......#.......",
      "..#.##...##.#..",
      "..#....#....#..",
      "...............",
    ],
  },
  {
    name: "Crossroads",
    rows: [
      "...............",
      ".....#...#.....",
      "..##.#...#.##..",
      "...#.......#...",
      ".......#.......",
      "...#.......#...",
      "..##.#...#.##..",
      ".....#...#.....",
      "...............",
    ],
  },
];
for (const m of maps) {
  m.blocks = [];
  m.rows.forEach((row, y) =>
    [...row].forEach((v, x) => {
      if (v === "#") m.blocks.push({ x: x * S, y: y * S });
    }),
  );
}
const starts = [
  [0, 0],
  [0, 8],
  [1, 3],
  [1, 5],
  [0, 4],
  [3, 0],
  [3, 8],
  [6, 4],
];
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
function overlaps(x, y, r, blocks) {
  return blocks.some(
    (b) =>
      (x - clamp(x, b.x, b.x + S)) ** 2 + (y - clamp(y, b.y, b.y + S)) ** 2 <
      r * r,
  );
}
function clear(a, b, blocks) {
  const steps = Math.ceil(dist(a, b) / 12);
  for (let i = 1; i < steps; i++) {
    const f = i / steps;
    if (overlaps(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, 7, blocks))
      return false;
  }
  return true;
}
// Pick the next tile on a shortest route around the wooden blocks.
function waypoint(a, b, map) {
  const cell = (t) => Math.floor(t.x / S) + 15 * Math.floor(t.y / S);
  const from = cell(a),
    to = cell(b);
  const q = [from],
    prev = new Map([[from, null]]);
  for (const c of q) {
    if (c === to) break;
    for (const n of [c - 1, c + 1, c - 15, c + 15]) {
      if (Math.abs((n % 15) - (c % 15)) > 1 && Math.abs(c - n) === 1) continue;
      if (!prev.has(n) && map.rows[Math.floor(n / 15)]?.[n % 15] === ".") {
        q.push(n);
        prev.set(n, c);
      }
    }
  }
  if (!prev.has(to) || from === to) return b;
  let c = to;
  while (prev.get(c) !== from) c = prev.get(c);
  return { x: ((c % 15) + 0.5) * S, y: (Math.floor(c / 15) + 0.5) * S };
}
export function createMatch(players, options) {
  const { coop, bots, map } = options;
  const units = [
    ...players,
    ...Array.from({ length: bots }, (_, i) => ({
      id: 8 + i,
      name: "CPU " + (i + 1),
      cpu: true,
    })),
  ];
  const tanks = units.map((u, i) => {
    const right = coop ? !!u.cpu : i % 2 === 1;
    const index = coop ? (u.cpu ? i - players.length : i) : Math.floor(i / 2);
    const [col, row] = starts[index];
    const a = right ? Math.PI : 0;
    return {
      ...u,
      x: (right ? 14.5 - col : col + 0.5) * S,
      y: (row + 0.5) * S,
      hp: 3,
      angle: a,
      body: a,
      team: coop ? +right : i,
      color: u.cpu ? (coop ? 1 : 9 + i - players.length) : u.avatar,
      cool: 1 + Math.random(),
      kills: 0,
    };
  });
  return {
    tanks,
    shots: [],
    map,
    coop,
    time: -3,
    next: 0,
    events: [],
    winner: null,
  };
}
export function sanitizeInput(raw) {
  const val = (k) => (Number.isFinite(raw?.[k]) ? clamp(raw[k], -1, 1) : 0);
  return {
    x: val("x"),
    y: val("y"),
    angle: Number.isFinite(raw?.angle) ? raw.angle % (2 * Math.PI) : null,
    fire: raw?.fire === true,
  };
}
function think(t, s, map) {
  const enemies = s.tanks
    .filter((o) => o.hp && t.team !== o.team)
    .sort((a, b) => dist(t, a) - dist(t, b));
  if (!enemies.length) return {};
  const target = enemies.find((o) => clear(t, o, map.blocks));
  const goal = target || enemies[0],
    p = target || waypoint(t, goal, map);
  let x = p.x - t.x,
    y = p.y - t.y;
  const a = Math.atan2(y, x);
  if (target && dist(t, target) < 240) {
    const side = Math.sin(s.time * 1.9 + t.id) > 0 ? 1 : -1;
    x = -Math.sin(a) * side;
    y = Math.cos(a) * side;
  }
  const error = (Math.random() - 0.5) * 0.32;
  return { x, y, angle: a + error, fire: !!target };
}
export function step(s, inputs, dt) {
  if (s.winner !== null) return;
  s.time += dt;
  if (s.time < 0) return;
  const map = maps[s.map],
    blocks = map.blocks;
  for (const t of s.tanks) {
    if (!t.hp) continue;
    if (t.cpu && (!t.ai || s.time >= t.rethink)) {
      t.ai = think(t, s, map);
      t.rethink = s.time + 0.16;
    }
    const cmd = t.cpu ? t.ai : inputs[t.id] || {};
    const { x = 0, y = 0 } = cmd;
    const speed = ((t.cpu ? 90 : 156) * dt) / Math.max(1, Math.hypot(x, y));
    if (x || y) t.body = Math.atan2(y, x);
    if (cmd.angle != null) t.angle = cmd.angle;
    else if (x || y) t.angle = t.body;
    for (const key of ["x", "y"]) {
      const old = t[key];
      t[key] = clamp(
        old + (key === "x" ? x : y) * speed,
        21,
        (key === "x" ? W : H) - 21,
      );
      if (
        overlaps(t.x, t.y, 21, blocks) ||
        s.tanks.some((o) => o !== t && o.hp && dist(t, o) < 42)
      )
        t[key] = old;
    }
    t.cool -= dt;
    if (cmd.fire && t.cool <= 0) {
      t.cool = t.cpu ? 1.1 + Math.random() * 0.65 : 0.39;
      const v = t.cpu ? 253 : 356;
      s.shots.push({
        id: s.next++,
        x: t.x,
        y: t.y,
        vx: v * Math.cos(t.angle),
        vy: v * Math.sin(t.angle),
        owner: t.id,
        color: t.color,
        bounce: 1,
      });
      s.events.push(["fire", t.x, t.y, t.angle]);
    }
  }
  s.shots = s.shots.filter((b) => {
    const owner = s.tanks.find((t) => t.id === b.owner);
    for (const key of ["x", "y"]) {
      const old = b[key],
        v = "v" + key;
      b[key] += dt * b[v];
      if (
        b[key] < 6 ||
        b[key] > (key === "x" ? W : H) - 6 ||
        overlaps(b.x, b.y, 6, blocks)
      ) {
        b[key] = old;
        s.events.push(["ping", b.x, b.y]);
        if (!b.bounce--) return false;
        b[v] *= -1;
      }
    }
    for (const t of s.tanks) {
      if (!t.hp || t.team === owner.team || dist(t, b) > 27) continue;
      t.hp--;
      if (!t.hp) owner.kills++;
      s.events.push([t.hp ? "hit" : "boom", t.x, t.y]);
      return false;
    }
    return true;
  });
  const alive = s.tanks.filter((t) => t.hp);
  if (new Set(alive.map((t) => t.team)).size <= 1 || s.time >= 150) {
    s.winner =
      alive.length && alive.every((t) => t.team === alive[0].team)
        ? alive[0].team
        : -1;
  }
}
export function snapshot(s) {
  const r = (n) => Math.round(n * 100) / 100;
  return {
    time: r(s.time),
    tanks: s.tanks.map((t) => [
      r(t.x),
      r(t.y),
      r(t.angle),
      r(t.body),
      t.hp,
      t.kills,
    ]),
    shots: s.shots.map((b) => [b.id, r(b.x), r(b.y), b.color]),
    events: s.events.splice(0),
    winner: s.winner,
  };
}
export function applyFrame(s, f) {
  s.time = f.time;
  s.winner = f.winner;
  s.tanks.forEach((t, i) => {
    [t.x, t.y, t.angle, t.body, t.hp, t.kills] = f.tanks[i];
  });
  s.shots = f.shots.map(([id, x, y, color]) => ({ id, x, y, color }));
}
