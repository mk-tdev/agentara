import { draw } from "./entropy.mjs";
// Things the visitor does just for the pleasure of it: sitting down, taking a
// boat out, and riding the ferry.
import {
  distance,
  free,
  first,
  folk,
  visitorId,
  pierAt,
  spots,
} from "../src/map.js";
import {
  ferryAt,
  ashore,
  places,
  alongside,
  farAshore,
} from "../src/crossing.js";
import {
  fleet,
  craft,
  afloat,
  landfall,
  boatNear,
  onDeck,
  wade,
  plunge,
  deepAt,
} from "../src/water.js";
import { seatNear } from "../src/seats.js";
import { castFrom, bite, lit } from "../src/gatherings.js";
import {
  forageNear,
  findOf,
  horseNear,
  hired,
  stable,
  atSled,
  slide,
  sledAt,
  sledAngle,
  sledLength,
  frozen,
  snowSpot,
  onPorch,
  kettle,
  instrumentNear,
  breathingSpot,
  crisp,
  crust,
  kneads,
  shapes,
  looks,
} from "../src/delights.js";
import {
  balloonAt,
  bellNear,
  bikeNear,
  clearance,
  byBalloon,
  cabinAt,
  cabinHere,
  canGaze,
  canPaint,
  clearing,
  drifting,
  driftLength,
  flyable,
  gazing,
  grounded,
  painting,
  rack,
  soaking,
  tentNear,
  tentSpot,
} from "../src/wonders.js";
import {
  brink,
  canyonNear,
  descent,
  faceAt,
  ferrataNear,
  last,
  lasts,
  meeting,
  paces,
  reach,
} from "../src/cliff.js";
import {
  chamberAt,
  hatch,
  hatchNear,
  ladder,
  ladderNear,
} from "../src/caverns.js";
import { titles } from "../src/library.js";
import { constellations } from "../src/stars.js";
import { height } from "../src/terrain.js";
import { rink } from "../src/town.js";
import { onRink } from "../src/map.js";
import {
  eventAt,
  dayOf,
  wetOut,
  course,
  crew,
  raceTime,
  weatherAt,
} from "../src/almanac.js";
import { sightKeys } from "../src/sights.js";
import { vacant, resetMotion } from "./movement.mjs";
import { befriend, you } from "./guests.mjs";
import { crewed } from "../src/crowd.js";

export const toasted = (t) =>
  t < 7 ? "pale" : t < 14 ? "golden" : t < 20 ? "dark" : "burnt";
