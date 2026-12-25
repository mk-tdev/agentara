// Iron rungs, steel cable, wire bridge and ropes on the face beside Silver
// Falls, and what hands, feet and slings do on them.
import * as T from "three";
import { Kit } from "./kit.js";
import {
  descent,
  edge,
  faceAt,
  line,
  onRungs,
  reach,
  spaced,
  stages,
  step,
  wires,
} from "./cliff.js";
import { middle } from "./gorge.js";
import { height } from "./terrain.js";
const PI = Math.PI,
  smooth = T.MathUtils.smoothstep,
  clamp = T.MathUtils.clamp;
// Sideways along the rock, or across the path where you only walk.
function across(f) {
  const a = f.way ?? f.angle,
    u = f.up;
  const x = f.out[1] * u - Math.cos(a) * (1 - u),
    z = -f.out[0] * u + Math.sin(a) * (1 - u),
    l = Math.hypot(x, z) || 1;
  return [x / l, z / l];
}
export function makeRopes(scene, materials) {
  const kit = new Kit(),
    rungs = [],
    m4 = new T.Matrix4(),
    x = new T.Vector3(),
    y = new T.Vector3(),
    z = new T.Vector3();
  for (let i = 0; i < line.length; i += Math.round(spaced / step)) {
    const p = line[i];
    if (!onRungs(p)) continue;
    // Staggered a little, as if drilled by hand.
    const [u, w] = across(p),
      off = Math.sin(i * 1.7) * 0.03;
    rungs.push([p, u, w, off]);
  }
  const staple = new T.TubeGeometry(
      new T.CatmullRomCurve3(
        [
          [-0.2, 0, -0.14],
          [-0.2, 0, 0.04],
          [-0.17, 0, 0.1],
          [0.17, 0, 0.1],
          [0.2, 0, 0.04],
          [0.2, 0, -0.14],
        ].map((p) => new T.Vector3(...p)),
        false,
        "catmullrom",
        0.2,
      ),
      22,
      0.012,
      6,
    ),
    iron = new T.InstancedMesh(
      staple,
      new T.MeshStandardMaterial({
        color: 0x8b8f8e,
        roughness: 0.42,
        metalness: 0.75,
      }),
      rungs.length,
    );
  rungs.forEach(([p, u, w, off], i) => {
    x.set(u, 0, w);
    z.set(p.out[0], 0, p.out[1]);
    y.copy(z).cross(x);
    m4.makeBasis(x, y, z).setPosition(p.x + u * off, p.y, p.z + w * off);
    iron.setMatrixAt(i, m4);
  });
  iron.castShadow = iron.receiveShadow = true;
  scene.add(iron);
  // The safety cable, sagging from bolt to bolt on the climber's right.
  kit.place(0, 0, 0);
  const wire = (points, r, color = 0xb8bdbc, tight = false) =>
    points.length > 1 &&
    kit.add(
      "metal",
      new T.TubeGeometry(
        new T.CatmullRomCurve3(points, false, "catmullrom", tight ? 0.05 : 0.5),
        Math.max(4, points.length * 4),
        r,
        5,
      ),
      0,
      0,
      0,
      0,
      0,
      0,
      color,
    );
  const beside = (i, sag = 0) => {
    const p = line[i],
      [u, w] = across(p),
      up = p.up;
    return new T.Vector3(
      p.x + u * 0.42 + p.out[0] * 0.13,
      p.y + 0.1 + (1 - up) * 0.85 - sag,
      p.z + w * 0.42 + p.out[1] * 0.13,
    );
  };
  let run = [];
  const every = Math.round(2.6 / step);
  for (let i = 0; i < line.length; i += every) {
    if (line[i].bridge) {
      wire(run, 0.0085);
      run = [];
      continue;
    }
    const b = beside(i),
      p = line[i];
    run.push(b);
    const j = i + every / 2;
    if (line[j] && !line[j].bridge) run.push(beside(j, 0.05));
    // An iron pin into the rock, with an eye for the cable.
    const back = new T.Vector3(-p.out[0], -(1 - p.up) * 2.4, -p.out[1])
      .normalize()
      .multiplyScalar(p.up > 0.5 ? 0.34 : 1);
    wire([b.clone(), b.clone().add(back)], 0.016, 0x6f7675, true);
  }
  wire(run, 0.0085);
  // Three cables and a row of planks over the water.
  const deck = line.filter((p) => p.bridge),
    ends = [deck[0], deck.at(-1)],
    bx = wires.to[0] - wires.from[0],
    bz = wires.to[1] - wires.from[1],
    bl = Math.hypot(bx, bz),
    side = [-bz / bl, bx / bl],
    yaw = Math.atan2(bx, bz);
  for (const s of [-1, 1]) {
    const hand = (p, k) =>
      new T.Vector3(
        p.x + side[0] * s * 0.46,
        p.y + 1.04 + 0.22 * (2 * k - 1) ** 2,
        p.z + side[1] * s * 0.46,
      );
    const upper = deck
      .filter((_, i) => i % 8 === 0 || i === deck.length - 1)
      .map((p, i, all) => hand(p, i / (all.length - 1)));
    wire(upper, 0.014);
    wire(
      deck
        .filter((_, i) => i % 10 === 0)
        .map(
          (p) =>
            new T.Vector3(
              p.x + side[0] * s * 0.24,
              p.y - 0.05,
              p.z + side[1] * s * 0.24,
            ),
        ),
      0.012,
    );
    for (let i = 4; i < deck.length - 2; i += 8) {
      const p = deck[i],
        h = hand(p, i / deck.length);
      wire(
        [
          h,
          new T.Vector3(
            p.x + side[0] * s * 0.24,
            p.y - 0.05,
            p.z + side[1] * s * 0.24,
          ),
        ],
        0.005,
        0x9aa09f,
        true,
      );
    }
    for (const p of ends) {
      const g = height(p.x, p.z);
      kit.place(p.x + side[0] * s * 0.46, g, p.z + side[1] * s * 0.46);
      kit.pole("metal", 0.045, 2, 0, 0.45, 0, 0x6f7675);
    }
    kit.place(0, 0, 0);
  }
  for (let i = 2; i < deck.length - 1; i += 4) {
    const p = deck[i];
    kit.place(p.x, p.y, p.z, yaw);
    kit.box("timber", 0.56, 0.035, 0.2, 0, -0.03, 0, 0xb08a60);
  }
  kit.place(0, 0, 0);
  // Ropes left hanging for the canyon, and the two zip lines over it.
  const bolts = stages.map((d) => {
    const u = middle(d.lip) + 1.9;
    return new T.Vector3(u, d.from + 0.95, d.lip - 0.5);
  });
  stages.forEach((d, i) => {
    const b = bolts[i];
    if (d.way === "rope") {
      kit.place(b.x, d.from - 0.4, b.z);
      kit.pole("metal", 0.04, 1.5, 0, 0.65, 0, 0x6f7675);
      kit.ball("metal", 0.06, 0, 1.38, 0, 0xc9a23a, 1);
      kit.place(0, 0, 0);
    }
    if (d.way !== "zip") return;
    const from = new T.Vector3(middle(d.lip - 0.7), d.from + 3.3, d.lip - 0.9),
      to = new T.Vector3(middle(d.ends + 0.8), d.to + 2.9, d.ends + 1.2),
      pts = [];
    for (let k = 0; k <= 12; k++)
      pts.push(
        from
          .clone()
          .lerp(to, k / 12)
          .setY(
            from.y + (to.y - from.y) * (k / 12) - 0.8 * (k / 12) * (1 - k / 12),
          ),
      );
    wire(pts, 0.013);
    for (const p of [from, to])
      for (const s of [-1, 1]) {
        const g = height(p.x + s * 2.6, p.z);
        wire(
          [p, new T.Vector3(p.x + s * 2.6, g - 0.2, p.z)],
          0.03,
          0x5f6766,
          true,
        );
      }
  });
  scene.add(kit.build(materials));
  // ---------------------------------------------------- slings and live rope
  const cord = (color, r) =>
      new T.MeshStandardMaterial({ color, roughness: 0.8 }),
    red = cord(0xc23a2a),
    blue = cord(0x2f6fa8),
    unit = new T.CylinderGeometry(1, 1, 1, 6).translate(0, 0.5, 0),
    up = new T.Vector3(0, 1, 0),
    dir = new T.Vector3(),
    sets = new Map();
  function tackle(i) {
    if (sets.has(i)) return sets.get(i);
    const g = new T.Group(),
      ropes = [red, blue, red].map((m) => {
        const o = new T.Mesh(unit, m);
        o.castShadow = true;
        g.add(o);
        return o;
      }),
      belt = new T.Mesh(
        new T.TorusGeometry(0.138, 0.017, 7, 24).rotateX(PI / 2),
        blue,
      ),
      loops = [-1, 1].map((s) => {
        const o = new T.Mesh(new T.TorusGeometry(0.077, 0.012, 6, 18), red);
        o.userData.side = s;
        g.add(o);
        return o;
      }),
      pulley = new T.Mesh(new T.BoxGeometry(0.05, 0.13, 0.2), materials.metal);
    g.add(belt, pulley);
    scene.add(g);
    const set = { g, ropes, belt, loops, pulley, used: 0 };
    sets.set(i, set);
    return set;
  }
  function stretch(o, a, b, r) {
    dir.copy(b).sub(a);
    const l = dir.length();
    o.visible = l > 0.01;
    if (!o.visible) return;
    o.position.copy(a);
    o.scale.set(r, l, r);
    o.quaternion.setFromUnitVectors(up, dir.divideScalar(l));
  }
  const hip = new T.Vector3(),
    v = new T.Vector3();
  // A harness, on whoever is roped up, once their pose is settled.
  function harness(set, q) {
    q.root.updateMatrixWorld(true);
    const { L_Thigh: l, R_Thigh: r, Spine: sp, Pelvis } = q.bones;
    l.getWorldPosition(hip);
    hip.add(r.getWorldPosition(v)).multiplyScalar(0.5);
    const base = sp || Pelvis;
    set.belt.position.copy(hip);
    set.belt.position.addScaledVector(
      base.getWorldPosition(v).sub(hip).normalize(),
      0.075,
    );
    dir.copy(v).normalize();
    set.belt.quaternion.setFromUnitVectors(up, dir);
    set.belt.scale.set(q.tall / 1.62, 1, q.tall / 1.72);
    for (const o of set.loops) {
      const thigh = o.userData.side < 0 ? r : l,
        calf = q.bones[(o.userData.side < 0 ? "R" : "L") + "_Calf"];
      thigh.getWorldPosition(o.position);
      calf.getWorldPosition(v).sub(o.position).normalize();
      o.position.addScaledVector(v, 0.13);
      o.quaternion.setFromUnitVectors(dir.set(0, 0, 1), v);
    }
    set.pulley.visible = false;
    for (const o of set.ropes) o.visible = false;
    set.g.visible = true;
    set.used = 2;
    // The clip-in point, in front of the belly.
    const a = q.root.rotation.y;
    hip.x += Math.sin(a) * 0.15;
    hip.z += Math.cos(a) * 0.15;
    hip.y += 0.1;
  }
  const hold = (d, off, out, target) => {
    const f = faceAt(clamp(d, 0, reach)),
      [u, w] = across(f);
    return target.set(
      f.x + u * off + f.out[0] * out,
      f.y,
      f.z + w * off + f.out[1] * out,
    );
  };
  // Which leg carries the weight at `d`: 1 the right, -1 the left. The other
  // foot, and the hand across from it, are the ones that move.
  const stride = spaced * 2,
    weight = (d) => Math.cos((d / stride - 0.31) * 2 * PI);
  const four = () => Array.from({ length: 4 }, () => new T.Vector3()),
    limbs = four(),
    front = new T.Vector3();
  return {
    begin() {
      for (const s of sets.values()) if (--s.used <= 0) s.g.visible = false;
    },
    // Body on the ferrata at `d` meters. Returns how the root stands.
    stand(d, root) {
      const f = faceAt(d),
        ahead = faceAt(Math.min(reach, d + 1.5)),
        flat = Math.hypot(ahead.x - f.x, ahead.z - f.z),
        lean = Math.atan2(flat, Math.max(0.2, ahead.y - f.y)) * f.up,
        // Off the rock, square to it: outward on a wall, upward on a slab.
        // The hips hang back, which leaves room for the knees in front.
        off = 0.5 * f.up,
        [u, w] = across(f),
        sway = weight(d) * f.up;
      root.rotation.order = "YXZ";
      root.position.set(
        f.x + f.out[0] * Math.cos(lean) * off + u * sway * 0.05,
        f.y - 0.04 * f.up + Math.sin(lean) * off,
        f.z + f.out[1] * Math.cos(lean) * off + w * sway * 0.05,
      );
      root.rotation.x = Math.min(0.85, lean * 0.92);
      // Where the rungs wander sideways, so does the climber.
      const a = root.rotation.y,
        aside = -Math.cos(a) * (ahead.x - f.x) + Math.sin(a) * (ahead.z - f.z);
      root.rotation.z =
        clamp(Math.asin(clamp(aside / 1.5, -1, 1)), -0.7, 0.7) * f.up +
        sway * 0.06;
      return f;
    },
    // Hand over hand, two rungs at a time, each limb in its turn.
    climb(q, d, i) {
      const f = faceAt(d),
        s = q.tall / 1.75,
        gait = (o, lead, off, out, target) => {
          const p = d / stride + o,
            c = Math.floor(p),
            k = smooth(p - c, 0.62, 1),
            at = (c + k - o) * stride + lead,
            snap = Math.round(at / spaced) * spaced,
            way = at + (snap - at) * (1 - Math.sin(k * PI));
          hold(way, off, out + Math.sin(k * PI) * 0.1, target);
        };
      if (onRungs(f)) {
        // Each limb trails up to a stride behind its lead, so these keep the
        // hands between shoulder and full reach, and the knees bent.
        gait(0, 1.9 * s, -0.13, 0.12, limbs[0]);
        gait(0.5, 1.9 * s, 0.13, 0.12, limbs[1]);
        gait(0.5, 0.5 * s, -0.11, 0.17, limbs[2]);
        gait(0, 0.5 * s, 0.11, 0.17, limbs[3]);
        // The ankle rides above the rung, and the sole rests on it.
        limbs[2].y += 0.09;
        limbs[3].y += 0.09;
        const a = q.root.rotation.y,
          [u, w] = across(f);
        // Bent at the waist, one shoulder following the hand that reaches,
        // and looking up at the next rung.
        q.lean(0.34, weight(d) * 0.16);
        q.tilt(0.45);
        q.brace({
          hands: [limbs[0], limbs[1]],
          feet: [limbs[2], limbs[3]],
          elbows: front.set(f.out[0] * 0.6, -1, f.out[1] * 0.6).clone(),
          // Up in front, and only a little apart.
          knees: [-1, 1].map((o) =>
            new T.Vector3(
              u * o * 0.45 - f.out[0],
              0.5,
              w * o * 0.45 - f.out[1],
            ).normalize(),
          ),
          toes: dir.set(Math.sin(a), 0.1, Math.cos(a)).clone(),
        });
      } else if (f.bridge) {
        for (const [k, o] of [
          [0, -1],
          [1, 1],
        ]) {
          const p = d * 1.3 + k * 0.5,
            g = (Math.floor(p) + smooth(p % 1, 0.6, 1) - k * 0.5) / 1.3 + 0.32,
            h = faceAt(clamp(g, 0, reach)),
            // Left and right of whichever way they are walking.
            w = f.angle;
          limbs[k].set(
            h.x - Math.cos(w) * o * 0.46,
            h.y + 1.07,
            h.z + Math.sin(w) * o * 0.46,
          );
        }
        q.brace({
          hands: [limbs[0], limbs[1]],
          elbows: front.set(0, -1, 0).clone(),
        });
      }
      const set = tackle(i);
      harness(set, q);
      // Two slings, clipped to the cable one after the other.
      for (const [k, o] of [
        [0, 0.55],
        [1, 0.95],
      ]) {
        const e = clamp(Math.round((d + o) / step), 0, line.length - 1);
        if (line[e].bridge)
          front.set(
            line[e].x + side[0] * 0.46,
            line[e].y + 1.06,
            line[e].z + side[1] * 0.46,
          );
        else front.copy(beside(e));
        stretch(set.ropes[k], hip, front, 0.0085);
      }
      return f;
    },
    // Where a canyoner is, and which way up.
    place(c, root) {
      const p = c.go ? descent(c.i, c.t) : edge(c.i);
      root.rotation.order = "YXZ";
      root.position.set(p.x, p.y, p.z);
      root.rotation.x = 0;
      if (p.kind === "rope") {
        root.position.y -= 0.15 * p.over;
        root.rotation.x = -0.42 * p.over;
      }
      if (p.kind === "slide") {
        root.position.y -= 0.36;
        root.rotation.x = -0.5;
      }
      if (p.kind === "zip") {
        root.position.y += 0.35;
        root.rotation.x = -0.12;
      }
      return p;
    },
    canyon(q, c, p, i, t) {
      const root = q.root,
        a = root.rotation.y,
        s = q.tall / 1.75,
        // Points in the body's own frame: right, up, forward.
        spot = (o, r, u, f) =>
          o.set(
            root.position.x - Math.cos(a) * r + Math.sin(a) * f,
            root.position.y + u * s,
            root.position.z + Math.sin(a) * r + Math.cos(a) * f,
          );
      const set = tackle(i);
      if (p.kind === "rope" && p.over > 0.5) {
        const w = Math.sin(p.k * stages[c.i].tall * 0.42),
          bolt = bolts[c.i];
        spot(limbs[0], -0.05, 1.32, 0.42);
        spot(limbs[1], 0.24, 0.72, 0.02);
        spot(limbs[2], -0.17, 0.62 + 0.09 * w, 0.72);
        spot(limbs[3], 0.17, 0.62 - 0.09 * w, 0.72);
        q.brace({
          hands: [limbs[0], limbs[1]],
          feet: [limbs[2], limbs[3]],
          elbows: front.set(0, -1, 0).clone(),
          knees: v.set(0, 1, 0).clone(),
          toes: dir.set(Math.sin(a) * 0.4, 1, Math.cos(a) * 0.4).clone(),
        });
        harness(set, q);
        stretch(set.ropes[0], limbs[0], bolt, 0.011);
        stretch(set.ropes[1], hip, limbs[0], 0.011);
        spot(front, 0.3, 0, -0.1);
        front.y = Math.max(stages[c.i].to, front.y - 8);
        stretch(set.ropes[2], limbs[1], front, 0.011);
        return;
      }
      if (p.kind === "zip") {
        spot(limbs[0], -0.09, 1.72, 0.2);
        spot(limbs[1], 0.09, 1.72, 0.2);
        q.brace({
          hands: [limbs[0], limbs[1]],
          elbows: front.set(0, -1, 0).clone(),
        });
        harness(set, q);
        const d = stages[c.i],
          g = p.k * p.k * (1.9 - 0.9 * p.k);
        spot(front, 0, 0, 0.12);
        front.y =
          d.from + 3.3 + (d.to + 2.9 - d.from - 3.3) * g - 0.8 * g * (1 - g);
        set.pulley.visible = true;
        set.pulley.position.copy(front);
        stretch(set.ropes[0], hip, front, 0.014);
        return;
      }
      if (p.kind === "slide") {
        spot(limbs[0], 0.1, 0.92, 0.2);
        spot(limbs[1], -0.1, 0.92, 0.2);
        q.brace({
          hands: [limbs[0], limbs[1]],
          elbows: front.set(0, -1, 0).clone(),
        });
      }
      if (p.kind === "jump" && p.k > 0) {
        const k = 1 - smooth(p.k, 0.6, 0.95),
          f = Math.sin(t * 13) * 0.07 * k;
        spot(limbs[0], -0.2 - 0.42 * k, 1.05 + 0.62 * k + f, 0.18);
        spot(limbs[1], 0.2 + 0.42 * k, 1.05 + 0.62 * k - f, 0.18);
        spot(limbs[2], -0.1, 0.1 + 0.2 * k, 0.16 * k);
        spot(limbs[3], 0.1, 0.1 + 0.05 * k, -0.1 * k);
        q.brace({
          hands: [limbs[0], limbs[1]],
          feet: [limbs[2], limbs[3]],
          elbows: front.set(0, -1, 0).clone(),
          knees: v.set(Math.sin(a), 0.2, Math.cos(a)).clone(),
        });
      }
      harness(set, q);
    },
  };
}
