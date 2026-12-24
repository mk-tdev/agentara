// The valley's quiet noises. Birds, dogs, crickets, frogs and the alligator are
// field recordings (see the credits in the README). Water, wind, fire, footsteps
// and everything you touch are made on the spot from filtered noise.
import { middle } from "./gorge.js";
import { lake, shore, campfire, fountain } from "./town.js";
import { streamAt, height } from "./terrain.js";
import { spots, distance } from "./map.js";
import { makeVoices, perform, keyboard } from "./tunes.js";
const saved = () => {
  try {
    return localStorage.getItem("sound") !== "off";
  } catch {
    return true;
  }
};
export const sound = { on: saved() };
let ctx, master, muffle, close, layers, noise, hiss, voices, stage;
// Where the listener was last heard to be.
const ear = { x: 0, z: 0, heading: 0, room: null };
let nextCrackle = 0,
  level = {};
function brown(seconds) {
  const b = ctx.createBuffer(2, seconds * ctx.sampleRate, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c),
      n = d.length,
      fade = ctx.sampleRate / 2;
    let a = 0,
      p = 0;
    for (let i = 0; i < n; i++) {
      const w = Math.random() * 2 - 1;
      a = (a + 0.03 * w) / 1.03;
      p = 0.6 * p + 0.4 * w;
      d[i] = a * 2.4 + p * 0.28;
    }
    // Blend the end into the start so the loop has no seam.
    for (let i = 0; i < fade; i++) {
      const k = i / fade;
      d[n - fade + i] = d[n - fade + i] * (1 - k) + d[i] * k;
    }
  }
  return b;
}
function layer(type, frequency, q, swell = 0, period = 6) {
  const src = ctx.createBufferSource(),
    f = ctx.createBiquadFilter(),
    g = ctx.createGain(),
    breath = ctx.createGain();
  src.buffer = noise;
  src.loop = true;
  src.loopStart = 0.5; // where the blended tail left off
  f.type = type;
  f.frequency.value = frequency;
  f.Q.value = q;
  g.gain.value = 0;
  src.connect(f).connect(breath).connect(g).connect(muffle);
  if (swell) {
    breath.gain.value = 1 - swell;
    for (const [k, p] of [
      [0.65, period],
      [0.35, period * 0.43],
    ]) {
      const lfo = ctx.createOscillator(),
        depth = ctx.createGain();
      lfo.frequency.value = 1 / p;
      depth.gain.value = swell * k;
      lfo.connect(depth).connect(breath.gain);
      lfo.start();
    }
  }
  src.start(0, Math.random() * 5);
  return g.gain;
}
// Who sings where: town and shore, or the forest and the trails.
const town = [
    "robin",
    "sparrow-1",
    "sparrow-2",
    "vireo-1",
    "vireo-2",
    "vireo-3",
  ],
  forest = ["thrush-1", "thrush-2", "nuthatch", "warbler", "vireo-2"],
  dogs = ["dog-1", "dog-2", "dog-3", "dog-4", "dog-5"],
  // The farm dog, and two that live along Larch Lane.
  kennels = [
    [118, -21],
    [-62, -52],
    [58, -47],
  ],
  loops = { chorus: 0, crickets: 0, frogs: 0 },
  clips = {},
  due = { bird: 0, answer: null, dog: 0, owl: 0, growl: 0 };
