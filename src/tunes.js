// Music made on the spot: the band on Fridays, the piano under a silent film,
// carols beneath the linden, and whatever you care to play yourself.
const any = (a, b) => a + Math.random() * (b - a);
const midi = (n) => 440 * 2 ** ((n - 69) / 12);
let strings = null;
export function makeVoices(ctx, pluck) {
  strings = pluck;
  // Everything ends in `out`, a node that already carries volume and pan.
  function shape(at, peak, attack, hold, release, out) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(peak, at + attack);
    g.gain.setValueAtTime(peak, at + attack + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, at + attack + hold + release);
    g.connect(out);
    return g;
  }
  function wave(type, f, at, until, to, detune = 0) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = f;
    o.detune.value = detune;
    o.connect(to);
    o.start(at);
    o.stop(until);
    return o;
  }
  return {
    // Hammers and felt: a few partials, the high ones gone first.
    piano(n, at, v, out) {
      const f = midi(n),
        long = 3.4 - (n - 48) * 0.035;
      [1, 2.001, 3.004, 4.01, 5.02].forEach((k, i) => {
        const l = Math.max(0.25, long / (1 + i * 0.75)),
          g = shape(at, (v * 0.3) / (1 + i * 1.7) ** 1.35, 0.004, 0, l, out);
        wave("sine", f * k, at, at + l + 0.05, g, i ? 0 : any(-2, 2));
      });
    },
    guitar(n, at, v, out) {
      const src = ctx.createBufferSource(),
        g = ctx.createGain();
      src.buffer = strings(midi(n));
      g.gain.value = v * 0.85;
      src.connect(g).connect(out);
      src.start(at);
    },
    bass(n, at, v, out) {
      const g = shape(at, v * 0.5, 0.012, 0.05, 0.75, out);
      wave("sine", midi(n), at, at + 0.9, g);
      wave(
        "triangle",
        midi(n) * 2,
        at,
        at + 0.4,
        shape(at, v * 0.07, 0.006, 0, 0.3, out),
      );
    },
    accordion(n, at, v, out, long = 0.8) {
      const cut = ctx.createBiquadFilter();
      cut.type = "lowpass";
      cut.frequency.value = 1500;
      cut.connect(out);
      const g = shape(
        at,
        v * 0.09,
        0.07,
        Math.max(0.05, long - 0.2),
        0.16,
        cut,
      );
      for (const d of [-7, 6])
        wave("sawtooth", midi(n), at, at + long + 0.2, g, d);
    },
    // Three or four people singing "ah", not quite together.
    choir(n, at, v, out, long = 1.4) {
      for (const [q, k] of [
        [760, 1],
        [1180, 0.45],
      ]) {
        const f = ctx.createBiquadFilter();
        f.type = "bandpass";
        f.frequency.value = q;
        f.Q.value = 2.6;
        f.connect(out);
        for (let i = 0; i < 3; i++) {
          const a = at + any(0, 0.07),
            g = shape(
              a,
              v * 0.16 * k,
              0.16,
              Math.max(0.05, long - 0.4),
              0.4,
              f,
            ),
            o = wave("sawtooth", midi(n), a, a + long + 0.4, g, any(-13, 13)),
            shake = ctx.createOscillator(),
            deep = ctx.createGain();
          shake.frequency.value = any(4.6, 5.8);
          deep.gain.value = 9;
          shake.connect(deep).connect(o.detune);
          shake.start(a);
          shake.stop(a + long + 0.4);
        }
      }
    },
    bell(n, at, v, out) {
      [1, 2.76, 5.4].forEach((k, i) =>
        wave(
          "sine",
          midi(n) * k,
          at,
          at + 2.4,
          shape(at, (v * 0.16) / (1 + i * 2), 0.003, 0, 2.2 / (1 + i), out),
        ),
      );
    },
  };
}
// Chords as roots, with a scale that never argues with any of them.
const G = [
    [43, [55, 59, 62]],
    [40, [55, 59, 64]],
    [48, [55, 60, 64]],
    [50, [57, 62, 66]],
  ],
  C = [
    [48, [60, 64, 67]],
    [45, [60, 64, 69]],
    [41, [60, 65, 69]],
    [43, [59, 62, 67]],
  ],
  // Tunes from long ago, as [note, beats].
  silent = [
    [67, 1.5],
    [69, 0.5],
    [67, 1],
    [64, 3],
    [67, 1.5],
    [69, 0.5],
    [67, 1],
    [64, 3],
    [74, 2],
    [74, 1],
    [71, 3],
    [72, 2],
    [72, 1],
    [67, 3],
    [69, 2],
    [69, 1],
    [72, 1.5],
    [71, 0.5],
    [69, 1],
    [67, 1.5],
    [69, 0.5],
    [67, 1],
    [64, 3],
    [69, 2],
    [69, 1],
    [72, 1.5],
    [71, 0.5],
    [69, 1],
    [67, 1.5],
    [69, 0.5],
    [67, 1],
    [64, 3],
    [74, 2],
    [74, 1],
    [77, 1.5],
    [74, 0.5],
    [71, 1],
    [72, 3],
    [76, 3],
    [72, 1.5],
    [67, 0.5],
    [64, 1],
    [67, 1.5],
    [65, 0.5],
    [62, 1],
    [60, 6],
  ],
  birthday = [
    [67, 0.75],
    [67, 0.25],
    [69, 1],
    [67, 1],
    [72, 1],
    [71, 2],
    [67, 0.75],
    [67, 0.25],
    [69, 1],
    [67, 1],
    [74, 1],
    [72, 2],
    [67, 0.75],
    [67, 0.25],
    [79, 1],
    [76, 1],
    [72, 1],
    [71, 1],
    [69, 2],
    [77, 0.75],
    [77, 0.25],
    [76, 1],
    [72, 1],
    [74, 1],
    [72, 4],
  ],
  five = [0, 2, 4, 7, 9];
