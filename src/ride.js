// The Hubers' other horse: saddled, at the rail by the farm, and in no hurry.
import * as T from "three";
import { Kit } from "./kit.js";
import { makeBeast } from "./beast.js";
import { footing, underfoot } from "./map.js";
import { height } from "./terrain.js";
import { cue } from "./sound.js";
const PI = Math.PI,
  damp = T.MathUtils.damp;
const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
export function makeHorse(scene, materials) {
  const me = {
      x: 0,
      z: 0,
      a: 0,
      y: null,
      speed: 0,
      steps: 0,
      snort: 9,
      slope: 0,
    },
    tack = new Kit(),
    hold = [new T.Vector3(), new T.Vector3()],
    feet = [new T.Vector3(), new T.Vector3()],
    elbows = new T.Vector3(),
    knees = new T.Vector3(),
    toes = new T.Vector3(),
    v = new T.Vector3();
  let beast = null,
    saddle = null;
  const seat = 1.5;
  tack.place(0, 0, 0);
  // Blanket, seat, pommel and cantle, in the horse's own frame.
  const blanket = new T.CylinderGeometry(
    0.315,
    0.315,
    0.72,
    22,
    1,
    true,
    -1.25,
    2.5,
  )
    .rotateZ(PI / 2)
    .rotateY(PI / 2);
  tack.add("cloth", blanket, 0, seat - 0.325, 0, 0, 0, 0, 0x7a2f28);
  tack.add(
    "leaf",
    new T.CylinderGeometry(0.335, 0.335, 0.5, 20, 1, true, -0.95, 1.9)
      .rotateZ(PI / 2)
      .rotateY(PI / 2),
    0,
    seat - 0.325,
    0.02,
    0,
    0,
    0,
    0x5d3820,
  );
  tack.add(
    "leaf",
    new T.SphereGeometry(1, 16, 10).scale(0.07, 0.11, 0.05),
    0,
    seat + 0.0,
    0.25,
    -0.35,
    0,
    0,
    0x4a2b18,
  );
  tack.add(
    "leaf",
    new T.SphereGeometry(1, 18, 10).scale(0.16, 0.09, 0.05),
    0,
    seat - 0.0,
    -0.23,
    0.35,
    0,
    0,
    0x4a2b18,
  );
  for (const s of [-1, 1]) {
    tack.box(
      "leaf",
      0.012,
      0.55,
      0.045,
      s * 0.345,
      seat - 0.5,
      0.08,
      0x4a2b18,
      0,
      0,
      s * 0.06,
    );
    tack.add(
      "metal",
      new T.TorusGeometry(0.062, 0.009, 6, 14),
      s * 0.365,
      seat - 0.82,
      0.08,
      0,
      0,
      0,
      0xb9b9b4,
    );
  }
  let shown = true;
  const reins = new T.Line(
    new T.BufferGeometry().setAttribute(
      "position",
      new T.BufferAttribute(new Float32Array(18), 3),
    ),
    new T.LineBasicMaterial({ color: 0x3a2214 }),
  );
  reins.frustumCulled = false;
  scene.add(reins);
  const ready = makeBeast("Horse_Brown_01", "horse_", 1).then((o) => {
    beast = o;
    saddle = tack.build(materials);
    o.root.add(saddle);
    o.root.visible = shown;
    scene.add(o.root);
  });
  return {
    ready,
    state: me,
    show(on) {
      if (on === shown) return;
      shown = on;
      me.y = null;
      reins.visible = on;
      if (beast) beast.root.visible = on;
    },
    get here() {
      return !!beast;
    },
    // Before the rider is placed: where the horse is this frame.
    update(dt, t, s, rider, speed) {
      if (!beast || !s.horse) return;
      const riding = s.riding && rider;
      const to = riding || s.horse,
        far = Math.hypot(to.x - me.x, to.z - me.z) > 6;
      const e = far || riding ? 1 : 1 - Math.exp(-dt * 8);
      me.x += (to.x - me.x) * e;
      me.z += (to.z - me.z) * e;
      me.a += turn(me.a, to.a) * (far ? 1 : 1 - Math.exp(-dt * 9));
      const fx = Math.sin(me.a),
        fz = Math.cos(me.a),
        front = footing(me.x + fx * 0.75, me.z + fz * 0.75),
        back = footing(me.x - fx * 0.75, me.z - fz * 0.75),
        y = (front + back) / 2;
      me.y = me.y == null || far ? y : damp(me.y, y, 14, dt);
      me.slope = damp(me.slope, Math.atan2(front - back, 1.5), 9, dt);
      me.speed = riding ? damp(me.speed, speed, 8, dt) : 0;
      beast.root.position.set(me.x, me.y, me.z);
      beast.root.rotation.set(-me.slope, me.a, 0, "YXZ");
      const idle = me.speed < 0.2;
      beast.pose(dt, t, {
        speed: me.speed,
        graze: idle && !riding && Math.sin(t * 0.11) > 0.15 ? 0.95 : 0,
        nod: idle ? 0.05 : 0.1 + 0.05 * Math.sin(t * 6),
        droop: 1 - Math.min(0.45, me.speed * 0.06),
        wag: idle && Math.sin(t * 0.7) > 0.8 ? 0.5 : 0.08,
        look: idle ? Math.sin(t * 0.37) * 0.5 : 0,
      });
      if (beast.steps !== me.steps) {
        me.steps = beast.steps;
        const kind = underfoot(me.x, me.z);
        cue(
          ["cobble", "paved", "wood", "ice"].includes(kind) ? "hoof" : "clop",
          me.x,
          me.z,
          0.75 + Math.min(0.5, me.speed * 0.07),
        );
      }
      if ((me.snort -= dt) < 0) {
        me.snort = 14 + Math.random() * 26;
        cue("snort", me.x + fx, me.z + fz, 0.8);
      }
      beast.root.updateMatrixWorld(true);
      // Reins from the bit to the hands, or to the pommel.
      const p = reins.geometry.attributes.position,
        [bit, bit2] = [v.clone(), v.clone()];
      beast.bones.Head.getWorldPosition(v);
      for (const [i, sgn, o] of [
        [0, 1, bit],
        [1, -1, bit2],
      ]) {
        o.copy(v);
        o.x += fx * 0.24 + fz * 0.08 * sgn;
        o.y -= 0.2;
        o.z += fz * 0.24 - fx * 0.08 * sgn;
        const h = riding
          ? hold[i]
          : saddle.localToWorld(hold[i].set(0.05 * sgn, seat + 0.1, 0.3));
        p.setXYZ(i ? 5 : 0, o.x, o.y, o.z);
        p.setXYZ(
          i ? 4 : 1,
          (o.x + h.x) / 2,
          (o.y + h.y) / 2 - 0.08,
          (o.z + h.z) / 2,
        );
        p.setXYZ(i ? 3 : 2, h.x, h.y, h.z);
      }
      p.needsUpdate = true;
    },
    // Sit the rider, and return what their hands and feet hold.
    carry(q) {
      const bob = beast ? beast.root.children[0].position.y : 0,
        at = (o, x, y, z) => beast.root.localToWorld(o.set(x, y + bob, z));
      at(q.root.position, 0, seat - 0.44 * (q.tall / 1.76), -0.06);
      q.root.rotation.y = me.a;
      for (const [i, s] of [
        [0, 1],
        [1, -1],
      ]) {
        at(hold[i], 0.07 * s, seat + 0.2, 0.36);
        at(feet[i], 0.4 * s, seat - 0.74, 0.1);
      }
      const c = Math.cos(me.a),
        n = Math.sin(me.a);
      elbows.set(0, -1, 0).add(v.set(-n * 0.5, 0, -c * 0.5));
      knees.set(n, 0.35, c);
      toes.set(n, 0.12, c);
      return { hands: hold, feet, elbows, knees, toes };
    },
  };
}
export const seen = (h) => [h.x, height(h.x, h.z) + 1.2, h.z];
