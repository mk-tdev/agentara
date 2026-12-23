// After dark: a moon with phases, two planets, falling stars, fireflies in the
// reeds, and paper lanterns on the lake.
import * as T from "three";
import { paint } from "./assets.js";
import { air } from "./weather.js";
import { shore, piers, stream } from "./town.js";
import { height, smooth } from "./terrain.js";
import { random } from "./nature.js";
import { eventAt, dayOf, events } from "./almanac.js";
const PI = Math.PI;
// A short month, so the moon is worth watching.
const month = 14;
export const moonPhase = (time) =>
  ((((time / 1440 + 5) % month) + month) % month) / month;
export function moonAt(time, out) {
  const m = (((time % 1440) - 1105 + 1440) % 1440) / 740,
    b = m * PI;
  return out.set(Math.cos(b) * 0.9, Math.sin(b) * 0.8, 0.52).normalize();
}
const glow = () =>
  paint(64, 64, (g) => {
    const q = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    q.addColorStop(0, "rgba(255,255,255,1)");
    q.addColorStop(0.2, "rgba(255,255,255,.45)");
    q.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = q;
    g.fillRect(0, 0, 64, 64);
  });
function face() {
  // Seas first, then craters by the hundred, the young ones with bright rays.
  const r = random(77);
  return paint(1024, 1024, (g, w, h) => {
    g.fillStyle = "#c9c6bd";
    g.fillRect(0, 0, w, h);
    g.filter = "blur(16px)";
    for (const [x, y, s, o] of [
      [380, 330, 120, 0.5],
      [560, 300, 90, 0.5],
      [640, 400, 95, 0.5],
      [720, 480, 70, 0.4],
      [300, 520, 150, 0.45],
      [430, 640, 80, 0.4],
      [800, 330, 45, 0.5],
      [380, 220, 60, 0.3],
    ]) {
      g.fillStyle = `rgba(92,92,96,${o})`;
      g.beginPath();
      g.ellipse(x, y, s, s * 0.8, x, 0, 7);
      g.fill();
    }
    g.filter = "blur(1px)";
    for (let i = 0; i < 900; i++) {
      const x = r() * w,
        y = r() * h,
        s = 1.5 + r() ** 5 * 34;
      g.fillStyle = `rgba(84,82,80,${0.18 + r() * 0.2})`;
      g.beginPath();
      g.arc(x, y, s, 0, 7);
      g.fill();
      g.strokeStyle = `rgba(245,243,236,${0.25 + r() * 0.3})`;
      g.lineWidth = 0.6 + s * 0.09;
      g.beginPath();
      g.arc(x, y, s, 2.4, 5.4);
      g.stroke();
    }
    g.filter = "blur(3px)";
    for (const [x, y, n] of [
      [500, 850, 26],
      [330, 480, 13],
    ])
      for (let i = 0; i < n; i++) {
        const a = r() * 6.28,
          l = 60 + r() * 260;
        g.strokeStyle = `rgba(250,248,240,${0.1 + r() * 0.18})`;
        g.lineWidth = 2 + r() * 4;
        g.beginPath();
        g.moveTo(x + Math.cos(a) * 14, y + Math.sin(a) * 14);
        g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
        g.stroke();
      }
  });
}
const bands = (list) =>
  paint(64, 256, (g) => {
    const s = g.createLinearGradient(0, 0, 0, 256);
    list.forEach((c, i) => s.addColorStop(i / (list.length - 1), c));
    g.fillStyle = s;
    g.fillRect(0, 0, 64, 256);
  });
