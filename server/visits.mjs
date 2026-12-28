// Who is visiting right now. A browser is recognised by a random token, and
// its visitor stays in the valley while at least one of its pages is open.
import { createHash, randomBytes } from "node:crypto";
import { folk, visitorId } from "../src/map.js";
import { checkpoints } from "../src/hikes.js";
import { looks, stable } from "../src/delights.js";
import { grounded, rack } from "../src/wonders.js";
import { spawn, purchaseText } from "./simulation.mjs";
import { resetMotion } from "./movement.mjs";
import { mountOf } from "./riders.mjs";
import {
  guestView,
  guestName,
  newsFor,
  personal,
  publicEvent,
} from "./guests.mjs";
import { voices } from "./voices.mjs";

const pattern = /(?:^|;\s*)visit=([a-f0-9]{48})(?:;|$)/;
export const tokenOf = (req) => pattern.exec(req.headers.cookie ?? "")?.[1];
export const issue = (secure) => {
  const token = randomBytes(24).toString("hex");
  return {
    token,
    cookie:
      "visit=" +
      token +
      "; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax" +
      (secure ? "; Secure" : ""),
  };
};
const hash = (token) => createHash("sha256").update(token).digest("hex");
const round = (n) => Math.round(n * 1000) / 1000;
const r3 = (a) => a && a.map(round);

// The MCP result also contains every wallet, pass and vendor's accounts.
export function purchaseReply({ error, admitted, repeat }) {
  if (error) return { error };
  return { admitted: !!admitted, repeat: !!repeat };
}

// Draw the person, including ferry and interior poses, without spreading
// their private state. The card only shows items from the public news feed.
function publicFigure(p, moving, news) {
  return {
    pos: p.pos,
    angle: p.angle,
    moving,
    room: p.room,
    at: p.at,
    pose: p.pose,
    station: p.station,
    // Seat occupancy and trail headcounts depend on these two public facts.
    target: p.station != null ? p.target : undefined,
    last: !p.moving && checkpoints.includes(p.last) ? p.last : undefined,
    craft: p.craft,
    status: p.status,
    gear:
      p.room === "cable" && p.gear
        ? { cabin: p.gear.cabin, bench: p.gear.bench }
        : mountOf(p),
    lodge: p.lodge,
    until: p.until,
    log: news,
  };
}