// What each kind of music does on beat `n`. Returns how long the beat lasts.
let line = 0;
const songs = {
  band(v, n, at, vol, out) {
    const [root, chord] = G[Math.floor(n / 8) % 4],
      k = n % 8;
    if (k === 0 || k === 4) v.bass(k ? root + 7 : root, at, vol, out);
    v.guitar(
      chord[[0, 2, 1, 2, 0, 2, 1, 2][k]],
      at + any(0, 0.01),
      vol * 0.55,
      out,
    );
    // The accordion wanders, and breathes between phrases.
    if (n % 32 < 25 && (k % 2 === 0 || Math.random() < 0.25)) {
      line = Math.max(-3, Math.min(6, line + Math.round(any(-2, 2))));
      const m = 67 + 12 * Math.floor(line / 5) + five[((line % 5) + 5) % 5];
      v.accordion(m, at, vol, out, k % 4 ? 0.5 : 0.95);
    }
    return 0.31;
  },
  // Faster, for dancing.
  reel(v, n, at, vol, out) {
    const [root, chord] = G[Math.floor(n / 6) % 4],
      k = n % 6;
    if (k % 3 === 0) v.bass(k ? root + 7 : root, at, vol * 1.1, out);
    else v.guitar(chord[k % 3], at, vol * 0.7, out);
    if (Math.random() < 0.72) {
      line = Math.max(-2, Math.min(8, line + Math.round(any(-2, 2))));
      v.accordion(
        67 + 12 * Math.floor(line / 5) + five[((line % 5) + 5) % 5],
        at,
        vol,
        out,
        0.2,
      );
    }
    return 0.205;
  },
  film(v, n, at, vol, out) {
    const [root, chord] = C[Math.floor(n / 6) % 4],
      k = n % 6;
    if (k === 0) v.piano(root, at, vol * 0.8, out);
    else if (k === 2 || k === 4)
      for (const m of chord) v.piano(m, at + any(0, 0.012), vol * 0.3, out);
    if (k !== 5 && Math.random() < 0.62) {
      line = Math.max(0, Math.min(9, line + Math.round(any(-2, 2))));
      v.piano(
        72 + 12 * Math.floor(line / 5) + five[line % 5],
        at,
        vol * 0.75,
        out,
      );
    }
    return any(0.225, 0.245);
  },
  carol(v, n, at, vol, out) {
    const [m, beats] = silent[n % silent.length],
      long = beats * 0.52;
    v.choir(m - 12, at, vol, out, long);
    v.choir(m, at, vol * 0.6, out, long);
    if (beats >= 2) v.bell(m + 12, at, vol * 0.5, out);
    return long;
  },
  birthday(v, n, at, vol, out) {
    if (n >= birthday.length) return 1;
    const [m, beats] = birthday[n];
    v.choir(m - 12, at, vol * 1.1, out, beats * 0.5);
    v.accordion(m - 7, at, vol * 0.5, out, beats * 0.5);
    return beats * 0.52;
  },
};
const state = { kind: null, at: 0, n: 0 };
export function perform(ctx, voices, kind, volume, out) {
  const now = ctx.currentTime;
  if (kind !== state.kind || state.at < now - 1)
    Object.assign(state, { kind, at: now + 0.15, n: 0 });
  while (state.at < now + 0.35)
    state.at += songs[kind](voices, state.n++, state.at, volume, out);
  return state.n;
}
// Every key a good one: two and a half octaves of a five-note scale.
export const keyboard = Array.from(
  { length: 13 },
  (_, k) => 55 + 12 * Math.floor(k / 5) + [0, 2, 4, 7, 9][k % 5],
);
