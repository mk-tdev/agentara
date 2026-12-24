// Three unhurried ways of getting about: a balloon that goes where the breeze
// does, a cable car over the woods to the hut, and a bicycle with a basket.
import * as T from "three";
import { Kit } from "./kit.js";
import { paint } from "./assets.js";
import { cable, bikeRack } from "./town.js";
import { height } from "./terrain.js";
import { footing } from "./map.js";
import {
  balloonAt,
  cabinAt,
  cabinCount,
  cableYaw,
  cabinPlan,
  clearance,
  drifting,
  mast,
  rack,
  ropeAt,
} from "./wonders.js";
import { cue } from "./sound.js";
const PI = Math.PI,
  damp = T.MathUtils.damp,
  clamp = T.MathUtils.clamp,
  turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
// Woven willow, over and under.
const wicker = () =>
  paint(128, 128, (g) => {
    g.fillStyle = "#6d4a28";
    g.fillRect(0, 0, 128, 128);
    for (let j = 0; j < 16; j++)
      for (let i = 0; i < 8; i++) {
        const up = (i + j) % 2,
          v = 150 + ((i * 37 + j * 53) % 40);
        const q = g.createLinearGradient(i * 16, 0, i * 16 + 16, 0);
        q.addColorStop(0, "#5b3b1e");
        q.addColorStop(
          0.5,
          up
            ? `rgb(${v + 32},${v - 14},${v - 72})`
            : `rgb(${v - 18},${v - 58},${v - 98})`,
        );
        q.addColorStop(1, "#5b3b1e");
        g.fillStyle = q;
        g.fillRect(i * 16, j * 8 + 1, 16, 6);
      }
  });
