// In the lake: wading, breaststroke, treading water, floating on your back, and
// the jump off the pier. Arms and legs are placed stroke by stroke.
import * as T from "three";
import { reach } from "./people.js";
import { height } from "./terrain.js";
import { pierAt } from "./map.js";
import { cue } from "./sound.js";
const PI = Math.PI,
  damp = T.MathUtils.damp;
// Hands and feet through one breaststroke: [when, out, up, ahead], in meters.
const pull = [
    [0, 0.07, -0.07, 0.62],
    [0.32, 0.08, -0.08, 0.62],
    [0.56, 0.44, -0.2, 0.26],
    [0.74, 0.12, -0.24, 0.17],
    [1, 0.07, -0.07, 0.62],
  ],
  kick = [
    [0, 0.09, -0.14, -0.86],
    [0.5, 0.09, -0.14, -0.86],
    [0.74, 0.22, -0.18, -0.42],
    [0.88, 0.46, -0.2, -0.6],
    [1, 0.09, -0.14, -0.86],
  ];
function at(keys, u) {
  let i = 1;
  while (keys[i][0] < u) i++;
  const [a, b] = [keys[i - 1], keys[i]],
    k = (u - a[0]) / (b[0] - a[0]),
    e = k * k * (3 - 2 * k);
  return [1, 2, 3].map((j) => a[j] + (b[j] - a[j]) * e);
}
export function makeSwimmer(stir) {
  const v = new T.Vector3(),
    goal = new T.Vector3(),
    pole = new T.Vector3(),
    q = new T.Quaternion(),
    memo = new Map();
  const me = {
    phase: 0,
    prone: 0,
    back: 0,
    under: 0,
    drip: 0,
    level: 0,
    jump: null,
    warm: 0,
  };
  // Rotate a bone about the shoulders' axis without piling turn upon turn.
  function tip(o, a, angle) {
    if (!o) return;
    const m = memo.get(o) || { rest: new T.Quaternion(), set: null };
    if (m.set && o.quaternion.equals(m.set)) o.quaternion.copy(m.rest);
    m.rest.copy(o.quaternion);
    o.parent.getWorldQuaternion(q).invert();
    v.set(-Math.cos(a), 0, Math.sin(a)).applyQuaternion(q);
    o.quaternion.premultiply(q.setFromAxisAngle(v, angle));
    m.set = o.quaternion.clone();
    memo.set(o, m);
    o.updateWorldMatrix(false, true);
  }
  return {
    state: me,
    // A step off the end of a pier rather than off the beach.
    enter(m, to) {
      if (pierAt(m.x, m.z, -0.4))
        me.jump = { t: 0, x: m.x, z: m.z, y: m.y, to: to.slice() };
      else {
        stir.splash(to[0], to[1], 0.5);
      }
    },
    leave() {
      me.drip = 9;
      me.jump = null;
    },
    // Where the soles of the feet are. The rest hangs from that.
    stand(dt, m, tall) {
      const j = me.jump;
      if (j) {
        j.t += dt;
        const long = 0.86,
          k = Math.min(1, j.t / long);
        m.x = j.x + (j.to[0] - j.x) * k;
        m.z = j.z + (j.to[1] - j.z) * k;
        const y = j.y + 2.6 * j.t - 4.9 * j.t * j.t;
        if (k < 1 && y > -0.5) return (me.level = y);
        me.jump = null;
        me.under = 1;
        for (const [a, p] of [
          [0, 2.1],
          [0.35, 1.2],
          [-0.35, 1.2],
        ])
          stir.splash(m.x + a, m.z, p, { quiet: !!a });
        cue("plunge", m.x, m.z);
      }
      me.under = Math.max(0, me.under - dt * 0.75);
      const deep = -height(m.x, m.z),
        float = -tall * 0.84 + Math.sin(performance.now() / 900) * 0.02;
      me.wading = deep < tall * 0.6;
      me.level = Math.max(
        -deep,
        float - Math.sin(Math.min(1, me.under) * PI) * 0.9,
      );
      return me.level;
    },
    // Call after the ordinary animation. `p` is the figure, `a` its heading.
    pose(dt, t, p, speed, floating) {
      const j = me.jump,
        a = p.root.rotation.y,
        tall = p.tall,
        x = p.root.position.x,
        z = p.root.position.z,
        moving = !me.wading && !j && speed > 0.25;
      me.prone = damp(me.prone, moving ? 1 : 0, 3.2, dt);
      me.back = damp(me.back, floating && !me.wading && !j ? 1 : 0, 2.4, dt);
      const was = me.phase % 1;
      me.phase += dt * (moving ? 0.4 + speed * 0.22 : 0.5);
      const u = me.phase % 1,
        b = p.bones,
        root = p.root.position.y;
      if (!me.wading && !j) {
        const pitch =
          me.prone * (1.3 + 0.1 * Math.sin(u * 2 * PI + 0.6)) -
          me.back * PI * 0.505;
        p.body.rotation.x = pitch;
        p.body.position.y =
          (-0.07 - root - 0.82 * tall * Math.cos(pitch)) * me.prone +
          (-0.03 - root) * me.back;
        p.body.position.z =
          -0.6 * tall * Math.sin(pitch) * me.prone + 0.5 * tall * me.back;
      } else if (j) p.body.rotation.x = 0.12;
      if (me.wading && !j) {
        // Pushing through the shallows.
        if (speed > 0.2)
          stir.hull("wader", x, z, a, 0.4, 0.34, 0.04, 0.5 * speed);
        return;
      }
      p.root.updateMatrixWorld(true);
      const put = (out, up, ahead, s, from) =>
        goal.set(
          from.x + Math.cos(a) * out * s + Math.sin(a) * ahead,
          from.y + up,
          from.z - Math.sin(a) * out * s + Math.cos(a) * ahead,
        );
      const aim = (out, up, ahead, s) =>
        pole.set(
          Math.cos(a) * out * s + Math.sin(a) * ahead,
          up,
          -Math.sin(a) * out * s + Math.cos(a) * ahead,
        );
      const chest = new T.Vector3(),
        seat = new T.Vector3();
      b.L_UpperArm.getWorldPosition(chest)
        .add(b.R_UpperArm.getWorldPosition(v))
        .multiplyScalar(0.5);
      b.L_Thigh.getWorldPosition(seat)
        .add(b.R_Thigh.getWorldPosition(v))
        .multiplyScalar(0.5);
      const k = tall / 1.76;
      for (const [n, s] of [
        ["L", 1],
        ["R", -1],
      ]) {
        const w = t * 3.1 + (s > 0 ? 0 : PI),
          arm = at(pull, u),
          leg = at(kick, u),
          mix = (f, g, h) =>
            f.map(
              (c, i) =>
                c * me.prone * (1 - me.back) +
                g[i] * (1 - me.prone) * (1 - me.back) +
                h[i] * me.back,
            );
        const hand = j
            ? [0.5, 0.42, 0.12]
            : mix(
                arm,
                [
                  0.4 + 0.12 * Math.cos(t * 2.6),
                  -0.2,
                  0.28 + 0.12 * Math.sin(t * 2.6),
                ],
                [0.56, 0.02 + 0.02 * Math.sin(t), -0.08],
              ),
          foot = j
            ? [0.12, -0.62, 0.22 + 0.06 * s]
            : mix(
                leg,
                [
                  0.18 + 0.1 * Math.cos(w),
                  -0.72 + 0.08 * Math.sin(w * 2),
                  0.08 + 0.17 * Math.sin(w),
                ],
                [0.12, -0.02 - 0.05 * Math.sin(w * 0.5), 0.86],
              );
        put(...hand.map((c) => c * k), s, chest);
        aim(0.8, j ? 0.2 : -0.5, -0.25, s);
        reach(
          b[n + "_UpperArm"],
          b[n + "_Forearm"],
          b[n + "_Hand"],
          goal.clone(),
          pole.clone(),
        );
        put(...foot.map((c) => c * k), s, seat);
        aim(0.7, me.prone > 0.5 ? -0.6 : 0.2, me.prone > 0.5 ? 0.2 : 1, s);
        reach(
          b[n + "_Thigh"],
          b[n + "_Calf"],
          b[n + "_Foot"],
          goal.clone(),
          pole.clone(),
        );
      }
      // Chin up.
      const up = me.prone * (0.62 - 0.2 * Math.sin(u * 2 * PI + 0.6));
      tip(b.Neck, a, up);
      tip(b.Head, a, up);
      if (j) return;
      const fx = Math.sin(a),
        fz = Math.cos(a);
      stir.hull(
        "swimmer",
        x,
        z,
        a,
        me.prone > 0.5 ? 1.3 : 0.45,
        0.36,
        0.045,
        0.4 * speed,
      );
      if (moving) {
        if (was < 0.36 && u >= 0.36) {
          cue("dip", x + fx * 0.4, z + fz * 0.4, 0.55);
          for (const s of [-1, 1])
            stir.splash(
              x + fx * 0.45 + fz * s * 0.3,
              z + fz * 0.45 - fx * s * 0.3,
              0.14,
              { quiet: true },
            );
        }
        if (was < 0.88 && u >= 0.88) {
          cue("lift", x - fx, z - fz, 0.7);
          stir.splash(x - fx * 1.0, z - fz * 1.0, 0.24, {
            vx: -fx * 0.5,
            vz: -fz * 0.5,
            quiet: true,
          });
        }
      } else if (Math.random() < dt * 1.3)
        stir.touch(
          x + (Math.random() - 0.5) * 0.9,
          z + (Math.random() - 0.5) * 0.9,
          0.14,
          -0.014,
        );
    },
    // Water runs off for a while after climbing out.
    dry(dt, p, away) {
      if (me.drip <= 0) return;
      me.drip -= dt;
      if (away > 30 || Math.random() > dt * me.drip * 5) return;
      const y = p.root.position.y;
      stir.drop(
        p.root.position.x + (Math.random() - 0.5) * 0.4,
        y + 0.4 + Math.random() * 0.8,
        p.root.position.z + (Math.random() - 0.5) * 0.4,
        0,
        0,
        0,
        0.009,
      );
      if (Math.random() < 0.18)
        cue("drip", p.root.position.x, p.root.position.z);
    },
  };
}
