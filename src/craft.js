// Kayaks and rowboats: how they look, how they handle, and how you hold on.
import { crewed } from "./crowd.js";
import { glimpse } from "./sight.js";
import * as T from "three";
import { Kit } from "./kit.js";
import { fleet, afloat, hull, clearance } from "./water.js";
import { paint } from "./assets.js";
import { toDeck, toWorld } from "./crossing.js";
import { visitorId, pierAt } from "./map.js";
import { cue } from "./sound.js";
const PI = Math.PI,
  damp = T.MathUtils.damp;
// Sweep a cross-section from stern to bow. `ring` gives [x, y] for u in 0–1.
export function loft(length, rows, cols, ring, skip = () => false) {
  const pos = [],
    uv = [],
    idx = [];
  for (let i = 0; i <= rows; i++)
    for (let j = 0; j <= cols; j++) {
      const t = i / rows,
        [x, y] = ring(t, j / cols);
      pos.push(x, y, (t - 0.5) * length);
      uv.push(t * length, j / cols);
      if (i && j && !skip((t - 0.5 / rows - 0.5) * length, (j - 0.5) / cols)) {
        const c = i * (cols + 1) + j,
          d = c - cols - 1;
        idx.push(d - 1, c - 1, c, d - 1, c, d);
      }
    }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
function kayak(kit, color) {
  const L = 4.3,
    beam = (t) => 0.33 * Math.pow(Math.max(0, Math.sin(PI * t)), 0.7),
    rise = (t) => 0.2 * Math.pow(Math.abs(t * 2 - 1), 3);
  // Hull below, deck above, with a gap in the deck to sit in.
  kit.add(
    "shell",
    loft(
      L,
      40,
      28,
      (t, u) => {
        const a = u * 2 * PI,
          s = Math.sin(a),
          low = s < 0;
        return [
          -Math.cos(a) * beam(t),
          0.17 + rise(t) + s * (low ? 0.27 : 0.11) * Math.sqrt(beam(t) / 0.33),
        ];
      },
      (z, u) => z > -0.52 && z < 0.5 && u > 0.09 && u < 0.41,
    ),
    0,
    0,
    0,
    0,
    0,
    0,
    color,
  );
  const rim = new T.TorusGeometry(0.27, 0.022, 8, 36).rotateX(PI / 2);
  rim.scale(1, 1, 1.95);
  kit.add("shell", rim, 0, 0.275, -0.01, 0, 0, 0, 0x22282b);
  kit.box("shell", 0.5, 0.02, 1.15, 0, 0.05, 0, 0x2b3134);
  kit.box("shell", 0.36, 0.26, 0.05, 0, 0.24, -0.36, 0x22282b, -0.2);
  for (const z of [1, 1.25, -1])
    kit.box("shell", 0.4, 0.012, 0.02, 0, 0.3, z, 0x22282b);
}
// A clinker-built open boat. Those lying at anchor are longer, and have a floor
// from end to end, high enough that the lake stays outside when they roll.
export const moorage = (l) => ({
  L: l,
  wide: (0.72 * l) / 3.8,
  outer: "hull",
  floor: { y: 0.1, short: 0.06 },
});
// From stern to bow: how wide the hull is, and how far its rim sweeps up.
const swell = (t) =>
    Math.pow(Math.max(0, Math.sin(Math.min(1, t * 0.86 + 0.16) * PI)), 0.62),
  lift = (t) => 0.18 * Math.pow(Math.abs(t - 0.42) * 1.7, 2.2);
// Half the width between the planks at the height of the floor.
export function inside(t, wide, y) {
  const down = (0.5 + lift(t) - y - Math.max(0, lift(t) - 0.16)) / 0.61,
    s = Math.min(1, down ** (1 / 0.7));
  return Math.sqrt(1 - s * s) * Math.max(0, wide * swell(t) - 0.03);
}
export function rowboat(
  kit,
  {
    L = 4.2,
    wide = 0.74,
    outer = "shell",
    paint = 0xe9e2d2,
    floor = { y: 0.065, short: 0.06 },
  } = {},
) {
  const beam = (t) => wide * swell(t);
  const skin = (inset) => (t, u) => {
    const q = u * PI;
    return [
      -Math.cos(q) * (beam(t) - inset),
      0.5 + lift(t) - Math.pow(Math.sin(q), 0.7) * (0.64 - inset),
    ];
  };
  kit.add(outer, loft(L, 16, 16, skin(0)), 0, 0, 0, 0, 0, 0, paint);
  kit.add("hull", loft(L, 16, 16, skin(0.03)), 0, 0, 0, 0, 0, 0, 0xb98a5e);
  // Boards over the bilge, and a transom across the stern.
  kit.add(
    "timber",
    loft(L - floor.short, 14, 2, (t, u) => {
      const at = floor.short / 2 / L + t * (1 - floor.short / L);
      return [
        (u - 0.5) * 2 * inside(at, wide, floor.y),
        floor.y + Math.max(0, lift(at) - 0.16),
      ];
    }),
    0,
    0,
    0,
    0,
    0,
    0,
    0x9c7048,
  );
  const stern = new T.Shape(
    Array.from({ length: 17 }, (_, i) => new T.Vector2(...skin(0)(0, i / 16))),
  );
  for (const [z, c] of [
    [-L / 2, paint],
    [-L / 2 + 0.03, 0xb98a5e],
  ])
    kit.add(outer, new T.ShapeGeometry(stern), 0, 0, z, 0, 0, 0, c);
  for (const s of [-1, 1]) {
    const pts = Array.from({ length: 17 }, (_, i) => {
      const t = i / 16;
      return new T.Vector3(s * beam(t), 0.5 + lift(t), (t - 0.5) * L);
    });
    kit.add(
      "timber",
      new T.TubeGeometry(new T.CatmullRomCurve3(pts), 24, 0.028, 6),
      0,
      0,
      0,
      0,
      0,
      0,
      0x8a5a36,
    );
    kit.pole("metal", 0.018, 0.14, s * (wide + 0.02), 0.56, -0.3, 0x3a4044);
  }

  // Benches, cut to fit between the sides.
  const benches =
    L === 4.2
      ? [
          [0.18, 1.32],
          [-1.25, 0.98],
          [1.3, 0.72],
        ]
      : [0.08, -0.29, 0.3].map((k) => [k * L, 1.86 * beam(k + 0.5 - 0.02)]);
  for (const [z, w] of benches)
    kit.box("timber", w, 0.05, 0.3, 0, 0.33, z, 0xc59a6f);
}
function paddle(kit) {
  kit.pole("shell", 0.016, 2.1, 0, 0, 0, 0x2b3134, 0, PI / 2);
  for (const s of [-1, 1])
    kit.box("shell", 0.42, 0.17, 0.018, s * 1.08, 0, 0, 0xe0a21b);
}
// Origin at the oarlock, blade outward along +x.
function oar(kit) {
  kit.pole("timber", 0.024, 2.5, 0.55, 0, 0, 0xd2a878, 0, PI / 2);
  kit.box("timber", 0.62, 0.15, 0.022, 1.95, 0, 0, 0xd2a878);
}
// A little lugsail dinghy: the rowboat's hull with a deck, a mast and a rudder.
function dinghy(kit, look) {
  rowboat(kit, look);
  // The foredeck follows the sides in to the bow.
  const from = 0.77;
  kit.add(
    "timber",
    loft(4.2 * (1 - from), 10, 2, (t, u) => {
      const at = from + t * (1 - from);
      return [(u - 0.5) * 1.96 * 0.74 * swell(at), 0.49 + lift(at)];
    }),
    0,
    0,
    2.1 * from,
    0,
    0,
    0,
    0xb98a5e,
  );
  kit.pole("timber", 0.045, 4.7, 0, 2.7, 0.95, 0xd2a878, 0, 0, 0.026, 12);
  kit.box("shell", 0.03, 0.62, 0.3, 0, 0.12, -2.2, 0x8a5a36);
  for (const s of [-1, 1])
    kit.add(
      "metal",
      new T.TubeGeometry(
        new T.LineCurve3(
          new T.Vector3(0, 4.5, 0.95),
          new T.Vector3(s * 0.72, 0.56, 0.72),
        ),
        1,
        0.006,
        4,
      ),
      0,
      0,
      0,
      0,
      0,
      0,
      0x8c8c8c,
    );
}
// Mast at the origin, sail streaming aft along -z, bellied by `belly`.
function sailcloth() {
  const n = 16,
    m = 18,
    g = new T.PlaneGeometry(1, 1, n, m),
    p = g.attributes.position,
    rest = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    rest[i * 2] = p.getX(i) + 0.5;
    rest[i * 2 + 1] = p.getY(i) + 0.5;
  }
  return {
    g,
    shape(belly, flap, t) {
      for (let i = 0; i < p.count; i++) {
        const u = rest[i * 2],
          v = rest[i * 2 + 1],
          foot = 2.45,
          chord = foot * (1 - v * 0.8),
          full =
            Math.sin(PI * Math.pow(u, 0.7)) *
            (0.35 + 0.65 * Math.sin(PI * (0.15 + v * 0.75)));
        p.setXYZ(
          i,
          belly * full * 0.42 +
            flap * u * Math.sin(t * 17 + u * 7 + v * 4) * 0.16,
          0.95 + v * 3.35 + u * (1 - v) * 0.12,
          -u * chord,
        );
      }
      p.needsUpdate = true;
      g.computeVertexNormals();
    },
  };
}
const canvas = () =>
  paint(256, 256, (g) => {
    g.fillStyle = "#b5553c";
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 256; i += 26) {
      g.fillStyle = "rgba(60,20,12,.35)";
      g.fillRect(i, 0, 1.5, 256);
      g.fillStyle = "rgba(255,220,190,.08)";
      g.fillRect(i + 2, 0, 12, 256);
    }
    for (const y of [60, 100]) {
      g.fillStyle = "rgba(60,20,12,.4)";
      g.fillRect(0, y, 256, 2);
    }
  });
