// The shy ones: roe deer where the woods open up, a grey heron
// in the shallows, and an eagle that keeps to the summit.
import * as T from "three";
import { Kit } from "./kit.js";
import { loft } from "./craft.js";
import { makeBeast } from "./beast.js";
import { shore } from "./town.js";
import { spots } from "./map.js";
import { height } from "./terrain.js";
import { cue } from "./sound.js";
const PI = Math.PI,
  damp = T.MathUtils.damp,
  turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
// Clearings within sight of a trail or the last houses.
export const clearings = [
  [-81, -126],
  [27, -110],
  [-105, -134],
  [87, -122],
];
const stands = [-72, -52, -38, 52, 112].map((x) => [x, shore(x) + 3.1]);
const hours = (m) => m > 285 && m < 1260;
// `turn` 0 takes the nearest clearing, 1 the next one, so herds keep apart.
function makeDeer(scene, turn) {
  const herd = [];
  let site = 0,
    away = 0,
    here = false;
  const ready = Promise.all(
    [0, 1, 2].map(async (i) => {
      const b = await makeBeast("Deer_Roe_Tabby_01", "roe_deer_", i ? 1 : 1.08);
      b.root.visible = false;
      scene.add(b.root);
      herd.push({ b, i, x: 0, z: 0, a: i * 2, speed: 0, graze: 1, alarm: 0 });
    }),
  );
  function settle(focus) {
    // The nearest clearing nobody is standing in.
    const list = clearings
      .map((c, i) => [Math.hypot(c[0] - focus.x, c[1] - focus.z), i])
      .filter(([d]) => d > 24)
      .sort((a, b) => a[0] - b[0]);
    site = list[Math.min(turn, list.length - 1)][1];
    herd.forEach((h) => {
      h.x = clearings[site][0] + Math.sin(h.i * 2.1) * 3.4;
      h.z = clearings[site][1] + Math.cos(h.i * 2.1) * 3;
      h.alarm = 0;
    });
  }
  return {
    ready,
    herd,
    get here() {
      return here;
    },
    update(t, dt, minute, focus, visitor, dog, quick) {
      if (herd.length < 3) return;
      away -= dt;
      const time = hours(minute);
      if (!here && time && away <= 0) {
        here = true;
        settle(focus);
      }
      if (here && !time) {
        here = false;
        herd.forEach((h) => (h.b.root.visible = false));
      }
      if (!here) return;
      let gone = 0;
      for (const h of herd) {
        const threat = [visitor, dog]
            .filter(Boolean)
            .map((p) => [Math.hypot(p[0] - h.x, p[1] - h.z), p])
            .sort((a, b) => a[0] - b[0])[0] || [999],
          near = threat[0];
        // They look up first. Come closer, or run, and they are off.
        if (near < (quick ? 21 : 13) && !h.alarm)
          for (const o of herd) o.alarm ||= 0.15 + o.i * 0.22;
        const wary = near < 28;
        let going = 0,
          way = h.a;
        if (h.alarm) {
          h.alarm += dt;
          going = h.alarm > 0.5 ? 7.4 : 0;
          const [ux, uz] = threat[1] || [focus.x, focus.z];
          way =
            Math.atan2(h.x - ux, h.z - uz) + Math.sin(t * 0.8 + h.i * 2) * 0.35;
          if (h.alarm > 9 || near > 70) gone++;
        } else if (!wary) {
          // Graze a while, wander a few steps, graze again.
          const beat = Math.floor((t + h.i * 7) / 9);
          if (beat % 3 === 1) {
            going = 0.6;
            const [cx, cz] = clearings[site];
            way = Math.atan2(
              cx + Math.sin(beat * 1.7 + h.i) * 4 - h.x,
              cz + Math.cos(beat * 2.3 + h.i) * 4 - h.z,
            );
          }
        }
        h.speed = damp(h.speed, going, h.alarm ? 5 : 2, dt);
        h.a += turnTo(h.a, way) * (1 - Math.exp(-dt * (h.alarm ? 6 : 1.4)));
        h.x += Math.sin(h.a) * h.speed * dt;
        h.z += Math.cos(h.a) * h.speed * dt;
        const g = height(h.x, h.z);
        // Fleeing deer bound more than run.
        const hop = h.speed > 4 ? Math.abs(Math.sin(t * 5.5 + h.i)) * 0.42 : 0;
        h.b.root.visible = Math.hypot(h.x - focus.x, h.z - focus.z) < 260;
        h.b.root.position.set(h.x, g + hop, h.z);
        h.b.root.rotation.y = h.a;
        h.graze = damp(h.graze, going || wary ? 0 : 1, 2, dt);
        const stare = threat[1]
          ? turnTo(h.a, Math.atan2(threat[1][0] - h.x, threat[1][1] - h.z))
          : 0;
        h.b.pose(dt, t, {
          speed: h.speed,
          graze: h.graze * (0.9 + 0.1 * Math.sin(t * 3 + h.i)),
          look: wary && !h.alarm && Math.abs(stare) < 2 ? stare : 0,
          tilt: hop ? Math.cos(t * 5.5 + h.i) * 0.12 : 0,
        });
      }
      if (gone === herd.length) {
        here = false;
        away = 70;
        herd.forEach((h) => (h.b.root.visible = false));
      }
    },
  };
}
const feather = (color) =>
  new T.MeshStandardMaterial({ color, roughness: 0.85, side: T.DoubleSide });
