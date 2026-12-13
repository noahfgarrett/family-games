let ctx;
export let sound = localStorage.getItem("fg.sound") !== "off";
export function mute() {
  sound = !sound;
  localStorage.setItem("fg.sound", sound ? "on" : "off");
  if (sound) tone("tick");
}
export function tone(type) {
  if (!sound || !window.AudioContext) return;
  ctx ??= new AudioContext();
  if (ctx.state === "suspended") ctx.resume();
  const [from, to, duration, vol, wave] = {
    tick: [480, 710, 0.085, 0.05],
    fire: [240, 53, 0.12, 0.032, "triangle"],
    ping: [850, 1040, 0.054, 0.018],
    hit: [180, 60, 0.14, 0.055, "sawtooth"],
    boom: [125, 24, 0.34, 0.095, "triangle"],
    count: [430, 430, 0.125, 0.06],
    go: [640, 930, 0.27, 0.075],
    win: [520, 1040, 0.52, 0.068],
  }[type];
  const t = ctx.currentTime,
    osc = ctx.createOscillator(),
    gain = ctx.createGain();
  osc.type = wave || "sine";
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + duration);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start();
  osc.stop(t + duration);
}
