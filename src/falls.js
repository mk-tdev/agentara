// Silver Falls: curtains that thin and speed up as they drop, slides that cling
// to the rock, pools that churn where the water lands, and the spray over it.
import * as T from "three";
import { drops, pools, middle } from "./gorge.js";
import { sheetAt } from "./cliff.js";
import { height, drawnAt } from "./terrain.js";
import { makeBoulders } from "./landscape.js";
import { random } from "./nature.js";
const noise = `
float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}`;
const lit = `uniform vec3 glow,sunny;`,
  finish = `
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 #include <fog_fragment>`;
export function makeFalls(scene) {
  const rand = random(77),
    shared = {
      time: { value: 0 },
      glow: { value: new T.Color(1, 1, 1) },
      sunny: { value: new T.Color() },
    },
    material = (vertexShader, fragmentShader, extra) => {
      const m = new T.ShaderMaterial({
        uniforms: T.UniformsUtils.clone(T.UniformsLib.fog),
        vertexShader,
        fragmentShader,
        fog: true,
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
      });
      Object.assign(m.uniforms, shared, extra);
      return m;
    };
  // ----------------------------------------------------------- the curtains
  const at = [],
    uv = [],
    kind = [],
    index = [];
  // No two falls are alike: chutes between rocks, and wide veils below them.
  const veil = [1, 1.35, 0.85, 1.2, 0.8, 1.3, 0.95, 0.9, 1.1];
  const sheet = (d, layer) => {
    const broad = veil[drops.indexOf(d)];
    const slide = d.way === "slide",
      cols = 16,
      rows = Math.max(18, Math.round(d.tall * 1.6)),
      first = at.length / 3,
      // Seconds it takes to come down, which is what stretches the water.
      falling = Math.sqrt(d.tall / 4.9);
    for (let j = 0; j <= rows; j++) {
      const f = j / rows,
        // The top edge rolls over the lip out of the pool behind it.
        run = slide || d.way === "zip" ? f : Math.sqrt(f),
        z =
          d.lip -
          0.35 * (1 - Math.min(1, f * 14)) +
          (d.foot + 0.55 - d.lip) * run,
        y = slide ? sheetAt(d, z) + 0.05 : d.from - 0.06 - d.tall * f,
        wide =
          (slide ? 1.7 : (1.15 + 1.25 * Math.sqrt(f)) * broad) *
          (layer ? 1.16 : 0.9);
      for (let i = 0; i <= cols; i++) {
        const u = (i / cols) * 2 - 1,
          // Rock splits the lip, so no two threads leave from the same place.
          rough =
            0.22 * Math.sin(u * 5 + d.tall) + 0.14 * Math.sin(u * 13 + d.lip);
        at.push(
          middle(z) + u * wide,
          y + (slide ? 0.12 * u * u : -0.05 * Math.abs(u)) + layer * 0.03,
          z + rough * Math.min(1, f * 5) * (slide ? 0.25 : 1) + layer * 0.22,
        );
        uv.push(u, f);
        kind.push(falling, d.tall, slide ? 1 : 0, layer + d.lip * 0.013);
        if (i && j) {
          const n = first + j * (cols + 1) + i;
          index.push(n - cols - 2, n - 1, n - cols - 1, n - cols - 1, n - 1, n);
        }
      }
    }
  };
  for (const d of drops) for (const layer of [0, 1]) sheet(d, layer);
  // Side streams that found their own way, clinging to the rock beside it.
  drops.forEach((d, n) => {
    if (d.way === "slide" || d.tall < 9) return;
    for (const [s, far, w, lag] of [
      [-1, 3.1, 0.34, 0.1],
      [-1, 4.7, 0.22, 0.32],
      [1, 3.7, 0.28, 0.2],
    ]) {
      const first = at.length / 3,
        rows = Math.round(d.tall * 1.5),
        turn = n * 2.1 + far;
      for (let j = 0; j <= rows; j++) {
        const f = j / rows,
          z = d.lip + 0.2 + (d.foot - d.lip + 0.2) * (lag + (1 - lag) * f),
          x =
            middle(z) +
            s *
              (far * (0.72 + 0.28 * Math.sin(f * 2.6)) +
                0.45 * Math.sin(f * d.tall * 0.24 + turn) +
                0.16 * Math.sin(f * d.tall * 0.8 + turn)),
          wide = w * (0.75 + 0.5 * Math.sin(f * 9 + turn) ** 2 + f * 0.5);
        for (let i = 0; i <= 4; i++) {
          const u = i / 2 - 1,
            px = x + u * wide;
          at.push(px, Math.max(d.to, drawnAt(px, z) + 0.09), z);
          uv.push(u * 0.8, f);
          kind.push(Math.sqrt(d.tall / 4.9) * 1.5, d.tall, 1, turn);
          if (i && j) {
            const k = first + j * 5 + i;
            index.push(k - 6, k - 1, k - 5, k - 5, k - 1, k);
          }
        }
      }
    }
  });
  // The brook runs out of the lowest pool.
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(at, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setAttribute("kind", new T.Float32BufferAttribute(kind, 4));
  g.setIndex(index);
  const curtain = new T.Mesh(
    g,
    material(
      `attribute vec4 kind;varying vec2 q;varying vec4 k;varying float far;uniform float time;${noise}
#include <fog_pars_vertex>
void main(){q=uv;k=kind;vec3 p=position;
 float sway=n2(vec2(uv.x*2.+kind.w*9.,uv.y*3.-time*.9))-.5;
 p.z+=sway*.5*uv.y*(1.-kind.z);p.x+=(n2(vec2(uv.y*2.4-time*.5,kind.w*7.))-.5)*.35*uv.y*(1.-kind.z);
 vec4 mvPosition=modelViewMatrix*vec4(p,1.);far=smoothstep(60.,330.,-mvPosition.z);gl_Position=projectionMatrix*mvPosition;
 #include <fog_vertex>
}`,
      `varying vec2 q;varying vec4 k;varying float far;uniform float time;${lit}${noise}
#include <fog_pars_fragment>
void main(){
 // Clock time along the fall: threads stretch out as they gather speed.
 float fall=mix(sqrt(q.y),q.y*1.35,k.z)*k.x,run=(fall-time)*mix(1.,1.15,k.z);
 float s=k.w*31.,u=q.x*(1.+.25*q.y);
 float a=n2(vec2(u*7.+s,run*3.1)),b=n2(vec2(u*17.+s*2.,run*5.3)),c=n2(vec2(u*41.+s*3.,run*8.));
 float threads=a*.46+b*.33+c*.21;
 float lace=n2(vec2(u*5.-s,run*1.4+3.));
 float body=smoothstep(.30+.18*q.y*(1.-k.z),.66,threads+.16*lace);
 float edge=smoothstep(1.,.55,abs(q.x)+.3*(a-.5)+.12*(b-.5));
 float top=smoothstep(.0,.03,q.y);
 float alpha=(.22+.78*body)*edge*mix(.55,1.,top);
 alpha=mix(alpha,edge*.92,far);
 // Green where it is still thick at the lip, white once it breaks.
 float broken=clamp(smoothstep(.0,.16,q.y)*.75+body*.45,0.,1.);
 vec3 col=glow*mix(vec3(.30,.52,.52),vec3(1.12,1.18,1.2),broken)*(.66+.5*threads);
 col+=sunny*(.10+.38*pow(c*b,1.5)+.10*body);
 gl_FragColor=vec4(col,alpha*mix(.92,.8,k.z));
 if(gl_FragColor.a<.02)discard;${finish}
}`,
    ),
  );
  curtain.renderOrder = 3;
  // -------------------------------------------------------------- the pools
  const pat = [],
    puv = [],
    size = [],
    pin = [];
  pools.forEach(([from, to, y], n) => {
    const deep = n === pools.length - 1,
      half = 3.25,
      a = from - (n ? 0.75 : 0),
      b = to + 0.12,
      rows = 10,
      cols = 8,
      first = pat.length / 3;
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= cols; i++) {
        const z = a + ((b - a) * j) / rows,
          u = (i / cols) * 2 - 1;
        pat.push(
          middle(z) + u * half,
          // Drawn down a little where it pulls toward the edge.
          y - 0.1 * (deep ? 0 : Math.max(0, (j - 7) / 3) * (1 - u * u)),
          z,
        );
        puv.push(u * half, z - a);
        size.push(b - a, n ? 1 : 0, n * 3.7);
        if (i && j) {
          const m = first + j * (cols + 1) + i;
          pin.push(m - cols - 2, m - 1, m - cols - 1, m - cols - 1, m - 1, m);
        }
      }
  });
  const pg = new T.BufferGeometry();
  pg.setAttribute("position", new T.Float32BufferAttribute(pat, 3));
  pg.setAttribute("uv", new T.Float32BufferAttribute(puv, 2));
  pg.setAttribute("size", new T.Float32BufferAttribute(size, 3));
  pg.setIndex(pin);
  const water = new T.Mesh(
    pg,
    material(
      `attribute vec3 size;varying vec2 q;varying vec3 z,w;uniform float time;${noise}
#include <fog_pars_vertex>
void main(){q=uv;z=size;vec3 p=position;float near=exp(-uv.y*.9)*size.y;
 p.y+=(n2(uv*1.6+vec2(0.,-time*1.6))-.5)*(.07+.26*near);w=p;
 vec4 mvPosition=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mvPosition;
 #include <fog_vertex>
}`,
      `varying vec2 q;varying vec3 z,w;uniform float time;${lit}${noise}
#include <fog_pars_fragment>
void main(){
 // Everything streams away from where the curtain lands.
 float d=length(vec2(q.x*.8,q.y-.55)),e=.05;vec2 p=q+z.z;
 vec2 flow=vec2(0.,-time*.85);
 float a=n2(p*2.1+flow),ax=n2(p*2.1+flow+vec2(e*3.,0.)),ay=n2(p*2.1+flow+vec2(0.,e*3.));
 float b=n2(p*5.3+flow*1.7);
 vec3 n=normalize(vec3((a-ax)*1.4,1.,(a-ay)*1.4)),v=normalize(cameraPosition-w);
 float f=.04+.96*pow(1.-max(dot(n,v),0.),5.);
 float rings=.5+.5*sin(d*7.-time*5.5+a*3.);
 float churn=z.y*exp(-d*d*.42);
 float foam=clamp(churn*1.5+z.y*smoothstep(.62,.86,a*.55+b*.45+.18*exp(-d*.35)+.07*rings*exp(-d*.4))*.8*exp(-d*.22),0.,1.);
 vec3 deep=mix(vec3(.10,.36,.36),vec3(.03,.16,.18),smoothstep(3.2,.4,abs(q.x)));
 vec3 col=glow*mix(deep*(.8+.4*a),vec3(.62,.74,.82),f*.75);
 col=mix(col,glow*vec3(1.08,1.14,1.16)*(.75+.35*b),foam*.92);
 col+=sunny*(foam*.22+pow(max(b*a-.42,0.),1.)*.5*f);
 gl_FragColor=vec4(col,max(foam,.80+.2*f));${finish}
}`,
    ),
  );
  water.material.depthWrite = true;
  water.renderOrder = 2;
  // ------------------------------------------------- droplets, spray and mist
  const from = [],
    speed = [],
    life = [];
  const fly = (x, y, z, vx, vy, vz, pull, last, size, alpha) => {
    from.push(x, y, z);
    speed.push(vx, vy, vz, pull);
    life.push(rand(), last, size, alpha);
  };
  for (const d of drops) {
    const slide = d.way === "slide",
      big = Math.min(1, d.tall / 24),
      T_ = Math.sqrt(d.tall / 4.9),
      span = d.foot + 0.5 - d.lip,
      off = () => (rand() + rand() - 1) * 2.1;
    // Loose drops that left with the water and fell beside it.
    if (!slide)
      for (let i = 0; i < 90 + d.tall * 5; i++)
        fly(
          middle(d.lip) + off() * 0.75,
          d.from + 0.05,
          d.lip,
          (rand() - 0.5) * 0.9,
          0.4 * rand(),
          (span / T_) * (0.95 + rand() * 0.45),
          4.9,
          T_,
          0.05 + rand() * 0.07,
          0.85,
        );
    // What it throws up again when it hits the pool.
    for (let i = 0; i < 90 + 130 * big; i++) {
      const a = rand() * 6.283,
        out = (0.5 + rand() * 1.9) * (0.6 + 0.6 * big);
      fly(
        middle(d.foot) + off() * 0.9,
        d.to + 0.05,
        d.foot + 0.5 + rand() * 0.5,
        Math.cos(a) * out,
        1.6 + rand() * 2.9 * (0.5 + big),
        Math.sin(a) * out + 0.7,
        4.9,
        0.55 + rand() * 0.55,
        0.05 + rand() * 0.09,
        0.8,
      );
    }
    // Soft clouds of it, drifting off on the wind the falls make themselves.
    for (let i = 0; i < 14 + 26 * big; i++)
      fly(
        middle(d.foot) + off() * 1.2,
        d.to + 0.3 + rand() * d.tall * 0.22,
        d.foot + 0.6,
        (rand() - 0.5) * 0.9,
        0.25 + rand() * 0.55,
        0.35 + rand() * 0.8,
        0.02,
        3.5 + rand() * 4,
        2 + rand() * 3.4,
        slide ? 0.1 : 0.17,
      );
  }
  const drops_ = new T.BufferGeometry();
  drops_.setAttribute("position", new T.Float32BufferAttribute(from, 3));
  drops_.setAttribute("speed", new T.Float32BufferAttribute(speed, 4));
  drops_.setAttribute("life", new T.Float32BufferAttribute(life, 4));
  const tall = { value: 900 },
    vertex = `attribute vec4 speed,life;varying float a;varying float soft;uniform float time,tall,since;
#include <fog_pars_vertex>
void main(){float k=since>=0.?since/life.y:fract(time/life.y+life.x*7.),t=k*life.y;
 vec3 p=position+speed.xyz*t;p.y-=speed.w*t*t;
 vec4 mvPosition=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mvPosition;
 soft=step(.6,life.z);float px=life.z*(1.+soft*k)*tall/-mvPosition.z;
 a=life.w*(k>1.?0.:mix(1.-k*k,sin(k*3.1416),soft))*mix(smoothstep(.4,1.4,px),1.,soft)*mix(1.,smoothstep(1.,7.,-mvPosition.z),soft);
 gl_PointSize=clamp(px,1.3,mix(16.,420.,soft));
 #include <fog_vertex>
}`,
    fragment = `varying float a;varying float soft;${lit}
#include <fog_pars_fragment>
void main(){float d=length(gl_PointCoord-.5)*2.;float s=mix(smoothstep(1.,.35,d),exp(-d*d*3.)*(1.-d),soft);
 if(d>1.)discard;gl_FragColor=vec4(glow*vec3(1.12,1.16,1.18)+sunny*.25,a*s);${finish}
}`,
    spray = new T.Points(
      drops_,
      material(vertex, fragment, {
        tall,
        since: { value: -1 },
      }),
    );
  spray.frustumCulled = false;
  spray.renderOrder = 4;
  // One big splash for whoever has just landed in a pool.
  const burst = new T.BufferGeometry(),
    n = 260,
    bp = new Float32Array(n * 3),
    bs = new Float32Array(n * 4),
    bl = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const a = rand() * 6.283,
      out = 0.6 + rand() * 2.6;
    bs.set(
      [Math.cos(a) * out, 2 + rand() * 4.4, Math.sin(a) * out, 4.9],
      i * 4,
    );
    bl.set([rand(), 0.7 + rand() * 0.6, 0.06 + rand() * 0.13, 0.95], i * 4);
  }
  burst.setAttribute("position", new T.BufferAttribute(bp, 3));
  burst.setAttribute("speed", new T.BufferAttribute(bs, 4));
  burst.setAttribute("life", new T.BufferAttribute(bl, 4));
  const since = { value: 9 },
    crash = new T.Points(burst, material(vertex, fragment, { tall, since }));
  crash.frustumCulled = false;
  crash.renderOrder = 4;
  crash.visible = false;
  // ---------------------------------------------------------------- the rock
  // Blocks the water has brought down, dark and wet along its edges.
  const blocks = [];
  const lay = (x, z, s, up = 0) =>
    blocks.push([x, height(x, z) + s * 0.12 + up, z, s, rand() * 6]);
  pools.forEach(([a, b], k) => {
    for (const s of [-1, 1])
      for (let i = 0; i < 4 + (b - a) * 0.6; i++) {
        const z = a + (b - a) * rand();
        // The path comes to the last pool from the west. Leave the view open.
        if (k === pools.length - 1 && s < 0 && z > -225.5 && rand() < 0.6)
          continue;
        lay(middle(z) + s * (3.1 + rand() * 1.1), z, 0.35 + rand() ** 2 * 0.95);
      }
  });
  for (const d of drops)
    for (const s of [-1, 1]) {
      lay(
        middle(d.lip) + s * (2 + rand() * 0.5),
        d.lip + 0.1,
        0.7 + rand() * 0.5,
      );
      for (let i = 0; i < 5; i++) {
        const z = d.lip + (d.foot - d.lip) * rand(),
          // Keep them off the line the ropes hang in.
          out = d.way === "rope" && s > 0 ? 4.4 : 2.7;
        lay(middle(z) + s * (out + rand() * 1.3), z, 0.5 + rand() * 1.1);
      }
      if (d.way === "slide") continue;
      // A rock or two standing in the landing.
      lay(
        middle(d.foot) + s * (1.5 + rand() * 0.9),
        d.foot + 0.4,
        0.4 + rand() * 0.35,
        0.5,
      );
    }
  const rocks = makeBoulders(blocks);
  rocks.material.color.set(0x7d8c98);
  rocks.material.roughness = 0.62;
  scene.add(water, curtain, spray, crash, rocks);
  const heart = new T.Vector3(middle(-262), 170, -262);
  return {
    splash(x, y, z, k = 1) {
      crash.position.set(x, y, z);
      crash.scale.setScalar(k);
      since.value = 0;
      crash.visible = true;
    },
    update(t, dt, camera, light, px) {
      const far = camera.position.distanceTo(heart);
      shared.time.value = t % 4000;
      shared.glow.value
        .copy(light.fog)
        .multiplyScalar(1.05 - light.night * 0.35);
      shared.sunny.value.copy(light.sun).multiplyScalar(light.shine * 0.22);
      tall.value = px / (2 * Math.tan((camera.fov * Math.PI) / 360));
      spray.visible = far < 260;
      if (crash.visible) {
        since.value += dt;
        crash.visible = since.value < 1.4;
      }
    },
  };
}
