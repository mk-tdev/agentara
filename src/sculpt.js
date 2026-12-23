// Animals modelled as rounded masses melted together, given bones, and covered
// in fur made of many thin layers.
import * as T from "three";
// Flesh: [bone, "ball", center, radii] or [bone, "limb", from, to, r, r2].
function far(f, x, y, z) {
  const [, kind, a, b, r, r2] = f;
  if (kind === "ball") {
    const u = (x - a[0]) / b[0],
      v = (y - a[1]) / b[1],
      w = (z - a[2]) / b[2],
      k = Math.hypot(u, v, w),
      g = Math.hypot(u / b[0], v / b[1], w / b[2]) || 1e-6;
    return (k * (k - 1)) / g;
  }
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    dz = b[2] - a[2],
    t = Math.max(
      0,
      Math.min(
        1,
        ((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) /
          (dx * dx + dy * dy + dz * dz),
      ),
    );
  return (
    Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t) -
    (r + (r2 - r) * t)
  );
}
// One soft skin around all of it.
export const melt = (flesh, blend) => (x, y, z) => {
  let sum = 0;
  for (const f of flesh) sum += Math.exp(-far(f, x, y, z) / blend);
  return -blend * Math.log(sum + 1e-12);
};
// Surface nets: one point in every cell the skin passes through. `paint` gives
// each point its color and returns how long the hair is there.
export function sculpt({ flesh, joints, blend, step, lo, n, spread, paint }) {
  const mass = melt(flesh, blend),
    at = (i, j, k) => (k * n[1] + j) * n[0] + i,
    d = new Float32Array(n[0] * n[1] * n[2]);
  for (let k = 0; k < n[2]; k++)
    for (let j = 0; j < n[1]; j++)
      for (let i = 0; i < n[0]; i++)
        d[at(i, j, k)] = mass(
          lo[0] + i * step,
          lo[1] + j * step,
          lo[2] + k * step,
        );
  const cell = new Map(),
    pos = [],
    index = [];
  for (let k = 0; k < n[2] - 1; k++)
    for (let j = 0; j < n[1] - 1; j++)
      for (let i = 0; i < n[0] - 1; i++) {
        let c = 0,
          x = 0,
          y = 0,
          z = 0;
        for (let e = 0; e < 12; e++) {
          const axis = e >> 2,
            u = e & 1,
            v = (e >> 1) & 1,
            a = [i, j, k],
            b = [i, j, k];
          a[(axis + 1) % 3] += u;
          b[(axis + 1) % 3] += u;
          a[(axis + 2) % 3] += v;
          b[(axis + 2) % 3] += v;
          b[axis]++;
          const p = d[at(...a)],
            q = d[at(...b)];
          if (p < 0 === q < 0) continue;
          const t = p / (p - q);
          x += a[0] + (b[0] - a[0]) * t;
          y += a[1] + (b[1] - a[1]) * t;
          z += a[2] + (b[2] - a[2]) * t;
          c++;
        }
        if (!c) continue;
        cell.set(at(i, j, k), pos.length / 3);
        pos.push(
          lo[0] + (x / c) * step,
          lo[1] + (y / c) * step,
          lo[2] + (z / c) * step,
        );
      }
  for (let k = 1; k < n[2] - 1; k++)
    for (let j = 1; j < n[1] - 1; j++)
      for (let i = 1; i < n[0] - 1; i++)
        for (let axis = 0; axis < 3; axis++) {
          const b = [i, j, k];
          b[axis]++;
          const p = d[at(i, j, k)] < 0;
          if (p === d[at(...b)] < 0) continue;
          const c = [0, 1, 2, 3].map((e) => {
            const g = [i, j, k];
            if (e === 1 || e === 2) g[(axis + 1) % 3]--;
            if (e > 1) g[(axis + 2) % 3]--;
            return cell.get(at(...g));
          });
          if (c.some((q) => q == null)) continue;
          if (p) index.push(c[0], c[1], c[2], c[0], c[2], c[3]);
          else index.push(c[0], c[2], c[1], c[0], c[3], c[2]);
        }
  // True normals from the masses themselves.
  const m = pos.length / 3,
    nor = new Float32Array(m * 3),
    tint = new Float32Array(m * 3),
    long = new Float32Array(m),
    si = new Uint16Array(m * 4),
    sw = new Float32Array(m * 4),
    names = Object.keys(joints),
    c = new T.Color(),
    e = step / 8;
  for (let i = 0; i < m; i++) {
    const x = pos[i * 3],
      y = pos[i * 3 + 1],
      z = pos[i * 3 + 2],
      g = [
        mass(x + e, y, z) - mass(x - e, y, z),
        mass(x, y + e, z) - mass(x, y - e, z),
        mass(x, y, z + e) - mass(x, y, z - e),
      ],
      l = Math.hypot(...g) || 1;
    g.forEach((v, j) => (nor[i * 3 + j] = v / l));
    const pull = new Map();
    for (const f of flesh) {
      const w = Math.exp(-Math.max(0, far(f, x, y, z)) / spread);
      pull.set(f[0], Math.max(pull.get(f[0]) || 0, w));
    }
    const top = [...pull].sort((a, b) => b[1] - a[1]).slice(0, 4),
      all = top.reduce((a, b) => a + b[1], 0);
    top.forEach(([k, w], j) => {
      si[i * 4 + j] = names.indexOf(k);
      sw[i * 4 + j] = w / all;
    });
    long[i] = paint(c, x, y, z, top[0][0]);
    c.toArray(tint, i * 3);
  }
  return { pos: new Float32Array(pos), index, nor, tint, long, si, sw };
}
export function geometry(s, shells) {
  const m = s.pos.length / 3,
    g = new T.BufferGeometry(),
    repeat = (a, Kind) => {
      const o = new Kind(a.length * shells.length);
      shells.forEach((_, k) => o.set(a, k * a.length));
      return o;
    },
    index = [];
  shells.forEach((_, k) => {
    for (const i of s.index) index.push(i + k * m);
  });
  g.setAttribute(
    "position",
    new T.BufferAttribute(repeat(s.pos, Float32Array), 3),
  );
  g.setAttribute(
    "normal",
    new T.BufferAttribute(repeat(s.nor, Float32Array), 3),
  );
  g.setAttribute(
    "color",
    new T.BufferAttribute(repeat(s.tint, Float32Array), 3),
  );
  g.setAttribute(
    "hair",
    new T.BufferAttribute(repeat(s.long, Float32Array), 1),
  );
  g.setAttribute(
    "skinIndex",
    new T.BufferAttribute(repeat(s.si, Uint16Array), 4),
  );
  g.setAttribute(
    "skinWeight",
    new T.BufferAttribute(repeat(s.sw, Float32Array), 4),
  );
  const shell = new Float32Array(m * shells.length);
  shells.forEach((v, k) => shell.fill(v, k * m, (k + 1) * m));
  g.setAttribute("shell", new T.BufferAttribute(shell, 1));
  g.setIndex(index);
  return g;
}
// `fine` is how many times thinner than a bear's the hairs are.
export function pelt(fine = 1) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute float shell,hair;varying float vShell,vHair;varying vec3 vSkin;",
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
vShell=shell;vHair=hair;vSkin=position;
// Hair leaves the skin, then lies back and down.
vec3 lie=normal+vec3(0.,-.75,-.85)*shell;
transformed+=normalize(lie)*shell*hair;`,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying float vShell,vHair;varying vec3 vSkin;
float h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
{vec3 q=(vSkin+.004*sin(vSkin.zxy*90.))*vec3(150.,110.,85.)*${fine.toFixed(1)},c=floor(q);
 float tall=.35+.65*h3(c);vec3 o=fract(q)-.5;
 // Tufts: neighboring hairs reach alike.
 float tuft=h3(floor(vSkin*vec3(26.,18.,14.)*${fine.toFixed(1)}));
 float r=length(o)*1.25;
 if(vShell>0.&&(vShell>tall*(.7+.3*tuft)||r>1.05-.75*vShell/tall))discard;
 float lush=smoothstep(.002,.03,vHair*${fine.toFixed(1)});
 diffuseColor.rgb*=mix(.8,.42+.95*vShell,lush)*mix(1.,(.8+.4*tuft)*(.85+.3*h3(c+7.)),lush);}`,
      )
      .replace(
        "#include <lights_physical_fragment>",
        "#include <lights_physical_fragment>\nmaterial.specularColor=vec3(0.);material.specularColorBlended=vec3(0.);material.specularF90=0.;",
      );
  };
  return m;
}
