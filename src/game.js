export const RELOAD_SECONDS = 1;
export const S = 64;
const COLS = 21,
  ROWS = 13;
export function arenaSize(players) {
  const extra = players - 1;
  return { cols: COLS + Math.floor(1.5 * extra), rowCount: ROWS + extra };
}

// Each segment is [row, first column, last column], inclusive.
const arena = (name, segments) => {
  const rows = Array.from({ length: ROWS }, () => Array(COLS).fill("."));
  for (const [row, a, b] of segments)
    for (let x = a; x <= b; x++) rows[row][x] = "#";
  return { name, rows: rows.map((r) => r.join("")) };
};
export const maps = [
  arena("Twin Lanes", [
    [3, 1, 7],
    [3, 12, 18],
    [4, 12, 12],
    [8, 8, 8],
    [9, 2, 8],
    [9, 13, 19],
  ]),
  arena("Switchback", [
    [1, 4, 4],
    [2, 4, 4],
    [3, 4, 7],
    [2, 10, 12],
    [2, 16, 18],
    [4, 16, 16],
    [5, 16, 16],
    [5, 10, 12],
    [6, 3, 6],
    [6, 14, 17],
    [7, 8, 10],
    [7, 4, 4],
    [8, 4, 4],
    [9, 13, 16],
    [10, 16, 16],
    [11, 16, 16],
    [10, 8, 10],
    [10, 2, 4],
  ]),
  arena("Crossroads", [
    [2, 2, 6],
    [3, 6, 6],
    [4, 6, 6],
    [2, 14, 18],
    [3, 14, 14],
    [4, 14, 14],
    [2, 10, 10],
    [3, 10, 10],
    [6, 1, 3],
    [6, 17, 19],
    [5, 9, 11],
    [6, 9, 11],
    [7, 9, 11],
    [8, 6, 6],
    [9, 6, 6],
    [10, 2, 6],
    [8, 14, 14],
    [9, 14, 14],
    [10, 14, 18],
    [9, 10, 10],
    [10, 10, 10],
  ]),
];
const starts = [
  [1, 1],
  [1, 11],
  [2, 4],
  [2, 7],
  [7, 1],
  [6, 11],
  [7, 5],
  [0, 6],
];
// Expand a template in whole tiles. Sampling cell centers preserves every
// original corridor and keeps walls, spawns and navigation on the same grid.
const scaleCell = (cell, from, to) => Math.floor(((cell + 0.5) * to) / from);
export function makeArena(index, players) {
  const { cols, rowCount } = arenaSize(players);
  const template = maps[index].rows;
  const blocks = [];
  const rows = Array.from({ length: rowCount }, (_, y) => {
    const row = template[scaleCell(y, rowCount, ROWS)];
    return Array.from({ length: cols }, (_, x) => {
      const tile = row[scaleCell(x, cols, COLS)];
      if (tile === "#") blocks.push({ x: x * S, y: y * S });
      return tile;
    }).join("");
  });
  const spawns = starts.map(([x, y]) => [
    scaleCell(x, COLS, cols),
    scaleCell(y, ROWS, rowCount),
  ]);
  return {
    cols,
    rowCount,
    width: cols * S,
    height: rowCount * S,
    rows,
    blocks,
    spawns,
  };
}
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
  const { cols } = map;
  const cell = (t) => Math.floor(t.x / S) + cols * Math.floor(t.y / S);
  const from = cell(a),
    to = cell(b);
  const q = [from],
    prev = new Map([[from, null]]);
  for (const c of q) {
    if (c === to) break;
    for (const n of [c - 1, c + 1, c - cols, c + cols]) {
      if (Math.abs((n % cols) - (c % cols)) > 1 && Math.abs(c - n) === 1)
        continue;
      if (!prev.has(n) && map.rows[Math.floor(n / cols)]?.[n % cols] === ".") {
        q.push(n);
        prev.set(n, c);
      }
    }
  }
  if (!prev.has(to) || from === to) return b;
  let c = to;
  while (prev.get(c) !== from) c = prev.get(c);
  return { x: ((c % cols) + 0.5) * S, y: (Math.floor(c / cols) + 0.5) * S };
}
export function createMatch(players, options) {
  const { coop, bots, map } = options;
  const board = makeArena(map, players.length);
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
    const [col, row] = board.spawns[index];
    const a = right ? Math.PI : 0;
    return {
      ...u,
      x: (right ? board.cols - 0.5 - col : col + 0.5) * S,
      y: (row + 0.5) * S,
      hp: 3,
      angle: a,
      body: a,
      team: coop ? +right : i,
      color: u.cpu ? (coop ? 1 : 9 + i - players.length) : u.avatar,
      cool: u.cpu ? 1 + Math.random() : 0,
      kills: 0,
    };
  });
  return {
    tanks,
    shots: [],
    arena: board,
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
  const map = s.arena,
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

    for (const key of ["x", "y"]) {
      const old = t[key];
      t[key] = clamp(
        old + (key === "x" ? x : y) * speed,
        21,
        (key === "x" ? map.width : map.height) - 21,
      );
      if (
        overlaps(t.x, t.y, 21, blocks) ||
        s.tanks.some((o) => o !== t && o.hp && dist(t, o) < 42)
      )
        t[key] = old;
    }
    t.cool = Math.max(0, t.cool - dt);
    if (cmd.fire && t.cool <= 0) {
      t.cool = t.cpu ? 1.6 + Math.random() * 0.65 : RELOAD_SECONDS;
      const v = t.cpu ? 285 : 430;
      s.shots.push({
        id: s.next++,
        x: t.x,
        y: t.y,
        vx: v * Math.cos(t.angle),
        vy: v * Math.sin(t.angle),
        owner: t.id,
        color: t.color,
        bounce: 2,
      });
      s.events.push(["fire", t.x, t.y, t.angle]);
    }
  }
  s.shots = s.shots.filter((b) => {
    const owner = s.tanks.find((t) => t.id === b.owner);
    if (advanceShell(b, map, dt)) {
      s.events.push(["ping", b.x, b.y]);
      if (b.bounce < 0) return false;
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
      r(t.cool),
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
    [t.x, t.y, t.angle, t.body, t.hp, t.kills, t.cool = 0] = f.tanks[i];
  });
  s.shots = f.shots.map(([id, x, y, color]) => ({ id, x, y, color }));
}

// Handle a corner as one impact even when both axes reflect in the same tick.
export function advanceShell(b, map, dt) {
  let hit = false;
  for (const key of ["x", "y"]) {
    const old = b[key],
      v = "v" + key;
    b[key] += b[v] * dt;
    if (
      b[key] < 6 ||
      b[key] > (key === "x" ? map.width : map.height) - 6 ||
      overlaps(b.x, b.y, 6, map.blocks)
    ) {
      b[key] = old;
      b[v] *= -1;
      hit = true;
    }
  }
  if (hit) b.bounce--;
  return hit;
}
