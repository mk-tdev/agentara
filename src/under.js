// With goggles on: the lake from below. Green light, weed, small fish, and a
// rowboat nobody has rowed for a long time.
import * as T from "three";
import { Kit } from "./kit.js";
import { loft } from "./craft.js";
import { wreck, shore, sunkenBell } from "./town.js";
import { height } from "./terrain.js";
import { random } from "./nature.js";
import { paint } from "./assets.js";
import { cue } from "./sound.js";
import { makeDepths } from "./depths.js";
import { air } from "./weather.js";
const PI = Math.PI;
export function makeUnder(scene, materials) {
  const all = new T.Group(),
    rand = random(77),
    time = { value: 0 },
    glow = { value: new T.Color(0x2f7f86) },
    murk = new T.Color();
  all.visible = false;
  scene.add(all);
  // The surface from underneath: bright overhead, a mirror farther out.
  const lid = new T.Mesh(
    new T.PlaneGeometry(150, 150).rotateX(PI / 2),
    new T.ShaderMaterial({
      uniforms: { time, glow, murk: { value: murk } },
      side: T.DoubleSide,
      vertexShader:
        "varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}",
      fragmentShader: `varying vec3 w;uniform float time;uniform vec3 glow,murk;
float h(vec2 p){return sin(p.x*1.7+time*.9)*sin(p.y*1.3-time*.7)+.6*sin(p.x*3.1-p.y*2.3+time*1.3)+.4*sin(p.y*5.3+p.x*1.1-time*1.9);}
void main(){
 vec3 e=normalize(w-cameraPosition);
 vec2 d=vec2(h(w.xz+vec2(.05,0.))-h(w.xz-vec2(.05,0.)),h(w.xz+vec2(0.,.05))-h(w.xz-vec2(0.,.05)));
 float up=clamp(e.y+dot(d,e.xz)*.5+d.x*.25,0.,1.);
 float window=smoothstep(.5,.8,up);
 vec3 c=mix(glow*1.5,glow*3.4+vec3(.16),window);
 c+=glow*pow(max(0.,h(w.xz*1.7)*.5),3.)*.5;
 float d2=distance(w,cameraPosition)*.05;float far=1.-exp(-d2*d2);
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 // Fog is mixed in last, as everywhere else, so that edges disappear.
 gl_FragColor.rgb=mix(gl_FragColor.rgb,sRGBTransferOETF(vec4(murk,1.)).rgb,far);
}`,
    }),
  );
  lid.position.y = 0.02;
  lid.renderOrder = -1;
  const murky = new T.Mesh(
    new T.SphereGeometry(62, 24, 16),
    new T.MeshBasicMaterial({
      side: T.BackSide,
    }),
  );
  murky.renderOrder = -2;
  all.add(lid, murky);
  const life = makeDepths(all, materials, time),
    o = new T.Object3D(),
    c = new T.Color();
  // ------------------------------------------------------------ the wreck
  const [wx, wz, wa] = wreck,
    kit = new Kit();
  kit.place(0, 0, 0);
  const hull = loft(4.1, 26, 14, (t, u) => {
    const a = PI + u * PI,
      wide = 0.68 * Math.sin(PI * Math.min(1, 0.16 + t * 0.84)) ** 0.6,
      deep = 0.52 * (0.75 + 0.25 * Math.sin(PI * t));
    return [Math.cos(a) * wide, 0.52 + Math.sin(a) * deep];
  });
  const timber = materials.timber.clone();
  timber.side = T.DoubleSide;
  timber.vertexColors = false;
  timber.color.set(0x8a8a62);
  const old = new T.Group(),
    body = new T.Mesh(hull, timber);
  old.add(body);
  for (let i = 0; i < 6; i++) {
    const z = -1.45 + i * 0.58;
    if (i !== 3) kit.box("beam", 1.16, 0.05, 0.06, 0, 0.14, z, 0x4d553c);
  }
  kit.box("timber", 1.24, 0.045, 0.24, 0, 0.38, -0.6, 0x6d7350, 0, 0.05);
  kit.box("timber", 1.1, 0.045, 0.22, 0.12, 0.2, 0.75, 0x6d7350, 0, 0.35, 0.3);
  kit.box("timber", 0.05, 0.05, 2.1, 0.95, 0.03, 0.5, 0x6d7350, 0, 0.5);
  for (let i = 0; i < 60; i++) {
    const a = rand() * 6.28;
    kit.add(
      "leaf",
      new T.IcosahedronGeometry(0.05 + rand() * 0.06, 0).scale(1.3, 0.5, 1),
      Math.cos(a) * 0.62 * rand(),
      0.06 + rand() * 0.42,
      (rand() - 0.5) * 3.2,
      0,
      a,
      0,
      [0x4d6a36, 0x5d7a3e, 0x3c5530][i % 3],
    );
  }
  // Somebody's lantern is still in the bow.
  kit.pole("metal", 0.07, 0.2, 0.1, 0.2, 1.35, 0x7d6a3a, 0.3, 0.2, 0.07, 12);
  old.add(kit.build(materials, false));
  old.position.set(wx, height(wx, wz) - 0.06, wz);
  old.rotation.set(0.07, wa, 0.2, "YXZ");
  all.add(old);
  // ------------------------------------------------------ the second bell
  const [bx, bz] = sunkenBell,
    bronze = new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.55,
      metalness: 0.45,
      side: T.DoubleSide,
    }),
    cup = new T.LatheGeometry(
      [
        [0.02, 0.78],
        [0.2, 0.77],
        [0.29, 0.7],
        [0.32, 0.56],
        [0.345, 0.38],
        [0.4, 0.2],
        [0.5, 0.05],
        [0.545, 0],
        [0.5, -0.005],
        [0.43, 0.1],
        [0.33, 0.3],
        [0.28, 0.6],
        [0.02, 0.7],
      ].map((p) => new T.Vector2(...p)),
      56,
    ),
    green = [],
    bell = new T.Group(),
    yoke = new Kit();
  for (let i = 0; i < cup.attributes.position.count; i++) {
    const x = cup.attributes.position.getX(i),
      y = cup.attributes.position.getY(i),
      z = cup.attributes.position.getZ(i),
      n =
        Math.sin(x * 13 + y * 7) * Math.sin(z * 11 - y * 9) +
        Math.sin(y * 31 + x * 5) * 0.4,
      band = Math.abs(y - 0.16) < 0.014 || Math.abs(y - 0.6) < 0.012;
    c.setRGB(0.2, 0.14, 0.05).lerp(
      new T.Color(0.09, 0.25, 0.19),
      T.MathUtils.clamp(0.62 + n * 0.5, 0, 1),
    );
    if (band) c.multiplyScalar(1.7);
    green.push(c.r, c.g, c.b);
  }
  cup.setAttribute("color", new T.Float32BufferAttribute(green, 3));
  bell.add(new T.Mesh(cup, bronze));
  yoke.place(0, 0, 0);
  yoke.box("beam", 0.92, 0.15, 0.17, 0, 0.9, 0, 0x5c5a40);
  yoke.box("metal", 0.05, 0.24, 0.2, 0.13, 0.85, 0, 0x3b4238);
  yoke.box("metal", 0.05, 0.24, 0.2, -0.13, 0.85, 0, 0x3b4238);
  bell.add(yoke.build(materials, false));
  bell.scale.setScalar(1.25);
  bell.position.set(bx, height(bx, bz) - 0.1, bz);
  bell.rotation.set(0.32, 0.7, 0.42, "YXZ");
  all.add(bell);
  // When it is rung, a ring of silt lifts away from it.
  const wave = new T.Mesh(
    new T.RingGeometry(0.75, 1, 48, 1).rotateX(-PI / 2),
    new T.MeshBasicMaterial({
      color: 0x9ec4b8,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: T.DoubleSide,
      fog: true,
    }),
  );
  wave.position.set(bx, height(bx, bz) + 0.2, bz);
  all.add(wave);
  let rung = 9;
  // ------------------------------------------------------------ stones
  const stones = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 2),
    new T.MeshStandardMaterial({ roughness: 1 }),
    520,
  );
  for (let i = 0; i < 520; i++) {
    const near = i < 60,
      x = near ? wx + (rand() - 0.5) * 12 : -170 + rand() * 268,
      z = near
        ? wz + (rand() - 0.5) * 12
        : shore(Math.max(-150, x)) + 4 + rand() * 30,
      s = 0.05 + rand() ** 3 * 0.32;
    o.position.set(x, height(x, z) + s * 0.1, z);
    o.rotation.set(rand() * 6, rand() * 6, 0);
    o.scale.set(s * 1.2, s * 0.7, s);
    o.updateMatrix();
    stones.setMatrixAt(i, o.matrix);
    stones.setColorAt(i, c.setHSL(0.14, 0.14, 0.05 + rand() * 0.09));
  }
  stones.frustumCulled = false;
  all.add(stones);
  // ------------------------------------------------------------ light shafts
  const shafts = Array.from({ length: 11 }, (_, i) => {
    const m = new T.Mesh(
      new T.PlaneGeometry(0.9 + rand() * 1.3, 8).translate(0, -4, 0),
      new T.ShaderMaterial({
        uniforms: { time, glow, k: { value: i * 1.7 } },
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        blending: T.AdditiveBlending,
        vertexShader:
          "varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader:
          "varying vec2 q;uniform float time,k;uniform vec3 glow;void main(){float a=smoothstep(0.,.5,q.x)*smoothstep(1.,.5,q.x)*q.y*q.y*(.45+.4*sin(time*.5+k*3.)*sin(time*.23+k));gl_FragColor=vec4(glow*1.5*max(a,0.)*.32,1.);}",
      }),
    );
    m.userData = { x: (rand() - 0.5) * 20, z: (rand() - 0.5) * 20 };
    m.rotation.z = 0.24;
    all.add(m);
    return m;
  });
  const N = 90,
    motes = new T.Points(
      new T.BufferGeometry().setAttribute(
        "position",
        new T.BufferAttribute(new Float32Array(N * 3), 3),
      ),
      new T.PointsMaterial({
        color: 0xcfe8dc,
        size: 0.018,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
      }),
    ),
    B = 120,
    air_ = new T.InstancedMesh(
      new T.SphereGeometry(1, 12, 8),
      // Bright at the rim, clear in the middle, as bubbles are.
      new T.ShaderMaterial({
        uniforms: { glow },
        transparent: true,
        depthWrite: false,
        vertexShader:
          "varying vec3 n,e;void main(){vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);e=normalize(-p.xyz);gl_Position=projectionMatrix*p;}",
        fragmentShader:
          "varying vec3 n,e;uniform vec3 glow;void main(){float k=1.-abs(dot(normalize(n),normalize(e)));float s=smoothstep(.86,.97,dot(normalize(n),normalize(vec3(.3,.8,.5))));gl_FragColor=vec4(glow*2.6+.16+s*.6,clamp(k*k*.85+s+.08,0.,1.));}",
      }),
      B,
    ),
    beads = Array.from({ length: B }, () => ({
      p: new T.Vector3(0, 9, 0),
      r: 0,
      k: rand() * 6,
    }));
  motes.frustumCulled = air_.frustumCulled = false;
  all.add(motes, air_);
  let breath = 2,
    bead = 0,
    out = 0;
  return {
    life,
    bell: [bx, height(bx, bz) + 0.5, bz],
    ring() {
      rung = 0;
      cue("sunken", bx, bz);
    },
    wreck: [wx, height(wx, wz) + 0.4, wz],
    get on() {
      return all.visible;
    },
    // Call after the sky has had its say, so that the water has the last word.
    update(t, dt, on, { camera, swimmer, night }) {
      all.visible = on;
      air.diveK.value = on ? 1 : 0;
      if (!on) return life.leave();
      air.diveT.value = t;
      time.value = t;
      const day = 1 - night * 0.86;
      glow.value.setRGB(0.055, 0.25, 0.27).multiplyScalar(day);
      murk.copy(glow.value);
      const deep = T.MathUtils.clamp(-camera.position.y / 16, 0, 1);
      murk.multiplyScalar(1 - deep * 0.5);
      scene.fog.color.copy(murk);
      // Whole parts of the density carry mist, which has no business down here.
      scene.fog.density = 0.05;
      murky.material.color.copy(murk);
      murky.position.copy(camera.position);
      lid.position.set(camera.position.x, 0.02, camera.position.z);
      const e = camera.position;
      life.update(t, dt, swimmer);
      rung += dt;
      const swing = Math.exp(-rung * 0.5) * Math.sin(rung * 3.6) * 0.075;
      bell.rotation.z = 0.42 + swing;
      wave.visible = rung < 5;
      wave.scale.setScalar(1 + rung * 2.1);
      wave.material.opacity = 0.3 * Math.max(0, 1 - rung / 5) ** 2;
      for (const m of shafts) {
        const u = m.userData,
          wrap = (a, b) => b + ((((a - b + 10) % 20) + 20) % 20) - 10;
        m.position.set(wrap(u.x, e.x), 0.02, wrap(u.z, e.z));
        m.rotation.y = Math.atan2(e.x - m.position.x, e.z - m.position.z);
        m.visible = day > 0.3;
      }
      const mp = motes.geometry.attributes.position;
      for (let i = 0; i < N; i++) {
        const w = (v, c_, r) =>
          c_ + ((((v - c_ + r) % (2 * r)) + 2 * r) % (2 * r)) - r;
        mp.setXYZ(
          i,
          w(i * 1.37 + Math.sin(t * 0.2 + i) * 0.3, e.x, 4),
          Math.min(-0.1, w(i * 0.73 - t * 0.03, e.y, 2)),
          w(i * 2.11 + Math.cos(t * 0.17 + i) * 0.3, e.z, 4),
        );
      }
      mp.needsUpdate = true;
      // In through the regulator, and out in a rush of bubbles.
      if ((breath -= dt) < 0) {
        breath = 5.2 + Math.random();
        out = 1.5;
        cue("bubble", swimmer.x, swimmer.z);
      }
      if (breath < 1.7 && breath + dt >= 1.7)
        cue("inhale", swimmer.x, swimmer.z);
      if (out > 0) {
        out -= dt;
        for (let i = 0; i < 2; i++) {
          if (Math.random() > dt * 26) continue;
          const b = beads[bead++ % B];
          b.p.set(
            swimmer.x + (Math.random() - 0.5) * 0.12,
            swimmer.y + Math.random() * 0.06,
            swimmer.z + (Math.random() - 0.5) * 0.12,
          );
          b.r = 0.012 + Math.random() ** 2 * 0.035;
        }
      }
      beads.forEach((b, i) => {
        // They swell and wobble on the way up.
        b.p.y += dt * (0.55 + b.r * 9);
        b.p.x += Math.sin(t * 6 + b.k) * dt * 0.12;
        b.p.z += Math.cos(t * 5 + b.k * 2) * dt * 0.1;
        b.r *= 1 + dt * 0.12;
        if (b.p.y > -0.03) b.p.y = 9;
        const r = b.p.y > 1 ? 0 : b.r,
          w = Math.sin(t * 9 + b.k) * 0.14;
        o.position.copy(b.p);
        o.scale.set(r * (1 + w), r * (0.78 - w), r * (1 + w));
        o.updateMatrix();
        air_.setMatrixAt(i, o.matrix);
      });
      air_.instanceMatrix.needsUpdate = true;
    },
  };
}
