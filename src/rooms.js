import { onDeck, afloat, swimmable } from "./water.js";
import {
  spots,
  profiles,
  distance,
  folk,
  free,
  wayfind,
  clear,
  navigation,
  segment,
} from "./map.js";
import { blocks, cabins } from "./town.js";
import { size, floorAt, inMouth, open as open_ } from "./caverns.js";

// Coordinates are local to each room, with the entrance centered on the south
// wall. Furniture doubles as the floor plan for walking and collision checks.
// A station is somewhere to be: `pos` is where you walk to, and `at` is where
// your body ends up, such as on a chair or in a bed.
export const rooms = {};
const pi = Math.PI;
function makeRoom(key, w, d) {
  const items = [],
    stations = [];
  const add = (type, x, z, width, depth, a = 0, extra) =>
    items.push({ type, x, z, w: width, d: depth, a, ...extra });
  const station = (x, z, a, pose, label, extra) =>
    stations.push({
      pos: [x, z],
      angle: a,
      pose,
      label,
      staff: false,
      ...extra,
    });
  // A chair plus somewhere to stand beside it.
  const seat = (x, z, a, label, pose = "sit", side = 0.7) => {
    add("chair", x, z, 0.5, 0.5, a);
    station(
      x + side * Math.abs(Math.cos(a)),
      z + side * Math.abs(Math.sin(a)),
      a,
      pose,
      label,
      { at: [x, z] },
    );
  };
  const table = (x, z, label, pose = "table") => {
    add("table", x, z, 1.05, 1.05);
    for (const s of [-1, 1]) seat(x + s * 0.92, z, (-s * pi) / 2, label, pose);
  };
  const staff = (x, z, a, label, pose = "work") =>
    station(x, z, a, pose, label, { staff: true });
  const valid = ([x, z], pad = 0) => {
    const r = 0.3 + pad;
    return (
      Number.isFinite(x + z) &&
      Math.abs(x) <= w / 2 - r &&
      Math.abs(z) <= d / 2 - r &&
      !items.some((o) => {
        const flip = Math.abs(Math.sin(o.a)) > 0.7,
          ow = flip ? o.d : o.w,
          od = flip ? o.w : o.d;
        return (
          !o.flat &&
          Math.abs(o.x - x) < ow / 2 + r &&
          Math.abs(o.z - z) < od / 2 + r
        );
      })
    );
  };
  rooms[key] = {
    w,
    d,
    key,
    items,
    stations,
    valid,
    entry: [0, d / 2 - 0.9],
    route: navigation(valid, 0.25, [-w / 2, w / 2, -d / 2, d / 2]),
  };
  return { add, station, seat, table, staff, w, d };
}
// Counter shops: goods along the walls, someone behind the counter.
function shop(key, goods, labels, w = 10, d = 8.5) {
  const r = makeRoom(key, w, d);
  r.add("counter", -1, -d / 2 + 2.1, 4.2, 0.8);
  r.add("shelf", -1, -d / 2 + 0.3, 5.4, 0.45, 0, { goods });
  r.staff(-1.7, -d / 2 + 1.1, 0, labels[0]);
  r.staff(0, -d / 2 + 1.1, 0, labels[1]);
  r.add("shelf", w / 2 - 0.32, -0.4, 5, 0.45, -pi / 2, { goods });
  r.add("shelf", -w / 2 + 0.32, 0.7, 4, 0.45, pi / 2, { goods });
  r.add("display", 1.9, 1.5, 1.9, 1.1, 0, { goods });
  r.add("plant", -w / 2 + 0.55, d / 2 - 0.55, 0.6, 0.6);
  r.station(-1, -d / 2 + 3, pi, "idle", labels[2]);
  r.station(w / 2 - 1, -0.6, pi / 2, "look", labels[3]);
  r.station(1.9, 0.5, 0, "look", labels[3]);
  r.station(-w / 2 + 1, 0.9, -pi / 2, "look", labels[3]);
  return r;
}
shop("bakery", "bread", [
  "Shaping loaves",
  "Boxing pastries",
  "Choosing a loaf",
  "Admiring the pastries",
]).add("oven", 3.1, -3.65, 1.5, 1.05);
shop("grocer", "produce", [
  "Sorting produce",
  "Weighing apples",
  "Paying for groceries",
  "Picking vegetables",
]);
shop("florist", "flowers", [
  "Arranging wildflowers",
  "Trimming stems",
  "Ordering a bouquet",
  "Smelling the flowers",
]);
{
  const r = shop(
    "books",
    "books",
    [
      "Wrapping a book",
      "Pricing arrivals",
      "Asking for a title",
      "Browsing the shelves",
    ],
    11,
    9,
  );
  r.seat(-2.6, 3.2, pi, "Reading in the corner", "read");
}
for (const key of ["coffee", "lunch"]) {
  const cafe = key === "coffee",
    r = makeRoom(key, cafe ? 11 : 13.5, cafe ? 9.5 : 10.5),
    back = -r.d / 2;
  r.add("counter", -1.4, back + 2.1, 6, 0.8, 0, {
    goods: cafe ? "coffee" : "plates",
  });
  r.add("shelf", -1.4, back + 0.3, 6.4, 0.45, 0, {
    goods: cafe ? "cups" : "bottles",
  });
  for (const [x, label] of cafe
    ? [
        [-2.6, "Pulling espresso"],
        [-0.6, "Steaming milk"],
      ]
    : [
        [-3.2, "Cooking the trout special"],
        [-1.7, "Plating supper"],
        [-0.2, "Running the dining room"],
      ])
    r.staff(x, back + 1.1, 0, label);
  for (const x of cafe ? [-3.2, 0.9, 4] : [-4.6, -1.3, 2.2, 5])
    for (const z of cafe ? [0.5, 3.1] : [0.6, 3.4])
      if (!(Math.abs(x) < 1.6 && z > 2))
        r.table(
          x,
          z,
          cafe ? "Having coffee" : "Having a meal",
          cafe ? "drink" : "table",
        );
  r.station(
    -1,
    back + 3,
    pi,
    "idle",
    cafe ? "Ordering at the counter" : "Reading the menu",
  );
  if (cafe) r.add("plant", r.w / 2 - 0.5, back + 0.5, 0.6, 0.6);
  else r.add("stairs", 4.75, back + 0.6, 3.6, 1.1);
}
{
  const r = makeRoom("library", 13, 10);
  for (const x of [-4.4, 4.4])
    for (const z of [-3.4, -1.4])
      r.add("shelf", x, z, 3.2, 0.5, 0, { goods: "books" });
  r.add("shelf", 0, -4.7, 4.6, 0.45, 0, { goods: "books" });
  r.add("counter", 0, -2.2, 3, 0.8);
  r.staff(-0.6, -3.2, 0, "Cataloguing returns");
  for (const x of [-4, 4]) r.table(x, 1.6, "Reading quietly", "read");
  r.table(-4, 3.7, "Studying a map", "read");
  r.station(-4.4, -2.4, pi, "look", "Browsing the stacks");
  r.station(4.4, -2.4, pi, "look", "Browsing the stacks");
  r.station(1.9, -1, pi, "idle", "Asking the librarian");
}
{
  const r = makeRoom("school", 15, 11);
  r.add("board", 0, -5.36, 6, 0.14);
  r.add("desk", 3.6, -3.7, 1.9, 0.8);
  r.staff(0, -4.4, 0, "Teaching", "talk");
  for (const z of [-1.7, 0.7, 3.1])
    for (const x of [-5.4, -2.3, 2.3, 5.4]) {
      r.add("table", x, z, 1.2, 0.62);
      r.seat(x, z + 0.72, pi, "In class", "table", 0.85);
    }
  r.add("shelf", -7.15, -2.6, 3, 0.45, pi / 2, { goods: "books" });
}
{
  const r = makeRoom("clinic", 11, 9);
  r.add("counter", 0, -1.6, 2.6, 0.8);
  r.add("shelf", 0, -4.2, 4, 0.45, 0, { goods: "medicine" });
  r.staff(0, -2.7, 0, "At the front desk");
  r.add("bed", -4.3, -2.6, 1.05, 2.1);
  r.staff(-3, -2.6, -pi / 2, "Seeing a patient");
  r.add("desk", 4.2, -3.6, 1.6, 0.8);
  r.staff(4.2, -2.6, pi, "Preparing prescriptions");
  for (const x of [-4.4, -3.4, 3.4, 4.4]) {
    r.add("chair", x, 3.9, 0.5, 0.5, pi);
    r.station(x, 3.1, pi, "sit", "In the waiting room", { at: [x, 3.9] });
  }
}
{
  const r = makeRoom("hall", 14, 10.5);
  r.add("counter", 0, -2.2, 4.2, 0.8);
  r.staff(0, -3.2, 0, "Meeting residents");
  for (const [x, label] of [
    [-4.8, "Filing the day’s report"],
    [4.8, "Writing the Lake Letter"],
  ]) {
    r.add("desk", x, -2.8, 1.8, 0.85);
    r.staff(x, -1.8, pi, label);
  }
  r.add("shelf", 0, -4.95, 7, 0.45, 0, { goods: "books" });
  for (const x of [-4.6, 4.6]) r.table(x, 2.4, "In a town meeting");
  r.station(0, -1, pi, "idle", "Asking about a permit");
  r.station(1.2, -1, pi, "idle", "Waiting for the mayor");
}
{
  const r = makeRoom("gym", 15, 11);
  for (const x of [-5.4, -3.2, -1]) {
    r.add("treadmill", x, -3.9, 0.95, 2);
    r.station(x, -2.4, pi, "run", "Running on a treadmill", {
      at: [x, -3.8],
      y: 0.2,
    });
  }
  r.add("rack", 4.4, -4.9, 4.4, 0.7);
  r.staff(4.2, -3.6, 0, "Coaching circuits", "talk");
  for (const x of [-4.4, -1.6, 2.6]) {
    r.add("mat", x, 1.4, 1.1, 2, 0, { flat: true });
    r.station(x, 1.4, 0, "stretch", "Warming up");
  }
  r.station(5.4, -3.6, pi, "bench", "Lifting weights");
  r.add("bench", 6.6, 1.8, 0.5, 2.4);
}
{
  const r = makeRoom("cinema", 13, 13);
  r.add("stage", 0, -6.1, 11, 0.6);
  for (const z of [-2, 0.2, 2.4])
    for (const side of [-1, 1])
      for (let j = 0; j < 3; j++) {
        const x = side * (1.75 + j * 1.15);
        r.add("seat", x, z, 0.85, 0.7, pi);
        r.station(x, z - 0.8, pi, "sit", "Watching the matinee", {
          at: [x, z],
        });
      }
  r.add("projector", -4, 5.6, 1.6, 0.8);
  r.staff(-4, 4.8, pi, "Running the projector");
}
{
  const r = makeRoom("church", 12, 17);
  r.add("altar", 0, -6.6, 2.4, 0.9);
  r.add("organ", -4.4, -7.2, 2.4, 1.1);
  r.staff(-4.4, -6.2, pi, "Rehearsing a chorale", "bench");
  r.staff(0, -5.6, 0, "Preparing Sunday", "talk");
  // An old upright, for anyone.
  r.add("piano", 4.3, -7.85, 1.5, 0.62);
  r.add("stool", 4.3, -6.85, 0.8, 0.36);
  for (const z of [-3.2, -1.5, 0.2, 1.9, 3.6])
    for (const s of [-1, 1]) {
      r.add("pew", s * 2.95, z, 3.7, 0.55, pi);
      r.station(s * 0.6, z - 0.1, pi, "sit", "Sitting quietly", {
        at: [s * 1.7, z],
      });
    }
}
for (const [key, w, d, jobs, goods] of [
  ["workshop", 12, 9.5, ["Planing larch boards", "Throwing bowls"], "tools"],
  ["boathouse", 11, 9, ["Caulking a hull", "Shaping a rib"], "tools"],
  ["barn", 14, 10, ["Turning cheeses", "Stacking hay"], "cheese"],
  ["ranger", 9, 7.5, ["Logging tracks", "Mending a pack"], "books"],
]) {
  const r = makeRoom(key, w, d);
  r.add("workbench", -w / 2 + 2.4, -d / 2 + 1.9, 2.6, 0.9);
  r.staff(-w / 2 + 2.4, -d / 2 + 0.9, 0, jobs[0], "bench");
  r.add("workbench", w / 2 - 2.4, -d / 2 + 1.9, 2.6, 0.9);
  r.staff(w / 2 - 2.4, -d / 2 + 0.9, 0, jobs[1], "bench");
  r.add("shelf", w / 2 - 0.32, 1.2, 3.2, 0.45, -pi / 2, { goods });
  if (key === "boathouse") r.add("hull", -2.6, 1.4, 1.7, 4.4);
  if (key === "barn") r.add("hay", -4.6, 2, 2.6, 2.6);
  if (key === "workshop") r.add("lumber", -4.4, 2, 1.4, 3.6);
  if (key === "ranger") r.table(-2.4, 1.4, "Studying trail maps");
  r.station(1.2, 0.6, pi, "look", "Watching the work");
  r.station(
    2.4,
    1.8,
    pi,
    "talk",
    "Chatting in the " + (key === "ranger" ? "cabin" : key),
  );
}
// The upstairs of the inn is not drawn, only the way there.
rooms.lunch.stairs = [2.3, -4.1];
{
  const r = makeRoom("hut", 10, 7.6);
  // Three double bunks. Sleepers climb in from the foot.
  for (const x of [-4.3, -2.65, -1]) {
    r.add("bunk", x, -2.72, 1.05, 2.1);
    for (const [s, y] of [
      [-0.37, 0.56],
      [0.37, 1.69],
    ])
      r.station(x + s, -1.27, 0, "sleep", "Asleep in a bunk", {
        at: [x, -2.72],
        y,
      });
  }
  r.add("stove", 3.6, -3.1, 1, 0.8);
  r.station(3.5, -2.1, pi, "look", "Warming up by the stove");
  r.station(2.3, -2.6, pi / 2, "talk", "Swapping trail stories");
  r.add("table", 1.5, 0.55, 4.4, 0.85);
  for (const x of [0, 1.5, 3]) {
    r.seat(x, 1.45, pi, "Eating soup at the long table", "table");
    r.seat(x, -0.35, 0, "Studying the map", "table");
  }
  r.add("shelf", -4.72, 1.5, 2.6, 0.45, pi / 2, { goods: "cups" });
  r.station(-3.7, 1.5, -pi / 2, "look", "Reading the hut book");
}
{
  // Yours: a bed, a stove, a chair by the window and a wall to fill.
  const r = makeRoom("mycabin", 8.4, 7);
  r.add("bed", -3.3, -2.2, 1.15, 2.1);
  r.station(-2.2, -1.9, 0, "sleep", "Asleep in your own bed", {
    at: [-3.3, -2.2],
    y: 0.56,
  });
  r.add("stove", 0.2, -3, 1, 0.8);
  r.station(0.2, -2, pi, "look", "Warming up by the stove");
  r.add("kitchen", 2.7, -3.1, 2.6, 0.7);
  r.table(2.4, 0, "At your own table", "table");
  r.add("sofa", -3.6, 1.5, 2.2, 0.95, pi / 2);
  r.station(-2.6, 1.5, pi / 2, "read", "Reading on your sofa", {
    at: [-3.52, 1.5],
  });
  r.add("rug", -1.6, 1.4, 2.4, 2.2, 0, { flat: true });
  r.add("shelf", 3.95, 2.2, 1.8, 0.4, -pi / 2, { goods: "books" });
}
{
  const r = makeRoom("sauna", 5.4, 4.8);
  r.add("steps", 0, -1.6, 5, 1.4);
  r.add("rocks", 1.9, 0.5, 1, 1);
  for (const x of [-2, -0.9, 0.2, 1.3])
    r.station(x, -0.55, 0, "sit", "Sweating it out in the sauna", {
      at: [x, -1.42],
      y: 0.1,
    });
}
{
  // Behind the falls: a pool that glows when it is stirred, and beyond it a
  // whole cave. Its floor plan is not a box, so it brings its own.
  const r = makeRoom("cave", size.w, size.d);
  r.station(-2.6, 30.9, pi, "sit", "Sitting by the glowing pool", {
    at: [-2.6, 30.35],
  });
  Object.assign(rooms.cave, {
    valid: open_,
    floor: floorAt,
    route: navigation(open_, 0.4, [
      -size.w / 2,
      size.w / 2,
      -size.d / 2,
      size.d / 2,
    ]),
  });
}
// Homes grow with the household.
for (let h = 0; ; h++) {
  const key = "house" + h,
    n = profiles.filter((p) => p.home === key).length;
  if (!n) break;
  const w = Math.max(10.5, n * 1.75 + 6),
    d = 9.5,
    W = w / 2,
    r = makeRoom(key, w, d);
  for (let i = 0; i < n; i++) {
    const x = -W + 0.85 + i * 1.75;
    r.add("bed", x, -d / 2 + 1.1, 1.05, 2.1);
    r.station(x + 0.35, -d / 2 + 2.55, 0, "sleep", "Sleeping", {
      at: [x, -d / 2 + 1.1],
      y: 0.56,
    });
  }
  r.add("kitchen", W - 1.75, -d / 2 + 0.4, 3.4, 0.7);
  r.station(W - 2.3, -d / 2 + 1.2, pi, "bench", "Cooking at home");
  r.station(W - 1.2, -d / 2 + 1.2, pi, "work", "Washing up");
  r.table(W - 2.4, 0, "Eating at the kitchen table");
  if (n > 2) r.table(W - 2.4, 2.2, "Eating at the kitchen table");
  r.add("sofa", -W + 0.65, 2.1, 2.6, 0.95, pi / 2);
  r.station(-W + 1.55, 1.5, pi / 2, "sit", "Resting on the sofa", {
    at: [-W + 0.72, 1.5],
  });
  r.station(-W + 1.55, 2.7, pi / 2, "read", "Reading at home", {
    at: [-W + 0.72, 2.7],
  });
  r.add("shelf", -W + 3.9, 4.45, 2, 0.4, pi, { goods: "books" });
  r.add("rug", -W + 2.3, 2.1, 2.6, 2.4, 0, { flat: true });
  r.add("plant", W - 0.5, d / 2 - 0.5, 0.55, 0.55);
}
export const doors = Object.keys(rooms);
const angles = Object.fromEntries(
  [...blocks, ...cabins].map((b) => [b.key, b.a]),
);
export const outsideAngle = (k) => angles[k] || 0;
// Places people can be that have no walls: aboard, upstairs, gone, or afloat.
const offstage = {
  ferry: "pier",
  inn: "lunch",
  away: "pier",
  lake: "dock",
  swim: "beach",
  race: "dock",
  balloon: "balloon",
  cable: "cablecar",
  ferrata: "ferrata",
  canyon: "canyon",
};
// Out in the water, `pos` is an ordinary place on the map.
const wet = new Set([
  "lake",
  "swim",
  "race",
  "balloon",
  "cable",
  "ferrata",
  "canyon",
]);
export const adrift = (p) =>
  ["lake", "ferry", "swim", "balloon", "cable", "ferrata", "canyon"].includes(
    p?.room,
  );
