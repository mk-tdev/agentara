// Smaller pleasures, and where they are: the porch, the horse, wild food and
// flowers, the ice, the sled run, music and the oven. Shared by server and
// browser.
import { rink, porch, sledRun, isle, campfire } from "./town.js";
import {
  free,
  firm,
  segment,
  distance,
  onRink,
  ice,
  spots,
  underfoot,
} from "./map.js";
import { height } from "./terrain.js";
import { random } from "./nature.js";
import { seasonAt } from "./almanac.js";
import { looks } from "./residents.js";

// Hard ice only in the heart of winter; the snow lies as long.
export const frozen = (t, over) => seasonAt(t, over).winter > 0.6;
export const freeze = (t, over) => (ice.on = frozen(t, over));

// ------------------------------------------------------------ foraging
const seasonal = {
  spring: [
    ["cowslip", "Cowslips", "Sunny grass near the orchard.", "flower"],
    [
      "violet",
      "Wood violets",
      "In the shade at the edge of the trees.",
      "flower",
    ],
    ["garlic", "Wild garlic", "Damp ground. You will smell it first.", "leaf"],
  ],
  summer: [
    ["bilberry", "Bilberries", "Low bushes along the forest trail.", "berry"],
    ["aster", "Alpine asters", "Meadows above the town.", "flower"],
    [
      "strawberry",
      "Wild strawberries",
      "Warm banks, close to the ground.",
      "berry",
    ],
  ],
  autumn: [
    [
      "chanterelle",
      "Chanterelles",
      "Gold in the moss, after rain.",
      "mushroom",
    ],
    ["porcini", "Porcini", "Under the spruces.", "mushroom"],
    ["blackberry", "Blackberries", "Tangled along the forest edge.", "berry"],
  ],
  winter: [
    ["rosehip", "Rose hips", "Red against the snow.", "berry"],
    ["cone", "Spruce cones", "Dropped by the squirrels.", "cone"],
    ["holly", "Holly", "Dark and glossy, by the lower woods.", "leaf"],
  ],
};
export const finds = Object.entries(seasonal).flatMap(([season, list]) =>
  list.map(([key, name, hint, kind]) => ({ key, name, hint, kind, season })),
);
export const patches = [];
{
  const rand = random(613);
  for (const f of finds) {
    let n = 0;
    for (let k = 0; k < 4000 && n < 9; k++) {
      const x = -128 + rand() * 226,
        z = -128 + rand() * 138,
        turn = rand() * 6.28,
        deep = f.kind === "mushroom" || ["cone", "bilberry"].includes(f.key);
      if (deep ? z > -78 : z < -96 && f.key !== "aster") continue;
      // In the grass, never in the middle of a path.
      if (underfoot(x, z) !== "grass") continue;
      if (!firm([x, z], 0.3) || Math.abs(x) + Math.abs(z) < 34) continue;
      // Within a few steps of somewhere people can comfortably walk.
      if (![3, -3].every((d) => segment(firm, [x, z], [x + d, z]))) continue;
      const slope = Math.abs(height(x + 1, z) - height(x - 1, z));
      if (slope > 0.9 || patches.some((p) => distance(p.at, [x, z]) < 7))
        continue;
      patches.push({ id: f.key + n++, kind: f.key, at: [x, z], turn });
    }
  }
}
const kinds = Object.fromEntries(finds.map((f) => [f.key, f]));
export const findOf = (k) => kinds[k];
// Two days until a patch has grown back.
export const ripe = (s, p) =>
  s.picked?.[p.id] == null || s.time - s.picked[p.id] > 2880;
export const inSeason = (s, p) =>
  kinds[p.kind].season === seasonAt(s.time, s.sky).name;
export function forageNear(s, me, range = 1.9) {
  if (me.room || me.at || s.riding) return null;
  return (
    patches.find(
      (p) => distance(p.at, me.pos) < range && inSeason(s, p) && ripe(s, p),
    ) || null
  );
}

// ------------------------------------------------------------ on the snow
const [sx, sz] = sledRun.from,
  [ex, ez] = sledRun.to;
