// Rods, lines and the fish on the end of them.
import * as T from "three";
import { cue } from "./sound.js";
import { loft } from "./craft.js";
const PI = Math.PI;
const skins = {
  perch: [0x3d4a22, 0xc9b45a, 0xb5472a, 7],
  roach: [0x4a5a5e, 0xd5dcd8, 0xb0523a, 0],
  whitefish: [0x566a70, 0xe6ebe8, 0x7b8a8c, 0],
  "lake trout": [0x3f4a3a, 0xd8d2ba, 0xa9683c, 0],
  "Arctic char": [0x3b5148, 0xd9713f, 0xc9502c, 0],
  pike: [0x35432a, 0xd6cf9f, 0x7a5a30, 11],
  Gustav: [0x2b3722, 0xc9c08c, 0x6a4a28, 13],
};
// A fish one meter long, nose toward +z.
function fishShape(kind) {
  const [back, belly, fin, stripes] = skins[kind],
    long = kind === "pike" || kind === "Gustav",
    deep = long ? 0.085 : 0.13;
  const body = loft(1, 26, 14, (t, u) => {
    const a = u * 2 * PI,
      k = Math.max(0.12, Math.sin(PI * Math.min(1, t * 0.92 + 0.08)) ** 0.7);
    return [Math.cos(a) * deep * 0.5 * k, Math.sin(a) * deep * k];
  });
  const at = body.attributes.position,
    tint = new Float32Array(at.count * 3),
    c = new T.Color(),
    d = new T.Color();
  for (let i = 0; i < at.count; i++) {
    const y = at.getY(i) / deep,
      z = at.getZ(i),
      bar = stripes ? Math.max(0, Math.sin(z * stripes * PI)) * 0.45 : 0;
    c.set(back).lerp(
      d.set(belly),
      T.MathUtils.smoothstep(-y + bar * -0.4, -0.35, 0.4) * (1 - bar * 0.6),
    );
    c.toArray(tint, i * 3);
  }
  body.setAttribute("color", new T.BufferAttribute(tint, 3));
  const group = new T.Group(),
    skin = new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.28,
      metalness: 0.25,
      side: T.DoubleSide,
    }),
    fins = new T.MeshStandardMaterial({
      color: fin,
      roughness: 0.5,
      side: T.DoubleSide,
    });
  const flat = (points) => {
    const g = new T.ShapeGeometry(
      new T.Shape(points.map(([z, y]) => new T.Vector2(z, y))),
    );
    group.add(new T.Mesh(g.rotateY(-PI / 2), fins));
  };
  group.add(new T.Mesh(body, skin));
  flat([
    [-0.44, 0.015],
    [-0.6, 0.12],
    [-0.56, 0],
    [-0.6, -0.12],
    [-0.44, -0.015],
  ]);
  const f = long ? -0.32 : -0.02;
  flat([
    [f + 0.14, deep * 0.85],
    [f - 0.02, deep * 1.7],
    [f - 0.14, deep * 0.8],
  ]);
  flat([
    [-0.2, -deep * 0.7],
    [-0.32, -deep * 1.5],
    [-0.34, -deep * 0.6],
  ]);
  const eye = new T.MeshStandardMaterial({ color: 0x0d0d0c, roughness: 0.1 });
  for (const s of [-1, 1]) {
    const e = new T.Mesh(new T.SphereGeometry(0.011, 8, 6), eye);
    e.position.set(s * deep * 0.33, deep * 0.24, 0.41);
    group.add(e);
  }
  group.traverse((n) => n.isMesh && (n.castShadow = true));
  return group;
}
export function makeAngling(scene, stir) {
  const wood = new T.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 0.35 }),
    cork = new T.MeshStandardMaterial({ color: 0xc09a6a, roughness: 0.9 }),
    metal = new T.MeshStandardMaterial({
      color: 0x8a9094,
      roughness: 0.3,
      metalness: 0.8,
    }),
    red = new T.MeshStandardMaterial({ color: 0xc92a16, roughness: 0.35 }),
    white = new T.MeshStandardMaterial({ color: 0xf4f1e8, roughness: 0.35 }),
    thread = new T.LineBasicMaterial({
      color: 0xdfe8ea,
      transparent: true,
      opacity: 0.55,
    });
  const shapes = {},
    N = 14,
    R = 2.7,
    tip = new T.Vector3(),
    end = new T.Vector3();
  // Rod along +z from the lower hand, bowing a little under its own weight.
  const bow = (z) => -0.022 * z * z;
  function outfit() {
    const rod = new T.Group(),
      pts = Array.from(
        { length: 9 },
        (_, i) => new T.Vector3(0, bow((i / 8) * R), (i / 8) * R),
      ),
      tube = new T.TubeGeometry(new T.CatmullRomCurve3(pts), 26, 0.011, 6);
    // Taper toward the tip.
    const p = tube.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const z = p.getZ(i),
        k = 1 - 0.78 * T.MathUtils.clamp(z / R, 0, 1);
      p.setX(i, p.getX(i) * k);
      p.setY(i, bow(z) + (p.getY(i) - bow(z)) * k);
    }
    rod.add(new T.Mesh(tube, wood));
    const grip = new T.Mesh(
      new T.CylinderGeometry(0.017, 0.019, 0.62, 10).rotateX(PI / 2),
      cork,
    );
    grip.position.z = 0.05;
    const reel = new T.Mesh(
      new T.CylinderGeometry(0.04, 0.04, 0.035, 16).rotateZ(PI / 2),
      metal,
    );
    reel.position.set(0, -0.06, 0.2);
    rod.add(grip, reel);
    rod.rotation.order = "YXZ";
    const float = new T.Group();
    for (const [m, y, h] of [
      [red, 0.035, 0],
      [white, -0.012, 1],
    ])
      float.add(
        new T.Mesh(
          new T.SphereGeometry(
            0.05,
            14,
            8,
            0,
            PI * 2,
            h * (PI / 2),
            PI / 2,
          ).translate(0, y * 0.2, 0),
          m,
        ),
      );
    const stick = new T.Mesh(new T.CylinderGeometry(0.006, 0.006, 0.17), red);
    stick.position.y = 0.09;
    float.add(stick);
    const line = new T.Line(
      new T.BufferGeometry().setAttribute(
        "position",
        new T.BufferAttribute(new Float32Array(N * 3), 3),
      ),
      thread,
    );
    line.frustumCulled = false;
    rod.traverse((n) => n.isMesh && (n.castShadow = true));
    const all = new T.Group();
    all.add(rod, float, line);
    scene.add(all);
    return {
      all,
      rod,
      float,
      line,
      pitch: 0.5,
      flight: 1,
      hands: [new T.Vector3(), new T.Vector3()],
      down: new T.Vector3(0, -1, 0),
      fish: null,
      rung: 0,
      drip: 0,
      seen: 0,
    };
  }
  const kits = new Map();
  let stamp = 0;
  return {
    begin: () => stamp++,
    // `who` is any stable key. Returns where the hands go.
    hold(who, { root, tall, seated, state, to, fish }, dt, t) {
      if (!kits.has(who)) kits.set(who, outfit());
      const k = kits.get(who),
        a = root.rotation.y,
        sin = Math.sin(a),
        cos = Math.cos(a);
      if (k.seen < stamp - 1) {
        Object.assign(k, { flight: 0, pitch: 1.2 });
        cue("whoosh", root.position.x, root.position.z);
      }
      k.seen = stamp;
      k.all.visible = true;
      const size = tall / 1.75,
        forth = (seated ? 0.36 : 0.3) * size,
        up = (seated ? 0.74 : 1.02) * size;
      k.rod.position.set(
        root.position.x + sin * forth - cos * 0.15,
        root.position.y + up,
        root.position.z + cos * forth + sin * 0.15,
      );
      const pull = state === "bite";
      k.pitch = T.MathUtils.damp(
        k.pitch,
        state === "landed" ? 0.95 : pull ? 0.3 : 0.42,
        state === "landed" ? 3 : 5,
        dt,
      );
      k.rod.rotation.set(
        -k.pitch + (pull ? Math.sin(t * 21) * 0.025 : 0),
        a + (pull ? Math.sin(t * 13) * 0.02 : 0),
        0,
      );
      k.rod.updateMatrixWorld(true);
      k.rod.localToWorld(tip.set(0, bow(R), R));
      k.rod.localToWorld(k.hands[0].set(0, 0, 0.3));
      k.rod.localToWorld(k.hands[1].set(0, 0, -0.02));
      k.flight = Math.min(1, k.flight + dt / 0.9);
      const landed = state === "landed" && fish;
      if (landed) {
        if (k.fish?.kind !== fish.kind) {
          k.fish?.model.removeFromParent();
          shapes[fish.kind] ??= fishShape(fish.kind);
          k.fish = { kind: fish.kind, model: shapes[fish.kind].clone() };
          k.all.add(k.fish.model);
          k.rise = 0;
          stir.splash(to[0], to[1], Math.min(1.8, 0.5 + fish.cm / 70), {
            vx: -sin,
            vz: -cos,
          });
        }
        k.rise = Math.min(1, k.rise + dt / 1.1);
        k.drip = k.rise < 1 ? 5 : Math.max(0, k.drip - dt);
        if (k.rise < 1 && t - k.rung > 0.1) {
          k.rung = t;
          cue("reel", root.position.x, root.position.z);
        }
        const e = k.rise * k.rise * (3 - 2 * k.rise),
          l = fish.cm / 100,
          sway = Math.sin(t * 2.3) * 0.05,
          m = k.fish.model;
        end.set(
          to[0] + (tip.x + cos * sway - to[0]) * e,
          (tip.y - 0.7) * e,
          to[1] + (tip.z - sin * sway - to[1]) * e,
        );
        m.visible = true;
        m.scale.setScalar(l);
        // Hanging by the mouth, tail kicking now and then.
        m.rotation.set(
          -PI / 2 +
            Math.sin(t * 17) * 0.16 * Math.max(0, Math.sin(t * 1.9)) ** 3,
          a + PI / 2 + Math.sin(t * 0.9) * 0.5,
          0,
          "YXZ",
        );
        m.position.copy(end).y -= 0.47 * l;
        // It comes up streaming, then drips.
        if (Math.random() < dt * k.drip * 7)
          stir.drop(end.x, end.y - 0.9 * l, end.z, 0, 0, 0, 0.012);
        k.float.visible = false;
      } else {
        if (k.fish) {
          k.fish.model.removeFromParent();
          k.fish = null;
          stir.splash(to[0], to[1], 0.6);
        }
        k.float.visible = true;
        const f = k.flight,
          dip = pull
            ? -0.09 - 0.05 * Math.sin(t * 15)
            : Math.sin(t * 1.7) * 0.012;
        end.set(
          tip.x + (to[0] - tip.x) * f,
          tip.y * (1 - f) + Math.sin(f * PI) * 1.3 + dip * f,
          tip.z + (to[1] - tip.z) * f,
        );
        k.float.position.copy(end);
        k.float.rotation.set(
          Math.sin(t * 1.3) * 0.12,
          0,
          pull ? 0.5 : Math.cos(t * 1.1) * 0.1,
        );
        if (f === 1 && !k.wet) {
          stir.splash(to[0], to[1], 0.12, { quiet: true });
          cue("plip", to[0], to[1]);
        }
        k.wet = f === 1;
        if (pull && t - k.rung > 0.45) {
          k.rung = t;
          stir.splash(to[0], to[1], 0.18 + Math.random() * 0.2);
        }
      }
      const p = k.line.geometry.attributes.position,
        slack = pull || landed ? 0 : 0.5;
      for (let i = 0; i < N; i++) {
        const u = i / (N - 1);
        p.setXYZ(
          i,
          tip.x + (end.x - tip.x) * u,
          tip.y + (end.y + 0.05 - tip.y) * u - Math.sin(u * PI) * slack * 0.6,
          tip.z + (end.z - tip.z) * u,
        );
      }
      p.needsUpdate = true;
      return { hands: k.hands, elbows: k.down };
    },
    // Put away the rods nobody held this time.
    end() {
      for (const k of kits.values())
        if (k.seen !== stamp) {
          k.all.visible = false;
          k.wet = false;
        }
    },
  };
}
