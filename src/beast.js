// Four-legged animals that walk. The models come without any motion, so every
// step is worked out here: paws are planted on the ground and legs bend to suit.
import * as T from "three";
import { glimpse, patience } from "./sight.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { model, texture } from "./assets.js";
import { reach, swing } from "./people.js";
const PI = Math.PI,
  damp = T.MathUtils.damp,
  up = new T.Vector3(0, 1, 0);
const a = new T.Vector3(),
  b = new T.Vector3(),
  c = new T.Vector3(),
  target = new T.Vector3(),
  pole = new T.Vector3(),
  q = new T.Quaternion(),
  turn = new T.Quaternion();
export async function makeBeast(name, prefix, scale = 1) {
  // Either the name of a model, or a figure made elsewhere, in meters.
  const own = typeof name !== "string",
    src = own ? name : (await model(`people/${name}.glb`)).scene,
    map = own ? null : texture(`people/${name}_body.webp`, true, false),
    figure = own ? name : clone(src),
    root = new T.Group(),
    body = new T.Group(),
    bones = {};
  if (map) map.flipY = true;
  figure.traverse((n) => {
    if (n.isMesh && !own) {
      n.material = new T.MeshStandardMaterial({
        map,
        roughness: 0.9,
        alphaTest: 0.4,
      });
      n.castShadow = true;
      n.frustumCulled = false;
    }
    if (n.name.startsWith(prefix)) bones[n.name.slice(prefix.length)] = n;
  });
  figure.scale.setScalar((own ? 1 : 0.01) * scale);
  body.add(figure);
  root.add(body);
  root.updateMatrixWorld(true);
  const where = (n) => bones[n].getWorldPosition(new T.Vector3()),
    rest = new Map(Object.values(bones).map((n) => [n, n.quaternion.clone()]));
  const legs = [
    ["L_UpperArm", "L_Forearm", "L_Hand", "L_Finger0", 0],
    ["R_UpperArm", "R_Forearm", "R_Hand", "R_Finger0", 0.5],
    ["L_Thigh", "L_Calf", "L_Foot", "L_Toe0", 0.5],
    ["R_Thigh", "R_Calf", "R_Foot", "R_Toe0", 0],
  ].map(([top, mid, end, tip, phase], i) => {
    const p = [top, mid, end, tip].map(where),
      line = p[2].clone().sub(p[0]).normalize(),
      out = p[1].clone().sub(p[0]);
    out.addScaledVector(line, -out.dot(line)).normalize();
    return {
      bones: [top, mid, end, tip].map((n) => bones[n]),
      at: p[2],
      toe: p[3].clone().sub(p[2]),
      pole: out,
      phase,
      hind: i > 1,
    };
  });
  const hip = where("L_Thigh"),
    shoulder = where("L_UpperArm"),
    tall = (hip.y + shoulder.y) / 2;
  // Turn a bone about an axis given in the animal's own frame.
  function bend(n, x, y, z, angle) {
    const o = bones[n];
    if (!o || Math.abs(angle) < 0.001) return;
    a.set(x, y, z).applyQuaternion(root.getWorldQuaternion(q));
    o.parent.getWorldQuaternion(turn).invert();
    a.applyQuaternion(turn);
    o.quaternion.premultiply(q.setFromAxisAngle(a, angle));
    o.updateWorldMatrix(false, true);
  }
  const now = { sit: 0, lie: 0, swim: 0, nod: 0, look: 0, phase: 0, wag: 0 };
  let steps = 0,
    owed = Infinity;
  return {
    root,
    bones,
    tall,
    now,
    // Counts paws set down, for footsteps.
    get steps() {
      return steps;
    },
    pose(
      dt,
      t,
      {
        speed = 0,
        sit = 0,
        lie = 0,
        swim = 0,
        nod = 0,
        look = 0,
        wag = 0,
        graze = 0,
        shake = 0,
        tilt = 0,
        // How far the tail hangs below where the model carries it.
        droop = 0,
      },
    ) {
      const going = Math.max(speed, now.swim * 1.1),
        pace = 1.25 + going * (0.62 / Math.max(0.45, tall * 1.7));
      const before = Math.floor(now.phase * 2);
      if (going > 0.05) now.phase += dt * pace;
      if (speed > 0.05 && Math.floor(now.phase * 2) !== before) steps++;
      // Every joint takes working out, so only for somebody to see.
      owed += dt;
      if (owed < Infinity && owed <= patience(glimpse(root.position))) return;
      const passed = Math.min(owed, 1);
      owed = 0;
      const ease = (k, v, r = 5) => (now[k] = damp(now[k], v, r, passed));
      ease("sit", sit);
      ease("lie", lie, 3.2);
      ease("swim", swim);
      ease("nod", nod, 4);
      ease("look", T.MathUtils.clamp(look, -1.1, 1.1), 4);
      ease("wag", wag, 4);
      for (const [n, r] of rest) n.quaternion.copy(r);
      const duty = going > 2.4 ? 0.42 : 0.58,
        stride = Math.min(tall * 1.5, (going * duty) / pace);
      const move = Math.min(1, going * 3),
        up_ = Math.sin(now.phase * 4 * PI) * 0.03 * move * tall * 1.6;
      // Sitting tips the back down over the hind paws; lying lowers all of it.
      const pitch = -now.sit * 0.62 + tilt - now.swim * 0.16;
      body.rotation.set(
        pitch,
        0,
        shake * Math.sin(t * 42) * 0.32 +
          Math.sin(now.phase * 2 * PI) * 0.025 * move,
      );
      const lever = shoulder.z;
      body.position.set(
        0,
        up_ -
          now.lie * tall * 0.66 -
          now.sit * tall * 0.13 +
          Math.sin(t * 1.9) * 0.003,
        0,
      );
      // Keep the shoulders over the front paws while the back drops.
      b.set(0, shoulder.y, lever).applyEuler(body.rotation);
      body.position.z += (lever - b.z) * now.sit;
      body.position.y += (shoulder.y - b.y) * now.sit;
      root.updateWorldMatrix(true, true);
      const yaw = root.getWorldQuaternion(new T.Quaternion());
      for (const l of legs) {
        const p = (now.phase + l.phase) % 1,
          stance = p < duty,
          k = stance ? p / duty : (p - duty) / (1 - duty),
          reachOut = (stance ? 0.5 - k : k - 0.5) * stride * move,
          lift = stance
            ? 0
            : Math.sin(k * PI) * tall * (0.13 + going * 0.035) * move;
        target.copy(l.at);
        target.z += reachOut;
        target.y += lift;
        if (l.hind) {
          target.z += now.sit * tall * 0.5 + now.lie * tall * 0.36;
          target.x *= 1 + 0.5 * now.lie + 0.25 * now.sit;
          target.y -= (now.sit * 0.55 + now.lie * 0.7) * l.at.y * 0.8;
        } else {
          target.z += now.lie * tall * 0.62;
          target.y -= now.lie * l.at.y * 0.5;
        }
        if (now.swim > 0.01) {
          const w = now.phase * 2 * PI + l.phase * 2 * PI;
          target.z += Math.cos(w) * tall * 0.26 * now.swim;
          target.y += (Math.sin(w) * 0.16 + 0.22) * tall * now.swim;
        }
        target.applyQuaternion(yaw).add(root.position);
        pole.copy(l.pole).applyQuaternion(yaw);
        reach(l.bones[0], l.bones[1], l.bones[2], target, pole);
        // The paw itself stays flat when planted and folds as it swings.
        c.copy(l.toe);
        const curl =
          (stance ? 0 : Math.sin(k * PI) * 0.9 * move) +
          (l.hind ? 0 : now.lie * -1.05) +
          (l.hind ? (now.sit + now.lie) * -0.95 : 0);
        c.applyAxisAngle(b.set(1, 0, 0), curl).applyQuaternion(yaw);
        l.bones[2].getWorldPosition(a);
        l.bones[3].getWorldPosition(b);
        swing(l.bones[2], b.sub(a), c);
      }
      const down =
        now.nod - pitch * 0.5 + graze * 1.0 + now.lie * 0.1 - now.swim * 0.35;
      for (const [n, k] of [
        ["Neck", 0.4],
        ["Neck1", 0.3],
        ["Head", 0.3],
      ]) {
        bend(n, 1, 0, 0, down * k);
        bend(n, 0, 1, 0, now.look * k);
      }
      if (bones.Tail) {
        bend("Tail", 1, 0, 0, now.lie * -0.35 + 0.18 - droop * 0.75);
        if (droop) bend("Tail1", 1, 0, 0, -droop * 0.45);
        bend("Tail", 0, 1, 0, Math.sin(t * 13) * 0.55 * now.wag);
        bend("Tail1", 0, 1, 0, Math.sin(t * 13 - 0.6) * 0.3 * now.wag);
      }
    },
  };
}
export { up };