// A wing in two parts, so it can fold and beat. Built along +x.
function wing(span, chord, inner, outer, fingers) {
  const root = new T.Group(),
    tip = new T.Group();
  const plate = (l, a, b, material, ragged) => {
    const n = 10,
      pos = [],
      idx = [];
    for (let i = 0; i <= n; i++) {
      const k = i / n,
        w = a + (b - a) * k,
        rag = ragged ? (i % 2 ? 0.25 : -0.06) * k * chord : 0;
      pos.push(k * l, 0.02 * Math.sin(k * PI), w * 0.32);
      pos.push(k * l, 0, -w * 0.68 + rag);
      if (i) idx.push(i * 2 - 2, i * 2, i * 2 - 1, i * 2 - 1, i * 2, i * 2 + 1);
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new T.Mesh(g, material);
    m.castShadow = true;
    return m;
  };
  root.add(plate(span * 0.45, chord, chord * 0.95, inner, false));
  tip.add(plate(span * 0.55, chord * 0.95, chord * 0.35, outer, fingers));
  tip.position.x = span * 0.45;
  root.add(tip);
  return { root, tip };
}
function tube(points, radii, material) {
  const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p))),
    g = new T.TubeGeometry(curve, 26, 1, 8),
    p = g.attributes.position,
    c = new T.Vector3();
  for (let i = 0; i < p.count; i++) {
    const k = Math.floor(i / 9) / 26,
      j = k * (radii.length - 1),
      n = Math.min(radii.length - 2, Math.floor(j)),
      r = radii[n] + (radii[n + 1] - radii[n]) * (j - n);
    curve.getPointAt(k, c);
    p.setXYZ(
      i,
      c.x + (p.getX(i) - c.x) * r,
      c.y + (p.getY(i) - c.y) * r,
      c.z + (p.getZ(i) - c.z) * r,
    );
  }
  g.computeVertexNormals();
  const m = new T.Mesh(g, material);
  m.castShadow = true;
  return m;
}
function makeHeron(scene, stir) {
  const grey = feather(0x8d9aa3),
    slate = feather(0x3c454d),
    pale = feather(0xe4e4de),
    bill = feather(0xd08a2e),
    root = new T.Group(),
    torso = new T.Group(),
    neck = new T.Group(),
    legs = new T.Group();
  const body = new T.Mesh(
    loft(0.52, 18, 14, (t, u) => {
      const a = u * 2 * PI,
        r = 0.1 * Math.pow(Math.sin(PI * Math.min(1, t * 0.9 + 0.08)), 0.75);
      return [Math.cos(a) * r * 0.8, Math.sin(a) * r];
    }),
    grey,
  );
  body.rotation.x = -0.42;
  body.castShadow = true;
  torso.add(body);
  // The S of the neck, a dagger of a bill, and a black plume.
  neck.position.set(0, 0.09, 0.2);
  neck.add(
    tube(
      [
        [0, 0, 0],
        [0, 0.1, 0.13],
        [0, 0.24, 0.09],
        [0, 0.38, 0.02],
        [0, 0.47, 0.07],
      ],
      [0.06, 0.042, 0.026, 0.024, 0.03],
      pale,
    ),
  );
  const skull = new T.Mesh(new T.SphereGeometry(0.036, 12, 8), pale);
  skull.scale.set(0.8, 0.85, 1.5);
  skull.position.set(0, 0.475, 0.09);
  const beak = new T.Mesh(
    new T.ConeGeometry(0.014, 0.15, 7).rotateX(PI / 2),
    bill,
  );
  beak.position.set(0, 0.47, 0.205);
  const plume = new T.Mesh(
    new T.ConeGeometry(0.009, 0.16, 5).rotateX(-PI / 2),
    slate,
  );
  plume.position.set(0, 0.485, 0.0);
  neck.add(skull, beak, plume);
  torso.add(neck);
  for (const s of [-1, 1]) {
    const l = new T.Mesh(
      new T.CylinderGeometry(0.007, 0.007, 0.56, 6).translate(0, -0.28, 0),
      bill,
    );
    l.position.set(s * 0.045, -0.03, -0.02);
    legs.add(l);
  }
  torso.add(legs);
  const wings = [-1, 1].map((s) => {
    const w = wing(0.86, 0.34, grey, slate, true);
    w.root.position.set(s * 0.06, 0.05, 0.05);
    w.root.scale.x = s;
    torso.add(w.root);
    return w;
  });
  root.add(torso);
  scene.add(root);
  const h = {
    x: stands[0][0],
    z: stands[0][1],
    y: 0,
    a: 0,
    n: 0,
    mode: "stand",
    age: 0,
    fold: 1,
    strike: 0,
    due: 6,
    root,
  };
  return {
    bird: h,
    update(t, dt, minute, focus, visitor, dog, winter) {
      const night = minute < 290 || minute > 1250;
      root.visible = !night && winter < 0.6;
      if (!root.visible) return;
      const near = Math.min(
        ...[visitor, dog]
          .filter(Boolean)
          .map((p) => Math.hypot(p[0] - h.x, p[1] - h.z)),
        999,
      );
      h.age += dt;
      if (h.mode === "stand") {
        const deep = Math.max(-0.4, height(h.x, h.z));
        h.y = damp(h.y, deep + 0.6, 6, dt);
        // It stalks a few slow steps, freezes, and then the neck uncoils.
        h.due -= dt;
        if (h.due < 0) {
          h.strike = 1;
          h.due = 9 + Math.random() * 16;
          h.hit = false;
        }
        h.strike = Math.max(0, h.strike - dt * 0.85);
        if (h.strike > 0 && h.strike < 0.82 && !h.hit) {
          h.hit = true;
          stir.splash(
            h.x + Math.sin(h.a) * 0.55,
            h.z + Math.cos(h.a) * 0.55,
            0.3,
          );
        }
        const stalk = Math.sin(t * 0.21) > 0.55 && !h.strike;
        if (stalk) {
          h.a += Math.sin(t * 0.13) * dt * 0.3;
          h.x += Math.sin(h.a) * 0.13 * dt;
          h.z += Math.cos(h.a) * 0.13 * dt;
          if (height(h.x, h.z) > -0.12 || height(h.x, h.z) < -0.42)
            h.a += dt * 1.4;
          if (Math.random() < dt * 1.2) stir.touch(h.x, h.z, 0.08, -0.012);
        }
        legs.children.forEach(
          (l, i) =>
            (l.rotation.x = stalk ? Math.sin(t * 2 + i * PI) * 0.22 : 0),
        );
        if (near < 8.5 || (h.age > 150 && near > 30)) {
          h.mode = "fly";
          h.age = 0;
          h.from = [h.x, h.y, h.z];
          let n = h.n;
          const far = stands.map((p, i) => [
            Math.hypot(p[0] - (visitor?.[0] ?? 0), p[1] - (visitor?.[1] ?? 0)),
            i,
          ]);
          far.sort((a, b) => a[0] - b[0]);
          n = far.find(([d, i]) => d > 32 && i !== h.n)?.[1] ?? (h.n + 1) % 5;
          h.n = n;
          h.to = stands[n];
          h.long = Math.max(7, Math.hypot(h.to[0] - h.x, h.to[1] - h.z) / 6.5);
          cue("croak", h.x, h.z);
          stir.splash(h.x, h.z, 0.35);
        }
      } else {
        // Out over the water in a wide curve, and down at the next spot.
        const k = Math.min(1, h.age / h.long),
          e = k * k * (3 - 2 * k),
          ox = h.x,
          oz = h.z;
        h.x = h.from[0] + (h.to[0] - h.from[0]) * e;
        h.z = h.from[2] + (h.to[1] - h.from[2]) * e + Math.sin(e * PI) * 24;
        h.y = 0.45 + Math.sin(Math.min(1, e * 1.05) * PI) * 6;
        if (dt > 0 && k < 0.98)
          h.a +=
            turnTo(h.a, Math.atan2(h.x - ox, h.z - oz)) *
            (1 - Math.exp(-dt * 5));
        if (k >= 1) {
          h.mode = "stand";
          h.age = 0;
          stir.splash(h.x, h.z, 0.3);
        }
      }
      const fly = h.mode === "fly" ? 1 : 0;
      h.fold = damp(h.fold, 1 - fly, 5, dt);
      const beat = Math.sin(t * 7.2),
        jab = Math.sin(Math.min(1, h.strike) * PI) ** 2;
      wings.forEach((w, i) => {
        const s = i ? 1 : -1;
        w.root.rotation.set(
          -0.42 * h.fold,
          s * h.fold * 1.42,
          s * (1 - h.fold) * beat * 0.62,
          "YXZ",
        );
        w.tip.rotation.set(
          0,
          s * 0 + h.fold * 0.32,
          (1 - h.fold) * Math.sin(t * 7.2 - 0.8) * 0.5,
        );
        w.root.scale.set(s * (1 - 0.42 * h.fold), 1, 1 - 0.35 * h.fold);
      });
      neck.rotation.x = jab * 1.75 - (1 - h.fold) * 0.35;
      neck.scale.y = 1 - (1 - h.fold) * 0.45 + jab * 0.2;
      legs.rotation.x = (1 - h.fold) * 1.35;
      torso.rotation.x = (1 - h.fold) * 0.3 + jab * 0.25;
      root.position.set(h.x, h.y, h.z);
      root.rotation.y = h.a;
    },
  };
}
function makeEagle(scene) {
  const brown = feather(0x4a3524),
    dark = feather(0x2c2019),
    gold = feather(0xa98148),
    root = new T.Group(),
    body = new T.Mesh(
      loft(0.85, 16, 10, (t, u) => {
        const a = u * 2 * PI,
          r = 0.13 * Math.pow(Math.sin(PI * Math.min(1, t * 0.86 + 0.12)), 0.8);
        return [Math.cos(a) * r, Math.sin(a) * r * 0.85];
      }),
      brown,
    ),
    head = new T.Mesh(new T.SphereGeometry(0.085, 12, 8), gold),
    tail = new T.Mesh(
      new T.CircleGeometry(0.42, 9, PI / 2 - 0.42, 0.84).rotateX(-PI / 2),
      dark,
    );
  head.position.set(0, 0.03, 0.43);
  tail.position.set(0, 0.02, -0.3);
  const wings = [-1, 1].map((s) => {
    const w = wing(1.08, 0.5, brown, dark, true);
    w.root.position.set(s * 0.08, 0.05, 0.06);
    w.root.scale.x = s;
    root.add(w.root);
    return w;
  });
  root.add(body, head, tail);
  root.scale.setScalar(1.25);
  scene.add(root);
  const [cx, cz] = spots.summit,
    top = height(cx, cz);
  let cry = 12,
    flap = 0;
  return {
    root,
    update(t, dt, minute, rain) {
      root.visible = minute > 420 && minute < 1140 && rain < 0.2;
      if (!root.visible) return;
      const g = t * 0.105,
        r = 42 + 16 * Math.sin(t * 0.031),
        x = cx + Math.sin(g) * r + 14 * Math.sin(t * 0.017),
        z = cz + Math.cos(g) * r + 18,
        y = top + 17 + 7 * Math.sin(t * 0.043);
      root.position.set(x, y, z);
      root.rotation.set(0, g + PI / 2, -0.32, "YXZ");
      // Mostly it soars. A few slow beats now and then.
      if (Math.sin(t * 0.21) > 0.93) flap = 1;
      flap = Math.max(0, flap - dt * 0.4);
      const beat = Math.sin(t * 6) * 0.4 * Math.min(1, flap * 2);
      wings.forEach((w, i) => {
        w.root.rotation.z = (i ? 1 : -1) * (0.13 + beat);
        w.tip.rotation.z = 0.1 + beat * 0.7;
      });
      cry -= dt;
      if (cry < 0) {
        cry = 28 + Math.random() * 40;
        cue("cry", x, z);
      }
    },
  };
}
export function makeWild(scene, stir) {
  const herds = [makeDeer(scene, 0), makeDeer(scene, 1)],
    deer = {
      get here() {
        return herds.some((h) => h.here);
      },
      get herd() {
        return herds.filter((h) => h.here).flatMap((h) => h.herd);
      },
    },
    heron = makeHeron(scene, stir),
    eagle = makeEagle(scene);
  return {
    deer,
    heron,
    eagle,
    ready: Promise.all(herds.map((h) => h.ready)),
    update(t, dt, { minute, focus, visitor, dog, quick, rain, winter }) {
      for (const h of herds)
        h.update(t, dt, minute, focus, visitor, dog, quick);
      heron.update(t, dt, minute, focus, visitor, dog, winter);
      eagle.update(t, dt, minute, rain);
    },
  };
}
