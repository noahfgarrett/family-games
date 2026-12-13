import { Peer } from "peerjs";
import { sanitizeInput, maps } from "./game.js";

export const names = [
  "Blue",
  "Red",
  "Green",
  "Yellow",
  "Purple",
  "Orange",
  "Teal",
  "Pink",
  "Graphite",
];
export const cleanName = (s) =>
  typeof s === "string"
    ? s
        .replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g, "")
        .trim()
        .slice(0, 16)
    : "";
export const valid = (p) =>
  !!cleanName(p?.name) && Number.isInteger(p.avatar) && !!names[p.avatar];
const profile = (p) => ({ name: cleanName(p.name), avatar: p.avatar });
export const characters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const code = () =>
  Array.from(
    crypto.getRandomValues(new Uint8Array(6)),
    (v) => characters[v % 32],
  ).join("");
const peerID = (c) => "family-games-tanks-v1-" + c;
const send = (c, data) => {
  if (c?.open) c.send(data);
};
export class Room {
  constructor(user, invite, events) {
    this.events = events;
    this.host = !invite;
    this.code = invite || code();
    this.me = 0;
    this.user = user;
    this.players = [{ ...profile(user), id: 0 }];
    this.options = { coop: true, bots: 3, map: 0 };
    this.clients = new Map();
    this.inputs = {};
    this.last = {};
    this.online = false;
    this.active = false;
    this.closed = false;
    this.connect();
  }
  connect() {
    if (this.closed) return;
    const peer = (this.peer = this.host
      ? new Peer(peerID(this.code))
      : new Peer());
    this.timer = setTimeout(
      () =>
        this.problem("Connection timed out. Check your network and try again."),
      16000,
    );
    peer.on("open", () => {
      if (this.closed || peer !== this.peer) return;
      if (this.host) {
        clearTimeout(this.timer);
        this.online = true;
        this.events.change();
      } else {
        const c = (this.server = peer.connect(peerID(this.code), {
          reliable: true,
          serialization: "json",
        }));
        c.on("open", () => send(c, { type: "hello", user: this.user }));
        c.on("data", (m) => this.receive(m));
        c.on("close", () => this.problem("The host has closed the room."));
        c.on("error", () => this.problem("Lost connection to the host."));
      }
    });
    peer.on("connection", (c) => {
      if (!this.host || this.closed) {
        c.close();
        return;
      }
      this.accept(c);
    });
    peer.on("error", (err) => {
      if (this.closed || peer !== this.peer) return;
      if (this.host && err.type === "unavailable-id") {
        this.code = code();
        this.retry();
        return;
      }
      if (
        this.host &&
        this.online &&
        ["peer-unavailable", "webrtc", "datachannel"].includes(err.type)
      )
        return;
      this.problem(
        err.type === "peer-unavailable"
          ? "Room not found. Check the code and make sure the host is online."
          : "Could not connect. Check your network and try again.",
      );
    });
    peer.on("disconnected", () => {
      if (this.closed || peer !== this.peer || peer.destroyed) return;
      if (this.host) {
        this.online = false;
        this.events.change();
        clearTimeout(this.timer);
        this.timer = setTimeout(() => {
          if (!this.closed && !peer.destroyed && peer.disconnected)
            peer.reconnect();
        }, 2500);
      } else if (!this.online) this.problem("Unable to reach the room.");
    });
  }
  retry() {
    if (this.closed) return;
    clearTimeout(this.timer);
    const old = this.peer;
    this.peer = null;
    old?.destroy();
    this.connect();
  }
  problem(reason) {
    if (this.closed) return;
    clearTimeout(this.timer);
    if (!this.host) {
      this.close();
      this.events.failed(reason);
    } else {
      this.online = false;
      this.events.change();
    }
  }
  accept(c) {
    let id;
    const timer = setTimeout(() => {
      if (id === undefined) c.close();
    }, 10000);
    function deny(reason) {
      send(c, { type: "deny", reason });
      setTimeout(() => c.close(), 400);
    }
    c.on("data", (m) => {
      if (!m || this.closed) return;
      if (id === undefined) {
        if (m.type !== "hello" || !valid(m.user)) return c.close();
        if (this.active)
          return deny(
            "The match has started. Try again when the host returns to the lobby.",
          );
        if (this.players.length >= 8)
          return deny("This room is full. Up to eight players can join.");
        clearTimeout(timer);
        id = [1, 2, 3, 4, 5, 6, 7].find((n) => !this.clients.has(n));
        this.clients.set(id, c);
        this.players.push({ ...profile(m.user), id });
        send(c, { type: "welcome", id });
        this.sync();
      } else if (m.type === "profile" && !this.active && valid(m.user)) {
        Object.assign(
          this.players.find((p) => p.id === id),
          profile(m.user),
        );
        this.sync();
      } else if (m.type === "input" && this.active) {
        this.inputs[id] = sanitizeInput(m.data);
        this.last[id] = performance.now();
      } else if (m.type === "leave") c.close();
    });
    const remove = () => {
      clearTimeout(timer);
      if (this.closed || this.clients.get(id) !== c) return;
      this.clients.delete(id);
      this.players = this.players.filter((p) => p.id !== id);
      delete this.inputs[id];
      this.events.depart(id);
      this.sync();
    };
    c.on("close", remove);
    c.on("error", remove);
  }
  receive(m) {
    if (!m || this.closed || this.host) return;
    if (m.type === "deny") return this.problem(m.reason);
    if (m.type === "welcome") {
      clearTimeout(this.timer);
      this.me = m.id;
      this.online = true;
    }
    if (!this.online) return;
    if (m.type === "room" || m.type === "start") {
      const o = m.options;
      if (
        !Array.isArray(m.players) ||
        !m.players.length ||
        m.players.length > 8 ||
        !m.players.every(
          (p) => valid(p) && Number.isInteger(p.id) && p.id >= 0 && p.id < 8,
        ) ||
        !Number.isInteger(o?.map) ||
        !maps[o.map] ||
        !Number.isInteger(o.bots) ||
        o.bots < 0 ||
        o.bots > 8
      )
        return this.problem("Invalid room settings.");
      this.players = m.players.map((p) => ({ ...profile(p), id: p.id }));
      this.options = { map: o.map, bots: o.bots, coop: !!o.coop };
      if (m.type === "start") {
        this.active = true;
        this.events.start();
      } else if (!m.active) {
        this.active = false;
        this.events.change();
      }
    } else if (m.type === "frame" && this.active) this.events.frame(m.data);
  }
  broadcast(m) {
    for (const c of this.clients.values()) send(c, m);
  }
  sync() {
    this.broadcast({
      type: "room",
      players: this.players,
      options: this.options,
      active: this.active,
    });
    if (!this.active) this.events.change();
  }
  start() {
    if (!this.host) return;
    this.active = true;
    this.inputs = {};
    this.last = {};
    this.broadcast({
      type: "start",
      players: this.players,
      options: this.options,
    });
    this.events.start();
  }
  edit(user) {
    this.user = user;
    if (this.host) {
      Object.assign(this.players[0], profile(user));
      this.sync();
    } else send(this.server, { type: "profile", user });
  }
  control(data) {
    if (!this.host) send(this.server, { type: "input", data });
    else this.inputs[0] = data;
  }
  close() {
    if (this.closed) return;
    this.closed = true;
    clearTimeout(this.timer);
    if (!this.host) send(this.server, { type: "leave" });
    this.peer?.destroy();
  }
}
