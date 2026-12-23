// The fire on the shore: a stone ring, split logs to sit on, and the flames.
import * as T from "three";
import { Kit } from "./kit.js";
import { campfire, logs } from "./town.js";
import { height, smooth } from "./terrain.js";
import { random } from "./nature.js";
import { paint } from "./assets.js";
const PI = Math.PI;
// 0 when out, 1 when burning well. It catches slowly and dies down slowly.
export const blaze = (minute) =>
  smooth(1100, 1125, minute) * (1 - smooth(1385, 1425, minute));
export function makeCampfire(scene, materials) {
  const { x, z } = campfire,
    y = height(x, z),
    kit = new Kit(),
    rand = random(41);
  kit.place(x, y, z);
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * 2 * PI,
      r = 0.13 + rand() * 0.05;
    kit.add(
      "stone",
      new T.IcosahedronGeometry(r, 1).scale(1.15, 0.8, 1),
      Math.sin(a) * 0.58,
      0.05,
      Math.cos(a) * 0.58,
      0,
      a + rand(),
      0,
      [0xa9a39a, 0x8d8880, 0xbdb6aa][i % 3],
    );
  }
  kit.add(
    "leaf",
    new T.CircleGeometry(0.55, 20).rotateX(-PI / 2),
    0,
    0.025,
    0,
    0,
    0,
    0,
    0x1c1917,
  );
  // Charred logs leaning together.
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 2 * PI + 0.3;
    kit.add(
      "beam",
      new T.CylinderGeometry(0.04, 0.055, 0.56, 7),
      Math.sin(a) * 0.17,
      0.19,
      Math.cos(a) * 0.17,
      -0.85,
      a,
      0,
      i % 2 ? 0x2d2420 : 0x4a382c,
    );
  }
  // Half logs, flat side up, on short rounds.
  for (const [u, w, a] of logs) {
    kit.place(u, height(u, w), w, a);
    kit.add(
      "beam",
      new T.CylinderGeometry(0.21, 0.23, 1.62, 14, 1, false, 0, PI),
      0,
      0.44,
      0,
      0,
      0,
      -PI / 2,
      0x9a7a58,
    );
    kit.box("timber", 1.62, 0.02, 0.43, 0, 0.445, 0, 0xd8b182);
    for (const s of [-0.5, 0.5])
      kit.pole("beam", 0.13, 0.42, s, 0.12, 0, 0x7d6349, 0, 0, 0.12, 10);
  }
  // Firewood, stacked where people can reach it.
  kit.place(x + 3.5, height(x + 3.5, z + 0.5), z + 0.5, 1.4);
  for (let r = 0; r < 4; r++)
    for (let i = 0; i < 6 - r; i++)
      kit.pole(
        "beam",
        0.075,
        0.7,
        (i - (5 - r) / 2) * 0.155,
        0.07 + r * 0.13,
        rand() * 0.06,
        [0xa98660, 0x8f7050, 0xbd9a70][(i + r) % 3],
        PI / 2,
      );
  scene.add(kit.build(materials));

  const fire = makeFire(scene, x, y, z);
  return {
    update(t, minute, camera, damp = 0) {
      // A little warmth is left in the ashes late at night.
      fire.update(
        t,
        blaze(minute) * (1 - damp),
        camera,
        minute > 1400 || minute < 90 ? 0.35 : 0,
      );
    },
  };
}
// Flames, embers, sparks, smoke and the light they give, at any size.
export function makeFire(scene, x, y, z, big = 1) {
  const life = { value: 0 },
    time = { value: 0 };
  const flameMaterial = (seed) =>
    new T.ShaderMaterial({
      uniforms: { life, time, seed: { value: seed } },
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      vertexShader:
        "varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `
varying vec2 q;uniform float life,time,seed;
float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){
 float y=q.y,x=(q.x-.5)*2.;
 float a=n(vec2(x*1.7+seed,y*2.1-time*1.9)),b=n(vec2(x*4.3-seed,y*5.-time*3.3));
 float lean=(a-.5)*1.1*y+(b-.5)*.35*y;
 float w=mix(.95,.07,pow(y,.85))*(.75+.5*a);
 float body=smoothstep(1.,.1,abs(x+lean)/w);
 float top=smoothstep(1.,.42,y+(b-.5)*.5+(a-.5)*.3);
 float f=body*top*smoothstep(0.,.06,y);
 vec3 c=mix(vec3(.75,.1,.01),vec3(1.,.42,.07),smoothstep(.12,.55,f));
 c=mix(c,vec3(1.,.83,.42),smoothstep(.55,1.,f)*(1.-y*.7));
 gl_FragColor=vec4(c*pow(f,.8)*2.1*life,f*life);
}`,
    });
  const flames = [
    [1.05, 1.45, 0, 0],
    [0.85, 1.05, 0.14, 5],
    [0.85, 1.2, -0.14, 9],
  ].map(([w, h, off, seed]) => {
    const m = new T.Mesh(
      new T.PlaneGeometry(w, h).translate(off, h / 2, off * 0.6),
      flameMaterial(seed),
    );
    m.position.set(x, y + 0.08, z);
    m.renderOrder = 3;
    scene.add(m);
    return m;
  });
  // Embers in the bed, and sparks that lift off it.
  const bed = new T.Mesh(
    new T.CircleGeometry(0.42 * big, 20).rotateX(-PI / 2),
    new T.MeshBasicMaterial({
      map: paint(64, 64, (g) => {
        for (let i = 0; i < 130; i++) {
          const a = i * 2.4,
            r = 30 * Math.sqrt(i / 130);
          g.fillStyle = ["#ff7a1e", "#d63a08", "#5a1204", "#ffb347"][i % 4];
          g.beginPath();
          g.arc(32 + r * Math.cos(a), 32 + r * Math.sin(a), 2.2, 0, 7);
          g.fill();
        }
      }),
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  bed.position.set(x, y + 0.07, z);
  scene.add(bed);
  const N = 34,
    sparks = new T.Points(
      new T.BufferGeometry().setAttribute(
        "position",
        new T.BufferAttribute(new Float32Array(N * 3), 3),
      ),
      new T.PointsMaterial({
        color: 0xffa04a,
        size: 0.028,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    );
  sparks.frustumCulled = false;
  scene.add(sparks);
  const puff = paint(64, 64, (g) => {
    const q = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    q.addColorStop(0, "rgba(255,255,255,.5)");
    q.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = q;
    g.fillRect(0, 0, 64, 64);
  });
  const smoke = Array.from({ length: 8 }, (_, k) => {
    const s = new T.Sprite(
      new T.SpriteMaterial({
        map: puff,
        color: 0xb9b6b2,
        transparent: true,
        depthWrite: false,
      }),
    );
    s.userData.k = k / 8;
    scene.add(s);
    return s;
  });
  // Warm light, and its pool on the shingle.
  const light = new T.PointLight(0xff8a3a, 0, 22 * big, 1.5);
  light.position.set(x, y + 0.95 * big, z);
  scene.add(light);

  return {
    light,
    update(t, on, camera, ashes = 0) {
      const d = camera.position.distanceTo(light.position);
      time.value = t;
      life.value = on;
      const show = on > 0.01;
      for (const m of flames) {
        m.visible = show;
        m.rotation.y = Math.atan2(camera.position.x - x, camera.position.z - z);
        m.scale.setScalar((0.45 + 0.55 * on) * big);
      }
      const flicker =
        0.84 +
        0.1 * Math.sin(t * 9.7) * Math.sin(t * 5.3) +
        0.06 * Math.sin(t * 23);
      light.intensity = 30 * on * flicker * big * big;
      light.position.x = x + Math.sin(t * 7.1) * 0.05;
      bed.material.opacity = Math.max(on, ashes);
      bed.visible = bed.material.opacity > 0.01;
      sparks.visible = show && d < 45 * big;
      if (sparks.visible) {
        const p = sparks.geometry.attributes.position;
        for (let i = 0; i < N; i++) {
          const k = (t * (0.22 + (i % 5) * 0.05) + i * 0.618) % 1,
            a = i * 2.4 + t * 0.6;
          p.setXYZ(
            i,
            x + Math.sin(a) * (0.1 + k * 0.45) * big,
            y + 0.3 + k * (1.6 + (i % 4) * 0.5) * big,
            z + Math.cos(a * 1.3) * (0.1 + k * 0.45) * big,
          );
        }
        p.needsUpdate = true;
        sparks.material.opacity = on;
      }
      for (const s of smoke) {
        s.visible = show && d < 160 * big;
        if (!s.visible) continue;
        const k = (t * 0.09 + s.userData.k) % 1;
        s.position.set(
          x + k * 1.3 + Math.sin(t * 0.5 + k * 8) * 0.3 * k,
          y + (1.1 + k * 4.2) * big,
          z - k * 0.5,
        );
        s.scale.setScalar((0.4 + k * 1.9) * big);
        s.material.opacity = 0.13 * Math.sin(k * PI) * on;
      }
    },
  };
}
