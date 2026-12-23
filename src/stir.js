// Water that answers back. A patch of the lake around the viewer is simulated as
// a live height field. Oars, hulls, floats, fish and alligators push on it, and
// the lake's own shader bends its reflections with the result. Flying drops are
// drawn separately.
import * as T from "three";
import { cue } from "./sound.js";
const N = 320,
  span = 40,
  cell = span / N,
  pushes = 48,
  tick = 1 / 60,
  most = 700;
// What the lake shader needs. Red is height, green its speed, blue is foam.
export const stirred = {
  tStir: { value: null },
  stirAt: { value: new T.Vector2(1e5, 1e5) },
};
export const stirGLSL = `uniform sampler2D tStir;uniform vec2 stirAt;
vec3 stirring(vec2 q){
 vec2 w=(q-stirAt)/${span}.+.5;
 if(w.x<.004||w.y<.004||w.x>.996||w.y>.996)return vec3(0.);
 float d=1./${N}.;
 vec2 slope=vec2(texture2D(tStir,w-vec2(d,0.)).r-texture2D(tStir,w+vec2(d,0.)).r,texture2D(tStir,w-vec2(0.,d)).r-texture2D(tStir,w+vec2(0.,d)).r)/${(2 * cell).toFixed(4)};
 return vec3(slope/(1.+length(slope)*1.3),texture2D(tStir,w).b);
}`;
export function makeStir(renderer, scene) {
  const target = () =>
    new T.WebGLRenderTarget(N, N, {
      type: T.HalfFloatType,
      depthBuffer: false,
      generateMipmaps: false,
    });
  let now = target(),
    next = target();
  const list = Array.from({ length: pushes }, () => new T.Vector4()),
    froth = new Float32Array(pushes),
    material = new T.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: {
        last: { value: null },
        shift: { value: new T.Vector2() },
        at: stirred.stirAt,
        push: { value: list },
        froth: { value: froth },
        count: { value: 0 },
      },
      vertexShader:
        "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}",
      fragmentShader: `varying vec2 v;uniform sampler2D last;uniform vec2 shift,at;uniform vec4 push[${pushes}];uniform float froth[${pushes}];uniform int count;
void main(){
 vec2 p=v+shift;float d=1./${N}.;
 vec3 c=vec3(0.);
 if(p.x>0.&&p.y>0.&&p.x<1.&&p.y<1.){
  c=texture2D(last,p).rgb;
  vec3 a=(texture2D(last,p+vec2(d,0.)).rgb+texture2D(last,p-vec2(d,0.)).rgb+texture2D(last,p+vec2(0.,d)).rgb+texture2D(last,p-vec2(0.,d)).rgb)*.25;
  c.g=(c.g+(a.r-c.r)*.17)*.9935;
  c.r=mix(c.r,a.r,.012)+c.g;
  c.r*=.9985;
  c.b=mix(c.b,a.b,.03)*.98;
 }
 vec2 q=at+(v-.5)*${span}.;
 for(int i=0;i<${pushes};i++){
  if(i>=count)break;
  vec2 o=q-push[i].xy;
  float k=exp(-dot(o,o)/(push[i].z*push[i].z));
  c.r+=push[i].w*k;
  c.b+=froth[i]*k;
 }
 // Waves fade out before the edge of the patch, so there is nothing to see there.
 vec2 e=smoothstep(vec2(.5),vec2(.43),abs(v-.5));
 c*=mix(.9,1.,e.x*e.y);
 gl_FragColor=vec4(clamp(c.r,-.4,.4),clamp(c.g,-.2,.2),min(c.b,1.6),1.);
}`,
    }),
    quad = new T.Mesh(new T.PlaneGeometry(2, 2), material),
    stage = new T.Scene(),
    eye = new T.Camera();
  quad.frustumCulled = false;
  stage.add(quad);
  let queue = [],
    debt = 0,
    awake = 0;
  const center = stirred.stirAt.value,
    hulls = new Map();
  const covers = (x, z, edge = 1) =>
    Math.abs(x - center.x) < span / 2 - edge &&
    Math.abs(z - center.y) < span / 2 - edge;
  // Press the surface down (or up) in a soft circle.
  function touch(x, z, radius, amount, foam = 0) {
    if (covers(x, z)) queue.push([x, z, radius, amount, foam]);
  }

  // ------------------------------------------------------------ drops
  const place = new Float32Array(most * 3),
    look = new Float32Array(most * 2),
    drops = Array.from({ length: most }, () => ({ on: false })),
    geometry = new T.BufferGeometry(),
    tint = { value: new T.Color() };
  geometry.setAttribute("position", new T.BufferAttribute(place, 3));
  geometry.setAttribute("look", new T.BufferAttribute(look, 2));
  const spray = new T.Points(
    geometry,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { tint, tall: { value: 900 } },
      vertexShader: `attribute vec2 look;uniform float tall;varying float vA;
void main(){vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;
 float s=look.x*tall*projectionMatrix[1][1]/max(.1,-m.z);
 // Too small to draw at its true size: draw it fainter instead.
 vA=look.y*min(1.,s/1.6);gl_PointSize=look.y>0.?max(1.6,s):0.;}`,
      fragmentShader: `uniform vec3 tint;varying float vA;
void main(){vec2 c=gl_PointCoord*2.-1.;float r=dot(c,c);if(r>1.||vA<=0.)discard;
 float rim=.55+.45*r+.8*exp(-dot(c-vec2(-.3,-.35),c-vec2(-.3,-.35))*9.);
 gl_FragColor=vec4(tint*rim,vA*(1.-r*r*.7));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`,
    }),
  );
  spray.frustumCulled = false;
  spray.renderOrder = 4;
  spray.layers.set(1);
  spray.visible = false;
  scene.add(spray);
  let free = 0,
    flying = 0;
  function drop(x, y, z, vx, vy, vz, size) {
    const d = drops[free];
    free = (free + 1) % most;
    Object.assign(d, { on: true, x, y, z, vx, vy, vz, size, age: 0 });
  }
  const rand = (a, b) => a + Math.random() * (b - a);
  // Something hits the water. `power` 0.2 is a paddle's tip, 1 a leaping trout.
  function splash(x, z, power = 1, { vx = 0, vz = 0, quiet = false } = {}) {
    const n = Math.round(10 + power * 34),
      wide = 0.05 + power * 0.1;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283,
        out = rand(0.25, 1) * (0.35 + power * 0.75),
        k = Math.random();
      drop(
        x + Math.sin(a) * wide * k,
        0.02,
        z + Math.cos(a) * wide * k,
        Math.sin(a) * out + vx * rand(0.3, 1),
        rand(0.5, 1) * (0.8 + power * 1.7) * (1 - k * 0.35),
        Math.cos(a) * out + vz * rand(0.3, 1),
        rand(0.007, 0.016) * (1 + power * 0.7),
      );
    }
    touch(x, z, 0.16 + power * 0.14, -0.05 - power * 0.09, 0.3 + power * 0.5);
    if (!quiet) cue("splash", x, z, power);
  }
  return {
    covers,
    touch,
    splash,
    drop,
    // A moving body: the water it leaves closes behind it and the water ahead
    // has to get out of the way, which is what makes a wake.
    hull(key, x, z, a, length, beam, draft, foam = 0) {
      const old = hulls.get(key),
        n = Math.max(1, Math.round(length / beam)),
        points = [];
      for (let i = 0; i < n; i++) {
        const u = n < 2 ? 0 : (i / (n - 1) - 0.5) * (length - beam);
        points.push([x + Math.sin(a) * u, z + Math.cos(a) * u]);
      }
      hulls.set(key, { points, at: performance.now() });
      if (!old || performance.now() - old.at > 400) return;
      points.forEach((p, i) => {
        const o = old.points[i];
        // Someone rolling from upright to flat gains a few points.
        if (!o) return;
        const moved = Math.hypot(p[0] - o[0], p[1] - o[1]);
        if (moved < 1e-4 || moved > 2) return;
        touch(...o, beam * 0.6, draft);
        touch(
          ...p,
          beam * 0.6,
          -draft,
          // White water at the two ends only.
          i === 0 || i === n - 1 ? foam * Math.min(moved, 0.1) : 0,
        );
      });
    },
    update(dt, focus, light, height) {
      // Follow the viewer in whole cells, so the picture never smears.
      const x = Math.round(focus.x / cell) * cell,
        z = Math.round(focus.z / cell) * cell,
        shift = material.uniforms.shift.value;
      shift.set(
        T.MathUtils.clamp((x - center.x) / span, -2, 2),
        T.MathUtils.clamp((z - center.y) / span, -2, 2),
      );
      center.set(x, z);
      if (queue.length) awake = 9;
      awake -= dt;
      const moved = shift.x || shift.y;
      debt = Math.min(debt + dt, tick * 4);
      if (awake > 0) {
        let steps = Math.floor(debt / tick);
        debt -= steps * tick;
        // Even between steps, the patch has to keep up with the viewer.
        if (!steps && (moved || queue.length)) steps = 1;
        const before = renderer.getRenderTarget();
        while (steps-- > 0) {
          const some = queue.splice(0, pushes);
          some.forEach(([a, b, r, w, f], i) => {
            list[i].set(a, b, r, w);
            froth[i] = f;
          });
          material.uniforms.count.value = some.length;
          material.uniforms.last.value = now.texture;
          renderer.setRenderTarget(next);
          renderer.render(stage, eye);
          [now, next] = [next, now];
          shift.set(0, 0);
        }
        renderer.setRenderTarget(before);
        if (queue.length > pushes * 3) queue.length = pushes * 3;
        stirred.tStir.value = now.texture;
      } else if (stirred.tStir.value) {
        for (const t of [now, next]) {
          renderer.setRenderTarget(t);
          renderer.clear();
        }
        renderer.setRenderTarget(null);
        stirred.tStir.value = null;
        queue.length = 0;
      }

      flying = 0;
      drops.forEach((d, i) => {
        if (d.on) {
          d.age += dt;
          d.vy -= 9.8 * dt;
          const drag = Math.exp(-dt * 0.7);
          d.vx *= drag;
          d.vz *= drag;
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          d.z += d.vz * dt;
          if (d.y < 0 || d.age > 3) {
            d.on = false;
            if (d.y < 0 && d.size > 0.011)
              touch(d.x, d.z, 0.13, -0.007 * (d.size / 0.013));
          } else flying++;
        }
        place[i * 3] = d.x || 0;
        place[i * 3 + 1] = d.on ? d.y : -50;
        place[i * 3 + 2] = d.z || 0;
        look[i * 2] = d.size || 0;
        look[i * 2 + 1] = d.on ? 0.85 : 0;
      });
      spray.visible = flying > 0;
      if (flying) {
        geometry.attributes.position.needsUpdate = true;
        geometry.attributes.look.needsUpdate = true;
        tint.value.copy(light).multiplyScalar(1.25);
        spray.material.uniforms.tall.value = height;
      }
    },
    get flying() {
      return flying;
    },
    get awake() {
      return awake > 0;
    },
  };
}
