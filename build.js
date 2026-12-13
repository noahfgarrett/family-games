import { build } from "esbuild";
import {
  copyFileSync,
  readFileSync,
  writeFileSync,
  readdirSync,
} from "node:fs";
import { createHash } from "node:crypto";
await build({
  entryPoints: ["src/app.js"],
  bundle: true,
  format: "esm",
  minify: true,
  outfile: "docs/app.js",
  target: "es2020",
});
const path = "node_modules/@fontsource-variable/inter/";
copyFileSync(path + "LICENSE", "docs/art/inter.txt");
copyFileSync(
  path + "files/inter-latin-wght-normal.woff2",
  "docs/art/inter.woff2",
);
const template = readFileSync("src/index.html", "utf8");
const worker = readFileSync("src/worker.js", "utf8");
const files = readdirSync("docs", { recursive: true })
  .filter(
    (f) =>
      /\.(css|js|html|webmanifest|woff2|webp|png)$/.test(f) &&
      !["sw.js", "index.html", "update.html"].includes(f),
  )
  .sort();
const hash = createHash("sha256").update(template).update(worker);
for (const f of files) hash.update(f).update(readFileSync("docs/" + f));
const release = hash.digest("hex").slice(0, 12);
const versioned = files.map((f) =>
  f === "app.js" || f === "style.css" ? f + "?v=" + release : f,
);
writeFileSync("docs/index.html", template.replaceAll("BUILD_ID", release));
writeFileSync(
  "docs/update.html",
  `<!doctype html><html lang="en"><meta charset="utf-8"><title>Updating Family Games</title><meta http-equiv="refresh" content="0;url=./?update=${release}"><a href="./?update=${release}">Open Family Games</a></html>
`,
);
writeFileSync("docs/version.json", JSON.stringify({ release }) + "\n");
writeFileSync(
  "docs/sw.js",
  'const release="' +
    release +
    '", cacheName="family-games-' +
    release +
    '", assets=' +
    JSON.stringify(versioned) +
    ";\n" +
    worker,
);
