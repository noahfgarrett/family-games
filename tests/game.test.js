import test from "node:test";
import assert from "node:assert/strict";
import {
  maps,
  W,
  H,
  advanceShell,
  createMatch,
  step,
  snapshot,
  applyFrame,
  sanitizeInput,
} from "../src/game.js";
const users = Array.from({ length: 8 }, (_, id) => ({
  name: "Player " + id,
  id,
  avatar: id,
}));
function run(s, inputs, n) {
  for (let i = 0; i < n; i++) step(s, inputs, 1 / 60);
}
test("Every map fits eight players plus eight CPU tanks without overlaps", () => {
  for (const map of [0, 1, 2])
    for (const coop of [true, false]) {
      const s = createMatch(users, { bots: 8, map, coop });
      assert.equal(new Set(s.tanks.map((t) => [t.x, t.y].join())).size, 16);
      for (const t of s.tanks) {
        assert.equal(
          maps[map].rows[Math.floor(t.y / 64)][Math.floor(t.x / 64)],
          ".",
        );
        assert.ok(!isNaN(t.color) && t.color < 17);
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
  run(s, {}, 190);
  assert.equal(shell.bounce, 0);
  assert.ok(shell.vx < 0);
  run(s, {}, 195);
  assert.equal(s.shots.length, 0);
  assert.equal(s.events.filter((e) => e[0] === "ping").length, 3);
});
test("A corner reflects both components but only costs one bounce", () => {
  const b = { x: 7, y: 7, vx: -240, vy: -240, bounce: 2 };
  advanceShell(b, [], 1 / 60);
  assert.deepEqual([b.vx, b.vy, b.bounce], [240, 240, 1]);
});
test("The larger arenas have space for every tank and connected lanes", () => {
  assert.ok(W * H > 2 * 960 * 576);
  for (const map of maps) {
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
