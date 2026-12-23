// Behind Silver Falls. Something in the pool lights up when it is disturbed,
// and small lamps of the same color hang from the roof.
import * as T from "three";
import { rooms } from "./rooms.js";
import { random } from "./nature.js";
import { noise } from "./terrain.js";
import { cue } from "./sound.js";
const PI = Math.PI;
export function makeCave(env) {
  const { w, d, items } = rooms.cave,
    pool = items.find((o) => o.type === "pool"),
    scene = new T.Scene(),
    rand = random(31),
    h = 5.2;
  scene.background = new T.Color(0x04080a);
  scene.fog = new T.FogExp2(0x061216, 0.03);
  scene.environment = env;
  scene.environmentIntensity = 0.05;
  const rough = (x, y, z) =>
    noise(x * 0.9 + y * 0.7, z * 0.9 - y * 0.5) * 0.75 +
    noise(x * 2.7 - y * 1.9 + 4, z * 2.7 + y * 2.3) * 0.28;
  const stone = new T.MeshStandardMaterial({
    color: 0x6d6a66,
    roughness: 0.62,
    side: T.DoubleSide,
    vertexColors: true,
  });
  const tint = (g, base = 0.55) => {
    const p = g.attributes.position,
      c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const v =
        base + 0.55 * noise(p.getX(i) * 1.7 + 9, p.getY(i) * 1.7 + p.getZ(i));
      c.set([v, v * 0.98, v * 0.94], i * 3);
    }
    g.setAttribute("color", new T.BufferAttribute(c, 3));
    g.computeVertexNormals();
    return g;
  };
  // One shell for walls and roof, pushed about by noise, open to the south.
  const shell = new T.SphereGeometry(1, 110, 60, 0, 2 * PI, 0, PI * 0.56),
    sp = shell.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    let x = sp.getX(i),
      y = sp.getY(i),
      z = sp.getZ(i);
    const q = Math.max(Math.abs(x), Math.abs(z)) / Math.hypot(x, z || 1e-6),
      k = 1 / (0.35 + 0.65 * q);
    x *= (w / 2 + 0.55) * Math.min(1.22, k);
    z *= (d / 2 + 0.55) * Math.min(1.22, k);
    y = y * h;
    const n = rough(x, y, z);
    const l = Math.hypot(x, z) || 1;
    sp.setXYZ(
      i,
      x + (x / l) * n * 0.7,
      y - n * 0.85 * Math.max(0.1, y / h),
      z + (z / l) * n * 0.7,
    );
  }
  const walls = new T.Mesh(tint(shell), stone);
  walls.receiveShadow = true;
  const ground = new T.PlaneGeometry(w + 3, d + 3, 90, 80).rotateX(-PI / 2),
    gp = ground.attributes.position,
    inPool = (x, z) =>
      ((x - pool.x) / (pool.w / 2 + 0.1)) ** 2 +
      ((z - pool.z) / (pool.d / 2 + 0.1)) ** 2;
  for (let i = 0; i < gp.count; i++) {
    const x = gp.getX(i),
      z = gp.getZ(i),
      e = inPool(x, z);
    gp.setY(
      i,
      e < 1.25
        ? -1.5 * Math.min(1, (1.25 - e) * 1.5)
        : 0.035 * noise(x * 1.8, z * 1.8) - 0.02,
    );
  }
  const sand = new T.Mesh(
    tint(ground, 0.62),
    new T.MeshStandardMaterial({
      color: 0x968a74,
      roughness: 0.95,
      vertexColors: true,
    }),
  );
  sand.receiveShadow = true;
  scene.add(walls, sand);
  const lump = (x, y, z, s, sy, sz) => {
    const g = new T.IcosahedronGeometry(1, 4),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const n =
        1 +
        0.32 * rough(p.getX(i) * 1.3 + x, p.getY(i) * 1.3, p.getZ(i) * 1.3 + z);
      p.setXYZ(
        i,
        p.getX(i) * n * s + x,
        p.getY(i) * n * sy + y,
        p.getZ(i) * n * sz + z,
      );
    }
    const m = new T.Mesh(tint(g), stone);
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
  };
  for (const o of items)
    if (o.type === "rock")
      lump(o.x, 0.25, o.z, o.w * 0.52, 0.9 + rand() * 0.8, o.d * 0.5);
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * 2 * PI,
      x = pool.x + Math.cos(a) * (pool.w / 2 + 0.12),
      z = pool.z + Math.sin(a) * (pool.d / 2 + 0.12);
    if (z > pool.z + 1.6 && Math.abs(x + 1.8) < 1.7) continue;
    const s = 0.16 + rand() * 0.24;
    lump(x, 0, z, s * 1.3, s * 0.7, s);
  }
  for (let i = 0; i < 38; i++) {
    const x = (rand() - 0.5) * (w - 2.5),
      z = (rand() - 0.5) * (d - 2.5),
      l = 0.3 + rand() ** 2 * 1.5,
      e = Math.hypot((2 * x) / w, (2 * z) / d);
    const g = new T.ConeGeometry(0.06 + l * 0.09, l, 10, 4).rotateX(PI),
      p = g.attributes.position;
    for (let j = 0; j < p.count; j++)
      p.setX(j, p.getX(j) * (1 + 0.2 * Math.sin(p.getY(j) * 14)));
    const m = new T.Mesh(tint(g), stone);
    m.position.set(
      x,
      Math.sqrt(Math.max(0.05, 1 - e * e)) * h - 0.35 - l / 2 + 0.3,
      z,
    );
    scene.add(m);
  }
  // ------------------------------------------------------------ the water
  const rings = Array.from({ length: 12 }, () => new T.Vector4(0, 0, -99, 0)),
    u = {
      time: { value: 0 },
      rings: { value: rings },
      wake: { value: 0.4 },
      eye: { value: new T.Vector3() },
    },
    water = new T.Mesh(
      new T.CircleGeometry(1, 64)
        .rotateX(-PI / 2)
        .scale(pool.w / 2 + 0.25, 1, pool.d / 2 + 0.25),
      new T.ShaderMaterial({
        uniforms: u,
        transparent: true,
        vertexShader:
          "varying vec3 w;varying float e;void main(){e=length(uv-.5)*2.;w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}",
        fragmentShader: `varying vec3 w;varying float e;uniform float time,wake;uniform vec4 rings[12];uniform vec3 eye;
float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){
 vec2 p=w.xz;float lit=0.,s=0.;
 for(int i=0;i<12;i++){
  float a=time-rings[i].z;if(a<0.||a>7.)continue;
  float d=distance(p,rings[i].xy),r=a*.62;
  float ring=exp(-pow((d-r)*5.,2.))*exp(-a*.55);
  lit+=(ring+exp(-d*2.4)*exp(-a*1.1)*.9)*rings[i].w;s+=ring*sin((d-r)*22.);
 }
 vec2 q=p*1.5+vec2(n(p*2.+time*.1),n(p*2.-time*.13))*1.4;
 float veins=pow(1.-abs(n(q+time*.05)*2.-1.),6.)+.5*pow(1.-abs(n(q*2.1-time*.07)*2.-1.),7.);
 float specks=step(.985,h(floor(p*46.)))*(.5+.5*sin(time*2.+h(floor(p*46.)+3.)*40.));
 float base=.10+.16*veins*(.6+wake*.5);
 float edge=smoothstep(.72,1.,e);
 float glow=base+lit*(.55+1.1*veins)+specks*(.3+lit*3.)+edge*.10;
 vec3 deep=vec3(.004,.05,.07),blue=vec3(.05,.72,.86),green=vec3(.35,1.,.78);
 vec3 c=deep+mix(blue,green,clamp(lit*.8+veins*.25,0.,1.))*glow;
 float f=pow(1.-max(normalize(eye-w).y,0.),4.);
 c+=vec3(.05,.12,.15)*f*(1.+s);
 gl_FragColor=vec4(c,.93*smoothstep(1.,.96,e));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`,
      }),
    );
  water.position.set(pool.x, -0.06, pool.z);
  scene.add(water);
  let next = 0;
  const touch = (x, z, k = 1) => rings[next++ % 12].set(x, z, u.time.value, k);
  // Glowworms, each on its own thread.
  const W = 150,
    at = new Float32Array(W * 3),
    seed = new Float32Array(W);
  for (let i = 0; i < W; i++) {
    const a = rand() * 6.28,
      r = Math.sqrt(rand()) * 0.84,
      x = Math.cos(a) * r * (w / 2 - 0.8),
      z = Math.sin(a) * r * (d / 2 - 0.8);
    at.set([x, Math.sqrt(1 - r * r) * h - 0.75 - rand() * 0.4, z], i * 3);
    seed[i] = rand();
  }
  const wormG = new T.BufferGeometry();
  wormG.setAttribute("position", new T.BufferAttribute(at, 3));
  wormG.setAttribute("seed", new T.BufferAttribute(seed, 1));
  const worms = new T.Points(
    wormG,
    new T.ShaderMaterial({
      uniforms: { time: u.time, size: { value: 900 } },
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader:
        "attribute float seed;uniform float time,size;varying float v;void main(){v=.35+.65*pow(.5+.5*sin(time*(.3+seed*.5)+seed*50.),2.);vec4 m=modelViewMatrix*vec4(position,1.);gl_PointSize=clamp(size*.055/-m.z,2.,22.);gl_Position=projectionMatrix*m;}",
      fragmentShader:
        "varying float v;void main(){float d=length(gl_PointCoord-.5)*2.;float a=exp(-d*d*9.)+.25*exp(-d*3.);gl_FragColor=vec4(vec3(.35,.95,1.)*a*v,a*v);}",
    }),
  );
  scene.add(worms);
  // Daylight through the falling water at the way out.
  const veil = new T.Mesh(
    new T.PlaneGeometry(2.1, 2.9),
    new T.ShaderMaterial({
      uniforms: { time: u.time, day: { value: 1 } },
      vertexShader:
        "varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec2 q;uniform float time,day;
float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec2 p=q*2.-1.;float arch=smoothstep(1.,.8,length(vec2(p.x,max(p.y*1.05,-.0)))+.1*n(q*7.));
 float s=n(vec2(q.x*26.,q.y*3.+time*3.1))*.6+n(vec2(q.x*60.,q.y*5.+time*5.))*.4;
 if(arch<.03)discard;gl_FragColor=vec4(mix(vec3(.03,.05,.07),vec3(.72,.86,.9)*(.55+.75*s),day*.92+.08)*arch,1.);}`,
    }),
  );
  veil.position.set(0, 1.42, d / 2 - 0.12);
  veil.rotation.y = PI;
  scene.add(veil);
  const blue = new T.PointLight(0x39d6e6, 9, 14, 1.4),
    doorway = new T.PointLight(0xcfe6ee, 7, 11, 1.5),
    sky = new T.HemisphereLight(0x2e6070, 0x0e1a1c, 0.5);
  blue.position.set(pool.x, 0.75, pool.z);
  doorway.position.set(0, 1.6, d / 2 - 1);
  scene.add(blue, doorway, sky);
  let drop = 1,
    step = 0,
    bright = 0;
  return {
    key: "cave",
    scene,
    walls: [],
    h: h - 0.9,
    // A hand through the water.
    skim(p) {
      const to = [
        Math.min(
          pool.x + pool.w / 2 - 0.5,
          Math.max(pool.x - pool.w / 2 + 0.5, p[0]),
        ),
        pool.z + pool.d / 2 - 0.55,
      ];
      for (let i = 0; i < 5; i++)
        setTimeout(
          () => touch(to[0] - 0.6 + i * 0.3, to[1] - Math.sin(i) * 0.2, 1.25),
          i * 130,
        );
      bright = 1;
      cue("dip", ...to);
      cue("shimmer", ...to);
    },
    update(eye, camera, night, t, dt, walker) {
      u.time.value = t;
      u.eye.value.copy(camera.position);
      veil.material.uniforms.day.value = 1 - night;
      doorway.intensity = 7 * (1 - night * 0.9);
      walls.visible = true;
      // From outside a dollhouse roof would be in the way.
      walls.material.side = eye ? T.DoubleSide : T.BackSide;
      bright = Math.max(0, bright - dt * 0.3);
      blue.intensity = 8 + bright * 16 + 1.2 * Math.sin(t * 0.7);
      if ((drop -= dt) < 0) {
        drop = 1.3 + Math.random() * 3.4;
        const a = Math.random() * 6.28,
          r = Math.random() * 0.8;
        const x = pool.x + (Math.cos(a) * r * pool.w) / 2,
          z = pool.z + (Math.sin(a) * r * pool.d) / 2;
        touch(x, z, 0.7);
        cue("echo", x, z);
      }
      // Footsteps on the bank are enough to wake it.
      if (walker && inPool(walker[0], walker[1]) < 2 && t - step > 0.8) {
        step = t;
        touch(
          pool.x + (walker[0] - pool.x) * 0.72,
          pool.z + (walker[1] - pool.z) * 0.72,
          0.55,
        );
      }
    },
  };
}
