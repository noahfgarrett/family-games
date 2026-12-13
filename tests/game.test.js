import test from "node:test";
import assert from "node:assert/strict";
import {
  maps,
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
  run(s, { 0: { angle: 0, fire: true } }, 500);
  assert.equal(s.winner, 0);
  assert.equal(s.tanks[0].kills, 1);
  assert.equal(s.tanks[1].hp, 3);
});
test("Free-for-all, player inputs and frame updates", () => {
  const opts = { coop: false, map: 2, bots: 0 };
  const s = createMatch(users.slice(0, 2), opts),
    guest = createMatch(users.slice(0, 2), opts);
  run(s, { 0: { angle: 0, fire: true } }, 500);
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
  assert.equal(s.tanks[0].x, 32);
  run(s, { 0: { x: -1 } }, 120);
  assert.equal(s.tanks[0].x, 21);
  s.tanks[0].x = 224;
  run(s, { 0: { y: 1 } }, 60);
  assert.equal(Math.ceil(s.tanks[0].y), 43);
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
