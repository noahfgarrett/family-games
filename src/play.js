import { icon } from "./icons.js";
import {
  RELOAD_SECONDS,
  createMatch,
  step,
  snapshot,
  applyFrame,
} from "./game.js";
import { renderer } from "./render.js";
import { tone } from "./audio.js";

export function play(screen, room, finish) {
  const s = createMatch(room.players, room.options);
  const me = s.tanks.find((t) => t.id === room.me);
  const touch =
    navigator.maxTouchPoints > 0 || matchMedia("(any-pointer:coarse)").matches;
  screen.classList.toggle("touch", touch);
  const trigger =
    '<button type="button" id="fire" aria-label="Fire"><span>Fire</span></button>';
  screen.innerHTML = `<div class="hud"><div class="readout"><img class="avatar" alt="" src="./art/${me.avatar}.webp"><b id="health"></b>${touch ? "" : trigger}</div>
 <strong id="time"></strong><div class="readout"><span id="alive"></span><button aria-label="Game menu" data-act="menu">${icon("menu")}</button></div></div>
 <div class="board"><canvas aria-label="Tabletop Tanks arena"></canvas><canvas class="overlay" aria-hidden="true"></canvas><strong id="countdown"></strong></div>
 ${touch ? `<div class="controls"><div id="drive"><i></i><b>Move</b></div>${trigger}<div id="aim"><i></i><b>Aim</b></div></div>` : '<div class="hints"><b>WASD</b> Move <b>Mouse</b> Aim & fire <b>Space</b> Fire ahead</div>'}`;
  const canvas = screen.querySelector(".board");
  const draw = renderer(canvas.firstElementChild, s, me, room.host);
  const health = document.querySelector("#health"),
    time = document.querySelector("#time"),
    alive = document.querySelector("#alive"),
    fire = document.getElementById("fire"),
    countdown = document.querySelector("#countdown");
  const keys = new Set(),
    controller = new AbortController();
  const on = (el, event, fn) =>
    el.addEventListener(event, fn, { signal: controller.signal });
  const blocked = () => document.querySelector("dialog").open;
  let joystick = { x: 0, y: 0 },
    target = null,
    shoot = false,
    triggerPointer = null,
    mouse = null,
    tap = 0;
  function reset() {
    joystick = { x: 0, y: 0 };
    target = null;
    shoot = false;
    triggerPointer = null;
    keys.clear();
    tap = 0;
  }
  on(window, "blur", reset);
  on(document.querySelector("[data-act=menu]"), "click", reset);
  on(window, "keydown", (e) => {
    if (blocked()) return;
    if (e.key === "Escape") {
      document.querySelector("[data-act=menu]").click();
      return;
    }
    if (e.code === "Space" || e.key.startsWith("Arrow")) e.preventDefault();
    keys.add(e.code);
  });
  on(window, "keyup", (e) => keys.delete(e.code));
  function point(e) {
    if (e.pointerType === "touch") return;
    const rect = canvas.getBoundingClientRect();
    mouse = draw.point(
      (e.clientX - rect.left) / rect.width,
      (e.clientY - rect.top) / rect.height,
    );
  }
  on(canvas, "pointermove", point);
  on(canvas, "pointerdown", (e) => {
    if (e.pointerType !== "touch") {
      point(e);
      shoot = true;
      tap = performance.now() + 100;
      canvas.setPointerCapture(e.pointerId);
    }
  });
  on(canvas, "lostpointercapture", () => (shoot = false));
  on(canvas, "contextmenu", (e) => e.preventDefault());
  on(fire, "pointerdown", (e) => {
    if (triggerPointer !== null || e.button !== 0) return;
    triggerPointer = e.pointerId;
    fire.setPointerCapture(e.pointerId);
    tap = performance.now() + 100;
  });
  on(fire, "lostpointercapture", (e) => {
    if (e.pointerId === triggerPointer) triggerPointer = null;
  });
  on(fire, "click", (e) => {
    e.stopPropagation();
    if (e.detail === 0) tap = performance.now() + 100;
  });
  on(fire, "contextmenu", (e) => e.preventDefault());
  if (touch)
    for (const id of ["drive", "aim"]) {
      const el = document.getElementById(id),
        stick = el.querySelector("i");
      let pointer = null;
      function drag(e) {
        if (e.pointerId !== pointer) return;
        const r = el.getBoundingClientRect(),
          x = e.clientX - r.left - r.width / 2,
          y = e.clientY - r.top - r.height / 2;
        const len = Math.hypot(x, y),
          range = r.width * 0.32,
          k = 1 / Math.max(len, range);
        stick.style.transform =
          "translate(" + x * k * range + "px," + y * k * range + "px)";
        if (id === "drive") {
          joystick = { x: x * k, y: y * k };
          return;
        }
        if (len > 4) {
          mouse = null;
          target = Math.atan2(y / 0.844, x);
        }
      }
      on(el, "pointerdown", (e) => {
        if (pointer === null) {
          pointer = e.pointerId;
          el.setPointerCapture(pointer);
          drag(e);
        }
      });
      on(el, "pointermove", drag);
      on(el, "lostpointercapture", () => {
        pointer = null;
        stick.style.transform = "";
        if (id === "drive") joystick = { x: 0, y: 0 };
      });
    }
  function input(now) {
    if (blocked() || !me.hp) return {};
    const down = (a, b) => +(keys.has(a) || keys.has(b));
    const x =
      down("KeyD", "ArrowRight") - down("KeyA", "ArrowLeft") + joystick.x;
    const y = down("KeyS", "ArrowDown") - down("KeyW", "ArrowUp") + joystick.y;
    const space = keys.has("Space");
    const angle = space
      ? x || y
        ? Math.atan2(y, x)
        : me.body
      : mouse
        ? Math.atan2(mouse.y - me.y, mouse.x - me.x)
        : target;
    return {
      x,
      y,
      angle,
      fire: space || shoot || triggerPointer !== null || now < tap,
    };
  }
  let last = performance.now(),
    acc = 0,
    frameID,
    since = 0,
    end = false,
    beep = 4,
    stopped = false;
  function tick(now) {
    if (stopped) return;
    const dt = Math.min(0.12, (now - last) / 1000);
    last = now;
    since += dt;
    if (!end) {
      if (room.host) {
        room.control(input(now));
        for (const id in room.last)
          if (now - room.last[id] > 650) delete room.inputs[id];
        acc += dt;
        while (acc >= 1 / 60) {
          step(s, room.inputs, 1 / 60);
          acc -= 1 / 60;
        }
        if (since >= 0.045 || s.winner !== null) {
          const data = snapshot(s);
          room.broadcast({ type: "frame", data });
          draw.effects(data.events);
          since = 0;
        }
      } else if (since >= 0.03) {
        room.control(input(now));
        since = 0;
      }
      const remain = Math.ceil(150 - Math.max(0, s.time)),
        num = Math.ceil(-s.time);
      if (num !== beep && num >= 0) {
        tone(num ? "count" : "go");
        beep = num;
      }
      const put = (el, value) => {
        if (el.textContent !== value) el.textContent = value;
      };
      put(countdown, s.time < 0 ? String(num) : s.time < 0.55 ? "GO!" : "");
      fire.disabled = !me.hp || s.winner !== null;
      fire.classList.toggle("reloading", me.cool > 0);
      fire.style.setProperty(
        "--ready",
        100 * (1 - me.cool / RELOAD_SECONDS) + "%",
      );
      put(health, me.hp ? "♥".repeat(me.hp) : "Spectating");
      put(
        time,
        Math.floor(remain / 60) + ":" + String(remain % 60).padStart(2, "0"),
      );
      put(
        alive,
        s.tanks.filter((t) => t.hp && (s.coop ? t.cpu : true)).length +
          (s.coop ? " CPU" : " left"),
      );
      if (s.winner !== null) {
        end = true;
        setTimeout(() => {
          if (!stopped) finish(s);
        }, 500);
      }
    }
    draw.paint(dt);
    frameID = requestAnimationFrame(tick);
  }
  frameID = requestAnimationFrame(tick);
  return {
    depart(id) {
      const t = s.tanks.find((t) => t.id === id);
      if (t) t.hp = 0;
    },
    frame(data) {
      if (!end) {
        applyFrame(s, data);
        draw.effects(data.events);
      }
    },
    stop() {
      stopped = true;
      controller.abort();
      draw.dispose();
      cancelAnimationFrame(frameID);
    },
  };
}
