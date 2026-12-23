// Scuba: the tank, mask and fins, the slow kick, and going up and down.
import * as T from "three";
import { Kit } from "./kit.js";
import { reach } from "./people.js";
import { height } from "./terrain.js";
const PI = Math.PI,
  damp = T.MathUtils.damp,
  clamp = T.MathUtils.clamp;
export function makeDiver(scene, materials) {
  const all = new T.Group();
  all.visible = false;
  scene.add(all);
  const black = 0x15181a,
    group = (fill) => {
      const k = new Kit().place(0, 0, 0),
        g = new T.Group();
      g.add(fill(k, g) || k.build(materials));
      all.add(g);
      return g;
    };
  // Each part is built with +y toward the head and +z out in front.
  const tank = group((k) => {
    k.pole("metal", 0.088, 0.5, 0, -0.06, -0.12, 0xd6b13c, 0, 0, 0.088, 20);
    k.add(
      "metal",
      new T.SphereGeometry(0.088, 18, 10),
      0,
      0.19,
      -0.12,
      0,
      0,
      0,
      0xd6b13c,
    );
    k.pole("metal", 0.091, 0.05, 0, -0.32, -0.12, black, 0, 0, 0.091, 20);
    k.pole("metal", 0.02, 0.1, 0, 0.29, -0.12, 0x9aa0a4, 0, 0, 0.02, 10);
    k.pole("metal", 0.03, 0.1, 0, 0.31, -0.12, black, 0, PI / 2, 0.03, 10);
    // The harness, front and back.
    k.box("cloth", 0.27, 0.42, 0.03, 0, -0.04, -0.02, black);
    for (const y of [-0.16, 0.06])
      k.add(
        "cloth",
        new T.TorusGeometry(0.095, 0.012, 6, 20),
        0,
        y,
        -0.12,
        PI / 2,
        0,
        0,
        black,
      );
  });
  const hoses = [0, 1].map(() => {
    const m = new T.Mesh(
      new T.BufferGeometry(),
      new T.MeshStandardMaterial({ color: black, roughness: 0.6 }),
    );
    m.frustumCulled = false;
    all.add(m);
    return m;
  });
  const mask = group((k, g) => {
    const rim = new T.TorusGeometry(0.06, 0.012, 8, 26).scale(1.25, 0.72, 1.6);
    k.add("cloth", rim, 0, 0, 0.012, 0, 0, 0, black);
    k.add(
      "cloth",
      new T.TorusGeometry(0.087, 0.009, 6, 26).scale(1, 1.18, 1),
      0,
      0,
      -0.075,
      PI / 2,
      0,
      0,
      black,
    );
    k.add(
      "cloth",
      new T.SphereGeometry(0.03, 12, 8).scale(1.1, 0.75, 0.8),
      0,
      -0.085,
      0.036,
      0,
      0,
      0,
      black,
    );
    const glass = new T.Mesh(
      new T.CircleGeometry(0.06, 26).scale(1.22, 0.7, 1),
      new T.MeshStandardMaterial({
        color: 0x9fd6d6,
        transparent: true,
        opacity: 0.32,
        roughness: 0.08,
        metalness: 0.2,
      }),
    );
    glass.position.z = 0.028;
    g.add(glass);
  });
  const fins = [0, 1].map(() =>
    group((k, g) => {
      // A long blade, stiff at the edges.
      const shape = new T.PlaneGeometry(1, 0.46, 6, 10).rotateX(PI / 2),
        p = shape.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const u = p.getX(i) * 2,
          t = p.getZ(i) / 0.46 + 0.5;
        p.setXYZ(i, u * (0.055 + 0.05 * t), 0.012 * u * u, 0.1 + t * 0.44);
      }
      shape.computeVertexNormals();
      const blade = new T.Mesh(
        shape,
        new T.MeshStandardMaterial({
          color: 0xc9a227,
          roughness: 0.5,
          side: T.DoubleSide,
        }),
      );
      blade.castShadow = true;
      g.add(blade);
      k.add(
        "cloth",
        new T.SphereGeometry(1, 14, 10).scale(0.058, 0.045, 0.13),
        0,
        0.012,
        0.06,
        0,
        0,
        0,
        black,
      );
    }),
  );
  const v = new T.Vector3(),
    a = new T.Vector3(),
    b = new T.Vector3(),
    x = new T.Vector3(),
    y = new T.Vector3(),
    z = new T.Vector3(),
    m = new T.Matrix4(),
    pos = (n, to) => n.getWorldPosition(to);
  // Stand a part at `at`, with the given up and forward.
  function set(o, at, up, front) {
    y.copy(up).normalize();
    x.copy(y).cross(front).normalize();
    z.copy(x).cross(y);
    o.position.copy(at);
    o.quaternion.setFromRotationMatrix(m.makeBasis(x, y, z));
  }
  const me = { on: false, y: -0.4, vy: 0, want: 0, tip: 0, phase: 0, since: 0 };
  return {
    state: me,
    mouth: new T.Vector3(),
    // Work out the depth. `want` is how fast you mean to rise, in m/s.
    float(dt, on, at, lid = -0.55) {
      if (!on) {
        me.on = false;
        me.want = 0;
        me.y = -0.4;
        return;
      }
      if (!me.on) {
        Object.assign(me, { on: true, vy: -0.3, y: -0.4, since: 0 });
        this.mouth.set(at.x, me.y, at.z);
      }
      me.since += dt;
      const sink = me.since < 2.2 && me.want < 0.05 ? -0.75 : me.want;
      me.vy = damp(me.vy, sink, 1.8, dt);
      // Ease off near the bottom and the surface instead of hitting them.
      const bed = height(at.x, at.z) + 0.95,
        next = me.y + me.vy * dt;
      me.y = Math.max(bed, Math.min(lid, next));
      if (me.y !== next) me.vy *= 0.8;
    },
    hide() {
      all.visible = false;
    },
    // Call after the ordinary animation; takes over the whole figure.
    pose(dt, t, p, speed, seen) {
      const h = p.root.rotation.y,
        k = p.tall / 1.76,
        moving = Math.hypot(speed, me.vy),
        climb = Math.atan2(me.vy, Math.max(speed, 0.35));
      // Flat out when under way, a little upright when hanging still.
      me.tip = damp(me.tip, moving > 0.2 ? 1.5 - climb * 0.85 : 1.12, 1.9, dt);
      me.phase += dt * (1.1 + Math.min(1.6, moving) * 2.1);
      const hover = Math.sin(t * 1.45) * 0.03;
      p.root.position.y = me.y + hover;
      p.body.rotation.x = me.tip;
      p.body.position.set(
        0,
        -0.72 * p.tall * Math.cos(me.tip),
        -0.72 * p.tall * Math.sin(me.tip),
      );
      p.root.updateMatrixWorld(true);
      const bn = p.bones,
        chest = pos(bn.L_UpperArm, new T.Vector3())
          .add(pos(bn.R_UpperArm, v))
          .multiplyScalar(0.5),
        seat = pos(bn.L_Thigh, new T.Vector3())
          .add(pos(bn.R_Thigh, v))
          .multiplyScalar(0.5),
        up = chest.clone().sub(seat).normalize(),
        right = new T.Vector3(Math.cos(h), 0, -Math.sin(h)),
        front = right.clone().cross(up).normalize();
      const from = (o, s, u, f) =>
        o
          .clone()
          .addScaledVector(right, s * k)
          .addScaledVector(up, u * k)
          .addScaledVector(front, f * k);
      for (const [n, s] of [
        ["L", 1],
        ["R", -1],
      ]) {
        // Arms folded in front, out of the way of the water.
        reach(
          bn[n + "_UpperArm"],
          bn[n + "_Forearm"],
          bn[n + "_Hand"],
          from(
            chest,
            s * 0.07,
            -0.16 + 0.02 * s,
            0.3 + 0.015 * Math.sin(t * 1.4),
          ),
          right
            .clone()
            .multiplyScalar(s * 0.8)
            .addScaledVector(up, -0.7),
        );
        // A flutter kick from the hip, the knee following behind.
        const w = me.phase * PI + (s > 0 ? 0 : PI),
          reachOut = 0.1 + 0.13 * Math.min(1, 0.35 + moving);
        reach(
          bn[n + "_Thigh"],
          bn[n + "_Calf"],
          bn[n + "_Foot"],
          from(seat, s * 0.11, -0.84, -0.05 + Math.sin(w) * reachOut),
          front.clone().addScaledVector(right, s * 0.1),
        );
      }
      // Look where you are going.
      p.tilt?.(clamp(me.tip - 0.35, 0, 0.95));
      all.visible = seen;
      p.root.updateMatrixWorld(true);
      const head = pos(bn.Head, new T.Vector3()),
        eyes = pos(bn.LEye, new T.Vector3())
          .add(pos(bn.REye, v))
          .multiplyScalar(0.5),
        level = pos(bn.LEye, new T.Vector3()).sub(pos(bn.REye, v)).normalize(),
        // Eyes sit up and forward of the joint; turn that back to straight up.
        lean = eyes.clone().sub(head).normalize(),
        crown = lean.applyAxisAngle(level, -0.86),
        face = level.clone().cross(crown).normalize();
      this.mouth
        .copy(eyes)
        .addScaledVector(crown, -0.085)
        .addScaledVector(face, 0.09);
      if (!seen) return;
      set(mask, a.copy(eyes).addScaledVector(face, 0.036), crown, face);
      const spine = pos(bn.Spine2 || bn.Spine1, new T.Vector3()),
        base = from(spine, 0, 0.02, -0.13);
      set(tank, base, up, front);
      hoses.forEach((o, i) => {
        const s = i ? -1 : 1,
          start = from(base, s * 0.04, 0.31, -0.12),
          end = i
            ? from(chest, -0.2, -0.22, 0.12)
            : this.mouth
                .clone()
                .addScaledVector(face, -0.03)
                .addScaledVector(level, 0.03);
        const curve = new T.CatmullRomCurve3([
          start,
          from(base, s * 0.19, 0.3, -0.02),
          i ? from(chest, -0.24, 0, 0.08) : from(chest, 0.2, 0.17, 0.12),
          end,
        ]);
        o.geometry.dispose();
        o.geometry = new T.TubeGeometry(curve, 16, 0.011, 6);
      });
      fins.forEach((o, i) => {
        const n = i ? "R" : "L",
          foot = pos(bn[n + "_Foot"], a),
          knee = pos(bn[n + "_Calf"], v),
          // Toes point back along the leg, trailing the kick.
          w = me.phase * PI + (i ? PI : 0),
          along = b
            .copy(foot)
            .sub(knee)
            .normalize()
            .addScaledVector(front, 0.22 - 0.3 * Math.cos(w))
            .normalize();
        set(
          o,
          foot,
          front.clone().addScaledVector(along, -front.dot(along)),
          along.clone(),
        );
      });
    },
  };
}
