import { setupUpdates, checkUpdate, release } from "./updates.js";
import { icon } from "./icons.js";
import { Room, characters, names, valid, cleanName } from "./room.js";
import { maps, arenaSize } from "./game.js";
import { play } from "./play.js";
import { mute, sound, tone } from "./audio.js";

const $ = (s) => document.querySelector(s);
const screen = $("#screen"),
  dlg = $("#dialog"),
  tools = $("#tools");
const escape = (s) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const logo =
  '<h1 class="logo"><svg viewBox="0 0 70 56" aria-hidden="true"><path fill="currentColor" d="M19 5h32Q62 5 65 22l4 19c2 14-13 14-19 5l-5-7H25l-6 8C12 57-1 53 1 41l4-21Q8 5 19 5Z"/><path d="M20 15v16m-8-8h16" stroke="white" stroke-linecap="round" stroke-width="5"/><circle cx="50" cy="15" r="3.7" fill="#ffca36"/><circle cx="50" cy="31" r="3.7" fill="#51c989"/><circle cx="42" cy="23" r="3.7" fill="#56b9ff"/><circle cx="58" cy="23" r="3.7" fill="#ff635c"/></svg>Family Games</h1>';
const round = (name, label, action = name, style = "") =>
  `<button type="button" class="round ${style}" aria-label="${label}" title="${label}" data-act="${action}">${icon(name)}</button>`;
const avatar = (i) =>
  `<img class="avatar" src="./art/${i}.webp" alt="${names[i]}" draggable="false">`;
const btn = (action, label, style = "blue") =>
  `<button class="btn ${style}" type="button" data-act="${action}">${label}</button>`;
const codeValue = (s) =>
  [...s.toUpperCase()]
    .filter((c) => characters.includes(c))
    .join("")
    .slice(0, 6);
const invite = () =>
  codeValue(new URL(location.href).searchParams.get("room") || "");
let user,
  room,
  game,
  editing = 0,
  timer,
  joining = false,
  retryTimer;
