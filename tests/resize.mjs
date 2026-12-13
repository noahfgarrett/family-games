import { mkdirSync } from "node:fs";
mkdirSync("tmp", { recursive: true });
import { chromium } from "playwright";
import { strict as assert } from "node:assert";
const b = await chromium.launch({
  channel: "chrome",
  args: [
    "--disable-webgl",
    "--disable-renderer-backgrounding",
    "--disable-background-timer-throttling",
  ],
});
const url = process.env.APP_URL || "http://localhost:4173/";
const errors = [];
async function player(name, c = "") {
  const p = await b.newPage();
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(url + c);
  await p.fill("#name", name);
  await p.click(".gold");
  return p;
}
try {
  const host = await player("One");
  await host.waitForFunction(() =>
    document.querySelector(".invite b")?.innerText.match(/^[A-Z2-9]{6}$/),
  );
  const c = "?room=" + (await host.innerText(".invite b"));
  const [a, g] = await Promise.all(["Two", "Three"].map((n) => player(n, c)));
  await host.getByText("24 × 15 tiles").waitFor();
  await host.selectOption("select", "1");
  await host.click("[data-act=start]");
  await Promise.all([a, g].map((p) => p.waitForSelector(".overlay")));
  await g.click("[data-act=menu]");
  await g.click("[data-act=leave]");
  await host.waitForTimeout(4500);
  await host.screenshot({ path: "tmp/scale3.jpg" });
  await host.click("[data-act=menu]");
  await host.click("[data-act=back]");
  await Promise.all(
    [a, host].map((p) => p.getByText("22 × 14 tiles").waitFor()),
  );
  await host.click("[data-act=start]");
  await a.waitForSelector(".overlay");
  await a.waitForTimeout(4000);
  await a.screenshot({ path: "tmp/scale2.jpg" });
  assert.deepEqual(errors, []);
  console.log(
    "Fallback renderer: 3-player game continued after departure, both remaining players started next match at 22 × 14.",
  );
} finally {
  await b.close();
}
