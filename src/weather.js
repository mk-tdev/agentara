// Weather and seasons as you see them: mist, rain, snow, lightning, wet stone,
// bare trees. The almanac says what the sky should be doing; this eases toward
// it and hands the numbers to every material that needs them.
import * as T from "three";
import { seasonAt, weatherAt } from "./almanac.js";
import { cue } from "./sound.js";
const damp = T.MathUtils.damp,
  clamp = T.MathUtils.clamp;
export const gentle = matchMedia("(prefers-reduced-motion: reduce)").matches;
const value = (v = 0) => ({ value: v });
// Shared by reference with the shaders of ground, roofs, trees and water.
export const air = {
  wetK: value(),
  snowK: value(),
  rainK: value(),
  iceK: value(),
  autumnK: value(),
  springK: value(),
  // Under water: whether you are, and the time, for light on the lake bed.
  diveK: value(),
  diveT: value(),
  // Not for shaders.
  now: { rain: 0, storm: 0, cloud: 0.1, mist: 0, wet: 0, snowing: 0 },
  season: { spring: 0, summer: 1, autumn: 0, winter: 0, name: "summer" },
  flash: 0,
  bow: 0,
};
// Fog with a second, low layer: mist that lies on the lake and thins with height.
// Its strength rides along in the whole part of the fog density.
T.ShaderChunk.fog_pars_vertex = `
#ifdef USE_FOG
varying float vFogDepth;varying vec3 vFogAt;
#endif`;
T.ShaderChunk.fog_vertex = `
#ifdef USE_FOG
vFogDepth=-mvPosition.z;
{vec3 fp=mvPosition.xyz-viewMatrix[3].xyz;vFogAt=vec3(dot(viewMatrix[0].xyz,fp),dot(viewMatrix[1].xyz,fp),dot(viewMatrix[2].xyz,fp));}
#endif`;
T.ShaderChunk.fog_pars_fragment = `
#ifdef USE_FOG
uniform vec3 fogColor;varying float vFogDepth;varying vec3 vFogAt;
#ifdef FOG_EXP2
uniform float fogDensity;
#else
uniform float fogNear;uniform float fogFar;
#endif
#endif`;
T.ShaderChunk.fog_fragment = `
#ifdef USE_FOG
#ifdef FOG_EXP2
float fogThin=fract(fogDensity),fogMist=floor(fogDensity)/64.;
float fogFactor=1.-exp(-fogThin*fogThin*vFogDepth*vFogDepth);
if(fogMist>0.){
 float y0=max(cameraPosition.y,0.)/5.5,y1=max(vFogAt.y,0.)/5.5,dy=y1-y0;
 float thick=abs(dy)<.01?exp(-y0):(exp(-y0)-exp(-y1))/dy;
 float over=.5*(smoothstep(-40.,75.,vFogAt.z)+smoothstep(-40.,75.,cameraPosition.z));
 float bank=.75+.25*sin(vFogAt.x*.043+1.7*sin(vFogAt.z*.031))*sin(vFogAt.z*.057);
 float veil=1.-exp(-fogMist*.021*thick*over*bank*distance(vFogAt,cameraPosition));
 fogFactor=max(fogFactor,0.)+(1.-fogFactor)*veil*.94;
}
#else
float fogFactor=smoothstep(fogNear,fogFar,vFogDepth);
#endif
gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,fogFactor);
#endif`;
export const packFog = (density, mist) => density + Math.floor(mist * 64);

// Rain darkens and polishes whatever faces up. Snow settles on it.
export function weathered(mat) {
  const before = mat.onBeforeCompile;
  mat.onBeforeCompile = (s, r) => {
    before?.call(mat, s, r);
    s.uniforms.wetK = air.wetK;
    s.uniforms.snowK = air.snowK;
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform float wetK,snowK;",
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
float skyward=dot(normalize(vNormal),viewMatrix[1].xyz);
float settled=snowK*smoothstep(.3,.62,skyward);
diffuseColor.rgb=mix(diffuseColor.rgb*(1.-wetK*(.1+.28*max(skyward,0.))),vec3(.82,.87,.94),settled*.96);`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
roughnessFactor=mix(mix(roughnessFactor,.3,wetK*smoothstep(.4,.95,skyward)*.75),.95,settled);`,
      );
  };
  const key = before ? before.toString() : "";
  mat.customProgramCacheKey = () => key + "weathered";
  return mat;
}

