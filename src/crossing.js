// The lake ferry: its timetable, and where it is at any minute. The position
// follows from the town clock alone, so the server and every browser agree.
import { local, shore } from "./town.js";

// Minutes after midnight. Each boat crosses over, waits at the pier, goes back.
export const boats = [
  { arrive: 590, leave: 620 },
  { arrive: 800, leave: 830 },
  { arrive: 1060, leave: 1100 },
];
export const crossing = 40;
const berth = [-0.5, shore(1) + 27 + 2.85],
  far = [38, 488];
export const landing = far;
// The pier on the far shore, and where to step off the boat onto it.
export const farPier = {
  key: "landing",
  x: far[0] - 5.6,
  w: 4,
  from: far[1] - 8.7,
  to: far[1] + 27,
  deck: 1.1,
};
export const farAshore = [far[0] - 4.6, far[1] + 2];
const bezier = (p, u) =>
  [0, 1].map(
    (k) =>
      (1 - u) ** 3 * p[0][k] +
      3 * (1 - u) ** 2 * u * p[1][k] +
      3 * (1 - u) * u * u * p[2][k] +
      u ** 3 * p[3][k],
  );
// In from the west and out to the east, so the bow never has to turn around.
function lane(points) {
  const list = [];
  let run = 0;
  for (let i = 0; i <= 300; i++) {
    const p = bezier(points, i / 300),
      q = list.at(-1)?.p || p;
    run += Math.hypot(p[0] - q[0], p[1] - q[1]);
    list.push({ p, run });
  }
  return (t) => {
    const goal = t * run;
    let lo = 0,
      hi = list.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (list[mid].run <= goal) lo = mid;
      else hi = mid;
    }
    const a = list[lo],
      b = list[hi],
      k = (goal - a.run) / (b.run - a.run || 1);
    return {
      x: a.p[0] + (b.p[0] - a.p[0]) * k,
      z: a.p[1] + (b.p[1] - a.p[1]) * k,
      a: Math.atan2(b.p[0] - a.p[0], b.p[1] - a.p[1]),
    };
  };
}
export const inbound = lane([far, [-200, 280], [-130, berth[1]], berth]),
  outbound = lane([berth, [110, berth[1]], [180, 280], far]);
// Gather way over the first fifth of the trip and lose it over the last.
const ease = (u, r = 0.2) => {
  const v = 1 / (1 - r);
  if (u < r) return (v * u * u) / (2 * r);
  if (u > 1 - r) return 1 - (v * (1 - u) ** 2) / (2 * r);
  return v * (u - r / 2);
};
// `leg` is "in", "here", "out" or "there". Times are absolute.
export function ferryAt(time) {
  const day = Math.floor(time / 1440) * 1440,
    m = time - day;
  for (let i = 0; i < boats.length; i++) {
    const { arrive, leave } = boats[i],
      about = { boat: i, arrive: day + arrive, leave: day + leave };
    if (m >= arrive - crossing && m < arrive)
      return {
        ...inbound(ease(1 - (arrive - m) / crossing)),
        ...about,
        leg: "in",
      };
    if (m >= arrive && m < leave)
      return {
        x: berth[0],
        z: berth[1],
        a: Math.PI / 2,
        ...about,
        leg: "here",
      };
    if (m >= leave && m < leave + crossing)
      return {
        ...outbound(ease((m - leave) / crossing)),
        ...about,
        leg: "out",
      };
  }
  // At the far landing, swinging around to face the lake again.
  const next = boats.findIndex((b) => m < b.arrive - crossing),
    since =
      next === 0
        ? 1e9
        : m - boats.at(next < 0 ? -1 : next - 1).leave - crossing,
    home = outbound(1).a,
    back = inbound(0).a,
    turn = Math.min(1, since / 25);
  return {
    x: far[0],
    z: far[1],
    a: home + ((back - home + Math.PI * 4) % (Math.PI * 2)) * turn,
    boat: (next + boats.length) % boats.length,
    leg: "there",
  };
}
// Minutes until the first boat that docks, or leaves, after a given time.
export function nextBoat(time, what = "arrive") {
  const day = Math.floor(time / 1440) * 1440;
  for (const d of [day, day + 1440])
    for (const b of boats) if (d + b[what] > time) return d + b[what];
}
// Deck plan, in meters from the middle of the boat with the bow at +z. The
// pier lies to starboard, which is +x.
export const deck = 1.39,
  gate = [2.0, 5],
  plank = [3.75, 5],
  places = [
    [-1.5, 2.6],
    [0.1, 2.7],
    [1.5, 2.5],
    [-1, 3.8],
    [0.3, 4],
    [-1.3, 5.1],
    [0, 5.3],
    [-0.7, 6.5],
    [0.5, 6.7],
  ];
// Whether the ferry can be boarded from here, at either end of its run.
export const alongside = (f, pos) =>
  (f.leg === "here" &&
    Math.hypot(pos[0] - ashore[0], pos[1] - ashore[1]) < 9) ||
  (f.leg === "there" &&
    Math.hypot(pos[0] - farAshore[0], pos[1] - farAshore[1]) < 11);
export const ashore = local([berth[0], berth[1], Math.PI / 2], ...plank);
export const toWorld = (f, [x, z]) => local([f.x, f.z, f.a], x, z);
export const toDeck = (f, [x, z]) => {
  const dx = x - f.x,
    dz = z - f.z,
    c = Math.cos(f.a),
    s = Math.sin(f.a);
  return [dx * c - dz * s, dx * s + dz * c];
};
// Where people wait at the end of the pier, clear of the gangway.
export const queue = Array.from({ length: 14 }, (_, i) => [
  -3.7 + (i % 7) * 0.95,
  berth[1] - 2.85 - (i < 7 ? 2.35 : 1.35),
]);
