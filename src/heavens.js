// The rarer skies: green light over the peak on some winter nights, a sea of
// clouds below the summit on some mornings, and constellations to lie under.
import * as T from "three";
import { height, smooth } from "./terrain.js";
import { auroraAt, cloudSeaAt, seasonAt } from "./almanac.js";
import { air } from "./weather.js";
import { random } from "./nature.js";
import { constellations, starsOf } from "./stars.js";
const PI = Math.PI,
  noise = `float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n2(p);p=p*2.03+7.1;a*=.5;}return s;}`;
export function makeHeavens(scene) {
  // ---------------------------------------------------------------- aurora
  const time = { value: 0 },
    glow = { value: 0 };
  const curtains = [0, 1, 2].map((k) => {
    // A long ribbon hung across the north, folded by the shader.
    const g = new T.PlaneGeometry(1, 1, 300, 12),
      m = new T.Mesh(
        g,
        new T.ShaderMaterial({
          uniforms: { time, glow, k: { value: k } },
          transparent: true,
          depthWrite: false,
          side: T.DoubleSide,
          blending: T.AdditiveBlending,
          vertexShader: `uniform float time,k;varying vec2 q;varying float fold;${noise}
void main(){q=vec2(position.x+.5,position.y+.5);
 float a=position.x*(2.5+k*.25)+k*.12,s=time*.02;
 float w=(fb(vec2(q.x*5.+k*9.+s*2.,s))-.45)*430.+sin(q.x*26.+time*.13+k*2.)*38.;
 float r=1060.+k*120.+w;fold=w;
 vec3 p=vec3(sin(a)*r,560.+k*70.+w*.16+q.y*(760.+330.*fb(vec2(q.x*7.-s*3.,k*4.+s))),-cos(a)*r);
 // Rays lean with the field.
 p.x+=q.y*70.;
 gl_Position=projectionMatrix*viewMatrix*vec4(p+vec3(cameraPosition.x,0.,cameraPosition.z),1.);}`,
          fragmentShader: `uniform float time,glow,k;varying vec2 q;varying float fold;${noise}
void main(){float x=q.x*90.+k*31.+fold*.01;
 float ray=.35+.65*pow(n2(vec2(x*1.5-time*.21,time*.11)),1.6)*1.5;
 ray*=.6+.6*n2(vec2(x*6.+time*.33,3.));
 float part=smoothstep(.34,.66,fb(vec2(q.x*4.+time*.017+k*5.,time*.013+k)));
 float low=smoothstep(0.,.07,q.y),up=pow(1.-q.y,1.9);
 vec3 c=mix(vec3(.12,1.,.42),vec3(.16,.75,.72),smoothstep(.12,.45,q.y));
 c=mix(c,vec3(.55,.16,.72),smoothstep(.36,.9,q.y));
 c+=vec3(.75,.2,.42)*exp(-q.y*46.)*.4;
 float a=low*up*ray*part*smoothstep(0.,.12,q.x)*smoothstep(1.,.88,q.x);
 gl_FragColor=vec4(c*a*glow*(.62-.13*k),1.);
 #include <colorspace_fragment>
}`,
        }),
      );
    m.frustumCulled = false;
    m.renderOrder = -1;
    scene.add(m);
    return m;
  });
  // ---------------------------------------------------------- sea of clouds
  const level = 146,
    N = 190,
    W = 3000,
    base = new T.PlaneGeometry(W, W, N, N)
      .rotateX(-PI / 2)
      .translate(0, 0, -100),
    pos = base.attributes.position,
    land = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++)
    land[i] = height(pos.getX(i), pos.getZ(i));
  base.setAttribute("land", new T.BufferAttribute(land, 1));
  const white = { value: new T.Color() },
    shade = { value: new T.Color() },
    sunward = { value: new T.Vector3(0, 1, 0) },
    much = { value: 0 };
  const layers = [0, 1, 2, 3].map((k) => {
    const m = new T.Mesh(
      base,
      new T.ShaderMaterial({
        uniforms: { time, white, shade, sunward, much, k: { value: k } },
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        vertexShader: `attribute float land;uniform float time,k;varying vec3 w;varying float room;${noise}
void main(){w=position;float b=fb(w.xz*.0052+time*.0022);
 w.y=${level.toFixed(1)}+(b-.5)*62.+k*6.5;room=w.y-land;
 gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
        fragmentShader: `uniform vec3 white,shade,sunward;uniform float time,much,k;varying vec3 w;varying float room;${noise}
void main(){vec2 p=w.xz*.013+time*.004;
 float a=fb(p),b=fb(p+sunward.xz*.55),fine=fb(p*4.2-time*.01);
 float body=smoothstep(.2+k*.1,.42+k*.115,a+fine*.16);
 float lit=clamp(.5+(a-b)*2.6+k*.09+(fine-.5)*.3,0.,1.);
 vec3 c=mix(shade,white,lit);
 float d=length(w.xz-cameraPosition.xz);
 float al=body*mix(.94,.62,k/3.)*smoothstep(0.,26.,room+fine*18.-8.)*much*smoothstep(1480.,820.,d);
 // From underneath, or inside, there is nothing to see but mist.
 al*=smoothstep(6.,46.,cameraPosition.y-w.y);
 gl_FragColor=vec4(c,al);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`,
      }),
    );
    m.frustumCulled = false;
    m.renderOrder = 4 + k;
    scene.add(m);
    return m;
  });
  // --------------------------------------------------------- constellations
  // A wheel of real stars, turning about the pole over Heron Peak.
  const wheel = new T.Group(),
    R = 1720,
    pole = (47 * PI) / 180,
    spot = (ra, dec, out = new T.Vector3()) => {
      const a = (ra / 12) * PI,
        d = (dec * PI) / 180;
      return out.set(
        Math.cos(d) * Math.cos(a),
        Math.sin(d),
        -Math.cos(d) * Math.sin(a),
      );
    };
  const point = [],
    size = [],
    figures = {};
  for (const [key, c] of Object.entries(constellations)) {
    const at = starsOf(c).map((s) => spot(s[0], s[1]));
    at.forEach((p, i) => {
      point.push(...p.toArray().map((v) => v * R));
      size.push(starsOf(c)[i][2]);
    });
    const mid = at.reduce((a, b) => a.add(b), new T.Vector3()).normalize(),
      line = [],
      along = [];
    let run = 0;
    const total = c.lines.reduce((a, [i, j]) => a + at[i].distanceTo(at[j]), 0);
    for (const [i, j] of c.lines) {
      const l = at[i].distanceTo(at[j]);
      // Stop short of each star, as on a chart.
      const gap = Math.min(0.3, 0.014 / l);
      for (const [u, v] of [
        [i, gap],
        [j, 1 - gap],
      ]) {
        const p = at[i].clone().lerp(at[j], v).normalize().multiplyScalar(R);
        line.push(...p.toArray());
        along.push((run + l * v) / total);
      }
      run += l;
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(line, 3));
    g.setAttribute("along", new T.Float32BufferAttribute(along, 1));
    const m = new T.LineSegments(
      g,
      new T.ShaderMaterial({
        uniforms: { drawn: { value: 0 }, fade: { value: 0 } },
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        vertexShader:
          "attribute float along;varying float a;void main(){a=along;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader:
          "uniform float drawn,fade;varying float a;void main(){if(a>drawn)discard;gl_FragColor=vec4(vec3(.42,.56,.86)*fade*(.55+2.*exp(-(drawn-a)*26.)),1.);}",
      }),
    );
    m.frustumCulled = false;
    wheel.add(m);
    figures[key] = { mid, line: m, drawn: 0, held: 0, now: new T.Vector3() };
  }
  // The rest of the sky: thousands of faint ones, thickest along a pale band.
  const r = random(1609),
    north = spot(12.85, 27.13),
    p = new T.Vector3();
  for (let i = 0; i < 5200; i++) {
    do p.set(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1);
    while (p.lengthSq() > 1 || p.lengthSq() < 0.01);
    p.normalize();
    if (i > 2100) {
      // Pull these in toward the plane of the galaxy.
      const off = p.dot(north);
      p.addScaledVector(north, -off * (0.8 + 0.12 * r())).normalize();
    }
    point.push(p.x * R, p.y * R, p.z * R);
    size.push(i > 2100 ? 4.9 + r() * 0.9 : 3.1 + 2.4 * r() ** 0.45);
  }
  const bright = new T.Points(
    new T.BufferGeometry()
      .setAttribute("position", new T.Float32BufferAttribute(point, 3))
      .setAttribute("mag", new T.Float32BufferAttribute(size, 1)),
    new T.ShaderMaterial({
      uniforms: { fade: { value: 0 }, time, tall: { value: 900 } },
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `attribute float mag;uniform float tall,time;varying float b;
void main(){vec4 m=modelViewMatrix*vec4(position,1.);b=clamp(1.45-.17*mag,.1,1.3);
 b*=.86+.14*sin(time*(3.+fract(position.x)*4.)+position.z);
 gl_PointSize=max(2.6,tall*.0026*(4.8-mag*.8)*sqrt(projectionMatrix[1][1]));gl_Position=projectionMatrix*m;}`,
      fragmentShader:
        "uniform float fade;varying float b;void main(){float d=length(gl_PointCoord*2.-1.);float a=exp(-d*d*9.)*1.6+exp(-d*d*2.6)*.16*(1.-d);gl_FragColor=vec4(vec3(.86,.92,1.)*max(a,0.)*b*fade,1.);}",
    }),
  );
  bright.frustumCulled = false;
  wheel.add(bright);
  scene.add(wheel);
  const tilt = new T.Quaternion().setFromAxisAngle(
      new T.Vector3(1, 0, 0),
      pole - PI / 2,
    ),
    spin = new T.Quaternion(),
    axis = new T.Vector3(0, 1, 0),
    state = { aurora: 0, sea: 0, looking: null, done: null };
  return {
    state,
    level,
    figures,
    // Which way to look for a constellation, or null when it has set.
    where(key) {
      const f = figures[key];
      return f.now.y > 0.16 ? f.now : null;
    },
    forget() {
      for (const f of Object.values(figures)) f.held = 0;
    },
    update(
      t,
      dt,
      { time: now, over, night, camera, sun, tall, gazing, dir, light, fog },
    ) {
      time.value = t;
      const open = night ** 2 * (1 - smooth(0.45, 0.9, air.now.cloud));
      state.aurora = auroraAt(now, over) * open;
      glow.value = state.aurora * (0.72 + 0.28 * Math.sin(t * 0.11));
      for (const c of curtains) c.visible = state.aurora > 0.01;
      state.sea = cloudSeaAt(now, over);
      const above = smooth(level - 20, level + 40, camera.position.y);
      much.value = state.sea * above;
      for (const l of layers) l.visible = much.value > 0.01;
      if (much.value > 0.01) {
        sunward.value.copy(sun);
        white.value
          .copy(light.color)
          .multiplyScalar(0.22 * light.intensity + 0.12);
        shade.value.copy(fog).multiplyScalar(0.62);
        white.value.add(shade.value).multiplyScalar(0.92);
      }
      // Once around a day, and a little farther each night of the year.
      const year = seasonAt(now, over),
        ahead =
          year.summer * 1.35 +
          year.spring * 0.2 +
          year.autumn * 2.6 +
          year.winter * 4.1;
      spin.setFromAxisAngle(
        axis,
        -(((now % 1440) / 1440) * 2 * PI + ahead * (12 / PI) * (PI / 12)),
      );
      wheel.quaternion.copy(tilt).multiply(spin);
      wheel.position.copy(camera.position);
      wheel.visible = open > 0.02;
      bright.material.uniforms.fade.value = open;
      bright.material.uniforms.tall.value = tall;
      state.looking = null;
      let best = 0.955;
      for (const [key, f] of Object.entries(figures)) {
        f.now.copy(f.mid).applyQuaternion(wheel.quaternion);
        const c = f.now.dot(dir);
        if (gazing && open > 0.3 && f.now.y > 0.12 && c > best) {
          best = c;
          state.looking = key;
        }
      }
      state.done = null;
      for (const [key, f] of Object.entries(figures)) {
        const on = key === state.looking;
        f.held = on ? f.held + dt : Math.max(0, f.held - dt * 0.6);
        // Hold your gaze a moment, and the figure draws itself.
        if (on && f.held > 0.7) {
          const before = f.drawn;
          f.drawn = Math.min(1.04, f.drawn + dt / 3.2);
          if (before < 1 && f.drawn >= 1) state.done = key;
        } else if (!gazing) f.drawn = 0;
        const u = f.line.material.uniforms;
        u.drawn.value = f.drawn;
        u.fade.value = T.MathUtils.damp(
          u.fade.value,
          gazing ? (on ? 1 : 0.32) * open : 0,
          3,
          dt,
        );
        f.line.visible = u.fade.value > 0.01 && f.drawn > 0;
      }
      return state;
    },
  };
}
