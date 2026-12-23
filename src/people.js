import { visitorId } from "./map.js";
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
const skin = [0xb76944, 0xe8a07a, 0x864127, 0xe9a06c];
const hair = [0x2d1a1c, 0x46221e, 0x241819, 0x271a16];
const coats = [0xffb216, 0x29669e, 0xee5943, 0x1eab89];
const ball = new T.SphereGeometry(1, 10, 8),
  tube = new T.CylinderGeometry(0.85, 1, 1, 12);
const mat = new T.MeshStandardMaterial({ vertexColors: true });
// Bake rigid parts together, retaining pivots at the neck, hips, knees and shoulders.
function joint(parent, x, y, z, paint) {
  const group = new T.Group();
  group.position.set(x, y, z);
  parent.add(group);
  const parts = [];
  function add(color, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0, geo = ball) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.scale(w, h, d);
    g.rotateX(rx);
    g.rotateY(ry);
    g.rotateZ(rz);
    g.translate(x, y, z);
    const c = new T.Color(color),
      colors = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) c.toArray(colors, i);
    g.setAttribute("color", new T.BufferAttribute(colors, 3));
    parts.push(g);
  }
  paint(add);
  const mesh = new T.Mesh(mergeGeometries(parts), mat);
  mesh.receiveShadow = true;
  group.add(mesh);
  return group;
}
export function person(id) {
  const i = id === visitorId ? 3 : id % 4;
  const root = new T.Group(),
    body = new T.Group();
  root.add(body);
  const face =
      skin[id < 3 || id === visitorId ? i : (id + Math.floor(id / 4)) % 4],
    locks =
      id < 3 || id === visitorId
        ? hair[i]
        : [
            0x251711, 0xc88842, 0x8a3820, 0x492b29, 0x211b24, 0x968377,
            0xe0ab63,
          ][id % 7],
    coat =
      id < 3 || id === visitorId
        ? coats[i]
        : [
            0xf85e4f, 0x5988a6, 0xf5c359, 0x815da2, 0x2a7f72, 0xe78c4d,
            0x2d4265, 0x94ac55, 0xb7404c, 0xeacfb0, 0x538eaa,
          ][id % 11],
    pants = [0x436889, 0x343e56, 0x2a4b42, 0x263751][i],
    white = 0xfff3db;
  const head = joint(body, 0, 1.53, 0, (add) => {
    add(face, 0, 0, 0.03, 0.297, 0.322, 0.293);
    add(face, 0, -0.066, 0.323, 0.038, 0.035, 0.034);
    for (let s of [-1, 1]) {
      add(face, s * 0.29, -0.046, 0, 0.061, 0.081, 0.05);
      add(locks, s * 0.12, 0.068, 0.295, 0.056, 0.012, 0.012, 0, 0, s * -0.1);
      add(
        0x823c30,
        s * 0.029,
        -0.139,
        0.29,
        0.034,
        0.009,
        0.009,
        0,
        0,
        s * 0.24,
      );
      if (i % 2 === 0)
        add(0xffb833, s * 0.312, -0.12, 0.039, 0.026, 0.042, 0.017);
    }
    add(locks, 0, 0.082, -0.06, 0.33, 0.326, 0.314);
    if (i !== 3 && i !== 2)
      for (let j = 0; j < 13; j++) {
        const a = j * 2.4;
        add(
          locks,
          Math.sin(a) * 0.218,
          0.217 + Math.cos(a) * 0.051,
          Math.cos(a) * 0.184,
          0.127,
          0.136,
          0.124,
        );
      }
    if (i === 0) {
      add(0xffb022, 0, 0.35, -0.09, 0.18, 0.074, 0.18);
      add(locks, 0, 0.467, -0.115, 0.206, 0.208, 0.212);
      for (let j = 0; j < 9; j++)
        add(
          locks,
          Math.sin(j * 2.4) * 0.15,
          0.47 + Math.sin(j) * 0.063,
          -0.115 + Math.cos(j * 2.4) * 0.14,
          0.097,
          0.107,
          0.098,
        );
    }
    if (i === 1) {
      add(locks, 0.058, 0.226, 0.21, 0.239, 0.135, 0.125, 0, 0, -0.32);
      add(locks, 0, -0.186, 0.085, 0.236, 0.144, 0.174);
    }
    if (i === 2) {
      add(locks, 0, -0.22, -0.235, 0.27, 0.39, 0.135);
      add(0xfbd899, 0, 0.221, 0, 0.35, 0.146, 0.356);
    }
    if (i === 3) {
      add(coat, 0, 0.221, 0, 0.35, 0.2, 0.356);
      add(coat, 0, 0.16, 0.29, 0.306, 0.035, 0.239);
    }
  });
  const eyes = joint(head, 0, 0, 0, (add) => {
    for (const s of [-1, 1]) {
      add(0x281918, s * 0.113, -0.019, 0.299, 0.027, 0.044, 0.018);
      add(white, s * 0.107, -0.004, 0.316, 0.009, 0.009, 0.008);
    }
  });
  const lids = joint(head, 0, 0, 0, (add) => {
    for (const s of [-1, 1])
      add(0x45272a, s * 0.113, -0.02, 0.301, 0.052, 0.009, 0.014, 0, s * 0.35);
  });
  const quilt = joint(body, 0, 0, 0, (add) => {
    add(0xf4d195, 0, 0.52, 0.085, 0.58, 0.88, 0.245);
    add(white, 0, 1.06, 0.239, 0.459, 0.073, 0.075);
  });
  lids.visible = quilt.visible = false;
  joint(body, 0, 0, 0, (add) => {
    add(face, 0, 1.25, 0, 0.102, 0.17, 0.106);
    add(coat, 0, 1, 0, 0.236, 0.306, 0.165);
    add(pants, 0, 0.748, 0, 0.203, 0.129, 0.149);
    if (i === 0) {
      add(white, 0, 0.992, 0.105, 0.123, 0.26, 0.088);
      for (let s of [-1, 1])
        add(coat, s * 0.149, 0.995, 0.086, 0.099, 0.33, 0.125, 0, 0, s * -0.13);
    }
    if (i === 2) add(pants, 0, 0.888, 0.096, 0.22, 0.312, 0.12);
    if (i === 3) add(0x914726, 0, 1, -0.154, 0.186, 0.26, 0.108);
    if (i === 0 || i === 3)
      add(0x563429, 0, 1, 0.193, 0.022, 0.333, 0.022, 0, 0, -0.61, tube);
  });
  const legs = [],
    knees = [],
    arms = [];
  for (let s of [-1, 1]) {
    const leg = joint(body, s * 0.107, 0.75, 0, (add) =>
      add(pants, 0, -0.16, 0, 0.098, 0.234, 0.103),
    );
    legs.push(leg);
    knees.push(
      joint(leg, 0, -0.335, 0, (add) => {
        add(pants, 0, -0.132, 0, 0.083, 0.21, 0.086);
        add(white, 0, -0.33, 0.042, 0.102, 0.084, 0.167);
        add(0x9a7057, 0, -0.389, 0.042, 0.105, 0.027, 0.17);
      }),
    );
    arms.push(
      joint(body, s * 0.25, 1.19, 0, (add) => {
        add(coat, 0, -0.14, 0, 0.086, 0.214, 0.095, 0, 0, s * 0.15);
        add(
          i === 0 ? coat : face,
          s * 0.024,
          -0.395,
          0.058,
          0.071,
          0.192,
          0.078,
          -0.32,
        );
        add(face, s * 0.024, -0.552, 0.116, 0.073, 0.091, 0.081);
      }),
    );
  }
  const weights = arms.map((arm) =>
    joint(arm, 0, -0.55, 0.12, (add) => {
      add(0x9aafba, 0, 0, 0, 0.033, 0.44, 0.033, 0, 0, Math.PI / 2, tube);
      for (const side of [-1, 1])
        add(
          0x253241,
          side * 0.16,
          0,
          0,
          0.13,
          0.091,
          0.13,
          0,
          0,
          Math.PI / 2,
          tube,
        );
    }),
  );
  const cup = joint(arms[1], 0, -0.55, 0.18, (add) => {
    add(white, 0, 0, 0, 0.083, 0.15, 0.083, 0, 0, 0, tube);
    add(0x603322, 0, 0.078, 0, 0.066, 0.005, 0.066, 0, 0, 0, tube);
  });
  for (const m of [...weights, cup]) m.visible = false;
  const book = joint(body, 0, 0.99, 0.51, (add) => {
    for (const side of [-1, 1]) {
      add(
        0x64412d,
        side * 0.119,
        0,
        0,
        0.242,
        0.3,
        0.034,
        -0.46,
        side * 0.25,
        0,
        new T.BoxGeometry(),
      );
      add(
        white,
        side * 0.119,
        -0.01,
        -0.018,
        0.218,
        0.28,
        0.028,
        -0.46,
        side * 0.25,
        0,
        new T.BoxGeometry(),
      );
    }
  });
  book.visible = false;
  const shadow = new T.Mesh(
    new T.CircleGeometry(1, 32),
    new T.MeshBasicMaterial({
      color: 0x371e1d,
      opacity: 0.26,
      transparent: true,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(0.4, 0.27, 1);
  shadow.position.set(0.08, 0.028, 0.03);
  root.add(shadow);
  const size = [1, 1.08, 0.97, 1.04][i];
  body.scale.setScalar(size);
  let phase = i,
    stride = 0;
  const gaze = new T.Vector3();
  return {
    root,
    body,
    animate(dt, moving, t, talking, pose, key, listener) {
      const running = pose === "run",
        asleep = pose === "sleep";
      const sitting = pose === "sip" || pose === "movie" || pose === "read";
      moving = moving || running;
      book.visible = pose === "read";
      shadow.visible = !(sitting || running || asleep);
      body.position.x = pose === "sip" ? Math.sin(root.rotation.y) * 0.68 : 0;
      body.position.z = running
        ? 1.64
        : pose === "movie"
          ? -0.96
          : pose === "read"
            ? -1.12
            : 0;
      body.rotation.set(
        asleep ? -Math.PI / 2 : running ? 0.12 : 0,
        asleep ? Math.PI / 2 : 0,
        0,
        "YXZ",
      );
      cup.visible = pose === "sip" && key === "coffee";
      weights.forEach((m) => (m.visible = pose === "lift"));
      stride = T.MathUtils.damp(stride, moving ? 1 : 0, 10, dt);
      phase += dt * (running ? 12 : 8.3) * stride;
      body.position.y =
        (asleep
          ? 1.09
          : running
            ? 0.24
            : pose === "read"
              ? -0.068
              : sitting
                ? -0.22
                : 0.01) +
        0.046 * Math.abs(Math.cos(phase)) * stride +
        0.008 * Math.sin(t * 2 + i);
      if (asleep) {
        body.position.x = 0.57;
        body.position.z = 2.31;
      }
      quilt.visible = asleep;
      eyes.visible = !asleep || !!listener;
      lids.visible = !eyes.visible;
      let look = Math.sin(t * 1.4 + i) * 0.16;
      if (listener && !asleep) {
        body.worldToLocal(gaze.set(listener[0], 1.6, listener[1]));
        look = T.MathUtils.clamp(Math.atan2(gaze.x, gaze.z), -1.25, 1.25);
      }
      head.rotation.y = T.MathUtils.damp(head.rotation.y, look, 9, dt || 0.016);
      head.rotation.x =
        0.026 * Math.sin(t * 2) + (talking ? 0.1 * Math.sin(t * 8) : 0);
      for (let j = 0; j < 2; j++) {
        const angle = phase + j * Math.PI;
        legs[j].rotation.x = stride * (Math.sin(angle) * 0.62 - 0.12);
        knees[j].rotation.x =
          stride * (0.22 + 0.54 * Math.max(0, Math.cos(angle)));
        arms[j].rotation.x =
          -Math.sin(angle) * 0.49 * stride -
          (talking && j ? 0.83 + Math.sin(t * 4) * 0.19 : 0);
        if (sitting) {
          legs[j].rotation.x = -1.52;
          knees[j].rotation.x = 1.55;
          arms[j].rotation.x = pose === "read" ? -1.04 : -0.56;
          if (pose === "sip" && j) {
            arms[j].rotation.x =
              -0.97 - 0.91 * Math.pow(Math.max(0, Math.cos(t * 1.4 + i)), 3);
            cup.rotation.x = -arms[j].rotation.x;
          }
        }
        if (pose === "serve")
          arms[j].rotation.x = -0.86 + 0.42 * Math.sin(t * 3 + j * 2);
        if (pose === "lift")
          arms[j].rotation.x = -1.1 + 0.99 * Math.sin(t * 2 + j * Math.PI);
        if (running) arms[j].rotation.x -= 0.65;
      }
    },
  };
}