export function visits({ s, sim, store, open, visible, capacity = 24 }) {
  const here = new Map(),
    arriving = new Map(),
    pages = new Set();
  // The one in the town's own record is always known, whether in or not.
  const first = { id: 0, slot: 0, v: s, player: sim.primary, pages: 0 };
  let claimed = false;
  function slot() {
    const used = new Set([0, ...[...here.values()].map((g) => g.slot)]);
    let n = 0;
    while (used.has(n)) n++;
    return n;
  }
  const count = () => [...here.values()].length;
  async function find(token) {
    const key = hash(token);
    if (here.has(key)) return here.get(key);
    if (arriving.has(key)) return arriving.get(key);
    const coming = (async () => {
      if (count() + arriving.size >= capacity) return null;
      const row = await store.guest(key, !open);
      let g;
      if (row.id === 0) {
        claimed = true;
        if (row.name) s.called = row.name;
        g = Object.assign(first, { key, since: Date.now() });
      } else {
        const guest = {
          id: row.id,
          name: row.name,
          // New faces, not a crowd of twins.
          own: row.data?.own ?? { look: row.id % looks.length },
          me: row.data?.me ?? {
            pos: spawn.slice(),
            angle: Math.PI,
            room: null,
            status: "Visiting",
            path: [],
            log: [],
            links: {},
          },
        };
        guest.own.inside = false;
        guest.own.chat = guest.own.companion = guest.own.walkingTo = null;
        guest.own.passenger = null;
        resetMotion(guest.me);
        const v = guestView(s, guest);
        guest.receipts = new Set();
        for (const { id, place, minute } of (await store.pendingGuest?.(
          guest.id,
        )) ?? []) {
          guest.receipts.add(id);
          guest.me.log.unshift({
            i: visitorId,
            text: purchaseText(place),
            t: minute,
          });
        }
        guest.me.log = guest.me.log.slice(0, 80);
        g = {
          id: row.id,
          key,
          slot: slot(),
          v,
          guest,
          player: sim.attend(v),
          pages: 0,
          since: Date.now(),
        };
        // A wallet made since the last count of the money.
        if (s.purses && s.purses[row.id] == null)
          Object.assign(s, await store.balances());
      }
      here.set(key, g);
      return g;
    })();
    arriving.set(key, coming);
    try {
      return await coming;
    } finally {
      arriving.delete(key);
    }
  }
  const keep = async (g) => {
    if (!g.guest) return store.saveGuest(0, s.called, null);
    const applied = [...g.guest.receipts];
    await store.saveGuest(
      g.id,
      g.guest.name,
      {
        own: { ...g.guest.own, inside: false },
        me: { ...g.guest.me, trip: null, path: [] },
      },
      applied,
    );
    for (const id of applied) g.guest.receipts.delete(id);
  };
  // Gone a while. Boats and seats go back to the town.
  async function sweep(after = 60000) {
    for (const [key, g] of here) {
      if (g.pages || Date.now() - (g.left ?? 0) < after) continue;
      here.delete(key);
      talk.forget(g.id);
      if (g.guest) sim.depart(g.player);
      await keep(g);
    }
  }
  function rename(g, name) {
    if (g.guest) g.guest.name = name;
    else s.called = name;
    return keep(g);
  }
  const online = () => [...here.values()].filter((g) => g.pages > 0);
  const present = () => online().filter((g) => g.v.inside);
  const talk = voices(online);

  // ---------------------------------------------------------- what they see
  const busy = (i) => sim.engaged(i);
  // What somebody is riding, and where they left it. Whatever still stands at
  // its usual place is not worth drawing twice.
  const strayed = (o, home) => Math.hypot(o.x - home.x, o.z - home.z) > 1.2;
  const spot = ({ x, z, a }) => ({ x: round(x), z: round(z), a: round(a) });
  const gear = ({ v }) => {
    const b = v.balloon ?? grounded;
    return {
      riding: v.riding || undefined,
      horse: v.riding || strayed(v.horse, stable) ? spot(v.horse) : undefined,
      biking: v.biking || undefined,
      bike: v.biking || strayed(v.bike, rack) ? spot(v.bike) : undefined,
      balloon: b.state !== "rest" || b.at || b.d ? b : undefined,
      cabin: v.cabin ?? undefined,
      bench: v.bench || undefined,
      ferrata: v.ferrata ?? undefined,
      canyon: v.canyon ?? undefined,
      torch: v.torch || undefined,
      helmet: v.helmet || undefined,
      brolly: v.brolly ?? undefined,
    };
  };
  const figure = (g) => {
    const p = g.player.me;
    return {
      pos: r3(p.pos),
      angle: round(p.angle),
      room: p.room || null,
      pose: p.pose || null,
      at: p.at || null,
      moving: !!p.moving,
      target: p.target,
      station: p.station ?? undefined,
      craft: p.room === "lake" ? p.craft : undefined,
      status: "Visiting",
      guest: true,
      id: g.id,
      gear: gear(g),
      name: guestName(g.v),
      look: looks[g.v.look] ? g.v.look : 0,
      outfit: g.v.outfit ?? undefined,
      passenger: g.v.passenger ?? undefined,
      links: {},
      log: [],
    };
  };
  const gone = { pos: [0, 0], angle: 0, room: "away", guest: true };
  const crowd = () => {
    const list = [];
    for (const g of present()) list[g.slot] = g;
    return list;
  };
  const afloat = () => present().filter((g) => g.player.me.room === "lake");
  const without = (v) => ({ ...v, notes: undefined, visitor: undefined });
  // One second's news. The town is written out once and shared by everyone.
  function frames(extra) {
    const publicNews = new Map();
    if (open)
      for (const event of s.events) {
        const { i, t, text } = event;
        if (!publicEvent(event) || i == null) continue;
        if (!publicNews.has(i)) publicNews.set(i, []);
        publicNews.get(i).push({ i, t, text });
      }
    const town = JSON.stringify({
      ...extra,
      world: s.world,
      time: s.time,
      speed: s.speed,
      sky: s.sky,
      cafe: open ? { milk: s.cafe.milk, beans: s.cafe.beans } : s.cafe,
      craft: s.craft.map((c, k) => {
        const g = afloat().find((g) => g.player.me.craft === k)?.player.me;
        return g ? { ...c, x: g.pos[0], z: g.pos[1], a: g.angle } : c;
      }),
      lift: s.lift,
      snowmen: s.snowmen,
      lanterns: s.lanterns,
      tolls: s.tolls,
    }).slice(1, -1);
    const folks = s.people.map((p, i) =>
      i === visitorId
        ? ""
        : open
          ? JSON.stringify(
              publicFigure(p, p.moving && !busy(i), publicNews.get(i) ?? []),
            )
          : JSON.stringify({
              ...without(p),
              links: Object.fromEntries(
                Object.entries(p.links).filter(
                  ([k]) => +k !== visitorId && +k >= 0,
                ),
              ),
              log: p.log.slice(0, 16),
              moving: p.moving && !busy(i),
              gear: p.room === "cable" ? p.gear : mountOf(p),
              trip: undefined,
              path: undefined,
            }),
    );
    const others = crowd(),
      drawn = Array.from(others, (g) => JSON.stringify(g ? figure(g) : gone));
    const visitors = online().length;
    return (g) => {
      const v = g.v,
        // The first visitor is "you" in a diary only to themselves.
        people =
          v.guest && !open
            ? folks.map((t) => t.replace(/( with) you\b/g, "$1 a visitor"))
            : folks.slice(),
        me = g.player.me,
        tail = v.guest ? "g" + g.id : String(visitorId);
      people[visitorId] = JSON.stringify({
        ...without(me),
        log: me.log.slice(0, 16),
      });
      const rest = drawn.map((d, k) =>
        k === g.slot ? JSON.stringify(gone) : d,
      );
      const mine = JSON.stringify({
        ...personal(v),
        neighborhood: visible?.(v),
        inside: !!v.inside,
        heard: g.player.heard,
        chat: v.chat ?? null,
        events: newsFor(s, v, open),
        wallets: open ? { [visitorId]: v.wallets[visitorId] } : v.wallets,
        vendors: open
          ? Object.fromEntries(
              Object.entries(v.vendors).map(
                ([place, { remaining, expires }]) => [
                  place,
                  { remaining, expires },
                ],
              ),
            )
          : v.vendors,
        race: v.race ? { ...s.race, me: v.race.me } : null,
        you: { id: g.id, name: v.guest ? v.guest.name : s.called },
        visitors,
        others: online()
          .filter((q) => q !== g)
          .map((q) => ({
            id: q.id,
            name: guestName(q.v),
            look: looks[q.v.look] ? q.v.look : 0,
            inside: !!q.v.inside,
          })),
        together: present().some((q) => q !== g),
        known: Object.fromEntries(
          s.people.flatMap((p, i) =>
            p.links[tail] ? [[i, p.links[tail]]] : [],
          ),
        ),
      }).slice(1);
      return (
        "{" + town + ',"people":[' + people.concat(rest).join(",") + "]," + mine
      );
    };
  }
  const stride = (p, still) => [
    round(p.pos[0]),
    round(p.pos[1]),
    round(p.angle),
    p.moving && !still ? 1 : 0,
    p.room || 0,
    p.pose || 0,
    p.at || 0,
  ];
  // Between those, only what changes from step to step.
  function steps() {
    const list = s.people.map((p, i) =>
        i === visitorId ? "" : JSON.stringify(stride(p, busy(i))),
      ),
      others = crowd(),
      drawn = Array.from(others, (g) =>
        g ? JSON.stringify(stride(g.player.me)) : '[0,0,0,0,"away",0,0]',
      ),
      boats = afloat().map(({ player: { me } }) => [
        me.craft,
        round(me.pos[0]),
        round(me.pos[1]),
        round(me.angle),
      ]);
    const shared = JSON.stringify({
      time: s.time,
      lift: s.lift,
      boats,
      gear: Array.from(others, (g) => (g ? gear(g) : null)),
      // Residents with a horse out for the day.
      mounts: s.people.flatMap((p, i) =>
        i < visitorId && p.hire
          ? [
              [
                i,
                round(p.hire.x),
                round(p.hire.z),
                round(p.hire.a),
                p.mounted ? 1 : 0,
              ],
            ]
          : [],
      ),
    }).slice(1);
    return (g) => {
      const v = g.v,
        me = g.player.me,
        step = list.slice();
      step[visitorId] = JSON.stringify(stride(me));
      drawn.forEach((d, k) =>
        step.push(k === g.slot ? '[0,0,0,0,"away",0,0]' : d),
      );
      const own = {};
      for (const k of [
        "chat",
        "walkingTo",
        "companion",
        "fishing",
        "toast",
        "warm",
        "riding",
        "horse",
        "sled",
        "tea",
        "playing",
        "bake",
        "biking",
        "bike",
        "balloon",
        "cabin",
        "bench",
        "ferrata",
        "canyon",
        "torch",
        "helmet",
        "brolly",
        "easel",
        "reading",
        "passenger",
      ])
        own[k] = v[k] ?? null;
      own.heard = g.player.heard;
      own.trip = me.trip;
      own.path = me.path;
      return (
        '{"step":[' +
        step.join(",") +
        "]," +
        JSON.stringify(own).slice(1, -1) +
        "," +
        shared
      );
    };
  }
  // For the owner: names and places, never what is in anyone's pockets.
  const roster = () =>
    online().map((g) => ({
      id: g.id,
      name: guestName(g.v),
      inside: !!g.v.inside,
      room: g.player.me.room || null,
      pos: r3(g.player.me.pos),
      with: g.v.chat ?? g.v.companion ?? null,
      look: g.v.look || 0,
    }));
  return {
    find,
    sweep,
    rename,
    online,
    present,
    frames,
    steps,
    roster,
    talk,
    pages,
    capacity,
    first,
    claimed: () => claimed,
    keep,
    save: () => Promise.all(online().map(keep)),
    folk: folk.length,
  };
}
