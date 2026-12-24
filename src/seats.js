// Everywhere a visitor can sit or lie down. Rooms lend out the same chairs
// that residents use, so nobody ends up in somebody's lap.
import {
  benches,
  cafeTables,
  campfire,
  hutTable,
  piers,
  local,
  hammock,
  isle,
  porch,
  pool,
} from "./town.js";
import { everyone } from "./crowd.js";
import { warmLevel } from "./terrain.js";
import { distance, footing } from "./map.js";
import { gatherings } from "./gatherings.js";
import { rooms } from "./rooms.js";
import { eventAt } from "./almanac.js";
const PI = Math.PI;
const outside = [];
const add = (pos, a, name, more) =>
  outside.push({ at: pos, angle: a, pose: "sit", name, room: null, ...more });
for (const [x, z, a] of benches)
  for (const s of [-0.42, 0.42]) add(local([x, z, a], s, 0.02), a, "the bench");
for (const s of [-0.42, 0.42])
  add(local(isle.bench, s, 0.02), isle.bench[2], "the bench");
outside.push({
  at: [hammock.x, hammock.z],
  y: 0.72,
  angle: PI / 2,
  pose: "sleep",
  name: "the hammock",
  room: null,
});
for (const [x, z] of cafeTables) {
  const turn = (x + z) % 3;
  for (const a of [0.6, 2.7, 4.8])
    add(
      local([x, z, turn], Math.sin(a) * 0.82, Math.cos(a) * 0.82),
      turn + a + PI,
      "the café table",
      { pose: "table" },
    );
}
for (const s of [-1, 1])
  for (const u of [-0.8, 0, 0.8])
    add(
      [hutTable[0] + u, hutTable[1] + s * 0.78],
      s < 0 ? 0 : PI,
      "the long table",
      { pose: "table" },
    );
// Legs over the edge of a pier. The third number is where the seat's feet are.
const edge = (x, z, a) => add([x, z, 0.56], a, "the edge of the pier");
{
  const [town, dock, swim, jetty] = piers;
  for (const z of [6.4, 7.6]) edge(town.x - 1.42, town.to - z, -PI / 2);
  for (const u of [-0.55, 0.55]) edge(dock.x + u, dock.to - 0.08, 0);
  for (const u of [-2.4, -0.8, 0.8, 2.4]) edge(swim.x + u, swim.to - 0.08, 0);
  for (const u of [0.2, 1.5, 2.9]) edge(jetty.x + u, jetty.to - 0.08, 0);
}
add(porch.bench.slice(0, 2), 0, "your porch", { y: 0 });
// Up to the shoulders in warm water, looking out over the valley.
for (const a of [-1.9, -1.1, -0.3, 0.5, 1.3, 2.1, 2.9])
  add(
    [pool.x + Math.sin(a) * 2.35, pool.z + Math.cos(a) * 2.35],
    a + PI,
    "the hot spring",
    { y: warmLevel - 0.86, place: "spring", reach: 2.9 },
  );
gatherings.supper.stations.forEach(({ at, angle }, station) =>
  add(at, angle, "the long table", { pose: "table", place: "supper", station }),
);
gatherings.concert.stations.forEach(
  ({ at, angle }, station) =>
    at &&
    add(at, angle, "a chair", { place: "concert", station, during: "concert" }),
);
gatherings.campfire.stations.forEach(({ at, angle }, station) =>
  add(at, angle, "the log by the fire", { place: "campfire", station }),
);
const stool = {
  at: [4.3, -6.85],
  angle: PI,
  pose: "table",
  room: "church",
  name: "the piano",
  stand: [4.3, -6.1],
};
const inside = Object.fromEntries(
  Object.entries(rooms).map(([key, r]) => [
    key,
    r.stations.flatMap((t, station) =>
      t.at &&
      !t.staff &&
      (t.pose !== "sleep" || ["hut", "mycabin"].includes(key))
        ? [
            {
              at: t.at,
              y: t.y,
              angle: t.angle,
              pose: t.pose,
              room: key,
              station,
              name:
                t.pose !== "sleep"
                  ? "a seat"
                  : key === "hut"
                    ? "the bunk"
                    : "your bed",
            },
          ]
        : [],
    ),
  ]),
);
inside.church.push(stool);
// The bench at the ferry's stern, watching the wake.
const aboard = [-0.85, 0, 0.85].map((x) => ({
  at: [x, -7.5, 1.41],
  angle: PI,
  pose: "sit",
  room: "ferry",
  name: "the stern",
  stand: [x, -6.75],
}));
export const seats = [...outside, ...Object.values(inside).flat(), ...aboard];
const taken = (s, me, seat) =>
  everyone(s).some(
    (q) =>
      q !== me &&
      (q.room || null) === seat.room &&
      ((q.at && distance(q.at, seat.at) < 0.4) ||
        (seat.station != null &&
          q.target === (seat.place || seat.room) &&
          q.station === seat.station)),
  );
// The closest free seat within reach. On the ferry any seat will do, and so
// will any log for someone standing at the campfire.
export function seatNear(s, me, range = 1.75) {
  const list =
    me.room === "ferry" ? aboard : me.room ? inside[me.room] || [] : outside;
  const byFire = !me.room && distance([campfire.x, campfire.z], me.pos) < 3.6;
  return list
    .map((seat) => [distance(seat.at, me.pos), seat])
    .filter(
      ([d, seat]) =>
        (me.room === "ferry" ||
          d < (seat.reach || range) ||
          (byFire && seat.place === "campfire")) &&
        (me.room ||
          seat.reach ||
          Math.abs(footing(...me.pos) - footing(...seat.at)) < 1) &&
        (!seat.during || eventAt(s.time, seat.during)) &&
        !taken(s, me, seat),
    )
    .sort((a, b) => a[0] - b[0])[0]?.[1];
}
