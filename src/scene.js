import * as T from "three";
import { pierAt } from "./map.js";
import {
  visitorId,
  folk,
  spots,
  footing,
  distance,
  underfoot,
  onRink,
  ice,
} from "./map.js";
import { makeFerry } from "./ferry.js";
import { makeCraft } from "./craft.js";
import { listen, cue, hearFrom, played } from "./sound.js";
import { makeStir } from "./stir.js";
import { makeAngling } from "./angling.js";
import { makeCampfire, blaze } from "./campfire.js";
import { makeWildlife } from "./wildlife.js";
import { deck, toWorld, toDeck } from "./crossing.js";
import { makeMountain } from "./mountain.js";
import {
  blocks,
  cabins,
  stables,
  bounds,
  hut,
  hammock,
  campfire,
  bandstand,
  linden,
  bonfire,
  longTable,
  wreck,
  shore,
} from "./town.js";
import { makePleasures } from "./pleasures.js";
import { makeHorse } from "./ride.js";
import { makeUnder } from "./under.js";
import { makeDiver } from "./diver.js";
import { makeBears } from "./bear.js";
import { makeRides } from "./rides.js";
import { makeCritters } from "./critters.js";
import { makeHeavens } from "./heavens.js";
import { makeRetreats } from "./retreats.js";
import { soaking, cruise } from "./wonders.js";
import { gap } from "./gap.js";
import { makeSigns } from "./signs.js";
import { makeQuiet } from "./quiet.js";
import { attire } from "./clothes.js";
import { makePack, laden } from "./pack.js";
import { makeFalls } from "./falls.js";
import { makeRopes } from "./ropes.js";
import { makeGear } from "./gear.js";
import { makeMouth } from "./mouth.js";
import { chambers, entering, leaving } from "./caverns.js";
import { pools } from "./gorge.js";
import { faceAt, onRungs, paces, reach as topOut, stages } from "./cliff.js";
import { portraitOf } from "./residents.js";
import { looks, freeze, kettle, onPorch } from "./delights.js";
import { deepAt, hull, hulls, fend, lidAt } from "./water.js";
import { band } from "./gatherings.js";
import { fleet } from "./water.js";
import { height, drawnAt, skim, rise } from "./terrain.js";
import { rooms, line, doors, indoors, roped, floorOf } from "./rooms.js";
import { steer } from "../server/movement.mjs";
import { settled, anisotropy } from "./assets.js";
import { makeWeather, air } from "./weather.js";
import { makeSky } from "./sky.js";
import { makeMirror, pace, restHidden } from "./mirror.js";
import { makeStreets } from "./streets.js";
import { makeNight } from "./night.js";
import { makeSwimmer } from "./swim.js";
import { makeDog } from "./dog.js";
import { makeWild } from "./wild.js";
import { makeExtras, eyepiece } from "./extras.js";
import { sights } from "./sights.js";
import { album } from "./album.js";
import {
  eventAt,
  dayOf,
  paddlers,
  racer,
  raceTime,
  windAt,
} from "./almanac.js";
import { makeLandscape, feet } from "./landscape.js";
import { makeMaterials, makeBuildings } from "./buildings.js";
import { makeProps } from "./props.js";
import { loadPeople, makePerson, portraits } from "./people.js";
import { makeRoom } from "./interiors.js";
const PI = Math.PI,
  clamp = T.MathUtils.clamp,
  damp = T.MathUtils.damp;
