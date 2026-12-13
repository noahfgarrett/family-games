import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { S } from "./game.js";

// Positions in the simulation are X/Z on the tabletop, Y is height.
export const VWidth = 1424,
  VHeight = 800,
  tilt = Math.PI * 0.18;
const cos = Math.cos(tilt),
  sin = Math.sin(tilt);
// Keep the drawing buffer fixed on phones. The camera covers more world
// units as the arena grows, with the same projection for aiming and labels.
export function arenaView({ width, height }) {
  const scale = (width + 80) / VWidth;
  return {
    scale,
    toX: (x) => (x + 40) / scale,
    toY: (y) => VHeight / 2 + ((y - height / 2) * cos) / scale,
    point: (u, v) => ({
      x: u * VWidth * scale - 40,
      y: ((v - 0.5) * VHeight * scale) / cos + height / 2,
    }),
  };
}
export const colors = [
  "#095cf8",
  "#dc2714",
  "#16a548",
  "#ffc400",
  "#962ae6",
  "#fc6300",
  "#00bfbf",
  "#ff4496",
  "#393c4b",
  "#be1f24",
  "#018592",
  "#875248",
  "#a1388a",
  "#66851d",
  "#ce5426",
  "#535275",
  "#4a566b",
];

export function scene3D(canvas, s, me, wood) {
  const { width: W, height: H, cols, rowCount, blocks } = s.arena;
  const { scale } = arenaView(s.arena);
  const context = canvas.getContext("webgl2", {
    antialias: true,
    alpha: false,
  });
  if (!context) return null;
  const r = new T.WebGLRenderer({ canvas, context, antialias: true });
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(
      -VWidth / 2,
      VWidth / 2,
      VHeight / 2,
      -VHeight / 2,
      1,
      5000,
    );
  camera.zoom = 1 / scale;
  camera.updateProjectionMatrix();
  r.setSize(VWidth, VHeight, false);
  camera.position.set(W / 2, 25 + cos * 1800, H / 2 + sin * 1800);
  camera.lookAt(W / 2, 25, H / 2);
  scene.background = new T.Color("#543923");
  scene.add(new T.HemisphereLight(0xfffcf6, 0xc5bcce, 1.68));
  const sun = new T.DirectionalLight(0xfff8e8, 2.1);
  sun.position.set(W / 2 - 432 * scale, 850 * scale, H / 2 - 491 * scale);
  sun.target.position.set(W / 2, 0, H / 2);
  scene.add(sun, sun.target);
  r.shadowMap.enabled = true;
  r.shadowMap.type = T.PCFShadowMap;
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -855 * scale,
    right: 855 * scale,
    top: 790 * scale,
    bottom: -790 * scale,
    near: 2,
    far: 2200 * scale,
  });
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = 1.7;
  sun.shadow.bias = -0.0002;
  sun.shadow.radius = 3;
  const geometry = new Map(),
    materials = new Map(),
    textures = [];
  function shape(key, make) {
    if (!geometry.has(key)) geometry.set(key, make());
    return geometry.get(key);
  }
  function color(code) {
    if (!materials.has(code))
      materials.set(
        code,
        new T.MeshPhongMaterial({
          color: code,
          shininess: 42,
          specular: 0x555555,
        }),
      );
    return materials.get(code);
  }
  const block = (w, h, d, rad) =>
    shape([w, h, d, rad].join(), () =>
      rad
        ? new RoundedBoxGeometry(w, h, d, 1, rad)
        : new T.BoxGeometry(w, h, d),
    );
  function mesh(parent, geo, mat, x, y, z) {
    const m = new T.Mesh(geo, typeof mat === "string" ? color(mat) : mat);
    parent.add(m);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    return m;
  }
  function box(parent, x, y, z, w, h, d, mat, rad = 0) {
    return mesh(parent, block(w, h, d, rad), mat, x, y, z);
  }
  const planeTexture = document.createElement("canvas");
  planeTexture.width = W;
  planeTexture.height = H;
  const floorMap = new T.CanvasTexture(planeTexture);
  const grain = new T.Texture();
  textures.push(floorMap, grain);
  for (const tex of textures) tex.colorSpace = T.SRGBColorSpace;
  grain.wrapS = grain.wrapT = T.RepeatWrapping;
  grain.repeat.set(0.25, 0.38);
  function paintWood() {
    const g = planeTexture.getContext("2d");
    g.fillStyle = "#f5dab0";
    g.fillRect(0, 0, W, H);
    if (wood.naturalWidth) {
      g.save();
      g.filter = "saturate(40%) brightness(114%)";
      g.drawImage(wood, 0, 0, W, H);
      g.restore();
      const chip = document.createElement("canvas");
      chip.width = 600;
      chip.height = 375;
      const ctx = chip.getContext("2d");
      ctx.filter = "saturate(20%) brightness(125%)";
      ctx.drawImage(wood, 0, 0, 600, 375);
      grain.image = chip;
      grain.needsUpdate = true;
    }
    for (let i = 1; i < 7; i++) {
      g.fillStyle = "#71491830";
      g.fillRect(0, Math.floor((i * H) / 7), W, 1);
      g.fillStyle = "#fff8";
      g.fillRect(0, Math.floor((i * H) / 7) + 1, W, 1);
    }
    g.shadowColor = "#341a0eaa";
    g.shadowBlur = 16;
    g.shadowOffsetX = 4;
    g.shadowOffsetY = 6;
    for (const { x, y } of blocks) g.fillRect(x + 1, y + 1, S - 2, S - 2);
    g.strokeStyle = "#613917";
    g.lineWidth = 8;
    g.strokeRect(-3, -3, W + 6, H + 6);
    floorMap.needsUpdate = true;
  }
  paintWood();
  if (!wood.complete) wood.addEventListener("load", paintWood, { once: true });
  const floor = new T.MeshLambertMaterial({ map: floorMap });
  const ground = box(scene, W / 2, -5, H / 2, W, 10, H, floor);
  ground.castShadow = false;
  // Batch all wooden blocks of the same shape, including the perimeter rails.
  function lumber(w, h, d, locations) {
    const mat = new T.MeshPhongMaterial({
      color: "#ffffff",
      map: grain,
      shininess: 10,
      specular: 0x17120e,
    });
    const group = new T.InstancedMesh(
      block(w, h, d, 2.4),
      mat,
      locations.length,
    );
    group.castShadow = group.receiveShadow = true;
    locations.forEach(([x, y, z, shade], i) => {
      group.setMatrixAt(i, new T.Matrix4().makeTranslation(x, y, z));
      group.setColorAt(i, new T.Color(shade));
    });
    scene.add(group);
  }
  const walls = blocks;
  lumber(
    63.8,
    27,
    63.8,
    walls.map(({ x, y }) => [x + 32, 13.5, y + 32, "#775446"]),
  );
  lumber(
    63.8,
    42,
    63.8,
    walls.map(({ x, y }, i) => [
      x + 32,
      48,
      y + 32,
      i % 6 === 3 ? "#bb8d73" : i % 3 ? "#edcc91" : "#ffe1a5",
    ]),
  );
  const rails = [],
    ends = [];
  for (let i = 0; i <= cols; i++)
    for (const side of [-1, 1])
      rails.push([
        i * 64,
        22,
        side < 0 ? -20 : H + 20,
        i % 2 ? "#a2775d" : "#d3a374",
      ]);
  for (let i = 0; i < rowCount; i++)
    for (const x of [-20, W + 20])
      ends.push([x, 22, 32 + i * 64, i % 2 ? "#d3a374" : "#a2775d"]);
  lumber(63.8, 44, 40, rails);
  lumber(40, 44, 63.8, ends);
  const parts = s.tanks.map((t) => {
    const hull = new T.Group(),
      turret = new T.Group(),
      root = new T.Group();
    scene.add(root);
    root.add(hull, turret);
    const col = colors[t.color],
      black = "#212635";
    for (const k of [-1, 1]) {
      box(hull, 0, 8, k * 16, 49, 16, 11, black, 3);
      for (let j = -20; j <= 20; j += 5)
        box(hull, j, 16, k * 16, 2.4, 1.3, 10, "#59606a");
      box(hull, 0, 17, k * 12, 46, 4, 6, col, 1.4);
      box(hull, 21, 15, k * 9, 5, 5, 5, "#ffeda3", 1);
      box(hull, -22, 13, k * 9, 4, 5, 5, "#c32317", 1);
    }
    box(hull, 0, 11, 0, 46, 15, 26, col, 3);
    box(hull, 0, 19, 0, 33, 4, 25, black, 1);
    box(turret, 0, 26, 0, 31, 15, 28, col, 4.2);
    for (const k of [-1, 1])
      box(turret, -1, 33.55, k * 4, 23, 0.65, 3.3, "#fffdf4");
    for (const [x, rad, len, mat] of [
      [24, 4.3, 26, col],
      [15, 6, 7, black],
      [38, 5.4, 7, col],
      [41.5, 3.6, 1, black],
    ]) {
      const g = shape(
        "tube" + x,
        () => new T.CylinderGeometry(rad, rad, len, 12),
      );
      mesh(turret, g, mat, x, 26, 0).rotation.z = Math.PI / 2;
    }
    if (t === me) {
      const mark = new T.Mesh(
        new T.RingGeometry(31, 34, 56),
        new T.MeshBasicMaterial({ color: 0xffffff }),
      );
      mark.rotation.x = -Math.PI / 2;
      mark.position.y = 0.9;
      root.add(mark);
    }
    return { root, hull, turret };
  });
  const cap = 640;
  const marks = new T.InstancedMesh(
    new T.PlaneGeometry(5.3, 10),
    new T.MeshBasicMaterial({
      color: 0x5f4833,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    }),
    cap,
  );
  marks.frustumCulled = false;
  scene.add(marks);
  const dummy = new T.Object3D();
  const balls = new T.InstancedMesh(
    new T.SphereGeometry(8, 12, 8),
    new T.MeshPhongMaterial({ shininess: 60, specular: 0xffffff }),
    320,
  );
  balls.castShadow = true;
  balls.frustumCulled = false;
  scene.add(balls);
  function render(positions, trails, shots) {
    parts.forEach(({ root, hull, turret }, i) => {
      const p = positions[i],
        t = s.tanks[i];
      root.visible = !!t.hp;
      root.position.set(p.x, 0, p.y);
      hull.rotation.y = -t.body;
      turret.rotation.y = -t.angle;
    });
    marks.count = 0;
    for (let i = trails.length - 1; i >= 0 && marks.count < cap; i--) {
      const b = trails[i];
      const gap = b.spacing || 16;
      for (const k of [-gap, gap]) {
        dummy.position.set(
          b.x - k * Math.sin(b.body),
          0.6,
          b.y + k * Math.cos(b.body),
        );
        dummy.rotation.set(-Math.PI / 2, -b.body, 0, "YXZ");
        dummy.scale.setScalar(Math.min(1, b.life));
        dummy.updateMatrix();
        marks.setMatrixAt(marks.count++, dummy.matrix);
      }
    }
    marks.instanceMatrix.needsUpdate = true;
    balls.count = 0;
    for (const b of s.shots) {
      const p = shots.get(b.id);
      balls.setMatrixAt(
        balls.count,
        new T.Matrix4().makeTranslation(p.x, 25, p.y),
      );
      balls.setColorAt(balls.count++, new T.Color(colors[b.color]));
    }
    balls.instanceMatrix.needsUpdate = true;
    if (balls.instanceColor) balls.instanceColor.needsUpdate = true;
    r.render(scene, camera);
  }
  function dispose() {
    wood.removeEventListener("load", paintWood);
    scene.traverse((o) => {
      o.geometry?.dispose();
      o.material?.dispose();
      if (o.isInstancedMesh) o.dispose();
    });
    textures.forEach((t) => t.dispose());
    sun.shadow.dispose();
    r.dispose();
    r.forceContextLoss();
  }
  return { render, dispose, scene, camera, r, parts, sun, ground };
}