let hall;
// Sounds made far off arrive with the echo of the valley.
function echo() {
  const n = ctx.sampleRate * 2.6,
    b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    let low = 0;
    for (let i = 0; i < n; i++) {
      const t = i / ctx.sampleRate;
      low += (Math.random() * 2 - 1 - low) * (0.5 * Math.exp(-t * 1.5) + 0.06);
      d[i] = t < 0.035 ? 0 : low * Math.exp(-t * 2.4);
    }
  }
  const c = ctx.createConvolver();
  c.buffer = b;
  return c;
}
async function gather() {
  const names = [
    ...new Set([...town, ...forest, ...dogs, "owl", "alligator"]),
    ...Object.keys(loops),
  ];
  await Promise.all(
    names.map(async (name) => {
      try {
        const r = await fetch(`/assets/sounds/${name}.mp3`);
        clips[name] = await ctx.decodeAudioData(await r.arrayBuffer());
        if (name in loops) bed(name);
      } catch {
        // The valley is a little quieter without it.
      }
    }),
  );
}
// Two copies half a length apart, fading across each other, hide the seam.
function bed(name) {
  const b = clips[name],
    g = ctx.createGain(),
    half = b.duration / 2;
  g.gain.value = 0;
  g.connect(muffle);
  for (const k of [0, 1]) {
    const src = ctx.createBufferSource(),
      swell = ctx.createGain(),
      curve = ctx.createBufferSource(),
      shape = ctx.createBuffer(1, 1024, ctx.sampleRate),
      d = shape.getChannelData(0);
    for (let i = 0; i < 1024; i++) d[i] = Math.sin((i / 1024) * Math.PI);
    src.buffer = b;
    src.loop = true;
    curve.buffer = shape;
    curve.loop = true;
    curve.playbackRate.value = 1024 / ctx.sampleRate / b.duration;
    swell.gain.value = 0;
    curve.connect(swell.gain);
    src.connect(swell).connect(g);
    const at = ctx.currentTime + 0.05;
    src.start(at, k * half);
    curve.start(at, (k * half * 1024) / ctx.sampleRate / b.duration);
  }
  layers[name] = g.gain;
}
// Play a clip as if from `far` meters away: softer, duller, more echo.
function call(name, volume, pan, far, rate = 1) {
  if (!clips[name] || volume < 0.002) return;
  const src = ctx.createBufferSource(),
    f = ctx.createBiquadFilter(),
    dry = ctx.createGain(),
    wet = ctx.createGain(),
    p = ctx.createStereoPanner(),
    k = Math.min(1, far / 260);
  src.buffer = clips[name];
  src.playbackRate.value = rate;
  f.type = "lowpass";
  f.frequency.value = 9500 * (1 - k) ** 2 + 1700;
  dry.gain.value = volume * (1 - 0.6 * k);
  wet.gain.value = volume * (0.25 + 1.1 * k);
  p.pan.value = Math.max(-0.9, Math.min(0.9, pan));
  src.connect(f).connect(p);
  p.connect(dry).connect(muffle);
  p.connect(wet).connect(hall);
  src.start(ctx.currentTime + 0.03);
  heard.push(name);
  if (heard.length > 60) heard.shift();
}
// The last few calls, for checking what has been playing.
export const heard = [];
const pick = (list) => list[Math.floor(Math.random() * list.length)];
// Browsers allow sound only after a click or a key.
export function wake() {
  if (!sound.on) return;
  if (ctx) return void (ctx.state === "suspended" && ctx.resume());
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  ctx = new Audio();
  master = ctx.createGain();
  master.gain.value = 0;
  muffle = ctx.createBiquadFilter();
  muffle.type = "lowpass";
  muffle.frequency.value = 9000;
  muffle.connect(master).connect(ctx.destination);
  // Things in the same room as you skip the muffling.
  close = ctx.createGain();
  close.connect(master);
  noise = brown(8);
  hiss = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  {
    const d = hiss.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  layers = {
    lap: layer("lowpass", 520, 0.4, 0.55, 5.2),
    brook: layer("bandpass", 1150, 0.5, 0.12, 3),
    wind: layer("lowpass", 300, 0.5, 0.55, 17),
    leaves: layer("bandpass", 2300, 0.45, 0.8, 11),
    fire: layer("lowpass", 180, 0.6, 0.25, 2),
    // Water along a moving hull, the fountain, and the ferry's diesel.
    rush: layer("bandpass", 640, 0.55, 0.35, 1.7),
    fountain: layer("bandpass", 1500, 0.35, 0.12, 1.3),
    // Rain in the open, and the same rain on a roof overhead.
    rain: layer("highpass", 1500, 0.2, 0.16, 7),
    roof: layer("bandpass", 420, 0.35, 0.2, 4),
    engine: layer("lowpass", 105, 1.3, 0.6, 0.17),
    // One slow wave you can breathe with, a runner on snow, and being under.
    tide: layer("lowpass", 640, 0.4),
    runner: layer("bandpass", 900, 0.6, 0.2, 0.7),
    deep: layer("lowpass", 160, 0.7, 0.3, 6),
    stew: layer("lowpass", 700, 1.4, 0.4, 0.23),
    // Wind finding its way between the summit rocks, and a rope overhead.
    keen: layer("bandpass", 610, 7, 0.85, 9),
    hum: layer("lowpass", 120, 3, 0.2, 2.3),
    gust: layer("bandpass", 520, 0.6, 0.6, 4.7),
  };
  voices = makeVoices(ctx, string);
  stage = { gain: ctx.createGain(), pan: ctx.createStereoPanner() };
  stage.gain.connect(stage.pan).connect(master);
  hall = echo();
  hall.connect(muffle);
  gather();
  master.gain.linearRampToValueAtTime(0.5, ctx.currentTime + 2.5);
}
export function setSound(on) {
  sound.on = on;
  try {
    localStorage.setItem("sound", on ? "on" : "off");
  } catch {}
  if (on) wake();
  if (ctx) {
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(on ? 0.5 : 0, ctx.currentTime, 0.25);
  }
}
const bus = () => (ear.room === "cave" ? cavern() : ear.room ? close : muffle);
// Everything in the cave comes back off the walls, longer than it went out.
let hollow = null;
function cavern() {
  if (hollow) return hollow;
  const n = Math.floor(ctx.sampleRate * 3.4),
    b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    let low = 0;
    for (let i = 0; i < n; i++) {
      const t = i / ctx.sampleRate;
      low += (Math.random() * 2 - 1 - low) * (0.55 * Math.exp(-t * 0.9) + 0.05);
      d[i] = t < 0.02 ? 0 : low * Math.exp(-t * 1.75);
    }
    // A few plain echoes ahead of the wash.
    for (const [at, k] of [
      [0.047 + c * 0.012, 0.9],
      [0.121 + c * 0.009, 0.6],
      [0.236 - c * 0.014, 0.4],
    ])
      d[Math.floor(at * ctx.sampleRate)] += k;
  }
  const v = ctx.createConvolver(),
    wet = ctx.createGain();
  v.buffer = b;
  wet.gain.value = 0.75;
  hollow = ctx.createGain();
  hollow.connect(close);
  hollow.connect(v).connect(wet).connect(close);
  return hollow;
}
function burst(at, frequency, length, volume, pan = 0, q = 0.8, sharp = 0.15) {
  const src = ctx.createBufferSource(),
    f = ctx.createBiquadFilter(),
    g = ctx.createGain(),
    p = ctx.createStereoPanner();
  src.buffer = hiss;
  f.type = "bandpass";
  f.frequency.setValueAtTime(frequency, at);
  f.frequency.exponentialRampToValueAtTime(frequency * 0.45, at + length);
  f.Q.value = q;
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(volume, at + length * sharp);
  g.gain.exponentialRampToValueAtTime(0.0001, at + length);
  p.pan.value = pan;
  src.connect(f).connect(g).connect(p).connect(bus());
  src.start(at, Math.random(), length + 0.05);
}
// A short pitched knock. Rising, it is a bubble; falling, a thud.
function tone(at, from, to, length, volume, pan = 0) {
  const o = ctx.createOscillator(),
    g = ctx.createGain(),
    p = ctx.createStereoPanner();
  o.frequency.setValueAtTime(from, at);
  o.frequency.exponentialRampToValueAtTime(to, at + length);
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(volume, at + Math.min(0.006, length * 0.2));
  g.gain.exponentialRampToValueAtTime(0.0001, at + length);
  p.pan.value = pan;
  o.connect(g).connect(p).connect(bus());
  o.start(at);
  o.stop(at + length + 0.02);
}
const any = (a, b) => a + Math.random() * (b - a);
// Most of what we hear as a splash is bubbles ringing, each at its own pitch.
function bubbles(at, n, spread, low, high, volume, pan) {
  for (let i = 0; i < n; i++) {
    const f = any(low, high);
    tone(
      at + any(0, spread),
      f,
      f * any(1.25, 1.9),
      any(0.025, 0.075),
      volume * any(0.3, 1),
      pan + any(-0.12, 0.12),
    );
  }
}
export const kinds = {
  splash(t, v, p) {
    burst(t, 1100, 0.2 + v * 0.14, 0.1 * v, p, 0.5, 0.06);
    burst(t + 0.05, 3200, 0.3 + v * 0.2, 0.035 * v, p, 0.4, 0.3);
    bubbles(t + 0.03, 5 + Math.round(v * 9), 0.35, 380, 1300, 0.05 * v, p);
  },
  dip(t, v, p) {
    burst(t, 800, 0.22, 0.05 * v, p, 0.6, 0.2);
    burst(t + 0.12, 520, 0.55, 0.045 * v, p, 0.7, 0.4);
    bubbles(t + 0.05, 5, 0.5, 260, 760, 0.045 * v, p);
  },
  lift(t, v, p) {
    burst(t, 2300, 0.2, 0.022 * v, p, 0.5, 0.2);
    bubbles(t, 3, 0.16, 700, 1500, 0.028 * v, p);
  },
  drip: (t, v, p) => bubbles(t, 1, 0.02, 900, 2100, 0.03 * v, p),
  plip(t, v, p) {
    bubbles(t, 2, 0.05, 420, 700, 0.09 * v, p);
    burst(t, 2600, 0.07, 0.03 * v, p);
  },
  bump(t, v, p) {
    tone(t, 130, 62, 0.24, 0.3 * v, p);
    burst(t, 420, 0.1, 0.1 * v, p, 1.5, 0.05);
  },
  oarlock(t, v, p) {
    tone(t, 310, 215, 0.05, 0.05 * v, p);
    burst(t, 700, 0.05, 0.035 * v, p, 3, 0.05);
  },
  plunge(t, v, p) {
    burst(t, 520, 0.7, 0.34 * v, p, 0.4, 0.04);
    burst(t + 0.05, 2400, 0.6, 0.09 * v, p, 0.4, 0.15);
    tone(t, 150, 48, 0.32, 0.3 * v, p);
    bubbles(t + 0.18, 22, 0.9, 180, 900, 0.07 * v, p);
  },
  wade(t, v, p) {
    burst(t, 900, 0.26, 0.055 * v, p, 0.5, 0.35);
    bubbles(t + 0.08, 4, 0.2, 420, 1100, 0.04 * v, p);
  },
  // Water on hot stones.
  hiss(t, v, p) {
    burst(t, 5200, 2.6, 0.16 * v, p, 0.3, 0.04);
    burst(t + 0.05, 2600, 1.6, 0.09 * v, p, 0.4, 0.1);
  },
  creak(t, v, p) {
    for (let i = 0; i < 5; i++)
      tone(t + i * 0.055, any(210, 250) + i * 9, 190, 0.04, 0.022 * v, p);
  },
  shutter(t, v, p) {
    burst(t, 3400, 0.018, 0.16 * v, p, 2, 0.05);
    burst(t + 0.07, 2100, 0.026, 0.12 * v, p, 2, 0.05);
  },
  paw(t, v, p) {
    burst(t, any(1500, 2400), 0.022, 0.018 * v, p, 1.5, 0.1);
  },
  shake(t, v, p) {
    for (let i = 0; i < 11; i++)
      burst(t + i * 0.075, any(1300, 2100), 0.06, 0.03 * v, p, 0.7, 0.4);
  },
  bark: (t, v, p) => call(pick(dogs), 0.5 * v, p, 6, 1.05),
  // A heron put out about something.
  croak(t, v, p) {
    for (let i = 0; i < 9; i++) {
      tone(t + i * 0.034, 260 - i * 7, 170, 0.03, 0.09 * v, p);
      burst(t + i * 0.034, 950, 0.028, 0.06 * v, p, 2.4, 0.2);
    }
  },
  // Thin and high, and a long way up.
  cry(t, v, p) {
    for (const [d, f, l] of [
      [0, 2350, 0.2],
      [0.3, 2500, 0.16],
      [0.52, 2450, 0.34],
    ]) {
      const o = ctx.createOscillator(),
        g = ctx.createGain(),
        a = ctx.createStereoPanner();
      o.frequency.setValueAtTime(f, t + d);
      o.frequency.exponentialRampToValueAtTime(f * 0.78, t + d + l);
      g.gain.setValueAtTime(0, t + d);
      g.gain.linearRampToValueAtTime(0.05 * v, t + d + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d + l);
      a.pan.value = p;
      o.connect(g).connect(a);
      a.connect(muffle);
      a.connect(hall);
      o.start(t + d);
      o.stop(t + d + l + 0.05);
    }
  },
  // Blades and hooves.
  skate(t, v, p) {
    burst(t, any(2600, 3600), 0.34, 0.05 * v, p, 0.9, 0.3);
    burst(t + 0.02, 900, 0.22, 0.03 * v, p, 1.2, 0.2);
  },
  hoof(t, v, p) {
    tone(t, any(210, 260), 120, 0.05, 0.13 * v, p);
    burst(t, any(900, 1300), 0.04, 0.08 * v, p, 2.2, 0.05);
  },
  clop(t, v, p) {
    tone(t, 120, 70, 0.07, 0.13 * v, p);
    burst(t, 520, 0.08, 0.05 * v, p, 0.8, 0.1);
  },
  snort(t, v, p) {
    for (let i = 0; i < 9; i++)
      burst(
        t + i * 0.036,
        620 - i * 24,
        0.045,
        0.09 * v * (1 - i / 11),
        p,
        0.9,
        0.3,
      );
  },
  // A bear letting you know that it knows.
  huff(t, v, p) {
    for (const [d, f] of [
      [0, 340],
      [0.42, 290],
    ]) {
      burst(t + d, f, 0.3, 0.3 * v, p, 0.8, 0.06);
      burst(t + d, f * 3.2, 0.2, 0.05 * v, p, 0.6, 0.08);
    }
  },
  ice(t, v, p) {
    burst(t, any(2200, 3000), 0.09, 0.03 * v, p, 1.4, 0.2);
    tone(t, 300, 180, 0.03, 0.02 * v, p);
  },
  pick(t, v, p) {
    burst(t, 2600, 0.035, 0.07 * v, p, 2, 0.1);
    burst(t + 0.05, 3600, 0.16, 0.02 * v, p, 0.5, 0.4);
  },
  scrunch(t, v, p) {
    for (let i = 0; i < 12; i++)
      burst(t + i * 0.05, any(700, 1500), 0.08, 0.05 * v, p, 1.4, 0.3);
  },
  whistle(t, v, p) {
    const o = ctx.createOscillator(),
      g = ctx.createGain(),
      a = ctx.createStereoPanner();
    o.frequency.setValueAtTime(880, t);
    o.frequency.exponentialRampToValueAtTime(1720, t + 1.1);
    o.frequency.setValueAtTime(1720, t + 2.2);
    o.frequency.exponentialRampToValueAtTime(700, t + 2.9);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.022 * v, t + 1.2);
    g.gain.setValueAtTime(0.022 * v, t + 2.2);
    g.gain.linearRampToValueAtTime(0, t + 2.9);
    a.pan.value = p;
    o.connect(g).connect(a).connect(bus());
    o.start(t);
    o.stop(t + 3);
    burst(t + 0.6, 4200, 2.2, 0.03 * v, p, 0.6, 0.5);
  },
  pour(t, v, p) {
    burst(t, 1300, 2, 0.04 * v, p, 1.4, 0.2);
    bubbles(t, 26, 1.9, 520, 1500, 0.03 * v, p);
  },
  sip(t, v, p) {
    burst(t, 2900, 0.26, 0.02 * v, p, 1.6, 0.7);
    tone(t + 0.42, 240, 150, 0.08, 0.02 * v, p);
  },
  dough(t, v, p) {
    tone(t, 105, 62, 0.13, 0.17 * v, p);
    burst(t, 380, 0.17, 0.07 * v, p, 0.7, 0.25);
  },
  crunch(t, v, p) {
    for (let i = 0; i < 8; i++)
      burst(
        t + i * any(0.02, 0.05),
        any(1800, 4200),
        0.03,
        0.06 * v,
        p,
        1.8,
        0.1,
      );
  },
  sizzle(t, v, p) {
    for (let i = 0; i < 22; i++)
      burst(t + any(0, 1.6), any(3200, 6200), 0.05, 0.018 * v, p, 1.2, 0.2);
  },
  // Hands, a lawn or a hall full of them.
  clap(t, v, p) {
    for (let i = 0; i < 90; i++) {
      const at = any(0, 3.4) ** 1.0,
        fade = at < 0.4 ? at / 0.4 : 1 - (at - 0.4) / 3.2;
      burst(
        t + at,
        any(900, 1900),
        0.03,
        0.06 * v * fade,
        p + any(-0.3, 0.3),
        1.3,
        0.05,
      );
    }
  },
  bubble(t, v, p) {
    bubbles(t, 22, 1.5, 150, 620, 0.055 * v, p);
    burst(t, 420, 1.3, 0.03 * v, p, 0.5, 0.2);
  },
  // Air through a regulator.
  inhale: (t, v, p) => burst(t, 1500, 1.25, 0.028 * v, p, 1.4, 0.45),
  // A drop falling a long way into still water, in a stone room.
  echo(t, v, p) {
    const f = any(620, 1300);
    [0, 0.21, 0.4, 0.63].forEach((d, i) =>
      tone(
        t + d,
        f,
        f * 1.5,
        0.07,
        (0.07 * v) / (1 + i * 1.6),
        p * (i % 2 ? -1 : 1),
      ),
    );
  },
  bats(t, v, p) {
    for (let i = 0; i < 9; i++)
      burst(
        t + i * 0.06 + any(0, 0.03),
        any(900, 1500),
        0.035,
        0.03 * v,
        p,
        1.2,
        0.3,
      );
    for (let i = 0; i < 4; i++) {
      const f = any(5200, 7400);
      tone(t + any(0, 0.7), f, f * 0.7, 0.04, 0.008 * v, p);
    }
  },
  // A steel gate snapping shut on a cable or a rung.
  clip(t, v, p) {
    tone(t, 2300, 2100, 0.05, 0.03 * v, p);
    tone(t + 0.05, 3100, 2900, 0.07, 0.024 * v, p);
    burst(t, 4200, 0.02, 0.05 * v, p, 3, 0.1);
  },
  shimmer(t, v, p) {
    [0, 4, 7, 12, 16].forEach((n, i) =>
      tone(
        t + i * 0.09,
        523 * 2 ** (n / 12),
        523 * 2 ** (n / 12),
        1.7,
        0.017 * v,
        p,
      ),
    );
  },
  whoosh: (t, v, p) => burst(t, 2400, 0.42, 0.045 * v, p, 1.1, 0.45),
  reel(t, v, p) {
    for (let i = 0; i < 3; i++)
      burst(t + i * 0.034, 3400, 0.014, 0.05 * v, p, 4, 0.1);
  },
  door(t, v, p) {
    burst(t, 1900, 0.03, 0.07 * v, p, 3, 0.05);
    tone(t + 0.13, 120, 70, 0.18, 0.18 * v, p);
    burst(t + 0.13, 360, 0.12, 0.06 * v, p, 1, 0.05);
  },
  sit(t, v, p) {
    burst(t, 520, 0.24, 0.028 * v, p, 0.5, 0.35);
    tone(t + 0.07, 135, 92, 0.1, 0.06 * v, p);
  },
  horn(t, v) {
    // Two reeds a third apart, coming back off the mountains.
    for (const f of [155, 196]) {
      const o = ctx.createOscillator(),
        cut = ctx.createBiquadFilter(),
        g = ctx.createGain();
      o.type = "sawtooth";
      o.frequency.value = f;
      cut.type = "lowpass";
      cut.frequency.value = 520;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.055 * v, t + 0.25);
      g.gain.setValueAtTime(0.055 * v, t + 1.5);
      g.gain.linearRampToValueAtTime(0, t + 2);
      o.connect(cut).connect(g);
      g.connect(muffle);
      g.connect(hall);
      o.start(t);
      o.stop(t + 2.1);
    }
  },
  wood(t, v, p) {
    tone(t, any(165, 195), 95, 0.09, 0.11 * v, p);
    burst(t, any(480, 620), 0.05, 0.05 * v, p, 1.6, 0.06);
  },
  cobble(t, v, p) {
    tone(t, 125, 80, 0.045, 0.05 * v, p);
    burst(t, any(1500, 2100), 0.035, 0.032 * v, p, 1.2, 0.08);
    burst(t + 0.05, 1200, 0.05, 0.012 * v, p, 0.8);
  },
  gravel(t, v, p) {
    for (let i = 0; i < 7; i++)
      burst(
        t + any(0, 0.13),
        any(1700, 4200),
        0.035,
        any(0.01, 0.034) * v,
        p,
        1.4,
      );
  },
  dirt(t, v, p) {
    tone(t, 110, 70, 0.05, 0.045 * v, p);
    burst(t, 900, 0.1, 0.02 * v, p, 0.6);
  },
  snow(t, v, p) {
    for (let i = 0; i < 5; i++)
      burst(t + i * 0.022, any(900, 1700), 0.05, 0.022 * v, p, 1.8, 0.3);
    tone(t, 95, 70, 0.07, 0.03 * v, p);
  },
  // Rolls in from far away: a crack softened by distance, then the mountains.
  thunder(t, v, p) {
    const f = ctx.createBiquadFilter(),
      out = ctx.createStereoPanner(),
      long = 4.5 + Math.random() * 3;
    f.type = "lowpass";
    f.frequency.setValueAtTime(150 + 260 * v, t);
    f.frequency.exponentialRampToValueAtTime(60, t + long);
    out.pan.value = p;
    f.connect(out).connect(muffle);
    out.connect(hall);
    for (let i = 0; i < 6; i++) {
      const src = ctx.createBufferSource(),
        g = ctx.createGain(),
        at = t + (i ? any(0.1, long * 0.6) : 0),
        l = any(0.9, 2.6);
      src.buffer = noise;
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(any(0.35, 0.8) * v, at + any(0.08, 0.5));
      g.gain.exponentialRampToValueAtTime(0.0001, at + l);
      src.connect(g).connect(f);
      src.start(at, any(0, 4), l + 0.1);
    }
  },
  grass(t, v, p) {
    burst(t, any(2300, 3100), 0.17, 0.013 * v, p, 0.5, 0.4);
    burst(t, 420, 0.08, 0.018 * v, p, 0.7);
  },
};
// A bell is several notes at once, each dying away at its own pace.
const partials = [
  [0.5, 0.5, 1],
  [1, 1, 0.62],
  [1.19, 0.7, 0.5],
  [1.5, 0.35, 0.4],
  [2, 0.75, 0.36],
  [2.52, 0.3, 0.22],
  [3.01, 0.24, 0.16],
  [4.17, 0.16, 0.09],
];
function ring(t, f, length, volume, pan, out, wet = 0) {
  const p = ctx.createStereoPanner(),
    all = ctx.createGain();
  p.pan.value = pan;
  all.connect(p).connect(out);
  if (wet) {
    const w = ctx.createGain();
    w.gain.value = wet;
    p.connect(w).connect(hall);
  }
  for (const [k, v, l] of partials) {
    // Two nearly equal notes beat against each other, as in any real bell.
    for (const off of [1, 1.0018]) {
      const o = ctx.createOscillator(),
        g = ctx.createGain();
      o.frequency.value = f * k * off;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(volume * v * 0.5, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + length * l);
      o.connect(g).connect(all);
      o.start(t);
      o.stop(t + length * l + 0.05);
    }
  }
}
// A long breath of filtered noise that swells and falls.
function breathe(t, low, high, length, volume, pan, q = 0.5, attack = 0.2) {
  const src = ctx.createBufferSource(),
    f = ctx.createBiquadFilter(),
    g = ctx.createGain(),
    p = ctx.createStereoPanner();
  src.buffer = noise;
  src.loop = true;
  f.type = "bandpass";
  f.Q.value = q;
  f.frequency.setValueAtTime(low, t);
  f.frequency.linearRampToValueAtTime(high, t + length * attack);
  f.frequency.linearRampToValueAtTime(low, t + length);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(volume, t + length * attack);
  g.gain.setValueAtTime(volume, t + length * 0.65);
  g.gain.linearRampToValueAtTime(0, t + length);
  p.pan.value = pan;
  src.connect(f).connect(g).connect(p).connect(bus());
  src.start(t, any(0, 4), length + 0.1);
}
Object.assign(kinds, {
  // St. Anne's, over the roofs and back off the mountain.
  toll: (t, v, p) => ring(t, 233, 7.5, 0.13 * v, p, muffle, 0.9),
  cowbell(t, v, p) {
    const f = any(395, 560);
    for (let i = 0, at = t; i < 1 + Math.random() * 3; i++) {
      tone(at, f, f * 0.995, 0.5, 0.026 * v, p);
      tone(at, f * 1.51, f * 1.5, 0.32, 0.022 * v, p);
      tone(at, f * 2.63, f * 2.62, 0.13, 0.012 * v, p);
      at += any(0.16, 0.5);
    }
  },
  // Struck under water, it is mostly felt. It skips the muffling of the lake.
  sunken(t, v, p) {
    ring(t, 98, 9, 0.3 * v, p, close);
    burst(t, 300, 0.12, 0.05 * v, p, 1.2, 0.05);
  },
  burner(t, v, p) {
    breathe(t, 210, 520, 1.75, 0.55 * v, p, 0.45, 0.07);
    breathe(t, 1500, 2600, 1.6, 0.09 * v, p, 0.4, 0.05);
  },
  wicker(t, v, p) {
    for (let i = 0; i < 7; i++)
      burst(
        t + i * any(0.05, 0.09),
        any(700, 1300),
        0.035,
        0.02 * v,
        p,
        4,
        0.2,
      );
  },
  clack(t, v, p) {
    for (let i = 0; i < 6; i++) {
      tone(t + i * 0.17, 150, 82, 0.09, 0.11 * v, p);
      burst(t + i * 0.17, 1500, 0.03, 0.04 * v, p, 3, 0.05);
    }
  },
  chain(t, v, p) {
    burst(t, any(3400, 4200), 0.012, 0.018 * v, p, 5, 0.1);
    burst(t + 0.05, 2500, 0.012, 0.01 * v, p, 5, 0.1);
  },
  bikebell(t, v, p) {
    for (const d of [0, 0.13, 0.52, 0.65]) {
      tone(t + d, 2093, 2090, 0.55, 0.035 * v, p);
      tone(t + d, 2794, 2790, 0.34, 0.017 * v, p);
      tone(t + d, 5230, 5220, 0.12, 0.007 * v, p);
    }
  },
  luff(t, v, p) {
    for (let i = 0; i < 4; i++) {
      burst(
        t + i * any(0.05, 0.08),
        any(300, 620),
        0.07,
        0.085 * v,
        p,
        0.8,
        0.12,
      );
      burst(t + i * 0.065, 1900, 0.03, 0.013 * v, p, 0.8, 0.1);
    }
  },
  gybe(t, v, p) {
    burst(t, 900, 0.5, 0.05 * v, p, 0.7, 0.6);
    tone(t + 0.42, 140, 66, 0.2, 0.2 * v, p);
    burst(t + 0.42, 420, 0.16, 0.1 * v, p, 0.9, 0.05);
  },
  brush(t, v, p) {
    burst(t, any(1700, 2600), any(0.18, 0.4), 0.02 * v, p, 0.8, 0.45);
  },
  page(t, v, p) {
    burst(t, 2600, 0.24, 0.036 * v, p, 0.7, 0.6);
    burst(t + 0.2, 1500, 0.1, 0.03 * v, p, 0.8, 0.1);
  },
  pitch(t, v, p) {
    for (let i = 0; i < 4; i++)
      burst(t + i * 0.22, any(700, 1300), 0.26, 0.05 * v, p, 0.6, 0.45);
    for (const d of [1.05, 1.32, 1.6]) {
      tone(t + d, 420, 330, 0.05, 0.06 * v, p);
      burst(t + d, 1500, 0.03, 0.04 * v, p, 2, 0.05);
    }
  },
  simmer: (t, v, p) => bubbles(t, 5, 0.7, 170, 480, 0.026 * v, p),
  soak(t, v, p) {
    burst(t, 620, 0.9, 0.05 * v, p, 0.5, 0.4);
    bubbles(t + 0.15, 9, 0.8, 260, 900, 0.035 * v, p);
  },
  // Otters talk all the time, in small high whistles.
  chirp(t, v, p) {
    for (let i = 0, at = t; i < 2 + Math.random() * 3; i++) {
      const f = any(2100, 2900);
      tone(at, f, f * 1.28, 0.09, 0.022 * v, p);
      at += any(0.13, 0.24);
    }
  },
  scold(t, v, p) {
    for (let i = 0; i < 7; i++)
      burst(t + i * 0.085, 2300 - i * 60, 0.045, 0.05 * v, p, 3.5, 0.12);
  },
  scratch(t, v, p) {
    for (let i = 0; i < 9; i++)
      burst(t + i * 0.07, any(2200, 3800), 0.03, 0.026 * v, p, 2, 0.1);
  },
  thump: (t, v, p) => tone(t, 115, 62, 0.09, 0.12 * v, p),
  cork(t, v, p) {
    burst(t, 1700, 0.1, 0.03 * v, p, 1, 0.3);
    tone(t + 0.05, 520, 380, 0.05, 0.03 * v, p);
  },
});
kinds.paved = kinds.cobble;
// How far a sound carries, where that is not the usual 45 meters.
const carries = {
  toll: 1000,
  cowbell: 190,
  sunken: 70,
  burner: 260,
  wicker: 12,
  clack: 45,
  chain: 16,
  bikebell: 70,
  brush: 9,
  page: 9,
  pitch: 35,
  simmer: 26,
  soak: 30,
  chirp: 55,
  scold: 30,
  scratch: 24,
  thump: 26,
  skate: 40,
  hoof: 60,
  clop: 40,
  snort: 45,
  huff: 50,
  clap: 90,
  whistle: 60,
  sip: 10,
  pick: 12,
  echo: 40,
  bats: 24,
  clip: 22,

  cry: 420,
  croak: 120,
  plunge: 90,
  creak: 14,
  paw: 13,
  shake: 18,
  wade: 25,
  thunder: 1e5,
  horn: 900,
  bump: 60,
  drip: 14,
  reel: 20,
  plip: 25,
};
for (const k of [
  "wood",
  "cobble",
  "paved",
  "gravel",
  "dirt",
  "grass",
  "snow",
  "ice",
])
  carries[k] = 16;
