// Behind Silver Falls: a pool that lights up when it is disturbed, and past it
// a cave worth a torch. The walls are cut from the shapes in caverns.js.
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { color, normal, paint } from "./assets.js";
import { Kit } from "./kit.js";
import { random } from "./nature.js";
import { noise } from "./terrain.js";
import { cue } from "./sound.js";
import {
  air,
  bedAt,
  chambers,
  crystals,
  floorAt,
  ladder,
  lake,
  lamps,
  over,
  pillars,
  pond,
  roofAt,
  shaft,
  size,
  stones,
  within,
} from "./caverns.js";
const PI = Math.PI,
  smooth = T.MathUtils.smoothstep;
const lumps = (x, y, z) =>
  (noise(x * 0.55 + y * 0.45, z * 0.55 - y * 0.35) - 0.5) * 1.1 +
  (noise(x * 1.7 - y * 1.3 + 4, z * 1.7 + y * 1.5) - 0.5) * 0.42;
// The surface between rock and air, by surface nets on a half-meter grid.
function carve() {
  const s = 0.5,
    x0 = -35,
    y0 = -8.5,
    z0 = -37,
    nx = 138,
    ny = 68,
    nz = 152,
    v = new Float32Array(nx * ny * nz).fill(-1),
    at = (i, j, k) => (k * ny + j) * nx + i;
  for (let k = 0; k < nz; k++)
    for (let i = 0; i < nx; i++) {
      const x = x0 + i * s,
        z = z0 + k * s,
        list = over(x, z),
        up = Math.hypot(x - shaft.x, z - shaft.z) < shaft.r + 1.5;
      if (!list.length) continue;
      const bed = bedAt(x, z);
      for (let j = 0; j < ny; j++) {
        const y = y0 + j * s;
        if (!up && y > 12) break;
        let a = air(x, y, z, list);
        if (a > -1.5 && a < 1.8)
          a += lumps(x, y, z) * 0.5 * smooth(y - bed, 0.2, 1.4);
        v[at(i, j, k)] = Math.max(
          -2,
          Math.min(2, a, y - bed + (noise(x * 1.8, z * 1.8) - 0.5) * 0.12),
        );
      }
    }
  const pos = [],
    index = [],
    ids = new Int32Array(nx * ny * nz).fill(-1),
    corner = [];
  for (let c = 0; c < 8; c++) corner.push([c & 1, (c >> 1) & 1, c >> 2]);
  const edges = [];
  for (let a = 0; a < 8; a++)
    for (const bit of [1, 2, 4]) if (!(a & bit)) edges.push([a, a | bit]);
  const f = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        let mask = 0;
        for (let c = 0; c < 8; c++) {
          const [a, b, d] = corner[c];
          f[c] = v[at(i + a, j + b, k + d)];
          if (f[c] > 0) mask |= 1 << c;
        }
        if (!mask || mask === 255) continue;
        let x = 0,
          y = 0,
          z = 0,
          n = 0;
        for (const [a, b] of edges) {
          if (f[a] > 0 === f[b] > 0) continue;
          const t = f[a] / (f[a] - f[b]),
            p = corner[a],
            q = corner[b];
          x += p[0] + (q[0] - p[0]) * t;
          y += p[1] + (q[1] - p[1]) * t;
          z += p[2] + (q[2] - p[2]) * t;
          n++;
        }
        ids[at(i, j, k)] = pos.length / 3;
        pos.push(
          x0 + (i + x / n) * s,
          y0 + (j + y / n) * s,
          z0 + (k + z / n) * s,
        );
      }
  const quad = (a, b, c, d, flip) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) index.push(a, c, b, a, d, c);
    else index.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const here = v[at(i, j, k)] > 0,
          id = (a, b, c) => ids[at(i - a, j - b, k - c)];
        if (here !== v[at(i + 1, j, k)] > 0)
          quad(id(0, 1, 1), id(0, 0, 1), id(0, 0, 0), id(0, 1, 0), here);
        if (here !== v[at(i, j + 1, k)] > 0)
          quad(id(1, 0, 1), id(1, 0, 0), id(0, 0, 0), id(0, 0, 1), here);
        if (here !== v[at(i, j, k + 1)] > 0)
          quad(id(1, 1, 0), id(0, 1, 0), id(0, 0, 0), id(1, 0, 0), here);
      }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
