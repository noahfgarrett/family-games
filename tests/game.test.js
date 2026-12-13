import test from "node:test";
import assert from "node:assert/strict";
import {
  maps,
  S,
  makeArena,
  arenaSize,
  advanceShell,
  createMatch,
  step,
  snapshot,
  applyFrame,
  sanitizeInput,
} from "../src/game.js";
import { arenaView, VWidth, VHeight } from "../src/scene.js";
const users = Array.from({ length: 8 }, (_, id) => ({
  name: "Player " + id,
  id,
  avatar: id,
}));
function run(s, inputs, n) {
  for (let i = 0; i < n; i++) step(s, inputs, 1 / 60);
}
test("Spawn points are clear for every lobby size, map and game mode", () => {
  for (const map of maps.keys())
    for (const coop of [true, false])
      for (let n = 1; n <= 8; n++)
        for (let bots = coop ? 1 : 0; bots <= 8; bots++) {
          const s = createMatch(users.slice(0, n), { map, bots, coop });
          const board = s.arena;
          assert.equal(
            new Set(s.tanks.map((t) => [t.x, t.y].join())).size,
            n + bots,
          );
          assert.equal(board.cols, arenaSize(n).cols);
          for (const t of s.tanks) {
            assert.equal(
              board.rows[Math.floor(t.y / S)][Math.floor(t.x / S)],
              ".",
            );
            assert.notEqual(
              board.rows[Math.floor(t.y / S) + 1]?.[Math.floor(t.x / S)],
              "#",
              "A raised wall obscures this spawn",
            );
            assert.ok(t.color >= 0 && t.color < 17);
          }
        }
});
test("Co-op protects teammates and a human win ends the round", () => {
  const s = createMatch(users.slice(0, 2), { bots: 1, map: 0, coop: true });
  s.tanks[1].x = 300;
  s.tanks[1].y = 32;
  s.tanks[2].cool = 100;
  s.tanks[2].ai = {};
  s.tanks[2].rethink = 100;
  run(s, { 0: { angle: 0, fire: true } }, 650);
  assert.equal(s.winner, 0);
  assert.equal(s.tanks[0].kills, 1);
  assert.equal(s.tanks[1].hp, 3);
});
test("Free-for-all, player inputs and frame updates", () => {
  const opts = { coop: false, map: 2, bots: 0 };
  const s = createMatch(users.slice(0, 2), opts),
    guest = createMatch(users.slice(0, 2), opts);
  run(s, { 0: { angle: 0, fire: true } }, 650);
  assert.equal(s.winner, 0);
  const data = snapshot(s);
  assert.equal(s.events.length, 0);
  assert.ok(data.events.some((e) => e[0] === "boom"));
  applyFrame(guest, data);
  assert.equal(guest.winner, 0);
  assert.equal(guest.tanks[1].hp, 0);
  assert.equal(guest.tanks[0].kills, 1);
});
test("Countdown, bounds, wooden walls, ricochets and time limit", () => {
  const s = createMatch(users.slice(0, 2), { coop: false, map: 0, bots: 0 });
  run(s, { 0: { x: -1 } }, 150);
  assert.equal(s.tanks[0].x, 96);
  run(s, { 0: { x: -1 } }, 120);
  assert.equal(s.tanks[0].x, 21);
  s.tanks[0].x = 352;
  run(s, { 0: { y: 1 } }, 60);
  assert.ok(s.tanks[0].y <= 171 && s.tanks[0].y > 168);
  run(s, { 0: { angle: Math.PI / 2, fire: true } }, 5);
  assert.ok(s.shots[0].vy < 0);
  run(s, {}, 9500);
  assert.equal(s.winner, -1);
});
test("Guests cannot supply positions or arbitrary input magnitudes", () => {
  assert.deepEqual(
    sanitizeInput({ x: 33, y: -10, angle: NaN, fire: "yes", hp: 9 }),
    { x: 1, y: -1, angle: null, fire: false },
  );
});