// Called every frame. Indoors, these are the room's own coordinates.
export const hearFrom = (x, z, heading, room) =>
  Object.assign(ear, { x, z, heading, room });
const louder = { dip: 2, lift: 1.8, drip: 1.5 };
for (const k of ["wood", "cobble", "paved", "gravel", "dirt", "grass", "snow"])
  louder[k] = 1.7;
export const played = {};
// Something happened at x, z. Callers share the listener's room.
export function cue(kind, x, z, volume = 1) {
  if (!ctx || ctx.state !== "running") return;
  const dx = x - ear.x,
    dz = z - ear.z,
    d = Math.hypot(dx, dz),
    v =
      near(Math.max(0, d - 1.5), carries[kind] || 45) *
      volume *
      (louder[kind] || 1);
  if (v < 0.02) return;
  const pan =
    ((dx * Math.cos(ear.heading) - dz * Math.sin(ear.heading)) /
      Math.max(d, 1.5)) *
    0.7;
  played[kind] = (played[kind] || 0) + 1;
  kinds[kind](ctx.currentTime + 0.005, v, pan);
}
// Strings, plucked: a burst of noise chasing its own tail (Karplus and Strong).
const strings = new Map();
function string(f) {
  if (!strings.has(f)) {
    const n = Math.floor(ctx.sampleRate * 2.6),
      b = ctx.createBuffer(1, n, ctx.sampleRate),
      d = b.getChannelData(0),
      long = Math.round(ctx.sampleRate / f);
    let low = 0;
    for (let i = 0; i < long; i++) {
      low += (Math.random() * 2 - 1 - low) * 0.42;
      d[i] = low;
    }
    for (let i = long; i < n; i++)
      d[i] =
        (d[i - long] * 0.5 + d[i - long + 1 - (i === long)] * 0.5) * 0.9965;
    for (let i = 0; i < n; i++) d[i] *= Math.min(1, (n - i) / 9000);
    strings.set(f, b);
  }
  return strings.get(f);
}
// G, E minor, C, D: fingerpicked slowly, never quite the same twice.
const chords = [
    [98, 146.8, 196, 246.9, 293.7, 392],
    [82.4, 146.8, 196, 246.9, 329.6, 392],
    [130.8, 164.8, 196, 261.6, 329.6, 392],
    [146.8, 185, 220, 293.7, 370, 440],
  ],
  picking = [0, 3, 4, 2, 5, 3, 4, 2],
  beat = 0.416;