// Ochre and charcoal, by somebody who knew this valley long before the town.
const murals = () =>
  paint(1536, 768, (g) => {
    const r = random(8),
      ochre = "rgba(150,58,26,.9)",
      soot = "rgba(28,20,16,.88)",
      clay = "rgba(196,124,52,.85)";
    g.lineCap = g.lineJoin = "round";
    const deer = (x, y, s, tone, flip = 1) => {
      g.save();
      g.translate(x, y);
      g.scale(s * flip, s);
      g.strokeStyle = g.fillStyle = tone;
      g.beginPath();
      g.moveTo(-62, -8);
      g.bezierCurveTo(-40, -34, 24, -30, 48, -26);
      g.bezierCurveTo(62, -40, 66, -62, 78, -72);
      g.lineTo(104, -58);
      g.lineTo(84, -48);
      g.bezierCurveTo(78, -20, 66, 2, 44, 10);
      g.bezierCurveTo(10, 16, -30, 14, -56, 14);
      g.closePath();
      g.fill();
      g.lineWidth = 7;
      for (const [a, b, c] of [
        [-52, -64, -50],
        [-40, -34, -20],
        [38, 30, 44],
        [48, 62, 58],
      ]) {
        g.beginPath();
        g.moveTo(a, 8);
        g.lineTo(b, 42);
        g.lineTo(c, 74);
        g.stroke();
      }
      g.lineWidth = 4.5;
      for (const k of [-1, 1]) {
        g.beginPath();
        g.moveTo(82, -72);
        g.quadraticCurveTo(76 + k * 24, -98, 80 + k * 30, -134);
        g.moveTo(82 + k * 16, -96);
        g.lineTo(82 + k * 40, -104);
        g.moveTo(80 + k * 24, -116);
        g.lineTo(80 + k * 50, -128);
        g.stroke();
      }
      g.restore();
    };
    deer(260, 420, 1.35, ochre);
    deer(520, 330, 0.95, soot);
    deer(700, 470, 1.1, ochre);
    deer(415, 585, 0.62, clay);
    // People with spears, a boat on the lake, and the sun over the peak.
    g.strokeStyle = soot;
    for (const [x, y] of [
      [880, 500],
      [930, 520],
      [985, 492],
    ]) {
      g.lineWidth = 7;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + 4, y + 46);
      g.lineTo(x - 14, y + 92);
      g.moveTo(x + 4, y + 46);
      g.lineTo(x + 24, y + 90);
      g.moveTo(x - 26, y + 26);
      g.lineTo(x + 2, y + 14);
      g.lineTo(x + 32, y + 4);
      g.stroke();
      g.beginPath();
      g.arc(x, y - 13, 10, 0, 7);
      g.fillStyle = soot;
      g.fill();
      g.lineWidth = 3.5;
      g.beginPath();
      g.moveTo(x + 24, y + 62);
      g.lineTo(x - 52 + 90, y - 66);
      g.stroke();
    }
    g.strokeStyle = ochre;
    g.lineWidth = 10;
    g.beginPath();
    g.moveTo(1090, 300);
    g.lineTo(1190, 130);
    g.lineTo(1236, 205);
    g.lineTo(1275, 158);
    g.lineTo(1370, 300);
    g.stroke();
    g.beginPath();
    g.arc(1395, 110, 34, 0, 7);
    g.stroke();
    for (let i = 0; i < 12; i++) {
      g.beginPath();
      g.moveTo(1395 + Math.cos(i * 0.524) * 48, 110 + Math.sin(i * 0.524) * 48);
      g.lineTo(1395 + Math.cos(i * 0.524) * 68, 110 + Math.sin(i * 0.524) * 68);
      g.stroke();
    }
    g.strokeStyle = clay;
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      for (let x = 1080; x < 1420; x += 20)
        g.lineTo(x, 400 + i * 24 + Math.sin(x * 0.07 + i) * 7);
      g.stroke();
    }
    g.fillStyle = soot;
    g.beginPath();
    g.moveTo(1180, 362);
    g.quadraticCurveTo(1250, 396, 1320, 362);
    g.lineTo(1300, 388);
    g.lineTo(1200, 388);
    g.fill();
    // Hands: pigment blown around a palm held to the rock.
    for (const [x, y, a, tone] of [
      [120, 180, -0.3, ochre],
      [215, 130, 0.15, soot],
      [310, 175, 0.3, ochre],
      [820, 215, -0.2, clay],
      [925, 160, 0.1, ochre],
      [1120, 610, 0.25, ochre],
      [1230, 640, -0.1, clay],
      [1340, 600, 0.35, ochre],
    ]) {
      g.save();
      g.translate(x, y);
      g.rotate(a);
      for (let i = 0; i < 520; i++) {
        const t = r() * 6.283,
          d = 18 + r() ** 0.7 * 48;
        g.fillStyle = tone;
        g.globalAlpha = 0.42 * (1 - d / 74);
        g.beginPath();
        g.arc(Math.cos(t) * d, Math.sin(t) * d * 1.2, 2 + r() * 4, 0, 7);
        g.fill();
      }
      g.globalAlpha = 1;
      g.globalCompositeOperation = "destination-out";
      g.strokeStyle = "#000";
      g.beginPath();
      g.ellipse(0, 14, 17, 20, 0, 0, 7);
      g.fill();
      g.lineWidth = 9.5;
      for (const [u, l] of [
        [-0.95, 34],
        [-0.33, 46],
        [-0.05, 50],
        [0.22, 46],
        [0.5, 37],
      ]) {
        g.beginPath();
        g.moveTo(Math.sin(u) * 10, 6 - Math.cos(u) * 8);
        g.lineTo(Math.sin(u) * l, 8 - Math.cos(u) * l);
        g.stroke();
      }
      g.restore();
    }
    // Time has flaked some of it away.
    g.globalCompositeOperation = "destination-out";
    for (let i = 0; i < 2600; i++) {
      g.globalAlpha = r() * 0.8;
      g.beginPath();
      g.arc(r() * 1536, r() * 768, r() ** 3 * 9, 0, 7);
      g.fill();
    }
  });
