let ctx;
let impact;

// Synthesize the impact once. Inharmonic overtones ring out over a much
// shorter burst of noise and a descending low note.
function makeImpact(context) {
  const rate = context.sampleRate;
  const buffer = context.createBuffer(1, Math.ceil(rate * 0.42), rate);
  const samples = buffer.getChannelData(0);
  const modes = [
    // Frequency, level, decay time in seconds
    [362, 0.048, 0.048],
    [842, 0.035, 0.068],
    [1318, 0.027, 0.041],
    [2125, 0.025, 0.029],
    [3226, 0.018, 0.018],
  ];
  const tau = 2 * Math.PI;
  let noise = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate;
    noise += 0.45 * (Math.random() * 2 - 1 - noise);
    let v = noise * 0.22 * Math.exp(-t / 0.014);
    const phase = 92 * t + 2.4 * (1 - Math.exp(-t / 0.019));
    v += 0.115 * Math.sin(tau * phase) * Math.exp(-t / 0.049);
    for (const [hz, level, decay] of modes) {
      v += level * Math.sin(tau * hz * t) * Math.exp(-t / decay);
    }
    samples[i] = v * Math.min(1, t * 1000);
  }
  return buffer;
}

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
  if (type === "hit" || type === "boom") {
    const source = ctx.createBufferSource();
    source.buffer = impact ??= makeImpact(ctx);
    source.playbackRate.value =
      (type === "boom" ? 0.74 : 0.96) + Math.random() * 0.08;
    source.connect(ctx.destination);
    source.start();
    if (type === "hit") return;
  }
  const [from, to, duration, vol, wave] = {
    tick: [480, 710, 0.085, 0.05],
    fire: [240, 53, 0.12, 0.032, "triangle"],
    ping: [850, 1040, 0.054, 0.018],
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