export function leisure(s, stop, log, shared = true) {
  const me = s.people[visitorId];
  s.fishing = null;
  s.toast = null;
  s.race = null;
  s.warm = 0;
  s.tea = s.sled = s.playing = s.bake = null;
  s.riding = s.biking = me.mounted = false;
  s.horse ??= { ...stable };
  s.bike ??= { ...rack };
  s.balloon = { ...grounded };
  s.lift ??= 0;
  s.cabin = s.easel = null;
  s.reading = false;
  s.torch ??= false;
  s.helmet ??= false;
  s.brolly ??= null;
  s.delved ??= {};
  s.ferrata = s.canyon = null;
  if (["balloon", "cable", "ferrata", "canyon"].includes(me.room))
    Object.assign(me, {
      room: null,
      pos: spots[me.room === "cable" ? "cablecar" : me.room].slice(0, 2),
      pose: null,
    });
  s.picked ??= {};
  s.pressed ??= {};
  s.snowmen ??= [];
  s.basket ??= [];
  s.dog ??= { with: false };
  s.found ??= {};
  s.lanterns ??= [];
  s.passenger ??= null;
  // Your bed once had you lying across it.
  if (me.room === "mycabin" && me.pose === "sleep") me.angle = 0;
  // Nobody is left treading water overnight.
  if (me.room === "swim")
    Object.assign(me, { room: null, pos: spots.beach.slice(0, 2), pose: null });
  if (s.passenger != null && me.room !== "lake") ashoreAgain(me.pos);
  if (s.craft?.length !== fleet.length) s.craft = craft();
  if (me.room === "lake" && (!s.craft[me.craft] || crewed(s, me.craft))) {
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
  function plungeIn(to, angle) {
    step("swim", to, angle);
    if (s.warm > 0.5)
      log(s, visitorId, "Went straight from the sauna into the lake");
    s.warm = 0;
  }
  const baker = folk.findIndex((p) => p?.name === "Karim Haddad");
  const atOven = () =>
    me.room === "bakery" &&
    s.people[baker].room === "bakery" &&
    distance(me.pos, [-1, -1.2]) < 2.6;
  // Down from the saddle, on whichever side is clear.
  function dismount() {
    if (!s.riding) return;
    s.riding = me.mounted = false;
    s.horse = { x: me.pos[0], z: me.pos[1], a: me.angle, idle: s.time };
    for (const t of [1, -1, 2.2, -2.2, 3.1]) {
      const a = me.angle + (t * Math.PI) / 2,
        c = [me.pos[0] + Math.sin(a) * 1.15, me.pos[1] + Math.cos(a) * 1.15];
      if (dry(c)) {
        me.pos = c;
        break;
      }
    }
  }
  function park() {
    if (!s.biking) return;
    s.biking = false;
    s.bike = { x: me.pos[0], z: me.pos[1], a: me.angle, idle: s.time };
    for (const t of [1, -1, 2, 0]) {
      const a = me.angle + (t * Math.PI) / 2,
        c = [me.pos[0] + Math.sin(a) * 0.85, me.pos[1] + Math.cos(a) * 0.85];
      if (dry(c)) {
        me.pos = c;
        break;
      }
    }
  }
  // Out of the basket or the cabin, onto the nearest clear ground.
  function alight(near, from = 1.6) {
    let spot = null;
    for (let r = from; r < 9 && !spot; r += 0.5)
      for (let i = 0; i < 16 && !spot; i++) {
        const c = [
          near[0] + Math.sin(i * 0.393) * r,
          near[1] + Math.cos(i * 0.393) * r,
        ];
        if (dry(c)) spot = c;
      }
    step(null, spot || near);
  }
  // Nobody hangs on a steel cable in a thunderstorm.
  const thunder = () =>
    wetOut(s.time, s.sky) && weatherAt(s.time, s.sky).storm > 0.2;
  function kitUp() {
    s.helmet = true;
    s.brolly = null;
  }
  function onto(room, at) {
    step(room, [at.x, at.z], at.angle);
    kitUp();
  }
  // Whatever you are in the middle of, back on the square with everything
  // put away. What you own, caught and pressed stays yours.
  function restart() {
    const boat = me.room === "lake" ? me.craft : null,
      from = me.room;
    s.fishing = s.toast = s.tea = s.sled = s.playing = s.bake = null;
    s.riding = s.biking = s.reading = me.mounted = false;
    s.easel = s.cabin = s.ferrata = s.canyon = null;
    s.torch = s.helmet = false;
    s.brolly = null;
    s.warm = 0;
    s.horse = { ...stable };
    s.bike = { ...rack };
    if (from === "balloon") s.balloon = { ...grounded };
    const near = spots.plaza;
    let spot = null;
    for (let r = 0; r < 9 && !spot; r += 0.5)
      for (let i = 0; i < 16 && !spot; i++) {
        const c = [
          near[0] + Math.sin(i * 0.393) * r,
          near[1] + Math.cos(i * 0.393) * r,
        ];
        if (dry(c)) spot = c;
      }
    step(null, spot || near, 0);
    if (boat != null) {
      const { x, z, a } = fleet[boat];
      s.craft[boat] = { x, z, a };
    }
    if (s.passenger != null) ashoreAgain([fleet[0].x, fleet[0].z]);
  }
  const byFire = () => me.target === "campfire" && !!me.at && !me.room;
  // Paddlers count from the bell, on the town clock.
  const raceClock = () => (s.time % 1440) - 900;
  // The nearest rowboat that is at the shore and has a dry spot beside it.
  function rowboat() {
    return s.craft
      .map((c, i) => ({ c, i, d: distance([c.x, c.z], me.pos) }))
      .filter(({ c, i }) => {
        return (
          fleet[i].kind === "rowboat" && landfall([c.x, c.z]) && !crewed(s, i)
        );
      })
      .sort((a, b) => a.d - b.d)[0];
  }
  const others = () => (s.guests ?? []).filter((v) => v.me !== me);
  const balloonsNear = (at) =>
    others().some(({ s: v }) => {
      const b = v.inside && v.balloon && balloonAt(v);
      return b && b.state !== "rest" && distance([b.x, b.z], at) < clearance;
    });
  const actions = {
    look({ avatar }) {
      const k = looks.findIndex((l) => l.avatar === avatar);
      if (k >= 0) s.look = k;
    },
    dress({ outfit }) {
      if ([null, "rain", "winter"].includes(outfit)) s.outfit = outfit;
    },
    mount() {
      if (!horseNear(s, me)) return;
      if (!hired(s)) return "Rent the horse at the riding stables first.";
      const { x, z, a } = s.horse;
      stop();
      s.riding = me.mounted = true;
      me.pos = [x, z];
      me.angle = a;
      if (s.rode !== dayOf(s.time)) log(s, visitorId, "Took the horse out");
      s.rode = dayOf(s.time);
    },
    dismount,
    cycle() {
      if (!bikeNear(s, me)) return;
      const { x, z, a } = s.bike;
      stop();
      s.biking = true;
      me.pos = [x, z];
      me.angle = a;
    },
    park,
    balloon() {
      if (!byBalloon(s, me) || me.at || !flyable(s.time, s.sky)) return;
      const { x, z, d } = balloonAt(s);
      // Two envelopes need a good deal of room between them.
      if (balloonsNear([x, z]))
        return "Another visitor's balloon is close by. Give it a minute to drift clear.";
      step("balloon", [x, z]);
      s.balloon = {
        d: d > driftLength - 6 ? 0 : d,
        at: [x, z],
        y: height(x, z),
        heat: 0.3,
        state: "fly",
      };
      log(s, visitorId, "Went up in the balloon");
    },
    burn() {
      if (me.room !== "balloon") return;
      s.balloon.heat = Math.min(1, s.balloon.heat + 0.16);
      if (s.balloon.state === "land") s.balloon.state = "fly";
    },
    descend() {
      if (me.room !== "balloon" || s.balloon.state !== "fly") return;
      const { x, z } = balloonAt(s);
      Object.assign(s.balloon, {
        at: [x, z],
        to: clearing([x, z]) || [x, z],
        state: "land",
      });
    },
    cable() {
      const c = cabinHere(s, me);
      if (!c || c.cabin == null || me.at) return;
      const residentSeats = s.people
        .filter((p) => p.room === "cable" && p.gear?.cabin === c.cabin)
        .map((p) => p.gear.bench);
      if (
        residentSeats.length +
          others().filter((v) => v.me.room === "cable" && v.s.cabin === c.cabin)
            .length >=
        4
      )
        return "This cabin is full. Please wait for the next one.";
      const { x, z } = cabinAt(s.lift, c.cabin);
      step("cable", [x, z]);
      me.pose = "sit";
      s.cabin = c.cabin;
      // Whoever is in there already keeps their place on the bench.
      const taken = others()
        .filter((v) => v.me.room === "cable" && v.s.cabin === c.cabin)
        .map((v) => v.s.bench || 0);
      s.bench =
        [0, 1, 2, 3].find(
          (n) => !taken.includes(n) && !residentSeats.includes(n),
        ) ?? 0;
    },
    // Out of the backpack: a light, an umbrella and something for your head.
    torch() {
      s.torch = !s.torch;
    },
    helmet() {
      if (!["ferrata", "canyon"].includes(me.room)) s.helmet = !s.helmet;
    },
    umbrella({ open }) {
      s.brolly = open === true;
    },
    // Clip on at either end of the cable.
    ferrata() {
      const end = ferrataNear(me);
      if (!end) return;
      if (thunder())
        return "There is thunder about, and that is a steel cable. Wait for it to pass.";
      const d = end === "foot" ? 0 : reach;
      onto("ferrata", faceAt(d));
      s.ferrata = { d, go: 0, from: end };
    },
    climb({ go, quick }) {
      if (me.room !== "ferrata" || s.ferrata.lower) return;
      s.ferrata.go = Math.sign(Number(go)) || 0;
      s.ferrata.quick = quick === true;
    },
    // Had enough? A rope brings you back to the foot.
    lower() {
      if (me.room === "ferrata") s.ferrata.lower = true;
    },
    canyon() {
      const end = canyonNear(me);
      if (!end) return;
      if (thunder())
        return "The water comes up fast in a thunderstorm. Wait for it to pass.";
      onto("canyon", { x: brink[0], z: brink[1], angle: 0 });
      s.canyon = { i: 0, t: 0, go: false };
    },
    // The next drop, whatever it is.
    drop() {
      if (me.room !== "canyon" || s.canyon.go) return;
      s.canyon.go = true;
      s.canyon.t = 0;
    },
    bail() {
      if (me.room !== "canyon" || s.canyon.go) return;
      const { i } = s.canyon;
      s.canyon = null;
      alight(i ? me.pos : brink, i ? 4.5 : 3);
    },
    // Up the shaft at the back of the cave, or down it.
    ladder() {
      if (ladderNear(me)) step(null, hatch, 0);
      else if (hatchNear(me)) step("cave", ladder, 0);
    },
    camp() {
      const at = tentSpot(s, me);
      if (!at) return;
      s.tent = { x: at[0], z: at[1], a: at[2] };
      log(s, visitorId, "Pitched the tent");
    },
    strike() {
      if (tentNear(s, me)) s.tent = null;
    },
    crawl() {
      if (!tentNear(s, me)) return;
      const { x, z, a } = s.tent;
      stop();
      Object.assign(me, {
        at: [x, z, height(x, z) + 0.12],
        pose: "sleep",
        angle: a,
        target: "tent",
      });
    },
    gaze() {
      if (!canGaze(s, me)) return;
      const at = me.pos.slice(),
        angle = me.angle;
      stop();
      Object.assign(me, {
        at: [...at, height(...at) + 0.05],
        pose: "sleep",
        angle,
        target: "stars",
      });
      if (s.gazed !== dayOf(s.time)) log(s, visitorId, "Lay under the stars");
      s.gazed = dayOf(s.time);
    },
    easel({ angle }) {
      if (Number.isFinite(angle)) me.angle = angle;
      if (!canPaint(s, me)) return;
      stop();
      s.easel = {
        x: me.pos[0] + Math.sin(me.angle) * 0.86,
        z: me.pos[1] + Math.cos(me.angle) * 0.86,
        a: me.angle + Math.PI,
        from: me.pos.slice(),
        t: 0,
        id: Date.now(),
      };
    },
    pack() {
      s.easel = null;
    },
    borrow({ book }) {
      if (me.room !== "library" || !(book === null || book in titles)) return;
      if (book && s.book !== book)
        log(s, visitorId, `Borrowed “${titles[book]}” from the library`);
      s.book = book;
    },
    read() {
      if (s.book && me.at) s.reading = true;
    },
    shut() {
      s.reading = false;
    },
    trace({ key }) {
      if (!gazing(me) || !(key in constellations)) return;
      s.traced ??= {};
      if (s.traced[key] == null) {
        s.traced[key] = s.time;
        log(s, visitorId, `Found ${constellations[key].name} in the night sky`);
      }
    },
    toll() {
      if (bellNear(me)) s.tolls = (s.tolls || 0) + 1;
    },
    forage() {
      const p = forageNear(s, me);
      if (!p) return;
      const kind = findOf(p.kind),
        had = s.pressed[p.kind];
      s.picked = { ...s.picked, [p.id]: Math.floor(s.time) };
      s.pressed = {
        ...s.pressed,
        [p.kind]: {
          n: (had?.n || 0) + 1,
          t: had?.t ?? Math.floor(s.time),
        },
      };
      if (!had)
        log(
          s,
          visitorId,
          `Found ${kind.name.toLowerCase()} for the first time`,
        );
    },
    sled() {
      if (!atSled(me) || !frozen(s.time, s.sky) || s.riding) return;
      stop();
      s.sled = { t: 0 };
      me.pos = sledAt(0);
      me.angle = sledAngle;
      me.pose = "sled";
    },
    snowman() {
      const at = snowSpot(s, me);
      if (!at) return;
      s.snowmen = [
        ...s.snowmen,
        { x: at[0], z: at[1], a: me.angle + Math.PI, t: Math.floor(s.time) },
      ];
      log(s, visitorId, "Built a snowman");
    },
    tea() {
      if (onPorch(me) && !s.tea) s.tea = { t: 0 };
    },
    play() {
      const kind = instrumentNear(me);
      if (!kind || s.playing) return;
      s.playing = kind;
      log(
        s,
        visitorId,
        kind === "piano" ? "Played the church piano" : "Played the guitar",
      );
    },
    rest() {
      s.playing = null;
    },
    breathe() {
      const where = breathingSpot(me);
      if (where)
        log(
          s,
          visitorId,
          where === "summit"
            ? "Sat breathing with the wind on the summit"
            : "Sat breathing with the waves on the island",
        );
    },
    cake() {
      const on = eventAt(s.time, "birthday") || eventAt(s.time, "supper");
      if (!on || me.target !== "supper" || !me.at || s.fed === dayOf(s.time))
        return;
      s.fed = dayOf(s.time);
      log(
        s,
        visitorId,
        on.key === "supper"
          ? "Ate far too much at the harvest supper"
          : "Had a slice of birthday cake",
      );
    },
    keep() {
      const f = s.fishing;
      if (f?.state !== "landed" || f.kept || s.basket.length >= 5) return;
      // Nobody would forgive you for eating Gustav.
      if (f.fish.kind === "Gustav") return;
      f.kept = true;
      s.basket = [...s.basket, { ...f.fish }];
    },
    grill() {
      if (
        s.toast ||
        !s.basket.length ||
        !byFire() ||
        !lit(s.time % 1440) ||
        wetOut(s.time, s.sky)
      )
        return;
      s.toast = { t: 0, fish: s.basket[0] };
      s.basket = s.basket.slice(1);
    },
    bake({ shape }) {
      const b = s.bake;
      if (!atOven()) return;
      if (!b) s.bake = { step: "knead", n: 0, t: 0 };
      else if (b.step === "knead") {
        if (++b.n >= kneads) b.step = "shape";
      } else if (b.step === "shape" && shapes.includes(shape))
        Object.assign(b, { step: "oven", t: 0, shape });
      else if (b.step === "oven") {
        const how = crust(b.t);
        s.bake = null;
        s.loaves = { ...s.loaves, [how]: (s.loaves?.[how] || 0) + 1 };
        log(
          s,
          visitorId,
          {
            pale: `Took a ${b.shape} out of Karim’s oven too soon`,
            golden: `Baked a golden ${b.shape} with Karim`,
            dark: `Baked a dark, crusty ${b.shape} with Karim`,
            burnt: `Burnt a ${b.shape}. Karim was kind about it`,
          }[how],
        );
      }
    },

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
      // From the shore, or over the side from the water.
      if ((me.room && me.room !== "swim") || me.at || i < 0) return;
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
      log(s, friend, "Went out on the lake with " + you(s));
      befriend(s, friend);
    },
    board() {
      if (me.room || !alongside(ferryAt(s.time), me.pos)) return;
      const spot = places
        .toReversed()
        .find((c) => onDeck(c) && vacant(s, me, "ferry", c));
      if (spot) step("ferry", spot, Math.PI / 2);
    },
    wade() {
      const to = !me.at && wade(me);
      if (to) plungeIn(to, Math.atan2(to[0] - me.pos[0], to[1] - me.pos[1]));
    },
    dive() {
      const to = !me.at && plunge(me);
      if (to) plungeIn(to, 0);
    },
    float() {
      if (me.room !== "swim") return;
      me.pose = me.pose === "float" || deepAt(me.pos) < 0.45 ? null : "float";
    },
    ashore() {
      const spot = me.room === "swim" && landfall(me.pos, dry);
      if (spot) step(null, spot);
    },
    ladle() {
      if (me.room !== "sauna") return;
      s.ladles = (s.ladles || 0) + 1;
      s.warm = Math.min(1, s.warm + 0.2);
    },
    toast() {
      if (s.toast || !byFire() || !lit(s.time % 1440) || wetOut(s.time, s.sky))
        return;
      s.toast = { t: 0 };
    },
    eat() {
      if (!s.toast) return;
      if (s.toast.fish) {
        const { kind } = s.toast.fish,
          state = crisp(s.toast.t),
          a = /^[AEIOU]/.test(kind) ? "an" : "a";
        if (state === "raw") return;
        s.toast = null;
        s.grilled = { ...s.grilled, [state]: (s.grilled?.[state] || 0) + 1 };
        return log(
          s,
          visitorId,
          {
            done: `Grilled ${a} ${kind} just right over the campfire`,
            crisp: `Ate ${a} ${kind} with a good crisp skin`,
            burnt: `Burnt ${a} ${kind} and gave it to the gulls`,
          }[state],
        );
      }
      const how = toasted(s.toast.t);
      s.toast = null;
      s.treats = { ...s.treats, [how]: (s.treats?.[how] || 0) + 1 };
      log(
        s,
        visitorId,
        {
          pale: "Ate a marshmallow that was barely warm",
          golden: "Toasted a marshmallow to a perfect gold",
          dark: "Ate a well-done marshmallow",
          burnt: "Burnt a marshmallow and ate it anyway",
        }[how],
      );
    },
    dog(data) {
      const on = data.with === true;
      if (s.dog.with === on) return;
      s.dog.with = on;
      log(
        s,
        visitorId,
        on
          ? "Set off with Biscuit the beagle"
          : "Sent Biscuit home to the farm",
      );
    },
    lantern() {
      if (!eventAt(s.time, "lanterns") || me.room === "ferry" || me.at) return;
      const from = me.room === "lake" || me.room === "swim",
        reach = from ? 1.8 : 3.2;
      for (let i = 0; i < 16; i++) {
        const a =
            me.angle + ((i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI) / 8,
          at = [
            me.pos[0] + Math.sin(a) * reach,
            me.pos[1] + Math.cos(a) * reach,
          ];
        if (!afloat(at)) continue;
        s.lanterns = [
          ...s.lanterns,
          { x: at[0], z: at[1], t: Math.floor(s.time) },
        ].slice(-24);
        return log(s, visitorId, "Set a lantern on the water");
      }
    },
    enlist() {
      const m = raceClock();
      if (
        me.room !== "lake" ||
        !s.race ||
        s.race.me ||
        m > 4 ||
        distance(me.pos, course.start) > 26
      )
        return;
      s.race.me = { next: 0 };
      log(s, visitorId, "Lined up for the boat race");
    },
    photo({ seen }) {
      if (!Array.isArray(seen)) return;
      s.photos = (s.photos || 0) + 1;
      for (const k of new Set(seen.filter((q) => sightKeys.has(q))))
        s.found[k] ??= Math.floor(s.time);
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
      f.fish = bite(() => draw(s));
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
      log(s, visitorId, `Landed ${name} of ${cm} cm`);
    },
    // At the pier, down the gangway. At the far shore, the crew runs you back.
    disembark({ town }) {
      const { leg } = ferryAt(s.time);
      if (me.room !== "ferry" || !["here", "there"].includes(leg)) return;
      // On the far side you may look round, or have the launch run you home.
      const to = leg === "there" && !town ? farAshore : ashore,
        spot = dry(to) ? to : landfall(to, dry);
      if (spot) step(null, spot, to === ashore ? Math.PI : 0);
    },
  };
  // Real seconds until something bites. Dawn and dusk are best.
  function patience() {
    const m = s.time % 1440,
      good = (m > 300 && m < 480) || (m > 1080 && m < 1260);
    return (6 + draw(s) * 15) * (good ? 0.6 : 1);
  }
  function putAway() {
    s.fishing = null;
    if (me.pose === "fish") me.pose = null;
  }
  return {
    act: (data) => {
      // Halfway down a hill there is only one thing to do.
      if (s.sled) return;
      if (s.playing && !["play", "rest", "photo", "look"].includes(data.action))
        s.playing = null;
      if (
        s.riding &&
        [
          "sit",
          "launch",
          "board",
          "wade",
          "dive",
          "cast",
          "cycle",
          "balloon",
          "cable",
          "ferrata",
          "canyon",
          "ladder",
        ].includes(data.action)
      )
        dismount();
      if (
        s.biking &&
        [
          "sit",
          "launch",
          "board",
          "wade",
          "dive",
          "cast",
          "mount",
          "balloon",
          "cable",
          "ferrata",
          "canyon",
          "ladder",
        ].includes(data.action)
      )
        park();
      return actions[data.action]?.(data);
    },
    dismount,
    park,
    restart,
    // A cup of tea on the porch makes the whole valley take its time.
    get ease() {
      return (s.tea?.t > kettle && onPorch(me)) || soaking(me) ? 0.35 : 1;
    },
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
        status: "Out in the rowboat with " + you(s),
      });
      s.passenger = i;
      return true;
    },
    dropOff() {
      if (s.passenger != null) ashoreAgain([fleet[0].x, fleet[0].z]);
    },
    clear() {
      s.toast = s.fishing = s.tea = s.sled = s.playing = s.bake = null;
      s.lanterns = [];
      s.riding = s.biking = s.reading = me.mounted = false;
      s.easel = null;
      s.horse = { ...stable };
      s.bike = { ...rack };
    },
    // Boats left on some far beach find their way home after a while.
    tick(dt) {
      if (s.passenger != null) {
        const p = s.people[s.passenger];
        p.pos = me.pos;
        p.angle = me.angle + Math.PI;
      }
      // Walk up the shingle and you are out of the water.
      if (me.room === "swim" && deepAt(me.pos) < -0.02) actions.ashore();
      if (me.room === "sauna")
        s.warm = Math.min(1, s.warm + (dt / 30) * (me.at ? 1.6 : 1));
      else s.warm = Math.max(0, s.warm - dt / 120);
      // The cabins go round all day, whether anyone is in them or not.
      if (shared) s.lift = (s.lift + dt) % 1e6;
      if (me.room === "cable") {
        const c = cabinAt(s.lift, s.cabin ?? 0);
        me.pos = [c.x, c.z];
        me.pose = "sit";
        if (c.arrived || !s.inside) {
          const end = c.u > 0.5 ? "cabletop" : "cablecar";
          s.cabin = null;
          alight(spots[end]);
          log(
            s,
            visitorId,
            end === "cabletop"
              ? "Rode the cable car up to the hut"
              : "Rode the cable car down to town",
          );
        }
      }
      if (me.room === "ferrata") {
        const f = s.ferrata;
        if (!s.inside) f.lower = true;
        f.d += f.lower
          ? -paces.lower * dt
          : f.go * (f.quick ? paces.quick : paces.climb) * dt;
        f.d = Math.max(0, Math.min(reach, f.d));
        const at = faceAt(f.d);
        me.pos = [at.x, at.z];
        me.angle = at.angle;
        const up = f.d >= reach,
          down = f.d <= 0;
        if ((up && f.go > 0) || (down && (f.go < 0 || f.lower))) {
          const whole = f.from === (up ? "foot" : "top") && !f.lower;
          s.ferrata = null;
          alight([at.x, at.z], 0);
          if (whole) {
            s.climbs = (s.climbs || 0) + 1;
            log(
              s,
              visitorId,
              up
                ? "Climbed the ferrata beside Silver Falls"
                : "Climbed all the way down the ferrata",
            );
          }
        }
      }
      if (me.room === "canyon") {
        const c = s.canyon;
        if (c.go) c.t += dt;
        else if (!s.inside) actions.bail();
        if (s.canyon) {
          if (c.go && c.t >= lasts(c.i))
            Object.assign(c, { i: c.i + 1, t: 0, go: false });
          if (c.i >= last) {
            s.canyon = null;
            alight(meeting, 0);
            s.descents = (s.descents || 0) + 1;
            log(s, visitorId, "Came down the canyon through Silver Falls");
          } else {
            const at = descent(c.i, c.go ? c.t : 0);
            me.pos = [at.x, at.z];
            me.angle = at.angle;
          }
        }
      }
      if (me.room === "cave") {
        const found = chamberAt(me.pos);
        if (found && s.delved[found.key] == null) {
          s.delved = { ...s.delved, [found.key]: Math.floor(s.time) };
          log(s, visitorId, "Found " + found.name + " in the cave");
        }
      }
      if (s.brolly === false && weatherAt(s.time, s.sky).rain < 0.05)
        s.brolly = null;
      const fly = s.balloon;
      if (fly.state === "fly" || fly.state === "land") {
        drifting(fly, dt);
        const { x, z } = balloonAt(s);
        if (fly.state === "rest") {
          if (me.room === "balloon") {
            alight([x, z]);
            log(s, visitorId, "Came down in the balloon");
          }
          fly.idle = s.time;
        }
        if (me.room === "balloon") me.pos = [x, z];
        else if (!s.inside && fly.state === "fly")
          Object.assign(fly, {
            at: [x, z],
            to: clearing([x, z]),
            state: "land",
          });
      } else if (
        (fly.d || fly.at) &&
        distance(me.pos, [balloonAt(s).x, balloonAt(s).z]) > 70
      )
        s.balloon = { ...grounded };
      if (s.biking && (me.room || !s.inside)) park();
      if (s.biking)
        Object.assign(s.bike, {
          x: me.pos[0],
          z: me.pos[1],
          a: me.angle,
          idle: null,
        });
      else if (
        s.bike.idle != null &&
        s.time - s.bike.idle > 60 &&
        distance(me.pos, [s.bike.x, s.bike.z]) > 60
      )
        s.bike = { ...rack };
      if (s.reading && !me.at) s.reading = false;
      if (s.easel) {
        if (me.room || me.at || distance(me.pos, s.easel.from) > 0.35)
          s.easel = null;
        else {
          const before = s.easel.t;
          s.easel.t += dt;
          if (before < painting && s.easel.t >= painting) {
            s.painted = (s.painted || 0) + 1;
            log(s, visitorId, "Finished a watercolor of the valley");
          }
        }
      }
      if (s.riding && (me.room || !s.inside)) dismount();
      // When the day is up the horse goes home, with or without you.
      if (!hired(s)) {
        if (s.riding) {
          stop();
          dismount();
          log(s, visitorId, "The rental ended, and the horse went home");
        }
        if (s.horse.x !== stable.x || s.horse.z !== stable.z)
          s.horse = { ...stable };
      }
      if (s.riding)
        Object.assign(s.horse, {
          x: me.pos[0],
          z: me.pos[1],
          a: me.angle,
          idle: null,
        });
      else if (
        s.horse.idle != null &&
        s.time - s.horse.idle > 240 &&
        distance(me.pos, [s.horse.x, s.horse.z]) > 60
      )
        s.horse = { ...stable };
      if (s.tea) {
        s.tea.t += dt;
        if (!onPorch(me)) {
          if (s.tea.t > kettle + 8)
            log(s, visitorId, "Had tea on the porch and watched the lake");
          s.tea = null;
        }
      }
      if (s.playing && instrumentNear(me) !== s.playing) s.playing = null;
      if (s.bake) {
        if (!atOven()) s.bake = null;
        else if (s.bake.step === "oven") s.bake.t += dt;
      }
      if (s.sled) {
        s.sled.t += dt;
        const d = slide(s.sled.t),
          next = sledAt(d);
        me.pos = next;
        me.angle = sledAngle;
        me.pose = "sled";
        if (d > sledLength - 0.05) {
          s.sled = null;
          stop();
          s.slides = (s.slides || 0) + 1;
          if (s.slides % 5 === 1)
            log(s, visitorId, "Took the sled down the hill");
        }
      }
      const hard = frozen(s.time, s.sky);
      if (!hard && s.snowmen.length) s.snowmen = [];
      // The thaw does not wait for anyone standing on it.
      if (!hard && !me.room && onRink(...me.pos, -1.5) && !dry(me.pos)) {
        const spot = landfall(me.pos, dry) || [rink.x, rink.z - rink.rz - 3];
        step(null, spot);
      }
      if (s.toast) {
        s.toast.t += dt;
        if (!byFire() || !s.inside) s.toast = null;
        else if (s.toast.t > (s.toast.fish ? 55 : 30)) {
          const supper = s.toast.fish;
          s.toast = null;
          log(
            s,
            visitorId,
            supper
              ? "Lost supper to the fire"
              : "Lost a marshmallow to the fire",
          );
        }
      }
      if (s.lanterns.length && !eventAt(s.time, "lanterns")) s.lanterns = [];
      const mine = s.race?.me;
      if (mine && !mine.place && raceClock() > 0) {
        const marks = [...course.buoys, course.finish];
        if (me.room !== "lake") delete s.race.me;
        else if (distance(me.pos, marks[mine.next]) < 9) {
          mine.next++;
          if (mine.next === marks.length) {
            const m = raceClock();
            mine.place = 1;
            for (let k = 0; k < crew; k++)
              if (raceTime(dayOf(s.time), k) < m) mine.place++;
            s.cups = { ...s.cups, [dayOf(s.time)]: mine.place };
            log(
              s,
              visitorId,
              mine.place === 1
                ? "Won the boat race"
                : `Finished the boat race in place ${mine.place} of ${crew + 1}`,
            );
          }
        }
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
      if (!shared) return;
      s.craft.forEach((c, i) => {
        const { x, z, a } = fleet[i];
        if (
          c.idle != null &&
          s.time - c.idle > 45 &&
          (s.guests ?? [{ me }]).every(
            (g) => distance(g.me.pos, [c.x, c.z]) > 45,
          )
        )
          Object.assign(c, { x, z, a, idle: null });
      });
    },
  };
}
