// Biscuit, the Hubers' beagle. Left alone he keeps the farmyard company. Ask him
// along and he trots after you, swims behind the boat, and sleeps by the fire.
import * as T from "three";
import { makeBeast } from "./beast.js";
import { footing, free, pierAt } from "./map.js";
import { campfire } from "./town.js";
import { height } from "./terrain.js";
import { landfall } from "./water.js";
import { pathIn, indoors } from "./rooms.js";
import { cue } from "./sound.js";
export const kennel = [118.6, -21];
const turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)),
  damp = T.MathUtils.damp,
  far = (x, z, [u, w]) => Math.hypot(x - u, z - w);
export function makeDog(scene, stir) {
  const d = {
    x: kennel[0],
    z: kennel[1],
    y: 0,
    vy: 0,
    a: 1.1,
    speed: 0,
    mode: "home",
    wet: 0,
    shake: 0,
    still: 0,
    swims: false,
  };
  let beast = null,
    crumbs = [],
    route = null,
    seen = false,
    steps = 0,
    was = null,
    bark = 0,
    stroll = null;
  const ready = makeBeast("Dog_Beagle_01", "beagle_").then((o) => {
    beast = o;
    scene.add(o.root);
  });
  const wetAt = (x, z) => !pierAt(x, z, -0.4) && height(x, z) < -0.2;
  return {
    ready,
    state: d,
    get root() {
      return beast?.root;
    },
    // Close enough to call.
    near: (p) => !p.room && far(d.x, d.z, p.pos) < 4.5,
    update(dt, t, s, me) {
      if (!beast) return;
      const with_ = !!s.dog?.with && s.inside,
        inRoom = indoors(me),
        // Where the visitor is, or the last place he saw them.
        at =
          me.room === "lake" || me.room === "swim" || !me.room ? me.pos : null,
        boating = me.room === "lake" || me.room === "swim";
      if (was !== null && was !== with_) {
        route = null;
        crumbs = [];
        if (with_) {
          bark = 0.3;
          if (far(d.x, d.z, me.pos) > 60 && at) seen = false;
        } else if (!s.dog?.with)
          route = pathIn(null, [d.x, d.z], kennel).map((p) => p.slice(0, 2));
      }
      was = with_;
      if (!with_ && !s.dog?.with && !route && !seen) {
        seen = true;
        [d.x, d.z] = kennel;
        d.y = height(...kennel);
      }
      if (bark > 0 && (bark -= dt) <= 0) cue("bark", d.x, d.z, 0.8);
      if (at) {
        const last = crumbs.at(-1);
        if (!last || far(...last, at) > 0.6) crumbs.push(at.slice());
        if (crumbs.length > 260) crumbs.shift();
      }
      let goal = null,
        pace = 0,
        face = null,
        rest = null;
      if (with_) {
        // After a long jump, turn up nearby rather than running across the valley.
        if (at && (!seen || far(d.x, d.z, at) > 75) && !boating) {
          const back = [
            at[0] - Math.sin(me.angle) * 3,
            at[1] - Math.cos(me.angle) * 3,
          ];
          [d.x, d.z] = wetAt(...back) ? at : back;
          d.y = footing(d.x, d.z);
          crumbs = [at.slice()];
          seen = true;
        }
        const to = at || crumbs.at(-1) || [d.x, d.z],
          gap = far(d.x, d.z, to),
          byFire = me.at && !me.room && far(campfire.x, campfire.z, me.pos) < 4;
        if (boating) {
          const shoreward = landfall([d.x, d.z], (p) => !wetAt(...p)),
            deep = far(...(landfall(to, (p) => !wetAt(...p)) || [1e4, 0]), to);
          // He gives up a little way out, and waits on the shingle.
          const quit = d.quit ? deep > 9 : deep > 34 || to[0] > 100;
          d.quit = quit;
          if (!quit) {
            if (gap > (me.room === "lake" ? 3.4 : 1.7))
              [goal, pace] = [to, gap > 9 ? 2.1 : 1.5];
          } else if (d.swims) {
            const land = d.land || shoreward;
            goal = land || kennel;
            pace = 1.6;
          } else {
            face = to;
            d.still += dt;
          }
        } else {
          d.quit = false;
          // Follow the same path the visitor took.
          while (
            crumbs.length > 1 &&
            (far(d.x, d.z, crumbs[0]) < 0.8 ||
              far(d.x, d.z, crumbs[1]) < far(...crumbs[0], crumbs[1]))
          )
            crumbs.shift();
          const heel = me.at ? 1.15 : 1.7;
          // Where there is room he trots at your side, a little ahead.
          const beside = [1.05, 0.5].map((k) => [
              to[0] - Math.cos(me.angle) * k + Math.sin(me.angle) * k * 1.1,
              to[1] + Math.sin(me.angle) * k + Math.cos(me.angle) * k * 1.1,
            ]),
            spot = beside[0],
            room =
              at &&
              !me.at &&
              gap < 6 &&
              beside.every(
                (c) =>
                  free(c, -0.1) &&
                  Math.abs(footing(...c) - footing(...to)) < 0.7,
              );
          if (room) {
            const off = far(d.x, d.z, spot);
            if (off > (d.speed > 0.25 ? 0.2 : 1.2)) {
              goal = spot;
              pace = Math.min(7, 0.7 + off * 2.6);
            } else face = to;
          } else if (gap > heel + (d.speed > 0.2 ? 0 : 0.7)) {
            goal = crumbs.length > 1 && gap > 2.2 ? crumbs[0] : to;
            pace = Math.min(6.4, Math.max(1.1, (gap - heel * 0.6) * 1.35));
          } else {
            face = byFire ? [campfire.x, campfire.z] : to;
          }
        }
        rest = me.at || inRoom ? "lie" : "sit";
      } else if (route?.length) {
        goal = route[0];
        pace = 3.6;
        if (far(d.x, d.z, goal) < 0.7) {
          route.shift();
          if (!route.length) route = null;
        }
      } else if (seen) {
        // At home he potters about the yard between naps.
        const turn = Math.floor(t / 26);
        if (stroll?.turn !== turn)
          stroll = {
            turn,
            nap: turn % 3 !== 1,
            at: [
              kennel[0] + Math.sin(turn * 2.4) * 3.2,
              kennel[1] + Math.cos(turn * 2.4) * 2.4,
            ],
          };
        if (!stroll.nap && far(d.x, d.z, stroll.at) > 0.5)
          [goal, pace] = [stroll.at, 0.9];
        rest = turn % 3 === 0 ? "lie" : "sit";
        if (at && s.inside && far(d.x, d.z, at) < 6) {
          face = at;
          rest = "sit";
        }
      }
      d.speed = damp(d.speed, goal ? pace : 0, goal ? 4 : 7, dt);
      if (goal && d.speed > 0.05) {
        const way = Math.atan2(goal[0] - d.x, goal[1] - d.z);
        d.a += turnTo(d.a, way) * (1 - Math.exp(-dt * 8));
        const step = Math.min(d.speed * dt, far(d.x, d.z, goal));
        d.x += Math.sin(way) * step;
        d.z += Math.cos(way) * step;
        d.still = 0;
      } else {
        d.still += dt;
        if (face && d.still < 2.4)
          d.a +=
            turnTo(d.a, Math.atan2(face[0] - d.x, face[1] - d.z)) *
            (1 - Math.exp(-dt * 3));
      }
      // On land, on a pier, in the air above the water, or in it.
      const wet = wetAt(d.x, d.z),
        floor = wet ? -0.2 * beast.tall - 0.02 : footing(d.x, d.z);
      if (!wet) d.land = [d.x, d.z];
      if (d.y > floor + 0.25) {
        d.vy -= 9.8 * dt;
        d.y += d.vy * dt;
        if (d.y <= floor) {
          d.y = floor;
          if (wet) stir.splash(d.x, d.z, 1.1);
        }
      } else {
        d.vy = 0;
        d.y = damp(d.y, floor, 14, dt);
      }
      if (wet && !d.swims && d.y < 0.05) stir.splash(d.x, d.z, 0.45);
      if (!wet && d.swims) d.wet = 2.6;
      d.swims = wet && d.y < 0.1;
      if (d.swims)
        stir.hull("dog", d.x, d.z, d.a, 0.55, 0.26, 0.035, 0.35 * d.speed);
      // A good shake once he is out.
      if (d.wet > 0) {
        d.wet -= dt;
        d.shake = d.wet < 1.6 && d.wet > 0.5 ? 1 : 0;
        if (d.shake && !d.shook) cue("shake", d.x, d.z);
        d.shook = d.shake;
        if (d.shake && Math.random() < dt * 90) {
          const k = Math.random() * 6.28;
          stir.drop(
            d.x,
            d.y + 0.3,
            d.z,
            Math.sin(k) * 1.6,
            0.6 + Math.random(),
            Math.cos(k) * 1.6,
            0.007 + Math.random() * 0.006,
          );
        }
      } else d.shake = 0;
      beast.root.visible = Math.hypot(d.x - 0, d.z) < 900;
      beast.root.position.set(d.x, d.y, d.z);
      beast.root.rotation.y = d.a;
      const settled =
          !d.swims && d.still > (rest === "lie" ? 4 : 2) && !d.shake,
        down = settled && (rest === "lie" || d.still > 22),
        asleep = down && d.still > 16,
        greet = at && far(d.x, d.z, at) < 5 && !asleep,
        glance = greet
          ? turnTo(d.a, Math.atan2(at[0] - d.x, at[1] - d.z))
          : Math.sin(t * 0.35) * 0.4;
      beast.pose(dt, t, {
        speed: d.swims ? 0 : d.speed,
        swim: d.swims ? 1 : 0,
        sit: settled && !down ? 1 : 0,
        lie: down ? 1 : 0,
        nod: asleep ? 0.55 : greet && d.speed < 0.2 ? -0.22 : 0,
        look: d.speed > 0.3 || asleep ? 0 : Math.abs(glance) < 1.6 ? glance : 0,
        wag: asleep ? 0 : greet ? 1 : 0.25,
        shake: d.shake ? 1 : 0,
      });
      if (beast.steps !== steps) {
        steps = beast.steps;
        cue("paw", d.x, d.z, Math.min(1, 0.4 + d.speed * 0.15));
      }
    },
  };
}
