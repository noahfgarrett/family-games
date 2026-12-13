import { chromium } from "playwright";
import { strict as assert } from "node:assert";
import { mkdirSync } from "node:fs";
mkdirSync("tmp", { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    hasTouch: true,
    viewport: { width: 932, height: 430 },
  });
  await page.goto(process.env.APP_URL || "http://localhost:4173/");
  await page.fill("input", "Test");
  await page.click(".gold");
  await page.click("[data-act=start]");
  await page.waitForSelector(".board");
  const cdp = await page.context().newCDPSession(page);
  const [left, right] = await Promise.all(
    ["#drive", "#aim"].map((id) => page.locator(id).boundingBox()),
  );
  const center = (r, id) => ({
    x: r.x + r.width / 2,
    y: r.y + r.height / 2,
    id,
  });
  const a = center(left, 1),
    b = center(right, 2);
  const touch = (type, touchPoints) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
  await page.waitForFunction(
    () => document.querySelector("#countdown").textContent === "GO!",
  );
  await touch("touchStart", [a, b]);
  await touch("touchMove", [
    { ...a, x: a.x + 32 },
    { ...b, y: b.y + 19 },
  ]);
  await page.waitForTimeout(750);
  await page.screenshot({ path: "tmp/dual.jpg", quality: 96 });
  const sticks = await page
    .locator(".controls i")
    .evaluateAll((list) => list.map((el) => el.style.transform));
  assert.match(sticks[0], /translate\(32px/);
  assert.match(sticks[1], /19px/);
  assert.equal(
    await page.evaluate(
      () => !!document.querySelector("canvas").getContext("webgl2"),
    ),
    true,
  );
  await touch("touchEnd", []);
  await page.waitForTimeout(80);
  assert.deepEqual(
    await page
      .locator(".controls i")
      .evaluateAll((list) => list.map((el) => el.style.transform)),
    ["", ""],
  );
  const fire = page.locator("#fire");
  assert.equal(
    await fire.evaluate((el) => el.classList.contains("reloading")),
    false,
  );
  await fire.tap();
  await page.waitForSelector("#fire.reloading", { timeout: 1000 });
  await page.waitForSelector("#fire:not(.reloading)", { timeout: 2000 });
  console.log("Aiming alone did not fire. Tap fired and reloaded.");
  console.log(
    "Both touch sticks moved simultaneously on different axes and released.",
  );
} finally {
  await browser.close();
}