test("A shell bounces twice, then bursts on its third impact", () => {
  const s = createMatch(users.slice(0, 2), { coop: false, map: 0, bots: 0 });
  s.time = 1;
  run(s, { 0: { fire: true, angle: Math.PI } }, 1);
  assert.equal(s.shots[0].bounce, 2);
  const shell = s.shots[0];
  shell.y = 32;
  run(s, {}, 15);
  assert.equal(shell.bounce, 1);
  assert.ok(shell.vx > 0);
  const crossingTicks = Math.ceil((s.arena.width * 60) / Math.abs(shell.vx));
  run(s, {}, crossingTicks);
  assert.equal(shell.bounce, 0);
  assert.ok(shell.vx < 0);
  run(s, {}, crossingTicks);
  assert.equal(s.shots.length, 0);
  assert.equal(s.events.filter((e) => e[0] === "ping").length, 3);
});
test("A corner reflects both components but only costs one bounce", () => {
  const b = { x: 7, y: 7, vx: -240, vy: -240, bounce: 2 };
  advanceShell(b, makeArena(0, 1), 1 / 60);
  assert.deepEqual([b.vx, b.vy, b.bounce], [240, 240, 1]);
});
test("The larger arenas have space for every tank and connected lanes", () => {
  for (const index of maps.keys()) {
    let area = 0;
    for (let n = 1; n <= 8; n++) {
      const map = makeArena(index, n);
      const queue = [[0, 0]],
        seen = new Set(["0,0"]);
      for (const [x, y] of queue) {
        for (const [i, j] of [
          [x + 1, y],
          [x - 1, y],
          [x, y + 1],
          [x, y - 1],
        ]) {
          const k = [i, j].join();
          if (map.rows[j]?.[i] === "." && !seen.has(k)) {
            seen.add(k);
            queue.push([i, j]);
          }
        }
      }
      assert.equal(queue.length, map.rows.join("").split(".").length - 1);
      assert.ok(queue.length > area);
      area = queue.length;
    }
  }
});
test("Players can fire every 60 ticks and guests see the reload", () => {
  const o = { map: 0, bots: 0, coop: false };
  const s = createMatch(users.slice(0, 2), o),
    guest = createMatch(users.slice(0, 2), o);
  s.time = 1;
  const hold = { 0: { fire: true, angle: Math.PI / 2 } };
  run(s, hold, 1);
  assert.equal(s.next, 1);
  run(s, hold, 30);
  applyFrame(guest, snapshot(s));
  assert.equal(guest.tanks[0].cool, 0.5);
  run(s, hold, 29);
  assert.equal(s.next, 1);
  run(s, hold, 1);
  assert.equal(s.next, 2);
  run(s, {}, 120);
  assert.equal(s.next, 2);
  assert.equal(s.tanks[0].cool, 0);
});

test("Camera framing and pointer coordinates follow the expanded playfield", () => {
  for (let n = 1; n <= 8; n++) {
    const board = makeArena(0, n);
    const { toX, toY, point } = arenaView(board);
    for (const x of [0, board.width / 3, board.width])
      for (const y of [0, board.height / 3, board.height]) {
        const u = toX(x) / VWidth,
          v = toY(y) / VHeight;
        assert.ok(u > 0 && u < 1 && v > 0 && v < 1);
        const world = point(u, v);
        assert.ok(Math.hypot(x - world.x, y - world.y) < 1e-6);
      }
  }
});
test("Extra tiles can be traversed and shots bounce at the new rails", () => {
  const s = createMatch(users, { bots: 0, map: 0, coop: false });
  const { width, height } = s.arena;
  assert.deepEqual([width / S, height / S], [31, 20]);
  s.time = 1;
  Object.assign(s.tanks[0], { x: width - 40, y: height - 40 });
  run(s, { 0: { x: 1, y: 1 } }, 20);
  assert.deepEqual([s.tanks[0].x, s.tanks[0].y], [width - 21, height - 21]);
  const b = { x: width - 12, y: height - 12, vx: 240, vy: 240, bounce: 2 };
  assert.equal(advanceShell(b, s.arena, 1 / 60), false);
  assert.equal(advanceShell(b, s.arena, 1 / 60), true);
  assert.deepEqual([b.vx, b.vy, b.bounce], [-240, -240, 1]);
});
