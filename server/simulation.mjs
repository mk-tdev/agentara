import { draw, seedWorld } from "./entropy.mjs";
import {
  rooms,
  nearPerson,
  location,
  reachable,
  doorNear,
  line,
  walkable,
  adrift as atSea,
} from "../src/rooms.js";
import {
  journey,
  finishVisit,
  approachMeeting,
  giveWay,
  prepare,
  resetMotion,
  advance,
  transfer,
  rideable,
  retrace,
  onFoot,
} from "./movement.mjs";
import { admit, travelers } from "./tourists.mjs";
import { leisure } from "./leisure.mjs";
import { riders } from "./riders.mjs";
import { camping } from "../src/wonders.js";
import { gatherings, lit, vendors, band } from "../src/gatherings.js";
import { freeze, skater, frozen } from "../src/delights.js";
import {
  eventAt,
  upcoming,
  dayOf,
  weatherAt,
  birthdays,
  wetOut,
  seasons,
  skies,
  racer,
  raceTime,
  paddlers as names,
} from "../src/almanac.js";
import { weekAt } from "./allowance.mjs";
import { befriend, tell, you } from "./guests.mjs";
import { everyone } from "../src/crowd.js";
import { products } from "../src/town.js";
import {
  high,
  feasible,
  minutes,
  dusk,
  stride,
  checkpoints,
} from "../src/hikes.js";
import {
  profiles,
  folk,
  visitorId,
  spots,
  first,
  free,
  distance,
  clear,
} from "../src/map.js";
export const world = "lakeside-1";
export const spawn = [1.5, 13.4];
function citizen(pos, status, wait, angle) {
  return {
    pos: pos.slice(0, 2),
    room: null,
    path: [],
    status,
    wait,
    angle,
    log: [],
    links: Array(folk.length).fill(0),
    last: "",
  };
}
const minuteOf = (t) => t % 1440;
// Anyone fond of the high trails keeps one day in four free for them.
export const dayOff = (info, i, time) =>
  !info.minor &&
  info.likes.some((k) => high.has(k)) &&
  (Math.floor(time / 1440) + i) % 4 === 3;
function atWork(info, minute, off = false) {
  return (
    !off &&
    info.work &&
    minute >= info.shift - 15 &&
    minute < info.shift + info.hours
  );
}
export function fresh(time = 582, seed) {
  const people = profiles.map((info, i) =>
    citizen(spots[info.home], "At home", (i % 9) * 1.3, 0),
  );
  people.push(citizen(spawn, "Visiting", 0, Math.PI));
  const s = {
    world,
    time,
    people,
    speed: 1,
    events: [],
    inside: false,
    chat: null,
  };
  if (seed !== undefined) seedWorld(s, seed);
  // Open on an ordinary morning, with everyone already where they would be.
  profiles.forEach((info, i) => {
    const p = people[i],
      minute = minuteOf(time),
      night = asleep(info, minute),
      liked = info.likes.filter((k) =>
        feasible(info, spots[info.home], k, minute),
      ),
      drawn =
        wetOut(time) && eventAt(time)?.key !== "film"
          ? null
          : drawnTo(info, i, time, 25),
      key = night
        ? info.home
        : i === player && lit(minute) && minute < 1330 && !wetOut(time)
          ? "campfire"
          : // With something about to start, half the crowd is there already.
            drawn && (i % 2 || drawn.places.length === 1)
            ? drawn.places[i % drawn.places.length]
            : atWork(info, minute, dayOff(info, i, time))
              ? info.work
              : liked.filter((k) => high.has(k))[0] || liked[i % liked.length];
    destination(s, i, key, night);
    if (rooms[key]) {
      p.pos = p.trip.pos.slice();
      p.room = key;
    } else p.pos = p.trip.pos.slice();
    resetMotion(p, true);
    settle(s, i, key);
    p.wait = 15 + ((i * 17) % 70);
    log(s, i, p.status);
  });
  admit(s, citizen, { destination, settle });
  prepare(s);
  return s;
}
// Saves from an earlier town plan describe streets that no longer exist.
export function upgrade(old) {
  if (old?.world !== world) return fresh();
  // Towns saved before the ferry ran have no travelers yet.
  if (old.people.length === visitorId + 1)
    admit(old, citizen, { destination, settle });
  return old.people.length === folk.length ? old : fresh();
}
export function asleep(info, minute) {
  const bed = info.child
      ? 1230
      : info.minor
        ? 1320
        : info.age > 70
          ? 1290
          : 1365,
    rise = info.shift ? Math.min(info.shift - 45, 430) : 400;
  return minute >= bed || minute < rise;
}
export function log(
  state,
  i,
  text,
  { published = false, minute = state.time } = {},
) {
  const entry = { i, text, t: Math.floor(minute) };
  tell(state, published ? { ...entry, published: true } : entry);
  const p = state.people[i];
  p.log = [entry, ...p.log].slice(0, 80);
}
export function purchaseText(place, admitted = false) {
  if (place === "coffee") return "Bought a latte";
  if (place === "stables") return "Rented a horse for the day";
  const item = admitted
    ? "Used a pass"
    : "Bought " + products[place].item.toLowerCase();
  return item + " at " + spots[place][2];
}
// News that belongs to the town rather than to one person.
function announce(s, text) {
  s.events = [
    { i: null, text, t: Math.floor(s.time), published: true },
    ...s.events,
  ].slice(0, 45);
}
const pacing = (p, info) =>
  info.pace * (p.room === null && p.pos[1] < -70 ? stride : 1);
