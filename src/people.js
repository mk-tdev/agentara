import * as T from "three";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { visitorAvatar } from "./residents.js";
import { folk } from "./tourists.js";
import { model, texture, matte } from "./assets.js";
import { dress, loadSwimwear } from "./clothes.js";
const PI = Math.PI;
const base = (name) => name.replace(/_(b|c|aged)$/, "");
const bone = (name) => name.replace(/^Bip0\d_?/, "") || "Hips";
const sources = new Map();
let motions, swimwear;
// One set of motion-captured clips per build, retargeted by bone name.
async function loadMotions() {
  const out = {};
  for (const k of ["m", "f"]) {
    const g = await model(`people/motion_${k}.glb`);
    out[k] = g.animations.map((c) => ({
      name: c.name,
      duration: c.duration,
      hips: c.tracks.find((t) => t.name === "Bip01.position"),
      tracks: c.tracks,
    }));
  }
  return out;
}
const source = (name) => {
  if (!sources.has(name)) sources.set(name, model(`people/${name}.glb`));
  return sources.get(name);
};
// Clips that end where they started loop. The rest play forward, then back.
const cyclic = new Set(["walk", "stroll", "run"]);
const nodAxis = new T.Vector3(0, 0, 1);
const q = new T.Quaternion(),
  v = new T.Vector3(),
  w = new T.Vector3();

const cupShape = new T.CylinderGeometry(0.042, 0.028, 0.075, 14).translate(
    0,
    0.038,
    0,
  ),
  china = new T.MeshStandardMaterial({ color: 0xf1ede4, roughness: 0.3 }),
  paper = new T.MeshStandardMaterial({
    color: 0xe9e2d0,
    roughness: 0.9,
    side: T.DoubleSide,
  }),
  bookShape = new T.BufferGeometry();
bookShape.setAttribute(
  "position",
  new T.Float32BufferAttribute(
    [
      -0.17, 0.05, -0.1, 0, 0, -0.1, -0.17, 0.09, 0.12, 0, 0.04, 0.12, 0, 0,
      -0.1, 0.17, 0.05, -0.1, 0, 0.04, 0.12, 0.17, 0.09, 0.12,
    ],
    3,
  ),
);
bookShape.setIndex([0, 2, 1, 1, 2, 3, 4, 6, 5, 5, 6, 7]);
bookShape.computeVertexNormals();

// Bend a two-bone limb so its end reaches a point, with the joint toward `pole`.
const A = new T.Vector3(),
  B = new T.Vector3(),
  C = new T.Vector3(),
  aim = new T.Vector3(),
  side = new T.Vector3(),
  q2 = new T.Quaternion(),
  q3 = new T.Quaternion();
