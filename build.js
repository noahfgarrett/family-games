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
const files = readdirSync("docs", { recursive: true })
  .filter(
    (f) =>
      /\.(css|js|html|webmanifest|woff2|webp|png)$/.test(f) && f !== "sw.js",
  )
  .sort();
const hash = createHash("sha256");
for (const f of files) hash.update(f).update(readFileSync("docs/" + f));
writeFileSync(
  "docs/sw.js",
  'const cacheName="family-games-' +
    hash.digest("hex").slice(0, 12) +
    '", assets=' +
    JSON.stringify(files) +
    "\n" +
    readFileSync("src/worker.js", "utf8"),
);