// Balls far beyond everything else, lit from wherever their sun is.
const orb = (map, size) => {
  const m = new T.Mesh(
    new T.SphereGeometry(size, 48, 32),
    new T.ShaderMaterial({
      uniforms: {
        map: { value: map },
        sun: { value: new T.Vector3(0, 0, 1) },
        fade: { value: 0 },
        shine: { value: 1.5 },
      },
      transparent: true,
      depthWrite: false,
      vertexShader:
        "varying vec2 u;varying vec3 n;void main(){u=uv;n=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `uniform sampler2D map;uniform vec3 sun;uniform float fade,shine;varying vec2 u;varying vec3 n;
void main(){float l=smoothstep(-.04,.22,dot(normalize(n),sun));
 gl_FragColor=vec4(texture2D(map,u).rgb*(l*shine+.012),fade*mix(.0,1.,max(l,.12)));
 #include <colorspace_fragment>
}`,
    }),
  );
  m.frustumCulled = false;
  return m;
};
export function makeNight(scene) {
  const far = 1750,
    dir = new T.Vector3(),
    puff = glow();
  const moon = orb(face(), 15),
    halo = new T.Sprite(
      new T.SpriteMaterial({
        map: puff,
        color: 0xaebfe6,
        transparent: true,
        depthWrite: false,
        fog: false,
        blending: T.AdditiveBlending,
      }),
    );
  halo.scale.setScalar(190);
  scene.add(moon, halo);
  // Two planets: plain bright dots, until you put your eye to the telescope.
  const jove = new T.Group(),
    saturn = new T.Group(),
    dot = (size, color) => {
      const s = new T.Sprite(
        new T.SpriteMaterial({
          map: puff,
          color,
          transparent: true,
          depthWrite: false,
          fog: false,
          blending: T.AdditiveBlending,
        }),
      );
      s.scale.setScalar(size);
      return s;
    };
  const jball = orb(
      bands([
        "#8f7a62",
        "#d8c6a6",
        "#a9744c",
        "#ead9bb",
        "#b98459",
        "#e2d0b0",
        "#9b8066",
      ]),
      3.4,
    ),
    sball = orb(
      bands(["#b59f72", "#e6d3a0", "#cdb57f", "#efe0b4", "#a8946c"]),
      2.9,
    ),
    ring = new T.Mesh(
      new T.RingGeometry(3.7, 6.6, 72, 1),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        uniforms: { fade: { value: 0 } },
        vertexShader:
          "varying float r;void main(){r=length(position.xy);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader:
          "uniform float fade;varying float r;void main(){float k=(r-3.7)/2.9;float a=smoothstep(0.,.06,k)*smoothstep(1.,.95,k)*(1.-.85*smoothstep(.02,.0,abs(k-.66)));gl_FragColor=vec4(vec3(.86,.78,.6)*(.75+.25*sin(k*42.)),a*fade);}",
      }),
    );
  ring.rotation.set(1.15, 0.25, 0);
  jove.add(jball, dot(11, 0xfff0d0));
  for (const [x, y] of [
    [-9, 0.6],
    [-13.5, 1],
    [7.5, -0.5],
    [18, -1.2],
  ]) {
    const s = dot(1.2, 0xffffff);
    s.position.set(x, y, 0);
    jove.add(s);
  }
  saturn.add(sball, ring, dot(9, 0xffe9b8));
  scene.add(jove, saturn);
  const places = {
    jove: new T.Vector3(0.62, 0.5, 0.6).normalize(),
    saturn: new T.Vector3(-0.42, 0.72, 0.6).normalize(),
  };
  const clearSky = (night) =>
    night ** 2 * (1 - smooth(0.4, 0.85, air.now.cloud));

  // ------------------------------------------------------------ falling stars
  const trail = 14,
    streak = new T.Line(
      new T.BufferGeometry()
        .setAttribute(
          "position",
          new T.BufferAttribute(new Float32Array(trail * 3), 3),
        )
        .setAttribute(
          "color",
          new T.BufferAttribute(new Float32Array(trail * 3), 3),
        ),
      new T.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
        fog: false,
      }),
    ),
    spark = dot(16, 0xffffff);
  streak.frustumCulled = false;
  streak.visible = spark.visible = false;
  scene.add(streak, spark);
  let due = 7,
    star = null;
  const p0 = new T.Vector3(),
    p1 = new T.Vector3();
  function launch(heading) {
    // Somewhere in the part of the sky you are facing.
    const a = heading + PI + (Math.random() - 0.5) * 1.3,
      e = 0.42 + Math.random() * 0.45,
      s = Math.random() < 0.5 ? -1 : 1;
    star = {
      age: 0,
      long: 0.75 + Math.random() * 0.6,
      from: new T.Vector3(
        Math.sin(a) * Math.cos(e),
        Math.sin(e),
        Math.cos(a) * Math.cos(e),
      ).normalize(),
    };
    star.to = star.from
      .clone()
      .add(new T.Vector3(Math.cos(a) * 0.4 * s, -0.24, -Math.sin(a) * 0.4 * s))
      .normalize();
  }

  // ------------------------------------------------------------ fireflies
  const r = random(207),
    flies = [];
  for (let i = 0; i < 260; i++) {
    let x, z;
    const k = i / 260;
    if (k < 0.45) {
      x = 116 + r() * 32;
      z = shore(x) - 5 + r() * 8;
    } else if (k < 0.75) {
      x = -118 + r() * 220;
      z = shore(x) - 7 + r() * 5;
    } else {
      const p = stream[Math.floor(stream.length * (0.72 + r() * 0.24))];
      x = p[0] + (r() - 0.5) * 9;
      z = p[1] + (r() - 0.5) * 9;
    }
    flies.push(x, Math.max(0, height(x, z)) + 0.35 + r() * 1.3, z);
  }
  const swarm = new T.Points(
    new T.BufferGeometry().setAttribute(
      "position",
      new T.Float32BufferAttribute(flies, 3),
    ),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { t: { value: 0 }, on: { value: 0 }, tall: { value: 900 } },
      vertexShader: `uniform float t,on,tall;varying float v;
void main(){float k=fract(position.x*7.13+position.z*3.7);
 vec3 p=position+vec3(sin(t*.31+k*40.)*.9+sin(t*.83+k*17.)*.3,sin(t*.47+k*23.)*.35,cos(t*.27+k*31.)*.9);
 // Each blinks to its own slow count.
 v=on*pow(max(0.,sin(t*(.9+k*.7)+k*60.)),5.);
 vec4 m=modelViewMatrix*vec4(p,1.);
 float s=.085*tall*projectionMatrix[1][1]/max(.4,-m.z);
 v*=min(1.,s/2.5);gl_PointSize=v>.01?max(2.5,s):0.;gl_Position=projectionMatrix*m;}`,
      fragmentShader:
        "varying float v;void main(){float d=length(gl_PointCoord*2.-1.);gl_FragColor=vec4(vec3(.78,1.,.28)*(exp(-d*d*5.)*.7+smoothstep(.3,.0,d)),v*smoothstep(1.,.5,d));}",
    }),
  );
  swarm.frustumCulled = false;
  scene.add(swarm);

  // ------------------------------------------------------------ paper lanterns
  const most = 58,
    paper = new T.InstancedMesh(
      new T.CylinderGeometry(0.17, 0.2, 0.36, 8, 1, true).translate(0, 0.22, 0),
      new T.MeshBasicMaterial({
        color: 0xffb765,
        side: T.DoubleSide,
        fog: false,
      }),
      most,
    ),
    raft = new T.InstancedMesh(
      new T.BoxGeometry(0.46, 0.05, 0.46).translate(0, 0.02, 0),
      new T.MeshStandardMaterial({ color: 0x6b4a30, roughness: 0.9 }),
      most,
    ),
    halos = new T.Points(
      new T.BufferGeometry().setAttribute(
        "position",
        new T.BufferAttribute(new Float32Array(most * 3), 3),
      ),
      new T.PointsMaterial({
        map: puff,
        color: 0xff9a3c,
        size: 2.3,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
        blending: T.AdditiveBlending,
        fog: false,
      }),
    );
  for (const m of [paper, raft, halos]) {
    m.frustumCulled = false;
    m.visible = false;
    scene.add(m);
  }
  const m4 = new T.Matrix4(),
    at = new T.Vector3(),
    q = new T.Quaternion(),
    e = new T.Euler(),
    one = new T.Vector3(1, 1, 1),
    c = new T.Color(),
    town = piers.find((p) => p.key === "pier");
  const fair = events.find((v) => v.key === "lanterns");
  let shown = [];
  function float(time, t, own, stir) {
    const on = eventAt(time, "lanterns"),
      list = [];
    if (on) {
      const m = (time % 1440) - fair.from,
        d = dayOf(time);
      // The town sets one afloat every couple of minutes, off both sides.
      for (let i = 0; i < most - 24; i++) {
        const age = m - 4 - i * 2.4;
        if (age < 0) continue;
        const s = i % 2 ? 1 : -1,
          k = (i * 0.618 + d * 0.37) % 1;
        list.push([
          town.x + s * (4.5 + k * 5 + age * (0.1 + k * 0.17)),
          town.to - 9 + k * 7 + age * (0.13 + ((k * 7) % 1) * 0.22),
          i,
        ]);
      }
    }
    for (const l of own || []) {
      const age = time - l.t,
        k = (Math.abs(l.x) * 3.1) % 1;
      list.push([
        l.x + age * (k - 0.5) * 0.16,
        l.z + age * (0.08 + k * 0.06),
        l.x,
      ]);
    }
    shown = list;
    paper.visible = raft.visible = halos.visible = list.length > 0;
    paper.count = raft.count = list.length;
    halos.geometry.setDrawRange(0, list.length);
    list.forEach(([x, z, k], i) => {
      const y = Math.sin(t * 1.1 + k * 3) * 0.02;
      q.setFromEuler(
        e.set(
          Math.sin(t * 0.9 + k) * 0.05,
          k + t * 0.05,
          Math.cos(t * 0.8 + k) * 0.05,
        ),
      );
      m4.compose(at.set(x, y, z), q, one);
      paper.setMatrixAt(i, m4);
      raft.setMatrixAt(i, m4);
      const f = 0.85 + 0.15 * Math.sin(t * 7 + k * 9) * Math.sin(t * 3.1 + k);
      paper.setColorAt(i, c.setRGB(1.5 * f, 0.85 * f, 0.36 * f));
      halos.geometry.attributes.position.setXYZ(i, x, y + 0.25, z);
      if (Math.random() < 0.004) stir.touch(x, z, 0.3, -0.006);
    });
    if (!list.length) return;
    paper.instanceMatrix.needsUpdate = raft.instanceMatrix.needsUpdate = true;
    if (paper.instanceColor) paper.instanceColor.needsUpdate = true;
    halos.geometry.attributes.position.needsUpdate = true;
  }
  return {
    places,
    moon: dir,
    get star() {
      return star && star.age < star.long ? star : null;
    },
    get lanterns() {
      return shown;
    },
    launch,
    update(t, dt, { time, night, camera, heading, height: tall, own, stir }) {
      const open = clearSky(night);
      moonAt(time, dir);
      const moonUp = smooth(-0.02, 0.1, dir.y) * open;
      moon.visible = halo.visible = moonUp > 0.01;
      const eye = camera.position,
        phase = moonPhase(time) * 2 * PI;
      moon.position.copy(eye).addScaledVector(dir, far);
      moon.lookAt(eye);
      moon.rotateY(-PI / 2);
      // Sunlight swings around the moon through the month.
      p0.set(dir.z, 0, -dir.x).normalize();
      moon.material.uniforms.sun.value
        .copy(dir)
        .multiplyScalar(Math.cos(phase))
        .addScaledVector(p0, Math.sin(phase))
        .normalize();
      moon.material.uniforms.fade.value = moonUp;
      // Dazzling to the eye, gray and cratered through the glass.
      const lens = smooth(16, 5, camera.fov);
      moon.material.uniforms.shine.value = 1.5 - 1.06 * lens;
      halo.position.copy(moon.position);
      const full = 0.5 - 0.5 * Math.cos(phase);
      halo.material.opacity = moonUp * (0.06 + 0.24 * full) * (1 - 0.9 * lens);
      for (const [g, k] of [
        [jove, "jove"],
        [saturn, "saturn"],
      ]) {
        g.visible = open > 0.02;
        if (!g.visible) continue;
        g.position.copy(eye).addScaledVector(places[k], far);
        g.lookAt(eye);
        // Through the glass the glare drops away and there is a disc.
        const close = smooth(16, 5, camera.fov);
        for (const o of g.children) {
          if (o.isSprite)
            o.material.opacity =
              open * (o.scale.x > 5 ? 1 - close * 0.9 : close);
          else {
            o.material.uniforms.fade.value = open * close;
            o.material.uniforms.sun?.value.copy(places[k]).multiplyScalar(-1);
          }
        }
      }
      if (open > 0.5 && (due -= dt) < 0) {
        due = 11 + Math.random() * 26;
        launch(heading);
      }
      streak.visible = spark.visible =
        !!star && star.age < star.long && open > 0.2;
      if (star) star.age += dt;
      if (streak.visible) {
        const k = star.age / star.long,
          pos = streak.geometry.attributes.position,
          col = streak.geometry.attributes.color,
          shine = Math.sin(Math.min(1, k) * PI) ** 0.6 * open;
        for (let i = 0; i < trail; i++) {
          const u = Math.max(0, k - (i / trail) * 0.34);
          p1.copy(star.from)
            .lerp(star.to, u)
            .normalize()
            .multiplyScalar(far - 30)
            .add(eye);
          pos.setXYZ(i, p1.x, p1.y, p1.z);
          const f = shine * (1 - i / trail) ** 1.7;
          col.setXYZ(i, 0.85 * f, 0.93 * f, f);
          if (!i) spark.position.copy(p1);
        }
        spark.material.opacity = shine;
        pos.needsUpdate = col.needsUpdate = true;
      }
      const u = swarm.material.uniforms;
      u.t.value = t;
      u.tall.value = tall;
      u.on.value =
        smooth(0.35, 0.8, night) *
        (air.season.summer + 0.6 * air.season.spring) *
        (1 - Math.min(1, air.now.rain * 3)) *
        (1 - smooth(1400, 1440, time % 1440)) *
        (time % 1440 > 700 ? 1 : 0);
      swarm.visible = u.on.value > 0.01;
      float(time, t, own, stir);
    },
  };
}