const waterGLSL = `
float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}`;
export function makeCave(env, materials) {
  const scene = new T.Scene(),
    rand = random(31),
    clock = { value: 0 };
  scene.background = new T.Color(0x010203);
  scene.fog = new T.FogExp2(0x020506, 0.022);
  scene.environment = env;
  scene.environmentIntensity = 0.012;
  // -------------------------------------------------------------- the rock
  const maps = {
      tRock: color("rock_face_03"),
      tRockN: normal("rock_face_03"),
      tFloor: color("rocky_trail"),
      tMural: murals(),
    },
    stone = new T.MeshStandardMaterial({ roughness: 0.8, color: 0xffffff });
  stone.onBeforeCompile = (s) => {
    for (const k in maps) s.uniforms[k] = { value: maps[k] };
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vW,vWN;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
#ifdef USE_INSTANCING
vW=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;vWN=mat3(modelMatrix)*mat3(instanceMatrix)*normal;
#else
vW=(modelMatrix*vec4(position,1.)).xyz;vWN=mat3(modelMatrix)*normal;
#endif`,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec3 vW,vWN;uniform sampler2D tRock,tRockN,tFloor,tMural;vec3 bump;float damp_;${waterGLSL}`,
      )
      .replace(
        "#include <map_fragment>",
        `
vec3 wn=normalize(vWN),aw=pow(abs(wn),vec3(4.));aw/=aw.x+aw.y+aw.z;
vec3 q=vW/3.4;
vec3 rk=texture2D(tRock,q.zy).rgb*aw.x+texture2D(tRock,q.xz).rgb*aw.y+texture2D(tRock,q.xy).rgb*aw.z;
rk=mix(vec3(dot(rk,vec3(.33))),rk,.5);
float big=n(vW.xz*.23+vW.y*.3),mid=n(vec2(vW.x+vW.z,vW.y*2.2)*.8);
// Bands of ochre and grey, stained where water has been running.
vec3 c=rk*mix(vec3(.92,.90,.88),vec3(1.22,1.0,.76),smoothstep(.35,.75,big));
c*=.75+.5*mid;damp_=smoothstep(.45,.75,n(vec2((vW.x+vW.z)*1.6,vW.y*.22))*.6+big*.4);c*=1.-.38*damp_;
float up=smoothstep(.55,.9,wn.y);
vec3 fl=texture2D(tFloor,vW.xz/2.2).rgb*vec3(.95,.86,.72);c=mix(c,fl*(.7+.5*big),up*.8);
// Moss and fallen leaves where the daylight gets in.
float green=smoothstep(6.5,2.5,length(vW.xz-vec2(${shaft.x},${shaft.z})))*smoothstep(-6.,-1.,wn.y*3.+n(vW.xz*3.)*2.-2.);
c=mix(c,vec3(.10,.17,.045)*(.6+.9*n(vW.xz*9.)),green*smoothstep(.1,.6,wn.y+.35)*.85);
if(vW.x>25.&&vW.z>-1.&&vW.z<14.&&vW.y>-1.75&&vW.y<2.2&&wn.x<-.2){
 vec4 m=texture2D(tMural,vec2((vW.z+.2)/13.4,(vW.y+1.7)/3.5+.02));c=mix(c,m.rgb*(.55+.8*rk.g),m.a*.92*smoothstep(-.2,-.45,wn.x));}
diffuseColor.rgb*=c;
vec3 nx=texture2D(tRockN,q.zy).xyz*2.-1.,ny=texture2D(tRockN,q.xz).xyz*2.-1.,nz=texture2D(tRockN,q.xy).xyz*2.-1.;
bump=normalize(wn+(vec3(0.,nx.y,nx.x)*aw.x+vec3(ny.x,0.,ny.y)*aw.y+vec3(nz.x,nz.y,0.)*aw.z)*1.15);`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        "normal=normalize((viewMatrix*vec4(bump,0.)).xyz);",
      )
      .replace(
        "#include <roughnessmap_fragment>",
        "float roughnessFactor=roughness*mix(1.,.42,damp_);",
      );
  };
  const rock = (g, shade = true) => {
    const m = new T.Mesh(g, stone);
    m.castShadow = shade;
    m.receiveShadow = true;
    scene.add(m);
    return m;
  };
  rock(carve());
  // Boulders, columns, stumps, and everything that hangs from the roof.
  const bits = [];
  for (const [x, z, r, full] of pillars) {
    const y = floorAt(x, z) - 0.3,
      h = full ? roofAt(x, z) - y + 0.5 : 0.9 + r * 2.2,
      // Waisted where the two halves met, with rings like a candle.
      profile = Array.from({ length: 34 }, (_, i) => {
        const t = i / 33,
          neck = full
            ? 0.55 + 0.75 * (2 * t - 1) ** 4 + 0.16 * (1 - t)
            : 1.15 * (1 - t) ** 0.7 + 0.02;
        return new T.Vector2(
          Math.max(0.01, r * neck * (1 + 0.07 * Math.sin(t * h * 7 + x))),
          t * h,
        );
      });
    const g = new T.LatheGeometry(profile, 22);
    g.translate(x, y, z);
    knobbly(g, x, z);
  }
  function knobbly(g, x, z) {
    g.translate(-x, 0, -z);
    const p = g.attributes.position;
    g.deleteAttribute("uv");
    for (let i = 0; i < p.count; i++) {
      const [u, y, w] = [p.getX(i), p.getY(i), p.getZ(i)],
        k =
          1 +
          0.42 * (noise(u * 2.2 + y * 0.8 + x, w * 2.2 - y * 0.6 + z) - 0.5);
      p.setXYZ(i, u * k + x, y, w * k + z);
    }
    g.computeVertexNormals();
    bits.push(g.index ? g.toNonIndexed() : g);
  }
  let hung = 0;
  for (let i = 0; i < 1400 && hung < 230; i++) {
    const c = chambers[Math.floor(rand() * 5)],
      x = c.x + (rand() * 2 - 1) * c.rx,
      z = c.z + (rand() * 2 - 1) * c.rz;
    if (within(x, z) < 0.9 || noise(x * 0.35 + 3, z * 0.35) < 0.42) continue;
    const roof = roofAt(x, z),
      room = roof - floorAt(x, z),
      l = Math.min(room - 2.5, 0.25 + rand() ** 2.4 * 0.36 * room);
    if (l < 0.2) continue;
    hung++;
    const g = new T.ConeGeometry(0.05 + l * 0.11, l + 0.5, 9, 6).rotateX(PI);
    g.translate(x, roof - l / 2 + 0.25, z);
    knobbly(g, x, z);
  }
  for (let i = 0; i < 520; i++) {
    const x = (rand() - 0.5) * size.w,
      z = (rand() - 0.5) * size.d,
      e = within(x, z),
      s = 0.08 + rand() ** 3 * 0.7;
    // Rubble lies along the walls and leaves the way clear.
    if (e < -0.1 || e > 0.45 + s * 0.4 || z > 33) continue;
    const g = new T.IcosahedronGeometry(s, 2),
      p = g.attributes.position;
    g.deleteAttribute("uv");
    for (let j = 0; j < p.count; j++) {
      const [a, b, c] = [p.getX(j), p.getY(j), p.getZ(j)],
        k =
          0.72 +
          0.6 * noise((a / s) * 1.3 + x, (c / s) * 1.3 + (b / s) * 0.9 + z);
      p.setXYZ(j, a * k * 1.2, b * k * 0.8, c * k);
    }
    g.computeVertexNormals();
    g.translate(x, bedAt(x, z) + s * 0.2, z);
    bits.push(g);
  }
  // Stepping stones across the lake.
  for (const [x, z] of stones) {
    const g = new T.CylinderGeometry(0.62 + rand() * 0.12, 0.8, 1.5, 11, 3);
    g.translate(0, -0.75, 0);
    const p = g.attributes.position;
    g.deleteAttribute("uv");
    for (let j = 0; j < p.count; j++) {
      const a = Math.atan2(p.getZ(j), p.getX(j)),
        k = 0.86 + 0.24 * noise(Math.cos(a) * 1.4 + x * 3, Math.sin(a) * 1.4);
      p.setXYZ(j, p.getX(j) * k, p.getY(j), p.getZ(j) * k);
    }
    g.rotateY(rand() * 6);
    g.computeVertexNormals();
    g.translate(x, lake.y + 0.14, z);
    bits.push(g.toNonIndexed());
  }
  for (const g of bits)
    for (const k of Object.keys(g.attributes))
      if (k !== "position" && k !== "normal") g.deleteAttribute(k);
  rock(mergeGeometries(bits));
  // ------------------------------------------------------------ the water
  const rings = Array.from({ length: 12 }, () => new T.Vector4(0, 0, -99, 0)),
    eye = { value: new T.Vector3() },
    pool = new T.Mesh(
      new T.CircleGeometry(1, 64)
        .rotateX(-PI / 2)
        .scale(pond.w / 2 + 0.25, 1, pond.d / 2 + 0.25),
      new T.ShaderMaterial({
        uniforms: {
          time: clock,
          rings: { value: rings },
          wake: { value: 0.4 },
          eye,
        },
        transparent: true,
        vertexShader:
          "varying vec3 w;varying float e;void main(){e=length(uv-.5)*2.;w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}",
        fragmentShader: `varying vec3 w;varying float e;uniform float time,wake;uniform vec4 rings[12];uniform vec3 eye;${waterGLSL}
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
  pool.position.set(pond.x, -0.06, pond.z);
  scene.add(pool);
  // The lake is only dark water, and gives back whatever light you bring.
  const still = new T.MeshStandardMaterial({
    color: 0x0a2a2c,
    roughness: 0.07,
    metalness: 0,
    transparent: true,
    opacity: 0.72,
  });
  still.onBeforeCompile = (s) => {
    s.uniforms.time = clock;
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vW;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;",
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\nvarying vec3 vW;uniform float time;${waterGLSL}
float swell(vec2 p){return n(p*1.3+time*.16)+.5*n(p*3.1-time*.23)+.16*n(p*9.+time*.5);}`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        "{vec2 p=vW.xz;float e=.06,k=swell(p);normal=normalize((viewMatrix*vec4(normalize(vec3((k-swell(p+vec2(e,0.)))*.55,1.,(k-swell(p+vec2(0.,e)))*.55)),0.)).xyz);}",
      );
  };
  const mere = new T.Mesh(
    new T.CircleGeometry(1, 48)
      .rotateX(-PI / 2)
      .scale(lake.rx + 1, 1, lake.rz + 1),
    still,
  );
  mere.position.set(lake.x, lake.y, lake.z);
  mere.receiveShadow = true;
  scene.add(mere);
  let next = 0;
  const touch = (x, z, k = 1) => rings[next++ % 12].set(x, z, clock.value, k);
  // --------------------------------------------------------- the crystals
  const gems = [];
  for (const [x, z, r] of crystals) {
    const y = floorAt(x, z);
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4,
        lean = i ? 0.25 + rand() * 0.75 : 0.08,
        l = r * (i ? 0.7 + rand() * 1.3 : 2.5),
        w = l * (0.11 + rand() * 0.05),
        g = new T.CylinderGeometry(w * 0.92, w, l, 6, 1),
        tip = new T.ConeGeometry(w * 0.92, w * 1.9, 6, 1);
      g.translate(0, l / 2 - 0.15, 0);
      tip.translate(0, l + w * 0.95 - 0.15, 0);
      const one = mergeGeometries([g.toNonIndexed(), tip.toNonIndexed()]);
      one.rotateY(rand());
      one.rotateX(lean);
      one.rotateY(a);
      one.translate(
        x + Math.sin(a) * r * 0.28 * (i ? 1 : 0),
        y,
        z + Math.cos(a) * r * 0.28 * (i ? 1 : 0),
      );
      const shade = new T.Color().setHSL(
          0.74 + rand() * 0.08 - (i % 4 === 0 ? 0.2 : 0),
          0.5,
          0.5 + rand() * 0.2,
        ),
        n = one.attributes.position.count,
        c = new Float32Array(n * 3);
      for (let j = 0; j < n; j++) shade.toArray(c, j * 3);
      one.setAttribute("color", new T.BufferAttribute(c, 3));
      gems.push(one);
    }
  }
  const quartz = new T.MeshPhysicalMaterial({
      vertexColors: true,
      flatShading: true,
      roughness: 0.12,
      clearcoat: 1,
      clearcoatRoughness: 0.1,
      emissive: 0x7a45c8,
      emissiveIntensity: 0.12,
      transparent: true,
      opacity: 0.9,
    }),
    cluster = new T.Mesh(mergeGeometries(gems), quartz);
  cluster.castShadow = true;
  scene.add(cluster);
  // Glowworms, each on its own thread.
  const at = [],
    seed = [];
  for (const [key, many] of [
    ["glow", 150],
    ["lake", 190],
    ["columns", 60],
  ]) {
    const c = chambers.find((q) => q.key === key);
    for (let i = 0; i < many; i++) {
      const a = rand() * 6.28,
        r = Math.sqrt(rand()) * 0.88,
        x = c.x + Math.cos(a) * r * c.rx,
        z = c.z + Math.sin(a) * r * c.rz;
      at.push(x, roofAt(x, z) - 0.3 - rand() * 0.5, z);
      seed.push(rand());
    }
  }
  const wormG = new T.BufferGeometry();
  wormG.setAttribute("position", new T.Float32BufferAttribute(at, 3));
  wormG.setAttribute("seed", new T.Float32BufferAttribute(seed, 1));
  const worms = new T.Points(
    wormG,
    new T.ShaderMaterial({
      uniforms: { time: clock, size: { value: 900 } },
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
  // ------------------------------------------------------------ daylight
  const day = { value: 1 },
    veil = new T.Mesh(
      new T.PlaneGeometry(3.8, 3.4),
      new T.ShaderMaterial({
        uniforms: { time: clock, day },
        vertexShader:
          "varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: `varying vec2 q;uniform float time,day;${waterGLSL}
void main(){
 float s=n(vec2(q.x*30.,q.y*3.+time*3.1))*.6+n(vec2(q.x*70.,q.y*5.+time*5.))*.4;
 gl_FragColor=vec4(mix(vec3(.03,.05,.07),vec3(.62,.78,.84)*(.45+.8*s),day*.92+.08),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`,
      }),
    );
  veil.position.set(0, 1.4, size.d / 2 - 0.15);
  veil.rotation.y = PI;
  scene.add(veil);
  const shine = { value: 1 },
    lid = new T.Mesh(
      new T.CircleGeometry(shaft.r + 0.6, 28).rotateX(PI / 2),
      new T.MeshBasicMaterial({ color: 0xcfe2ee, fog: false }),
    ),
    ray = new T.Mesh(
      new T.CylinderGeometry(1.2, 2.5, shaft.top + 3.2, 40, 1, true),
      new T.ShaderMaterial({
        uniforms: { time: clock, shine },
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        blending: T.AdditiveBlending,
        vertexShader:
          "varying vec2 q;varying float f;void main(){q=uv;vec4 m=modelViewMatrix*vec4(position,1.);f=abs(dot(normalize(normalMatrix*normal),normalize(m.xyz)));gl_Position=projectionMatrix*m;}",
        fragmentShader: `varying vec2 q;varying float f;uniform float time,shine;${waterGLSL}
void main(){float s=.45+.55*n(vec2(q.x*22.,time*.12));gl_FragColor=vec4(vec3(.75,.88,.95)*s*f*f*.17*shine*smoothstep(0.,.25,q.y),1.);}`,
      }),
    );
  lid.position.set(shaft.x, shaft.top - 0.4, shaft.z);
  ray.position.set(shaft.x, (shaft.top - 3.4) / 2, shaft.z);
  scene.add(lid, ray);
  // Ferns under the shaft.
  const frond = [];
  for (let i = 0; i < 34; i++) {
    const a = rand() * 6.28,
      r = 1.1 + rand() * 2.6,
      x = shaft.x + Math.cos(a) * r,
      z = shaft.z + Math.sin(a) * r;
    if (within(x, z) < 0.35 || Math.hypot(x - ladder[0], z - ladder[1]) < 1.1)
      continue;
    for (let j = 0; j < 8; j++) {
      const l = 0.35 + rand() * 0.4,
        g = new T.PlaneGeometry(0.13, l, 2, 7),
        p = g.attributes.position;
      for (let k = 0; k < p.count; k++) {
        const t = p.getY(k) / l + 0.5,
          w = p.getX(k) * Math.sin(Math.min(1, t * 1.15 + 0.1) * PI) * 1.2;
        p.setXYZ(k, w, l * 0.8 * Math.sin(t * 1.7), l * t * t * 0.9);
      }
      g.rotateY(j * 0.785 + rand() * 0.4);
      g.translate(x, floorAt(x, z) + 0.02, z);
      frond.push(g);
    }
  }
  const ferns = new T.Mesh(
    mergeGeometries(frond),
    new T.MeshStandardMaterial({
      color: 0x4b7a2c,
      roughness: 0.8,
      side: T.DoubleSide,
    }),
  );
  ferns.geometry.computeVertexNormals();
  ferns.castShadow = ferns.receiveShadow = true;
  scene.add(ferns);
  // ---------------------------------------------- lamps, ladder and rope
  const kit = new Kit(),
    flame = [];
  for (const [x, z] of lamps) {
    const y = floorAt(x, z);
    kit.place(x, y, z, x * 3);
    kit.box("stone", 0.42, 0.3, 0.36, 0, 0.12, 0, 0x8a857c);
    kit.pole("metal", 0.085, 0.05, 0, 0.3, 0, 0x4b3b26, 0, 0, 0.085, 14);
    kit.pole("metal", 0.075, 0.05, 0, 0.56, 0, 0x4b3b26, 0, 0, 0.03, 14);
    for (let i = 0; i < 4; i++)
      kit.pole(
        "metal",
        0.006,
        0.24,
        Math.cos(i * 1.57) * 0.07,
        0.43,
        Math.sin(i * 1.57) * 0.07,
        0x4b3b26,
      );
    kit.add(
      "metal",
      new T.TorusGeometry(0.06, 0.006, 6, 16, PI),
      0,
      0.58,
      0,
      0,
      0,
      0,
      0x4b3b26,
    );
    const f = new T.Mesh(
      new T.SphereGeometry(0.036, 12, 10).scale(1, 1.7, 1),
      new T.MeshBasicMaterial({ color: 0xffb35a }),
    );
    f.position.set(x, y + 0.42, z);
    flame.push(f);
    scene.add(f);
  }
  {
    const [x, z] = ladder,
      y = floorAt(x, z),
      h = shaft.top - y - 1;
    kit.place(x, y, z);
    for (const s of [-0.24, 0.24])
      kit.pole("metal", 0.028, h, s, h / 2, 0, 0x77807f);
    for (let i = 1; i < h / 0.3; i++)
      kit.pole("metal", 0.017, 0.48, 0, i * 0.3, 0, 0x9aa3a0, 0, PI / 2);
    for (let i = 1; i < h / 3; i++)
      for (const s of [-0.24, 0.24])
        kit.box("metal", 0.03, 0.03, 0.5, s, i * 3, -0.25, 0x5d6563);
  }
  scene.add(kit.build(materials));
  // Bats turn under the roof of the biggest hall.
  const wing = new T.BufferGeometry();
  wing.setAttribute(
    "position",
    new T.Float32BufferAttribute(
      [
        0, 0, 0.09, 0.17, 0.02, 0.05, 0.05, 0, -0.07, 0.17, 0.02, 0.05, 0.34, 0,
        -0.06, 0.05, 0, -0.07, 0, 0, 0.09, 0.05, 0, -0.07, 0, 0, -0.08,
      ],
      3,
    ),
  );
  wing.computeVertexNormals();
  const fur = new T.MeshStandardMaterial({
      color: 0x2a211c,
      roughness: 1,
      side: T.DoubleSide,
    }),
    hall = chambers[1],
    bats = Array.from({ length: 16 }, (_, i) => {
      const b = new T.Group(),
        l = new T.Mesh(wing, fur),
        r = new T.Mesh(wing, fur);
      r.scale.x = -1;
      b.add(l, r);
      scene.add(b);
      return { b, l, r, s: rand() * 50, far: 2.6 + rand() * 4.6, up: rand() };
    });
  // -------------------------------------------------------------- the light
  const torch = new T.SpotLight(0xfff1d8, 0, 38, 0.47, 0.55, 1.15),
    brow = new T.SpotLight(0xe6f0ff, 0, 17, 0.8, 0.9, 1.3),
    fill = new T.PointLight(0xffe2ba, 0, 7, 1.7);
  torch.castShadow = true;
  torch.shadow.mapSize.set(1024, 1024);
  torch.shadow.camera.near = 0.25;
  torch.shadow.camera.far = 38;
  torch.shadow.bias = -0.0008;
  torch.shadow.normalBias = 0.03;
  const sky = new T.HemisphereLight(0x3b5560, 0x15130f, 0.16);
  scene.add(torch, torch.target, brow, brow.target, fill, sky);
  // Whatever glows by itself. The nearest of them get the real lights.
  const glows = [
      [pond.x, 0.8, pond.z, 0x39d6e6, 9, 15],
      [0, 1.7, 34.6, 0xcfe6ee, 9, 13],
      [-26, -1.2, -17.5, 0xa674ff, 5, 12],
      [shaft.x, 0.6, shaft.z, 0xd8eaf5, 26, 15],
      [lake.x, 1.6, lake.z, 0x3fb7c4, 5, 16],
      ...flame.map((f) => [
        f.position.x,
        f.position.y + 0.1,
        f.position.z,
        0xff9c45,
        6.5,
        10,
      ]),
    ].map(([x, y, z, tone, power, far]) => ({
      p: new T.Vector3(x, y, z),
      tone,
      power,
      far,
    })),
    bulbs = Array.from({ length: 4 }, () => {
      const l = new T.PointLight(0xffffff, 0, 10, 1.4);
      scene.add(l);
      return l;
    });
  let drop = 1,
    step = 0,
    bright = 0,
    flap = 8;
  const inPond = (x, z) =>
      ((x - pond.x) / (pond.w / 2 + 0.1)) ** 2 +
      ((z - pond.z) / (pond.d / 2 + 0.1)) ** 2,
    aim = new T.Vector3();
  return {
    key: "cave",
    scene,
    walls: [],
    h: 4.1,
    // Whether a camera could be here without its nose in the rock.
    clear: (x, y, z) =>
      y > floorAt(x, z) + 0.22 && air(x, y, z) + lumps(x, y, z) * 0.5 > 0.3,
    // What the visitor is carrying, and where they point it.
    carry({ torch: on, helmet, hand, head, dir }) {
      torch.intensity = on ? 95 : 0;
      fill.intensity = on ? 1.5 : helmet ? 0.8 : 0.45;
      brow.intensity = helmet ? (on ? 9 : 26) : 0;
      torch.position.copy(hand);
      torch.target.position.copy(hand).addScaledVector(dir, 8);
      brow.position.copy(head).addScaledVector(dir, 0.15);
      brow.target.position.copy(head).addScaledVector(dir, 6);
      fill.position.copy(head);
      fill.position.y += 0.5;
    },
    // A hand through the water.
    skim(p) {
      const to = [
        Math.min(
          pond.x + pond.w / 2 - 0.5,
          Math.max(pond.x - pond.w / 2 + 0.5, p[0]),
        ),
        pond.z + (p[1] > pond.z ? 1 : -1) * (pond.d / 2 - 0.55),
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
    update(on, camera, night, t, dt, walker) {
      clock.value = t % 4000;
      eye.value.copy(camera.position);
      day.value = 1 - night;
      shine.value = 0.12 + 0.88 * (1 - night);
      lid.material.color
        .setRGB(0.62, 0.78, 0.9)
        .multiplyScalar(0.05 + 1.5 * (1 - night));
      // Looking down on the whole cave, you need to see where it goes.
      sky.intensity = walker ? 0.16 : 1.5;
      if (!walker) torch.intensity = brow.intensity = fill.intensity = 0;
      bright = Math.max(0, bright - dt * 0.3);
      glows[0].power = 8 + bright * 16 + 1.2 * Math.sin(t * 0.7);
      glows[1].power = 9 * (1 - night * 0.93);
      glows[3].power = 26 * (1 - night * 0.95) + 0.6;
      aim.copy(camera.position);
      if (walker) aim.set(walker[0], floorAt(...walker) + 1.4, walker[1]);
      const near = glows
        .map((g) => [g.p.distanceTo(aim), g])
        .sort((a, b) => a[0] - b[0]);
      bulbs.forEach((l, i) => {
        const [d, g] = near[i],
          // Fades out before another one takes its place.
          limit = near[bulbs.length][0];
        l.position.copy(g.p);
        l.color.set(g.tone);
        l.distance = g.far;
        l.intensity =
          g.power *
          (g.tone === 0xff9c45
            ? 0.88 + 0.12 * Math.sin(t * 11 + g.p.x) * Math.sin(t * 6.1)
            : 1) *
          (walker ? 1 - smooth(d, limit - 5, limit - 0.5) : 1);
      });
      quartz.emissiveIntensity = 0.1 + 0.05 * Math.sin(t * 0.5);
      for (const o of bats) {
        const a = t * (0.75 + o.up * 0.5) + o.s,
          x = hall.x + 1 + Math.cos(a) * o.far * 1.1,
          z = hall.z + Math.sin(a * 1.02) * o.far * 0.9,
          y = 5.2 + o.up * 1.6 + Math.sin(a * 2.3 + o.s) * 0.7;
        o.b.position.set(x, y, z);
        o.b.rotation.y = -a;
        o.b.rotation.z = 0.35;
        o.l.rotation.z = Math.sin(t * 23 + o.s) * 0.8;
        o.r.rotation.z = -o.l.rotation.z;
      }
      const at = walker || [0, 30];
      if ((flap -= dt) < 0) {
        flap = 5 + Math.random() * 12;
        if (Math.hypot(at[0] - hall.x, at[1] - hall.z) < 12)
          cue("bats", hall.x, hall.z);
      }
      if ((drop -= dt) < 0) {
        drop = 1.3 + Math.random() * 3.4;
        const a = Math.random() * 6.28,
          r = Math.random() * 0.8;
        if (Math.hypot(at[0] - pond.x, at[1] - pond.z) < 11) {
          const x = pond.x + (Math.cos(a) * r * pond.w) / 2,
            z = pond.z + (Math.sin(a) * r * pond.d) / 2;
          touch(x, z, 0.7);
          cue("echo", x, z);
        } else
          cue("echo", at[0] + Math.cos(a) * 6 * r, at[1] + Math.sin(a) * 6 * r);
      }
      // Footsteps on the bank are enough to wake it.
      if (walker && inPond(...walker) < 2 && t - step > 0.8) {
        step = t;
        touch(
          pond.x + (walker[0] - pond.x) * 0.72,
          pond.z + (walker[1] - pond.z) * 0.72,
          0.55,
        );
      }
    },
  };
}
