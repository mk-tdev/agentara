// The valley on its own: long, slow looks at one place after another, for when
// you only want it there in the background.
import { shore, linden, bandstand, bonfire, isle } from "./town.js";
import { spots } from "./map.js";
import { eventAt, seasonAt, wetOut } from "./almanac.js";
import { lit } from "./gatherings.js";
const at = (k) => spots[k];
// [x, z, meters above the ground], from and to, then what to look at.
const shots = [
  {
    from: [-92, shore(-92) + 16, 2.2],
    to: [-66, shore(-66) + 17, 2.6],
    look: [-40, -8, 8],
    pan: [-14, -20, 10],
  },
  {
    from: [-30, shore(-30) - 7, 2.2],
    to: [-8, shore(-8) - 8, 2.4],
    look: [30, 190, 6],
    pan: [60, 190, 4],
  },
  {
    from: [30, -20, 30],
    to: [6, -34, 26],
    look: [-18, 30, 6],
    pan: [-30, 40, 2],
  },
  {
    from: [at("falls")[0] + 3, at("falls")[1] + 4.2, 3.6],
    to: [at("falls")[0] + 6, at("falls")[1] + 2.5, 4.4],
    look: [at("falls")[0] + 1, at("falls")[1] - 9, 7],
    pan: [at("falls")[0] + 1, at("falls")[1] - 9, 9],
  },
  {
    from: [linden[0] + 17, linden[1] + 14, 3.2],
    to: [linden[0] + 8, linden[1] + 19, 3.6],
    look: [linden[0], linden[1], 4],
    pan: [linden[0], linden[1], 5],
  },
  {
    from: [isle.x - 24, isle.z + 14, 2.4],
    to: [isle.x - 14, isle.z + 25, 2.6],
    look: [isle.x, isle.z, 4],
    pan: [isle.x, isle.z, 6],
  },
  {
    from: [at("lookout")[0] - 3, at("lookout")[1] + 2, 10],
    to: [at("lookout")[0] + 5, at("lookout")[1] + 3, 12],
    look: [0, 60, 0],
    pan: [10, 70, 0],
  },
  {
    from: [at("farm")[0] - 18, at("farm")[1] - 19, 2.4],
    to: [at("farm")[0] - 11, at("farm")[1] - 21, 2.6],
    look: [at("farm")[0] + 6, at("farm")[1] - 16, 2],
    pan: [at("farm")[0] + 8, at("farm")[1] - 24, 4],
  },
  {
    from: [at("summit")[0] + 26, at("summit")[1] + 22, 14],
    to: [at("summit")[0] + 10, at("summit")[1] + 30, 16],
    look: [0, 60, 0],
    pan: [-20, 80, 0],
  },
  {
    from: [at("jetty")[0] - 15, at("jetty")[1] + 9, 1.4],
    to: [at("jetty")[0] - 9, at("jetty")[1] + 13, 1.7],
    look: [at("jetty")[0] + 2, at("jetty")[1] - 5, 2],
    pan: [at("jetty")[0], at("jetty")[1] - 20, 5],
  },
  // Only while there is something on.
  {
    when: (s) => lit(s.time % 1440) && !wetOut(s.time, s.sky),
    from: [at("campfire")[0] + 9, at("campfire")[1] + 5, 1.7],
    to: [at("campfire")[0] + 5, at("campfire")[1] + 9, 1.9],
    look: [at("campfire")[0], at("campfire")[1], 0.9],
    pan: [at("campfire")[0], at("campfire")[1], 1.2],
  },
  {
    when: (s) => eventAt(s.time, "concert"),
    from: [bandstand.x - 9, bandstand.z + 15, 2.4],
    to: [bandstand.x + 5, bandstand.z + 16, 2.6],
    look: [bandstand.x, bandstand.z, 1.6],
    pan: [bandstand.x, bandstand.z, 1.8],
  },
  {
    when: (s) => eventAt(s.time, "bonfire"),
    from: [bonfire.x + 14, bonfire.z + 6, 2],
    to: [bonfire.x + 8, bonfire.z + 13, 2.4],
    look: [bonfire.x, bonfire.z, 1.7],
    pan: [bonfire.x, bonfire.z, 2.2],
  },
  {
    when: (s) => seasonAt(s.time, s.sky).winter > 0.6,
    from: [-60, shore(-60) - 3, 2],
    to: [-52, shore(-52) - 4, 2.2],
    look: [-36, shore(-38) + 9, 0.6],
    pan: [-30, shore(-38) + 10, 0.8],
  },
];
export const long = 30,
  fade = 1.8;
export function makeQuiet() {
  let shot = null,
    t = 0,
    last = [];
  return {
    shots,
    // Hold one still, for looking it over.
    hold(n, k) {
      shot = shots[n];
      t = k * long;
    },
    begin() {
      shot = null;
      last = [];
    },
    // Where the camera is, what it looks at, and how much is faded out.
    update(dt, s, still) {
      t += dt;
      if (!shot || t > long) {
        const open = shots.filter(
            (q) => (!q.when || q.when(s)) && !last.includes(q),
          ),
          // Whatever is on tonight comes first.
          now = open.filter((q) => q.when);
        shot = now.length
          ? now[0]
          : open[Math.floor(Math.random() * open.length)];
        last = [shot, ...last].slice(0, 5);
        t = 0;
      }
      const k = still ? 0.5 : t / long,
        mix = (a, b) => a.map((v, i) => v + (b[i] - v) * k);
      return {
        at: mix(shot.from, shot.to),
        look: mix(shot.look, shot.pan),
        dark: Math.max(0, 1 - t / fade, 1 - (long - t) / fade),
      };
    },
  };
}
