// Render the site artwork from the same models, lighting and textures as a match.
import { chromium } from "playwright";
import { build } from "esbuild";
import { writeFileSync } from "node:fs";
const bundle = await build({
  stdin: {
    contents:
      'import {scene3D} from "./src/scene.js";import {makeArena} from "./src/game.js";window.stage=scene3D;window.artBoard=makeArena(0,1);',
    resolveDir: process.cwd(),
  },
  write: false,
  bundle: true,
});
const b = await chromium.launch({ channel: "chrome" });
const p = await b.newPage();
await p.goto("http://localhost:4173/");
await p.addScriptTag({ content: bundle.outputFiles[0].text });
const files = await p.evaluate(async () => {
  const wood = new Image();
  wood.src = "art/maple.webp";
  await wood.decode();
  const files = {};
  for (const mode of ["table", "portrait", "avatars"]) {
    const mobile = mode === "portrait",
      avatar = mode === "avatars";
    const width = avatar ? 99 : mobile ? 313 : 755,
      height = avatar ? 99 : mobile ? 666 : 425;
    const blocks = [];
    if (!avatar) {
      for (let i = 0; i < 6; i++) {
        const x = mobile ? 433 + i * 64 : 235 + i * 64;
        const y = mobile ? 35 : 217;
        if (i < (mobile ? 3 : 4))
          blocks.push({ x, y }, { x: 1344 - x - 64, y: 832 - y - 64 });
      }
      if (!mobile) blocks.push({ x: 299, y: 281 }, { x: 981, y: 487 });
    }

    const canvas = document.createElement("canvas");
    const tanks = [
      { body: -0.85, angle: -0.46, hp: 3, color: 0 },
      { body: 2.3, angle: 2.72, hp: 3, color: 1 },
    ];
    const s = { tanks, arena: { ...window.artBoard, blocks }, shots: [] };
    const stage = window.stage(canvas, s, null, wood);
    const { camera, r, parts, ground, sun } = stage;
    Object.assign(camera, {
      left: -width / 2,
      right: width / 2,
      top: height / 2,
      bottom: -height / 2,
    });
    camera.updateProjectionMatrix();
    r.setSize(
      avatar ? 640 : mobile ? 940 : 1920,
      avatar ? 640 : mobile ? 2000 : 1080,
      false,
    );
    sun.shadow.mapSize.set(2048, 2048);
    const x = mobile ? 588 : 422,
      y = mobile ? 697 : 520;
    const pos = [
      { x, y },
      { x: 1344 - x, y: 832 - y },
    ];
    const tracks = [];
    const k = mobile ? 1.42 : 1.99;
    parts.forEach(({ root }, i) => {
      if (avatar) return;
      root.scale.setScalar(k);
      let { x, y } = pos[i];
      for (let j = 0; j < 20; j++) {
        const t = tanks[i].body + (i ? 1 : -1) * Math.sin(j * 0.26) * 0.44;
        x -= 10 * Math.cos(t);
        y -= 10 * Math.sin(t);
        tracks.push({ x, y, body: t, life: 3, spacing: k * 16 });
      }
    });
    if (!avatar) {
      stage.render(pos, tracks, new Map());
      files[mode + ".webp"] = canvas.toDataURL("image/webp", 0.95);
    } else {
      ground.material.map = null;
      ground.material.color.set(0xffffff);
      ground.receiveShadow = false;
      ground.material.emissive.set(0xffffff);
      pos[0] = { x: 665, y: 401 };
      tanks[0].body = 0.78;
      tanks[0].angle = 0.44;
      tanks[1].hp = 0;
      const paint = parts[0].hull.children.find(
        (m) => m.material.color.getHex() === 0x095cf8,
      ).material;
      const colors = [
        "#095cf8",
        "#dc2714",
        "#16a548",
        "#ffc400",
        "#962ae6",
        "#fc6300",
        "#00bfbf",
        "#ff4496",
        "#393c4b",
      ];
      for (let i = 0; i < 9; i++) {
        paint.color.set(colors[i]);
        stage.render(pos, [], new Map());
        const out = document.createElement("canvas"),
          ctx = out.getContext("2d");
        out.width = out.height = 320;
        ctx.drawImage(canvas, 0, 0, 320, 320);
        files[i + ".webp"] = out.toDataURL("image/webp", 0.95);
        if (i === 0)
          for (const size of [180, 192, 512]) {
            out.width = out.height = size;
            ctx.drawImage(canvas, 0, 0, size, size);
            files["icon" + size + ".png"] = out.toDataURL();
          }
      }
    }
    stage.dispose();
  }
  return files;
});
for (const [file, data] of Object.entries(files))
  writeFileSync("docs/art/" + file, Buffer.from(data.split(",")[1], "base64"));
await b.close();