export function swing(b, from, to) {
  q2.setFromUnitVectors(from.normalize(), to.normalize());
  b.getWorldQuaternion(q3).premultiply(q2);
  b.parent.getWorldQuaternion(q2).invert();
  b.quaternion.copy(q2.multiply(q3));
  b.updateWorldMatrix(false, true);
}
export function reach(upper, lower, end, target, pole) {
  upper.updateWorldMatrix(true, true);
  upper.getWorldPosition(A);
  lower.getWorldPosition(B);
  end.getWorldPosition(C);
  const a = A.distanceTo(B),
    b = B.distanceTo(C);
  aim.copy(target).sub(A);
  const d = T.MathUtils.clamp(
    aim.length(),
    Math.abs(a - b) + 0.01,
    a + b - 0.004,
  );
  aim.normalize();
  const along = (a * a - b * b + d * d) / (2 * d),
    out = Math.sqrt(Math.max(0, a * a - along * along));
  side.copy(pole).addScaledVector(aim, -pole.dot(aim)).normalize();
  const joint = side.multiplyScalar(out).addScaledVector(aim, along).clone();
  swing(upper, B.clone().sub(A), joint);
  lower.getWorldPosition(B);
  end.getWorldPosition(C);
  swing(lower, C.sub(B), A.addScaledVector(aim, d).sub(B));
}
export async function makePerson(i, as) {
  const info = as ||
    folk[i] || { avatar: visitorAvatar, gender: "man", size: 1 };
  const g = await source(base(info.avatar)),
    body = clone(g.scene),
    root = new T.Group(),
    bones = {};
  let hipsName = "Bip01";
  const meshes = [];
  body.traverse((n) => {
    if (n.isBone || /^Bip0\d/.test(n.name)) {
      bones[bone(n.name)] = n;
      if (/^Bip0\d$/.test(n.name)) hipsName = n.name;
    }
    if (n.isMesh) meshes.push(n);
  });
  // Nothing ever hangs from a finger, a toe or an eyebrow. Hidden, they still
  // move the skin, and are passed over when looking for things to draw.
  for (const k in bones)
    if (/Finger|Toe/.test(k) || bones[k].parent === bones.Head)
      bones[k].visible = false;
  // Recolored variants override some textures and share the rest.
  const variant = info.avatar !== base(info.avatar);
  const kind = info.avatar.endsWith("_aged")
    ? ["head", "opacity"]
    : { Female_Child_01_b: ["body", "head"] }[info.avatar] || ["body"];
  for (const n of meshes) {
    const part = /opacity/.test(n.material.name)
      ? "opacity"
      : /head/.test(n.material.name)
        ? "head"
        : "body";
    const name =
      variant && kind.includes(part) ? info.avatar : base(info.avatar);
    const map = texture(`people/${name}_${part}.webp`, true, false);
    n.material = new T.MeshStandardMaterial({
      map,
      roughness: part === "head" ? 0.62 : 0.85,
      envMapIntensity: 0.7,
      ...(part === "opacity"
        ? {
            alphaTest: 0.25,
            side: T.DoubleSide,
            alphaToCoverage: true,
            blending: T.CustomBlending,
            blendSrc: T.OneFactor,
            blendDst: T.ZeroFactor,
            blendSrcAlpha: T.ZeroFactor,
            blendDstAlpha: T.OneFactor,
          }
        : {}),
    });
    if (part === "opacity") n.material.onBeforeCompile = matte;
    n.receiveShadow = true;
    // Hair is layered sheets, which would only shade each other.
    n.castShadow = part !== "opacity";
    n.frustumCulled = false;
    n.userData.owner = i;
    n.userData.part = part;
  }
  root.add(body);
  body.updateMatrixWorld(true);
  const box = new T.Box3().setFromObject(body, true),
    k = 0.01 * info.size;
  body.scale.multiplyScalar(k);
  const tall = (box.max.y - box.min.y) * k;
  const hips = bones.Hips,
    rest = hips.position.y;
  const mixer = new T.AnimationMixer(body),
    acts = {};
  const set =
    motions[info.gender === "man" || info.gender === "boy" ? "m" : "f"];
  const idle = set.find((c) => c.name === "idle").hips.values;
  const ratio = rest / idle[1];
  for (const c of set) {
    const tracks = [];
    for (const t of c.tracks) {
      const [b, prop] = t.name.split(".");
      const target = bones[bone(b)];
      if (!target) continue;
      const K = t.constructor;
      const values =
        prop === "position" ? t.values.map((x) => x * ratio) : t.values;
      tracks.push(new K(target.name + "." + prop, t.times, values));
    }
    const a = mixer.clipAction(new T.AnimationClip(c.name, c.duration, tracks));
    if (!cyclic.has(c.name)) a.loop = T.LoopPingPong;
    a.time = (i * 1.37) % c.duration;
    acts[c.name] = a;
  }
  const jaw = bones.MJaw,
    lids = [bones.REyeBlinkTop, bones.LEyeBlinkTop].filter(Boolean),
    jawRest = jaw?.quaternion.clone(),
    lidRest = lids.map((l) => l.position.clone());
  let current = null,
    eased = new Map(),
    blink = 1 + (i % 7),
    look = 0,
    nod = 0,
    due = 0,
    stamp = 0;
  const cup = new T.Mesh(cupShape, china),
    book = new T.Mesh(bookShape, paper);
  cup.position.set(-0.2, 0.765, 0.42);
  book.position.set(0, 0.8, 0.4);
  cup.visible = book.visible = false;
  root.add(cup, book);
  function play(name, fade = 0.28) {
    if (current === name) return;
    const next = acts[name];
    next.reset();
    if (!cyclic.has(name))
      next.time = (i * 1.37 + stamp) % next.getClip().duration;
    next.setEffectiveWeight(1).play();
    if (current) acts[current].crossFadeTo(next, fade, false);
    current = name;
  }
  // Fingers closed around a handle. Biped fingers bend about their own z.
  const curl = {};
  for (const n in bones) {
    const m = /^[LR]_Finger([0-4])/.exec(n);
    if (m)
      curl[n] = bones[n].quaternion
        .clone()
        .multiply(
          new T.Quaternion().setFromAxisAngle(
            nodAxis,
            m[1] === "0" ? 0.35 : 1.05,
          ),
        );
  }
  play("idle");
  const spine = bones.Spine1 || bones.Spine,
    posed = { rest: new T.Quaternion(), set: new T.Quaternion(0, 0, 0, 0) },
    gait = { last: 0, rising: 0 };
  const rate = 0.94 + ((i * 7) % 13) / 100;
  // Turn bones about the line through the shoulders. Some clips leave a bone
  // alone, so remember where it was or the turns would pile up.
  function incline(list) {
    root.updateMatrixWorld(true);
    const across = new T.Vector3(1, 0, 0).transformDirection(root.matrixWorld);
    for (const [n, angle] of list) {
      const b = bones[n];
      if (!b) continue;
      const m = eased.get(b) || { rest: new T.Quaternion(), set: null };
      if (m.set && b.quaternion.equals(m.set)) b.quaternion.copy(m.rest);
      m.rest.copy(b.quaternion);
      b.parent.getWorldQuaternion(q).invert();
      v.copy(across).applyQuaternion(q);
      b.quaternion.premultiply(q.setFromAxisAngle(v, angle));
      m.set = b.quaternion.clone();
      eased.set(b, m);
      b.updateWorldMatrix(false, true);
    }
  }
  const figure = {
    root,
    body,
    bones,
    tall,
    info,
    head: bones.Head,
    // Put the back into it: bend forward, or twist from the waist.
    lean(bend, twist = 0) {
      if (!spine) return;
      // Clips leave a still bone alone, so undo the last lean first.
      if (spine.quaternion.equals(posed.set)) spine.quaternion.copy(posed.rest);
      posed.rest.copy(spine.quaternion);
      spine.parent.getWorldQuaternion(q).invert();
      v.set(0, 1, 0).applyQuaternion(q);
      w.set(
        -Math.cos(root.rotation.y),
        0,
        Math.sin(root.rotation.y),
      ).applyQuaternion(q);
      spine.quaternion.premultiply(q.setFromAxisAngle(w, -bend));
      spine.quaternion.premultiply(q.setFromAxisAngle(v, twist));
      posed.set.copy(spine.quaternion);
    },
    // True at the moment a foot comes down: the legs are widest apart then.
    footfall() {
      if (!bones.L_Foot || !bones.R_Foot) return false;
      bones.L_Foot.getWorldPosition(v);
      bones.R_Foot.getWorldPosition(w);
      const a = root.rotation.y,
        apart = Math.abs((v.x - w.x) * Math.sin(a) + (v.z - w.z) * Math.cos(a)),
        rising = apart > gait.last,
        down = gait.rising && !rising && apart > 0.14;
      gait.rising = rising;
      gait.last = apart;
      return down;
    },
    // Hold a paddle and brace against the boat. Call after `animate`.
    // `knees` is which way they bend, for both or as [left, right].
    brace({ hands, feet, elbows, knees, toes }) {
      ["L", "R"].forEach((s, j) => {
        if (hands?.[j]) {
          reach(
            bones[s + "_UpperArm"],
            bones[s + "_Forearm"],
            bones[s + "_Hand"],
            // The wrist stops a palm short of what the fingers close around.
            bones[s + "_UpperArm"]
              .getWorldPosition(v)
              .sub(hands[j])
              .setLength(0.085)
              .add(hands[j]),
            elbows,
          );
          const hand = bones[s + "_Hand"];
          swing(
            hand,
            bones[s + "_Finger2"]
              .getWorldPosition(v)
              .clone()
              .sub(hand.getWorldPosition(w)),
            hands[j].clone().sub(w),
          );
          for (const n in curl)
            if (n.startsWith(s + "_Finger")) bones[n].quaternion.copy(curl[n]);
        }
        if (!feet) return;
        reach(
          bones[s + "_Thigh"],
          bones[s + "_Calf"],
          bones[s + "_Foot"],
          feet[j],
          Array.isArray(knees) ? knees[j] : knees,
        );
        const foot = bones[s + "_Foot"],
          toe = bones[s + "_Toe0"];
        if (toes && toe)
          swing(
            foot,
            toe.getWorldPosition(v).clone().sub(foot.getWorldPosition(w)),
            toes.clone(),
          );
      });
    },
    // Lying in something that sags: head and knees come up, hands rest on the
    // belly. Call after `animate`, with `k` from flat (0) to settled in (1).
    cradle(k, breath) {
      incline([
        ["Spine", 0.05 * k],
        ["Spine1", 0.12 * k],
        ["Spine2", 0.12 * k],
        ["Neck", 0.1 * k],
        ["Head", 0.06 * k],
        ["L_Thigh", -0.27 * k],
        ["R_Thigh", -0.27 * k],
        ["L_Calf", 0.07 * k],
        ["R_Calf", 0.07 * k],
      ]);
      const chest = bones.Spine2 || bones.Spine1;
      chest.getWorldPosition(w);
      const at = root.worldToLocal(w.clone());
      for (const [n, s] of [
        ["L", 1],
        ["R", -1],
      ])
        reach(
          bones[n + "_UpperArm"],
          bones[n + "_Forearm"],
          bones[n + "_Hand"],
          root.localToWorld(
            new T.Vector3(s * 0.1, at.y + 0.15 + breath, at.z + 0.17),
          ),
          new T.Vector3(s * 0.7, 0.65, 0.3).transformDirection(
            root.matrixWorld,
          ),
        );
    },
    // Chin up, for swimming face down.
    tilt(angle) {
      incline([
        ["Neck", -angle * 0.5],
        ["Head", -angle * 0.5],
      ]);
    },
    // `detail` 0 updates every frame; larger numbers skip frames far away.
    animate(
      dt,
      {
        speed,
        pose,
        talking,
        listening,
        gaze,
        seated = false,
        detail = 0,
        warp = 1,
      },
    ) {
      stamp += dt;
      due += dt;
      const asleep = pose === "sleep";
      let clip = "idle",
        pace = rate;
      if (speed > 0.15) {
        const child = tall < 1.45 ? 0.78 : 1;
        if (speed / child > 3) {
          clip = "run";
          pace = Math.min(1.9, speed / (3.6 * child));
        } else {
          clip = "walk";
          pace = Math.max(0.55, speed / (1.42 * child * info.size));
        }
      } else if (pose === "run") {
        clip = "run";
        pace = 0.86;
      } else if (seated && !asleep) clip = pose === "sit" ? "sit" : "table";
      else if (talking) clip = i % 2 ? "talk" : "talk2";
      else if (listening) clip = "listen";
      else if (pose === "drink") clip = "drink";
      else if (pose === "read") clip = "read";
      else if (pose === "talk") clip = "talk";
      else if (pose === "bench" || pose === "look") clip = pose;
      else if (pose === "work") clip = "bench";
      else if (pose === "stretch") clip = "wave";
      else if (!asleep && stamp % 47 > 41 + (i % 4)) clip = "look";
      play(clip);
      cup.visible = seated && pose === "drink";
      book.visible = seated && pose === "read";
      body.rotation.x = asleep ? -PI / 2 : 0;
      body.position.y = 0;
      body.position.z = asleep ? tall * 0.5 : 0;
      if (due < detail) return;
      acts[clip].timeScale = pace;
      mixer.update(due * (speed > 0.15 ? 1 : Math.min(1.5, warp)));
      const step = due;
      due = 0;
      if (detail > 0.05) return;
      if (asleep) {
        for (const n of ["L_UpperArm", "R_UpperArm"]) bones[n]?.updateMatrix();
      }
      // Faces: blinking, speech, and eyes that follow whoever is near.
      blink -= step;
      if (blink < 0) blink = 2 + Math.random() * 4;
      const shut = asleep
        ? 1
        : blink < 0.14
          ? Math.sin((blink / 0.14) * PI)
          : 0;
      lids.forEach((l, j) => {
        l.position.copy(lidRest[j]);
        l.position.x -= shut * 1.05;
      });
      if (jaw) {
        const open = talking
          ? 0.05 +
            0.11 * Math.abs(Math.sin(stamp * 9.5) * Math.sin(stamp * 5.3 + 1))
          : 0;
        jaw.quaternion
          .copy(jawRest)
          .multiply(q.setFromAxisAngle(nodAxis, open));
      }
      let turn = 0,
        tilt = 0;
      if (gaze && !asleep && bones.Head) {
        bones.Head.getWorldPosition(v);
        w.copy(gaze).sub(v);
        const flat = Math.hypot(w.x, w.z);
        turn = Math.atan2(w.x, w.z) - root.rotation.y;
        turn = ((((turn + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI;
        turn = Math.abs(turn) > 1.9 ? 0 : T.MathUtils.clamp(turn, -1.05, 1.05);
        tilt = T.MathUtils.clamp(Math.atan2(w.y, flat), -0.45, 0.45);
      }
      look = T.MathUtils.damp(look, turn, 5, step);
      nod = T.MathUtils.damp(nod, tilt, 5, step);
      if (Math.abs(look) + Math.abs(nod) > 0.01)
        for (const [n, part] of [
          ["Neck", 0.4],
          ["Head", 0.6],
        ]) {
          const b = bones[n];
          if (!b) continue;
          // Turn about the world's vertical, expressed in the parent's frame.
          b.parent.getWorldQuaternion(q).invert();
          v.set(0, 1, 0).applyQuaternion(q);
          w.set(
            -Math.cos(root.rotation.y),
            0,
            Math.sin(root.rotation.y),
          ).applyQuaternion(q);
          b.quaternion.premultiply(q.setFromAxisAngle(w, nod * part));
          b.quaternion.premultiply(q.setFromAxisAngle(v, look * part));
        }
    },
    acts,
    play,
    mixer,
  };
  figure.wear = dress(figure, i, bone, info, swimwear);
  return figure;
}
export async function loadPeople(progress) {
  [motions, swimwear] = await Promise.all([loadMotions(), loadSwimwear()]);
  let done = 0;
  return Promise.all(
    folk.map(async (_, i) => {
      const p = await makePerson(i);
      progress?.(++done / folk.length);
      return p;
    }),
  );
}
// Head-and-shoulders photographs for the interface.
export function portraits(renderer, people, env) {
  const px = 176,
    target = new T.WebGLRenderTarget(px, px, { samples: 4 }),
    scene = new T.Scene(),
    cam = new T.PerspectiveCamera(20, 1, 0.1, 20),
    buf = new Uint8Array(px * px * 4),
    canvas = document.createElement("canvas"),
    g = canvas.getContext("2d");
  canvas.width = canvas.height = px;
  scene.environment = env;
  scene.environmentIntensity = 0.4;
  const key = new T.DirectionalLight(0xfff0dd, 1.45);
  key.position.set(-1.5, 2.2, 2.6);
  scene.add(key, new T.HemisphereLight(0xdfe9f5, 0x8a7d6c, 0.6));
  target.texture.colorSpace = T.SRGBColorSpace;
  const out = people.map((p, i) => {
    const parent = p.root.parent;
    p.root.position.set(0, 0, 0);
    p.root.rotation.set(0, 0, 0);
    scene.add(p.root);
    scene.background = new T.Color(
      [0xc6d3da, 0xd6d0c2, 0xc3cfc2, 0xd2cbd0][i % 4],
    );
    p.mixer.update(0.01);
    p.root.updateMatrixWorld(true);
    p.head.getWorldPosition(v);
    p.bones.REye.getWorldPosition(w)
      .add(p.bones.LEye.getWorldPosition(new T.Vector3()))
      .multiplyScalar(0.5);
    const a = Math.atan2(w.x - v.x, w.z - v.z) + (i % 2 ? 0.22 : -0.22),
      far = p.tall < 1.5 ? 1.12 : 1.2;
    cam.position.set(
      v.x + Math.sin(a) * far,
      w.y + 0.05,
      v.z + Math.cos(a) * far,
    );
    cam.lookAt(v.x, v.y + 0.03, v.z);
    key.position.set(Math.sin(a - 0.7), 0.9, Math.cos(a - 0.7));
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(scene, cam);
    renderer.readRenderTargetPixels(target, 0, 0, px, px, buf);
    const img = g.createImageData(px, px);
    for (let y = 0; y < px; y++)
      img.data.set(
        buf.subarray((px - 1 - y) * px * 4, (px - y) * px * 4),
        y * px * 4,
      );
    g.putImageData(img, 0, 0);
    scene.remove(p.root);
    parent?.add(p.root);
    return canvas.toDataURL("image/webp", 0.86);
  });
  renderer.setRenderTarget(null);
  target.dispose();
  return out;
}