export const sledLength = Math.hypot(ex - sx, ez - sz);
// Meters down the run after `t` seconds: a push, a rush, and a long slide out.
export function slide(t) {
  const quick = 8.4,
    build = 4.2,
    d =
      t < build
        ? (quick * t * t) / (2 * build)
        : (quick * build) / 2 + quick * (t - build),
    brake = 14;
  if (d < sledLength - brake) return d;
  const t0 = (sledLength - brake - (quick * build) / 2) / quick + build,
    u = Math.min(1, (t - t0) / ((2 * brake) / quick));
  return sledLength - brake + brake * (1 - (1 - u) ** 2);
}
export const sledAt = (d) => {
  const k = Math.min(1, d / sledLength),
    sway = Math.sin(k * 9) * 0.5 * Math.sin(k * Math.PI);
  return [sx + (ex - sx) * k + sway, sz + (ez - sz) * k];
};
export const sledAngle = Math.atan2(ex - sx, ez - sz);
export const atSled = (me) =>
  !me.room && !me.at && distance(me.pos, [sx, sz]) < 3.4;
// Where people skate, `t` real seconds in: slow loops, each on a line of
// their own.
export function skater(k, t) {
  const pace = 0.17 + (k % 3) * 0.028,
    a = t * pace + k * 1.4,
    r = 0.5 + 0.11 * (k % 4) + 0.05 * Math.sin(t * 0.31 + k),
    at = (q) => [
      rink.x + Math.cos(q) * rink.rx * r,
      rink.z + Math.sin(q) * rink.rz * r,
    ],
    p = at(a),
    n = at(a + 0.05);
  return [...p, Math.atan2(n[0] - p[0], n[1] - p[1])];
}
// Room for a snowman in front of you.
export function snowSpot(s, me) {
  if (me.room || me.at || s.riding || !frozen(s.time, s.sky)) return null;
  if ((s.snowmen || []).length >= 12) return null;
  const at = [
    me.pos[0] + Math.sin(me.angle) * 1.25,
    me.pos[1] + Math.cos(me.angle) * 1.25,
  ];
  return free(at, 0.35) &&
    !onRink(...at) &&
    (s.snowmen || []).every((m) => distance([m.x, m.z], at) > 1.8) &&
    Object.values(spots).every((q) => distance(q, at) > 2.2)
    ? at
    : null;
}

// ------------------------------------------------------------ the horse
export const stable = { x: 4.7, z: -55.5, a: 0.5 };
// Paid for, and not yet due back.
export const hired = (s) => s.vendors?.stables?.expires > s.time;
export const horseNear = (s, me) =>
  !s.riding &&
  !me.room &&
  !me.at &&
  !!s.horse &&
  distance([s.horse.x, s.horse.z], me.pos) < 2.7;

// ------------------------------------------------------------ sitting still
export const onPorch = (me) =>
  !me.room && !!me.at && distance(me.at, porch.bench) < 0.9;
export const kettle = 13;
// The two places quiet enough to do nothing but breathe.
export function breathingSpot(me) {
  if (me.room || !me.at) return null;
  if (distance(me.at, isle.bench) < 1.2) return "island";
  return distance(me.at, spots.summit) < 5 ? "summit" : null;
}
export const byCampfire = (me) =>
  !me.room && !!me.at && distance(me.at, [campfire.x, campfire.z]) < 3.4;
// What there is to play from where you are sitting.
export function instrumentNear(me) {
  if (me.room === "church" && me.at && me.at[0] > 2 && me.at[1] < -5)
    return "piano";
  if (onPorch(me) || byCampfire(me)) return "guitar";
  return me.room === "mycabin" && me.at && me.pose !== "sleep"
    ? "guitar"
    : null;
}

// ------------------------------------------------------------ in the kitchen
export const crisp = (t) =>
  t < 14 ? "raw" : t < 28 ? "done" : t < 40 ? "crisp" : "burnt";
export const shapes = ["loaf", "braid", "star"];
export const kneads = 8;
export const crust = (t) =>
  t < 12 ? "pale" : t < 24 ? "golden" : t < 34 ? "dark" : "burnt";
export { looks };