try {
  user = JSON.parse(localStorage.getItem("fg.player"));
} catch {}
function toast(msg) {
  const el = $("#toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(timer);
  timer = setTimeout(() => el.classList.remove("show"), 2800);
}
function toolbar() {
  tools.innerHTML =
    round(
      sound ? "sound" : "silent",
      sound ? "Mute sounds" : "Enable sounds",
      "sound",
    ) + round("help", "How to play");
}
function modal(title, body) {
  dlg.innerHTML = round("close", "Close") + "<h2>" + title + "</h2>" + body;
  if (!dlg.open) dlg.showModal();
}
function playerForm(edit) {
  editing = edit ? user.avatar : 0;
  return `<form id="profile">
 <h2>${edit ? "Player settings" : "Player setup"}</h2>
 <div class="picker">${round("left", "Previous avatar", "prev", "blue")}<button aria-label="Choose avatar" type="button" class="portrait" data-act="avatars">${avatar(editing)}</button>${round("right", "Next avatar", "next", "blue")}</div>
 <div id="dots">${dots()}</div>
 <div id="choices" hidden>${names.map((n, i) => `<button type="button" aria-label="${n}" data-act="pick${i}">${avatar(i)}</button>`).join("")}</div>
 <label class="caption" for="name">Player name</label><label class="field">${icon("user")}<input aria-label="Player name" id="name" autocomplete="nickname" maxlength="16" required placeholder="Enter your name" value="${edit ? escape(user.name) : ""}"></label>
 <button class="btn gold" type="submit">${edit ? "Save changes" : invite().length === 6 ? "Join lobby" : "Continue"}${icon(edit ? "check" : "arrow")}</button></form>`;
}
function home() {
  toolbar();
  if (!valid(user)) {
    screen.className = "welcome";
    screen.innerHTML =
      logo + '<div class="panel setup">' + playerForm(false) + "</div>";
  } else enter(invite().length === 6 ? invite() : null);
}
function enter(code) {
  game?.stop();
  game = null;
  dlg.close();
  room?.close();
  if (!code) history.replaceState(null, "", location.pathname);
  else history.replaceState(null, "", "?room=" + code);
  joining = !!code;
  room = new Room(user, code, {
    change: () => {
      if (room.active) return;
      joining = false;
      lobby();
    },
    failed: (reason) => {
      enter(null);
      modal(
        "Couldn’t join",
        "<p>" + escape(reason) + "</p>" + btn("join", "Enter a code"),
      );
    },
    start: startMatch,
    depart: (id) => game?.depart(id),
    frame: (data) => game?.frame(data),
  });
  if (joining) {
    screen.className = "welcome";
    screen.innerHTML =
      logo +
      '<div class="panel setup"><h2>Joining ' +
      code +
      "…</h2>" +
      btn("leave", "Cancel") +
      "</div>";
  } else lobby();
}
function lobby() {
  if (game) dlg.close();
  game?.stop();
  game = null;
  toolbar();
  const { host, players, online, code, options: o } = room;
  screen.className = "lobby";
  const { cols, rowCount } = arenaSize(players.length);
  const onlineText = online ? "Room code" : "Connecting…";
  const disable = host ? "" : "disabled";
  screen.innerHTML =
    logo +
    `<div class="panel room">
 <section class="players">
 <div class="row"><h2>${icon("players")} Lobby</h2><strong class="count">${players.length} / 8</strong></div>
 <div class="list">${[...players]
   .sort((a, b) => Number(b.id === room.me) - Number(a.id === room.me))
   .map(
     (p) =>
       `<div class="row person">${avatar(p.avatar)}<b>${escape(p.name)}</b>${p.id === 0 ? icon("crown") : ""}${p.id === room.me ? "<small>You</small>" + round("edit", "Player settings", "edit", "mini") : ""}</div>`,
   )
   .join("")}</div>
 <div class="invite">
 <div class="row"><span>${onlineText}</span><b>${online ? code : "••••••"}</b></div>
 <div class="row actions">${btn("copy", icon("link") + " Copy link")}${round("share", "Share invite", "share", "blue")}</div>
 </div>
 ${host ? btn("join", "Join with a code", "plain") : btn("leave", "Leave lobby", "plain")}
 </section>
 <section class="options">
 <h2>${icon("tank")} Tabletop Tanks</h2>
 <div class="tabs"><button data-act="coop" aria-pressed="${o.coop}" ${disable}>Co-op</button><button data-act="ffa" aria-pressed="${!o.coop}" ${disable}>Free-for-all</button></div>
 <p>${o.coop ? "Team up to defeat the CPU tanks." : "Last tank standing wins!"}</p>
 <div class="row setting"><label for="arena">Arena <span id="arena-size">${cols} × ${rowCount} tiles</span></label><select id="arena" ${disable}>${maps.map((m, i) => `<option value="${i}" ${o.map === i ? "selected" : ""}>${m.name}</option>`).join("")}</select></div>
 <div class="row setting">CPU tanks<div class="row stepper">${host ? round("minus", "Fewer CPU tanks", "minus", "blue mini") : ""}<b>${o.bots}</b>${host ? round("plus", "More CPU tanks", "plus", "blue mini") : ""}</div></div>
 ${host ? btn("start", icon("play") + " Start game", "gold") : '<div class="waiting">Waiting for the host…</div>'}
 </section></div>`;
  if (host) {
    $("[data-act=minus]").disabled = o.bots <= (o.coop ? 1 : 0);
    $("[data-act=plus]").disabled = o.bots === 8;
  }
  clearTimeout(retryTimer);
  if (!online) {
    const current = room;
    retryTimer = setTimeout(() => {
      if (room === current && !room.online && $(".invite")) {
        $(".invite").innerHTML =
          "<p>Solo play available. Connect to invite friends.</p>" +
          btn("retry", "Reconnect");
      }
    }, 5000);
  }
}
function help() {
  modal(
    "How to play",
    `<div class="guide"><h3>Invite your crew</h3><p>Copy the lobby link into your group chat. Up to 8 players can join. Keep the host’s game open and on screen. Each player adds space to the arena. CPU tanks don’t affect its size.</p>
 <h3>Tabletop Tanks</h3><p>In co-op, take out all CPU tanks together. In free-for-all, be the last tank left. Each tank can take 3 hits. Shots bounce twice and can’t hurt you or your teammates. A timeout is a draw.</p>
 <h3>Controls</h3><p>Move with WASD or the arrow keys. Aim with the mouse and hold to fire, or use Space to shoot straight ahead.</p>
 <p>On touchscreens, drag the left stick to drive. Drag the right stick to aim. Your turret stays pointed when you let go. Tap Fire for one shot or hold it to fire once per second.</p>
 <h3>Install Family Games</h3><p>Choose Install app or Add to Home Screen in your browser menu. On iPhone, open Safari’s Share menu first.</p></div>
 <div class="version">Family Games · Build ${release.slice(0, 6)}<br>
 <span id="update-status" role="status"></span>
 ${btn("check-update", "Check for updates", "plain")}</div>` +
      btn("close", "Got it!", "gold"),
  );
}
function join() {
  if (
    room.host &&
    room.players.length > 1 &&
    !confirm("Leave and close this room for everyone?")
  )
    return;
  modal(
    "Join a lobby",
    `<form id="join"><p>Enter the six-character room code.</p><input aria-label="Room code" id="code" required maxlength="6" minlength="6" autocomplete="off" placeholder="ABC234"><button class="btn gold">Join lobby</button></form>`,
  );
  $("#code").focus();
}
function inviteLink() {
  return location.origin + location.pathname + "?room=" + room.code;
}
async function share(native) {
  if (!room.online) return toast("Waiting for an online connection…");
  const url = inviteLink();
  if (native && navigator.share) {
    try {
      await navigator.share({
        title: "Family Games",
        text: "Join my Tabletop Tanks lobby!",
        url,
      });
      return;
    } catch (e) {
      if (e.name === "AbortError") return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    toast("Invite link copied!");
  } catch {
    modal(
      "Invite link",
      '<input readonly aria-label="Invite link" value="' + escape(url) + '">',
    );
    dlg.querySelector("input").select();
  }
}
function startMatch() {
  dlg.close();
  game?.stop();
  screen.className = "match";
  tools.innerHTML = "";
  game = play(screen, room, results);
}
function results(s) {
  const draw = s.winner === -1;
  const winner = s.tanks.find((t) => t.hp > 0);
  const title = draw
    ? "Draw!"
    : s.coop
      ? s.winner === 0
        ? "Team victory!"
        : "CPU victory!"
      : winner.id === room.me
        ? "You win!"
        : escape(winner.name) + " wins!";
  if (!draw) tone("win");
  modal(
    title,
    `<div class="scores"><div class="row"><span>Player</span><span>Knockouts</span></div>${[
      ...s.tanks,
    ]
      .sort((a, b) => b.hp - a.hp || b.kills - a.kills)
      .map(
        (t) =>
          `<div class="row"><span>${!draw && s.winner === t.team ? icon("crown") : ""}${escape(t.name)}${t.id === room.me ? " (you)" : ""}</span><b>${t.kills}</b></div>`,
      )
      .join("")}</div>` +
      (room.host
        ? btn("start", icon("play") + " Play again", "gold") +
          btn("back", "Back to lobby", "plain")
        : "<p>Waiting for the host…</p>" + btn("leave", "Leave game", "plain")),
  );
  dlg.querySelector("[data-act=close]").remove();
  dlg.classList.add("result");
}
dlg.oncancel = (e) => {
  if (dlg.classList.contains("result")) e.preventDefault();
};
dlg.onclose = () => dlg.classList.remove("result");
function dots() {
  return names
    .map(
      (n, i) =>
        '<button type="button" title="' +
        n +
        '" aria-label="' +
        n +
        ' tank" aria-pressed="' +
        (i === editing) +
        '" data-act="pick' +
        i +
        '"></button>',
    )
    .join("");
}
function pick(i) {
  editing = (i + names.length) % names.length;
  $(".portrait").innerHTML = avatar(editing);
  $("#choices").hidden = true;
  $("#dots").innerHTML = dots();
}
function back() {
  if (!room.host) return;
  room.active = false;
  dlg.close();
  room.sync();
}
const actions = {
  async "check-update"() {
    const status = $("#update-status");
    const button = dlg.querySelector('[data-act="check-update"]');
    status.textContent = "Checking…";
    button.disabled = true;
    status.textContent = await checkUpdate();
    button.disabled = false;
    if (!$("#install-update").hidden) {
      button.textContent = "Reload to update";
      button.dataset.act = "reload";
    }
  },
  reload() {
    dlg.close();
    $("#install-update").click();
  },
  sound() {
    mute();
    if (!game) toolbar();
    else menu();
  },
  help,
  close: () => dlg.close(),
  prev: () => pick(editing - 1),
  next: () => pick(editing + 1),
  avatars: () => {
    $("#choices").hidden = !$("#choices").hidden;
  },
  edit() {
    dlg.innerHTML = round("close", "Close") + playerForm(true);
    dlg.showModal();
  },
  copy: () => share(false),
  share: () => share(true),
  join,
  leave: () => enter(null),
  back,
  retry() {
    room.retry();
    lobby();
  },
  start() {
    if (!room.host) return;
    if (!room.options.bots && room.players.length < 2) {
      if (room.active) back();
      return toast("Add another player or a CPU tank.");
    }
    room.start();
  },
  menu,
};
function menu() {
  modal(
    "Game menu",
    "<p>The match continues while this menu is open.</p>" +
      btn("close", "Resume", "gold") +
      btn("sound", sound ? "Mute sounds" : "Enable sounds") +
      (room.host
        ? btn("back", "End match for everyone", "plain")
        : btn("leave", "Leave game", "plain")),
  );
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const act = b.dataset.act;
  if (act !== "sound") tone("tick");
  if (!act) return;
  if (act.startsWith("pick")) return pick(+act.slice(4));
  if (actions[act]) return actions[act]();
  if (!room?.host) return;
  const o = room.options;
  if (act === "coop" || act === "ffa") {
    o.coop = act === "coop";
    if (o.coop && !o.bots) o.bots = 1;
  }
  if (act === "minus" || act === "plus") o.bots += act === "minus" ? -1 : 1;
  room.sync();
});
document.addEventListener("change", (e) => {
  if (e.target.id === "arena" && room.host) {
    room.options.map = +e.target.value;
    room.sync();
  }
});
document.addEventListener("input", (e) => {
  if (e.target.id === "code") e.target.value = codeValue(e.target.value);
  if (e.target.id === "name") e.target.setCustomValidity("");
});
document.addEventListener("submit", (e) => {
  e.preventDefault();
  if (e.target.id === "join") return enter(codeValue($("#code").value));
  const name = cleanName($("#name").value);
  if (!name) {
    $("#name").setCustomValidity("Please enter a name.");
    return $("#name").reportValidity();
  }
  user = { name, avatar: editing };
  localStorage.setItem("fg.player", JSON.stringify(user));
  if (dlg.open) {
    dlg.close();
    room.edit(user);
  } else home();
});
window.addEventListener("pagehide", () => room?.close());
window.addEventListener("pageshow", (e) => {
  if (e.persisted) location.reload();
});
home();
setupUpdates(
  () => !!game,
  () =>
    !room ||
    (room.host && room.players.length === 1) ||
    confirm("Updating will disconnect you from this room. Reload now?"),
);