function envelope() {
  // From the mouth up over the shoulder to the crown.
  const profile = new T.CatmullRomCurve3(
      [
        [1.05, 0],
        [2.2, 2.1],
        [4.3, 5.1],
        [6.3, 8.6],
        [7.05, 11.9],
        [6.2, 15.2],
        [3.9, 17.4],
        [1.4, 18.2],
        [0.02, 18.3],
      ].map(([r, y]) => new T.Vector3(r, y, 0)),
    ),
    rows = 44,
    gores = 20,
    per = 6,
    cols = gores * per,
    pos = [],
    tint = [],
    index = [],
    c = new T.Color(),
    shades = [0xb8412c, 0xf1e4c6, 0xe0a02c, 0xf1e4c6].map(
      (h) => new T.Color(h),
    );
  for (let i = 0; i <= rows; i++) {
    const p = profile.getPoint(i / rows);
    for (let j = 0; j <= cols; j++) {
      const a = (j / cols) * 2 * PI,
        k = (j % per) / per,
        // Each gore bellies out between its tapes.
        r = p.x * (0.972 + 0.036 * Math.sin(k * PI) ** 0.7);
      pos.push(Math.sin(a) * r, p.y, Math.cos(a) * r);
      const band = i / rows;
      c.copy(shades[Math.floor(j / per) % 4]);
      if (band > 0.5 && band < 0.57) c.set(0x27475a);
      if (band > 0.94) c.set(0xb8412c);
      if (band < 0.07) c.set(0x7d2c20);
      c.multiplyScalar(k === 0 ? 0.62 : 1);
      tint.push(c.r, c.g, c.b);
      if (i && j) {
        const n = i * (cols + 1) + j;
        index.push(n - cols - 2, n - cols - 1, n, n - cols - 2, n, n - 1);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(tint, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
export function makeRides(scene, materials) {
  const mats = {
    ...materials,
    wicker: new T.MeshStandardMaterial({
      map: wicker(),
      roughness: 0.85,
      vertexColors: true,
      side: T.DoubleSide,
    }),
    pane: new T.MeshStandardMaterial({
      color: 0xb9d3da,
      roughness: 0.08,
      metalness: 0.2,
      transparent: true,
      opacity: 0.17,
      depthWrite: false,
      side: T.DoubleSide,
    }),
    paint: new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.34,
      metalness: 0.15,
    }),
  };
  mats.wicker.map.repeat.set(3.2, 3.2);
  const first = flight(scene, mats),
    own = cycle(scene, mats);
  // ---------------------------------------------------------- the cable car
  const works = new Kit();
  const wheels = [];
  for (const [key, u] of [
    ["from", 0],
    ["to", 1],
  ]) {
    const [x, z] = cable[key],
      y = height(x, z),
      top = ropeAt(u) - y;
    works.place(x, y, z, cableYaw);
    works.box("stone", 6.8, 3, 5, 0, -1.4, 0, 0xb0aa9c);
    for (const s of [-1, 1])
      for (const v of [-1, 1])
        works.box(
          "beam",
          0.2,
          top + 1.2,
          0.2,
          s * 3.1,
          (top + 1.2) / 2,
          v * 1.5,
          0x7b5c40,
        );
    works.box("beam", 6.9, 0.18, 0.22, 0, top + 1.1, 1.5, 0x7b5c40);
    works.box("beam", 6.9, 0.18, 0.22, 0, top + 1.1, -1.5, 0x7b5c40);
    for (const s of [-1, 1])
      works.box(
        "shingle",
        4,
        0.08,
        6,
        s * 1.85,
        top + 1.65,
        0,
        0x8d8f8a,
        0,
        0,
        -s * 0.32,
      );
    works.box("metal", 0.5, 0.5, 0.5, 0, top + 0.55, 0, 0x5d6b66);
    const w = new T.Group(),
      k = new Kit();
    k.place(0, 0, 0);
    k.add(
      "metal",
      new T.TorusGeometry(1.86, 0.075, 8, 48).rotateX(PI / 2),
      0,
      0,
      0,
      0,
      0,
      0,
      0x6c7472,
    );
    for (let i = 0; i < 6; i++)
      k.box("metal", 3.7, 0.06, 0.09, 0, 0, 0, 0x7c8482, 0, (i * PI) / 6);
    w.add(k.build(mats));
    w.position.set(x, ropeAt(u) + 0.02, z);
    scene.add(w);
    wheels.push(w);
  }
  {
    const y = height(...mast),
      top = ropeAt(cable.over) - y;
    works.place(mast[0], y, mast[1], cableYaw);
    works.pole(
      "metal",
      0.42,
      top + 1.4,
      0,
      (top + 1.4) / 2 - 0.4,
      0,
      0x7f8b88,
      0,
      0,
      0.24,
      16,
    );
    works.box("metal", 4.5, 0.26, 0.3, 0, top + 0.55, 0, 0x7f8b88);
    for (const s of [-1, 1])
      for (const v of [-0.7, -0.25, 0.25, 0.7])
        works.pole(
          "metal",
          0.17,
          0.08,
          s * 1.9,
          top + 0.24,
          v,
          0x33393a,
          0,
          PI / 2,
          0.17,
          14,
        );
    works.box("trim", 1.8, 1.4, 1.8, 0, 0.1, 0, 0x9a958a);
  }
  const [ax, az] = cable.from,
    [bx, bz] = cable.to,
    sx = Math.cos(cableYaw),
    sz = -Math.sin(cableYaw);
  works.place(0, 0, 0);
  for (const s of [-1.9, 1.9]) {
    const line = new T.CatmullRomCurve3(
      Array.from({ length: 80 }, (_, i) => {
        const u = i / 79;
        return new T.Vector3(
          ax + (bx - ax) * u + sx * s,
          ropeAt(u),
          az + (bz - az) * u + sz * s,
        );
      }),
    );
    works.add(
      "metal",
      new T.TubeGeometry(line, 160, 0.035, 5),
      0,
      0,
      0,
      0,
      0,
      0,
      0x3a3f42,
    );
  }
  scene.add(works.build(mats));
  // A proper gondola: a rounded body lofted from sill to roof, tinted wraparound
  // windows in dark frames, sliding doors, and a sprung arm up to the rope.
  const w = cabinPlan.wide,
    d = cabinPlan.long,
    tall = 2.12;
  // Half width and half length at a height, tucked in at the floor and roof.
  const outline = [
    [-0.16, 0.6, 0.72],
    [-0.1, 0.74, 0.84],
    [0.06, 0.875, 0.965],
    [0.34, 0.93, 1.05],
    [0.7, 0.95, 1.085],
    [1.1, 0.935, 1.07],
    [1.55, 0.89, 1.01],
    [1.86, 0.82, 0.93],
    [2.0, 0.74, 0.85],
    [2.09, 0.58, 0.69],
    [tall, 0.3, 0.38],
    [tall + 0.01, 0.01, 0.01],
  ];
  const girth = (y) => {
    let i = 1;
    while (i < outline.length - 1 && outline[i][0] < y) i++;
    const [y0, a0, b0] = outline[i - 1],
      [y1, a1, b1] = outline[i],
      k = clamp((y - y0) / (y1 - y0), 0, 1);
    return [a0 + (a1 - a0) * k, b0 + (b1 - b0) * k];
  };
  // A rounded rectangle, so the corners are curves and the sides nearly flat.
  const ringAt = (a, y, grow = 0) => {
    const [u, v] = girth(y),
      c = Math.cos(a),
      s = Math.sin(a),
      k = (Math.abs(c) ** 4.6 + Math.abs(s) ** 4.6) ** (-1 / 4.6);
    return [c * k * (u + grow), y, s * k * (v + grow)];
  };
  // Part of the shell between two heights and two angles.
  const skin = (y0, y1, a0, a1, grow = 0, rows = 8, cols = 20) => {
    const pos = [],
      uv = [],
      index = [];
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= cols; i++) {
        const y = y0 + ((y1 - y0) * j) / rows,
          a = a0 + ((a1 - a0) * i) / cols;
        pos.push(...ringAt(a, y, grow));
        uv.push(i / cols, j / rows);
        if (i && j) {
          const n = j * (cols + 1) + i;
          index.push(n - cols - 2, n - 1, n - cols - 1, n - cols - 1, n - 1, n);
        }
      }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  };
  const strip = (points, r) =>
    new T.TubeGeometry(
      new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p))),
      points.length * 3,
      r,
      6,
    );
  Object.assign(mats, {
    // Lacquer outside, and the same sheet seen from the bench.
    body: new T.MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.3,
      metalness: 0.25,
      clearcoat: 1,
      clearcoatRoughness: 0.12,
      side: T.DoubleSide,
    }),
    tinted: new T.MeshPhysicalMaterial({
      color: 0x27383f,
      roughness: 0.05,
      metalness: 0.1,
      clearcoat: 1,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
      side: T.DoubleSide,
      envMapIntensity: 1.7,
    }),
  });
  const plates = paint(1024, 128, (g) => {
    g.clearRect(0, 0, 1024, 128);
    g.fillStyle = "#f4efe2";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = '800 92px "Overpass Variable", sans-serif';
    for (let i = 0; i < cabinCount; i++)
      g.fillText(String(i + 1), 51 + i * 102.4, 70);
  });
  const car = (color, i) => {
    const k = new Kit();
    k.place(0, 0, 0);
    const put = (mat, g, c) => k.add(mat, g, 0, 0, 0, 0, 0, 0, c),
      all = [0, 2 * PI],
      band = 0x23292c;
    // Undertray, painted skirt with a pale line round it, and the roof.
    put("body", skin(-0.16, 0.1, ...all, 0, 5, 72), 0x2b3134);
    put("body", skin(0.1, 0.74, ...all, 0, 10, 72), color);
    put("body", skin(0.6, 0.655, ...all, 0.007, 1, 72), 0xf1ece0);
    put("body", skin(1.83, tall + 0.01, ...all, 0, 9, 72), 0xe9e7e0);
    put("body", skin(1.79, 1.86, ...all, 0.006, 2, 72), band);
    put("body", skin(0.72, 0.79, ...all, 0.006, 2, 72), band);
    put("tinted", skin(0.78, 1.8, ...all, -0.006, 10, 72), 0xffffff);
    // Rubber-edged posts between the panes: corners, and either side of a door.
    const door = 0.36;
    for (const a of [0.86, PI - 0.86, PI + 0.86, 2 * PI - 0.86])
      put("body", skin(0.76, 1.82, a - 0.05, a + 0.05, 0.004, 10, 3), band);
    for (const m of [0, PI]) {
      for (const s of [-1, 1])
        put(
          "body",
          skin(
            0.12,
            1.82,
            m + s * door - 0.026,
            m + s * door + 0.026,
            0.005,
            14,
            2,
          ),
          band,
        );
      put("body", skin(0.12, 1.82, m - 0.008, m + 0.008, 0.006, 14, 1), band);
      // Handles, and the rail the doors run on.
      for (const s of [-0.07, 0.07]) {
        const p = ringAt(m + s, 0.98, 0.03);
        k.box("metal", 0.025, 0.26, 0.025, ...p, 0xc9cecd);
      }
      put(
        "metal",
        skin(0.1, 0.125, m - 0.62, m + 0.62, 0.022, 1, 14),
        0xaab0af,
      );
    }
    // Racks for skis and poles on the uphill and downhill ends.
    for (const m of [PI / 2, -PI / 2])
      for (const y of [0.4, 0.86])
        for (const s of [-1, 1]) {
          const p = ringAt(m + s * 0.3, y, 0.055);
          k.box("metal", 0.2, 0.05, 0.12, ...p, 0x8e9695);
        }
    // Floor, benches with padded seats and backs, and a pole to hold.
    k.box("body", w - 0.16, 0.05, d - 0.16, 0, 0.09, 0, 0x565d5f);
    for (let n = -4; n <= 4; n++)
      k.box("metal", 0.012, 0.012, d - 0.5, n * 0.16, 0.12, 0, 0x7b8382);
    for (const s of [-1, 1]) {
      k.box("body", w - 0.28, 0.07, 0.4, 0, 0.485, s * 0.83, 0x8a3b2c);
      k.box(
        "body",
        w - 0.36,
        0.42,
        0.05,
        0,
        0.79,
        s * 0.985,
        0x8a3b2c,
        s * 0.1,
      );
      k.box("body", w - 0.26, 0.34, 0.03, 0, 0.29, s * 0.68, 0x3a4144);
      k.box("body", 0.012, 0.075, 0.4, 0, 0.487, s * 0.83, 0x5f271d);
    }
    // The hanger: a bent arm, a damper, and the grip that bites the rope.
    put(
      "metal",
      strip(
        [
          [0, 2.08, 0],
          [0, 2.35, 0],
          [0.03, 2.7, 0],
          [0.05, 3.1, 0],
          [0.02, 3.4, 0],
          [0, 3.52, 0],
        ],
        0.045,
      ),
      0x59625f,
    );
    k.box("metal", 0.34, 0.07, 0.62, 0, 2.15, 0, 0x4b5351);
    for (const s of [-1, 1]) {
      k.pole("metal", 0.026, 0.42, 0, 2.31, s * 0.17, 0x9da5a3, s * 0.5);
      k.pole(
        "metal",
        0.05,
        0.05,
        0,
        3.6,
        s * 0.15,
        0x2f3535,
        0,
        PI / 2,
        0.05,
        16,
      );
    }
    k.box("metal", 0.13, 0.13, 0.46, 0, 3.52, 0, 0x3f4746);
    k.box("metal", 0.07, 0.1, 0.2, 0.07, 3.6, 0, 0xc09a33);
    const g = new T.Group();
    g.add(k.build(mats));
    // A number at each end, below the glass.
    for (const m of [PI / 2, -PI / 2]) {
      const plate = new T.PlaneGeometry(0.34, 0.4),
        q = plate.attributes.uv;
      for (let j = 0; j < 4; j++) q.setX(j, (i + q.getX(j)) / cabinCount);
      const o = new T.Mesh(
        plate,
        new T.MeshStandardMaterial({
          map: plates,
          transparent: true,
          roughness: 0.5,
          depthWrite: false,
        }),
      );
      const p = ringAt(m, 0.36, 0.012);
      o.position.set(...p);
      o.rotation.set(0, m > 0 ? 0 : PI, 0);
      g.add(o);
    }
    scene.add(g);
    return g;
  };
  // One company, one livery: two shades of it, turn and turn about.
  const colors = [0x9c1f1a, 0x7d1814],
    cars = Array.from({ length: cabinCount }, (_, i) => car(colors[i % 2], i));
  let lifted = null,
    clack = 0;
  const stand = new Kit();
  stand.place(bikeRack[0], footing(...bikeRack), bikeRack[1], bikeRack[2]);
  for (const u of [-0.35, 0.35, 1.05])
    stand.add(
      "metal",
      new T.TorusGeometry(0.32, 0.022, 8, 24, PI),
      u,
      0.32,
      0.62,
      0,
      PI / 2,
      0,
      0x4d5653,
    );
  stand.box("metal", 1.7, 0.04, 0.04, 0.35, 0.02, 0.62, 0x4d5653);
  scene.add(stand.build(mats));
  // Whatever other visitors have out, made when it is first needed.
  const more = [];
  return {
    air: first.air,
    cars,
    bike: own.ride,
    basket: first.basket,
    // Someone on the downhill bench of cabin `i`, or their bag beside them.
    cabin(i, out, bag, place = 0) {
      const o = cars[i];
      if (!o) return null;
      o.updateMatrixWorld(true);
      out.set(...(bag ? cabinPlan.bag : cabinPlan.seat));
      // Two benches, face to face, and two places on each.
      if (place > 1 && !bag) out.x -= 0.5;
      if (place % 2) out.set(-out.x, out.y, -out.z);
      return o.localToWorld(out);
    },
    // Seated passengers face up the line, into the cabin.
    cabinYaw: cableYaw + cabinPlan.face,
    update(t, dt, s) {
      const paused = !s.speed;
      // One balloon stands in the meadow, however many people could take it.
      const home = balloonAt(s),
        crowded =
          home.state === "rest" &&
          s.people[50].room !== "balloon" &&
          s.people.some(({ gear }) => {
            const b = gear?.balloon && balloonAt(gear);
            return (
              b &&
              b.state !== "rest" &&
              Math.hypot(b.x - home.x, b.z - home.z) < clearance
            );
          });
      first.update(t, dt, s, crowded);
      // Cabins.
      const now = s.lift || 0;
      if (lifted == null || Math.abs(now - lifted) > 4) lifted = now;
      lifted += dt;
      lifted += (now - lifted) * (1 - Math.exp(-dt * 0.8));
      cars.forEach((o, i) => {
        const q = cabinAt(lifted, i),
          moving = q.q > 9 && q.q < 87 ? 1 : 0.2;
        o.position.set(q.x, q.y, q.z);
        o.rotation.set(
          Math.sin(t * 0.9 + i) * 0.012 * moving,
          cableYaw,
          Math.sin(t * 0.7 + i * 2) * 0.02 * moving,
          "YXZ",
        );
      });
      wheels.forEach((w, i) => (w.rotation.y += dt * 1.1 * (i ? -1 : 1)));
      const mine =
        s.cabin != null && s.people[50].room === "cable"
          ? cabinAt(lifted, s.cabin)
          : null;
      if (mine) {
        const past = mine.up ? mine.u > cable.over : mine.u < cable.over;
        if (clack !== past && mine.q > 10 && mine.q < 86)
          cue("clack", mine.x, mine.z);
        clack = past;
      }
      return paused;
    },
    wheelOut: own.wheelOut,
    carry: own.carry,
    // The balloon and bicycle of the visitor at place `i`.
    lend(i, gear, t, dt, me) {
      const kit = (more[i] ??= {}),
        b = gear?.balloon && balloonAt(gear),
        mine = balloonAt(me),
        // Two at rest on the same spot would only be a tangle.
        flying =
          b &&
          (b.state !== "rest" ||
            Math.hypot(b.x - mine.x, b.z - mine.z) > clearance / 3);
      if (flying) kit.flight ??= flight(scene, mats);
      if (gear?.bike) kit.cycle ??= cycle(scene, mats);
      kit.flight?.show(!!flying);
      kit.cycle?.show(!!gear?.bike);
      if (flying) kit.flight.update(t, dt, gear);
      return kit;
    },
  };
}
// ------------------------------------------------------------ the balloon
function flight(scene, mats) {
  const balloon = new T.Group(),
    tilt = new T.Group(),
    glow = { value: 0 },
    silk = new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.62,
      side: T.DoubleSide,
    });
  silk.onBeforeCompile = (s) => {
    s.uniforms.glow = glow;
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying float vUp;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvUp=position.y;",
      );
    // Daylight comes through the cloth, and so does the flame.
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying float vUp;uniform float glow;",
      )
      .replace(
        "#include <emissivemap_fragment>",
        "#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*(.05+glow*vec3(1.5,.85,.4)*exp(-vUp*.13));",
      );
  };
  const bag = new T.Mesh(envelope(), silk),
    lift = 4.1;
  bag.position.y = lift;
  bag.castShadow = true;
  const kit = new Kit();
  kit.place(0, 0, 0);
  const W = 1.55,
    D = 1.3,
    H = 1.06;
  kit.box("wicker", W, 0.07, D, 0, 0.09, 0, 0xffffff);
  for (const s of [-1, 1]) {
    kit.box("wicker", W, H, 0.06, 0, H / 2 + 0.06, (s * D) / 2, 0xffffff);
    kit.box("wicker", 0.06, H, D, (s * W) / 2, H / 2 + 0.06, 0, 0xffffff);
    kit.pole(
      "leaf",
      0.052,
      W + 0.1,
      0,
      H + 0.08,
      (s * D) / 2,
      0x6b3d22,
      0,
      PI / 2,
    );
    kit.pole(
      "leaf",
      0.052,
      D + 0.1,
      (s * W) / 2,
      H + 0.08,
      0,
      0x6b3d22,
      PI / 2,
    );
    kit.box("beam", W + 0.12, 0.08, 0.09, 0, 0.04, s * 0.42, 0x8a6a48);
    for (const u of [-1, 1]) {
      // Uprights to the burner frame, and lines on up to the mouth.
      kit.pole(
        "leaf",
        0.028,
        1.32,
        (u * W) / 2.15,
        H + 0.7,
        (s * D) / 2.15,
        0x5a3520,
      );
      const from = new T.Vector3((u * W) / 2.15, 2.4, (s * D) / 2.15),
        to = new T.Vector3(u * 0.78, lift + 0.05, s * 0.72);
      kit.add(
        "metal",
        new T.TubeGeometry(new T.LineCurve3(from, to), 1, 0.009, 5),
        0,
        0,
        0,
        0,
        0,
        0,
        0x555555,
      );
    }
    kit.pole("metal", 0.022, W, 0, 2.4, (s * D) / 2.15, 0x8b8f92, 0, PI / 2);
    kit.pole("metal", 0.022, D, (s * W) / 2.15, 2.4, 0, 0x8b8f92, PI / 2);
    kit.pole(
      "metal",
      0.13,
      0.72,
      s * 0.56,
      0.52,
      0.44,
      0xa7a9a6,
      0,
      0,
      0.13,
      16,
    );
  }
  kit.pole("metal", 0.02, D * 0.95, 0, 2.4, 0, 0x8b8f92, PI / 2);
  kit.pole("metal", 0.13, 0.3, 0, 2.52, 0, 0xb9bcbb, 0, 0, 0.16, 18);
  tilt.add(kit.build(mats), bag);
  balloon.add(tilt);
  const flame = new T.Mesh(
    new T.ConeGeometry(0.24, 2.1, 16, 6, true).translate(0, 1.05, 0),
    new T.ShaderMaterial({
      uniforms: { k: { value: 0 }, t: { value: 0 } },
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      vertexShader:
        "varying float v;uniform float t,k;void main(){v=position.y/2.1;vec3 p=position;p.xz*=1.+.25*sin(t*34.+v*9.);p.x+=.1*v*sin(t*21.+v*6.);p.y*=.55+.6*k;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}",
      fragmentShader:
        "varying float v;uniform float k;void main(){vec3 c=mix(vec3(.35,.55,1.6),vec3(2.2,1.1,.3),smoothstep(.05,.4,v));gl_FragColor=vec4(c*k*(1.-v)*1.3,1.);}",
    }),
  );
  flame.position.y = 2.62;
  tilt.add(flame);
  scene.add(balloon);
  // Three ropes to pegs, for while it waits.
  const tether = new Kit();
  tether.place(0, 0, 0);
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1 + 0.4,
      from = new T.Vector3(Math.sin(a) * 0.85, 1.05, Math.cos(a) * 0.75),
      to = new T.Vector3(Math.sin(a) * 4.2, 0.05, Math.cos(a) * 4.2);
    tether.add(
      "cloth",
      new T.TubeGeometry(new T.LineCurve3(from, to), 1, 0.014, 5),
      0,
      0,
      0,
      0,
      0,
      0,
      0xcbb98f,
    );
    tether.pole("beam", 0.03, 0.35, to.x, 0.1, to.z, 0x8a6a48);
  }
  const ropes = tether.build(mats);
  scene.add(ropes);
  const air = {
    y: null,
    x: 0,
    z: 0,
    heat: 0,
    fire: 0,
    burnt: 0,
    sway: 0,
  };
  let risen = 1;
  return {
    air,
    show(on) {
      if (!on) ropes.visible = false;
      if (balloon.visible && !on) air.y = null;
      balloon.visible = on;
    },
    // How high the basket floor is, for whoever rides.
    basket: (out) => out.set(air.x, air.y + 0.13, air.z),
    update(t, dt, s, folded = false) {
      // It goes away flat, and fills again when there is room.
      risen = folded ? 0 : Math.min(1, risen + dt / 5);
      tilt.visible = !folded;
      bag.scale.set(
        0.25 + 0.75 * risen,
        Math.max(0.05, risen) ** 0.6,
        0.25 + 0.75 * risen,
      );
      // The balloon flies here between word from the server.
      const b = balloonAt(s),
        flying = b.state === "fly" || b.state === "land";
      if (air.word !== s.balloon) {
        air.word = s.balloon;
        air.now = { ...b };
      }
      if (flying) drifting(air.now, dt);
      const at = balloonAt({ balloon: air.now });
      if (air.y == null || Math.hypot(at.x - air.x, at.z - air.z) > 40)
        Object.assign(air, { x: at.x, y: at.y, z: at.z });
      const e = 1 - Math.exp(-dt * 5);
      air.x += (at.x - air.x) * e;
      air.z += (at.z - air.z) * e;
      air.y += ((flying ? at.y : height(at.x, at.z)) - air.y) * e;
      air.y = Math.max(air.y, height(air.x, air.z));
      if (b.heat > air.heat + 0.05) {
        air.fire = 1.7;
        cue("burner", air.x, air.z, 1);
      } else if (!flying && (air.burnt -= dt) < 0) {
        air.burnt = 26 + Math.random() * 24;
        air.fire = 0.9;
        cue("burner", air.x, air.z, 0.6);
      }
      air.heat = b.heat;
      air.fire = Math.max(0, air.fire - dt);
      const k = Math.min(1, air.fire * 3) * (0.85 + 0.15 * Math.sin(t * 40));
      flame.material.uniforms.k.value = k;
      flame.material.uniforms.t.value = t;
      flame.visible = k > 0.01;
      glow.value = damp(glow.value, k * 0.55, 7, dt);
      balloon.position.set(air.x, air.y, air.z);
      tilt.rotation.set(
        Math.sin(t * 0.31) * 0.012,
        0,
        Math.sin(t * 0.23 + 1) * 0.014,
      );
      if (!flying)
        bag.rotation.set(Math.sin(t * 0.5) * 0.02, 0, Math.cos(t * 0.4) * 0.02);
      ropes.visible = !flying;
      ropes.position.set(air.x, air.y, air.z);
      if (flying && (air.sway -= dt) < 0) {
        air.sway = 5 + Math.random() * 7;
        cue("wicker", air.x, air.z);
      }
      if (folded) ropes.visible = false;
    },
  };
}
// ------------------------------------------------------------ the bicycle
function cycle(scene, mats) {
  const bike = new T.Group(),
    body = new T.Group(),
    fork = new T.Group(),
    crank = new T.Group();
  const R = 0.34,
    wheelbase = 1.06;
  const wheel = () => {
    const k = new Kit();
    k.place(0, 0, 0);
    k.add(
      "leaf",
      new T.TorusGeometry(R, 0.021, 8, 40).rotateY(PI / 2),
      0,
      0,
      0,
      0,
      0,
      0,
      0x1d1d1d,
    );
    k.add(
      "metal",
      new T.TorusGeometry(R - 0.025, 0.011, 6, 40).rotateY(PI / 2),
      0,
      0,
      0,
      0,
      0,
      0,
      0xc9cbc9,
    );
    for (let i = 0; i < 14; i++)
      k.pole(
        "metal",
        0.0022,
        2 * R - 0.05,
        0,
        0,
        0,
        0xc4c6c4,
        (i * PI) / 14,
        0,
        0.0022,
        4,
      );
    k.pole("metal", 0.022, 0.09, 0, 0, 0, 0xa7a9a6, 0, PI / 2);
    const g = new T.Group();
    g.add(k.build(mats));
    return g;
  };
  const back = wheel(),
    front = wheel();
  back.position.set(0, R, -wheelbase / 2);
  const tube = (k, a, b, r, color, m = "paint") =>
    k.add(
      m,
      new T.TubeGeometry(
        new T.LineCurve3(new T.Vector3(...a), new T.Vector3(...b)),
        1,
        r,
        10,
      ),
      0,
      0,
      0,
      0,
      0,
      0,
      color,
    );
  const green = 0x3f7466,
    f = new Kit();
  f.place(0, 0, 0);
  const seatTop = [0, 0.93, -0.26],
    head = [0, 0.84, 0.32],
    bottom = [0, 0.29, -0.06];
  tube(f, [0, 0.8, -0.23], bottom, 0.017, green);
  // A low step-through frame, two tubes curving down from the head.
  f.add(
    "paint",
    new T.TubeGeometry(
      new T.QuadraticBezierCurve3(
        new T.Vector3(...head),
        new T.Vector3(0, 0.36, 0.26),
        new T.Vector3(...bottom),
      ),
      14,
      0.019,
      10,
    ),
    0,
    0,
    0,
    0,
    0,
    0,
    green,
  );
  f.add(
    "paint",
    new T.TubeGeometry(
      new T.QuadraticBezierCurve3(
        new T.Vector3(0, 0.78, 0.335),
        new T.Vector3(0, 0.52, 0.2),
        new T.Vector3(0, 0.52, -0.145),
      ),
      14,
      0.014,
      10,
    ),
    0,
    0,
    0,
    0,
    0,
    0,
    green,
  );
  tube(f, [0, 0.8, -0.23], seatTop, 0.012, 0xc4c6c4, "metal");
  for (const s of [-1, 1]) {
    tube(
      f,
      [s * 0.02, 0.74, -0.215],
      [s * 0.05, R, -wheelbase / 2],
      0.009,
      green,
    );
    tube(
      f,
      [s * 0.03, 0.29, -0.06],
      [s * 0.05, R, -wheelbase / 2],
      0.011,
      green,
    );
    tube(
      f,
      [s * 0.05, 0.72, -0.72],
      [s * 0.05, R, -wheelbase / 2],
      0.006,
      0x9a9c9a,
      "metal",
    );
  }
  f.box("timber", 0.13, 0.015, 0.36, 0, 0.73, -0.56, 0xa97f56);
  f.add(
    "leaf",
    new T.SphereGeometry(1, 18, 12).scale(0.095, 0.035, 0.09),
    0,
    0.95,
    -0.31,
    0,
    0,
    0,
    0x6b3d22,
  );
  f.add(
    "leaf",
    new T.SphereGeometry(1, 14, 10).scale(0.035, 0.028, 0.13),
    0,
    0.95,
    -0.2,
    0.05,
    0,
    0,
    0x6b3d22,
  );
  const guard = (k, z) =>
    k.add(
      "paint",
      new T.TorusGeometry(R + 0.035, 0.022, 4, 26, PI * 0.85)
        .rotateZ(0.2)
        .rotateY(PI / 2),
      0,
      R,
      z,
      0,
      0,
      0,
      green,
    );
  guard(f, -wheelbase / 2);
  body.add(f.build(mats), back);
  const h = new Kit();
  h.place(0, 0, 0);
  // Origin at the steering head.
  const down = [0, R - head[1], wheelbase / 2 - head[2]];
  for (const s of [-1, 1])
    tube(h, [s * 0.03, -0.1, 0.03], [s * 0.05, down[1], down[2]], 0.011, green);
  tube(h, [0, -0.12, 0.04], [0, 0.2, -0.05], 0.014, 0xc4c6c4, "metal");
  h.add(
    "metal",
    new T.TubeGeometry(
      new T.CatmullRomCurve3(
        [
          [-0.27, 0.2, -0.24],
          [-0.27, 0.22, -0.12],
          [-0.14, 0.22, -0.02],
          [0, 0.2, -0.04],
          [0.14, 0.22, -0.02],
          [0.27, 0.22, -0.12],
          [0.27, 0.2, -0.24],
        ].map((p) => new T.Vector3(...p)),
      ),
      30,
      0.011,
      8,
    ),
    0,
    0,
    0,
    0,
    0,
    0,
    0xc4c6c4,
  );
  for (const s of [-1, 1])
    h.pole("leaf", 0.018, 0.11, s * 0.27, 0.2, -0.21, 0x6b3d22, PI / 2);
  h.ball("metal", 0.028, 0.16, 0.25, -0.04, 0xd8c070, 2);
  h.add(
    "wicker",
    new T.CylinderGeometry(0.17, 0.13, 0.22, 20, 1, true),
    0,
    0.09,
    0.24,
    0,
    0,
    0,
    0xffffff,
  );
  h.add(
    "wicker",
    new T.CylinderGeometry(0.13, 0.13, 0.015, 20),
    0,
    -0.015,
    0.24,
    0,
    0,
    0,
    0xffffff,
  );
  h.add(
    "wicker",
    new T.TorusGeometry(0.172, 0.012, 6, 24).rotateX(PI / 2),
    0,
    0.2,
    0.24,
    0,
    0,
    0,
    0xffffff,
  );
  h.add(
    "glow" in mats ? "glow" : "metal",
    new T.SphereGeometry(0.045, 14, 10),
    0,
    0.03,
    0.1,
    0,
    0,
    0,
    0xe8e4d0,
  );
  guardFront(h);
  function guardFront(k) {
    k.add(
      "paint",
      new T.TorusGeometry(R + 0.035, 0.022, 4, 26, PI * 0.7)
        .rotateZ(0.65)
        .rotateY(PI / 2),
      0,
      down[1],
      down[2],
      0,
      0,
      0,
      green,
    );
  }
  front.position.set(...down);
  fork.position.set(...head);
  fork.add(h.build(mats), front);
  const c = new Kit();
  c.place(0, 0, 0);
  c.add(
    "metal",
    new T.TorusGeometry(0.09, 0.012, 6, 28).rotateY(PI / 2),
    0.045,
    0,
    0,
    0,
    0,
    0,
    0x8c8f8d,
  );
  for (const s of [-1, 1]) {
    c.box("metal", 0.014, 0.17, 0.024, s * 0.07, -s * 0.085, 0, 0xb9bcbb);
    c.box("leaf", 0.09, 0.02, 0.06, s * 0.12, -s * 0.17, 0, 0x232323);
  }
  crank.position.set(...bottom);
  crank.add(c.build(mats));
  body.add(fork, crank);
  bike.add(body);
  scene.add(bike);
  const ride = {
    x: rack.x,
    z: rack.z,
    a: rack.a,
    y: null,
    lean: 0,
    spin: 0,
    turn: 0,
    slope: 0,
    speed: 0,
    tick: 0,
  };
  const hold = [new T.Vector3(), new T.Vector3()],
    feet = [new T.Vector3(), new T.Vector3()],
    elbows = new T.Vector3(),
    knees = new T.Vector3(),
    toes = new T.Vector3();
  return {
    ride,
    show: (on) => (bike.visible = on),
    // Before the rider is placed: where the bicycle is this frame.
    wheelOut(dt, s, rider, speed, angle) {
      const to = rider || s.bike || rack,
        far = Math.hypot(to.x - ride.x, to.z - ride.z) > 6,
        e = far || rider ? 1 : 1 - Math.exp(-dt * 8);
      ride.x += (to.x - ride.x) * e;
      ride.z += (to.z - ride.z) * e;
      const off = turn(ride.a, rider ? angle : to.a);
      ride.a += off * (far ? 1 : 1 - Math.exp(-dt * 8));
      const fx = Math.sin(ride.a),
        fz = Math.cos(ride.a),
        a = footing(ride.x + fx * 0.53, ride.z + fz * 0.53),
        z = footing(ride.x - fx * 0.53, ride.z - fz * 0.53),
        y = (a + z) / 2;
      ride.y = ride.y == null || far ? y : damp(ride.y, y, 18, dt);
      ride.slope = damp(ride.slope, Math.atan2(a - z, 1.06), 11, dt);
      ride.speed = rider ? damp(ride.speed, speed, 9, dt) : 0;
      ride.turn = damp(
        ride.turn,
        rider ? clamp(off * 1.3, -0.6, 0.6) : 0.5,
        7,
        dt,
      );
      // Lean into the bend, or onto the stand.
      ride.lean = damp(
        ride.lean,
        rider ? clamp(-off * ride.speed * 0.16, -0.32, 0.32) : 0.13,
        6,
        dt,
      );
      const roll = (ride.speed * dt) / R;
      back.rotation.x += roll;
      front.rotation.x += roll;
      const before = ride.spin;
      // They coast when it is fast enough, and tick while they do.
      if (rider && ride.speed > 0.3)
        ride.spin += dt * Math.min(5.4, 1.4 + ride.speed * 0.75);
      crank.rotation.x = ride.spin;
      if (
        rider &&
        ride.speed > 0.6 &&
        Math.floor(before / 0.9) !== Math.floor(ride.spin / 0.9)
      )
        cue("chain", ride.x, ride.z, 0.5 + ride.speed * 0.08);
      fork.rotation.set(0, ride.turn, 0);
      bike.position.set(ride.x, ride.y, ride.z);
      bike.rotation.set(-ride.slope, ride.a, 0, "YXZ");
      body.rotation.z = ride.lean;
    },
    carry(q) {
      bike.updateMatrixWorld(true);
      body.localToWorld(
        q.root.position.set(0, 0.955 - 0.44 * (q.tall / 1.76), -0.3),
      );
      q.root.rotation.y = ride.a;
      for (const [i, s] of [
        [0, 1],
        [1, -1],
      ]) {
        fork.localToWorld(hold[i].set(0.27 * s, 0.215, -0.2));
        crank.localToWorld(feet[i].set(0.12 * s, -0.17 * s, 0));
        feet[i].y += 0.075;
        feet[i].x -= Math.sin(ride.a) * 0.06;
        feet[i].z -= Math.cos(ride.a) * 0.06;
      }
      const n = Math.sin(ride.a),
        m = Math.cos(ride.a);
      elbows.set(-n * 0.35, -1, -m * 0.35);
      knees.set(n, 0.5, m);
      toes.set(n, -0.12, m);
      return { hands: hold, feet, elbows, knees, toes };
    },
  };
}
