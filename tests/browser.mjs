import { chromium } from "playwright";
import { strict as assert } from "node:assert";
import { mkdirSync } from "node:fs";
mkdirSync("tmp", { recursive: true });
const errors = [];
const b = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: [
    "--disable-background-timer-throttling",
    "--disable-renderer-backgrounding",
    "--disable-backgrounding-occluded-windows",
  ],
});
const url = process.env.APP_URL || "http://localhost:4173/";
async function player(i, link) {
  const viewport =
    i === 1
      ? { width: 390, height: 844 }
      : i === 2
        ? { width: 844, height: 390 }
        : { width: 1280, height: 800 };
  const p = await b.newPage({ viewport, hasTouch: i === 1 || i === 2 });
  p.setDefaultTimeout(20000);
  p.on("pageerror", (e) => {
    errors.push(e);
    console.log(i, e);
  });
  await p.goto(link);
  await p.click("[data-act=next]");
  await p.fill("input", "Player " + i);
  await p.click(".gold");
  return p;
}
async function snap(p, name) {
  await p.screenshot({
    path: "tmp/" + name + ".jpg",
    quality: 90,
    fullPage: true,
  });
}
try {
  const host = await player(0, url);
  await host.waitForFunction(() =>
    document.querySelector(".invite b")?.innerText.match(/^[A-Z2-9]{6}$/),
  );
  const code = await host.innerText(".invite b");
  const link = url + "?room=" + code;
  assert.equal(await host.innerText("#arena-size"), "21 × 13 tiles");
  console.log("host ready");
  await host.click("[data-act=edit]");
  await host.fill("#name", "Ace");
  await host.click("[data-act=prev]");
  await host.click("#profile .gold");
  await host.click("[data-act=ffa]");
  await host.selectOption("select", "2");
  const guests = await Promise.all(
    Array.from({ length: 7 }, (_, i) => player(i + 1, link)),
  );
  await host.waitForFunction(
    () => document.querySelectorAll(".person").length === 8,
  );
  await Promise.all(
    [host, ...guests].map((p) => p.getByText("31 × 20 tiles").waitFor()),
  );
  console.log("8 players joined the same 31 × 20 arena");
  const [phone, wide] = guests;
  assert.equal(await phone.inputValue("#arena"), "2");
  assert.equal(await phone.innerText(".person b >> nth=1"), "Ace");
  await phone.click("[data-act=edit]");
  await phone.fill("#name", "Pilot");
  await phone.click("#profile .gold");
  await host.getByText("Pilot").waitFor();
  await snap(host, "room");
  await snap(phone, "mobileRoom");
  const ninth = await player(9, link);
  await ninth.getByText(/This room is full/).waitFor();
  console.log("ninth player blocked");
  await ninth.close();
  await host.click("[data-act=start]");
  await Promise.all(guests.map((p) => p.waitForSelector("canvas")));
  await host.keyboard.down("Space");
  await host.waitForTimeout(3700);
  console.log(
    "match started",
    await host.innerText("#time"),
    await phone.innerText("#time"),
  );
  await Promise.all([
    snap(host, "game"),
    snap(phone, "touch"),
    snap(wide, "wide"),
  ]);
  await host.keyboard.up("Space");
  await host.click("[data-act=menu]");
  await host.click("[data-act=back]");
  await phone.waitForSelector(".room");
  console.log("lobby restored");
  await phone.click("[data-act=leave]");
  await host.waitForFunction(
    () => document.querySelectorAll(".person").length === 7,
  );
  await host.getByText("30 × 19 tiles").waitFor();
  console.log("guest removed, next match resized");
  await phone.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await phone.context().setOffline(true);
  await phone.reload();
  await phone.waitForSelector(".person");
  assert.equal(await phone.innerText(".person b"), "Pilot");
  await phone.click("[data-act=start]");
  await phone.waitForSelector("canvas");
  console.log("profile retained, offline solo match loaded");
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
