// What lives in the lake: shoals under the piers, fish that jump, and two
// alligators in the reeds at the east end, with a sign to say so.
import * as T from "three";
import { Kit } from "./kit.js";
import { loft } from "./craft.js";
import { cove, piers, shore } from "./town.js";
import { height, smooth, noise } from "./terrain.js";
import { afloat } from "./water.js";
import { random } from "./nature.js";
import { paint } from "./assets.js";
const PI = Math.PI,
  clamp = T.MathUtils.clamp,
  damp = T.MathUtils.damp;
const turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

// Rings that spread and fade wherever something touches the water.
function makeRipples(scene, stir) {
  const map = paint(128, 128, (g) => {
    for (const [r, w, o] of [
      [58, 3, 0.75],
      [44, 3, 0.45],
      [30, 2.5, 0.25],
    ]) {
      g.strokeStyle = `rgba(255,255,255,${o})`;
      g.lineWidth = w;
      g.beginPath();
      g.arc(64, 64, r, 0, 7);
      g.stroke();
    }
  });
  const pool = Array.from({ length: 14 }, () => {
    const m = new T.Mesh(
      new T.PlaneGeometry(1, 1).rotateX(-PI / 2),
      new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
    );
    m.visible = false;
    m.renderOrder = 2;
    m.layers.set(1);
    m.userData.age = 9;
    scene.add(m);
    return m;
  });
  let next = 0;
  return {
    drop(x, z, size = 1) {
      // Close by, the water itself moves. Farther out, a drawn ring will do.
      if (stir.covers(x, z, 3))
        return stir.touch(x, z, 0.12 + size * 0.07, -0.02 - size * 0.025);
      const m = pool[next++ % pool.length];
      m.position.set(x, 0.035, z);
      Object.assign(m.userData, { age: 0, size });
    },
    update(dt, night) {
      for (const m of pool) {
        const u = m.userData,
          k = (u.age += dt) / 2.4;
        m.visible = k < 1;
        if (!m.visible) continue;
        m.scale.setScalar(u.size * (0.2 + 2.2 * Math.sqrt(k)));
        m.material.opacity = (1 - k) ** 1.5 * 0.55 * (1 - night * 0.75);
      }
    },
  };
}
// Shoals are dark shapes just under the surface. Seen flat across the water
// they vanish behind the reflection, as real ones do.
function makeShoals(scene) {
  const rand = random(19),
    pier = (key) => piers.find((p) => p.key === key),
    homes = [
      [pier("jetty").x - 5.5, pier("jetty").to + 0.5, 11, 0.4],
      [pier("jetty").x + 3, pier("jetty").to + 4, 9, 0.52],
      [pier("dock").x - 4, pier("dock").to - 1, 10, 0.36],
      [pier("pier").x + 7, pier("pier").to - 11, 10, 0.4],
      [pier("swim").x + 1, pier("swim").to + 4, 10, 0.4],
      [-66, shore(-66) + 6, 8, 0.28],
      [-30, shore(-30) + 11, 9, 0.44],
      [60, shore(60) + 9, 9, 0.36],
      [104, shore(104) + 12, 8, 0.6],
    ];
  // Seen from above: a slim body and a forked tail, in thin slices.
  const rows = 14,
    pos = [],
    idx = [];
  for (let i = 0; i <= rows; i++) {
    const t = i / rows,
      w =
        t < 0.16
          ? 0.02 + (0.16 - t) * 0.55
          : 0.02 + 0.085 * Math.sin(PI * Math.pow((t - 0.16) / 0.84, 0.8));
    pos.push(-w, 0, t - 0.5, w, 0, t - 0.5);
    if (i) idx.push(i * 2 - 2, i * 2, i * 2 - 1, i * 2 - 1, i * 2, i * 2 + 1);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  const all = homes.flatMap(([x, z, n, size], h) =>
    Array.from({ length: n }, () => ({
      h,
      x,
      z,
      size: size * (0.7 + rand() * 0.6),
      u: (rand() - 0.5) * 3.4,
      w: (rand() - 0.5) * 2.4,
      k: rand() * 6.28,
      px: null,
      pz: null,
      a: rand() * 6.28,
      fear: 0,
    })),
  );
  const material = new T.ShaderMaterial({
    uniforms: { time: { value: 0 }, strength: { value: 0.6 } },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    vertexShader: `
uniform float time;varying float see;
void main(){
 vec3 p=position;float id=float(gl_InstanceID);
 p.x+=sin(time*7.+id*1.7+p.z*5.)*.07*(.5-p.z);
 vec4 w=modelMatrix*instanceMatrix*vec4(p,1.);
 vec3 e=normalize(cameraPosition-w.xyz);
 see=smoothstep(.1,.55,e.y);
 gl_Position=projectionMatrix*viewMatrix*w;
}`,
    fragmentShader:
      "uniform float strength;varying float see;void main(){gl_FragColor=vec4(.012,.034,.036,strength*see);}",
  });
  const mesh = new T.InstancedMesh(geo, material, all.length);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  mesh.layers.set(1);
  scene.add(mesh);
  const m = new T.Matrix4(),
    q = new T.Quaternion(),
    up = new T.Vector3(0, 1, 0),
    at = new T.Vector3(),
    size = new T.Vector3();
  return (t, dt, night, scare) => {
    material.uniforms.time.value = t;
    material.uniforms.strength.value = 0.62 * (1 - night * 0.8);
    all.forEach((f, i) => {
      // The shoal drifts; each fish keeps its own loose place in it.
      const g = t * 0.13 + f.h * 2.1,
        cx = f.x + Math.sin(g) * 2.6 + Math.sin(g * 2.3) * 0.8,
        cz = f.z + Math.cos(g * 0.8) * 2;
      let x = cx + f.u + Math.sin(t * 0.5 + f.k) * 0.5,
        z = cz + f.w + Math.cos(t * 0.43 + f.k * 1.3) * 0.5;
      const near = scare ? Math.hypot(x - scare[0], z - scare[1]) : 99;
      f.fear = damp(f.fear, near < 3.2 ? 1 : 0, near < 3.2 ? 5 : 0.5, dt);
      if (scare && f.fear > 0.01) {
        x += ((x - scare[0]) / near) * f.fear * 3;
        z += ((z - scare[1]) / near) * f.fear * 3;
      }
      if (f.px != null && dt > 0) {
        const dx = x - f.px,
          dz = z - f.pz;
        if (Math.hypot(dx, dz) > 0.0004)
          f.a += turnTo(f.a, Math.atan2(dx, dz)) * (1 - Math.exp(-dt * 4));
      }
      f.px = x;
      f.pz = z;
      mesh.setMatrixAt(
        i,
        m.compose(
          at.set(x, 0.022, z),
          q.setFromAxisAngle(up, f.a),
          size.setScalar(height(x, z) < -0.2 ? f.size : 0),
        ),
      );
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
}
// Every so often one leaps clear of the water, somewhere you might see it.
function makeLeaper(scene, ripples, stir) {
  const shape = loft(0.42, 16, 10, (t, u) => {
      const a = u * 2 * PI,
        k =
          t < 0.12
            ? 0.25 + (0.12 - t) * 5
            : 0.25 + 0.75 * Math.sin(PI * ((t - 0.12) / 0.88) ** 0.8);
      return [Math.cos(a) * 0.022 * k, Math.sin(a) * 0.052 * k];
    }),
    fish = new T.Mesh(
      shape,
      new T.MeshStandardMaterial({
        color: 0x9fb0ae,
        roughness: 0.18,
        metalness: 0.55,
        side: T.DoubleSide,
      }),
    );
  fish.visible = false;
  scene.add(fish);
  let due = 4,
    jump = null;
  const step = (dt, focus) => {
    if (!jump) {
      if ((due -= dt) > 0) return;
      due = 5 + Math.random() * 11;
      for (let i = 0; i < 12; i++) {
        const a = Math.random() * 2 * PI,
          r = 9 + Math.random() * 26,
          p = [focus.x + Math.sin(a) * r, focus.z + Math.cos(a) * r];
        if (!afloat(p) || height(...p) > -0.7) continue;
        jump = {
          p,
          a: Math.random() * 6.28,
          age: 0,
          up: 0.45 + Math.random() * 0.35,
        };
        ripples.drop(...p, 1.1);
        break;
      }
      return;
    }
    const j = jump,
      T_ = 0.82,
      k = (j.age += dt) / T_,
      out = (j.age - T_ / 2) * 1.25,
      x = j.p[0] + Math.sin(j.a) * (out + 0.5),
      z = j.p[1] + Math.cos(j.a) * (out + 0.5);
    fish.visible = k < 1;
    fish.position.set(x, 4 * j.up * k * (1 - k) - 0.06, z);
    fish.rotation.set((k - 0.5) * 2.1, j.a, Math.sin(j.age * 24) * 0.25, "YXZ");
    if (k >= 1 && !j.down) {
      j.down = [x, z];
      ripples.drop(x, z, 1.7);
      stir.splash(x, z, 0.8);
    }
    if (k > 1.8) jump = null;
  };
  step.fish = fish;
  return step;
}
// ---------------------------------------------------------------- alligators
// Half-width, half-height and spine height along the body, tail tip to snout.
const form = [
  [0, 0.01, 0.022, 0.03],
  [0.1, 0.028, 0.062, 0.058],
  [0.25, 0.058, 0.092, 0.082],
  [0.38, 0.1, 0.1, 0.092],
  [0.46, 0.18, 0.104, 0.094],
  [0.55, 0.275, 0.112, 0.1],
  [0.66, 0.27, 0.112, 0.1],
  [0.74, 0.185, 0.1, 0.1],
  [0.785, 0.14, 0.088, 0.1],
  [0.83, 0.165, 0.084, 0.098],
  [0.865, 0.15, 0.072, 0.09],
  [0.9, 0.108, 0.046, 0.07],
  [0.95, 0.094, 0.036, 0.062],
  [0.985, 0.082, 0.032, 0.06],
  [1, 0.035, 0.018, 0.058],
];
function along(t) {
  let i = 1;
  while (i < form.length - 1 && form[i][0] < t) i++;
  const a = form[i - 1],
    b = form[i],
    k = smooth(a[0], b[0], t);
  return [1, 2, 3].map((j) => a[j] + (b[j] - a[j]) * k);
}
function alligator(length) {
  const cols = 32,
    body = loft(1, 150, cols, (t, u) => {
      const [w, h, y] = along(t),
        a = u * 2 * PI,
        c = Math.cos(a),
        s = Math.sin(a),
        // Squarer than an ellipse, flat underneath.
        px = -Math.sign(c) * Math.abs(c) ** 0.8 * w,
        py = Math.sign(s) * Math.abs(s) ** 0.8 * h * (s < 0 ? 0.8 : 1);
      let bump = 0;
      if (s > 0.25 && t < 0.82) {
        // Rows of bony plates, meeting in a single crest on the tail.
        const row = Math.max(0, Math.sin(t * 150)) ** 1.5,
          lines =
            t < 0.36
              ? Math.max(0, 1 - Math.abs(px) / (w * 0.35 + 0.004)) * 1.7
              : Math.max(0, Math.cos((px / w) * 9.4)) ** 2;
        bump = row * lines * 0.042 * smooth(0.25, 0.6, s) * smooth(0, 0.12, t);
      }
      return [px * 0.36, (y + py + bump) * 0.36];
    });
  const at = body.attributes.position,
    tint = new Float32Array(at.count * 3),
    col = new T.Color(),
    pale = new T.Color(0x9a936f),
    mud = new T.Color(0x4b4a34);
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i),
      y = at.getY(i),
      z = at.getZ(i),
      low = 1 - smooth(0.004, 0.022, y),
      n = noise(x * 60 + 40, z * 45 + 9);
    col
      .set(0x23271c)
      .lerp(
        mud,
        n * 0.55 + 0.25 * Math.max(0, Math.sin(z * 46)) * smooth(0.1, -0.3, z),
      )
      .lerp(pale, low * 0.8);
    // The seam of the jaw.
    if (z > 0.35 && Math.abs(y - 0.0205) < 0.002) col.multiplyScalar(0.35);
    col.toArray(tint, i * 3);
  }
  body.setAttribute("color", new T.BufferAttribute(tint, 3));
  const group = new T.Group(),
    sway = { value: 0 },
    clock = { value: 0 },
    hide = new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.62,
      side: T.DoubleSide,
    });
  hide.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { sway, clock });
    s.vertexShader = s.vertexShader
      .replace("void main()", "uniform float sway,clock;\nvoid main()")
      .replace(
        "#include <begin_vertex>",
        "vec3 transformed=position;float back=smoothstep(.12,-.5,position.z);transformed.x+=sin(clock*2.6+position.z*8.)*.07*sway*back*back+sin(position.z*5.)*.03*(1.-sway)*back;",
      );
  };
  group.add(new T.Mesh(body, hide));
  const kit = new Kit(),
    skin = 0x2c2f21,
    legs = new T.Group();
  for (const [z, w, back] of [
    [0.2, 0.068, 0],
    [0.0, 0.08, 1],
  ])
    for (const s of [-1, 1]) {
      kit.add(
        "skin",
        new T.CylinderGeometry(0.021, 0.014, 0.085, 8),
        s * (w + 0.026),
        0.027,
        z,
        0,
        0,
        s * 1.3,
        skin,
      );
      kit.add(
        "skin",
        new T.CylinderGeometry(0.013, 0.012, 0.062, 7),
        s * (w + 0.064),
        0.012,
        z + (back ? -0.012 : 0.012),
        back ? 1.25 : -1.25,
        0,
        0,
        skin,
      );
      for (let i = -2; i <= 2; i++)
        kit.add(
          "skin",
          new T.ConeGeometry(0.0045, 0.035, 5),
          s * (w + 0.066) + i * 0.0075,
          0.005,
          z + (back ? 0.03 : 0.05) - Math.abs(i) * 0.003,
          PI / 2,
          i * 0.22,
          0,
          skin,
        );
    }
  const plain = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.65,
  });
  legs.add(kit.build({ skin: plain }));
  const brow = new T.MeshStandardMaterial({ color: 0x2b2e20, roughness: 0.6 }),
    iris = new T.MeshStandardMaterial({
      color: 0x8d7a2c,
      roughness: 0.1,
      emissive: 0xc2601a,
      emissiveIntensity: 0,
    }),
    slit = new T.MeshBasicMaterial({ color: 0x080805 });
  for (const s of [-1, 1]) {
    const lid = new T.Mesh(new T.SphereGeometry(0.0125, 14, 10), brow);
    lid.scale.set(0.95, 1, 1.4);
    lid.position.set(s * 0.026, 0.0585, 0.352);
    const eye = new T.Mesh(new T.SphereGeometry(0.0062, 12, 10), iris);
    eye.position.set(s * 0.0345, 0.0605, 0.3575);
    const pupil = new T.Mesh(new T.SphereGeometry(0.0028, 6, 6), slit);
    pupil.scale.set(0.5, 1.6, 0.6);
    pupil.position.set(s * 0.0398, 0.061, 0.359);
    const nose = new T.Mesh(new T.SphereGeometry(0.0085, 8, 6), brow);
    nose.position.set(s * 0.011, 0.0305, 0.482);
    group.add(lid, eye, pupil, nose);
  }
  group.add(legs);
  group.scale.setScalar(length);
  group.traverse((n) => n.isMesh && (n.castShadow = n.receiveShadow = true));
  return { group, sway, clock, legs, iris };
}
function makeCove(scene, materials, ripples, stir) {
  const kit = new Kit(),
    [sx, sz] = cove.sign,
    ground = height(sx, sz);
  // The warning sign, and a rope from it down into the water.
  kit.place(sx, ground, sz, -PI / 2);
  for (const u of [-0.5, 0.5])
    kit.box("beam", 0.09, 2.15, 0.09, u, 0.95, -0.05, 0xb39572);
  kit.box("timber", 1.36, 0.98, 0.05, 0, 1.5, 0.02, 0xd8b182);
  const posts = [0.9, 2.3, 3.7, 5.2].map((d) => [sx, sz + d]);
  for (const [x, z] of posts) {
    kit.place(x, height(x, z), z);
    kit.pole("beam", 0.05, 1.35, 0, 0.35, 0, 0xb39572);
  }
  kit.place(0, 0, 0);
  posts.forEach(([x, z], i) => {
    if (!i) return;
    const [u, w] = posts[i - 1],
      a = new T.Vector3(u, height(u, w) + 0.92, w),
      b = new T.Vector3(x, height(x, z) + 0.92, z),
      mid = a.clone().lerp(b, 0.5);
    mid.y -= 0.14;
    kit.add(
      "cloth",
      new T.TubeGeometry(new T.QuadraticBezierCurve3(a, mid, b), 10, 0.016, 6),
      0,
      0,
      0,
      0,
      0,
      0,
      0xd9b13a,
    );
  });
  // And a marker out in the water for anyone in a boat.
  const [bx, bz] = cove.buoy;
  kit.place(bx, 0, bz);
  kit.pole("beam", 0.06, 5, 0, -0.9, 0, 0xb39572);
  scene.add(kit.build(materials));
  const board = (w, h, small) =>
    paint(512, Math.round((512 * h) / w), (g, W, H) => {
      g.fillStyle = "#f4c21b";
      g.fillRect(0, 0, W, H);
      g.strokeStyle = "#16130c";
      g.lineWidth = 12;
      g.strokeRect(14, 14, W - 28, H - 28);
      g.fillStyle = "#16130c";
      g.textAlign = "center";
      const font = (px) => `800 ${px}px "Overpass Variable", Arial, sans-serif`;
      const beast = (y, k) => {
        // A plain silhouette: tail, plated back, long jaw.
        g.save();
        g.translate(W / 2, y);
        g.scale(k, k);
        g.beginPath();
        g.moveTo(-190, 22);
        g.quadraticCurveTo(-120, 2, -78, -14);
        for (let i = 0; i < 8; i++) {
          g.lineTo(-68 + i * 17, -31);
          g.lineTo(-61 + i * 17, -21);
        }
        g.quadraticCurveTo(76, -40, 88, -25);
        g.lineTo(186, -13);
        g.lineTo(188, -4);
        g.lineTo(100, 2);
        g.lineTo(178, 14);
        g.lineTo(174, 22);
        g.lineTo(82, 21);
        g.lineTo(74, 38);
        g.lineTo(50, 38);
        g.lineTo(52, 22);
        g.lineTo(-30, 24);
        g.lineTo(-40, 40);
        g.lineTo(-66, 40);
        g.lineTo(-62, 20);
        g.quadraticCurveTo(-120, 22, -190, 22);
        g.fill();
        g.restore();
      };
      if (small) {
        beast(H * 0.36, 1.05);
        g.font = font(76);
        g.fillText("KEEP OUT", W / 2, H * 0.78);
      } else {
        g.font = font(74);
        g.fillText("ALLIGATORS", W / 2, 92);
        beast(158, 1.05);
        g.font = font(35);
        g.fillText("Stay back 10 meters", W / 2, 258);
        g.fillText("No swimming. Do not feed.", W / 2, 306);
      }
    });
  const plate = (w, h, small, x, y, z, a) => {
    const m = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshStandardMaterial({
        map: board(w, h, small),
        roughness: 0.55,
        side: T.DoubleSide,
      }),
    );
    m.position.set(x, y, z);
    m.rotation.y = a;
    m.castShadow = true;
    scene.add(m);
  };
  const face = 0.055;
  plate(1.24, 0.86, false, sx - face, ground + 1.5, sz, -PI / 2);
  // Two faces, so it reads from the lake and from along the shore.
  plate(0.95, 0.68, true, bx, 1.15, bz + 0.09, 0);
  plate(0.95, 0.68, true, bx - 0.09, 1.15, bz, -PI / 2);

  // Reeds and cattails, thinnest where the bank is worn smooth.
  const rand = random(63),
    blade = [],
    tone = [],
    index = [];
  const leaf = (x, z, a, h, lean, w, c) => {
    const n = blade.length / 3;
    for (let i = 0; i <= 4; i++) {
      const t = i / 4,
        off = lean * t * t,
        half = (w * (1 - t * 0.92)) / 2;
      for (const s of [-1, 1]) {
        blade.push(
          x + Math.cos(a) * half * s + Math.sin(a) * off,
          h * t,
          z - Math.sin(a) * half * s + Math.cos(a) * off,
        );
        tone.push(...c.map((v) => v * (0.55 + 0.45 * t)));
      }
      if (i)
        index.push(
          n + i * 2 - 2,
          n + i * 2 - 1,
          n + i * 2,
          n + i * 2,
          n + i * 2 - 1,
          n + i * 2 + 1,
        );
    }
  };
  for (let i = 0; i < 9; i++)
    leaf(
      (rand() - 0.5) * 0.2,
      (rand() - 0.5) * 0.2,
      rand() * 6.28,
      1.1 + rand() * 0.9,
      0.15 + rand() * 0.5,
      0.028,
      [0.19 + rand() * 0.08, 0.27 + rand() * 0.07, 0.07],
    );
  for (const s of [-0.06, 0.07]) {
    leaf(s, s, 1 + s * 9, 1.95 + s * 3, 0.06, 0.016, [0.24, 0.28, 0.1]);
    for (let k = 0; k < 3; k++) {
      // The brown head, as three crossed strips.
      const a = (k * PI) / 3,
        n = blade.length / 3,
        y = 1.72 + s * 3;
      for (const [u, v] of [
        [-1, 0],
        [1, 0],
        [-1, 1],
        [1, 1],
      ]) {
        blade.push(
          s + Math.cos(a) * u * 0.02 + 0.045,
          y + v * 0.19,
          s - Math.sin(a) * u * 0.02 + 0.045,
        );
        tone.push(0.13, 0.065, 0.028);
      }
      index.push(n, n + 1, n + 2, n + 2, n + 1, n + 3);
    }
  }
  const tuft = new T.BufferGeometry();
  tuft.setAttribute("position", new T.Float32BufferAttribute(blade, 3));
  tuft.setAttribute("color", new T.Float32BufferAttribute(tone, 3));
  tuft.setIndex(index);
  tuft.computeVertexNormals();
  const breeze = { value: 0 },
    green = new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.9,
      side: T.DoubleSide,
    });
  green.onBeforeCompile = (s) => {
    s.uniforms.breeze = breeze;
    s.vertexShader = s.vertexShader
      .replace("void main()", "uniform float breeze;\nvoid main()")
      .replace(
        "#include <begin_vertex>",
        "vec3 transformed=position;vec3 root=instanceMatrix[3].xyz;float g=sin(breeze*1.3+root.x*.5+root.z*.3)+.5*sin(breeze*2.9+root.x*1.7);transformed.xz+=vec2(.06,.035)*g*position.y*position.y*.4;",
      );
  };
  const stems = [];
  for (let i = 0; i < 900; i++) {
    const x = 121.5 + rand() * 27,
      d = -0.7 + rand() * 4.6,
      z = shore(x) + d,
      gap = Math.min(
        Math.abs(x - cove.bank[0]) - 2.3,
        // Patchy, and not in the swimming lane between bank and pool.
        noise(x * 0.4, z * 0.4) * 4 - 1.7,
      );
    if (gap < 0 || rand() > 1 - Math.abs(d - 1) / 4.4) continue;
    stems.push([x, z, 0.6 + rand() * 0.55, rand() * 6.28]);
  }
  const reeds = new T.InstancedMesh(tuft, green, stems.length),
    m4 = new T.Matrix4(),
    q = new T.Quaternion(),
    up = new T.Vector3(0, 1, 0);
  stems.forEach(([x, z, s, a], i) =>
    reeds.setMatrixAt(
      i,
      m4.compose(
        new T.Vector3(x, height(x, z) - 0.03, z),
        q.setFromAxisAngle(up, a),
        new T.Vector3(s, s, s),
      ),
    ),
  );
  reeds.castShadow = reeds.receiveShadow = true;
  reeds.computeBoundingSphere();
  scene.add(reeds);

  // One likes the bank, the other the open water. Both would rather leave.
  const beasts = [
    { ...alligator(3.7), wet: 0, goal: 0, home: cove.bank, a: -1.9, k: 0 },
    { ...alligator(3.1), wet: 1, goal: 1, home: null, a: 1, k: 3 },
  ];
  for (const b of beasts) {
    b.x = b.home?.[0] ?? cove.pool[0];
    b.z = b.home?.[1] ?? cove.pool[1];
    b.under = 0;
    b.last = 0;
    scene.add(b.group);
  }
  const tilt = new T.Quaternion(),
    normal = new T.Vector3();
  return {
    beasts,
    update(t, dt, minute, night, visitor, inside) {
      breeze.value = t;
      const day = minute > 500 && minute < 1090;
      for (const b of beasts) {
        const near = inside
          ? Math.hypot(visitor[0] - b.x, visitor[1] - b.z)
          : 99;
        if (b.home) {
          // Slides in when anyone comes close, and takes its time returning.
          const guest = inside
            ? Math.hypot(visitor[0] - b.home[0], visitor[1] - b.home[1])
            : 99;
          if (guest < 9.5 || !day) {
            if (!b.goal && guest < 9.5) b.shy = 40;
            b.goal = 1;
          } else if ((b.shy = (b.shy || 0) - dt) < 0 && guest > 15) b.goal = 0;
        }
        const g = t * 0.055 + b.k,
          swim = [
            cove.pool[0] + Math.sin(g) * 6.5 + (b.home ? -3 : 1),
            cove.pool[1] + Math.cos(g * 1.3) * 3 + (b.home ? -1 : 3),
          ];
        const to = b.goal ? swim : b.home,
          dx = to[0] - b.x,
          dz = to[1] - b.z,
          d = Math.hypot(dx, dz),
          floor = height(b.x, b.z),
          dry = smooth(-0.32, -0.05, floor),
          pace = Math.min(d * 0.8, dry > 0.5 ? 0.75 : near < 9 ? 1.1 : 0.55),
          go = d > 0.12 && dt > 0;
        if (go) {
          b.x += (dx / d) * pace * dt;
          b.z += (dz / d) * pace * dt;
          if (pace > 0.05)
            b.a += turnTo(b.a, Math.atan2(dx, dz)) * (1 - Math.exp(-dt * 1.6));
        } else if (b.home && !b.goal)
          b.a += turnTo(b.a, -1.9) * (1 - Math.exp(-dt * 0.8));
        if (b.dry > 0.4 && dry <= 0.4) {
          ripples.drop(b.x, b.z, 2.6);
          stir.splash(b.x, b.z, 1.5);
        }
        b.dry = dry;
        if (dry < 0.3 && b.under < 0.5)
          stir.hull(b, b.x, b.z, b.a, b.group.scale.x * 0.75, 0.42, 0.035, 0.3);
        // Out in the pool it sinks out of sight when a boat drifts near.
        b.under = damp(b.under, near < 8 && dry < 0.3 ? 1 : 0, 0.9, dt);
        const L = b.group.scale.x,
          level = -0.041 * L + Math.sin(t * 0.7 + b.k) * 0.012 - b.under * 0.62;
        b.group.position.set(
          b.x,
          Math.max(level, floor + 0.004) * (1 - dry) + (floor + 0.004) * dry,
          b.z,
        );
        const e = 0.5;
        normal
          .set(
            height(b.x - e, b.z) - height(b.x + e, b.z),
            2 * e,
            height(b.x, b.z - e) - height(b.x, b.z + e),
          )
          .normalize()
          .lerp(up, 1 - dry)
          .normalize();
        b.group.quaternion
          .setFromAxisAngle(up, b.a)
          .premultiply(tilt.setFromUnitVectors(up, normal));
        b.clock.value = t;
        b.sway.value = damp(
          b.sway.value,
          clamp((go ? pace : 0) * 1.6 + (1 - dry) * 0.25, 0, 1),
          2,
          dt,
        );
        b.legs.scale.y = 1 + 0.03 * Math.sin(t * 1.1 + b.k);
        b.iris.emissiveIntensity = night * 1.5;
        if (go && dry < 0.3 && b.under < 0.4 && t - b.last > 2.6) {
          b.last = t;
          ripples.drop(
            b.x + Math.sin(b.a) * L * 0.4,
            b.z + Math.cos(b.a) * L * 0.4,
            0.9,
          );
        }
      }
    },
  };
}
export function makeWildlife(scene, materials, stir) {
  const ripples = makeRipples(scene, stir),
    shoals = makeShoals(scene),
    leap = makeLeaper(scene, ripples, stir),
    den = makeCove(scene, materials, ripples, stir);
  return {
    beasts: den.beasts,
    leaping: leap.fish,
    update(t, dt, minute, night, focus, visitor, inside) {
      const wet = inside && afloat(visitor);
      shoals(t, dt, night, wet ? visitor : null);
      leap(dt, focus);
      den.update(t, dt, minute, night, visitor, inside);
      ripples.update(dt, night);
    },
  };
}
