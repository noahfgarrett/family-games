import { chromium } from "playwright";
import { strict as assert } from "node:assert";
const url = process.env.APP_URL || "http://localhost:4173/";
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: [
    "--disable-background-timer-throttling",
    "--disable-renderer-backgrounding",
    "--disable-backgrounding-occluded-windows",
  ],
});
try {
  const host = await browser.newPage({
    permissions: ["clipboard-read", "clipboard-write"],
  });
  await host.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (value) => {
          window.copiedURL = value;
        },
        readText: async () => window.copiedURL,
      },
    });
  });
  const guest = await browser.newPage({
    hasTouch: true,
    viewport: { width: 844, height: 390 },
  });
  for (const p of [host, guest]) {
    p.on("pageerror", console.error);
    await p.goto(url);
    await p.fill("#name", p === host ? "Test A" : "Test B");
    await p.click(".gold");
  }
  await host.waitForFunction(() =>
    document.querySelector(".invite b")?.innerText.match(/^[A-Z2-9]{6}$/),
  );
  const code = await host.innerText(".invite b");
  await host.bringToFront();
  await host.click("[data-act=copy]");
  assert.equal(
    await host.evaluate(() => navigator.clipboard.readText()),
    url + "?room=" + code,
  );
  await guest.click("[data-act=join]");
  await guest.fill("#code", code);
  await guest.click("#join button");
  await host.getByText("Test B").waitFor();
  await host.click("[data-act=ffa]");
  for (let i = 0; i < 3; i++) await host.click("[data-act=minus]");
  await host.click("[data-act=start]");
  await guest.waitForSelector("canvas");
  const pad = await guest.locator("#aim").boundingBox();
  const fire = await guest.locator("#fire").boundingBox();
  const cdp = await guest.context().newCDPSession(guest);
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [
      { id: 1, x: pad.x + 6, y: pad.y + pad.height / 2 },
      { id: 2, x: fire.x + fire.width / 2, y: fire.y + fire.height / 2 },
    ],
  });
  await guest.waitForSelector("#fire.reloading", { timeout: 10000 });
  await host.getByText("Test B wins!").waitFor({ timeout: 15000 });
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await guest.getByText("You win!").waitFor();
  console.log("Copied URL, joined by code, touch player won a full round.");
  await host.click("[data-act=start]");
  await guest.waitForSelector("#countdown");
  await host.keyboard.down("Space");
  await guest.getByText("Test A wins!").waitFor({ timeout: 15000 });
  await host.keyboard.up("Space");
  await host.click("[data-act=back]");
  await guest.waitForSelector(".room");
  await guest.waitForSelector("dialog", { state: "hidden", timeout: 3000 });
  console.log("Host won rematch. Both returned to lobby.");
} finally {
  await browser.close();
}