// On the rock or in the water of the falls, wherever the route takes you.
export const roped = (p) => ["ferrata", "canyon"].includes(p?.room);
// How high the floor is. Only the cave has anything but a flat one.
export const floorOf = (key, x, z) => rooms[key]?.floor?.(x, z) ?? 0;
// Decks and open water have their own idea of where you can be.
const open = { ferry: onDeck, lake: afloat, swim: swimmable };
export const indoors = (p) =>
  p?.room === "inn" ? "lunch" : rooms[p?.room] ? p.room : null;
export const location = (p) =>
  p.room && !wet.has(p.room) ? spots[offstage[p.room] || p.room] : p.pos;
// Everybody in town right now except the visitor, as [person, number].
export const about = (s) =>
  s.people.flatMap((p, i) => (folk[i] && p.room !== "away" ? [[p, i]] : []));
export const reachable = (p) => !offstage[p.room];
const none = () => false,
  always = () => true;
export const walkable = (key, pos, pad = 0) =>
  key ? (rooms[key]?.valid || open[key] || none)(pos, pad) : free(pos, pad);
export const line = (key, a, b) =>
  key
    ? segment(rooms[key]?.valid || (open[key] ? always : none), a, b)
    : clear(a, b);
export const pathIn = (key, a, b) =>
  key ? rooms[key].route(a, b) : wayfind(a, b);
export const sameSpace = (a, b) => (a.room || null) === (b.room || null);
export const nearPerson = (p, q, range = 2.35) =>
  sameSpace(p, q) &&
  distance(p.pos, q.pos) < range &&
  line(p.room, p.pos, q.pos);
export const doorNear = (p, range = 1.9) =>
  p.room
    ? rooms[p.room] && distance(p.pos, rooms[p.room].entry) < range
      ? p.room
      : null
    : inMouth(p.pos)
      ? "cave"
      : doors.find(
          (k) => distance(p.pos, spots[k]) < range && clear(p.pos, spots[k]),
        );
export function counter(p, key) {
  if (p.room) return p.room === key;
  return distance(p.pos, spots[key]) <= 2.1 && clear(p.pos, spots[key]);
}