let playing = { at: 0, n: 0 };
function guitar(volume, pan) {
  const now = ctx.currentTime;
  if (volume < 0.01) return;
  if (playing.at < now - 1) playing = { at: now + 0.1, n: 0 };
  while (playing.at < now + 0.3) {
    const n = playing.n++,
      chord = chords[Math.floor(n / 8) % 4],
      k = picking[n % 8];
    if (k === 0 || Math.random() > 0.14) {
      const src = ctx.createBufferSource(),
        g = ctx.createGain(),
        p = ctx.createStereoPanner();
      src.buffer = string(chord[k]);
      g.gain.value = volume * any(0.55, 0.95) * (k ? 0.75 : 1);
      p.pan.value = pan;
      src.connect(g).connect(p);
      p.connect(muffle);
      src.start(playing.at + any(0, 0.012));
      played.guitar = (played.guitar || 0) + 1;
    }
    playing.at += beat * (n % 2 ? 1.04 : 0.96);
  }
}
// One note of your own, and the chord that follows it around.
let drone = { at: 0, n: 0 };
export function note(kind, k) {
  if (!ctx || ctx.state !== "running") return;
  const now = ctx.currentTime,
    out = ctx.createGain(),
    room = ctx.createGain();
  out.gain.value = kind === "piano" ? 0.55 : 0.5;
  room.gain.value = ear.room === "church" ? 0.5 : 0.12;
  out.connect(master);
  out.connect(room).connect(hall_());
  voices[kind](keyboard[k], now + 0.004, any(0.8, 1), out);
  // Under a melody, every couple of seconds, something low to lean on.
  if (now - drone.at > 2.2) {
    if (now - drone.at > 9) drone.n = 0;
    const low = [43, 40, 48, 50][drone.n++ % 4];
    drone.at = now;
    voices[kind](low, now + 0.01, 0.55, out);
    voices[kind](low + 7, now + 0.05, 0.3, out);
  }
  played.notes = (played.notes || 0) + 1;
}
// The echo, unmuffled, for things in the same room.
let wide = null;
const hall_ = () => {
  if (!wide) {
    wide = ctx.createConvolver();
    wide.buffer = hall.buffer;
    wide.connect(master);
  }
  return wide;
};
// One wave in, one wave out.
export function swell(inward, seconds, high = false) {
  if (!ctx || ctx.state !== "running") return;
  const g = layers.tide,
    now = ctx.currentTime;
  g.cancelScheduledValues(now);
  g.setTargetAtTime(inward ? (high ? 0.42 : 0.6) : 0.03, now, seconds / 2.6);
}
export function calm() {
  if (ctx) layers?.tide.setTargetAtTime(0, ctx.currentTime, 0.8);
}
const near = (d, reach) => Math.max(0, 1 - d / reach) ** 2;
const hump = (m, a, b, c, d) =>
  Math.max(0, Math.min(1, (m - a) / (b - a), (d - m) / (d - c)));
