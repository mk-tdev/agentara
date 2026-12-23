// What a hiker needs to know: the trails, their checkpoints, and how long it
// takes. The simulation, the trail guide in the browser and any planning agent
// all read this.
import { roads } from "./town.js";
import { height } from "./terrain.js";
import { spots, trek, distance } from "./map.js";

const measure = (line) => {
  let at = 0,
    climb = 0;
  const profile = line.map((p, i) => {
    const y = height(...p);
    if (i) {
      at += distance(p, line[i - 1]);
      climb += Math.max(0, y - height(...line[i - 1]));
    }
    return [at, y];
  });
  return { profile, length: at, climb };
};
const nearest = (line, p) =>
  line.reduce((b, q, i) => (distance(q, p) < distance(line[b], p) ? i : b), 0);
const { trail, falls, link } = roads,
  joint = nearest(trail.line, link.line.at(-1)),
  branch = nearest(falls.line, link.line[0]);
const make = (key, name, grade, about, line, stops) => {
  const m = measure(line);
  return {
    key,
    name,
    grade,
    about,
    line,
    ...m,
    stops: stops.map((k, n) => {
      const i =
        n === 0
          ? 0
          : n === stops.length - 1 && k === stops[0]
            ? line.length - 1
            : nearest(line, spots[k]);
      return { key: k, at: m.profile[i][0], y: m.profile[i][1] };
    }),
  };
};
export const hikes = [
  make(
    "summit",
    "Summit Trail",
    "Strenuous",
    "Switchbacks up the south face to the hut, then around the back of the peak on rock steps.",
    trail.line,
    ["trailhead", "clearing", "lookout", "eagle", "hut", "summit"],
  ),
  make(
    "falls",
    "Silver Falls Loop",
    "Moderate",
    "Up through the woods to the foot of the falls, and home past the lookout.",
    [
      ...falls.line,
      ...falls.line.slice(branch).reverse(),
      ...link.line,
      ...trail.line.slice(0, joint).reverse(),
    ],
    ["trailhead", "falls", "lookout", "clearing", "trailhead"],
  ),
];
export const checkpoints = [
  "trailhead",
  "clearing",
  "lookout",
  "falls",
  "eagle",
  "hut",
  "summit",
];
export const elevation = (k) => Math.round(height(...spots[k]));
// The high places take planning: daylight, stamina and the walk home.
export const high = new Set(["falls", "eagle", "hut", "summit"]);
// People step out on the trail. The town clock runs half a minute a second.
export const stride = 1.75;
export function minutes(from, to, pace = 1.2) {
  const all = trek(from, to),
    // Streets are walked at an ordinary pace.
    town = [from, to].map((p) =>
      p[1] > -70 ? distance(p, spots.trailhead) * 1.25 : 0,
    ),
    flat = Math.min(all, town[0] && town[1] ? all : town[0] + town[1]);
  return ((flat + (all - flat) / stride) / pace) * 0.5;
}
export const dusk = 1200;
// Can this person get there, have a look around, and be back in time?
export function feasible(person, from, key, minute, until = dusk) {
  if (!high.has(key)) return true;
  if (person.age < 13 && key !== "falls") return false;
  if (person.age > 72) return false;
  const there = minutes(from, spots[key], person.pace),
    back = minutes(spots[key], spots[person.home], person.pace);
  return minute >= 330 && minute + there + 40 + back <= until;
}
