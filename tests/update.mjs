// Run with a local server that changes releases under an existing installation.
// Use the real pre-Fire version when available in the local Git history.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import http from "node:http";
import { readFileSync } from "node:fs";
import { chromium, webkit } from "playwright";
const engine = process.env.WEBKIT ? webkit : chromium;
const { release } = JSON.parse(readFileSync("docs/version.json"));
const fromGit = (file) => execFileSync("git", ["show", "c677c07:docs/" + file]);
const prefix = "/family-games/";
let old = true,
  future = false;
const server = http.createServer((req, res) => {
  const url = new URL(req.url, "http://localhost");
  const file = url.pathname.slice(prefix.length) || "index.html";
  if (
    !url.pathname.startsWith(prefix) ||
    !/^([a-zA-Z0-9.-]+\/)*[a-zA-Z0-9.-]+$/.test(file) ||
    file.includes("..")
  ) {
    res.writeHead(404).end();
    return;
  }
  try {
    const type = {
      js: "application/javascript",
      css: "text/css",
      html: "text/html",
      webp: "image/webp",
      webmanifest: "application/manifest+json",
      json: "application/json",
      png: "image/png",
      woff2: "font/woff2",
    }[file.split(".").pop()];
    const body = old ? fromGit(file) : readFileSync("docs/" + file);
    res.writeHead(200, {
      "Content-Type": type || "text/plain",
      "Cache-Control": "max-age=600",
    });
    const revise =
      future && ["version.json", "sw.js", "index.html"].includes(file);
    res.end(
      revise ? body.toString().replaceAll(release, "abcdef123456") : body,
    );
  } catch {
    res.writeHead(404).end();
  }
});
const browser = await engine.launch(
  process.env.WEBKIT ? {} : { channel: "chrome" },
);
try {
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const url = "http://127.0.0.1:" + server.address().port + prefix;
  const page = await browser.newPage({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 844, height: 390 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(15000);
  await page.goto(url);
  await page.fill("#name", "Tester");
  await page.click(".gold");
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.reload();
  await page.click("[data-act=start]");
  await page.getByText("Aim & fire", { exact: true }).waitFor();
  assert.equal(await page.locator("#fire").count(), 0);
  old = false;
  await page.goto(url + "update.html", { waitUntil: "commit" });
  await page.waitForSelector('script[src$="?v=' + release + '"]', {
    state: "attached",
  });
  await page.getByText("Tester", { exact: true }).waitFor();
  await page.click("[data-act=help]");
  await page.click("[data-act=check-update]");
  await page.getByText("Current version installed.").waitFor();
  await page.click("dialog [aria-label=Close]");
  await page.click("[data-act=start]");
  await page.getByRole("button", { name: "Fire", exact: true }).waitFor();
  console.log("Old cache upgraded with the saved player and Fire control.");
  future = true;
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await page.waitForFunction(
    () => !document.querySelector("#install-update").hidden,
  );
  assert.equal(await page.isVisible("#install-update"), false);
  await page.click("[data-act=menu]");
  await page.click("[data-act=back]");
  await page.click("#install-update");
  await page.waitForSelector('script[src$="?v=abcdef123456"]', {
    state: "attached",
  });
  await page.getByText("Tester", { exact: true }).waitFor();
  await page.waitForFunction(async () =>
    (await caches.keys()).includes("family-games-abcdef123456"),
  );
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.context().setOffline(true);
  await page.reload();
  await page.click("[data-act=start]");
  await page.waitForSelector("#fire");
  assert.deepEqual(errors, []);
  console.log("Future update deferred until lobby and offline play verified.");
} finally {
  await browser.close();
  server.close();
}