const box = [26, 17, 26];
function makeRain(uniforms) {
  const n = 5200,
    seed = new Float32Array(n * 2 * 4);
  for (let i = 0; i < n; i++) {
    const p = [Math.random(), Math.random(), Math.random()];
    seed.set([...p, 0, ...p, 1], i * 8);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(new Float32Array(n * 6), 3));
  g.setAttribute("drop", new T.BufferAttribute(seed, 4));
  const m = new T.LineSegments(
    g,
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `attribute vec4 drop;uniform float t,much,slant;uniform vec3 eye;varying float vA;
void main(){
 vec3 b=vec3(${box.map((v) => v + ".").join(",")});
 float quick=.85+.3*fract(drop.x*91.7);
 vec3 fall=vec3(1.1+slant*2.6,-10.5,.7)*quick;
 vec3 p=mod(drop.xyz*b+fall*t-eye,b)-b*.5+eye;
 float d=distance(p,eye);
 p-=fall*.034*drop.w;
 vA=step(fract(drop.z*57.3),much)*smoothstep(.7,2.6,d)*(1.-smoothstep(8.,13.,d))*(1.-drop.w*.75);
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`,
      fragmentShader:
        "uniform vec3 tint;varying float vA;void main(){if(vA<.01)discard;gl_FragColor=vec4(tint*1.25,vA*.34);}",
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 6;
  return m;
}
// Flakes, and in autumn a few leaves, drifting through the same moving box.
function makeDrift(uniforms, n, leaf) {
  const seed = new Float32Array(n * 3).map(() => Math.random()),
    g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(seed, 3));
  const m = new T.Points(
    g,
    new T.ShaderMaterial({
      uniforms: { ...uniforms, much: value() },
      transparent: true,
      depthWrite: false,
      vertexShader: `uniform float t,much,tall;uniform vec3 eye;varying float vA,vK;
void main(){
 vec3 b=vec3(${box.map((v) => v + ".").join(",")});
 float k=fract(position.x*91.7),q=t*(.8+k*.5);
 vec3 fall=${leaf ? "vec3(.55,-.62,.3)" : "vec3(.3,-.95,.16)"}*(.75+.5*k);
 vec3 p=position*b+fall*t+vec3(sin(q+k*40.),${leaf ? ".18*sin(q*2.3)" : "0."},cos(q*.8+k*23.))*${leaf ? ".5" : ".22"};
 p=mod(p-eye,b)-b*.5+eye;
 vec4 v=viewMatrix*vec4(p,1.);
 vK=k;
 float s=${leaf ? "(.045+.03*k)*(.35+.65*abs(sin(q*2.1+k*9.)))" : "(.016+.018*k)"}*tall*projectionMatrix[1][1]/max(.1,-v.z);
 vA=step(fract(position.z*57.3),much)*smoothstep(.8,3.,-v.z)*(1.-smoothstep(9.,13.,-v.z))*min(1.,s/1.5);
 gl_PointSize=vA>0.?max(1.5,s):0.;
 gl_Position=projectionMatrix*v;
}`,
      fragmentShader: `uniform vec3 tint;varying float vA,vK;
void main(){vec2 c=gl_PointCoord*2.-1.;
 ${
   leaf
     ? "if(abs(c.x)+c.y*c.y*.6+abs(c.y)*.3>.9)discard;vec3 col=mix(vec3(.62,.2,.04),vec3(.75,.48,.08),vK)*(.35+length(tint));gl_FragColor=vec4(col,vA);"
     : "float r=dot(c,c);if(r>1.)discard;gl_FragColor=vec4(tint*1.3+.05,vA*(1.-r)*.95);"
 }
}`,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 6;
  m.visible = false;
  return m;
}
// Where drops land on stone and grass, a small crown jumps up.
function makePatter(uniforms, ground, area) {
  const n = 1300,
    g = new T.BufferGeometry();
  g.setAttribute(
    "position",
    new T.BufferAttribute(
      new Float32Array(n * 3).map(() => Math.random()),
      3,
    ),
  );
  const m = new T.Points(
    g,
    new T.ShaderMaterial({
      uniforms: { ...uniforms, tGround: { value: ground } },
      transparent: true,
      depthWrite: false,
      vertexShader: `uniform float t,much,tall;uniform vec3 eye;uniform sampler2D tGround;varying float vA,vK;
float h(float n){return fract(sin(n)*43758.5453);}
void main(){
 float turn=t*(2.6+position.y)+position.x*7.,slot=floor(turn),k=fract(turn);
 vec2 p=eye.xz+(vec2(h(slot*1.31+position.x*77.),h(slot*2.17+position.z*91.))-.5)*22.;
 float y=texture2D(tGround,(p-vec2(${area.x}.,${area.z}.))/vec2(${area.w}.,${area.h}.)).r;
 vec4 v=viewMatrix*vec4(p.x,y+.035,p.y,1.);
 vK=k;vA=step(position.z,much*1.3)*step(.06,y)*(1.-k)*(1.-smoothstep(7.,11.,-v.z));
 float s=(.03+.05*k)*tall*projectionMatrix[1][1]/max(.3,-v.z);
 gl_PointSize=vA>0.?clamp(s,1.5,26.):0.;
 gl_Position=projectionMatrix*v;
}`,
      fragmentShader: `uniform vec3 tint;varying float vA,vK;
void main(){vec2 c=gl_PointCoord*2.-1.;c.y=c.y*1.7+.3;float r=length(c);
 float ring=smoothstep(.3,.0,abs(r-.75))*step(c.y,.35+.4*vK);
 gl_FragColor=vec4(tint*1.35,ring*vA*.55);if(gl_FragColor.a<.01)discard;}`,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 5;
  m.visible = false;
  return m;
}
export const hats = [
  0x2f4a5c, 0x7a2f2b, 0x3d5a40, 0xc79a3a, 0x54446b, 0x2b2f33,
];
function makeUmbrellas(scene) {
  const n = 72,
    cloth = new T.SphereGeometry(0.62, 8, 4, 0, Math.PI * 2, 0, 1.02),
    p = cloth.attributes.position;
  // Taut between the ribs, so the hem scallops.
  for (let i = 0; i < p.count; i++) p.setY(i, (p.getY(i) - 0.32) * 0.92);
  cloth.computeVertexNormals();
  const shade = new T.InstancedMesh(
      cloth.toNonIndexed(),
      new T.MeshStandardMaterial({
        roughness: 0.75,
        side: T.DoubleSide,
        flatShading: true,
      }),
      n,
    ),
    stick = new T.InstancedMesh(
      new T.CylinderGeometry(0.009, 0.009, 0.95, 6).translate(0, -0.14, 0),
      new T.MeshStandardMaterial({ color: 0x3a2f28, roughness: 0.6 }),
      n,
    ),
    c = new T.Color();
  for (const m of [shade, stick]) {
    m.count = 0;
    m.castShadow = true;
    m.frustumCulled = false;
    scene.add(m);
  }
  const m4 = new T.Matrix4(),
    at = new T.Vector3(),
    q = new T.Quaternion(),
    e = new T.Euler(),
    size = new T.Vector3(),
    hand = new T.Vector3(),
    elbow = new T.Vector3(),
    open = new Map();
  let used = 0;
  return {
    begin: () => (used = 0),
    // Returns where the right hand goes.
    hold(i, root, tall, up, dt) {
      const k = damp(open.get(i) || 0, up ? 1 : 0, 5, dt);
      open.set(i, k);
      if (k < 0.04 || used >= n) return null;
      const a = root.rotation.y,
        s = tall / 1.75,
        side = -0.2 * s,
        out = 0.2 * s;
      hand.set(
        root.position.x + Math.cos(a) * side + Math.sin(a) * out,
        root.position.y + tall * 0.66,
        root.position.z - Math.sin(a) * side + Math.cos(a) * out,
      );
      at.copy(hand).addScaledVector(elbow.set(0, 1, 0), 0.56 * s);
      q.setFromEuler(e.set(0.1, a, 0.06, "YXZ"));
      const wide = (0.2 + 0.8 * k) * Math.min(1.05, s);
      stick.setMatrixAt(used, m4.compose(at, q, size.set(1, s, 1)));
      shade.setMatrixAt(
        used,
        m4.compose(at, q, size.set(wide, (1.5 - 0.5 * k) * s, wide)),
      );
      shade.setColorAt(used++, c.set(hats[(i * 7) % hats.length]));
      elbow.set(Math.cos(a) * -0.5, -1, Math.sin(a) * 0.5);
      return { hands: [null, hand], elbows: elbow };
    },
    end() {
      shade.count = stick.count = used;
      if (!used) return;
      shade.instanceMatrix.needsUpdate =
        stick.instanceMatrix.needsUpdate = true;
      shade.instanceColor.needsUpdate = true;
    },
  };
}
export function makeWeather(scene, ground, area) {
  const uniforms = {
      t: value(),
      much: value(),
      slant: value(),
      tall: value(900),
      eye: { value: new T.Vector3() },
      tint: { value: new T.Color() },
    },
    rain = makeRain(uniforms),
    snow = makeDrift(uniforms, 3600, false),
    leaves = makeDrift(uniforms, 130, true),
    patter = makePatter(uniforms, ground, area),
    umbrellas = makeUmbrellas(scene);
  for (const m of [rain, snow, leaves, patter]) {
    m.layers.set(1);
    scene.add(m);
  }
  // A bolt far off over the ridges, redrawn each time.
  const jag = new Float32Array(60 * 3),
    bolt = new T.LineSegments(
      new T.BufferGeometry().setAttribute(
        "position",
        new T.BufferAttribute(jag, 3),
      ),
      new T.LineBasicMaterial({
        color: 0xe6e9ff,
        transparent: true,
        fog: false,
        depthWrite: false,
      }),
    );
  bolt.frustumCulled = bolt.visible = false;
  scene.add(bolt);
  let started = false,
    strike = 6,
    age = 99,
    where = null;
  const rumbles = [];
  function hit() {
    const a = Math.random() * 6.283,
      far = 900 + Math.random() * 700;
    where = [Math.sin(a) * far, Math.cos(a) * far];
    age = 0;
    let p = [where[0], 620, where[1]];
    for (let i = 0; i < 30; i++) {
      const q = [
        p[0] + (Math.random() - 0.5) * 46,
        620 - (i + 1) * 21,
        p[2] + (Math.random() - 0.5) * 46,
      ];
      jag.set([...p, ...q], i * 6);
      p = q;
    }
    bolt.geometry.attributes.position.needsUpdate = true;
    // Three seconds to the kilometer. The storm is one to four away.
    const km = 1 + Math.random() * 3;
    rumbles.push({ in: km * 2.9, v: 1.15 - km * 0.2, at: where });
  }
  return {
    umbrellas,
    get strike() {
      return age < 1.4 ? where : null;
    },
    hit,
    // Skip the easing, as after a night's sleep.
    snap: () => (started = false),
    update(dt, t, s, camera, room, height, up, night) {
      const to = weatherAt(s.time, s.sky),
        year = seasonAt(s.time, s.sky),
        w = air.now,
        ease = (a, b, rate) => (started ? damp(a, b, rate, dt) : b);
      for (const k of ["rain", "storm", "cloud", "mist", "wet"])
        w[k] = ease(w[k], to[k], k === "wet" ? 0.25 : 0.6);
      w.snowing = ease(w.snowing, to.snowing ? 1 : 0, 0.8);
      const y = air.season;
      for (const k of ["spring", "summer", "autumn", "winter"])
        y[k] = ease(y[k], year[k], 0.7);
      y.name = year.name;
      started = true;
      const wetRain = w.rain * (1 - w.snowing),
        flakes = w.rain * w.snowing;
      // Rooms borrow the same materials, and are always dry.
      air.wetK.value = room ? 0 : w.wet * (1 - y.winter);
      air.snowK.value = room ? 0 : clamp(y.winter * 0.9 + flakes * 0.1, 0, 1);
      air.rainK.value = wetRain;
      air.iceK.value = y.winter;
      air.autumnK.value = y.autumn;
      air.springK.value = y.spring;
      const day = clamp(up * 5, 0, 1);
      air.bow =
        clamp(w.wet * 1.4, 0, 1) *
        (1 - clamp(w.rain * 2.6, 0, 1)) *
        (1 - w.storm) *
        (1 - y.winter) *
        day *
        clamp((0.72 - up) * 5, 0, 1);

      Object.assign(uniforms.t, { value: t % 3600 });
      uniforms.much.value = clamp(wetRain * 1.25, 0, 1);
      uniforms.slant.value = w.storm;
      uniforms.tall.value = height;
      uniforms.eye.value.copy(camera.position);
      uniforms.tint.value.copy(scene.fog.color).multiplyScalar(1 + night * 0.9);
      rain.visible = patter.visible = !room && wetRain > 0.02;
      snow.visible = !room && flakes > 0.02;
      snow.material.uniforms.much.value = clamp(flakes * 1.5, 0, 1);
      leaves.visible = !room && y.autumn > 0.1 && camera.position.y < 60;
      leaves.material.uniforms.much.value = y.autumn * 0.8;

      age += dt;
      if (w.storm > 0.35 && w.snowing < 0.5) {
        strike -= dt;
        if (strike < 0) {
          strike = 9 + Math.random() * 17;
          hit();
        }
      }
      // Two soft pulses, never a strobe.
      const glow =
        gentle || age > 1.4
          ? 0
          : Math.exp(-age * 5) * 0.7 +
            0.45 * Math.exp(-(((age - 0.5) * 6) ** 2));
      air.flash = glow;
      bolt.visible = !room && glow > 0.12;
      bolt.material.opacity = clamp(glow * 1.3, 0, 0.9);
      for (let i = rumbles.length - 1; i >= 0; i--)
        if ((rumbles[i].in -= dt) < 0) {
          const [r] = rumbles.splice(i, 1);
          cue("thunder", r.at[0], r.at[1], r.v);
        }
    },
  };
}