// `at` is where the listener is; `up` is how high above the lake.
export function listen({
  x,
  z,
  up,
  room,
  minute,
  heading = 0,
  blaze = 0,
  beast,
  hull = 0,
  ferry,
  rain = 0,
  storm = 0,
  winter = 0,
  music = null,
  // [kind, volume, where] for anything more than one guitar.
  tune = null,
  pyre = null,
  under = 0,
  sled = 0,
  boil = 0,
  breath = null,
  // Cows with bells, water warm enough to steam, wind in a sail, a rope
  // overhead, and how far above the ground you are.
  cows = null,
  spring = 0,
  sail = 0,
  rope = 0,
  aloft = 0,
  // How far into the cave.
  into = 0,
}) {
  if (!ctx || ctx.state !== "running") return;
  const now = ctx.currentTime,
    set = (k, v) => {
      if (!layers[k] || Math.abs((level[k] ?? -1) - v) < 0.002) return;
      level[k] = v;
      layers[k].setTargetAtTime(v, now, 0.8);
    },
    // Left or right of where the camera looks.
    side = ([u, w]) => {
      const dx = u - x,
        dz = w - z,
        d = Math.hypot(dx, dz) || 1;
      return ((dx * Math.cos(heading) - dz * Math.sin(heading)) / d) * 0.8;
    };
  const wet = Math.hypot((x - lake.x) / lake.rx, (z - lake.z) / lake.rz) < 1,
    high = near(Math.max(0, up - 3), 190),
    land = Math.min(1, Math.max(0, up - 40) / 220),
    offshore = wet ? near(z - shore(x), 230) : 1,
    wooded = Math.min(1, Math.max(0, (-z - 40) / 60)) * (1 - land * 0.6);
  set("deep", under * 0.9);
  set("runner", Math.min(0.5, sled * 0.055));
  set("stew", Math.max(boil * 0.3, spring * 0.13));
  set("hum", rope * 0.4);
  set("gust", sail * 0.34);
  set("keen", room || under ? 0 : (land ** 2 * 0.4 + storm * 0.1) * 0.5);
  set(
    "lap",
    (breath ? 0.25 : 1) *
      (wet ? 0.42 : near(Math.abs(z - shore(x)), 60) * 0.5) *
      high,
  );
  const brook = streamAt(x, z).d;
  set(
    "brook",
    Math.max(
      brook < 9 ? 0.05 + near(brook, 11) * 0.3 : 0,
      // All the way up the face, not only at the foot of it.
      (near(
        distance(
          [x, z],
          [
            middle(Math.min(-224, Math.max(-300, z))),
            Math.min(-224, Math.max(-300, z)),
          ],
        ),
        75,
      ) *
        near(aloft, 120) *
        near(into, 26) *
        0.75) /
        (high || 1),
    ) * high,
  );
  // A light breeze, more of it on the water and up high.
  set(
    "wind",
    0.1 +
      land * 0.34 +
      (wet ? 0.05 : 0) +
      storm * 0.16 +
      Math.min(0.2, aloft * 0.004),
  );
  set("rain", room ? 0 : rain * 0.3 * (1 - land * 0.5));
  set("roof", room ? rain * 1.1 : rain * 0.12);
  set("leaves", (0.022 + wooded * 0.05) * (1 - land * 0.7) * offshore);
  const hearth = near(distance([x, z], [campfire.x, campfire.z]), 26) * blaze,
    big = pyre ? near(distance([x, z], pyre), 60) * pyre[2] * 1.6 : 0,
    fire = room === "hut" ? 1 : room ? 0 : Math.max(hearth, big);
  set("fire", fire * 0.42);
  set("rush", Math.min(0.5, Math.abs(hull) * 0.16));
  set("fountain", near(distance([x, z], fountain), 24) * 0.2 * high);
  if (ferry)
    set(
      "engine",
      near(distance([x, z], [ferry.x, ferry.z]), 190) *
        (0.1 + 0.5 * (ferry.way || 0)),
    );
  muffle.frequency.setTargetAtTime(
    under ? 380 : room === "cave" ? 420 : room ? 650 : 12000,
    now,
    under ? 0.08 : 0.35,
  );
  if (tune) {
    const [kind, volume, at] = tune,
      d = at && !room ? near(distance([x, z], at), 70) : 1;
    stage.gain.gain.setTargetAtTime(volume * d * (under ? 0.1 : 1), now, 0.4);
    stage.pan.pan.setTargetAtTime(at && !room ? side(at) * 0.6 : 0, now, 0.4);
    if (d > 0.01) played.beats = perform(ctx, voices, kind, 0.6, stage.gain);
  } else stage.gain.gain.setTargetAtTime(0, now, 0.6);

  // Birds go quiet in the rain and leave for the winter. So do the crickets.
  const hush = (1 - Math.min(1, rain * 2)) * (1 - winter * 0.8),
    warm = (1 - Math.min(1, rain * 2)) * (1 - winter);
  const day = hush * hump(minute, 285, 350, 1150, 1235),
    dawn = hush * hump(minute, 285, 330, 450, 600),
    dusk = hush * hump(minute, 1040, 1100, 1150, 1230),
    dark =
      minute > 720
        ? hump(minute, 1150, 1240, 1500, 1501)
        : hump(-minute, -330, -270, 1, 2),
    out = room ? 0.35 : 1;
  set(
    "chorus",
    (0.15 * day + 0.42 * dawn + 0.16 * dusk) * offshore * (1 - land * 0.75),
  );
  set("crickets", 0.1 * warm * dark * offshore * (1 - land * 0.8));
  set(
    "frogs",
    0.1 * (1 - winter) * dark * near(Math.abs(z - shore(x)), 90) * high,
  );
  if (music)
    guitar(
      0.34 * near(distance([x, z], music), 55) * (room ? 0.3 : 1),
      side(music) * 0.7,
    );
  if (now > due.bird) {
    if (due.bird && !room && Math.random() < day) {
      const here = Math.random() < Math.max(wooded, 0.15) ? forest : town,
        name = pick(here),
        far = 15 + Math.random() * 110,
        pan = Math.random() * 1.6 - 0.8,
        volume = (0.42 * offshore * (1 - land * 0.6)) / (1 + far / 28),
        rate = 0.96 + Math.random() * 0.08;
      call(name, volume, pan, far, rate);
      // Now and then a neighbor answers from farther off.
      if (Math.random() < 0.4)
        due.answer = {
          at: now + 2.6 + Math.random() * 2,
          run: () => call(name, volume * 0.5, -pan, far + 90, rate * 1.03),
        };
    }
    due.bird = now + 3 + Math.random() * (dawn + dusk > 0.5 ? 5 : 11);
  }
  if (due.answer && now > due.answer.at) {
    due.answer.run();
    due.answer = null;
  }
  // Dogs carry a long way over water, and always from the same houses.
  if (now > due.dog) {
    if (due.dog && minute > 390 && minute < 1360) {
      const home = pick(kennels),
        d = distance([x, z], home),
        volume = (0.15 * out) / (1 + d / 130);
      call(
        pick(dogs),
        volume,
        side(home),
        120 + d * 0.6,
        0.94 + Math.random() * 0.1,
      );
    }
    due.dog =
      now + (due.dog ? 38 + Math.random() * 70 : 9 + Math.random() * 14);
  }
  if (now > due.owl) {
    if (due.owl && dark > 0.6 && !room)
      call("owl", 0.13 * offshore, Math.random() * 1.6 - 0.8, 130);
    due.owl = now + 22 + Math.random() * 45;
  }
  // The hour, from the church, except when it would wake people.
  const hour = Math.floor(minute / 60);
  if (due.hour == null || (hour !== due.hour && minute % 60 > 3))
    due.hour = hour;
  if (hour !== due.hour) {
    due.hour = hour;
    if (hour >= 7 && hour <= 22) {
      const n = hour % 12 || 12,
        d = distance([x, z], spots.church),
        v =
          near(Math.max(0, d - 12), carries.toll) *
          (room ? 0.4 : 1) *
          (under ? 0.15 : 1);
      if (v > 0.015) {
        for (let i = 0; i < n; i++)
          kinds.toll(now + 0.1 + i * 2.35, v, room ? 0 : side(spots.church));
        played.toll = (played.toll || 0) + n;
      }
    }
  }
  if (now > (due.cow || 0)) {
    if (
      due.cow &&
      cows?.length &&
      !room &&
      !under &&
      minute > 330 &&
      minute < 1290
    )
      cue("cowbell", ...pick(cows));
    due.cow = now + 1.6 + Math.random() * 5;
  }
  if (now > due.growl) {
    const d = beast ? distance([x, z], beast) : 999;
    if (due.growl && d < 60 && !room)
      call("alligator", 0.34 * near(d, 75), side(beast), d * 0.8);
    due.growl = now + 24 + Math.random() * 30;
  }
  if (now > nextCrackle) {
    if (fire > 0.02)
      burst(
        now,
        1800 + Math.random() * 2500,
        0.03 + Math.random() * 0.05,
        0.5 * Math.random() * fire,
      );
    nextCrackle = now + 0.08 + Math.random() * 0.7;
  }
}