export function nearby(s, i) {
  return s.inside && nearPerson(s.people[i], s.people[visitorId]);
}
// A free place on the logs or at the rail, or -1. Two are kept for the visitor.
function openStation(s, key, me) {
  const g = gatherings[key];
  if (!g) return -1;
  const used = everyone(s).flatMap((q) =>
      q !== me && q.target === key && q.station != null ? [q.station] : [],
    ),
    me_ = folk[s.people.indexOf(me)]?.name,
    own = g.stations.findIndex((a) => a.who && a.who === me_),
    open = g.stations.flatMap((a, j) => (used.includes(j) || a.who ? [] : [j]));
  if (own >= 0) return own;
  return used.length < g.room && open.length
    ? open[Math.floor(draw(s) * open.length)]
    : -1;
}
// The four who race every Sunday.
const paddlers = names.map((n) => profiles.findIndex((p) => p.name === n));
const player = profiles.findIndex((p) => p.name === "Kwame Mensah");
// Where an event draws people, and whether somebody means to go this week.
const draws = {
  market: ["market", "market", "plaza"],
  race: ["sea", "pier", "dock", "overlook"],
  lanterns: ["pier", "sea", "beach"],
  concert: ["concert"],
  film: ["cinema"],
  birthday: ["supper"],
  bonfire: ["bonfire"],
  supper: ["supper"],
  lights: ["linden", "plaza"],
};
// People an event cannot do without.
const cast = { market: vendors, concert: band, film: ["Daniel Park"] };
function drawnTo(info, i, time, ahead = 0) {
  const fair = eventAt(time) || eventAt(time + ahead);
  if (!fair) return null;
  const minute = minuteOf(time);
  if (minute >= fair.until - 20 || asleep(info, minute)) return null;
  if (cast[fair.key]?.includes(info.name))
    return { fair, places: draws[fair.key].slice(0, 1) };
  if (fair.key === "birthday" && birthdays(time).includes(i))
    return { fair, places: ["supper"] };
  if ((i * 37 + dayOf(time) * 11) % 100 >= 62) return null;
  if (atWork(info, minute, dayOff(info, i, time)) && i % 2) return null;
  return { fair, places: draws[fair.key] };
}
// A free place to sit or stand at `key`, for somebody who has none yet.
function vacancy(s, p, key) {
  const all = (rooms[key] || gatherings[key])?.stations;
  return !!all?.some(
    (a, j) =>
      !a.staff &&
      !a.who &&
      !everyone(s).some((q) => q !== p && q.target === key && q.station === j),
  );
}
// Once the seats are taken, the rest of the town finds something else to do.
function packed(s, i, drawn) {
  const [key, more] = drawn.places,
    seats = (rooms[key] || gatherings[key])?.stations.length;
  if (more || !seats || cast[drawn.fair.key]?.includes(folk[i].name))
    return false;
  if (drawn.fair.key === "birthday" && birthdays(s.time).includes(i))
    return false;
  let n = 0;
  s.people.forEach((p, j) => (n += j !== i && p.target === key));
  return n >= seats;
}
// Move the clock to another hour or another day. Everyone is found where they
// would be by then; what they remember, and what you have done, stays.
export function leap(s, time) {
  const next = fresh(time, s.randomState?.value),
    me = s.people[visitorId];
  s.people.forEach((p, i) => {
    if (i === visitorId) return;
    const { log, links, notes, visitor, purchases } = p,
      q = next.people[i];
    for (const k in p) delete p[k];
    Object.assign(p, q, { log, links });
    if (notes) p.notes = notes;
    if (visitor) p.visitor = visitor;
    if (purchases) p.purchases = purchases;
  });
  if (me.room === "ferry") {
    me.room = null;
    me.pos = spots.pier.slice(0, 2);
    me.at = me.pose = null;
  }
  if (s.randomState) {
    s.randomState.value = next.randomState.value;
    s.randomState.draws += next.randomState.draws;
  }
  s.time = time;
  prepare(s);
}
function destination(s, i, key, night = false, rendezvous = false) {
  const p = s.people[i],
    info = folk[i],
    room = rooms[key];
  if (room) {
    const occupied = new Set(
      everyone(s)
        .filter((q) => q !== p && q.target === key)
        .map((q) => q.station),
    );
    let stations = room.stations
      .map((seat, j) => ({ ...seat, j }))
      .filter((a) => !occupied.has(a.j));
    if (room.stations.some((a) => a.pose === "sleep"))
      stations = stations.filter((a) =>
        night && key === info.home ? a.pose === "sleep" : a.pose !== "sleep",
      );
    else {
      const staff = info.work === key && !info.minor;
      const preferred = stations.filter((a) => a.staff === staff);
      if (preferred.length) stations = preferred;
    }
    const seat = stations[Math.floor(draw(s) * stations.length)];
    if (seat) {
      journey(p, key, seat.pos);
      p.station = seat.j;
    } else journey(p, key, [0, room.d / 2 - 2]);
  } else {
    const [x, z] = spots[key];
    let pos = [x, z];
    const j = rendezvous ? -1 : openStation(s, key, p);
    if (j >= 0) {
      const station = gatherings[key].stations[j];
      journey(p, null, station.pos);
      p.station = j;
      p.target = key;
      p.status = "Walking to " + spots[key][2];
      return;
    }
    for (let j = 0; j < 20; j++) {
      if (
        !s.people.some(
          (q) =>
            q !== p && !q.room && distance(q.path.at(-1) || q.pos, pos) < 0.87,
        )
      )
        break;
      const a = j * 2.4,
        r = 0.99 + j * 0.055,
        offset = [x + r * Math.cos(a), z + r * Math.sin(a)];
      if (free(offset) && clear(offset, spots[key])) pos = offset;
    }
    journey(p, null, pos);
  }
  p.target = key;
  p.status = "Walking to " + spots[key][2];
}
// Take up a pose at the station you walked to.
function settle(s, i, key) {
  const p = s.people[i],
    info = folk[i],
    station = (p.room ? rooms[p.room] : gatherings[key])?.stations[p.station];
  p.last = key;
  p.at = null;
  if (station && distance(p.pos, station.pos) < 0.2) {
    p.angle = station.angle;
    p.pose = station.pose;
    p.at = station.at
      ? [...station.at, station.y || 0]
      : station.y
        ? [...station.pos, station.y]
        : null;
    p.status =
      station.status ||
      station.label +
        (/ (at|on|in) /.test(station.label) ? ", " : " at ") +
        spots[key][2];
  } else p.status = key === info.work ? info.task : "At " + spots[key][2];
}
export function simulation(s, store, social) {
  prepare(s);

  let advancingOrders;
  // Normally the clock never waits on the till. During an explicit time
  // jump, settle each minute before a customer moves or a week rolls over.
  function track(promise) {
    if (advancingOrders && promise) advancingOrders.push(promise);
  }
  function checkWeek(before) {
    if (store.renew && weekAt(s.time) > weekAt(before))
      track(
        store
          .renew(s.time)
          .then((x) => Object.assign(s, x))
          .catch(() => {
            s.speed = 0;
            console.error("Wallet renewal failed. Restart the valley.");
          }),
      );
  }
  // Everyone visiting, starting with the one kept in the town's own record.
  const town = s,
    players = [];
  // Explicit single-player time travel only. Use the real movement and
  // attendance checks in one-minute steps, with inference suspended.
  function advanceLocally(to) {
    return social.advance(to, async () => {
      advancingOrders = [];
      try {
        if (to - town.time > 1440) {
          const before = town.time;
          leap(town, to);
          checkWeek(before);
          await Promise.all(advancingOrders);
          Object.assign(town, await store.restock?.(to));
          return;
        }
        while (town.time < to) {
          tick(Math.min(1, to - town.time) * 2, true);
          if (advancingOrders.length)
            await Promise.all(advancingOrders.splice(0));
        }
      } finally {
        advancingOrders = null;
      }
    });
  }
  Object.defineProperty(s, "guests", {
    value: [],
    writable: true,
    configurable: true,
  });
  const engaged = (i, except) =>
    players.some(
      (p) =>
        p !== except &&
        (p.s.chat === i ||
          p.s.companion === i ||
          p.s.passenger === i ||
          p.follow === i),
    );
  function attend(s) {
    let route = 0,
      follow = null,
      warned;
    const visitor = s.people[visitorId];
    let moved = 0;
    function stop() {
      if (s.companion != null) {
        const q = s.people[s.companion];
        q.status = "Taking a break";
        q.wait = 2;
        resetMotion(q);
      }
      s.companion = null;
      s.outing = null;
      follow = null;
      resetMotion(visitor);
      s.chat = null;
      s.walkingTo = null;
    }
    const pastimes = leisure(s, stop, log, s === town);
    // In the saddle, only where the horse can go as well.
    function balked() {
      if (!s.riding || (visitor.mounted && visitor.trip)) return;
      stop();
      visitor.mounted = true;
      return "The horse can’t get there. Get down and walk the rest.";
    }
    function command(data) {
      const { action, i, pos, speed, outside, angle, room } = data;
      // The latest step heard of, whether or not it could be taken.
      if (action === "move" && Number.isSafeInteger(data.n))
        player.heard = Math.max(player.heard, data.n);
      if (action === "finishVisit") {
        if (
          !s.inside ||
          follow != null ||
          s.chat != null ||
          s.companion != null ||
          s.passenger != null ||
          s.sled ||
          atSea(visitor)
        )
          return "Finish your current activity first.";
        return finishVisit(s, visitor, data.route);
      }
      if (action === "leave") {
        stop();
        pastimes.dropOff();
        s.inside = false;
      }
      if (action === "enter" && !s.inside) {
        s.inside = true;
        prepare(s);
      }
      // The clock and the weather belong to everybody who is here.
      if (
        ["morning", "season", "weather", "skip", "speed"].includes(action) &&
        company().length
      )
        return "Other visitors are here too, so time and weather keep their own course.";
      if (action === "morning" && s.time % 1440 < 400 && s.chat == null) {
        const to = s.time + 420 - (s.time % 1440);
        if (social?.advance)
          return advanceLocally(to).then(() => {
            for (const p of s.people)
              if (p.pose === "sleep") p.wait = Math.min(4, p.wait);
          });
        s.time = to;
        for (const p of s.people)
          if (p.pose === "sleep") p.wait = Math.min(4, p.wait);
        if (!s.speed) s.speed = 1;
      }
      if (
        action === "season" &&
        (data.season === null || seasons.includes(data.season))
      )
        s.sky = { ...s.sky, season: data.season };
      if (
        action === "weather" &&
        (data.weather === null || skies.includes(data.weather))
      )
        s.sky = { ...s.sky, weather: data.weather };
      // Sleep until seven, or skip ahead to something worth seeing.
      const bed =
          action === "sleep" &&
          s.inside &&
          visitor.pose === "sleep" &&
          (["mycabin", "hut"].includes(visitor.room) || camping(visitor)),
        fair =
          action === "skip" && upcoming(s.time).find((e) => e.key === data.key);
      if (bed || (fair && !fair.now)) {
        const m = s.time % 1440,
          to = bed
            ? s.time -
              m +
              (m < (camping(visitor) ? 325 : 400) ? 0 : 1440) +
              (camping(visitor) ? 390 : 420)
            : Math.max(s.time, fair.at - 20);
        if (bed && m > 400 && m < 1140) return;
        if (to - s.time > 1440 && social?.crossesPlan?.(to) && warned !== to) {
          warned = to;
          return "This skips a confirmed outing. Choose Skip to it again to confirm.";
        }
        warned = undefined;
        if (bed && company().some((q) => q.me.pose !== "sleep"))
          return "Sleep well. Morning comes once every visitor has turned in.";
        const { pos, room, at, pose, station, target, angle } = visitor,
          day = dayOf(s.time);
        stop();
        pastimes.dropOff();
        pastimes.clear();
        Object.assign(visitor, { pos, room, at, pose, station, target, angle });
        const before = s.time;
        const done = social?.advance ? advanceLocally(to) : null;
        if (!social?.advance) {
          leap(s, to);
          checkWeek(before);
        }
        function wake() {
          if (bed)
            log(
              s,
              visitorId,
              camping(visitor)
                ? "Slept in the tent and woke with the sun"
                : "Slept until morning",
            );
        }
        if (done) return done.then(wake);
        wake();
        if (!social?.advance && dayOf(to) !== day)
          store
            .restock?.(s.time)
            .then((x) => Object.assign(s, x))
            .catch(console.error);
        return;
      }
      if (action === "close") stop();
      if (
        s.biking &&
        (["door", "talk", "invite", "row"].includes(action) ||
          (action === "visit" && rooms[i]))
      )
        pastimes.park();
      // The horse waits outside.
      if (
        s.riding &&
        (["door", "talk", "invite", "row"].includes(action) ||
          (action === "visit" && rooms[i]))
      )
        pastimes.dismount();
      // Lost, or simply done: start again from the square.
      if (action === "restart" && s.inside) return pastimes.restart();
      if (s.sled) return;
      if (action === "speed" && [0, 1, 2, 4].includes(speed)) s.speed = speed;
      // You choose who to be before you walk in.
      if (!s.inside && action !== "look") return;
      if (s.chat == null) {
        const refused = pastimes.act(data);
        if (typeof refused === "string") return refused;
      }
      // Out on the water there is nowhere to walk to.
      const adrift = atSea(visitor);
      if (action === "talk" && engaged(i, player))
        return first(i) + " is with another visitor just now.";
      if (
        action === "talk" &&
        nearby(s, i) &&
        (adrift || visitor.at || s.fishing)
      ) {
        // Close enough already, so stay comfortable.
        const { at, pose, station, target } = visitor;
        stop();
        Object.assign(visitor, { at, pose, station, target });
        s.chat = i;
        return;
      }
      if (adrift && action !== "move") return;
      if (
        action === "invite" &&
        Number.isInteger(i) &&
        s.chat === i &&
        nearby(s, i)
      ) {
        const p = s.people[i];
        const here = location(p),
          agreed = social?.headed?.(i, s),
          goal =
            agreed ??
            [
              "sea",
              "linden",
              "park",
              "beach",
              "pier",
              "stage",
              "bridge",
              "garden",
              "overlook",
              "churchyard",
              "plaza",
            ]
              .filter((k) => distance(here, spots[k]) > 12)
              .sort(
                (a, b) => distance(here, spots[a]) - distance(here, spots[b]),
              )[0];
        const [x, z] = spots[goal];
        stop();
        s.companion = i;
        if (!social) s.speed = 1;
        if (rooms[goal]) destination(town, i, goal);
        else journey(p, null, [x, z]);
        p.target = goal;
        p.status = "Walking with " + you(s);
        journey(
          visitor,
          rooms[goal] ? goal : null,
          rooms[goal]
            ? [0, rooms[goal].d / 2 - 1.6]
            : [
                [x - 0.94, z + 0.25],
                [x + 0.94, z],
                [x, z - 1],
                [x, z + 1],
              ].find((v) => free(v)) || [x, z],
        );
        log(s, i, "Joined " + you(s) + " for a walk to " + spots[goal][2]);
        befriend(s, i);
      }
      // Walk down to a rowboat together, then push off.
      if (
        action === "row" &&
        Number.isInteger(i) &&
        s.chat === i &&
        nearby(s, i)
      ) {
        const p = s.people[i],
          plan = pastimes.outing(i);
        if (plan) {
          stop();
          s.companion = i;
          s.outing = plan.craft;
          s.speed = 1;
          p.status = "Going rowing with " + you(s);
          p.target = plan.a[0] > 0 ? "dock" : "beach";
          journey(visitor, null, plan.a);
          journey(p, null, plan.b);
        }
      }
      if (
        action === "talk" &&
        Number.isInteger(i) &&
        folk[i] &&
        reachable(s.people[i])
      ) {
        stop();
        follow = i;
        s.walkingTo = i;
      }
      if (action === "visit" && Object.hasOwn(spots, i)) {
        stop();
        journey(
          visitor,
          rooms[i] ? i : null,
          rooms[i] ? [0, rooms[i].d / 2 - 1.6] : spots[i],
        );
        const refused = balked();
        if (refused) return refused;
        if (visitor.trip)
          Object.assign(visitor.trip, { visit: i, route: ++route });
      }
      if (action === "door") {
        const door = doorNear(visitor);
        if (door) {
          stop();
          transfer(s, visitor, visitor.room ? null : door);
        }
      }
      if (action === "exitRoom" && visitor.room) {
        stop();
        journey(visitor, null, spots[visitor.room]);
      }
      if (
        action === "walk" &&
        Array.isArray(pos) &&
        pos.length === 2 &&
        pos.every(Number.isFinite)
      ) {
        stop();
        const key = outside ? null : visitor.room;
        if (walkable(key, pos)) journey(visitor, key, pos);
        return balked();
      }
      if (
        action === "move" &&
        Array.isArray(pos) &&
        pos.length === 2 &&
        pos.every(Number.isFinite) &&
        s.chat == null &&
        (room || null) === (visitor.room || null)
      ) {
        if (visitor.trip || follow != null || s.companion != null) stop();
        if (retrace(s, visitor, data.via, pos)) {
          // Walking off is how you get up.
          if (visitor.at || visitor.pose) stop();
          if (Number.isFinite(angle)) visitor.angle = angle;
          moved = Date.now();
        }
      }
    }
    function approach(dt, speed) {
      // They may have boarded the boat or gone up to bed in the meantime.
      if (follow != null && !reachable(s.people[follow])) stop();
      if (follow != null) {
        const p = s.people[follow];
        if (nearby(s, follow) && distance(p.pos, visitor.pos) < 1.75) {
          s.chat = follow;
          s.walkingTo = null;
          follow = null;
          resetMotion(visitor);
          visitor.angle = Math.atan2(
            p.pos[0] - visitor.pos[0],
            p.pos[1] - visitor.pos[1],
          );
          if (!p.pose) p.angle = visitor.angle + Math.PI;
        } else if (!visitor.trip) {
          const [x, z] = p.pos;
          let best;
          for (let j = 0; j < 16; j++) {
            const a = (j * Math.PI) / 8,
              v = [x + Math.sin(a) * 1.28, z + Math.cos(a) * 1.28];
            if (
              walkable(p.room, v, 0.08) &&
              line(p.room, v, p.pos) &&
              (!best || distance(visitor.pos, v) < distance(visitor.pos, best))
            )
              best = v;
          }
          journey(visitor, p.room, best || p.pos);
        }
      }
      if (s.inside) {
        if (s.companion == null)
          // Long walks keep up with the clock when time runs faster.
          advance(
            s,
            visitor,
            dt *
              (visitor.room ? 2.4 : s.riding ? 4 : onFoot.walk) *
              (follow == null ? Math.max(1, speed) : 1),
          );
        else {
          const friend = s.people[s.companion];
          const d = distance(friend.pos, visitor.pos);
          const behind =
            distance(visitor.pos, spots[friend.target]) >
            distance(friend.pos, spots[friend.target]);
          // Heading for the boat, step out a little.
          const pace = dt * speed * (s.outing == null ? 1.14 : 1.9);
          advance(s, visitor, pace * (d > 2 && behind ? 1.45 : 1));
          advance(s, friend, pace * (d > 2 && !behind ? 1.45 : 1));
          if (!visitor.trip && !friend.trip) {
            if (s.outing == null || !pastimes.embark(s.companion, s.outing)) {
              const there = spots[friend.target][2];
              log(s, s.companion, "Walked with " + you(s) + " to " + there);
              s.companion = s.outing = null;
              friend.last = friend.target;
              friend.status = "At " + there;
              friend.wait = 8;
            }
          }
        }
      }
      // The visitor collects a stamp at each checkpoint they reach on foot.
      if (s.inside && !visitor.room && visitor.pos[1] < -50) {
        s.stamps ??= {};
        for (const k of checkpoints)
          if (
            s.stamps[k] == null &&
            distance(visitor.pos, spots[k]) < (k === "hut" ? 6.5 : 4)
          ) {
            s.stamps[k] = Math.floor(s.time);
            log(s, visitorId, "Reached " + spots[k][2]);
          }
      }
    }
    const player = {
      heard: 0,
      s,
      me: visitor,
      command,
      approach,
      stop,
      pastimes,
      get follow() {
        return follow;
      },
      get stepped() {
        return Date.now() - moved < 160;
      },
    };
    const company = () => players.filter((p) => p !== player && p.s.inside);
    players.push(player);
    town.guests = players.slice();
    return player;
  }
  const primary = attend(s);
  // Put away whatever they had out and give up their place in the town.
  function depart(player) {
    player.command({ action: "leave" });
    const p = player.me;
    if (p.room && !rooms[p.room]) {
      player.s.inside = true;
      player.pastimes.restart();
      player.s.inside = false;
    }
    players.splice(players.indexOf(player), 1);
    town.guests = players.slice();
  }
  async function order(i, id, place = "coffee", s = town) {
    if (place === "market" && !eventAt(s.time, place))
      return { error: "The market is on Saturdays, from nine till one" };
    const result = await store.buy(i, id, place, s.guest?.id);
    if (result.error) {
      if (i !== visitorId) log(s, i, result.error);
      return result;
    }
    s.purses = result.purses;
    s.passes = result.passes;
    s.wallets = result.wallets;
    s.cafe = result.cafe;
    s.vendors = result.vendors;
    if (result.guestReceipt && s.guest) {
      const { id, minute } = result.guestReceipt;
      log(s, i, purchaseText(place), { minute });
      (s.guest.receipts ??= new Set()).add(id);
    } else if (result.receipt && social?.purchased)
      social.purchased(result.receipt);
    else if (!result.repeat) log(s, i, purchaseText(place, result.admitted));
    if (place === "stables" && s === town && i < visitorId) horses.hire(i);
    return result;
  }
  // What someone does next, before any agent has an opinion.
  function choose(i, minute) {
    const p = s.people[i],
      info = profiles[i];
    const here = location(p),
      off = dayOff(info, i, s.time) || social?.schoolClosed(info),
      wet = wetOut(s.time, s.sky),
      // In the rain people keep to places with a roof.
      can = (k, until) =>
        !(wet && !rooms[k]) && feasible(info, here, k, minute, until);
    // Start down while there is light, however warm the hut is.
    if (
      high.has(p.last) &&
      minute + minutes(here, spots[info.home], info.pace) + 50 > dusk
    )
      return info.home;
    // Leave in time for the shift even if an outing was suggested earlier.
    if (
      social &&
      info.work &&
      !off &&
      minute < info.shift &&
      minute >= info.shift - 70 &&
      p.last !== info.work &&
      info.shift - minute <=
        Math.ceil(minutes(here, spots[info.work], info.pace)) + 8
    )
      return info.work;
    // Kwame brings his guitar down to the fire most nights, and stays.
    const gig = i === player && eventAt(s.time + 45, "concert");
    if (i === player && !gig && !wet && lit(minute) && p.last === "campfire")
      return minute < 1345 ? null : info.home;
    if (toFire(i)) return "campfire";
    if (p.plan && p.plan !== p.last && can(p.plan)) return p.plan;
    // Nobody wants to miss the market, the race or the lanterns.
    const drawn =
      (!wet || eventAt(s.time + 45, "film")) && here[1] > -156
        ? drawnTo(info, i, s.time, 45)
        : null;
    const standing = drawn && p.last === drawn.places[0] && p.station == null;
    if (drawn && !packed(s, i, drawn)) {
      const places = drawn.places.filter(
        (k) => k !== p.last || (standing && vacancy(s, p, k)),
      );
      if (places.length) return places[Math.floor(draw(s) * places.length)];
      return null;
    }
    const break_ =
      info.work && minute > info.shift + 220 && minute < info.shift + 280;
    if (
      atWork(info, minute, off) &&
      !(break_ && p.last === info.work && draw(s) < 0.5)
    ) {
      if (p.last !== info.work) return info.work;
      const round = info.rounds?.filter((k) =>
        can(k, info.shift + info.hours + 60),
      );
      return round?.length && draw(s) < 0.6
        ? round[Math.floor(draw(s) * round.length)]
        : null;
    }

    const ride = horses.next(i, can);
    if (ride) return ride;
    if (horses.tempted(i, minute)) return "stables";
    const suggestion = social?.routineChoice?.(i);
    if (suggestion && suggestion !== p.last && can(suggestion))
      return suggestion;
    // Good ice is rare, and daylight is short.
    if (
      frozen(s.time, s.sky) &&
      !wet &&
      minute > 560 &&
      minute < 1010 &&
      info.age < 60 &&
      p.last !== "rink" &&
      here[1] > -156 &&
      draw(s) < (info.minor ? 0.35 : 0.1) &&
      openStation(s, "rink", p) >= 0
    )
      return "rink";
    // A cold evening is what the sauna is for.
    if (
      minute > 1000 &&
      minute < 1230 &&
      !info.minor &&
      p.last !== "sauna" &&
      here[1] > -156 &&
      draw(s) < 0.05
    )
      return "sauna";
    // On most evenings a few people end up around the fire.
    const today = Math.floor(s.time / 1440);
    if (
      !wet &&
      lit(minute) &&
      minute < 1300 &&
      !info.child &&
      p.fireside !== today &&
      p.last !== "campfire" &&
      here[1] > -156 &&
      draw(s) < 0.3 &&
      openStation(s, "campfire", p) >= 0
    ) {
      p.fireside = today;
      return "campfire";
    }
    if (minute > 1080 && p.last !== info.home && draw(s) < 0.4)
      return info.home;
    // Young children stay close to home and family after dark.
    if (info.child && minute > 1140) return info.home;
    const friends = [...info.ties.map((t) => t.i), ...info.family]
      .map((j) => s.people[j])
      .filter(
        (q) =>
          !q.trip &&
          q.last &&
          q.last !== p.last &&
          !q.last.startsWith("house") &&
          can(q.last),
      );
    if (friends.length && draw(s) < 0.3)
      return friends[Math.floor(draw(s) * friends.length)].last;
    const choices = info.likes.filter((k) => k !== p.last && can(k));
    // A free day and good light: head for the mountain.
    const climbs = off ? choices.filter((k) => high.has(k)) : [];
    if (climbs.length && !high.has(p.last))
      return climbs[Math.floor(draw(s) * climbs.length)];
    return (
      choices[Math.floor(draw(s) * choices.length)] ||
      (wet ? (p.last === info.home ? "coffee" : info.home) : "plaza")
    );
  }
  // The guitarist sets out as the fire is being lit.
  function toFire(i) {
    const p = s.people[i],
      minute = minuteOf(s.time);
    return (
      i === player &&
      !eventAt(s.time, "concert") &&
      !eventAt(s.time + 45, "concert") &&
      lit(minute + 40) &&
      minute < 1300 &&
      p.last !== "campfire" &&
      location(p)[1] > -156 &&
      !wetOut(s.time, s.sky) &&
      openStation(s, "campfire", p) >= 0
    );
  }
  // Set out in time for something, instead of finishing the coffee first.
  function leaving(i) {
    const p = s.people[i],
      drawn = drawnTo(profiles[i], i, s.time, 40);
    if (toFire(i)) return true;
    if (!drawn || wetOut(s.time, s.sky) || packed(s, i, drawn)) return false;
    const key = drawn.fair.key + dayOf(s.time);
    if (p.fair === key) return false;
    // Not everybody at once.
    if ((s.time * 2 + i * 7) % 40 > 2) return false;
    p.fair = key;
    return !drawn.places.includes(p.last);
  }
  // A shift spans several tasks. Use the same collision-aware routes between
  // work stations without checking in, buying things or getting paid again.
  function workRound(i) {
    const p = s.people[i],
      a = profiles[i],
      key = a.work;
    if (
      !key ||
      key !== p.last ||
      !atWork(
        a,
        minuteOf(s.time),
        dayOff(a, i, s.time) || social.schoolClosed?.(a),
      )
    )
      return;
    const place = rooms[key];
    const vacant = (point) =>
      !s.people.some(
        (q) =>
          q !== p &&
          q.room === p.room &&
          distance(q.trip?.pos ?? q.pos, point) < 0.95,
      );
    let target, station;
    if (place) {
      const stations = place.stations.flatMap((v, j) =>
        !!v.staff === !a.minor && distance(p.pos, v.pos) > 1 && vacant(v.pos)
          ? [j]
          : [],
      );
      if (stations.length) {
        station = stations[Math.floor(draw(s) * stations.length)];
        target = place.stations[station].pos;
      }
    }
    // A single counter, classroom or outdoor workplace still has space for rounds.
    if (!target && !a.minor) {
      const center = place ? p.pos : spots[key];
      for (let j = 0; j < 12; j++) {
        const theta = draw(s) * 2 * Math.PI,
          r = place ? 1.6 : 2 + draw(s) * 2;
        const point = [
          center[0] + Math.cos(theta) * r,
          center[1] + Math.sin(theta) * r,
        ];
        if (
          distance(p.pos, point) > 1 &&
          walkable(p.room, point) &&
          line(p.room, p.pos, point) &&
          vacant(point)
        ) {
          target = point;
          break;
        }
      }
    }
    if (!target) return;
    journey(p, p.room, target);
    if (p.trip) {
      p.trip.round = key;
      p.station = station;
      p.status = a.task || a.job;
    }
  }
  // Settle in, clock on or buy something, and greet whoever is there.
  function arrived(i) {
    const p = s.people[i],
      info = folk[i],
      day = Math.floor(s.time / 1440);
    const spot = p.target,
      working = !!info.work && spot === info.work;
    p.angle = draw(s) * 6.28;
    settle(s, i, spot);
    p.wait = p.room ? 40 + draw(s) * 45 : 18 + draw(s) * 40;
    // Nobody hurries away from a warm fire or a good fishing spot.
    if (gatherings[spot]) p.wait = 70 + draw(s) * 80;
    const m = minuteOf(s.time);
    if (i === player && spot === "campfire")
      p.wait = Math.max(p.wait, (1345 - m) * 2);
    // Whoever has a stall stays until the market is over.
    const on = drawnTo(profiles[i] || info, i, s.time);
    if (on && i < visitorId && on.places.includes(spot))
      p.wait =
        on.places.length === 1
          ? p.station == null && (rooms[spot] || gatherings[spot])
            ? 5 + draw(s) * 5
            : (on.fair.until - m) * 2
          : Math.min((on.fair.until - m) * 2, 40 + draw(s) * 70);
    if (working) {
      p.worked = s.time;
      p.wait = social ? 26 + draw(s) * 36 : 110 + draw(s) * 60;
      log(
        s,
        i,
        (info.minor ? "Arrived at " : "Started work at ") + spots[spot][2],
        { published: true },
      );
      if (!store.renew && store.pay && !info.minor && p.payday !== day) {
        p.payday = day;
        store
          .pay(i, day)
          .then(({ wallets, paid }) => {
            s.wallets = wallets;
            if (paid) log(s, i, "Earned $25 in shift pay");
          })
          .catch(console.error);
      }
    } else if (spot === info.home) log(s, i, "Came home");
    else log(s, i, "Arrived at " + spots[spot][2], { published: true });
    const price = spot === "coffee" ? 450 : products[spot]?.price;
    const back = spot === "stables" && i < visitorId && horses.returned(i);
    if (
      price &&
      !back &&
      (spot !== "stables" || horses.may(i)) &&
      !working &&
      !info.child &&
      store.buy &&
      s.wallets[i] >= price
    ) {
      p.purchases ??= {};
      if (
        p.purchases[spot] !== day &&
        Object.values(p.purchases).filter((v) => v === day).length < 2
      ) {
        p.purchases[spot] = day;
        track(order(i, crypto.randomUUID(), spot).catch(console.error));
      }
    }
    social?.arrived?.(i, spot);
    const other = s.people.findIndex(
      (q, j) =>
        folk[j] &&
        j !== i &&
        s.chat !== j &&
        !(info.tourist && info.family.includes(j)) &&
        nearPerson(q, p, 2.4),
    );
    if (other >= 0) {
      p.links[other] = (p.links[other] || 0) + 1;
      s.people[other].links[i] = (s.people[other].links[i] || 0) + 1;
      log(s, i, "Caught up with " + first(other));
      social?.encounter?.(i, other);
    }
  }
  const horses = riders(s, { log, engaged });
  const tourism = travelers(s, {
    advice: social?.advice,
    destination,
    settle,
    arrived,
    log,
    busy: engaged,
    asleep,
    announce: (text) => announce(s, text),
    pace: pacing,
    pay: (i, day) =>
      store
        .pay?.(i, day)
        .then(({ wallets }) => (s.wallets = wallets))
        .catch(console.error),
  });
  // Out from the shore, around and around, and back when they have had enough.
  function skate(p, i, dt) {
    const home = gatherings.rink.stations[p.station];
    if (!home || !frozen(s.time, s.sky) || engaged(i) || !p.pos) {
      if (home && !engaged(i)) {
        resetMotion(p);
        p.pos = home.pos.slice();
        p.wait = Math.min(p.wait, 3);
      }
      return;
    }
    p.skated = (p.skated || 0) + dt;
    const [x, z] = skater(p.station, p.skated),
      dx = x - p.pos[0],
      dz = z - p.pos[1],
      d = Math.hypot(dx, dz),
      k = Math.min(1, (dt * 3.4) / Math.max(d, 1e-6));
    if (d > 0.01) {
      const want = Math.atan2(dx, dz),
        by = Math.atan2(Math.sin(want - p.angle), Math.cos(want - p.angle));
      p.angle += by * Math.min(1, dt * 4);
    }
    p.pos = [p.pos[0] + dx * k, p.pos[1] + dz * k];
  }
  // Sunday at three: down to the dock, around the buoys, and home.
  function regatta() {
    const on = eventAt(s.time, "race"),
      day = dayOf(s.time),
      m = (s.time % 1440) - 900,
      busy = (i) => engaged(i);
    if (eventAt(s.time + 32, "race") || on)
      s.race = s.race?.day === day ? s.race : { day };
    else s.race = null;
    paddlers.forEach((i, k) => {
      const p = s.people[i];
      if (s.race && !on && !busy(i)) {
        if (p.target !== "dock") destination(s, i, "dock");
        p.wait = 30;
      }
      if (on && p.room !== "race" && !busy(i) && !s.race.over) {
        resetMotion(p);
        p.room = "race";
        p.status = "Racing around the buoys";
      }
      if (p.room !== "race") return;
      if (on) {
        const [x, z, a] = racer(day, k, m);
        p.pos = [x, z];
        p.angle = a;
        if (m > raceTime(day, k) && !s.race.winner) {
          s.race.winner = i;
          if (!(s.race.me?.place === 1))
            log(s, i, "Won the boat race", { published: true });
        }
        return;
      }
      p.room = null;
      p.pos = [
        spots.dock[0] + (k % 2 ? 0.5 : -0.5),
        spots.dock[1] + 5.4 - k * 1.1,
      ];
      p.target = p.last = "dock";
      p.status = "Back from the race";
      p.wait = 4 + k;
    });
  }
  function tick(dt, advancing = false) {
    if (s.randomState) s.randomState.tick++;
    const speed = advancing
      ? 1
      : (players.some((p) => p.s.chat != null)
          ? Math.min(1, s.speed)
          : s.speed) *
        // Tea on the porch slows the valley only for people alone in it.
        (players.length === 1 ? primary.pastimes.ease : 1);
    const day = Math.floor(s.time / 1440);
    const before = s.time;
    s.time += dt * speed * 0.5;
    checkWeek(before);
    freeze(s.time, s.sky);

    if (day !== Math.floor(s.time / 1440))
      track(
        store
          .restock?.(s.time)
          .then((x) => Object.assign(s, x))
          .catch(() => {
            s.speed = 0;
            console.error("Restock failed. Restart the valley.");
          }),
      );
    const prev = everyone(s).map((p) => [p.pos, p.room]);
    for (const p of players) p.approach(dt, speed);
    regatta();
    // The first drops send people indoors.
    const wet = wetOut(s.time, s.sky);
    if (speed) social?.step();
    for (let i = 0; i < visitorId; i++) {
      const p = s.people[i];
      if (p.room === "race") continue;
      if (p.pose === "skate") skate(p, i, dt * speed);

      if (
        wet &&
        !p.room &&
        !p.trip &&
        !(profiles[i].work && p.last === profiles[i].work)
      )
        p.wait = Math.min(p.wait, 2 + (i % 9));
      if (!speed || engaged(i)) continue;
      if (social?.ride?.(i)) continue;
      const meeting = !p.trip && social?.commitment(i);
      if (p.trip) {
        if (social?.waitForPartner(i)) continue;
        const info = profiles[i];
        const yielding = p.trip.yielding;
        const round = p.trip.round,
          errand = p.trip.errand;
        if (p.room && p.blocked % 10 === 3 && social?.rendezvous?.(i, p.target))
          giveWay(s, p, (k) => !engaged(k) && social.canYield?.(k));
        const stopped =
          p.blocked >= 3 &&
          !round &&
          !errand &&
          social?.rendezvous?.(i, p.target) &&
          approachMeeting(s, p, spots[p.target]);
        horses.saddle(i);
        const pace = horses.pace(p, pacing(p, info));
        if (stopped || advance(s, p, dt * speed * pace)) {
          if (yielding) continue;
          if (errand) {
            p.wait = 4;
            p.last = "";
            p.status = "Outside";
          } else if (round) {
            settle(s, i, round);
            p.wait = 26 + draw(s) * 36;
          } else arrived(i);
        }
      } else if (meeting) {
        const together = social.rendezvous?.(i, meeting);
        if (
          p.last !== meeting ||
          (rooms[meeting] && p.room !== meeting) ||
          (together && (p.room || distance(p.pos, spots[meeting]) >= 5))
        )
          destination(s, i, meeting, false, together);
        else p.wait = Math.max(0, p.wait - dt * speed);
      } else if ((p.wait -= dt * speed) <= 0 || leaving(i)) {
        const info = profiles[i],
          minute = minuteOf(s.time),
          night = asleep(info, minute);
        if (night && p.last === info.home) {
          p.wait = 12;
          if (p.pose !== "sleep") destination(s, i, info.home, true);
          continue;
        }
        const next = night ? info.home : choose(i, minute);
        if (!next) {
          // Still on shift. Change stations now and then.
          p.wait = 60;
          if (social) workRound(i);
          else if (p.last === info.work && draw(s) < 0.3)
            destination(s, i, info.work);
          continue;
        }
        if (!night && social?.permits?.(i, next) === false) {
          p.wait = 10;
          continue;
        }
        p.plan = null;
        social?.localChoice?.(i, next);
        destination(s, i, next, night);
      }
    }
    horses.tick();
    if (speed) tourism(dt * speed);
    for (const p of players) p.pastimes.tick(dt);
    everyone(s).forEach((p, i) => {
      p.moving = prev[i][1] === p.room && distance(prev[i][0], p.pos) > 0.0001;
    });
    for (const p of players) if (p.stepped) p.me.moving = true;
  }
  return {
    tick,
    command: primary.command,
    order,
    primary,
    attend,
    depart,
    engaged,
  };
}
