// Things to do and things to look at: the hammock, the telescope, the race
// buoys, market day, the guitar and marshmallows by the fire, and what hangs on
// the wall of your cabin.
import * as T from "three";
import { Kit } from "./kit.js";
import { loft } from "./craft.js";
import { paint } from "./assets.js";
import { random } from "./nature.js";
import {
  hammock,
  telescope,
  trestles,
  campfire,
  isle,
  cabins,
  local,
} from "./town.js";
import { height } from "./terrain.js";
import { course, eventAt } from "./almanac.js";
import { cue } from "./sound.js";
const PI = Math.PI,
  damp = T.MathUtils.damp;
export const eyepiece = [telescope[0], telescope[1]];
const toastColor = [0xf6efe2, 0xe9b25e, 0x7a4320, 0x17110d].map(
  (c) => new T.Color(c),
);
function guitarModel(materials) {
  const kit = new Kit(),
    s = new T.Shape();
  // The figure eight of a small folk guitar.
  s.moveTo(-0.24, 0);
  s.bezierCurveTo(-0.24, 0.21, -0.03, 0.2, 0.0, 0.125);
  s.bezierCurveTo(0.05, 0.16, 0.21, 0.16, 0.21, 0);
  s.bezierCurveTo(0.21, -0.16, 0.05, -0.16, 0, -0.125);
  s.bezierCurveTo(-0.03, -0.2, -0.24, -0.21, -0.24, 0);
  kit.add(
    "timber",
    new T.ExtrudeGeometry(s, { depth: 0.09, bevelEnabled: false }).translate(
      0,
      0,
      -0.045,
    ),
    0,
    0,
    0,
    0,
    0,
    0,
    0xd99a56,
  );
  kit.add(
    "trim",
    new T.CircleGeometry(0.045, 20),
    0.045,
    0,
    0.047,
    0,
    0,
    0,
    0x1b1410,
  );
  kit.box("timber", 0.42, 0.045, 0.02, 0.4, 0, 0.045, 0x5e3a22);
  kit.box("timber", 0.13, 0.065, 0.018, 0.66, 0, 0.035, 0x5e3a22);
  kit.box("beam", 0.02, 0.12, 0.014, -0.12, 0, 0.052, 0x2f2018);
  for (let i = 0; i < 6; i++)
    kit.box(
      "metal",
      0.74,
      0.0016,
      0.0016,
      0.25,
      (i - 2.5) * 0.0075,
      0.062,
      0xdedede,
    );
  return kit.build(materials);
}
export function makeExtras(scene, materials) {
  const rand = random(88),
    kit = new Kit();
  // ------------------------------------------------------------ hammock
  const hy = height(hammock.x, hammock.z),
    half = hammock.span / 2;
  for (const s of [-1, 1]) {
    const x = hammock.x + s * half;
    kit.place(x, height(x, hammock.z), hammock.z);
    kit.pole("beam", 0.075, 2.1, 0, 0.9, 0, 0xa98660, 0, s * -0.07, 0.065, 12);
  }
  const sling = new T.Group(),
    cloth = new T.PlaneGeometry(2.5, 1.25, 30, 44).rotateX(-PI / 2),
    cp = cloth.attributes.position,
    colors = [];
  const flat = Array.from({ length: cp.count }, (_, i) => [
    cp.getX(i),
    cp.getZ(i),
  ]);
  // Empty it hangs in an easy curve. With somebody in it, the middle goes down,
  // the back and knees slope up, and the sides fold in around them.
  function hang(load) {
    flat.forEach(([x, z], i) => {
      const u = x / 1.25,
        empty = -0.72 + 0.52 * u * u + 0.62 * z * z * (0.5 + 0.6 * u * u),
        full =
          -0.775 +
          0.27 * (Math.sqrt(x * x + 0.05) - 0.224) +
          0.272 * Math.abs(u) ** 7 +
          z * z * (1.05 - 0.37 * u ** 4);
      cp.setXYZ(
        i,
        x,
        empty + (full - empty) * load,
        z * (1 - 0.55 * u ** 4) * (1 - 0.14 * load * (1 - u ** 4)),
      );
    });
    cp.needsUpdate = true;
    cloth.computeVertexNormals();
  }
  hang(0);
  for (const [, z] of flat) {
    const c = new T.Color(
      Math.floor((z + 0.625) * 8.8) % 3 ? 0xe9dfc8 : 0xb4553d,
    );
    colors.push(c.r, c.g, c.b);
  }
  cloth.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  cloth.computeVertexNormals();
  const slung = new T.Mesh(cloth, materials.cloth);
  slung.castShadow = slung.receiveShadow = true;
  sling.add(slung);
  const rope = new Kit();
  for (const s of [-1, 1])
    for (let i = -3; i <= 3; i++) {
      const a = new T.Vector3(s * 1.24, -0.2 + 0.62 * (i / 5.4) ** 2, i * 0.09),
        b = new T.Vector3(s * (half - 0.06), 0.28, 0);
      rope.add(
        "cloth",
        new T.TubeGeometry(new T.LineCurve3(a, b), 1, 0.006, 5),
        0,
        0,
        0,
        0,
        0,
        0,
        0xd8ceb4,
      );
    }
  sling.add(rope.build(materials));
  sling.position.set(hammock.x, hy + 1.32, hammock.z);
  scene.add(sling);
  let rock = 0,
    rocking = 0,
    load = 0,
    lain = false;

  // ------------------------------------------------------------ telescope
  const [tx, tz] = telescope,
    ty = height(tx, tz),
    glass = new T.Group(),
    brass = new Kit();
  brass.place(0, 0, 0);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * 2 * PI + 0.4;
    brass.add(
      "timber",
      new T.CylinderGeometry(0.02, 0.026, 1.36, 8),
      Math.sin(a) * 0.24,
      0.64,
      Math.cos(a) * 0.24,
      -0.35,
      a,
      0,
      0x9c6b42,
    );
  }
  brass.pole("metal", 0.035, 0.12, 0, 1.3, 0, 0xc79a45, 0, 0, 0.045, 14);
  const stand = brass.build(materials);
  stand.position.set(tx, ty, tz);
  const tube = new Kit();
  tube.pole("metal", 0.055, 0.72, 0, 0, 0.16, 0xc79a45, PI / 2, 0, 0.05, 20);
  tube.pole("metal", 0.064, 0.06, 0, 0, 0.52, 0x8d6a2c, PI / 2, 0, 0.064, 20);
  tube.pole("metal", 0.034, 0.24, 0, 0, -0.3, 0xc79a45, PI / 2, 0, 0.034, 16);
  tube.pole("trim", 0.026, 0.05, 0, 0, -0.44, 0x17130f, PI / 2, 0, 0.022, 14);
  glass.add(tube.build(materials));
  glass.position.set(tx, ty + 1.42, tz);
  glass.rotation.set(-0.12, 0.1, 0, "YXZ");
  scene.add(stand, glass);

  // ------------------------------------------------------------ market day
  for (const [x, z, a] of trestles) {
    kit.place(x, height(x, z), z, a);
    kit.box("timber", 2.4, 0.05, 1, 0, 0.8, 0, 0xc59a6f);
    for (const s of [-0.95, 0.95])
      for (const f of [-1, 1])
        kit.box("beam", 0.05, 0.92, 0.05, s, 0.4, f * 0.22, 0xa98660, f * 0.42);
  }
  const wares = new Kit();
  trestles.forEach(([x, z, a], n) => {
    wares.place(x, height(x, z), z, a);
    for (const s of [-1.15, 1.15])
      for (const f of [-0.55, 0.6])
        wares.box("beam", 0.05, 2.35, 0.05, s, 1.17, f, 0xc9a77c);
    const stripe = [0x3f5f6e, 0xb4553d, 0x6d7f45][n % 3];
    for (let i = 0; i < 8; i++)
      wares.box(
        "cloth",
        0.32,
        0.02,
        1.75,
        -1.12 + i * 0.32,
        2.4,
        0.05,
        i % 2 ? 0xf0e7d4 : stripe,
        0.2,
      );
    wares.box("cloth", 2.44, 0.42, 0.02, 0, 0.62, 0.52, 0xefe6d2);
    if (n === 0)
      // Honey cake, and the honey that went into it.
      for (let i = 0; i < 4; i++) {
        wares.pole(
          "trim",
          0.15,
          0.09,
          -0.85 + i * 0.36,
          0.88,
          0.18,
          0xb9772f,
          0,
          0,
          0.15,
          20,
        );
        wares.pole(
          "trim",
          0.153,
          0.012,
          -0.85 + i * 0.36,
          0.93,
          0.18,
          0xe5b35c,
          0,
          0,
          0.15,
          20,
        );
        for (let k = 0; k < 2; k++)
          wares.pole(
            "trim",
            0.045,
            0.12,
            0.65 + k * 0.13,
            0.89,
            -0.25 + i * 0.13,
            0xd68a1c,
            0,
            0,
            0.045,
            12,
          );
      }
    else if (n === 1)
      for (let i = 0; i < 9; i++)
        // Cheese, whole wheels and halves.
        wares.pole(
          "trim",
          0.16,
          0.11,
          -0.9 + (i % 5) * 0.42,
          0.88 + Math.floor(i / 5) * 0.115,
          -0.12 + (i % 2) * 0.12,
          [0xe3bf62, 0xd59a3c, 0xeadba6][i % 3],
          0,
          0,
          0.16,
          22,
        );
    else
      for (let i = 0; i < 70; i++)
        wares.ball(
          "leaf",
          0.05 + rand() * 0.025,
          -1 + Math.floor(i / 14) * 0.48 + rand() * 0.34,
          0.87 + rand() * 0.09,
          -0.3 + rand() * 0.66,
          [0xb5342a, 0xd99a2b, 0x86a141, 0x6a3452, 0xd9742c][
            Math.floor(i / 14)
          ],
          1,
        );
  });
  // Bunting from the stalls across to the lamps.
  const line = (a, b, drop) => {
    const c = new T.QuadraticBezierCurve3(
      a,
      a
        .clone()
        .lerp(b, 0.5)
        .setY(Math.min(a.y, b.y) - drop),
      b,
    );
    wares.place(0, 0, 0);
    wares.add(
      "cloth",
      new T.TubeGeometry(c, 20, 0.008, 5),
      0,
      0,
      0,
      0,
      0,
      0,
      0xe8e0cc,
    );
    const n = Math.floor(a.distanceTo(b) / 0.42);
    for (let i = 1; i < n; i++) {
      const p = c.getPoint(i / n),
        g = new T.BufferGeometry();
      g.setAttribute(
        "position",
        new T.Float32BufferAttribute(
          [-0.12, 0, 0, 0.12, 0, 0, 0, -0.26, 0.02],
          3,
        ),
      );
      g.setAttribute("uv", new T.Float32BufferAttribute([0, 0, 1, 0, 0, 1], 2));
      g.computeVertexNormals();
      wares.add(
        "cloth",
        g,
        p.x,
        p.y,
        p.z,
        0,
        Math.atan2(-(b.z - a.z), b.x - a.x),
        0,
        [0xb4553d, 0xe5b35c, 0x3f5f6e, 0x6d7f45, 0xefe6d2][i % 5],
      );
    }
  };
  const poleAt = (x, z) => {
    wares.place(x, height(x, z), z);
    wares.pole("beam", 0.045, 3.6, 0, 1.8, 0, 0xc9a77c);
    return new T.Vector3(x, height(x, z) + 3.5, z);
  };
  const flags = [
    [-12, -2.6],
    [0.6, -4],
    [15.6, -2.8],
  ].map((p) => poleAt(...p));
  line(flags[0], flags[1], 0.7);
  line(flags[1], flags[2], 0.8);
  const market = wares.build(materials);
  scene.add(market);

  // The bench on the island, and a cairn somebody left there.
  {
    const [x, z, a] = isle.bench;
    kit.place(x, height(x, z), z, a);
    for (const s of [-0.62, 0.62])
      kit.box("beam", 0.09, 0.42, 0.36, s, 0.2, 0, 0x8f7050);
    kit.box("timber", 1.7, 0.06, 0.42, 0, 0.44, 0, 0xc59a6f);
    kit.place(isle.x + 1.2, height(isle.x + 1.2, isle.z + 3.2), isle.z + 3.2);
    [0.3, 0.24, 0.19, 0.13, 0.08].reduce((y, r, i) => {
      kit.add(
        "stone",
        new T.IcosahedronGeometry(r, 1).scale(1.15, 0.55, 1),
        0.02 * i,
        y + r * 0.5,
        0,
        0,
        i * 1.3,
        0,
        [0xa9a39a, 0x8d8880, 0xbdb6aa][i % 3],
      );
      return y + r * 0.92;
    }, 0);
  }
  scene.add(kit.build(materials));

  // ------------------------------------------------------------ race buoys
  const buoys = course.buoys.map(([x, z], i) => {
    const k = new Kit();
    k.add(
      "trim",
      new T.SphereGeometry(0.42, 20, 14),
      0,
      0.14,
      0,
      0,
      0,
      0,
      0xe2601f,
    );
    k.pole("trim", 0.43, 0.09, 0, 0.16, 0, 0xf5f1e6, 0, 0, 0.43, 20);
    k.pole("metal", 0.018, 1.3, 0, 1.1, 0, 0xd8d8d8);
    k.box(
      "cloth",
      0.42,
      0.28,
      0.012,
      0.22,
      1.58,
      0,
      [0xe2601f, 0xf5c842, 0x3f7f9c][i],
    );
    const g = k.build(materials);
    g.position.set(x, 0, z);
    scene.add(g);
    return g;
  });

  // ------------------------------------------------------------ by the fire
  const guitar = guitarModel(materials),
    stick = new T.Group();
  guitar.visible = false;
  // Kwame's, and the one leaning by your own door.
  const guitars = [guitar, guitar.clone()];
  scene.add(...guitars);
  const twig = new T.Mesh(
      new T.CylinderGeometry(0.005, 0.009, 1.15, 6).rotateX(PI / 2),
      new T.MeshStandardMaterial({ color: 0x5b4330, roughness: 1 }),
    ),
    mallow = new T.Mesh(
      new T.CapsuleGeometry(0.022, 0.018, 6, 14).rotateX(PI / 2),
      new T.MeshStandardMaterial({ roughness: 0.8 }),
    );
  twig.position.z = 0.575;
  mallow.position.z = 1.13;
  const supper = new T.Mesh(
      loft(1, 22, 12, (t, u) => {
        const a = u * 2 * PI,
          k =
            t < 0.14
              ? 0.22 + (0.14 - t) * 5
              : 0.22 + 0.8 * Math.sin(PI * ((t - 0.14) / 0.86) ** 0.8);
        return [Math.cos(a) * 0.055 * k, Math.sin(a) * 0.13 * k];
      }),
      new T.MeshStandardMaterial({ roughness: 0.45, side: T.DoubleSide }),
    ),
    browned = new T.Color(0xa8703a),
    charred = new T.Color(0x1c1512);
  let sizzled = 0;
  supper.castShadow = true;
  stick.add(twig, mallow, supper);
  stick.visible = false;
  scene.add(stick);
  const hands = [new T.Vector3(), new T.Vector3()],
    elbows = new T.Vector3(),
    tip = new T.Vector3(),
    fy = height(campfire.x, campfire.z);

  // Smoke from the sauna, and steam inside it.
  const puff = paint(64, 64, (g) => {
      const q = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      q.addColorStop(0, "rgba(255,255,255,.5)");
      q.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = q;
      g.fillRect(0, 0, 64, 64);
    }),
    cloud = (parent, n) =>
      Array.from({ length: n }, (_, i) => {
        const s = new T.Sprite(
          new T.SpriteMaterial({
            map: puff,
            transparent: true,
            depthWrite: false,
          }),
        );
        s.userData.k = i / n;
        parent.add(s);
        return s;
      });
  const chimneys = cabins.map((b) => {
    const [x, z] = local([b.x, b.z, b.a], b.w * 0.24, -b.d * 0.18);
    return { x, z, y: height(b.x, b.z) + (b.key === "sauna" ? 5.2 : 6.6) };
  });
  const smoke = chimneys.map(() => cloud(scene, 6)),
    breath = cloud(scene, 7);
  let steam = null,
    burst = 0;
  return {
    guitar,
    sling,
    // Hang things in rooms as they are built.
    furnish(key, room) {
      if (key === "sauna") steam = cloud(room.scene, 14);
      if (key === "mycabin") room.wall = makeWall(room);
      if (key === "bakery") room.dough = makeDough(room);
    },
    // Someone at the fire with a guitar on their knee. Returns their hands.
    strum(p, t, own = 0, lift = 0) {
      const guitar = guitars[own];
      const a = p.root.rotation.y,
        { x, y, z } = p.root.position,
        place = (o, out, up, ahead) =>
          o.set(
            x + Math.cos(a) * out + Math.sin(a) * ahead,
            y + up,
            z - Math.sin(a) * out + Math.cos(a) * ahead,
          );
      guitar.visible = true;
      place(guitar.position, -0.07, 0.74 + lift, 0.27);
      guitar.rotation.set(-0.16, a, 0.2, "YXZ");
      guitar.updateMatrixWorld(true);
      const slide = Math.floor(t / 3.33) % 4;
      guitar.localToWorld(hands[0].set(0.32 + slide * 0.045, -0.03, 0.06));
      guitar.localToWorld(
        hands[1].set(0.02, 0.02 + 0.035 * Math.sin(t * 7.2), 0.1),
      );
      elbows.set(0, -1, 0);
      return { hands, elbows };
    },
    // A marshmallow on a stick. `heat` is seconds over the fire.
    toast(p, heat, t, fish) {
      const { x, z } = p.root.position,
        dx = campfire.x - x,
        dz = campfire.z - z,
        d = Math.hypot(dx, dz);
      tip.set(
        campfire.x - (dx / d) * 0.42,
        fy + 0.62 + 0.02 * Math.sin(t * 1.7),
        campfire.z - (dz / d) * 0.42,
      );
      const a = p.root.rotation.y;
      hands[1].set(
        x + Math.sin(a) * 0.46 - Math.cos(a) * 0.12,
        p.root.position.y + 0.82,
        z + Math.cos(a) * 0.46 + Math.sin(a) * 0.12,
      );
      stick.visible = true;
      stick.position.copy(hands[1]);
      stick.lookAt(tip);
      const long = hands[1].distanceTo(tip);
      twig.scale.z = long / 1.15;
      twig.position.z = long / 2;
      mallow.visible = !fish;
      supper.visible = !!fish;
      if (fish) {
        // Raw silver, then brown, then charcoal.
        const k = Math.min(1, heat / 26),
          c = Math.max(0, Math.min(1, (heat - 28) / 16)),
          l = Math.min(0.42, fish.cm / 100);
        supper.position.z = long - 0.02;
        supper.rotation.z = t * 0.5;
        supper.scale.setScalar(l);
        supper.material.color.set(0xaab5a8).lerp(browned, k).lerp(charred, c);
        supper.material.metalness = 0.4 * (1 - k);
        if (t - sizzled > 1.5) {
          sizzled = t;
          cue("sizzle", tip.x, tip.z, 0.5 + k * 0.6);
        }
      }
      mallow.position.z = long;
      mallow.rotation.z = t * 0.8;
      // White, gold, brown, black. Past brown it catches.
      const k = Math.min(2.99, heat < 14 ? heat / 11 : 1 + (heat - 14) / 6),
        i = Math.floor(k);
      mallow.material.color.copy(toastColor[i]).lerp(toastColor[i + 1], k - i);
      mallow.material.emissive.setRGB(
        heat > 19 ? 0.9 : 0.05,
        heat > 19 ? 0.35 : 0.02,
        0,
      );
      mallow.scale.setScalar(1 + Math.min(0.35, heat * 0.022));
      elbows.set(0, -1, 0);
      return { hands: [null, hands[1]], elbows };
    },
    hiss() {
      burst = 1;
      cue("hiss", 1.9, 0.5);
    },
    begin() {
      for (const g of guitars) g.visible = false;
      stick.visible = false;
    },
    update(
      t,
      dt,
      {
        time,
        me,
        inside,
        stir,
        room,
        warm,
        figure,
        scoping,
        catches,
        photos,
        bake,
      },
    ) {
      market.visible = !!eventAt(time, "market");
      buoys.forEach((b, i) => {
        b.position.y = Math.sin(t * 1.2 + i * 2) * 0.035;
        b.rotation.set(
          Math.sin(t * 0.9 + i) * 0.07,
          i,
          Math.cos(t * 1.1 + i) * 0.07,
        );
        if (Math.random() < 0.01)
          stir.touch(b.position.x, b.position.z, 0.4, -0.01);
      });
      const here =
        inside &&
        me.pose === "sleep" &&
        !me.room &&
        Math.hypot(me.pos[0] - hammock.x, me.pos[1] - hammock.z) < 2.6;
      if (here !== lain) {
        rocking += here ? 0.2 : -0.35;
        lain = here;
        cue("creak", hammock.x, hammock.z);
      }
      const push = here ? 0.045 * Math.sin(t * 1.9) : 0.02 * Math.sin(t * 0.7);
      const bears = T.MathUtils.damp(load, here ? 1 : 0, 6, dt);
      if (Math.abs(bears - load) > 1e-4) hang((load = bears));
      rocking += ((push - rock) * 6.2 - rocking * 0.5) * dt;
      rock += rocking * dt;
      sling.rotation.x = rock;
      if (here && Math.sin(t * 1.9) > 0.9975)
        cue("creak", hammock.x, hammock.z, 0.5);
      glass.visible = !scoping;
      chimneys.forEach((c, n) =>
        smoke[n].forEach((s) => {
          const k = (t * 0.06 + s.userData.k) % 1;
          s.position.set(c.x + k * 2.2, c.y + k * 5, c.z + k * 0.8);
          s.scale.setScalar(0.35 + k * 2);
          s.material.opacity = 0.26 * Math.sin(k * PI);
        }),
      );
      // Steam off warm skin on the way to the lake.
      breath.forEach((s) => {
        s.visible = !room && inside && warm > 0.15 && !!figure;
        if (!s.visible) return;
        const k = (t * 0.5 + s.userData.k) % 1,
          p = figure.root.position;
        s.position.set(
          p.x + Math.sin(s.userData.k * 40) * 0.2 + k * 0.2,
          p.y + 0.8 + k * 1.2,
          p.z + Math.cos(s.userData.k * 40) * 0.2,
        );
        s.scale.setScalar(0.25 + k * 0.7);
        s.material.opacity = 0.2 * warm * Math.sin(k * PI);
      });
      burst = Math.max(0, burst - dt * 0.12);
      if (room?.key === "sauna" && steam)
        for (const s of steam) {
          const k = (t * (0.1 + burst * 0.16) + s.userData.k) % 1;
          s.position.set(
            1.9 +
              Math.sin(s.userData.k * 50 + k * 3) * (0.3 + k * 2.4) -
              k * 1.5,
            1 + k * 1.8,
            0.5 + Math.cos(s.userData.k * 37) * (0.2 + k * 1.6) - k * 0.6,
          );
          s.scale.setScalar(0.5 + k * 2.4);
          s.material.opacity = (0.08 + burst * 0.36) * Math.sin(k * PI);
        }
      if (room?.wall)
        room.wall(catches, [
          ...photos.filter((p) => p.painting),
          ...photos.filter((p) => !p.painting),
        ]);
      room?.dough?.(bake, dt);
    },
  };
}
// What you are making, on Karim's counter and then in his oven.
function makeDough(room) {
  const pale = new T.Color(0xf0dcb4),
    stages = [
      pale,
      new T.Color(0xc98a3c),
      new T.Color(0x7a4420),
      new T.Color(0x1f1612),
    ],
    skin = new T.MeshStandardMaterial({ color: pale, roughness: 0.75 }),
    holder = new T.Group(),
    ball = new T.Mesh(new T.SphereGeometry(0.15, 26, 16), skin),
    forms = { loaf: new T.Group(), braid: new T.Group(), star: new T.Group() },
    add = (to, g, x, y, z, a = 0) => {
      const m = new T.Mesh(g, skin);
      m.position.set(x, y, z);
      m.rotation.y = a;
      m.castShadow = true;
      to.add(m);
    };
  ball.castShadow = true;
  add(
    forms.loaf,
    new T.SphereGeometry(0.13, 22, 14).scale(1.5, 0.75, 0.85),
    0,
    0.06,
    0,
  );
  for (let i = -1; i < 2; i++)
    add(
      forms.loaf,
      new T.CapsuleGeometry(0.013, 0.12, 4, 8).rotateX(PI / 2),
      i * 0.09,
      0.145 - Math.abs(i) * 0.013,
      0,
      0.5,
    );
  for (let i = 0; i < 9; i++)
    for (const s of [-1, 1])
      add(
        forms.braid,
        new T.SphereGeometry(0.055, 14, 10).scale(1.4, 0.85, 0.8),
        (i - 4) * 0.045,
        0.045,
        s * 0.03,
        s * 0.7,
      );
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * 2 * PI;
    add(
      forms.star,
      new T.ConeGeometry(0.062, 0.18, 14).scale(1, 1, 0.6).rotateX(PI / 2),
      Math.sin(a) * 0.1,
      0.04,
      Math.cos(a) * 0.1,
      a,
    );
  }
  add(
    forms.star,
    new T.SphereGeometry(0.09, 16, 10).scale(1, 0.55, 1),
    0,
    0.045,
    0,
  );
  const flour = new T.Mesh(
    new T.CircleGeometry(0.36, 30).rotateX(-PI / 2),
    new T.MeshStandardMaterial({
      color: 0xfaf6ea,
      roughness: 1,
      transparent: true,
      opacity: 0.55,
    }),
  );
  holder.add(ball, flour, ...Object.values(forms));
  room.scene.add(holder);
  let known = 0,
    squash = 0,
    was = null;
  const top = [-1, 0.985, -1.95],
    mouth = [3.1, 0.98, -3.12];
  return (bake, dt) => {
    holder.visible = !!bake || !!was?.out;
    if (!bake) {
      if (was?.step === "oven") {
        // Out it comes, onto the counter, to be looked at.
        cue("door", mouth[0], mouth[2], 0.6);
        cue("crunch", ...[top[0], top[2]], 0.8);
        was = { out: 6 };
      }
      if (was?.out) {
        was.out = Math.max(0, was.out - dt);
        holder.position.set(...top);
        flour.visible = false;
        if (!was.out) was = null;
      } else was = null;
      known = 0;
      return;
    }
    if (bake.step === "knead" && bake.n !== known) {
      known = bake.n;
      squash = 1;
      cue("dough", top[0], top[2]);
    }
    if (bake.step === "oven" && was?.step === "shape")
      cue("door", mouth[0], mouth[2], 0.6);
    squash = Math.max(0, squash - dt * 2.4);
    const flat = Math.sin(Math.min(1, squash) * PI) * 0.45,
      k = Math.min(1, known / 8);
    ball.visible = bake.step !== "oven";
    // It starts out rough and slumped, and firms up as you work it.
    ball.scale.set(
      1.25 - 0.2 * k + flat * 0.6,
      0.55 + 0.25 * k - flat,
      1.1 - 0.05 * k + flat * 0.3,
    );
    ball.position.y = 0.15 * ball.scale.y;
    ball.rotation.y = known * 0.9;
    flour.visible = bake.step !== "oven";
    for (const n in forms)
      forms[n].visible = bake.step === "oven" && bake.shape === n;
    holder.position.set(...(bake.step === "oven" ? mouth : top));
    const heat =
      bake.step === "oven"
        ? Math.min(
            2.99,
            bake.t < 12
              ? bake.t / 14
              : bake.t < 24
                ? 0.86 + (bake.t - 12) / 50
                : 1.1 + (bake.t - 24) / 7,
          )
        : 0;
    skin.color
      .copy(stages[Math.floor(heat)])
      .lerp(stages[Math.floor(heat) + 1], heat % 1);
    // A little spring in the oven.
    const rise =
      bake.step === "oven" ? 0.85 + 0.25 * Math.min(1, bake.t / 14) : 1;
    for (const n in forms) forms[n].scale.setScalar(rise);
    was = { step: bake.step };
  };
}
// The best catch in a frame of honor, and your last three photographs.
function makeWall(room) {
  const side = (x) =>
      room.walls.find((g) => Math.abs(g.userData.normal.x - x) < 0.1),
    left = side(1),
    right = side(-1),
    wood = new T.MeshStandardMaterial({ color: 0x5b3b25, roughness: 0.7 }),
    hang = new T.Group();
  left.add(hang);
  hang.position.set(left.userData.at.x + 0.03, 1.72, 0);
  hang.rotation.y = PI / 2;
  const frames = [-0.52, 0, 0.52].map((u) => {
    const g = new T.Group(),
      rim = new T.Mesh(new T.BoxGeometry(0.48, 0.36, 0.03), wood),
      print = new T.Mesh(
        new T.PlaneGeometry(0.42, 0.3),
        new T.MeshStandardMaterial({ color: 0xd9d2c0, roughness: 0.8 }),
      );
    print.position.z = 0.017;
    g.add(rim, print);
    g.position.set(right.userData.at.x - 0.03, 1.72, u);
    g.rotation.y = -PI / 2;
    right.add(g);
    return print;
  });
  let known = null;
  return (catches = [], photos = []) => {
    const best = catches.reduce((a, c) => (!a || c.cm > a.cm ? c : a), null),
      key = (best ? best.kind + best.cm : "") + photos.map((p) => p.id).join();
    if (key === known) return;
    known = key;
    hang.clear();
    const l = Math.min(1.1, (best?.cm || 60) / 100),
      board = new T.Mesh(
        new T.CylinderGeometry(0.5, 0.5, 0.03, 40)
          .rotateX(PI / 2)
          .scale(l * 0.95 + 0.2, 0.42, 1),
        wood,
      ),
      sign = new T.Mesh(
        new T.PlaneGeometry(0.5, 0.09),
        new T.MeshStandardMaterial({
          roughness: 0.4,
          metalness: 0.3,
          map: paint(512, 92, (g) => {
            g.fillStyle = "#c9a552";
            g.fillRect(0, 0, 512, 92);
            g.fillStyle = "#2d210d";
            g.font = '600 46px "Overpass Variable", sans-serif';
            g.textAlign = "center";
            g.fillText(
              best
                ? `${best.kind[0].toUpperCase() + best.kind.slice(1)}, ${best.cm} cm`
                : "Reserved for a big one",
              256,
              62,
            );
          }),
        }),
      );
    sign.position.set(0, -0.32, 0.03);
    hang.add(board, sign);
    if (best) {
      const fish = new T.Mesh(
        loft(l, 24, 14, (t, u) => {
          const a = u * 2 * PI,
            k =
              t < 0.14
                ? 0.22 + (0.14 - t) * 5
                : 0.22 + 0.8 * Math.sin(PI * ((t - 0.14) / 0.86) ** 0.8);
          return [Math.cos(a) * 0.05 * l * k, Math.sin(a) * 0.125 * l * k];
        }),
        new T.MeshStandardMaterial({
          color:
            { pike: 0x7d8a55, Gustav: 0x6c7a46, perch: 0x9a9a4e }[best.kind] ||
            0xa9b4a6,
          roughness: 0.28,
          metalness: 0.35,
          side: T.DoubleSide,
        }),
      );
      fish.rotation.y = PI / 2;
      fish.position.z = 0.07;
      hang.add(fish);
    }
    frames.forEach((f, i) => {
      const p = photos[i];
      if (!p) return;
      new T.TextureLoader().load(p.url, (m) => {
        m.colorSpace = T.SRGBColorSpace;
        f.material.map?.dispose();
        f.material.map = m;
        f.material.color.set(0xffffff);
        f.material.needsUpdate = true;
      });
    });
  };
}
