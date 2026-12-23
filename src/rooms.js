import {
  spots,
  profiles,
  visitorId,
  distance,
  free,
  route,
  clear,
  navigation,
  segment,
  cafe,
  restaurant,
} from "./map.js";

// Coordinates are local to each room, with the entrance centered on the south wall.
// Furniture dimensions double as the floor plan for walking and collision checks.
export const rooms = {};
function makeRoom(key, w, d) {
  const items = [],
    stations = [];
  const add = (type, x, z, width, depth, a = 0) =>
    items.push({ type, x, z, w: width, d: depth, a });
  const station = (x, z, a, pose, label, staff = false) =>
    stations.push({ pos: [x, z], angle: a, pose, label, staff });
  const valid = ([x, z], pad = 0) => {
    const r = 0.32 + pad;
    if (
      !Number.isFinite(x + z) ||
      Math.abs(x) > w / 2 - r ||
      Math.abs(z) > d / 2 - r
    )
      return false;
    return !items.some(
      (o) => Math.abs(o.x - x) < o.w / 2 + r && Math.abs(o.z - z) < o.d / 2 + r,
    );
  };
  const entry = [0, d / 2 - 0.9];
  const room = {
    w,
    d,
    key,
    items,
    stations,
    entry,
    valid,
    route: navigation(valid, 0.25, [-w / 2, w / 2, -d / 2, d / 2]),
  };
  rooms[key] = room;
  return { add, station };
}
const pi = Math.PI;
for (const key of ["coffee", "lunch"]) {
  const cafe = key === "coffee";
  const { add, station } = makeRoom(key, 12, 10);
  add("counter", -0.6, -2.25, 7.6, 0.84);
  add("shelves", -0.6, -4.69, 7.9, 0.56);
  add("plant", -5.47, -4.46, 0.68, 0.68);
  add("plant", 5.53, 4.52, 0.72, 0.72);
  add("plant", -5.53, 4.52, 0.72, 0.72);
  station(
    -1.52,
    -3.36,
    0,
    "serve",
    cafe ? "Making espresso" : "Plating lunch",
    true,
  );
  station(
    1,
    -3.36,
    0,
    "serve",
    cafe ? "Steaming milk" : "Preparing fresh pasta",
    true,
  );
  for (const x of [-3.55, 3.55])
    for (const z of [0.1, 2.96]) {
      add(cafe ? "bistro" : "dining", x, z, 1.24, 1.24);
      for (const s of [-1, 1]) {
        // Chairs are drawn at the seat. An occupied seat is reserved by the resident.
        add("chair", x + s * 1.12, z, 0.58, 0.62, (-s * pi) / 2);
        station(
          x + s * 1.12,
          z + 0.68,
          (-s * pi) / 2,
          "sip",
          cafe ? "Having coffee" : "Eating lunch",
        );
      }
    }
  station(0, -1.14, pi, "idle", cafe ? "Ordering a latte" : "Reading the menu");
  station(4.8, -3.1, pi, "idle", "Looking out to sea");
}
{
  const { add, station } = makeRoom("gym", 14, 11);
  for (const x of [-4.7, -2.35, 0]) {
    add("treadmill", x, -3.45, 1.42, 2.44);
    station(x, -1.68, pi, "run", "Running on a treadmill");
  }
  add("weights", 4.1, -4.85, 4.2, 1);
  station(3.88, -3.55, 0, "lift", "Doing curls", true);
  station(5.35, -3.55, 0, "lift", "Lifting weights");
  add("bench", 4.4, 0.36, 1.18, 2.62);
  add("rack", -6.35, 1, 1, 5);
  for (const x of [-4, -1.94, 2.2]) {
    add("mat", x, 2, 1.36, 2.18);
    station(x, 0.43, 0, "lift", "Strength training");
  }
  add("plant", 6.3, 4.78, 0.86, 0.86);
}
{
  const { add, station } = makeRoom("cinema", 14, 13);
  add("stage", 0, -5.83, 13, 1.21);
  for (const z of [-2.2, 0.48, 3.16])
    for (const side of [-1, 1])
      for (let j = 0; j < 3; j++) {
        const x = side * (1.77 + j * 1.38);
        add("seat", x, z, 1.24, 1, pi);
        station(x, z - 0.96, pi, "movie", "Watching The Golden Coast");
      }
  add("projector", -4.25, 5.96, 3, 0.86);
  station(-4.26, 5.02, pi, "serve", "Running the projector", true);
}
for (const { home } of profiles) {
  const { add, station } = makeRoom(home, 10, 8.5);
  add("bed", -3.26, -2.72, 2.36, 2.83);
  add("shelves", 2.38, -3.91, 4.42, 0.64);
  add("kitchen", 2.38, -3.36, 4.42, 0.76);
  add("sofa", -3.98, 1.87, 1.32, 3.01, pi / 2);
  add("lowtable", -1.77, 1.85, 0.82, 1.87);
  add("desk", 3.51, 0.25, 2.3, 1.06);
  add("plant", 4.29, 3.51, 0.79, 0.79);
  station(2.3, -2.32, pi, "serve", "Cooking at home");
  station(-2.74, 1.86, pi / 2, "read", "Reading at home");
  station(3.52, 1.35, pi, "serve", "Working at the desk");
  station(-1.46, -2.6, -pi / 2, "sleep", "Sleeping");
}
export const doors = Object.keys(rooms);
export const outsideAngle = (k) =>
  k === "coffee" ? cafe[2] : k === "lunch" ? restaurant[2] : 0;
export const location = (p) => (p.room ? spots[p.room] : p.pos);
export const walkable = (key, pos, pad = 0) =>
  key ? rooms[key].valid(pos, pad) : free(pos, pad);
export const line = (key, a, b) =>
  key ? segment(rooms[key].valid, a, b) : clear(a, b);
export const pathIn = (key, a, b) =>
  key ? rooms[key].route(a, b) : route(a, b);
export const sameSpace = (a, b) => (a.room || null) === (b.room || null);
export const nearPerson = (p, q, range = 2.35) =>
  sameSpace(p, q) &&
  distance(p.pos, q.pos) < range &&
  line(p.room, p.pos, q.pos);
export const doorNear = (p, range = 1.9) =>
  p.room
    ? distance(p.pos, rooms[p.room].entry) < range
      ? p.room
      : null
    : doors.find(
        (k) => distance(p.pos, spots[k]) < range && clear(p.pos, spots[k]),
      );
export function counter(p, key) {
  if (p.room) return p.room === key;
  return distance(p.pos, spots[key]) <= 2.1 && clear(p.pos, spots[key]);
}
