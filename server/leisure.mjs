// Things the visitor does just for the pleasure of it: sitting down, taking a
// boat out, and riding the ferry.
import { distance, free, first, folk, visitorId } from "../src/map.js";
import { ferryAt, ashore, places } from "../src/crossing.js";
import {
  fleet,
  craft,
  afloat,
  landfall,
  boatNear,
  onDeck,
} from "../src/water.js";
import { seatNear } from "../src/seats.js";
import { castFrom, bite } from "../src/gatherings.js";
import { vacant, resetMotion } from "./movement.mjs";

export function leisure(s, stop, log) {
  const me = s.people[visitorId];
  s.fishing = null;
  s.passenger ??= null;
  if (s.passenger != null && me.room !== "lake") ashoreAgain(me.pos);
  if (s.craft?.length !== fleet.length) s.craft = craft();
  if (me.room === "lake" && !s.craft[me.craft]) {
    me.room = null;
    me.pos = ashore.slice();
  }
  function step(room, pos, angle = me.angle) {
    stop();
    Object.assign(me, { room, pos: pos.slice(0, 2), angle, craft: null });
  }
  function dry(c) {
    return free(c) && vacant(s, me, null, c);
  }
  // Whoever came along in the rowboat steps out and gets on with their day.
  function ashoreAgain(near) {
    const p = s.people[s.passenger];
    s.passenger = null;
    const apart = (c) => dry(c) && distance(c, me.pos) > 0.85,
      spot = landfall(near, apart) || ashore;
    resetMotion(p);
    Object.assign(p, {
      room: null,
      pos: spot.slice(0, 2),
      target: "dock",
      last: "dock",
      status: "Back from the lake",
      wait: 6,
    });
  }
  // The nearest rowboat that is at the shore and has a dry spot beside it.
  function rowboat() {
    return s.craft
      .map((c, i) => ({ c, i, d: distance([c.x, c.z], me.pos) }))
      .filter(({ c, i }) => {
        return fleet[i].kind === "rowboat" && landfall([c.x, c.z]);
      })
      .sort((a, b) => a.d - b.d)[0];
  }
  const actions = {
    sit() {
      const seat = seatNear(s, me);
      if (!seat || me.at) return;
      stop();
      me.angle = seat.angle;
      me.pose = seat.pose;
      me.at = [...seat.at];
      if (seat.y) me.at[2] = seat.y;
      if (seat.stand) me.pos = seat.stand.slice();
      if (seat.station != null) {
        me.target = seat.place || seat.room;
        me.station = seat.station;
      }
    },
    stand() {
      if (me.at) stop();
    },
    launch() {
      const i = boatNear(s, me.pos);
      if (me.room || me.at || i < 0) return;
      const c = s.craft[i];
      step("lake", [c.x, c.z], c.a);
      me.craft = i;
      c.idle = null;
    },
    paddle({ pos, angle }) {
      if (
        me.room !== "lake" ||
        !Array.isArray(pos) ||
        pos.length !== 2 ||
        !Number.isFinite(angle) ||
        distance(pos, me.pos) > 8 ||
        !afloat(pos)
      )
        return;
      me.pos = pos;
      me.angle = angle;
      Object.assign(s.craft[me.craft], { x: pos[0], z: pos[1], a: angle });
    },
    land() {
      if (me.room !== "lake") return;
      const spot = landfall(me.pos, dry);
      if (!spot) return;
      const from = me.pos;
      s.craft[me.craft].idle = s.time;
      const friend = s.passenger;
      step(null, spot);
      if (friend == null) return;
      ashoreAgain(from);
      log(s, friend, "Went out on the lake with you");
      s.people[friend].links[visitorId]++;
    },
    board() {
      if (
        me.room ||
        ferryAt(s.time).leg !== "here" ||
        distance(me.pos, ashore) > 9
      )
        return;
      const spot = places
        .toReversed()
        .find((c) => onDeck(c) && vacant(s, me, "ferry", c));
      if (spot) step("ferry", spot, Math.PI / 2);
    },
    cast() {
      if (["wait", "bite"].includes(s.fishing?.state)) return;
      const spot = castFrom(me);
      if (!spot) return;
      if (!me.at) {
        stop();
        me.pose = "fish";
        me.angle = spot[2];
      }
      s.fishing = { state: "wait", at: spot.slice(0, 2), from: me.pos };
      s.fishing.left = patience();
    },
    reel() {
      const f = s.fishing;
      if (!f) return;
      if (f.state !== "bite") return putAway();
      f.fish = bite();
      f.state = "landed";
      f.left = 14;
      const { kind, cm } = f.fish,
        name =
          kind === "Gustav"
            ? "Gustav, the giant pike,"
            : (/^[AEIOU]/.test(kind) ? "an " : "a ") + kind;
      s.catches = [
        { kind, cm, t: Math.floor(s.time) },
        ...(s.catches || []),
      ].slice(0, 200);
      log(s, visitorId, `Landed ${name} of ${cm} cm and let it go`);
    },
    // At the pier, down the gangway. At the far shore, the crew runs you back.
    disembark() {
      const { leg } = ferryAt(s.time);
      if (me.room !== "ferry" || !["here", "there"].includes(leg)) return;
      const spot = dry(ashore) ? ashore : landfall(ashore, dry);
      if (spot) step(null, spot, Math.PI);
    },
  };
  // Real seconds until something bites. Dawn and dusk are best.
  function patience() {
    const m = s.time % 1440,
      good = (m > 300 && m < 480) || (m > 1080 && m < 1260);
    return (6 + Math.random() * 15) * (good ? 0.6 : 1);
  }
  function putAway() {
    s.fishing = null;
    if (me.pose === "fish") me.pose = null;
  }
  return {
    act: (data) => actions[data.action]?.(data),
    // Somebody to go rowing with, and where the two of you should meet.
    outing(i) {
      const boat = !folk[i]?.minor && rowboat();
      if (!boat) return null;
      const a = landfall([boat.c.x, boat.c.z]);
      for (let r = 0.95; r < 2.6; r += 0.3)
        for (let j = 0; j < 16; j++) {
          const b = [
            a[0] + Math.sin(j * 0.393) * r,
            a[1] + Math.cos(j * 0.393) * r,
          ];
          if (free(b, 0.05)) return { craft: boat.i, a, b };
        }
      return null;
    },
    embark(i, k) {
      const c = s.craft[k],
        p = s.people[i];
      // Somebody may have been quicker, or the boat has gone home.
      if (distance([c.x, c.z], me.pos) > 5.4) return false;
      step("lake", [c.x, c.z], c.a);
      me.craft = k;
      c.idle = null;
      resetMotion(p);
      Object.assign(p, {
        room: "lake",
        pos: me.pos,
        status: "Out in the rowboat with you",
      });
      s.passenger = i;
      return true;
    },
    dropOff() {
      if (s.passenger != null) ashoreAgain([fleet[0].x, fleet[0].z]);
    },
    // Boats left on some far beach find their way home after a while.
    tick(dt) {
      if (s.passenger != null) {
        const p = s.people[s.passenger];
        p.pos = me.pos;
        p.angle = me.angle + Math.PI;
      }
      const f = s.fishing;
      if (f) {
        const still =
          s.inside &&
          !me.room &&
          distance(me.pos, f.from) < 0.25 &&
          (me.at || me.pose === "fish");
        if (!still) putAway();
        else if ((f.left -= dt) <= 0) {
          if (f.state === "wait") Object.assign(f, { state: "bite", left: 5 });
          else if (f.state === "bite")
            Object.assign(f, { state: "wait", left: patience(), lost: true });
          else putAway();
        }
      }
      s.craft.forEach((c, i) => {
        const { x, z, a } = fleet[i];
        if (
          c.idle != null &&
          s.time - c.idle > 45 &&
          distance(me.pos, [c.x, c.z]) > 45
        )
          Object.assign(c, { x, z, a, idle: null });
      });
    },
  };
}
