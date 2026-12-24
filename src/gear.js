// What comes out of the backpack besides the tent: a torch to hold, and a
// helmet with a lamp on it. One set for each person who has them.
import * as T from "three";
const PI = Math.PI;
export function makeGear() {
  const shell = new T.MeshStandardMaterial({
      roughness: 0.32,
      metalness: 0.02,
    }),
    dark = new T.MeshStandardMaterial({ color: 0x1d2123, roughness: 0.7 }),
    steel = new T.MeshStandardMaterial({
      color: 0x33393c,
      roughness: 0.35,
      metalness: 0.75,
    }),
    glass = new T.MeshBasicMaterial({ color: 0xfff6dc }),
    tones = [0xe06a1c, 0x2f7fb0, 0xd8b021, 0xb8322a, 0xe8e8e2, 0x4b8a4a],
    sets = new Map(),
    v = new T.Vector3(),
    w = new T.Vector3(),
    x = new T.Vector3(),
    y = new T.Vector3(),
    z = new T.Vector3(),
    m = new T.Matrix4(),
    inv = new T.Matrix4();
  function cap(color) {
    const all = new T.Group(),
      paint = shell.clone();
    paint.color.set(color);
    // A smooth dome, a little longer than it is wide, with ridges and vents.
    const dome = new T.SphereGeometry(1, 40, 22, 0, 2 * PI, 0, PI * 0.54),
      p = dome.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const [a, b, c] = [p.getX(i), p.getY(i), p.getZ(i)],
        rib = 1 + 0.028 * Math.exp(-((Math.abs(a) - 0.3) ** 2) * 90) * b;
      p.setXYZ(
        i,
        a * 0.112 * rib,
        b * 0.118 * rib,
        c * 0.138 * rib - (c < 0 ? 0.004 : 0),
      );
    }
    dome.computeVertexNormals();
    const top = new T.Mesh(dome, paint);
    const brim = new T.Mesh(
      new T.TorusGeometry(1, 0.05, 8, 44)
        .rotateX(PI / 2)
        .scale(0.114, 0.12, 0.141),
      paint,
    );
    brim.position.y = -0.012;
    all.add(top, brim);
    for (const s of [-1, 1])
      for (const d of [-0.035, 0.03]) {
        const vent = new T.Mesh(
          new T.CapsuleGeometry(0.007, 0.03, 3, 8).rotateX(PI / 2),
          dark,
        );
        vent.position.set(s * 0.083, 0.076, d);
        vent.rotation.z = -s * 0.75;
        all.add(vent);
      }
    // Straps down past the ears to the chin.
    for (const s of [-1, 1]) {
      const strap = new T.Mesh(
        new T.TubeGeometry(
          new T.CatmullRomCurve3(
            [
              [s * 0.1, -0.005, 0.02],
              [s * 0.082, -0.075, 0.03],
              [s * 0.056, -0.135, 0.055],
              [0, -0.168, 0.066],
            ].map((q) => new T.Vector3(...q)),
          ),
          14,
          0.0055,
          6,
        ),
        dark,
      );
      all.add(strap);
    }
    const band = new T.Mesh(
        new T.TorusGeometry(1, 0.055, 6, 44)
          .rotateX(PI / 2)
          .scale(0.115, 0.11, 0.1405),
        dark,
      ),
      lamp = new T.Mesh(new T.BoxGeometry(0.052, 0.036, 0.03), dark),
      lens = new T.Mesh(new T.CircleGeometry(0.0145, 18), glass);
    band.position.y = 0.026;
    lamp.position.set(0, 0.032, 0.152);
    lens.position.set(0, 0.032, 0.1675);
    all.add(band, lamp, lens);
    all.traverse((o) => o.isMesh && (o.castShadow = true));
    return all;
  }
  function light() {
    const all = new T.Group(),
      barrel = new T.Mesh(
        new T.CylinderGeometry(0.0165, 0.0165, 0.15, 16).rotateX(PI / 2),
        steel,
      ),
      grip = new T.Mesh(
        new T.CylinderGeometry(0.0185, 0.0185, 0.075, 12).rotateX(PI / 2),
        dark,
      ),
      head = new T.Mesh(
        new T.CylinderGeometry(0.03, 0.018, 0.05, 18).rotateX(PI / 2),
        steel,
      ),
      lens = new T.Mesh(new T.CircleGeometry(0.0265, 20), glass);
    head.position.z = 0.095;
    lens.position.z = 0.1205;
    all.add(barrel, grip, head, lens);
    all.traverse((o) => o.isMesh && (o.castShadow = true));
    return all;
  }
  const set = (i) => {
    if (!sets.has(i))
      sets.set(i, { cap: cap(tones[i % tones.length]), light: light() });
    return sets.get(i);
  };
  // Fastened to the figure, so that whatever hides them hides this too.
  function fix(o, root, at, size) {
    if (o.parent !== root) root.add(o);
    m.makeBasis(x, y, z).setPosition(at);
    inv.copy(root.matrixWorld).invert().multiply(m);
    inv.decompose(o.position, o.quaternion, o.scale);
    o.scale.multiplyScalar(size);
    o.visible = true;
  }
  return {
    // Where the light in somebody's right hand should be, and their hand.
    grip(q, dir, out, hand = 1) {
      const a = Math.atan2(dir.x, dir.z),
        s = q.tall / 1.75;
      return out.set(
        q.root.position.x -
          Math.cos(a) * 0.2 * s * hand +
          Math.sin(a) * 0.34 * s,
        q.root.position.y + q.tall * 0.66 + dir.y * 0.18,
        q.root.position.z +
          Math.sin(a) * 0.2 * s * hand +
          Math.cos(a) * 0.34 * s,
      );
    },
    show(i, q, { torch, helmet, dir, left }) {
      if (!torch && !helmet && !sets.has(i)) return;
      const o = set(i);
      o.cap.visible = o.light.visible = false;
      if (!torch && !helmet) return;
      q.root.updateMatrixWorld(true);
      const { Head, REye, LEye } = q.bones,
        palm = q.bones[left ? "L_Hand" : "R_Hand"],
        finger = q.bones[left ? "L_Finger2" : "R_Finger2"];
      if (helmet && Head && REye && LEye) {
        Head.getWorldPosition(v);
        REye.getWorldPosition(w);
        LEye.getWorldPosition(z).add(w).multiplyScalar(0.5);
        // Eyes and neck give the tilt of the head whatever the pose.
        x.copy(LEye.getWorldPosition(x)).sub(w).normalize();
        const eyes = z.clone(),
          up = y.set(0, 1, 0).applyQuaternion(q.root.quaternion);
        z.copy(x).cross(up).normalize();
        const rise = eyes.clone().sub(v),
          ahead = rise.dot(z),
          high = rise.dot(up);
        // A level gaze has the eyes a fixed way ahead of the neck joint.
        const nod = Math.atan2(high, ahead) - 0.62;
        z.applyAxisAngle(x, -nod * 0.8);
        y.copy(z).cross(x).normalize();
        const s = Math.max(0.86, Math.min(1.04, q.tall / 1.72));
        w.copy(eyes)
          .addScaledVector(z, -0.088 * s)
          .addScaledVector(y, 0.052 * s);
        fix(o.cap, q.root, w, s * 1.06);
      }
      if (torch && palm && finger) {
        palm.getWorldPosition(v);
        finger.getWorldPosition(w);
        w.add(v).multiplyScalar(0.5);
        z.copy(dir).normalize();
        x.set(0, 1, 0).cross(z).normalize();
        y.copy(z).cross(x);
        w.addScaledVector(z, 0.03).addScaledVector(y, 0.012);
        fix(o.light, q.root, w, 1);
      }
    },
  };
}
