import {
  rooms,
  nearPerson,
  location,
  doorNear,
  line,
  walkable,
} from "../src/rooms.js";
import {
  journey,
  prepare,
  resetMotion,
  advance,
  steer,
  transfer,
} from "./movement.mjs";
import { products } from "../src/town.js";
import {
  profiles,
  visitorId,
  spots,
  first,
  free,
  distance,
  clear,
} from "../src/map.js";
export const spawn = [-1.5, 5];
function citizen(pos, status, wait, angle) {
  return {
    pos: pos.slice(0, 2),
    room: null,
    path: [],
    status,
    wait,
    angle,
    log: [],
    links: Array(visitorId + 1).fill(0),
    last: "",
    coffee: -1,
  };
}
export function fresh(time = 582) {
  const people = profiles.map((profile, i) => {
    const k =
      i % 3 === 0
        ? profile.home
        : i % 3 === 1
          ? profile.work
          : profile.likes[0];
    const pos =
      [
        [-5, 2.8],
        [2.2, -2],
        [4, 2.5],
      ][i] || spots[k];
    return citizen(
      pos,
      ["At the flower beds", "In Fountain Square", "On the seafront"][i] ||
        "At " + spots[k][2],
      i === 0 ? 12 : (i % 7) * 0.85,
      (i % 3) - 0.8,
    );
  });
  people.push(citizen(spawn, "Visiting", 0, Math.PI));
  const state = {
    time,
    people,
    speed: 1,
    events: [],
    inside: false,
    chat: null,
  };
  for (let i = visitorId - 1; i >= 0; i--)
    log(
      state,
      i,
      [
        "Checked on the dahlias",
        "Opened the cinema",
        "Set up the coffee counter",
      ][i] || people[i].status,
    );
  // Start the first shift with residents at actual stations.
  for (const [i, k, index] of [
    [2, "coffee", 0],
    [11, "lunch", 0],
    [9, "gym", 3],
    [5, "gym", 0],
    [15, "cinema", 0],
    [18, "coffee", 3],
    [20, "lunch", 5],
    [23, profiles[23].home, 1],
  ]) {
    const p = people[i],
      a = rooms[k].stations[index];
    Object.assign(p, {
      room: k,
      last: k,
      target: k,
      pos: a.pos.slice(),
      pose: a.pose,
      status: a.label + " · " + spots[k][2],
      angle: a.angle,
      wait: 55 + i,
      station: index,
    });
  }
  prepare(state);
  return state;
}
export function upgrade(old) {
  if (!old) return fresh();
  if (old.people.length === visitorId + 1) return old;
  const s = fresh(old.time);
  const id = (n) => (n === 3 ? visitorId : n);
  const remap = (entry) => ({ ...entry, i: id(entry.i) });
  for (const [j, p] of old.people.entries()) {
    const next = s.people[id(j)];
    const links = next.links;
    p.links.forEach((v, i) => (links[id(i)] = v));
    Object.assign(next, p, {
      links,
      log: p.log.map(remap),
      path: [],
      wait: j + 1,
      pos: free(p.pos) ? p.pos : next.pos,
    });
  }
  s.events = old.events.map(remap);
  s.speed = old.speed;
  return s;
}
export function log(state, i, text) {
  const entry = { i, text, t: Math.floor(state.time) };
  state.events = [entry, ...state.events].slice(0, 45);
  const p = state.people[i];
  p.log = [entry, ...p.log].slice(0, 80);
}
export function nearby(s, i) {
  return s.inside && nearPerson(s.people[i], s.people[visitorId]);
}
function destination(s, i, key, night = false) {
  const p = s.people[i],
    info = profiles[i],
    room = rooms[key];
  if (room) {
    const occupied = new Set(
      s.people.filter((q) => q !== p && q.target === key).map((q) => q.station),
    );
    let stations = room.stations
      .map((seat, j) => ({ ...seat, j }))
      .filter((a) => !occupied.has(a.j));
    if (key === info.home)
      stations = stations.filter((a) =>
        night ? a.pose === "sleep" : a.pose !== "sleep",
      );
    else {
      const preferred = stations.filter((a) => a.staff === (info.work === key));
      if (preferred.length) stations = preferred;
    }
    const seat = stations[Math.floor(Math.random() * stations.length)];
    if (seat) {
      journey(p, key, seat.pos);
      p.station = seat.j;
    } else journey(p, key, [0, room.d / 2 - 2]);
  } else {
    const [x, z] = spots[key];
    let pos = [x, z];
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
export function simulation(s, store) {
  prepare(s);

  let follow = null,
    keys = [0, 0],
    until = 0;
  const visitor = s.people[visitorId];
  function stop() {
    if (s.companion != null) {
      const q = s.people[s.companion];
      q.status = "Taking a break";
      q.wait = 2;
      resetMotion(q);
    }
    s.companion = null;
    follow = null;
    keys = [0, 0];
    resetMotion(visitor);
    s.chat = null;
    s.walkingTo = null;
  }
  function command({ action, i, pos, speed, outside }) {
    if (action === "leave") {
      stop();
      s.inside = false;
    }
    if (action === "enter" && !s.inside) {
      s.inside = true;
      prepare(s);
    }
    if (action === "morning" && s.time % 1440 < 400 && s.chat == null) {
      s.time += 420 - (s.time % 1440);
      for (const p of s.people)
        if (p.pose === "sleep") p.wait = Math.min(4, p.wait);
      if (!s.speed) s.speed = 1;
    }
    if (action === "close") stop();
    if (action === "speed" && [0, 1, 2, 4].includes(speed)) s.speed = speed;
    if (!s.inside) return;
    if (
      action === "invite" &&
      Number.isInteger(i) &&
      s.chat === i &&
      nearby(s, i)
    ) {
      const p = s.people[i];
      const destination = [
        "sea",
        "market",
        "park",
        "beach",
        "port",
        "stage",
        "canal",
        "court",
        "olive",
        "plaza",
        "bakery",
        "dock",
        "library",
        "garden",
      ]
        .filter((k) => distance(location(p), spots[k]) > 4)
        .sort(
          (a, b) =>
            distance(location(p), spots[a]) - distance(location(p), spots[b]),
        )[0];
      const [x, z] = spots[destination];
      stop();
      s.companion = i;
      s.speed = 1;
      p.status = "Walking with you";
      p.target = destination;
      journey(p, null, [x, z]);
      journey(
        visitor,
        null,
        [
          [x - 0.94, z + 0.25],
          [x + 0.94, z],
          [x, z - 1],
          [x, z + 1],
        ].find((v) => free(v)) || [x, z],
      );
      log(s, i, "Joined you for a walk to " + spots[destination][2]);
      p.links[visitorId]++;
    }
    if (action === "talk" && Number.isInteger(i) && profiles[i]) {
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
    }
    if (
      action === "keys" &&
      Array.isArray(pos) &&
      pos.length === 2 &&
      pos.every(Number.isFinite)
    ) {
      stop();
      const length = Math.max(1, Math.hypot(...pos));
      keys = pos.map((a) => a / length);
      until = Date.now() + 350;
    }
  }
  async function order(i, id, place = "coffee") {
    const result = await store.buy(i, id, place);
    if (result.error) {
      if (i !== visitorId) log(s, i, result.error);
      return result;
    }
    s.wallets = result.wallets;
    s.cafe = result.cafe;
    s.vendors = result.vendors;
    if (!result.repeat) {
      if (place === "coffee") {
        log(s, i, "Bought a latte");
        s.people[i].coffee = Math.floor(s.time / 1440);
      } else
        log(
          s,
          i,
          result.admitted
            ? "Used a pass at " + spots[place][2]
            : "Bought " +
                products[place].item.toLowerCase() +
                " at " +
                spots[place][2],
        );
    }
    return result;
  }
  function tick(dt) {
    const speed = s.chat != null ? Math.min(1, s.speed) : s.speed;
    const day = Math.floor(s.time / 1440);
    s.time += dt * speed * 0.5;
    if (day !== Math.floor(s.time / 1440))
      store.restock().then((x) => Object.assign(s, x));
    const prev = s.people.map((p) => [p.pos, p.room]);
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
      if (Date.now() < until) steer(s, visitor, keys, dt);
      if (s.companion == null)
        advance(s, visitor, dt * (visitor.room ? 2.5 : 3.65));
      else {
        const friend = s.people[s.companion];
        const d = distance(friend.pos, visitor.pos);
        const behind =
          distance(visitor.pos, spots[friend.target]) >
          distance(friend.pos, spots[friend.target]);
        advance(s, visitor, dt * speed * (d > 2 && behind ? 1.65 : 1.14));
        advance(s, friend, dt * speed * (d > 2 && !behind ? 1.65 : 1.14));
        if (!visitor.trip && !friend.trip) {
          log(s, s.companion, "Walked with you to " + spots[friend.target][2]);
          s.companion = null;
          friend.status = "At " + spots[friend.target][2];
          friend.wait = 8;
        }
      }
    }
    for (let i = 0; i < visitorId; i++) {
      const p = s.people[i];
      if (!speed || s.companion === i || s.chat === i || follow === i) continue;
      if (p.trip) {
        if (advance(s, p, dt * speed * 1.22)) {
          const spot = p.target;
          p.status = "At " + spots[spot][2];
          p.wait = 5 + Math.random() * 9;
          p.last = spot;
          p.angle = Math.random() * 2 - 1;
          const info = profiles[i];
          if (spot === info.work) {
            p.status = info.task + " at " + spots[spot][2];
            p.worked = s.time;
            if (store.pay && p.payday !== day) {
              p.payday = day;
              store
                .pay(i, day)
                .then(({ wallets, paid }) => {
                  s.wallets = wallets;
                  if (paid) log(s, i, "Earned $25 in shift pay");
                })
                .catch(console.error);
            }
            p.wait = 25 + (i % 16);
            log(s, i, "Started work at " + spots[spot][2]);
          } else if (spot === info.home) {
            p.status = "Home at " + spots[spot][2];
            log(s, i, "Returned home");
          } else log(s, i, "Arrived at " + spots[spot][2]);
          if (spot === "coffee" && i !== 2 && p.coffee !== day && store.buy) {
            p.coffee = day;
            order(i, crypto.randomUUID()).catch(console.error);
          }
          if (
            products[spot] &&
            spot !== info.work &&
            store.buy &&
            s.wallets[i] >= products[spot].price
          ) {
            p.purchases ??= {};
            if (
              p.purchases[spot] !== day &&
              Object.values(p.purchases).filter((v) => v === day).length < 2
            ) {
              p.purchases[spot] = day;
              order(i, crypto.randomUUID(), spot).catch(console.error);
            }
          }
          if (p.room) {
            const station = rooms[p.room].stations[p.station];
            if (station && distance(p.pos, station.pos) < 0.2) {
              p.angle = station.angle;
              p.pose = station.pose;
              p.status = station.label + " · " + spots[p.room][2];
            }
            p.wait = p.room === info.work ? 120 : 35 + (i % 22);
          }
          const other = s.people.findIndex(
            (q, j) =>
              j < visitorId && j !== i && s.chat !== j && nearPerson(q, p, 2.4),
          );
          if (other >= 0) {
            p.links[other]++;
            s.people[other].links[i]++;
            log(s, i, "Caught up with " + first(other));
          }
        }
      } else if ((p.wait -= dt * speed) <= 0) {
        const info = profiles[i],
          hour = s.time % 1440;
        const night = hour >= 1350 || hour < Math.min(info.shift - 35, 400);
        const onShift = hour >= info.shift - 20 && hour < info.shift + 420;
        const due =
          onShift &&
          p.last !== info.work &&
          (p.worked == null || s.time - p.worked > 75);
        if (night && p.last === info.home) {
          p.wait = 12;
          if (p.pose !== "sleep") destination(s, i, info.home, true);
          p.status = "Sleeping at " + spots[info.home][2];
          continue;
        }
        const choices = info.likes.filter((k) => k !== p.last);
        const next = night
          ? info.home
          : p.plan && p.plan !== p.last
            ? p.plan
            : due
              ? info.work
              : i < 2 &&
                  p.coffee !== day &&
                  p.last &&
                  s.cafe?.milk &&
                  s.wallets[i] >= 450
                ? "coffee"
                : hour > info.shift + 420 &&
                    p.last !== info.home &&
                    Math.random() < 0.25
                  ? info.home
                  : choices[Math.floor(Math.random() * choices.length)] ||
                    "plaza";
        p.plan = null;
        destination(s, i, next, night);
      }
    }
    s.people.forEach((p, i) => {
      p.moving = prev[i][1] === p.room && distance(prev[i][0], p.pos) > 0.0001;
    });
  }
  return { tick, command, order };
}