export function makeCraft(scene, materials, stir) {
  const mats = {
    ...materials,
    shell: new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.42,
      side: T.DoubleSide,
    }),
  };
  const made = (draw, ...rest) => {
    const kit = new Kit();
    draw(kit, ...rest);
    return kit.build(mats);
  };
  const build = (f) => {
    const root = new T.Group(),
      tilt = new T.Group();
    tilt.add(
      f.kind === "kayak"
        ? made(kayak, f.color)
        : made(f.kind === "sailboat" ? dinghy : rowboat, { paint: f.color }),
    );
    root.add(tilt);
    const blades = [];
    let rig = null;
    if (f.kind === "kayak") {
      const p = new T.Group();
      p.add(made(paddle));
      tilt.add(p);
      blades.push(p);
    } else if (f.kind === "sailboat") {
      const boom = new T.Group(),
        cloth = sailcloth(),
        tiller = new T.Group(),
        flag = new T.Mesh(
          new T.PlaneGeometry(0.42, 0.1).translate(0.21, 0, 0).rotateY(PI / 2),
          new T.MeshBasicMaterial({ color: 0xe0b03a, side: T.DoubleSide }),
        ),
        sail = new T.Mesh(
          cloth.g,
          new T.MeshStandardMaterial({
            map: typeof document === "undefined" ? null : canvas(),
            roughness: 0.9,
            side: T.DoubleSide,
            emissive: 0x3a150c,
          }),
        ),
        spar = new Kit(),
        stick = new Kit();
      spar.place(0, 0, 0);
      spar.pole("timber", 0.026, 2.55, 0, 0.93, -1.24, 0xd2a878, PI / 2);
      stick.place(0, 0, 0);
      stick.pole("timber", 0.018, 0.95, 0, 0, 0.45, 0xd2a878, PI / 2);
      sail.castShadow = true;
      sail.frustumCulled = false;
      boom.add(spar.build(mats), sail);
      boom.position.set(0, 0, 0.95);
      tiller.add(stick.build(mats));
      tiller.position.set(0, 0.6, -2.16);
      flag.position.set(0, 5.12, 0.95);
      tilt.add(boom, tiller, flag);
      rig = { boom, cloth, tiller, flag };
      cloth.shape(0.2, 0.2, 0);
    } else
      for (const s of [-1, 1]) {
        const o = new T.Group();
        o.add(made(oar));
        o.position.set(s * 0.76, 0.62, -0.3);
        o.rotation.order = "YZX";
        tilt.add(o);
        blades.push(o);
      }
    scene.add(root);
    return {
      root,
      tilt,
      blades,
      rig,
      kind: f.kind,
      x: f.x,
      z: f.z,
      a: f.a,
      // Rocking from side to side, like a pendulum somebody pushed.
      roll: 0,
      rocking: 0,
      wet: [false, false],
      drip: [0, 0],
    };
  };
  const list = fleet.map(build);
  // Four more kayaks that only come out on race day.
  const racers = [0xd2502f, 0x2f7f9c, 0xe5b32f, 0x4f8a4a].map((color) => {
    const c = build({ kind: "kayak", color, x: 0, z: 0, a: 0 });
    c.root.visible = false;
    c.way = { phase: Math.random() * 6, effort: 1 };
    return c;
  });
  // How the visitor's boat is moving right now.
  const way = { speed: 0, spin: 0, phase: 0, effort: 0, knock: 0, helm: 0 };
  // Where the wind blows to, and how hard. Set once a frame.
  const wind = { a: 0, k: 0.5 };
  const hands = [new T.Vector3(), new T.Vector3()],
    feet = [new T.Vector3(), new T.Vector3()],
    elbows = new T.Vector3(),
    knees = new T.Vector3(),
    ahead = new T.Vector3();
  const tip = new T.Vector3();
  let mine = null,
    settled = false;
  // Somebody steps in or out, or the hull meets something solid.
  function jolt(c, force, solid) {
    c.rocking += (Math.random() < 0.5 ? -1 : 1) * force;
    stir.touch(c.x, c.z, 0.7, -0.05 * force, 0.1);
    for (const s of [-1, 1])
      stir.touch(
        c.x + Math.cos(c.a) * s * 0.75,
        c.z - Math.sin(c.a) * s * 0.75,
        0.25,
        0.05 * force,
        0.12,
      );
    if (solid) cue("bump", c.x, c.z, Math.min(1, force));
  }
  // Blades dip, press puddles into the water, and drip on the way back.
  function stroke(c, j, x, dt) {
    c.blades[c.kind === "kayak" ? 0 : j].localToWorld(tip.set(x, 0, 0));
    const wet = tip.y < 0.05,
      e = way.effort;
    if (wet && !c.wet[j] && e > 0.15) {
      stir.splash(tip.x, tip.z, 0.2 + 0.28 * e, {
        vx: Math.sin(c.a) * way.speed * 0.4,
        vz: Math.cos(c.a) * way.speed * 0.4,
        quiet: true,
      });
      cue("dip", tip.x, tip.z, 0.5 + 0.5 * e);
      if (c.kind !== "kayak") cue("oarlock", c.x, c.z, e);
    }
    if (!wet && c.wet[j]) {
      c.drip[j] = 1.1;
      if (e > 0.15) {
        // Water flung off the blade as it leaves.
        const back = -Math.sign(way.speed || 1);
        for (let i = 0; i < 26; i++)
          stir.drop(
            tip.x + (Math.random() - 0.5) * 0.3,
            0.04,
            tip.z + (Math.random() - 0.5) * 0.3,
            Math.sin(c.a) * back * Math.random() * 0.7,
            0.7 + Math.random() * 1.5,
            Math.cos(c.a) * back * Math.random() * 0.7,
            0.008 + Math.random() * 0.01,
          );
        cue("lift", tip.x, tip.z, e);
      }
    }
    if (wet && e > 0.05)
      stir.touch(tip.x, tip.z, 0.19, -0.42 * e * dt, 2.6 * e * dt);
    c.drip[j] = Math.max(0, c.drip[j] - dt);
    if (!wet && Math.random() < c.drip[j] * dt * 26) {
      stir.drop(
        tip.x + (Math.random() - 0.5) * 0.4,
        tip.y - 0.05,
        tip.z + (Math.random() - 0.5) * 0.12,
        0,
        0,
        0,
        0.012,
      );
      if (Math.random() < 0.3) cue("drip", tip.x, tip.z);
    }
    c.wet[j] = wet;
  }

  return {
    way,
    wind,
    list,
    racers,
    // One competitor's boat. `rate` is how hard they are paddling.
    race(k, at, rate, dt, t) {
      const c = racers[k];
      c.root.visible = !!at;
      if (!at) return (c.x = null);
      const near = c.x != null && Math.hypot(at[0] - c.x, at[1] - c.z) < 8,
        e = near ? 1 - Math.exp(-dt * 5) : 1;
      c.x = near ? c.x + (at[0] - c.x) * e : at[0];
      c.z = near ? c.z + (at[1] - c.z) * e : at[1];
      c.a += Math.atan2(Math.sin(at[2] - c.a), Math.cos(at[2] - c.a)) * e;
      const w = c.way;
      w.effort = damp(w.effort, rate, 3, dt);
      const before = Math.sin(w.phase);
      w.phase += dt * 5.1 * w.effort;
      const beat = Math.sin(w.phase);
      c.root.position.set(c.x, Math.sin(t * 1.3 + k) * 0.02, c.z);
      c.root.rotation.y = c.a;
      c.tilt.rotation.z = beat * 0.035 * w.effort;
      c.blades[0].position.set(0, 0.6 - Math.abs(beat) * 0.09 * w.effort, 0.34);
      c.blades[0].rotation.set(
        0,
        Math.cos(w.phase) * 0.42 * w.effort,
        beat * 0.56 * w.effort,
        "YXZ",
      );
      if (w.effort > 0.3) {
        stir.hull("race" + k, c.x, c.z, c.a, 4, 0.55, 0.15, 0.22);
        if (Math.sign(before) !== Math.sign(beat)) {
          const s = Math.sign(beat);
          const x = c.x - Math.cos(c.a) * s * 0.95 + Math.sin(c.a) * 0.5,
            z = c.z + Math.sin(c.a) * s * 0.95 + Math.cos(c.a) * 0.5;
          if (stir.covers(x, z)) stir.splash(x, z, 0.26, { quiet: true });
          cue("dip", x, z, 0.7);
        }
      }
      return c;
    },
    // Glide, drag and steering. Returns true while the boat is under way.
    drive(p, kind, input, dt, fast, ferry, others = []) {
      const [x, z] = input || [0, 0],
        light = kind === "kayak";
      if (kind === "sailboat") {
        // `off` is how far the bow points from straight into the wind.
        const off = Math.abs(
            Math.atan2(
              Math.sin(p.angle - wind.a - PI),
              Math.cos(p.angle - wind.a - PI),
            ),
          ),
          // Nothing dead ahead, most with the wind on the beam or quarter.
          pull =
            T.MathUtils.smoothstep(off, 0.55, 1.05) *
            (1 - 0.32 * T.MathUtils.smoothstep(off, 2.1, 3.1)),
          top =
            (1.5 + wind.k * 3.4) *
            pull *
            (fast ? 1.15 : 1) *
            (z > 0 ? 0.12 : 1);
        way.drawing = pull;
        way.eased = z > 0;
        way.speed = damp(way.speed, top, top > way.speed ? 0.42 : 0.3, dt);
        // A stroke or two with the paddle gets you out of irons.
        if (z < 0 && pull < 0.25)
          way.speed = Math.max(way.speed, damp(way.speed, 0.55, 1.2, dt));
        way.helm = damp(way.helm, x, 5, dt);
        way.spin = damp(
          way.spin,
          -way.helm * (0.22 + Math.min(0.62, way.speed * 0.3)),
          2.6,
          dt,
        );
        way.effort = way.lean = 0;
      } else {
        // The boat surges on each pull and glides between them.
        const pulling = light
            ? Math.abs(Math.sin(way.phase)) * 1.571
            : Math.max(0, Math.sin(way.phase)) * PI,
          surge = 1 + (pulling - 1) * 0.7 * way.effort;
        way.speed +=
          -z *
          surge *
          (light ? 1.5 : 1.05) *
          (fast ? 1.6 : 1) *
          dt *
          (z > 0 ? 0.6 : 1);
        way.speed *= Math.exp(-dt * (z ? 0.5 : 0.32));
        way.spin -= x * (light ? 1.5 : 0.95) * dt;
        way.spin *= Math.exp(-dt * 1.7);
        way.effort = damp(way.effort, input ? 1 : 0, 4, dt);
        way.lean = damp(way.lean || 0, -x, 3, dt);
        way.phase +=
          dt *
          way.effort *
          (light ? 4.2 : 2.7) *
          (fast ? 1.3 : 1) *
          (z > 0 ? -1 : 1);
      }

      // Other boats are solid from bow to stern, and so is this one. Easing
      // away from one is always allowed.
      const gap = (at, a) => clearance(hull(kind, ...at, a), others),
        fits = (at, a) => {
          const g = gap(at, a);
          return g > 0.04 || g >= gap(p.pos, p.angle);
        };
      if (fits(p.pos, p.angle + way.spin * dt)) p.angle += way.spin * dt;
      else way.spin *= -0.25;
      const next = [
        p.pos[0] + Math.sin(p.angle) * way.speed * dt,
        p.pos[1] + Math.cos(p.angle) * way.speed * dt,
      ];
      // Nor may the leading end slide under a pier.
      const lead = 1.9 * Math.sign(way.speed),
        tip = [
          next[0] + Math.sin(p.angle) * lead,
          next[1] + Math.cos(p.angle) * lead,
        ];
      if (fits(next, p.angle) && afloat(next) && !pierAt(...tip, -0.2))
        p.pos = next;
      else {
        if (Math.abs(way.speed) > 0.35) way.knock = Math.abs(way.speed);
        way.speed *= -0.25;
      }
      // The ferry has right of way and shoulders small boats aside.
      const [u, w] = toDeck(ferry, p.pos);
      if (Math.abs(u) < 3.7 && Math.abs(w) < 10.4) {
        const aside = toWorld(ferry, [Math.sign(u || 1) * 3.75, w]);
        if (afloat(aside)) p.pos = aside;
      }
      return !!input || Math.abs(way.speed) > 0.04 || Math.abs(way.spin) > 0.02;
    },
    update(s, dt, t, ferry) {
      const me = s.people[visitorId],
        riding = me.room === "lake" ? me.craft : null;
      if (riding !== mine) {
        // Not when the page opens with you already out there.
        if (settled)
          for (const k of [mine, riding]) {
            if (k == null) continue;
            jolt(list[k], 0.9, true);
            stir.splash(list[k].x, list[k].z, 0.25);
          }
        mine = riding;

        Object.assign(way, { speed: 0, spin: 0, effort: 0, phase: 0 });
      }
      settled = true;
      if (way.knock) {
        if (mine != null) jolt(list[mine], way.knock * 0.5, true);
        way.knock = 0;
      }
      list.forEach((c, i) => {
        const at = s.craft?.[i];
        if (!at) return;
        const on = i === riding;
        if (on) {
          const k =
            Math.hypot(me.pos[0] - c.x, me.pos[1] - c.z) > 6
              ? 1
              : 1 - Math.exp(-dt * 18);
          c.x += (me.pos[0] - c.x) * k;
          c.z += (me.pos[1] - c.z) * k;
          c.a +=
            Math.atan2(Math.sin(me.angle - c.a), Math.cos(me.angle - c.a)) * k;
          c.way = null;
        } else if (crewed(s, i) && Math.hypot(at.x - c.x, at.z - c.z) < 6) {
          // Somebody else's boat, eased between one report and the next.
          const k = 1 - Math.exp(-dt * 9),
            turn = Math.atan2(Math.sin(at.a - c.a), Math.cos(at.a - c.a)),
            v = (Math.hypot(at.x - c.x, at.z - c.z) * k) / Math.max(dt, 1e-3);
          c.x += (at.x - c.x) * k;
          c.z += (at.z - c.z) * k;
          c.a += turn * k;
          c.way ??= { phase: 0, effort: 0 };
          c.way.effort += (Math.min(1, v) - c.way.effort) * k;
          c.way.phase += dt * 3.4 * c.way.effort;
        } else Object.assign(c, { x: at.x, z: at.z, a: at.a, way: null });
        const pull = c.way || way,
          e = on ? way.effort : c.way ? c.way.effort : 0,
          beat = Math.sin(pull.phase);
        // The ferry's swell lifts and rolls whatever is afloat nearby.
        const far = Math.hypot(ferry.x - c.x, ferry.z - c.z),
          swell = (ferry.way || 0) * Math.max(0, 1 - far / 55);
        c.rocking +=
          (-c.roll * 13 - c.rocking * 1.5 + Math.sin(t * 2.3 + i) * swell) * dt;
        c.roll = T.MathUtils.clamp(c.roll + c.rocking * dt, -0.2, 0.2);
        c.root.position.set(
          c.x,
          Math.sin(t * 1.1 + i * 2) * 0.018 +
            Math.sin(t * 1.9 + i) * 0.06 * swell,
          c.z,
        );
        c.root.rotation.y = c.a;
        c.tilt.rotation.set(
          Math.sin(t * 0.9 + i) * 0.012 -
            // The bow lifts as the blades bite.
            (on ? Math.max(0, c.kind === "kayak" ? 0 : beat) * e * 0.018 : 0),

          0,
          Math.sin(t * 1.3 + i * 1.7) * 0.02 +
            c.roll +
            (on ? way.spin * 0.07 + beat * e * 0.02 : 0),
        );

        if (c.rig) {
          // The sail swings out away from the wind, fills, and heels the boat.
          const rel = Math.atan2(
              Math.sin(wind.a - c.a),
              Math.cos(wind.a - c.a),
            ),
            off = PI - Math.abs(rel),
            away = Math.sign(Math.sin(rel)) || 1,
            full =
              on && !way.eased ? T.MathUtils.smoothstep(off, 0.5, 0.95) : 0,
            out = on
              ? away * T.MathUtils.clamp((off - 0.35) * 0.62, 0.08, 1.35)
              : Math.atan2(Math.sin(rel + PI), Math.cos(rel + PI)) * 0.85;
          c.swing = damp(c.swing ?? out, out, 1.9, dt);
          c.belly = damp(c.belly || 0, full * away * (0.5 + wind.k), 3, dt);
          c.rig.boom.rotation.y = -c.swing;
          // Canvas far off, or behind you, need not ripple.
          c.sewn = (c.sewn ?? i) + 1;
          if (glimpse(c.root.position, 9) < 70 || c.sewn % 24 === 0)
            c.rig.cloth.shape(c.belly, (1 - full) * (0.25 + wind.k * 0.7), t);
          c.rig.tiller.rotation.y = on ? -way.helm * 0.5 : 0.1;
          c.rig.flag.rotation.y =
            rel + Math.sin(t * 9 + i) * 0.12 + Math.sin(t * 4.3) * 0.1;
          c.tilt.rotation.z -= on
            ? away *
              full *
              Math.min(0.2, 0.05 + way.speed * 0.035) *
              Math.abs(Math.sin(rel))
            : 0;
          if (on && full < 0.35 && Math.random() < dt * 5)
            cue("luff", c.x, c.z, 0.4 + wind.k * 0.6);
          if (on && c.side && c.side !== away && Math.abs(c.swing) > 0.2) {
            cue("gybe", c.x, c.z);
            c.rocking += away * 0.4;
          }
          c.side = away;
          c.sit = damp(c.sit ?? -away, -away, 2.6, dt);
        } else if (c.kind === "kayak") {
          const p = c.blades[0];
          if (on || c.way) {
            // Dip one side, then the other. Turning favors the outer blade.
            p.position.set(0, 0.6 - Math.abs(beat) * 0.09 * e, 0.34);
            p.rotation.set(
              0,
              Math.cos((c.way || way).phase) * 0.42 * e,
              beat * 0.56 * e + way.lean * 0.1 * e,
              "YXZ",
            );
          } else {
            p.position.set(0.1, 0.31, 0.15);
            p.rotation.set(0, PI / 2 - 0.08, 0);
          }
        } else
          c.blades.forEach((o, j) => {
            const side = j ? 1 : -1,
              pull =
                on || c.way ? Math.cos((c.way || way).phase) * 0.42 * e : 0,
              // Blades hover low, bite deep, and skim back turned flat.
              dip =
                -0.25 +
                e *
                  (beat > 0 ? -0.135 * Math.min(1, beat * 2.2) : -0.07 * beat),
              flat = e * T.MathUtils.clamp(-beat * 3, 0, 1) * 1.25;
            if (on || c.way)
              o.rotation.set(
                -side * flat,
                (side > 0 ? 0 : PI) - side * (pull + 0.12),
                dip,
              );
            // At rest the oars lie along the gunwales.
            else
              o.rotation.set(
                0,
                side > 0 ? -PI / 2 + 0.06 : -PI / 2 - 0.06,
                0.02,
              );
          });
        if (!on) return;
        c.root.updateMatrixWorld(true);
        const light = c.kind === "kayak",
          v = Math.abs(way.speed),
          sin = Math.sin(c.a),
          cos = Math.cos(c.a);
        if (!c.rig)
          for (const j of [0, 1])
            stroke(c, j, light ? (j ? 1.12 : -1.12) : 1.95, dt);
        stir.hull(
          "mine",
          c.x,
          c.z,
          c.a,
          light ? 4 : 3.9,
          light ? 0.55 : 1.05,
          light ? 0.15 : 0.22,
          0.12 * v,
        );
        // Water curls off the stem and boils a little behind the stern.
        if (v > 0.5) {
          const way_ = Math.sign(way.speed),
            foam = (v - 0.5) * dt;
          for (const s of [-1, 1])
            stir.touch(
              c.x + sin * 1.75 * way_ + cos * s * 0.28,
              c.z + cos * 1.75 * way_ - sin * s * 0.28,
              0.15,
              0,
              foam * 0.8,
            );
          stir.touch(
            c.x - sin * 2.15 * way_,
            c.z - cos * 2.15 * way_,
            light ? 0.2 : 0.38,
            0,
            foam * 0.62,
          );
          if (v > 1.2 && Math.random() < (v - 1.2) * dt * 22) {
            const s = Math.random() < 0.5 ? -1 : 1;
            stir.drop(
              c.x + sin * 1.8 * way_ + cos * s * 0.2,
              0.05,
              c.z + cos * 1.8 * way_ - sin * s * 0.2,
              cos * s * 0.6 + sin * way.speed * 0.6,
              0.5 + Math.random() * 0.6,
              -sin * s * 0.6 + cos * way.speed * 0.6,
              0.006 + Math.random() * 0.005,
            );
          }
        }
      });
      return riding == null ? null : list[riding];
    },
    // Where a paddler's hands and feet belong, in world space.
    grip(c) {
      c.root.updateMatrixWorld(true);
      if (c.rig) {
        // One hand on the tiller behind you, the other on the sheet.
        const s = c.sit || 1;
        c.rig.tiller.localToWorld(hands[s > 0 ? 1 : 0].set(0, 0.02, 0.86));
        c.tilt.localToWorld(hands[s > 0 ? 0 : 1].set(s * 0.12, 0.92, -0.62));
        c.tilt.localToWorld(feet[0].set(-s * 0.18, 0.15, -0.9 - 0.13 * s));
        c.tilt.localToWorld(feet[1].set(-s * 0.18, 0.15, -0.9 + 0.13 * s));
        elbows.set(0, -1, 0);
        knees.set(0, 1, 0);
        return { hands, feet, elbows, knees, toes: null };
      }
      const light = c.kind === "kayak",
        face = light ? 1 : -1;
      if (light) {
        c.blades[0].localToWorld(hands[0].set(0.34, 0, 0));
        c.blades[0].localToWorld(hands[1].set(-0.34, 0, 0));
      } else {
        // The rower faces the stern, so left and right swap.
        c.blades[0].localToWorld(hands[0].set(-0.62, 0, 0));
        c.blades[1].localToWorld(hands[1].set(-0.62, 0, 0));
      }
      const z = light ? 0.84 : -0.62,
        y = light ? 0.06 : 0.16;
      c.tilt.localToWorld(feet[0].set((light ? 0.09 : 0.13) * face, y, z));
      c.tilt.localToWorld(feet[1].set(-(light ? 0.09 : 0.13) * face, y, z));
      elbows.set(0, -1, 0);
      knees.set(0, 1, 0);
      ahead.set(Math.sin(c.a), 0, Math.cos(c.a));
      return { hands, feet, elbows, knees, toes: light ? ahead : null };
    },
    // How a paddler's back moves with the stroke, as [bend, twist].
    back: (c) =>
      c.rig
        ? [0.05, 0]
        : c.kind === "kayak"
          ? [0.08, Math.cos((c.way || way).phase) * 0.3 * (c.way || way).effort]
          : [
              0.1 +
                Math.cos((c.way || way).phase) * 0.3 * (c.way || way).effort,
              0,
            ],
    // The stern bench of the rowboat, for whoever came along.
    guest(c) {
      c.root.updateMatrixWorld(true);
      c.tilt.localToWorld(feet[0].set(0.24, 0.16, -0.84));
      c.tilt.localToWorld(feet[1].set(-0.24, 0.16, -0.84));
      knees.set(0, 1, 0);
      return { feet, knees };
    },
    // Height of the figure's origin, and which way it faces.
    seat: (c) =>
      c.rig
        ? {
            // Up on the windward side, crossing over when the sail does.
            x: 0.46 * c.sit,
            y: 0.06,
            z: -0.95,
            turn: (-PI / 2) * (c.sit > 0 ? 1 : -1),
          }
        : c.kind === "kayak"
          ? { y: -0.36, z: -0.12, turn: 0 }
          : { y: -0.1, z: 0.2, turn: PI },
  };
}