const turn = (from, to) =>
  ((((to - from + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI;
// Eave and ridge heights, close enough for keeping the camera out of walls.
const roofs = {
  home: 9.4,
  shop: 9.3,
  inn: 13.5,
  hall: 11,
  church: 13,
  cinema: 9.4,
  barn: 8,
  cabin: 6.5,
  stable: 4.4,
  hut: 5.2,
  civic: 9.3,
  school: 9.5,
};
// Everything with walls and a roof, as far as cameras and clicks care.
const solid = [
  ...blocks,
  ...cabins,
  stables,
  { ...hut, key: "hut", kind: "hut", y: height(hut.x, hut.z) },
];
const landmarks = doors.filter((k) => !k.startsWith("house"));

export async function start(world, progress) {
  const canvas = document.getElementById("scene"),
    layer = document.getElementById("labels");
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance",
  });
  const touch = matchMedia("(pointer: coarse)").matches;
  let ratio = Math.min(devicePixelRatio, touch ? 1.5 : 2);
  renderer.setPixelRatio(ratio);
  // Asking after every new shader halts the page until it is ready. Add ?check
  // to the address to see their complaints.
  renderer.debug.checkShaderErrors = /[?&]check/.test(location.search);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;
  anisotropy.value = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const camera = new T.PerspectiveCamera(48, 1, 0.12, 2600);
  camera.layers.enable(1);
  const scene = new T.Scene();
  const breathe = () => new Promise((ok) => setTimeout(ok, 0));
  progress(0.05, "Raising the mountains");
  await breathe();
  const sky = makeSky(scene, renderer);
  const land = makeLandscape(scene, renderer);
  progress(0.3, "Building the town");
  await breathe();
  const stir = makeStir(renderer, scene);
  const weather = makeWeather(scene, land.ground, land.area);
  const materials = makeMaterials(),
    town = makeBuildings(scene, materials),
    props = makeProps(scene, materials, land.waves),
    streets = makeStreets(scene, materials),
    mirrored = makeMirror(renderer, scene, land.unmirrored, land.standin),
    falls = makeFalls(scene),
    ropes = makeRopes(scene, materials),
    kitBag = makeGear(),
    ferry = makeFerry(scene, materials),
    craft = makeCraft(scene, materials, stir),
    hearth = makeCampfire(scene, materials),
    wildlife = makeWildlife(scene, materials, stir),
    angling = makeAngling(scene, stir),
    night_ = makeNight(scene),
    swimmer = makeSwimmer(stir),
    dog = makeDog(scene, stir),
    wild = makeWild(scene, stir),
    extras = makeExtras(scene, materials),
    pleasures = makePleasures(scene, materials),
    horse = makeHorse(scene, materials),
    under = makeUnder(scene, materials),
    diver = makeDiver(scene, materials),
    pack = makePack(),
    bears = makeBears(scene),
    rides = makeRides(scene, materials),
    critters = makeCritters(scene, stir),
    heavens = makeHeavens(scene),
    retreats = makeRetreats(scene, materials),
    quiet = makeQuiet(),
    players = band.map((n) => folk.findIndex((p) => p?.name === n)),
    veil = document.createElement("div");
  veil.id = "veil";
  layer.after(veil);
  const calmly = matchMedia("(prefers-reduced-motion: reduce)");
  world.debugged = {
    falls,
    ropes,
    horse,
    under,
    pleasures,
    diver,
    bears,
    rides,
    critters,
    heavens,
    retreats,
  };
  makeMountain(scene, materials);
  makeMouth(scene, materials);
  // The beam of the torch, out of doors.
  const beam = new T.SpotLight(0xfff1d8, 0, 60, 0.42, 0.6, 1.2),
    lit = new T.Vector3(0, 0, 1),
    grasp = new T.Vector3(),
    brow = new T.Vector3();
  scene.add(beam, beam.target);
  const crew = paddlers.map((n) => folk.findIndex((p) => p?.name === n)),
    player = folk.findIndex((p) => p?.name === "Kwame Mensah");
  progress(0.5, "Waking the residents");
  await breathe();
  const people = await loadPeople((p) =>
    progress(0.5 + p * 0.4, "Waking the residents"),
  );
  makeSigns(scene, materials);
  await Promise.all([
    props.ready,
    dog.ready,
    wild.ready,
    horse.ready,
    bears.ready,
    critters.ready,
  ]);
  await settled();
  land.woods.photograph();
  sky.update(600, 0, new T.Vector3(), 80);
  progress(0.95, "Opening the shutters");
  await breathe();
  world.avatars = portraits(renderer, people, sky.state.env);
  people.forEach((p) => scene.add(p.root));

  // ------------------------------------------------------------ view state
  world.state = null;
  world.people = people;
  world.anchors = people.map(() => new T.Vector3());
  world.eye = false;
  world.follow = null;
  world.displayRoom = null;
  world.camera = [0, 0];
  const free_ = { x: 0, z: -46, lift: 50, yaw: 3.42, pitch: -0.25, dist: 142 },
    goal = { ...free_ },
    opening = { ...free_ };
  const chase = { yaw: 0, pitch: -0.16, dist: 6.5, want: 6.5 };
  const roomView = { yaw: 0.5, pitch: -0.72, dist: 17, x: 0, z: 0 };
  let roomScene = null,
    roomKey = null;
  const roomCache = new Map();
  const cam = new T.Vector3(),
    dir = new T.Vector3(),
    focus = new T.Vector3(),
    vec = new T.Vector3();
  const facing = (yaw, pitch, out = dir) =>
    out.set(
      -Math.sin(yaw) * Math.cos(pitch),
      Math.sin(pitch),
      -Math.cos(yaw) * Math.cos(pitch),
    );
  const down = new Set();
  let driving = 0,
    sent = 0,
    zoomed = 0;
  const me = () => world.state?.people[visitorId];
  const walking = () => world.state?.inside;
  // Free roaming covers the valley, the lake and the lower peaks.
  function bound() {
    goal.x = clamp(goal.x, -420, 420);
    goal.z = clamp(goal.z, -560, 360);
    goal.lift = clamp(goal.lift, 1.2, 420);
    goal.dist = clamp(goal.dist, 2.5, 620);
    goal.pitch = clamp(goal.pitch, -1.5, 0.75);
  }
  const showRoom = (key) => {
    key ||= null;
    if (roomKey === key) return;
    roomKey = world.displayRoom = key;
    if (key) {
      if (!roomCache.has(key)) {
        const made = makeRoom(key, materials, sky.state.env);
        extras.furnish(key, made);
        roomCache.set(key, made);
        // Keep only a handful of furnished rooms in memory.
        if (roomCache.size > 8) {
          const [old, r] = roomCache.entries().next().value;
          r.scene.traverse((n) => n.geometry?.dispose());
          roomCache.delete(old);
        }
      }
      roomScene = roomCache.get(key);
      Object.assign(roomView, {
        x: 0,
        z: 0,
        yaw: 0.45,
        pitch: -0.78,
        dist:
          Math.max(rooms[key].w, rooms[key].d) * (innerWidth < 700 ? 2 : 1.18),
      });
    } else roomScene = null;
    world.changed?.();
  };
  Object.assign(world, {
    first() {
      world.follow = visitorId;
      world.overview = false;
      showRoom(indoors(me()));
      const p = me();
      if (p) chase.yaw = p.angle + PI;
      chase.pitch = -0.12;
    },
    toggleEye(on = !world.eye) {
      world.eye = on;
      chase.pitch = on ? 0 : -0.16;
      if (on && me()) chase.yaw = me().angle + PI;
    },
    focus(i) {
      const p = world.state?.people[i];
      if (p?.room === "away") return;
      world.follow = i;
      world.overview = false;
      showRoom(indoors(p));
      if (i !== visitorId && p) {
        goal.dist = Math.min(goal.dist, 9);
        goal.lift = 1.4;
        goal.pitch = Math.max(goal.pitch, -0.35);
        goal.x = people[i].root.position.x;
        goal.z = people[i].root.position.z;
      }
    },
    home() {
      showRoom(null);
      world.follow = null;
      world.overview = true;
      const yaw = goal.yaw + turn(goal.yaw, opening.yaw);
      Object.assign(goal, opening, { yaw });
    },
    // Fly to a place without entering it.
    goto(pos, dist = 34) {
      showRoom(null);
      world.follow = null;
      world.overview = false;
      Object.assign(goal, {
        x: pos[0],
        z: pos[1],
        lift: 3,
        dist,
        pitch: clamp(goal.pitch, -0.62, -0.42),
      });
      const b = solid.find((q) => spots[q.key] === pos && q.key !== "hut");
      if (b) goal.yaw += turn(goal.yaw, b.a);
      bound();
    },
    peek(key) {
      world.follow = null;
      world.overview = false;
      showRoom(key);
    },
    street: () => showRoom(null),
    roomCenter: ([x, z]) => Object.assign(roomView, { x, z }),
    heading: () =>
      roomKey && !walking()
        ? roomView.yaw
        : world.follow === visitorId
          ? chase.yaw
          : free_.yaw,
    zoom(f) {
      const lens = world.scope || world.finder;
      if (lens) {
        lens.fov = clamp(
          lens.fov / f,
          world.scope ? 0.7 : 12,
          world.scope ? 14 : 62,
        );
        return world.changed?.();
      }
      if (
        world.follow === visitorId &&
        walking() &&
        !(roomKey && !world.eye && roomKey !== me().room)
      ) {
        if (world.eye && f < 1) {
          world.toggleEye(false);
          chase.want = 2.4;
        } else chase.want = clamp(chase.want / f, 1.4, 16);
        if (f > 1 && chase.want < 1.5 && !world.eye) world.toggleEye(true);
      } else if (roomKey) roomView.dist = clamp(roomView.dist / f, 4, 40);
      else {
        goal.dist /= f;
        bound();
      }
      world.changed?.();
    },
    // Settle the view after sitting down or casting off.
    settle() {
      const p = me();
      if (!p) return;
      world.focus(visitorId);
      chase.yaw = p.angle + PI + (p.room === "ferry" ? ferry.now.a : 0);
      chase.pitch = p.pose === "sleep" ? -0.5 : -0.1;
      if (!world.eye)
        chase.want =
          { lake: 6.4, balloon: 9, cable: 6.5 }[p.room] ||
          Math.min(4.2, chase.want);
    },
    rotate(yaw, pitch = 0) {
      if (world.scope) {
        const k = world.scope.fov / 45;
        world.scope.track = null;
        world.scope.yaw += yaw * k;
        world.scope.pitch = clamp(
          world.scope.pitch + pitch * k,
          world.scope.sky ? 0.08 : -0.6,
          world.scope.sky ? 1.5 : 1.35,
        );
        return;
      }
      if (world.finder)
        [yaw, pitch] = [yaw, pitch].map((v) => (v * world.finder.fov) / 48);
      if (world.follow === visitorId && walking()) {
        glanced = performance.now();
        chase.yaw += yaw;
        chase.pitch = clamp(
          chase.pitch + pitch,
          world.eye ? -1.4 : -1.35,
          world.eye ? 1.4 : 0.7,
        );
      } else if (roomKey) {
        roomView.yaw += yaw;
        roomView.pitch = clamp(roomView.pitch + pitch, -1.5, -0.12);
      } else {
        goal.yaw += yaw;
        goal.pitch += pitch;
        bound();
      }
    },
    keys: down,
    // Server state arrives here. The visitor is simulated locally while moving.
    sync(data) {
      const old = world.state;
      if (data.step) {
        if (!old) return;
        data.step.forEach(([x, z, angle, moving, room, pose, at], i) => {
          const p = old.people[i];
          if (!p) return;
          if (
            i === visitorId &&
            (room || null) === (p.room || null) &&
            ours(data.heard)
          )
            return;
          if (i === visitorId) world.trail?.clear();
          p.pos = [x, z];
          p.angle = angle;
          p.moving = !!moving;
          p.room = room || null;
          p.pose = pose || null;
          p.at = at || null;
        });
        const { time, chat, walkingTo, companion, trip, path } = data,
          { fishing, passenger, toast, warm } = data,
          { riding, horse, sled, tea, playing, bake } = data,
          { biking, bike, balloon, lift, cabin, easel, reading } = data,
          { ferrata, canyon } = data;
        Object.assign(old, { time, chat, walkingTo, companion });
        Object.assign(old, { fishing, passenger, toast, warm });
        Object.assign(old, { riding, horse, sled, tea, playing, bake });
        Object.assign(old, { biking, bike, balloon, lift, cabin });
        Object.assign(old, { easel, reading, ferrata, canyon });
        for (const [k, x, z, a] of data.boats ?? [])
          if (old.craft?.[k]) Object.assign(old.craft[k], { x, z, a });
        Object.assign(old, { bench: data.bench });
        data.gear?.forEach((g, k) => {
          const p = old.people[folk.length + k];
          if (p?.guest) p.gear = p.room === "away" ? null : g;
        });
        // Residents who have a horse out for the day.
        if (data.mounts) {
          const out = new Map(data.mounts.map((m) => [m[0], m]));
          for (let i = 0; i < visitorId; i++) {
            const p = old.people[i],
              m = out.get(i);
            if (m)
              p.gear = { horse: { x: m[1], z: m[2], a: m[3] }, riding: !!m[4] };
            else if (p.gear?.horse) p.gear = null;
          }
        }
        Object.assign(old.people[visitorId], { trip, path });
      } else {
        const p = old?.people[visitorId];
        if (
          p &&
          (data.people[visitorId].room || null) === (p.room || null) &&
          ours(data.heard)
        )
          Object.assign(data.people[visitorId], { pos: p.pos, angle: p.angle });
        world.state = data;
        welcome(data);
      }
    },
  });
  // Other visitors come after everybody who belongs to the valley. Each has a
  // figure made for them when they arrive.
  const bodies = [],
    kits = [],
    herd = [];
  // Whatever another visitor rides, or has left standing somewhere.
  function stead(i, gear, p, m, dt, t) {
    if (gear?.horse) herd[i] ??= makeHorse(scene, materials);
    herd[i]?.show(!!gear?.horse);
    if (gear?.horse)
      herd[i].update(
        dt,
        t,
        gear,
        gear.riding && !p.room && { x: m.x, z: m.z, a: p.angle },
        m.speed,
      );
  }
  function lend(i, p, m, dt, t) {
    const gear = roomKey || !p || p.room === "away" ? null : p.gear;
    stead(i, gear, p, m, dt, t);
    const kit = rides.lend(i, gear, t, dt, world.state),
      at = { x: m.x, z: m.z, a: p?.angle };
    if (gear?.bike)
      kit.cycle.wheelOut(
        dt,
        gear,
        gear.biking && !p.room && at,
        m.speed,
        p.angle,
      );
    return kit;
  }
  // What somebody just said, above their head for as long as it takes to read.
  world.hear = (i, text) => {
    const m = marks[i];
    if (!m) return;
    m.said = text;
    m.until = performance.now() + Math.min(12000, 3500 + text.length * 70);
  };
  function welcome(data) {
    for (let i = folk.length; i < data.people.length; i++) {
      const p = data.people[i];
      if (!p.guest || p.room === "away") continue;
      smooth[i] ??= { x: 0, z: 0, y: 0, fresh: true, speed: 0 };
      marks[i] ??= { el: el("name", p.name), on: false };
      marks[i].name = p.name;
      if (bodies[i] === p.look) continue;
      const look = (bodies[i] = p.look);
      makePerson(visitorId, looks[look]).then(async (next) => {
        await settled();
        if (bodies[i] !== look) return;
        const old = people[i];
        old?.root.parent?.remove(old.root);
        next.root.visible = false;
        world.anchors[i] ??= new T.Vector3();
        smooth[i].fresh = true;
        people[i] = next;
        scene.add(next.root);
        world.avatars[i] = portraitOf(look);
        world.changed?.();
      });
    }
  }
  // A moving camera is nudged by keys whether flying or walking.
  function vector() {
    const has = (...k) => k.some((x) => down.has(x));
    const x = has("d") - has("a") + (world.stick?.[0] || 0),
      z = has("s") - has("w") + (world.stick?.[1] || 0);
    const l = Math.hypot(x, z);
    return l < 0.08 ? null : [x / Math.max(1, l), z / Math.max(1, l)];
  }
  const spin = ([x, z], yaw) => [
    x * Math.cos(yaw) + z * Math.sin(yaw),
    z * Math.cos(yaw) - x * Math.sin(yaw),
  ];
  // A horse has a mind and a weight of its own, and ice lets go slowly.
  const coast = { x: 0, z: 0, k: 0, a: 0 };
  function carried(p, want, dt, fast, riding) {
    if (riding) {
      // A bicycle answers quickly and rolls on; a horse takes its time.
      const wheels = riding === "bike";
      coast.a = coast.k < 0.02 ? p.angle : coast.a;
      const off = want ? turn(coast.a, Math.atan2(want[0], want[1])) : 0,
        rate = (wheels ? 3.2 : 2.3) / (1 + coast.k * 0.9);
      coast.a += clamp(off, -rate * dt, rate * dt);
      const goal = want
        ? (fast ? (wheels ? 1.55 : 2) : 1) *
          clamp(Math.cos(off), 0.16, 1) *
          Math.hypot(...want)
        : 0;
      coast.k = damp(coast.k, goal, want ? 1.7 : wheels ? 0.8 : 2.4, dt);
      if (coast.k < 0.05 && !want) return ((coast.k = 0), null);
      return [Math.sin(coast.a) * coast.k, Math.cos(coast.a) * coast.k];
    }
    const push = want ? 1.15 : 0.55,
      top = fast ? 1.6 : 1;
    coast.x = damp(coast.x, want ? want[0] * top : 0, push, dt);
    coast.z = damp(coast.z, want ? want[1] * top : 0, push, dt);
    if (!want && Math.hypot(coast.x, coast.z) < 0.05) return null;
    return [coast.x, coast.z];
  }
  let helm = 0;
  function paddle(p, v, dt, fast) {
    const kind = fleet[p.craft]?.kind;
    if (!kind) return;
    if (v && world.follow !== visitorId) world.centerVisitor?.();
    const going = craft.drive(
      p,
      kind,
      v,
      dt,
      fast,
      ferry.now,
      hulls(world.state, p.craft),
    );
    // The view settles in behind the bow unless you are looking around.
    if (!pointers.size && performance.now() - glanced > 2500)
      chase.yaw +=
        turn(chase.yaw, p.angle + PI) *
        (1 - Math.exp(-dt * (going ? 1.5 : 0.25)));
    if (!going) return;
    driving = performance.now();
    if (driving - sent > 90) {
      sent = driving;
      world.send?.("paddle", { pos: p.pos, angle: p.angle });
    }
  }
  let glanced = 0;
  // Boats a swimmer can touch, race kayaks included.
  const planking = () => [
    ...hulls(world.state),
    ...craft.racers
      .filter((c) => c.root.visible && c.x != null)
      .map((c) => hull("kayak", c.x, c.z, c.a)),
  ];
  // Keep a swimmer clear of every hull they are not deep enough to pass under.
  function alongside(p, from) {
    if (p.room !== "swim" || swimmer.state.jump) return false;
    const y = diver.state.on ? diver.state.y : 0,
      to = fend(
        p.pos,
        planking().filter((h) => y > h.under + 0.02),
        from,
      );
    if (to === p.pos) return false;
    p.pos = to;
    return true;
  }
  // Until the server has heard where you walked, you know better than it does.
  const ours = (heard) => {
    if (performance.now() - driving < 500 || world.unsettled?.()) return true;
    if (!world.stale?.(heard)) return false;
    // The last report never got there. Say it again.
    if (world.lost?.()) report(me());
    return true;
  };
  // The arrows turn your head, plus and minus step closer and back.
  const turning = { yaw: 0, pitch: 0, near: 0 };
  function glance(dt) {
    const held = (a, b) => down.has(a) - down.has(b);
    turning.yaw = damp(turning.yaw, held("arrowleft", "arrowright"), 11, dt);
    turning.pitch = damp(turning.pitch, held("arrowup", "arrowdown"), 11, dt);
    turning.near = damp(turning.near, held("=", "-"), 11, dt);
    if (Math.abs(turning.yaw) + Math.abs(turning.pitch) > 0.01)
      world.rotate(turning.yaw * 2.1 * dt, turning.pitch * 1.1 * dt);
    if (Math.abs(turning.near) > 0.01)
      world.zoom(Math.exp(turning.near * 1.5 * dt));
  }
  // Whoever is well out of the picture is not drawn. A little beyond its edge
  // they still are, for the sake of their shadows.
  const settle = restHidden(scene),
    pyramid = new T.Frustum(),
    sight = new T.Matrix4(),
    ball = new T.Sphere(new T.Vector3(), 5),
    unseen = [];
  function hush() {
    pyramid.setFromProjectionMatrix(
      sight.multiplyMatrices(
        camera.projectionMatrix,
        camera.matrixWorldInverse,
      ),
    );
    for (const q of people) {
      const { root } = q;
      if (!root.visible) continue;
      ball.center.copy(root.position);
      q.offscreen = !pyramid.intersectsSphere(ball);
      if (!q.offscreen) continue;
      root.visible = false;
      unseen.push(root);
    }
  }
  function unhush() {
    for (const root of unseen) root.visible = true;
    unseen.length = 0;
  }
  const clip = { go: 0, quick: false, at: 0 };
  let threshold = 0;
  function report(p) {
    sent = driving;
    world.send?.("move", {
      pos: p.pos,
      angle: p.angle,
      room: p.room || null,
    });
  }
  function drive(dt) {
    glance(dt);
    let v = vector();
    const fast = down.has("shift");
    if (walking()) {
      const p = me();
      // Stepping back from the eyepiece.
      if (world.scope) {
        if (!v) return;
        world.scope = null;
        world.changed?.();
      }
      if (p.room === "lake") return paddle(p, v, dt, fast);
      const turned = turn(helm, ferry.now.a);
      helm = ferry.now.a;
      if (p.room === "ferry") {
        // On deck, the view turns with the boat and steps follow the deck.
        chase.yaw += turned;
        if (v) v = spin(v, -ferry.now.a);
      }
      const s = world.state,
        riding = !p.room && (s.riding || (s.biking && "bike")),
        sliding = !riding && !p.room && !p.at && ice.on && onRink(...p.pos);
      if (s.sled) return;
      // Carried along: there is nothing to steer.
      if (p.room === "balloon" || p.room === "cable") {
        if (v && world.follow !== visitorId) world.centerVisitor?.();
        return;
      }
      // On the cable, forward is up. In the canyon you wait for the next drop.
      if (roped(p)) {
        if (v && world.follow !== visitorId) world.centerVisitor?.();
        const go = p.room === "ferrata" && v ? -Math.sign(Math.round(v[1])) : 0,
          quick = !!go && fast,
          now = performance.now(),
          // Said once is enough, unless it was never heard.
          unheard =
            s.ferrata &&
            !s.ferrata.lower &&
            s.ferrata.go !== go &&
            now - clip.at > 1500;
        if (go !== clip.go || quick !== clip.quick || unheard) {
          Object.assign(clip, { go, quick, at: now });
          if (p.room === "ferrata") world.send?.("climb", { go, quick });
        }
        return;
      }
      clip.go = 0;
      clip.quick = false;
      // In at the mouth of the cave, and out again, without a button.
      if (
        v &&
        !riding &&
        (p.room
          ? p.room === "cave" && leaving(p.pos, p.angle)
          : entering(p.pos, p.angle))
      ) {
        // Wait on the threshold until you are through, rather than walk on
        // up the outside of the rock.
        const heading = spin(v, chase.yaw);
        if (Math.cos(p.angle) * heading[1] > 0) {
          p.moving = false;
          if (performance.now() - threshold > 1500) {
            threshold = performance.now();
            report(p);
            world.send?.("door");
          }
          return;
        }
      }
      // Diving, you go where you look: down, up or along.
      if (diver.state.on) {
        const climb = -(v?.[1] || 0) * Math.sin(chase.pitch);
        diver.state.want =
          clamp(climb + down.has(" ") - down.has("q"), -1, 1) *
          (fast ? 1.5 : 1);
        if (v) v = [v[0], v[1] * Math.max(0.12, Math.cos(chase.pitch))];
      }
      let go = v && s.chat == null ? spin(v, chase.yaw) : null;
      const want = go;
      if ((riding || sliding) && s.chat == null)
        go = carried(p, go, dt, fast, riding);
      else {
        // Walking pace carries over onto the ice.
        coast.k = 0;
        coast.x = go ? go[0] * 0.6 : 0;
        coast.z = go ? go[1] * 0.6 : 0;
      }
      // A boat that drifts into you moves you along.
      if (!go && alongside(p)) {
        driving = performance.now();
        if (driving - sent > 90) report(p);
        return;
      }
      if (!go) {
        if (driving && !v && sent !== -1) {
          // One last report so the server agrees where the walk ended.
          report(p);
          sent = -1;
          p.moving = false;
        }
        return;
      }
      if (want && world.follow !== visitorId) world.centerVisitor?.();
      p.trip = null;
      p.path = [];
      s.walkingTo = null;
      const from = p.pos;
      steer(s, p, go, dt, fast && !riding && !sliding);
      alongside(p, from);
      // Straight into a fence or a wall: stop rather than push.
      if (from === p.pos && (riding || sliding))
        coast.k = coast.x = coast.z = 0;
      if (riding && !pointers.size && performance.now() - glanced > 2500)
        chase.yaw += turn(chase.yaw, p.angle + PI) * (1 - Math.exp(-dt * 0.9));
      p.moving = true;
      p.pose = p.at = null;
      driving = performance.now();
      world.trail?.step(p.room || null, p.pos);
      if (driving - sent > 90) report(p);
      return;
    }
    const lift = down.has("e") - down.has("q");
    if (!v && !lift) return;
    if (roomKey) {
      if (!v) return;
      const [x, z] = spin(v, roomView.yaw),
        r = rooms[roomKey];
      roomView.x = clamp(roomView.x + x * dt * 6, -r.w / 2, r.w / 2);
      roomView.z = clamp(roomView.z + z * dt * 6, -r.d / 2, r.d / 2);
      return;
    }
    if (world.follow != null) world.unfollow?.();
    world.follow = null;
    world.overview = false;
    const speed = clamp(goal.dist * 0.85, 7, 170) * (fast ? 2.4 : 1) * dt;
    if (v) {
      const [x, z] = spin(v, goal.yaw);
      goal.x += x * speed;
      goal.z += z * speed;
    }
    goal.lift += lift * speed * 0.6;
    bound();
  }

  // ------------------------------------------------------------ pointer
  const pointers = new Map();
  let lifted = 0,
    risen = 0,
    pulled = 1;
  let moved = 0,
    hover = null,
    pinch = null;
  const ray = new T.Raycaster();
  ray.layers.enable(1);
  const ndc = new T.Vector2();
  function hit(x, y, fn) {
    ndc.set((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2);
    ray.setFromCamera(ndc, camera);
    return fn(ray.ray);
  }
  function personAt(x, y) {
    let best = null,
      near = 1e9;
    people.forEach((p, i) => {
      if (!(folk[i] || world.state?.people[i]?.guest)) return;
      if (!p.root.visible || !marks[i].on) return;
      const { sx, sy, size } = marks[i];
      const dx = Math.abs(x - sx),
        dy = y - sy;
      if (
        dx < Math.max(11, size * 0.32) &&
        Math.abs(dy) < Math.max(14, size * 0.98) &&
        marks[i].d < near
      ) {
        near = marks[i].d;
        best = i;
      }
    });
    return best;
  }
  // March to the ground, checking each building's box on the way.
  function groundAt(x, y) {
    return hit(x, y, ({ origin, direction }) => {
      if (roomKey === "cave") {
        // Uneven ground: feel along the ray for the floor, inside the walls.
        for (let t = 0.3; t < 160; t += 0.12) {
          const x = origin.x + direction.x * t,
            z = origin.z + direction.z * t;
          if (origin.y + direction.y * t < floorOf(roomKey, x, z))
            return { pos: [x, z] };
        }
        return null;
      }
      if (roomKey) {
        const t = -origin.y / direction.y;
        return t > 0
          ? { pos: [origin.x + direction.x * t, origin.z + direction.z * t] }
          : null;
      }
      let t = 0.5;
      for (let i = 0; i < 700 && t < 1500; i++) {
        const px = origin.x + direction.x * t,
          py = origin.y + direction.y * t,
          pz = origin.z + direction.z * t;
        const b = insideBlock(px, py, pz, 0);
        if (b) return { block: b.key, pos: [px, pz] };
        const g = Math.max(
          -0.02,
          Math.abs(px) < 150 && pz < 82 ? footing(px, pz) : height(px, pz),
        );
        if (py < g) return { pos: [px, pz] };
        t += Math.max(0.12, Math.min(8, (py - g) * 0.4));
      }
      return null;
    });
  }
  function insideBlock(x, y, z, m = 0.25) {
    for (const b of solid) {
      if (
        Math.abs(b.x - x) > 16 ||
        Math.abs(b.z - z) > 16 ||
        y > b.y + (roofs[b.kind] || 9)
      )
        continue;
      const c = Math.cos(b.a),
        s = Math.sin(b.a),
        u = Math.abs((x - b.x) * c - (z - b.z) * s) - b.w / 2,
        v = Math.abs((x - b.x) * s + (z - b.z) * c) - b.d / 2;
      // Roofs taper toward the ridge.
      const eave = b.y + (roofs[b.kind] || 9) * 0.62,
        slope = Math.max(0, y - eave) * 0.9;
      if (Math.max(u, v) < m - slope) return b;
    }
    return null;
  }
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener("pointerdown", (e) => {
    document.activeElement?.blur?.();
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, {
      x: e.clientX,
      y: e.clientY,
      button: e.button,
      shift: e.shiftKey,
    });
    moved = pointers.size > 1 ? 99 : 0;
    pinch = null;
  });
  canvas.addEventListener("pointermove", (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) {
      if (e.pointerType === "mouse") {
        const i = personAt(e.clientX, e.clientY);
        if (i !== hover) {
          hover = i;
          canvas.style.cursor = i != null ? "pointer" : "";
        }
      }
      return;
    }
    const dx = e.clientX - p.x,
      dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    moved += Math.abs(dx) + Math.abs(dy);
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()],
        now = {
          d: Math.hypot(a.x - b.x, a.y - b.y),
          a: Math.atan2(b.y - a.y, b.x - a.x),
          x: (a.x + b.x) / 2,
          y: (a.y + b.y) / 2,
        };
      if (pinch) {
        world.zoom(now.d / pinch.d);
        world.rotate(turn(pinch.a, now.a), 0);
        pan(now.x - pinch.x, now.y - pinch.y);
      }
      pinch = now;
      return;
    }
    if (moved < 5) return;
    const k = 0.0042;
    if (p.button === 2 || p.button === 1 || p.shift) pan(dx, dy);
    else
      world.rotate(
        -dx * k * (world.eye ? 0.8 : 1.1),
        -dy * k * (world.eye ? 0.8 : 0.9),
      );
    canvas.style.cursor = "grabbing";
  });
  // The ground under the pointer stays under the pointer.
  function pan(dx, dy) {
    if (walking() && world.follow === visitorId)
      return world.rotate(-dx * 0.0045, -dy * 0.0038);
    const view = roomKey ? roomView : goal,
      k = (2 * Math.tan((camera.fov * PI) / 360) * view.dist) / innerHeight;
    const [x, z] = spin(
      [-dx * k, (-dy * k) / Math.max(0.35, Math.sin(-view.pitch))],
      view.yaw,
    );
    view.x += x;
    view.z += z;
    if (!roomKey) {
      if (world.follow != null) world.unfollow?.();
      world.follow = null;
      world.overview = false;
      bound();
    }
  }
  let tapped = 0;
  const release = (e) => {
    const p = pointers.get(e.pointerId);
    pointers.delete(e.pointerId);
    pinch = null;
    canvas.style.cursor = "";
    if (!p || moved > 6 || e.type === "pointercancel") return;
    const i = personAt(e.clientX, e.clientY);
    if (i != null) return world.pick?.(i);
    const g = groundAt(e.clientX, e.clientY),
      twice = performance.now() - tapped < 330;
    tapped = performance.now();
    if (!g) return;
    if (g.block) world.visitDoor?.(g.block);
    else if (walking()) world.ground?.(g.pos);
    else if (twice && !roomKey)
      world.goto(g.pos, Math.max(14, goal.dist * 0.5));
    else world.blank?.();
  };
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointercancel", release);
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      const f = Math.exp(
        -clamp(e.deltaY, -90, 90) * (e.ctrlKey ? 0.012 : 0.0026),
      );
      // Zoom toward whatever is under the pointer.
      if (!walking() && !roomKey && world.follow == null && f > 1) {
        const g = groundAt(e.clientX, e.clientY);
        if (
          g &&
          Math.hypot(g.pos[0] - goal.x, g.pos[1] - goal.z) < goal.dist * 2
        ) {
          const t = 1 - 1 / f;
          goal.x += (g.pos[0] - goal.x) * t;
          goal.z += (g.pos[1] - goal.z) * t;
          goal.lift += (1.8 - goal.lift) * t * 0.6;
          world.overview = false;
        }
      }
      world.zoom(f);
      zoomed = performance.now();
    },
    { passive: false },
  );

  // ------------------------------------------------------------ labels
  const el = (cls, text) => {
    const n = document.createElement("div");
    n.className = cls;
    n.textContent = text;
    n.hidden = true;
    layer.append(n);
    return n;
  };
  const marks = people.map((_, i) => ({
    el: el("name", i === visitorId ? "You" : folk[i].name.split(" ")[0]),
    on: false,
  }));
  const posts = [
    ...landmarks,
    "pier",
    "beach",
    "park",
    "pitch",
    "farm",
    "overlook",
    "jetty",
    "campfire",
    "cove",
    "orchard",
    "trailhead",
    "lookout",
    "falls",
    "eagle",
    "summit",
    "spring",
    "balloon",
    "cablecar",
    "stables",
  ]
    .filter((k) => spots[k])
    .map((k) => {
      const b = [...blocks, ...cabins, stables].find((q) => q.key === k),
        n = document.createElement("button");
      n.className = "post";
      n.textContent = (b?.name || spots[k][2])
        .replace(/^the /, "")
        .replace(/^\w/, (c) => c.toUpperCase());
      n.hidden = true;
      n.tabIndex = -1;
      n.onclick = () => world.visitDoor?.(k);
      layer.append(n);
      const x = b?.x ?? spots[k][0],
        z = b?.z ?? spots[k][1];
      return {
        k,
        el: n,
        x,
        z,
        y: b
          ? b.y + (roofs[b.kind] || 9) + (k === "church" ? 13 : 0.6)
          : footing(x, z) + 5,
        wide: n.textContent.length * 7 + 26,
      };
    });
  const place = (n, x, y) =>
    (n.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`);
  const ringMaterial = new T.MeshBasicMaterial({
      color: 0xffd23c,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    }),
    ring = new T.Mesh(
      new T.RingGeometry(0.42, 0.5, 40).rotateX(-PI / 2),
      ringMaterial,
    );
  scene.add(ring);
  const spotRing = ring.clone();
  spotRing.scale.setScalar(0.7);
  scene.add(spotRing);
  // Footpath ahead when walking somewhere automatically.
  const crumbs = new T.InstancedMesh(
    new T.CircleGeometry(0.09, 12).rotateX(-PI / 2),
    ringMaterial,
    240,
  );
  crumbs.frustumCulled = false;
  scene.add(crumbs);
  const mat4 = new T.Matrix4();

  let plainFov = 48;
  function resize() {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    plainFov = innerWidth < innerHeight ? 62 : 48;
    if (!world.scope && !world.finder) camera.fov = plainFov;
    camera.updateProjectionMatrix();
  }
  addEventListener("resize", resize);
  resize();
  // Pull the camera forward when a wall or hillside is in the way.
  function clearance(from, d, want, hills = false) {
    for (let t = 0.35; t < want; t += 0.22) {
      const x = from.x + d.x * t,
        y = from.y + d.y * t,
        z = from.z + d.z * t;
      if (
        y < Math.max(0, height(x, z), drawnAt(x, z)) + 0.22 ||
        (!hills && insideBlock(x, y, z, 0.35))
      )
        return Math.max(0.5, t - 0.4);
    }
    return want;
  }
  // ------------------------------------------------------------ looking
  const look = new T.Vector3();
  function scopeTarget(k) {
    if (k === "moon") return night_.moon;
    if (heavens.figures[k]) return heavens.where(k);
    if (night_.places[k]) return night_.places[k];
    const from = [eyepiece[0], height(...eyepiece) + 1.46, eyepiece[1]],
      to =
        k === "ferry"
          ? [ferry.now.x, 3, ferry.now.z]
          : k === "town"
            ? [-2, 6, 6]
            : k === "eagle"
              ? wild.eagle.root.position.toArray()
              : [spots.summit[0], height(...spots.summit) + 1, spots.summit[1]];
    return look.set(...to.map((v, i) => v - from[i])).normalize();
  }
  world.scopeTarget = (k) =>
    k === "moon"
      ? night_.moon.y > 0.04 && sky.state.night > 0.3 && air.now.cloud < 0.8
      : k === "jove" || k === "saturn"
        ? sky.state.night > 0.6 && air.now.cloud < 0.7
        : k === "eagle"
          ? wild.eagle.root.visible
          : true;
  // Is this point in the picture, near enough to count, with nothing in the way?
  function sees(x, y, z, range = 40) {
    look.set(x, y, z);
    const d = look.distanceTo(cam);
    if (d * (camera.fov / 48) > range) return false;
    look.project(camera);
    if (look.z > 1 || Math.abs(look.x) > 0.9 || Math.abs(look.y) > 0.9)
      return false;
    const n = Math.min(90, Math.ceil(d / 1.5));
    for (let i = 1; i < n; i++) {
      const k = i / n;
      if (k * d > d - 3) break;
      const px = cam.x + (x - cam.x) * k,
        py = cam.y + (y - cam.y) * k,
        pz = cam.z + (z - cam.z) * k;
      if (
        py < height(px, pz) - 0.1 ||
        (k * d > 1 && insideBlock(px, py, pz, -0.2))
      )
        return false;
    }
    return true;
  }
  const skyward = (v) => {
    const p = v.clone().multiplyScalar(1500).add(cam);
    return sees(p.x, p.y, p.z, 1e9);
  };
  const inView = {
    deer: () =>
      wild.deer.here &&
      wild.deer.herd.some((h) => sees(h.x, height(h.x, h.z) + 0.7, h.z, 48)),
    bear: () =>
      bears.all.some(
        (h) => h.b.root.visible && sees(h.x, height(h.x, h.z) + 0.8, h.z, 45),
      ),
    pike: () =>
      diver.state.on &&
      under.life.shoals
        .find((q) => q.key === "pike")
        .who.some((f) => sees(...f.p.toArray(), 11)),
    heron: () => {
      const h = wild.heron.bird;
      return h.root.visible && sees(h.x, h.y + 0.3, h.z, 34);
    },
    eagle: () =>
      wild.eagle.root.visible &&
      sees(...wild.eagle.root.position.toArray(), 75),
    duck: () =>
      props.herd.some(
        (h) => h.float && sees(h.o.position.x, 0.15, h.o.position.z, 22),
      ),
    alligator: () => wildlife.beasts.some((b) => sees(b.x, 0.12, b.z, 34)),
    dog: () => sees(dog.state.x, dog.state.y + 0.3, dog.state.z, 14),
    cow: () =>
      props.herd.some(
        (h) => h.neck && sees(h.x, height(h.x, h.z) + 1, h.z, 34),
      ),
    leap: () => {
      const f = wildlife.leaping;
      return f.visible && sees(f.position.x, f.position.y, f.position.z, 34);
    },
    ferry: () => sees(ferry.now.x, 3, ferry.now.z, 90),
    sunset: () => {
      const d = sky.state.sun;
      return d.y > -0.03 && d.y < 0.3 && air.now.cloud < 0.7 && sunShows(d);
    },
    rainbow: () => {
      if (air.bow < 0.2) return false;
      // Any point along the bow will do.
      const back = sky.state.sun.clone().negate(),
        side_ = new T.Vector3(back.z, 0, -back.x).normalize(),
        over = side_.clone().cross(back).normalize();
      if (over.y < 0) over.negate();
      for (let i = -4; i <= 4; i++) {
        const w = back
          .clone()
          .multiplyScalar(0.743)
          .addScaledVector(side_, 0.669 * Math.sin(i * 0.35))
          .addScaledVector(over, 0.669 * Math.cos(i * 0.35));
        if (w.y > 0 && skyward(w)) return true;
      }
      return false;
    },
    lightning: () => {
      const w = weather.strike;
      return (
        w &&
        look.set(w[0], 300, w[1]).project(camera).z < 1 &&
        Math.abs(look.x) < 1
      );
    },
    star: () => {
      const f = night_.star;
      return f && [f.from, f.to].some(skyward);
    },
    market: () =>
      eventAt(world.state.time, "market") &&
      sees(11, height(11, -1) + 2.4, -1, 40),
    race: () =>
      !!world.state.race &&
      craft.racers.some((c) => c.root.visible && sees(c.x, 0.6, c.z, 60)),
    lanterns: () =>
      night_.lanterns.filter(([x, z]) => sees(x, 0.3, z, 45)).length > 2,
    bonfire: () =>
      !!sounds.pyre &&
      sees(bonfire.x, height(bonfire.x, bonfire.z) + 1.5, bonfire.z, 45),
    lights: () =>
      !!eventAt(world.state.time, "lights") &&
      sees(linden[0], height(...linden) + 6, linden[1], 60),
    snowman: () =>
      (world.state.snowmen || []).some((m) =>
        sees(m.x, height(m.x, m.z) + 0.8, m.z, 22),
      ),
    concert: () =>
      !!eventAt(world.state.time, "concert") &&
      sees(
        bandstand.x,
        height(bandstand.x, bandstand.z) + 1.6,
        bandstand.z,
        32,
      ),
    snow: () =>
      air.snowK.value > 0.6 &&
      blocks.some((b) => sees(b.x, b.y + (roofs[b.kind] || 9) + 0.5, b.z, 90)),
    squirrel: () =>
      critters.squirrels.some(
        (h) => h.root.visible && sees(h.x, h.root.position.y + 0.12, h.z, 13),
      ),
    rabbit: () =>
      critters.rabbits.some(
        (h) =>
          h.root.visible &&
          !(h.hid > 0) &&
          sees(h.x, h.root.position.y + 0.15, h.z, 17),
      ),
    fox: () => {
      const f = critters.fox;
      return !!f.b?.root.visible && sees(f.x, height(f.x, f.z) + 0.4, f.z, 32);
    },
    owl: () => {
      const o = critters.owl;
      return (
        o.visible && sees(o.position.x, o.position.y + 0.25, o.position.z, 17)
      );
    },
    otter: () =>
      critters.otters.some(
        (h) => h.b.root.visible && sees(h.x, h.y + 0.1, h.z, 19),
      ),
    aurora: () => {
      if (heavens.state.aurora < 0.25) return false;
      const a = Math.atan2(dir.x, -dir.z);
      return Math.abs(a) < 1.15 && dir.y > -0.12;
    },
    cloudsea: () =>
      heavens.state.sea > 0.4 && cam.y > heavens.level + 45 && dir.y < 0.3,
    bell: () => diver.state.on && sees(...under.bell, 13),
    fire: () =>
      blaze(world.state.time % 1440) > 0.4 &&
      air.now.rain < 0.3 &&
      sees(campfire.x, height(campfire.x, campfire.z) + 0.8, campfire.z, 16),
  };
  // Low sun is often half behind a ridge, which is the best of it.
  const sunShows = (d) =>
    look.copy(d).multiplyScalar(1500).add(cam).project(camera).z < 1 &&
    Math.abs(look.x) < 0.95 &&
    Math.abs(look.y) < 1.1;
  world.subjects = () => {
    if (roomKey || !world.state) return [];
    return sights
      .filter((q) =>
        inView[q.key]
          ? inView[q.key]()
          : sees(q.at[0], Math.max(0, height(...q.at)) + 4, q.at[1], q.range),
      )
      .map((q) => q.key);
  };
  // The frame as it stands, small enough to keep a hundred of.
  world.capture = () => {
    ring.visible = spotRing.visible = crumbs.visible = false;
    renderer.render(roomScene?.scene || scene, camera);
    const c = document.createElement("canvas"),
      wide = 1120;
    c.width = wide;
    c.height = Math.round((wide * innerHeight) / innerWidth);
    c.getContext("2d").drawImage(renderer.domElement, 0, 0, c.width, c.height);
    cue("shutter", focus.x, focus.z);
    return { url: c.toDataURL("image/jpeg", 0.84), seen: world.subjects() };
  };
  // What a painter at the easel sees, at the shape of the paper.
  function view(p, at) {
    const eye = world.eye,
      a = at.a - PI,
      wasPos = camera.position.clone(),
      wasTurn = camera.quaternion.clone(),
      root = people[visitorId].root,
      shown = root.visible;
    camera.position.set(p.pos[0], footing(...p.pos) + 1.6, p.pos[1]);
    facing(a + PI, clamp(chase.pitch + (eye ? 0 : 0.14), -0.35, 0.4), vec);
    camera.lookAt(vec.add(camera.position));
    camera.clearViewOffset();
    camera.aspect = 10 / 7;
    camera.fov = 52;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    root.visible = ring.visible = spotRing.visible = crumbs.visible = false;
    gap.value.w = 0;
    // Drawn small, so that the big canvas is only borrowed for a frame.
    renderer.render(scene, camera);
    const c = document.createElement("canvas");
    c.width = 1000;
    c.height = 700;
    c.getContext("2d").drawImage(renderer.domElement, 0, 0, 1000, 700);
    root.visible = shown;
    camera.position.copy(wasPos);
    camera.quaternion.copy(wasTurn);
    resize();
    return c;
  }
  // Flat on your back, looking up.
  world.lieBack = () => {
    const p = me();
    world.scope = {
      fov: innerWidth < innerHeight ? 78 : 62,
      yaw: p.angle + PI,
      pitch: 0.72,
      track: null,
      sky: true,
    };
    world.focus(visitorId);
    world.changed?.();
  };
  // The first thing you see in the morning is the sun coming up.
  world.toSunrise = () => {
    chase.yaw = Math.atan2(-0.84, -0.54);
    chase.pitch = -0.04;
  };
  world.skyward = () => heavens.state.looking;
  world.figuresUp = () =>
    Object.keys(heavens.figures).filter((k) => heavens.where(k));
  world.starAt = (k) => heavens.where(k);
  world.findFigure = (k) => {
    if (world.scope?.sky) world.scope.track = k;
  };
  world.page = () => (retreats.turn(), retreats.paged());
  world.sailing = () => craft.way;
  // Stop where you are, and let the town say what happens next.
  world.halt = () => {
    coast.k = coast.x = coast.z = 0;
    driving = 0;
    sent = -1;
  };
  world.dogNear = () => dog.near(me());
  world.lookThrough = () => {
    const night = sky.state.night > 0.5;
    world.scope = { fov: 9, yaw: 0, pitch: 0.1, track: null, fresh: true };
    world.aim(night && world.scopeTarget("moon") ? "moon" : "town");
  };
  // Each target at a size worth looking at.
  world.aim = (k) => {
    Object.assign(world.scope, {
      track: k,
      fov: { moon: 1.5, jove: 1.1, saturn: 1.1, town: 9, eagle: 3 }[k] || 5,
    });
    world.changed?.();
  };
  world.nearScope = () => {
    const p = me();
    return !p.room && !p.at && distance(p.pos, eyepiece) < 2.2;
  };
  const clockwork = { last: performance.now(), slow: 0, frames: 0, t: 0 };
  let looked = -1,
    heard = -1;
  const hidden = new Set(),
    probe = new T.Vector3();
  function screened(to, own) {
    probe.set(to.x, to.y, to.z).sub(cam);
    const l = probe.length();
    probe.divideScalar(l);
    for (let q = 1; q < l - 0.6; q += 0.9) {
      const b = insideBlock(
        cam.x + probe.x * q,
        cam.y + probe.y * q,
        cam.z + probe.z * q,
        0,
      );
      if (b && b.key !== own) return true;
    }
    return false;
  }
  const sideways = new T.Vector3(1, 0, 0),
    targetPos = new T.Vector3(),
    smooth = people.map(() => ({
      x: 0,
      z: 0,
      y: 0,
      fresh: true,
      speed: 0,
      room: undefined,
    }));
  let wetFor = 0,
    quietYaw = 0,
    clapped = 0,
    dressing = 0,
    sounds = {};
  world.skim = () => roomScene?.skim?.(me().pos);
  world.pick_ = (p) => pleasures.pickAt(p);
  world.startQuiet = () => {
    quiet.begin();
    world.scope = world.finder = null;
    showRoom(null);
    world.follow = null;
    world.quiet = true;
    world.changed?.();
  };
  world.endQuiet = () => {
    if (!world.quiet) return;
    world.quiet = false;
    veil.style.opacity = 0;
    if (world.state.inside) world.focus(visitorId);
    world.changed?.();
  };
  // Somebody else to be. The old figure stays until the new one is ready.
  async function become(k) {
    if (k === dressing) return;
    dressing = k;
    const next = await makePerson(visitorId, looks[k]);
    await settled();
    if (dressing !== k) return;
    const old = people[visitorId];
    old.root.parent?.remove(old.root);
    people[visitorId] = next;
    scene.add(next.root);
    world.avatars[visitorId] = portraitOf(k);
    world.changed?.();
  }
  const shift = new T.Vector2(),
    lately = { inside: false, room: null, seated: false, leg: null };
  function frame(now) {
    requestAnimationFrame(frame);
    if (document.hidden) return;
    step(Math.min(0.1, (now - clockwork.last) / 1000), now);
    clockwork.last = now;
  }
  function step(dt, now) {
    const s = world.state;
    if (!s) return;
    const t = (clockwork.t += dt);
    drive(dt);
    const self = s.people[visitorId];
    freeze(s.time, s.sky);
    become(s.look || 0);
    if (walking() && world.follow === visitorId) showRoom(indoors(self));
    else if (world.follow != null) {
      if (s.people[world.follow].room === "away") {
        world.follow = null;
        world.changed?.();
      } else showRoom(indoors(s.people[world.follow]));
    }
    ferry.update(s.time, dt, t);
    Object.assign(craft.wind, windAt(s.time));
    const boat = craft.update(s, dt, t, ferry.now);
    rides.update(t, dt, s);
    if (s.easel && retreats.id !== s.easel.id && s.inside && !roomKey)
      retreats.begin(s.easel.id, view(self, s.easel));
    const soak = s.inside && soaking(self);
    stir.hull("ferry", ferry.now.x, ferry.now.z, ferry.now.a, 17, 4.4, 0.1);
    // Doors, chairs and the ferry's horn.
    const was = lately.room;
    if (s.inside && lately.inside) {
      const outdoors = (r) =>
        !r ||
        [
          "ferry",
          "lake",
          "swim",
          "balloon",
          "cable",
          "ferrata",
          "canyon",
        ].includes(r);
      if (self.room !== was && !(outdoors(self.room) && outdoors(was)))
        cue(
          [self.room, was].includes("cave") ? "echo" : "door",
          focus.x,
          focus.z,
        );
      if (roped(self) && self.room !== was) cue("clip", focus.x, focus.z);
      if (!!self.at !== lately.seated && self.room === was)
        cue(soak || lately.soak ? "soak" : "sit", focus.x, focus.z);
    }
    if (
      lately.leg &&
      ferry.now.leg !== lately.leg &&
      (ferry.now.leg === "out" || ferry.now.leg === "here")
    )
      cue("horn", ferry.now.x, ferry.now.z);
    Object.assign(lately, {
      inside: s.inside,
      room: self.room || null,
      seated: !!self.at,
      soak,
      leg: ferry.now.leg,
    });
    // Race day: the horn, and four kayaks away together.
    const racing = eventAt(s.time, "race"),
      gun = (s.time % 1440) - 900,
      today = dayOf(s.time);
    if (racing && lately.racing === false) cue("horn", ...spots.dock);
    lately.racing = !!racing;
    crew.forEach((_, k) => {
      const on = s.race && (racing || eventAt(s.time + 20, "race")),
        going = racing && gun > 0 && gun < raceTime(today, k);
      craft.race(
        k,
        on ? racer(today, k, Math.max(0, gun)) : null,
        going && s.speed ? 1 : 0,
        dt,
        t,
      );
    });
    if ((s.ladles || 0) > (lately.ladles ?? 1e9)) extras.hiss();
    lately.ladles = s.ladles || 0;
    extras.begin();
    pleasures.begin();
    let music = null;
    const treading = [];
    const onStage = eventAt(s.time, "concert");
    let tailored = 0;
    if ((s.tolls || 0) > (lately.tolls ?? 1e9)) under.ring();
    lately.tolls = s.tolls || 0;
    if (self.room === "swim" || self.room === "canyon" || soak)
      wetFor = soak ? 25 : 90;
    else if (self.room && self.room !== "ferry") wetFor = 0;
    else wetFor = Math.max(0, wetFor - dt);

    const pouring = !roomKey && air.now.rain > 0.12 && air.now.snowing < 0.5;
    weather.umbrellas.begin();
    ropes.begin();
    // Something in the cave nobody had shown you.
    for (const c of chambers)
      if (
        s.delved?.[c.key] != null &&
        lately.delved &&
        lately.delved[c.key] == null
      )
        world.discovered?.(c.name);
    lately.delved = s.delved || {};

    const night = sky.state.night;
    const active = roomScene?.scene || scene;
    angling.begin();

    // Residents ease between server updates.
    people.forEach((q, i) => {
      const p = s.people[i],
        m = smooth[i],
        other = !!p?.guest;
      if (!p) {
        if (i >= folk.length) lend(i, null, m, dt, t);
        q.root.visible = marks[i].on = false;
        return;
      }
      const show =
        (i !== visitorId || s.inside) &&
        !["inn", "away"].includes(p.room) &&
        // Until there is word of what is carrying them, they are not in the air.
        !(other && p.room === "balloon" && !p.gear?.balloon) &&
        !(other && p.room === "cable" && p.gear?.cabin == null) &&
        !(other && roped(p) && !p.gear?.[p.room]) &&
        indoors(p) === roomKey;
      const afloat = p.room === "ferry";
      // Stepping between deck and pier happens in place.
      if (
        m.room !== p.room &&
        !m.fresh &&
        (afloat || m.room === "ferry") &&
        !(p.room && !afloat) &&
        m.room !== "away"
      ) {
        [m.x, m.z] = (afloat ? toDeck : toWorld)(ferry.now, [m.x, m.z]);
        m.room = p.room;
      }
      // Into the lake and out of it again without a cut.
      if (
        i === visitorId &&
        m.room !== p.room &&
        !m.fresh &&
        (p.room || m.room) === "swim" &&
        (!p.room || !m.room) &&
        Math.hypot(p.pos[0] - m.x, p.pos[1] - m.z) < 9
      ) {
        if (p.room) swimmer.enter(m, p.pos);
        else swimmer.leave();
        m.room = p.room;
      }
      const swims = i === visitorId && p.room === "swim";
      const at = p.at;

      const tx = at ? at[0] : p.pos[0],
        tz = at ? at[1] : p.pos[1];
      if (
        m.room !== p.room ||
        m.fresh ||
        (Math.hypot(tx - m.x, tz - m.z) > 4 && !(swims && swimmer.state.jump))
      ) {
        m.x = tx;
        m.z = tz;
        m.room = p.room;
        m.fresh = false;
        m.speed = 0;
        q.root.rotation.y = p.angle + (p.room === "ferry" ? ferry.now.a : 0);
        m.y = null;
      }
      const px = m.x,
        pz = m.z,
        ease =
          1 - Math.exp(-dt * (i === visitorId && now - driving < 400 ? 26 : 9));
      m.x += (tx - m.x) * ease;
      m.z += (tz - m.z) * ease;
      const v = dt > 0 ? Math.hypot(m.x - px, m.z - pz) / dt : 0;
      m.speed = damp(m.speed, p.moving || v > 0.35 ? v : 0, 9, dt);
      if (i >= folk.length) kits[i] = lend(i, p, m, dt, t);
      else if (i < visitorId) stead(i, roomKey ? null : p.gear, p, m, dt, t);
      const visitor = i === visitorId,
        carrier = visitor ? s : p.gear || {},
        steed = visitor ? horse : herd[i],
        wheels_ = visitor ? rides : kits[i]?.cycle,
        cycles = carrier.biking && !p.room && !!wheels_,
        mounted = carrier.riding && !p.room && !!steed?.here,
        rides_ = mounted || cycles,
        flies = p.room === "balloon" && (visitor || !!kits[i]?.flight),
        hangs = p.room === "cable" && carrier.cabin != null,
        climbs = p.room === "ferrata" && carrier.ferrata,
        jumps = p.room === "canyon" && carrier.canyon;
      if (visitor && !roomKey)
        horse.update(
          dt,
          t,
          s,
          mounted && { x: m.x, z: m.z, a: p.angle },
          m.speed,
        );
      if (visitor && !roomKey)
        rides.wheelOut(dt, s, cycles && { x: m.x, z: m.z }, m.speed, p.angle);
      q.root.visible = show;
      if (!show) {
        marks[i].on = false;
        return;
      }
      if (q.root.parent !== active) active.add(q.root);

      const y = swims
        ? swimmer.stand(dt, m, q.tall)
        : other && p.room === "swim"
          ? Math.max(
              height(m.x, m.z),
              -q.tall * 0.84 + Math.sin(t * 1.1 + i) * 0.02,
            )
          : at?.[2] && p.pose !== "sleep"
            ? at[2] + (afloat ? ferry.now.y : 0)
            : afloat
              ? deck + ferry.now.y
              : p.room
                ? floorOf(p.room, m.x, m.z)
                : footing(m.x, m.z);
      const [wx, wz] = afloat ? toWorld(ferry.now, [m.x, m.z]) : [m.x, m.z];
      m.y = m.y == null || swims ? y : damp(m.y, y, 16, dt);
      q.root.position.set(wx, m.y, wz);
      if (p.pose === "sleep") q.root.position.y = at?.[2] || 0.6;
      // The hammock carries whoever is in it: they hang from the same rope.
      const slung =
        p.pose === "sleep" &&
        !p.room &&
        at &&
        distance(at, [hammock.x, hammock.z]) < 0.5;
      q.root.rotation.order = "XYZ";
      q.root.rotation.x = slung ? extras.sling.rotation.x : 0;
      if (slung)
        q.root.position
          .set(0, -0.6, 0)
          .applyAxisAngle(sideways, q.root.rotation.x)
          .add(extras.sling.position);
      const gliding =
        !p.room && !at && !rides_ && ice.on && !p.trip && onRink(m.x, m.z);
      // Something suitable to wear, fitted for one person at a time.
      const info = folk[i],
        warmly = !p.room || ["ferry", "lake", "race"].includes(p.room),
        coat = visitor || other || info?.minor || i % 5 === 3 || i % 3 === 0;
      let wear = attire({
        room: p.room,
        wet: visitor && wetFor > 0,
        rain:
          coat && !(visitor && pouring)
            ? air.now.rain * (1 - air.now.snowing)
            : 0,
        snow: air.now.rain * air.now.snowing,
        winter: air.season.winter > 0.5,
        minor: info?.minor,
      });
      const chosen_ = visitor ? s.outfit : p.outfit;
      if (chosen_ && warmly && wear !== "swim") wear = chosen_;
      if (wear !== (m.wear ?? null) || m.body !== q) {
        if (
          visitor ||
          (!tailored &&
            (camera.position.distanceTo(q.root.position) < 130 || !wear))
        ) {
          tailored++;
          q.wear(wear);
          m.wear = wear;
          m.body = q;
        }
      }
      const near =
        s.chat === i ||
        (s.inside &&
          !p.moving &&
          (p.room || null) === (self.room || null) &&
          distance(p.pos, self.pos) < 2.4);
      let face = p.angle + (afloat ? ferry.now.a : 0);
      if (s.chat === i && !at)
        face = Math.atan2(self.pos[0] - m.x, self.pos[1] - m.z);
      q.root.rotation.y +=
        turn(q.root.rotation.y, face) * (1 - Math.exp(-dt * 9));
      // Whoever else is out there sits in the boat they took.
      const theirs =
        p.room === "lake" && !visitor && i !== s.passenger
          ? craft.list[
              other
                ? p.craft
                : s.people.find((g) => g.guest && g.passenger === i)?.craft
            ]
          : null;
      const guest =
          p.room === "lake" &&
          ((boat && i === s.passenger) || (!other && theirs)),
        rival = p.room === "race" ? craft.racers[crew.indexOf(i)] : null,
        hull = rival || theirs || boat,
        paddling = guest || rival || theirs || (i === visitorId && boat);
      if (paddling) {
        const { x = 0, y, z, turn: around } = craft.seat(hull);
        hull.root.updateMatrixWorld(true);
        hull.tilt.localToWorld(
          q.root.position.set(guest ? 0 : x, y, guest ? -1.22 : z),
        );
        q.root.rotation.y = hull.a + (guest ? 0 : around);
      }
      let saddle = null;
      if (mounted) saddle = steed.carry(q);
      if (cycles) saddle = wheels_.carry(q);
      if (flies) {
        // Leaning on the rim, looking wherever you look.
        (visitor ? rides : kits[i].flight).basket(q.root.position);
        const a = visitor ? chase.yaw + PI : p.angle;
        q.root.position.x += Math.sin(a) * 0.3 + 0.12;
        q.root.position.z += Math.cos(a) * 0.22;
        q.root.rotation.y += turn(q.root.rotation.y, a) * 0.12;
      }
      if (hangs) {
        const place = carrier.bench || 0;
        rides.cabin(carrier.cabin, q.root.position, false, place);
        q.root.rotation.y = rides.cabinYaw + (place % 2 ? PI : 0);
      }
      let drop = null;
      if (climbs) {
        // Between reports from the server, keep climbing at the same pace.
        const pace = climbs.lower
          ? -paces.lower
          : climbs.go * (climbs.quick ? paces.quick : paces.climb);
        m.d = m.rope === "ferrata" ? m.d + pace * dt : climbs.d;
        m.d += (climbs.d - m.d) * (1 - Math.exp(-dt * 5));
        m.d = clamp(m.d, 0, topOut);
        ropes.stand(m.d, q.root);
      }
      if (jumps) {
        const c = (m.c ??= { ...jumps });
        if (m.rope !== "canyon" || c.i !== jumps.i || c.go !== jumps.go)
          Object.assign(c, jumps);
        else if (c.go)
          c.t += dt + (jumps.t + 0.05 - c.t) * (1 - Math.exp(-dt * 3));
        const from = m.at_ || (m.at_ = new T.Vector3());
        drop = ropes.place(c, q.root);
        // Landing and standing up again happen over a moment, not at once.
        if (m.rope === "canyon" && from.distanceTo(q.root.position) < 6)
          q.root.position.lerpVectors(
            from,
            q.root.position,
            1 -
              Math.exp(
                -dt * (drop.kind === "wade" || drop.kind === "edge" ? 7 : 22),
              ),
          );
        from.copy(q.root.position);
        q.root.rotation.x = m.pitch = damp(
          m.rope === "canyon" ? m.pitch : 0,
          q.root.rotation.x,
          7,
          dt,
        );
        // The big splash.
        if (
          m.kind &&
          m.kind !== "wade" &&
          m.kind !== "edge" &&
          drop.kind === "wade"
        ) {
          const big = { jump: 1.25, slide: 0.95, zip: 0.9, rope: 0.35 }[m.kind];
          falls.splash(drop.x, stages[c.i].to, drop.z, big);
          cue(big > 0.5 ? "plunge" : "wade", drop.x, drop.z, big);
        }
        m.kind = drop.kind;
      } else m.kind = null;
      if (m.rope === "ferrata" && !climbs) q.root.rotation.z = 0;
      m.rope = climbs ? "ferrata" : jumps ? "canyon" : null;
      const d = camera.position.distanceTo(q.root.position);
      const others =
        near && i !== visitorId ? people[visitorId].root.position : null;
      q.animate(dt, {
        speed:
          paddling ||
          rides_ ||
          flies ||
          hangs ||
          gliding ||
          p.pose === "sled" ||
          (climbs && onRungs(faceAt(m.d))) ||
          (drop && drop.kind !== "wade") ||
          (swims && !swimmer.state.wading)
            ? 0
            : climbs
              ? Math.min(m.speed, 1.6)
              : m.speed,
        pose:
          paddling ||
          rides_ ||
          hangs ||
          p.pose === "sled" ||
          drop?.kind === "slide" ||
          drop?.kind === "zip"
            ? "sit"
            : p.moving
              ? null
              : p.pose,
        seated:
          paddling ||
          rides_ ||
          hangs ||
          p.pose === "sled" ||
          drop?.kind === "slide" ||
          drop?.kind === "zip" ||
          (!!at && p.pose !== "run"),
        talking:
          (s.chat === i && world.speaking) || (other && marks[i].until > now),
        listening:
          (s.chat === i && !world.speaking) ||
          (i === visitorId && s.chat != null),
        gaze: others
          ? targetPos.set(others.x, others.y + 1.6, others.z)
          : i === visitorId && s.chat != null
            ? targetPos
                .copy(people[s.chat].root.position)
                .setY(
                  people[s.chat].root.position.y + people[s.chat].tall * 0.93,
                )
            : null,
        detail:
          s.speed === 0 && i !== visitorId
            ? 1e9
            : d < 28 && !(q.offscreen && i !== visitorId)
              ? 0
              : d < 80
                ? 0.055
                : 0.14,
        warp: 1,
      });
      if (slung) q.cradle(1, Math.sin(t * 1.5) * 0.006);
      if (swims && diver.state.on) diver.pose(dt, t, q, m.speed, !world.eye);
      else if (swims) swimmer.pose(dt, t, q, m.speed, p.pose === "float");
      else if (i === visitorId) swimmer.dry(dt, q, d);
      if (saddle) q.brace(saddle);
      if (climbs) {
        ropes.climb(q, m.d, i);
        const rung = Math.floor(m.d / 2.6);
        if (rung !== m.rung && m.rung != null && d < 30)
          cue("clip", m.x, m.z, visitor ? 0.8 : 0.5);
        m.rung = rung;
      }
      if (drop) ropes.canyon(q, m.c, drop, i, t);
      if (gliding && d < 140) {
        m.stroke =
          (m.stroke || i) + dt * (m.speed > 0.4 ? 2.1 + m.speed * 0.25 : 0);
        q.brace(pleasures.glide(q, m.speed, m.stroke));
        const beat = Math.floor(m.stroke / PI);
        if (beat !== m.beat && m.speed > 0.7) {
          if (m.beat != null)
            cue(
              "skate",
              m.x,
              m.z,
              (visitor ? 1 : 0.5) * Math.min(1.3, 0.5 + m.speed * 0.2),
            );
          m.beat = beat;
          if (visitor && m.speed > 3)
            pleasures.throwSnow(m.x, 0.06, m.z, 3, 0.35);
        }
        if (m.speed > 0.4) pleasures.score(i, m.x, m.z);
      }
      if (visitor && s.sled && !p.room) q.brace(pleasures.sledder(q));
      if (p.pose === "dance" && !p.moving && !p.room && !at && d < 90)
        q.brace(pleasures.dance(q, t, i));
      const part = onStage && !p.moving && !p.room ? players.indexOf(i) : -1;
      if (
        part >= 0 &&
        distance(p.pos, [bandstand.x, bandstand.z]) < 3 &&
        d < 120
      )
        q.brace(
          part === 0
            ? extras.strum(q, t, 0, 0.33)
            : part === 1
              ? pleasures.squeeze(q, t)
              : pleasures.bass(q, t),
        );
      if (visitor && s.tea && onPorch(p)) {
        const cup = pleasures.drink(q, s.tea, t);
        if (cup) q.brace(cup);
      }
      if (visitor && s.playing === "piano")
        q.brace(pleasures.keys(q, t, world.struck));
      if (visitor && s.playing === "guitar")
        // The hand moves when you do.
        q.brace(
          extras.strum(
            q,
            0.2 + Math.min(0.42, (now - (world.struck?.t || 0)) / 1000),
            1,
          ),
        );
      if (visitor && s.easel && !p.moving) {
        const hold = retreats.draw(q, s, t);
        if (hold) q.brace(hold);
      }
      if (visitor && s.reading && at) q.brace(retreats.read(q, s));
      // Footsteps, for anyone near enough to hear.
      const away = Math.hypot(wx - focus.x, wz - focus.z);
      if (flies || hangs || climbs || drop) {
        // Nothing underfoot.
      } else if (rides_ || gliding || (s.sled && visitor))
        treading.push([visitor ? 0 : away, wx, wz]);
      else if (m.speed > 0.3 && !paddling && !at && away < 15) {
        if (!p.room) treading.push([away, wx, wz]);
        if (swims) {
          if (swimmer.state.wading && q.footfall()) {
            stir.splash(wx, wz, 0.22, { quiet: true });
            cue("wade", wx, wz, 0.9);
          }
        } else if (q.footfall())
          cue(
            p.room === "cave"
              ? "gravel"
              : p.room
                ? "wood"
                : air.snowK.value > 0.5 &&
                    footing(wx, wz) - height(wx, wz) < 0.1
                  ? "snow"
                  : underfoot(wx, wz),
            wx,
            wz,
            (i === visitorId ? 0.8 : 0.55) * (m.speed > 2.7 ? 1.4 : 1),
          );
      } else if (i === visitorId && !p.room) treading.push([0, wx, wz]);
      if (paddling && !guest && d < 90) q.lean(...craft.back(hull));
      if (paddling && d < 90)
        q.brace(guest ? craft.guest(hull) : craft.grip(hull));
      const byFire =
        !!at && !p.room && distance(at, [campfire.x, campfire.z]) < 3.4;
      if (i === player && byFire) {
        music = at;
        const hold = extras.strum(q, t);
        if (d < 60) q.brace(hold);
      }
      if (i === visitorId && s.toast && byFire)
        q.brace(extras.toast(q, s.toast.t, t, s.toast.fish));
      // Most people carry an umbrella. Children and the stubborn get wet.
      const dryHands =
        !p.room &&
        p.pose !== "sleep" &&
        p.pose !== "fish" &&
        !paddling &&
        !swims &&
        !rides_ &&
        !flies &&
        !hangs &&
        !climbs &&
        !drop &&
        !soak &&
        !gliding &&
        !["sled", "dance"].includes(p.pose) &&
        part < 0 &&
        !(
          i === visitorId &&
          (s.fishing ||
            s.toast ||
            s.playing ||
            s.easel ||
            s.reading ||
            onPorch(p) ||
            (s.outfit === "rain" && !s.brolly))
        ) &&
        (i === visitorId ||
          other ||
          (folk[i] && !folk[i].minor && i % 5 !== 3));
      const mind = visitor || other ? carrier.brolly : null,
        under =
          !roomKey &&
          weather.umbrellas.hold(
            i,
            q.root,
            q.tall,
            dryHands && (mind ?? pouring),
            dt,
          );
      if (under && d < 40) q.brace(under);
      // A torch in the free hand, pointing where you look.
      if (visitor || other) {
        const holds =
            carrier.torch &&
            !at &&
            !p.pose &&
            !paddling &&
            !swims &&
            !rides_ &&
            !flies &&
            !hangs &&
            !climbs &&
            !drop &&
            !(
              visitor &&
              (s.fishing || s.toast || s.easel || s.playing || s.sled)
            ),
          a = q.root.rotation.y;
        vec.set(Math.sin(a), -0.12, Math.cos(a));
        if (visitor && world.follow === visitorId) {
          vec.copy(dir);
          if (!world.eye) vec.y += 0.06;
          // Never back over your own shoulder.
          const ahead = vec.x * Math.sin(a) + vec.z * Math.cos(a);
          if (ahead < 0.35)
            vec.set(
              vec.x + Math.sin(a) * (0.7 - ahead),
              vec.y,
              vec.z + Math.cos(a) * (0.7 - ahead),
            );
        }
        const way = (m.beam ??= vec.clone());
        way.lerp(vec.normalize(), 1 - Math.exp(-dt * 12)).normalize();
        if (holds) {
          kitBag.grip(q, way, grasp, under ? -1 : 1);
          if (d < 60)
            q.brace({
              hands: under ? [grasp, null] : [null, grasp],
              elbows: vec.set(0, -1, 0).clone(),
            });
        }
        kitBag.show(i, q, {
          torch: holds,
          helmet: carrier.helmet || !!climbs || !!drop,
          dir: way,
          left: !!under,
        });
        if (visitor) {
          lit.copy(way);
          brow.set(m.x, q.root.position.y + q.tall * 0.95, m.z);
          if (!holds) grasp.copy(brow);
          world.beam = !!holds;
        }
      }
      // Anyone fishing holds a rod, sitting or standing.
      const f = i === visitorId ? s.fishing : null;
      if (!p.moving && !roomKey && d < 120 && (f || p.pose === "fish")) {
        const a = p.angle;
        const grip = angling.hold(
          i,
          {
            root: q.root,
            tall: q.tall,
            seated: !!at,
            state: f?.state || "wait",
            to: f?.at || [
              p.pos[0] + Math.sin(a) * 5.4,
              p.pos[1] + Math.cos(a) * 5.4,
            ],
            fish: f?.fish,
          },
          dt,
          t,
        );
        if (d < 40) q.brace(grip);
      }
      if (visitor) {
        const mine = { room: p.room, seated: !!at, pose: p.pose, sled: s.sled };
        if (hangs)
          pack.rest(
            q,
            rides.cabin(s.cabin, vec, true, s.bench || 0),
            rides.cabinYaw + (s.bench % 2 ? PI : 0),
            !s.tent,
          );
        else if (laden(mine))
          pack.wear(q, {
            bulk: { winter: 0.035, rain: 0.022 }[wear] || 0,
            tent: !s.tent,
          });
        else pack.hide();
      }
      marks[i].d = d;
    });

    angling.end();
    dog.update(dt, t, s, self);
    weather.umbrellas.end();
    treading.sort((a, b) => a[0] - b[0]);
    feet.value.forEach((f, i) =>
      treading[i] ? f.set(treading[i][1], treading[i][2]) : f.set(1e5, 0),
    );

    // ---------------------------------------------------------- camera
    const drifting = world.quiet ? quiet.update(dt, s, calmly.matches) : null,
      mine = !drifting && world.follow === visitorId && s.inside,
      diving =
        mine &&
        !!world.goggles &&
        self.room === "swim" &&
        deepAt(self.pos) > 1.3 &&
        !swimmer.state.jump;
    diver.float(
      dt,
      diving,
      smooth[visitorId],
      diving ? lidAt(self.pos, planking()) : undefined,
    );
    if (!diving) diver.hide();
    veil.style.opacity = drifting ? drifting.dark.toFixed(3) : 0;
    let close = true,
      reach = 40;
    if (mine) {
      const p = people[visitorId].root.position,
        head = boat
          ? boat.kind === "kayak"
            ? 1.2
            : 1.26
          : self.room === "canyon"
            ? 1.15
            : (s.riding || s.sled || s.biking) && !self.room
              ? 1.24
              : !self.at && self.room !== "cable"
                ? 1.62
                : self.pose === "sleep"
                  ? 0.4
                  : 1.24;
      const inRoom = !!roomKey;
      // Come around behind the visitor when they walk on their own.
      if (self.trip && self.moving && !pointers.size)
        chase.yaw +=
          turn(chase.yaw, self.angle + PI) * (1 - Math.exp(-dt * 1.6));
      // On the rope, hang back to one side, so that there is something to see.
      if (roped(self) && !pointers.size && now - glanced > 2500) {
        // Going down, look back at yourself with the falls behind you.
        const away =
          self.room !== "canyon" || !s.canyon
            ? 0.6
            : !s.canyon.go || s.canyon.t > stages[s.canyon.i].down
              ? 0.3
              : stages[s.canyon.i].way === "rope"
                ? 0.75
                : 2.9;
        chase.yaw +=
          turn(chase.yaw, people[visitorId].root.rotation.y + PI + away) *
          (1 - Math.exp(-dt * (away > 2 ? 4 : 1.5)));
      }
      let look = null;
      if (s.chat != null) {
        const o = people[s.chat].root.position;
        look = Math.atan2(o.x - p.x, o.z - p.z) + PI;
        if (!pointers.size)
          chase.yaw +=
            turn(chase.yaw, look + (world.eye ? 0 : 0.5)) *
            (1 - Math.exp(-dt * 4));
      }
      facing(chase.yaw, chase.pitch);
      const wading = self.room === "swim";
      focus.set(p.x, p.y + head - 0.1, p.z);
      // Swimming, look along the lake rather than up from under it.
      if (wading) focus.y = Math.max(focus.y, 0.5);
      if (diving) {
        focus.set(p.x, diver.state.y + 0.12, p.z);
        if (world.eye) {
          people[visitorId].root.visible = false;
          cam.copy(diver.mouth).addScaledVector(dir, 0.12);
          focus.copy(cam);
          chase.dist = 0;
        } else {
          // Behind and a little to one side, off the bed and under the surface.
          vec.set(
            Math.cos(chase.yaw) * 0.35,
            0.25,
            -Math.sin(chase.yaw) * 0.35,
          );
          focus.add(vec);
          const back = dir.clone().multiplyScalar(-1),
            far = Math.max(1.6, chase.want);
          let want = far;
          for (let q = 0.4; q < far; q += 0.2)
            if (
              focus.y + back.y * q <
              height(focus.x + back.x * q, focus.z + back.z * q) + 0.2
            ) {
              want = Math.max(0.9, q - 0.2);
              break;
            }
          chase.dist = want < chase.dist ? want : damp(chase.dist, want, 4, dt);
          cam.copy(focus).addScaledVector(back, chase.dist);
          cam.y = clamp(cam.y, height(cam.x, cam.z) + 0.25, -0.22);
        }
      } else if (world.eye) {
        people[visitorId].root.visible = false;
        cam.set(p.x, wading ? Math.max(0.2, p.y + head) : p.y + head, p.z);
        // Sitting back to front in a rowboat, lean out of your own way.
        if (boat) cam.y += 0.05;
        chase.dist = 0;
      } else {
        const side = s.chat != null ? 0.15 : 0.42;
        vec.set(Math.cos(chase.yaw) * side, 0.12, -Math.sin(chase.yaw) * side);
        focus.add(vec);
        let want = s.chat != null ? Math.min(chase.want, 2.9) : chase.want;
        const back = dir.clone().multiplyScalar(-1);
        if (inRoom && roomScene.clear) {
          for (let q = 0.3; q < want; q += 0.1)
            if (
              !roomScene.clear(
                focus.x + back.x * q,
                focus.y + back.y * q,
                focus.z + back.z * q,
              )
            ) {
              want = Math.max(0.5, q - 0.15);
              break;
            }
        } else if (inRoom) {
          const r = rooms[roomKey],
            h = roomScene.h - 0.25;
          for (let q = 0.3; q < want; q += 0.1)
            if (
              Math.abs(focus.x + back.x * q) > r.w / 2 - 0.25 ||
              Math.abs(focus.z + back.z * q) > r.d / 2 - 0.25 ||
              focus.y + back.y * q > h ||
              focus.y + back.y * q < 0.25
            ) {
              want = Math.max(0.5, q - 0.1);
              break;
            }
        } else {
          want = clearance(focus, back, want);
          // Between two drops, keep out of the water coming down behind you.
          if (self.room === "canyon" && s.canyon?.i && back.z < -0.05)
            want = clamp(
              (focus.z - pools[s.canyon.i][0] - 1.5) / -back.z,
              0.9,
              want,
            );
          // Right after a jump the pier is in the way. Stay on the water side.
          if (wading)
            for (let q = 0.4; q < want; q += 0.15)
              if (
                focus.y + back.y * q < 2.2 &&
                pierAt(focus.x + back.x * q, focus.z + back.z * q, -0.5)
              )
                want = Math.max(1.3, q - 0.15);

          // Stay out of the ferry's cabin, and from the pier keep well clear.
          const pad = self.room === "ferry" ? 0 : 0.5;
          if (distance([p.x, p.z], [ferry.now.x, ferry.now.z]) < 30)
            for (let q = 0.4; q < want; q += 0.12) {
              const [u, w] = toDeck(ferry.now, [
                focus.x + back.x * q,
                focus.z + back.z * q,
              ]);
              if (
                Math.abs(u) < 2.05 + pad &&
                w > -6.45 - pad &&
                w < 2 + pad &&
                focus.y + back.y * q < 4.3 + pad
              )
                want = Math.max(0.8, q - 0.15);
            }
        }
        chase.dist = want < chase.dist ? want : damp(chase.dist, want, 5, dt);
        if (chase.dist < 0.75) people[visitorId].root.visible = false;
        cam.copy(focus).addScaledVector(back, chase.dist);
        if (wading) cam.y = Math.max(cam.y, 0.3);
      }
      reach = world.eye ? 46 : 40;
    } else if (roomKey) {
      const f =
        world.follow != null ? people[world.follow].root.position : null;
      if (f) {
        roomView.x = damp(roomView.x, f.x, 5, dt);
        roomView.z = damp(roomView.z, f.z, 5, dt);
      }
      facing(roomView.yaw, roomView.pitch);
      focus.set(
        roomView.x,
        0.8 + floorOf(roomKey, roomView.x, roomView.z),
        roomView.z,
      );
      cam.copy(focus).addScaledVector(dir, -roomView.dist);
    } else {
      if (world.follow != null) {
        const f = people[world.follow].root.position;
        goal.x = f.x;
        goal.z = f.z;
      }
      const e =
        1 - Math.exp(-dt * (pointers.size ? 18 : now - zoomed < 400 ? 9 : 4.2));
      for (const k in goal) free_[k] += (goal[k] - free_[k]) * e;
      facing(free_.yaw, free_.pitch);
      focus.set(
        free_.x,
        Math.max(0, height(free_.x, free_.z)) +
          free_.lift +
          (s.people[world.follow]?.room === "ferry" ? deck : 0),
        free_.z,
      );
      // Up close, stay on this side of any cliff between the camera and its subject.
      let reachable = free_.dist;
      if (free_.dist < 90 && focus.y > height(free_.x, free_.z) + 1)
        reachable = Math.max(
          6,
          clearance(focus, vec.copy(dir).multiplyScalar(-1), free_.dist, true),
        );
      pulled =
        reachable < free_.dist
          ? damp(pulled, reachable / free_.dist, 8, dt)
          : damp(pulled, 1, 4, dt);
      cam.copy(focus).addScaledVector(dir, -free_.dist * pulled);
      // Skim over hills and water instead of dipping below them.
      cam.y = Math.max(cam.y, skim(cam.x, cam.z));
      // From far off, look over a slope rather than straight into it.
      const ahead_ =
        free_.dist < 90
          ? 0
          : rise(cam.toArray(), dir.toArray(), Math.min(90, free_.dist * 0.5));
      risen = damp(risen, ahead_, ahead_ > risen ? 6 : 1.6, dt);
      cam.y += risen;
      // Rise over a roof rather than ending up in somebody's attic.
      const wall = insideBlock(cam.x, cam.y, cam.z, 0.9),
        over = wall ? wall.y + (roofs[wall.kind] || 9) + 1.4 - cam.y : 0;
      lifted = damp(lifted, over, over > lifted ? 9 : 2.5, dt);
      cam.y += lifted;
      if (lifted > 0.05) dir.copy(focus).sub(cam).normalize();
      close = free_.dist < 60;
      reach = clamp(free_.dist * 1.05, 26, 175);
    }
    if (drifting) {
      const [x, z, up] = drifting.at,
        [u, w, h] = drifting.look;
      cam.set(x, Math.max(0, height(x, z), drawnAt(x, z)) + up, z);
      focus.copy(cam);
      dir
        .set(u, Math.max(0, height(u, w)) + h, w)
        .sub(cam)
        .normalize();
      quietYaw = Math.atan2(-dir.x, -dir.z);
      close = true;
      reach = 60;
    }
    // An eye to the telescope, or to the viewfinder.
    const lens = world.scope || world.finder;
    if (world.scope) {
      const o = world.scope;
      if (!o.sky) cam.set(eyepiece[0], height(...eyepiece) + 1.46, eyepiece[1]);
      if (o.sky) {
        // On your back in the grass, with the whole sky to look at.
        people[visitorId].bones.Head.getWorldPosition(cam);
        cam.y = Math.max(cam.y, height(cam.x, cam.z)) + 0.22;
        if (self.at) o.lain = true;
        else if (o.lain) {
          world.scope = null;
          world.changed?.();
        }
      }
      if (o.track) {
        const to = scopeTarget(o.track);
        if (to) {
          const yaw = Math.atan2(-to.x, -to.z),
            e = o.fresh ? 1 : 1 - Math.exp(-dt * 3.4);
          o.yaw += turn(o.yaw, yaw) * e;
          o.pitch += (Math.asin(clamp(to.y, -1, 1)) - o.pitch) * e;
          o.fresh = false;
        }
      }
      facing(o.yaw, o.pitch);
      people[visitorId].root.visible = false;
    }
    camera.position.copy(cam);
    camera.fov = lens
      ? damp(camera.fov, lens.fov, 9, dt)
      : Math.abs(camera.fov - plainFov) < 0.2
        ? plainFov
        : damp(camera.fov, plainFov, 11, dt);

    camera.lookAt(vec.copy(cam).add(dir));
    camera.near = world.eye || chase.dist < 2 ? 0.08 : 0.2;
    // Keep the subject centered in the part of the view a card leaves free.
    const [ix, iy] = world.inset || [0, 0];
    shift.x = damp(shift.x, ix, 6, dt);
    shift.y = damp(shift.y, iy, 6, dt);
    if (Math.abs(shift.x) + Math.abs(shift.y) > 0.5)
      camera.setViewOffset(
        innerWidth,
        innerHeight,
        shift.x,
        shift.y,
        innerWidth,
        innerHeight,
      );
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    world.camera = roomKey
      ? [spots[roomKey][0], spots[roomKey][1]]
      : [focus.x, focus.z];
    // The shadow window sits ahead of the viewer, where they are looking.
    const ahead = vec.copy(focus);
    if (mine && !roomKey) ahead.addScaledVector(dir, 22).setY(focus.y);
    const heading = drifting ? quietYaw : world.heading();
    hearFrom(focus.x, focus.z, heading, roomKey);
    if (diving) camera.layers.disable(1);
    else camera.layers.enable(1);
    const minutes = s.time;
    weather.update(
      dt,
      t,
      s,
      camera,
      roomKey,
      renderer.domElement.height,
      sky.state.sun.y,
      night,
    );
    sky.update(minutes, t, ahead, reach);
    land.lake.visible = !diving;
    under.update(t, dt, diving, {
      camera,
      swimmer: diving ? diver.mouth : cam,
      night,
    });
    // Who is making music, if anyone.
    const film = roomKey === "cinema" && !!eventAt(minutes, "film"),
      tune = s.playing
        ? null
        : film
          ? ["film", 0.8]
          : roomKey
            ? null
            : onStage &&
                players.some(
                  (k) =>
                    !s.people[k].room &&
                    !s.people[k].moving &&
                    distance(s.people[k].pos, [bandstand.x, bandstand.z]) < 3,
                )
              ? ["band", 0.95, [bandstand.x, bandstand.z]]
              : eventAt(minutes, "bonfire")
                ? ["reel", 0.7, [bonfire.x + 6, bonfire.z]]
                : sounds.singing
                  ? ["birthday", 0.85, [longTable.x, longTable.z]]
                  : eventAt(minutes, "lights")
                    ? ["carol", 0.6, linden]
                    : null;
    // They clap at the end, and now and then between tunes.
    if (lately.stage && !onStage)
      cue("clap", bandstand.x, bandstand.z + 6, 1.4);
    if (onStage && !roomKey && tune && t - clapped > 64) {
      if (clapped) cue("clap", bandstand.x, bandstand.z + 6);
      clapped = t;
    }
    if (lately.film && !eventAt(minutes, "film") && roomKey === "cinema")
      cue("clap", 0, 0, 1.2);
    lately.stage = !!onStage;
    lately.film = film;
    lately.under ??= false;
    if (lately.under !== diving) {
      cue(diving ? "bubble" : "lift", cam.x, cam.z, 1.4);
      lately.under = diving;
    }
    if (t - heard > 0.12) {
      heard = t;
      listen({
        x: roomKey ? spots[roomKey][0] : focus.x,
        z: roomKey ? spots[roomKey][1] : focus.z,
        up: mine
          ? ["balloon", "cable", "ferrata", "canyon"].includes(self.room)
            ? cam.y
            : Math.max(0, height(focus.x, focus.z)) + 2
          : cam.y,
        room: roomKey,
        into:
          roomKey === "cave"
            ? Math.hypot(focus.x, focus.z - rooms.cave.d / 2)
            : 0,
        minute: minutes % 1440,
        tune,
        pyre: roomKey ? null : sounds.pyre,
        under: diving ? 1 : 0,
        sled: s.sled ? smooth[visitorId].speed : 0,
        boil: s.tea && s.tea.t < kettle ? s.tea.t / kettle : 0,
        breath: world.breathing,
        cows: props.herd
          .filter((h) => h.neck)
          .map((h) => [h.o.position.x, h.o.position.z]),
        spring: Math.max(
          0,
          1 - distance([focus.x, focus.z], spots.spring) / 18,
        ),
        sail:
          boat?.kind === "sailboat"
            ? craft.wind.k * (0.5 + Math.min(1, craft.way.speed * 0.25))
            : 0,
        rope: self.room === "cable" ? 1 : 0,
        aloft:
          self.room === "balloon" || self.room === "cable"
            ? cam.y - Math.max(0, height(cam.x, cam.z))
            : 0,
        heading,
        blaze: blaze(minutes % 1440) * (1 - Math.min(1, air.now.rain * 1.4)),
        rain: air.now.rain * (1 - air.now.snowing),
        winter: air.season.winter,
        storm: air.now.storm,
        hull: boat ? craft.way.speed : 0,
        music,
        ferry: ferry.now,

        beast: [wildlife.beasts[0].x, wildlife.beasts[0].z],
      });
    }
    // Branches between you and the camera thin out until you can see yourself.
    vec
      .copy(people[visitorId].root.position)
      .setY(
        people[visitorId].root.position.y +
          (self.at && self.pose === "sleep" ? 0.3 : 1.05),
      )
      .applyMatrix4(camera.matrixWorldInverse);
    gap.value.set(
      vec.x,
      vec.y,
      vec.z,
      damp(
        gap.value.w,
        mine && !world.eye && !roomKey && !diving && !lens ? 1 : 0,
        5,
        dt,
      ),
    );
    if (roomKey === "cave" && mine)
      roomScene.carry({
        torch: world.beam,
        helmet: s.helmet,
        hand: grasp,
        head: brow,
        dir: lit,
      });
    beam.intensity = !roomKey && s.inside && world.beam ? 25 + 95 * night : 0;
    if (beam.intensity) {
      beam.position.copy(grasp);
      beam.target.position.copy(grasp).addScaledVector(lit, 10);
    }
    renderer.toneMappingExposure = roomKey ? 0.9 : 0.82 + night * 0.75;

    if (roomScene)
      roomScene.update(
        world.eye || mine,
        camera,
        night,
        t,
        dt,
        mine ? self.pos : null,
        film,
      );
    else {
      land.update(t, camera, mine ? focus : close ? focus : cam, sky, close);
      town.update(minutes, night);
      props.update(t, night, focus, camera, {
        dt,
        visitor: s.inside ? self.at || self.pos : [1e5, 0],
        stir,
      });
      falls.update(
        t,
        dt,
        camera,
        {
          fog: scene.fog.color,
          sun: sky.sun.color,
          shine: sky.sun.intensity * (1 - night),
          night,
        },
        renderer.domElement.height,
      );
      hearth.update(t, minutes % 1440, camera, Math.min(1, air.now.rain * 1.4));
      wildlife.update(
        t,
        dt,
        minutes % 1440,
        night,
        focus,
        self.at || self.pos,
        s.inside && self.room !== "ferry",
      );
      night_.update(t, dt, {
        time: minutes,
        night,
        camera,
        heading: world.scope?.yaw ?? world.heading(),
        height: renderer.domElement.height,
        own: s.lanterns,
        stir,
      });
      wild.update(t, dt, {
        minute: minutes % 1440,
        focus,
        visitor: s.inside && self.room !== "ferry" ? self.at || self.pos : null,
        dog: s.dog?.with ? [dog.state.x, dog.state.z] : null,
        quick: smooth[visitorId].speed > 4,
        rain: air.now.rain,
        winter: air.season.winter,
      });
      bears.update(t, dt, {
        minute: minutes % 1440,
        focus,
        visitor: s.inside && !self.room ? self.at || self.pos : null,
        winter: air.season.winter,
      });
      critters.update(t, dt, {
        minute: minutes % 1440,
        focus,
        visitor: s.inside && !self.room ? self.at || self.pos : null,
        dog: s.dog?.with ? [dog.state.x, dog.state.z] : null,
        diver: diving ? diver.mouth : null,
        rain: air.now.rain,
        winter: air.season.winter,
        summer: air.season.summer + air.season.spring,
      });
      const done = heavens.update(t, dt, {
        time: minutes,
        over: s.sky,
        night,
        camera,
        sun: sky.state.light,
        tall: renderer.domElement.height,
        gazing: !!world.scope?.sky,
        dir,
        light: sky.sun,
        fog: scene.fog.color,
      });
      if (done.done) world.traced?.(done.done);
      retreats.update(t, dt, {
        s,
        camera,
        night,
        sun: sky.state.light,
        light: sky.sun,
        fog: scene.fog.color,
        winter: air.season.winter,
        me: people[visitorId].root.position,
        speed: smooth[visitorId].speed,
        diving,
        torch: vec.copy(diver.mouth).addScaledVector(dir, 1.9),
        soak,
      });
      if (retreats.canvasDone)
        world.painted?.(retreats.id, retreats.canvasDone);
      stir.update(dt, focus, scene.fog.color, renderer.domElement.height);
      sounds = pleasures.update(t, dt, {
        s,
        me: people[visitorId],
        focus,
        camera,
        night,
        speed: smooth[visitorId].speed,
      });
    }
    extras.update(t, dt, {
      time: minutes,
      me: self,
      inside: s.inside,
      stir,
      room: roomScene,
      warm: s.warm || 0,
      figure: people[visitorId],
      scoping: !!world.scope,
      catches: s.catches,
      photos: album.photos,
      bake: s.bake,
    });
    // ---------------------------------------------------------- markers
    const chosen = world.selected;
    ring.visible =
      chosen != null &&
      people[chosen]?.root.visible &&
      s.chat == null &&
      !s.people[chosen].at;
    if (ring.visible) {
      if (ring.parent !== active) active.add(ring);
      ring.position.copy(people[chosen].root.position);
      ring.position.y += 0.05;
      ring.scale.setScalar(1 + 0.05 * Math.sin(t * 3));
    }
    const route =
      s.inside && self.trip && (self.room || null) === roomKey
        ? [self.pos, ...(self.path || [])]
        : [];
    spotRing.visible = route.length > 1;
    let n = 0;
    if (route.length > 1) {
      if (crumbs.parent !== active) active.add(crumbs, spotRing);
      const y = (x, z) =>
        roomKey ? floorOf(roomKey, x, z) + 0.04 : footing(x, z) + 0.06;
      let carry = 0.8;
      for (let i = 1; i < route.length && n < 240; i++) {
        const [a, b] = [route[i - 1], route[i]],
          l = distance(a, b);
        for (; carry < l && n < 240; carry += 0.8) {
          const x = a[0] + ((b[0] - a[0]) * carry) / l,
            z = a[1] + ((b[1] - a[1]) * carry) / l;
          crumbs.setMatrixAt(n++, mat4.makeTranslation(x, y(x, z), z));
        }
        carry -= l;
      }
      const [ex, ez] = route.at(-1);
      spotRing.position.set(ex, y(ex, ez), ez);
      crumbs.instanceMatrix.needsUpdate = true;
    }
    crumbs.count = n;
    crumbs.visible = n > 0;

    // What walls hide, their labels should not give away. Checked a few times a second.
    if (t - looked > 0.25) {
      looked = t;
      hidden.clear();
      if (!roomKey) {
        for (const o of posts)
          if (o.d < 130 && screened(o, o.k)) hidden.add(o.k);
        people.forEach(
          (q, i) =>
            q.root.visible &&
            marks[i].d < 60 &&
            screened(vec.copy(q.root.position).setY(q.root.position.y + 1.5)) &&
            hidden.add(i),
        );
      }
    }
    const used = [];
    const W = innerWidth,
      H = innerHeight,
      tan = 2 * Math.tan((camera.fov * PI) / 360);
    people.forEach((q, i) => {
      const m = marks[i];
      m.el.hidden = true;
      m.on = false;
      if (!q.root.visible) return;
      const p = s.people[i],
        low = p.pose === "sleep",
        tall = low ? 0.35 : p.at && p.pose !== "run" ? 1.32 : q.tall;
      world.anchors[i].copy(q.root.position);
      vec.copy(q.root.position);
      vec.y += tall / 2;
      vec.project(camera);
      if (vec.z > 1 || Math.abs(vec.x) > 1.08 || Math.abs(vec.y) > 1.15) return;
      m.on = true;
      m.sx = ((vec.x + 1) * W) / 2;
      m.sy = ((1 - vec.y) * H) / 2;
      m.size = (H / (m.d * tan)) * (tall / 2);
      const saying = m.until > performance.now() && m.d < 45,
        label = saying ? m.name + ": " + m.said : m.name;
      if (label && m.el.textContent !== label) {
        m.el.textContent = label;
        m.el.classList.toggle("says", saying);
      }
      const wanted =
        saying ||
        chosen === i ||
        hover === i ||
        world.labels ||
        (i !== visitorId &&
          !world.calm &&
          !diving &&
          !lens &&
          (roomKey ? !mine || m.d < 5 : m.d < (mine ? 11 : 24)));
      if (
        !wanted ||
        s.chat === i ||
        (i === visitorId && !world.labels) ||
        (hidden.has(i) && chosen !== i)
      )
        return;
      vec.copy(q.root.position);
      vec.y += tall + 0.14;
      vec.project(camera);
      // Words keep clear of the edges of a narrow screen.
      const x = saying
        ? clamp(((vec.x + 1) * W) / 2, 138, W - 138)
        : ((vec.x + 1) * W) / 2;
      let y = ((1 - vec.y) * H) / 2;
      for (let k = 0; k < 4; k++)
        if (used.some(([u, w]) => Math.abs(x - u) < 66 && Math.abs(y - w) < 23))
          y -= 23;
      used.push([x, y]);
      m.el.hidden = false;
      m.el.classList.toggle("on", chosen === i || hover === i);
      place(m.el, x, y);
    });
    // Signposts fade in from a distance and clear off once you are among the houses.
    const show =
      !roomKey &&
      world.posts !== false &&
      s.chat == null &&
      !world.calm &&
      !diving &&
      !lens;
    const ranked = show
      ? posts
          .map(
            (o) => (
              (o.d = Math.hypot(o.x - cam.x, o.y - cam.y, o.z - cam.z)),
              o
            ),
          )
          .sort((a, b) => a.d - b.d)
      : posts;
    const boxes = [];
    for (const o of ranked) {
      o.el.hidden = true;
      if (
        !show ||
        o.d < (mine ? 22 : 16) ||
        o.d > (o.k === "summit" ? 700 : mine ? 95 : 330)
      )
        continue;
      vec.set(o.x, o.y, o.z).project(camera);
      if (
        vec.z > 1 ||
        Math.abs(vec.x) > 1 ||
        vec.y > 0.93 ||
        vec.y < -0.95 ||
        hidden.has(o.k)
      )
        continue;
      const x = ((vec.x + 1) * W) / 2,
        y = ((1 - vec.y) * H) / 2;
      // Leave the bars, the map and any open card alone.
      const l = x - o.wide / 2,
        r = x + o.wide / 2;
      if (
        y < 96 ||
        (l < 275 && y > H - 225 && W > 760) ||
        r > W - (world.inset?.[0] ? world.inset[0] * 2 + 10 : 0) ||
        l < 0 ||
        y > H - (W > 760 ? 70 : 90)
      )
        continue;
      if (
        boxes.some(
          ([u, w, l]) =>
            Math.abs(x - u) < (o.wide + l) / 2 + 6 && Math.abs(y - w) < 32,
        )
      )
        continue;
      boxes.push([x, y, o.wide]);
      o.el.hidden = false;
      place(o.el, x, y);
    }
    const fresh = pace();
    renderer.shadowMap.needsUpdate = fresh || !!roomScene;
    // Only wet ground gives a picture back.
    mirrored.update(
      camera,
      !roomScene && !diving && close && air.wetK.value > 0.06,
    );
    settle();
    if (!roomScene) hush();
    renderer.render(active, camera);
    unhush();
    // Trade sharpness for smoothness on slower machines.
    if (dt < 0.1) {
      clockwork.slow = clockwork.slow * 0.97 + dt * 0.03;
      if (++clockwork.frames > 150 && !world.still) {
        clockwork.frames = 0;
        if (clockwork.slow > 0.024 && ratio > 1)
          ratio = Math.max(1, ratio - 0.25);
        else if (clockwork.slow > 0.034 && ratio > 0.8)
          ratio = Math.max(0.8, ratio - 0.1);
        else return;
        renderer.setPixelRatio(ratio);
        resize();
      }
    }
  }
  world.debug = {
    renderer,
    scene,
    camera,
    goal,
    wildlife,
    stir,
    craft,
    ferry,
    played,
    free: free_,
    chase,
    step,
    sky,
    weather,
    air,
    dog,
    wild,
    night: night_,
    swimmer,
    extras,
    people,
    clockwork,
    roomView,
    quiet,
  };
  renderer.compile(scene, camera);
  progress(1, "");
  requestAnimationFrame(frame);
}
