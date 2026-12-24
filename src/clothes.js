// Clothes for the weather and the water. All adults share one skeleton per
// sex, so a coat is a second skin over chosen parts of the body with a skirt
// below it, and a wetsuit is another body worn on the same bones.
import * as T from "three";
import { model, texture } from "./assets.js";
const parts = [
  /^(Hips|Pelvis|Spine\d?)$/,
  /Clavicle/,
  /UpperArm/,
  /Forearm/,
  /Thigh/,
  /Calf/,
  /Neck/,
  /Hand|Finger|Foot|Toe|Head/,
];
// Heights and thicknesses are in centimeters. `hem` is how far down it hangs.
export const outfits = {
  rain: {
    neck: 0.35,
    puff: 2.2,
    hem: 63,
    rough: 0.3,
    colors: [0xb67c0c, 0x173c50, 0x6d2018, 0x24452f, 0x18233a],
  },
  winter: {
    neck: 0.8,
    puff: 3.4,
    hem: 70,
    rough: 0.95,
    colors: [0x4a1c19, 0x1a293c, 0x363d2a, 0x5c4227, 0x232329, 0x4d2a39],
  },
  robe: { neck: 0.3, puff: 2.6, hem: 40, rough: 1, colors: [0xa89f8d] },
  swim: { suit: true },
};
// Which clothes suit the moment.
export function attire({ room, wet, rain = 0, snow = 0, winter, minor }) {
  if (room === "swim" || room === "canyon") return "swim";
  if (room === "ferrata") room = null;
  if (room === "sauna") return minor ? null : "robe";
  if (room && !["ferry", "lake", "race"].includes(room)) return null;
  if (wet) return "swim";
  if (snow > 0.35 || winter) return "winter";
  return rain > 0.12 ? "rain" : null;
}
const v3 = new T.Vector3();
function measure(mesh, name) {
  const g = mesh.geometry;
  if (g.attributes.zone) return;
  const n = g.attributes.position.count,
    { skinIndex, skinWeight, position, normal } = g.attributes,
    kind = mesh.skeleton.bones.map((b) =>
      parts.findIndex((p) => p.test(name(b.name))),
    ),
    zone = new Float32Array(n * 4),
    out = new Float32Array(n * 3),
    seams = new Map(),
    keys = [];
  for (let i = 0; i < n; i++) {
    // Torso and arms, legs, neck, and what no coat covers.
    for (let k = 0; k < 4; k++) {
      const z = kind[skinIndex.getComponent(i, k)];
      const at = z < 0 ? 3 : z < 4 ? 0 : z < 6 ? 1 : z === 6 ? 2 : 3;
      zone[i * 4 + at] += skinWeight.getComponent(i, k);
    }
    // Points split along a texture seam must move together, or cloth tears.
    const key = [0, 1, 2]
      .map((k) => Math.round(position.getComponent(i, k) * 50))
      .join();
    keys.push(key);
    if (!seams.has(key)) seams.set(key, new T.Vector3());
    seams.get(key).add(v3.fromBufferAttribute(normal, i));
  }
  for (const v of seams.values()) v.normalize();
  keys.forEach((k, i) => seams.get(k).toArray(out, i * 3));
  g.setAttribute("zone", new T.BufferAttribute(zone, 4));
  g.setAttribute("outward", new T.BufferAttribute(out, 3));
}
const cache = new Map(),
  keep = (key, make) => {
    if (!cache.has(key)) cache.set(key, make());
    return cache.get(key);
  };
const waist = 88;
function cloth(kind, color, panel) {
  return keep(`${kind} ${color} ${panel}`, () => {
    const o = outfits[kind],
      m = new T.MeshStandardMaterial({
        color,
        roughness: o.rough,
        side: T.DoubleSide,
        envMapIntensity: 0.6,
      });
    if (panel) return m;
    m.onBeforeCompile = (s) => {
      s.uniforms.neck = { value: o.neck };
      s.uniforms.puff = { value: o.puff };
      s.vertexShader = s.vertexShader
        .replace(
          "#include <common>",
          `#include <common>
attribute vec4 zone;attribute vec3 outward;uniform float puff,neck;varying float vCover;varying float vLeg;varying float vHigh;`,
        )
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
vLeg=zone.y;vHigh=position.z;vCover=zone.x+zone.y+zone.z*neck;transformed+=outward*puff*smoothstep(.15,.6,vCover);`,
        );
      s.fragmentShader = s.fragmentShader
        .replace(
          "#include <common>",
          "#include <common>\nvarying float vCover;varying float vLeg;varying float vHigh;",
        )
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
if(vCover<.5||(vLeg>.02&&vHigh<${(waist - 7).toFixed(1)}))discard;
diffuseColor.rgb*=mix(.7,1.,smoothstep(.5,.56,vCover));`,
        );
    };
    m.customProgramCacheKey = () => "cloth";
    return m;
  });
}
// The part of a coat below the waist. It wraps both legs as one, hangs from
// the hips and follows the thighs.
function skirt(mesh, kind, name) {
  const { hem, puff } = outfits[kind];
  return keep(mesh.geometry.uuid + kind, () => {
    const { position, zone } = mesh.geometry.attributes,
      around = 28,
      down = 9,
      top = waist + 5,
      points = [],
      uv = [],
      index = [],
      si = [],
      sw = [],
      bones = mesh.skeleton.bones.map((b) => name(b.name)),
      id = (n) => bones.indexOf(n),
      legs = [];
    for (let i = 0; i < position.count; i++)
      if (zone.getW(i) < 0.5)
        legs.push([position.getX(i), position.getY(i), position.getZ(i)]);
    // Arms hang clear of the hips in the rest pose, so skip anything far out.
    const near = legs.filter((p) => Math.abs(p[0]) < 27);
    let last = null;
    for (let j = 0; j <= down; j++) {
      const z = top + ((hem - top) * j) / down,
        slice = near.filter((p) => Math.abs(p[2] - z) < 5),
        r = [];
      let cy = 0;
      for (const p of slice) cy += p[1] / slice.length;
      if (last) cy = last.cy + (cy - last.cy) * 0.25;
      for (let k = 0; k < around; k++) {
        const a = (k / around) * 2 * Math.PI,
          x = Math.cos(a),
          y = Math.sin(a);
        let d = 0;
        for (const p of slice) d = Math.max(d, p[0] * x + (p[1] - cy) * y);
        r.push(Math.max(d, last ? last.r[k] - 0.15 : 0));
      }
      last = { r, cy };
      for (let k = 0; k <= around; k++) {
        const a = (k / around) * 2 * Math.PI,
          d = r[k % around] + puff + 0.35 + j * 0.12,
          x = Math.cos(a) * d;
        points.push(x, cy + Math.sin(a) * d, z);
        uv.push(k / around, j / down);
        const leg = T.MathUtils.smoothstep(top - z, 4, 34) * 0.92,
          left = T.MathUtils.smoothstep(x, -11, 11),
          low = T.MathUtils.smoothstep(52 - z, -4, 14) * 0.5;
        si.push(id("Pelvis"), id("L_Thigh"), id("R_Thigh"), id("L_Calf"));
        // Below the knee the cloth hangs rather than following the calf.
        sw.push(1 - leg, leg * left, leg * (1 - left), 0 * low);
        if (j < down && k < around) {
          const q = j * (around + 1) + k;
          index.push(q, q + around + 1, q + 1);
          index.push(q + 1, q + around + 1, q + around + 2);
        }
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setAttribute("skinIndex", new T.Uint16BufferAttribute(si, 4));
    g.setAttribute("skinWeight", new T.Float32BufferAttribute(sw, 4));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  });
}
// A thick suit from the collar to the toes: this is mountain water.
const suits = [0x1f6f78, 0xa34a28, 0x38618c, 0x7a7f2e];
function neoprene(accent) {
  return keep("suit" + accent, () => {
    const m = new T.MeshStandardMaterial({ color: 0x14181c, roughness: 0.5 });
    m.onBeforeCompile = (s) => {
      s.uniforms.accent = { value: new T.Color(accent) };
      s.vertexShader = s.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vRest;")
        .replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvRest=position;",
        );
      s.fragmentShader = s.fragmentShader
        .replace(
          "#include <common>",
          "#include <common>\nvarying vec3 vRest;uniform vec3 accent;",
        )
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
// Shoulders in a second color, cut on a curve, with a stitched seam.
float cut=vRest.z-(127.+abs(vRest.x)*.12);
diffuseColor.rgb=mix(diffuseColor.rgb,accent,smoothstep(-.3,.3,cut)*step(vRest.z,151.));
diffuseColor.rgb*=1.-.5*smoothstep(.9,.3,abs(cut));`,
        );
    };
    m.customProgramCacheKey = () => "suit";
    return m;
  });
}
// The open edge around the neck of a body, as an even ring of points.
function neckline(g) {
  const p = g.attributes.position,
    key = (v) =>
      [p.getX(v), p.getY(v), p.getZ(v)].map((a) => a.toFixed(2)).join(),
    sides = new Map(),
    ring = Array.from({ length: 40 }, () => null);
  for (let t = 0; t < g.index.count; t += 3)
    for (let k = 0; k < 3; k++) {
      const e = [g.index.getX(t + k), g.index.getX(t + ((k + 1) % 3))]
        .map(key)
        .sort()
        .join("|");
      sides.set(e, (sides.get(e) || 0) + 1);
    }
  const edge = new Map();
  for (const [e, n] of sides)
    if (n === 1)
      for (const v of e.split("|")) edge.set(v, v.split(",").map(Number));
  const all = [...edge.values()].filter((v) => v[2] > 130),
    cx = 0,
    cy = 3,
    around = (v) => Math.atan2(v[0] - cx, v[1] - cy),
    far = (v) => Math.hypot(v[0] - cx, v[1] - cy);
  // The outermost point in each direction; gaps are filled from both sides.
  const wide = (Math.PI * 2) / ring.length;
  for (const v of all) {
    const k =
      ((Math.round(around(v) / wide) % ring.length) + ring.length) %
      ring.length;
    if (!ring[k] || far(v) > far(ring[k])) ring[k] = v;
  }
  return ring.map((v, k) => {
    if (v) return v;
    let a = 1,
      b = 1;
    while (!ring[(k - a + ring.length) % ring.length]) a++;
    while (!ring[(k + b) % ring.length]) b++;
    const l = ring[(k - a + ring.length) % ring.length],
      r = ring[(k + b) % ring.length];
    return l.map((c, i) => (c * b + r[i] * a) / (a + b));
  });
}
// Average skin of a face, to match hands and feet to it.
function tone(map, box) {
  const c = document.createElement("canvas");
  c.width = c.height = 24;
  const g = c.getContext("2d", { willReadFrequently: true }),
    { width: w, height: h } = map.image;
  g.drawImage(
    map.image,
    w * box[0],
    h * box[1],
    w * box[2],
    h * box[3],
    0,
    0,
    24,
    24,
  );
  const d = g.getImageData(0, 0, 24, 24).data,
    all = [];
  for (let i = 0; i < d.length; i += 4) all.push([d[i], d[i + 1], d[i + 2]]);
  all.sort((a, b) => a[0] + a[1] + a[2] - b[0] - b[1] - b[2]);
  return new T.Color().setRGB(
    ...all[all.length >> 1].map((v) => v / 255),
    T.SRGBColorSpace,
  );
}
export async function loadSwimwear() {
  const out = {};
  for (const [k, n] of [
    ["man", "Sports_Male_01"],
    ["woman", "Sports_Female_01"],
  ]) {
    (await model(`people/${n}.glb`)).scene.traverse((m) => {
      if (m.isSkinnedMesh && /body/.test(m.material.name)) out[k] = m;
    });
    out[k + "Skin"] = texture(`people/${n}_body.webp`, true, false);
    out[k + "Face"] = texture(`people/${n}_head.webp`, true, false);
  }
  return out;
}
// Gives a figure a wardrobe. Call `wear` as often as you like.
export function dress(person, i, name, info, swimwear) {
  const made = {},
    own = [];
  let now = null,
    head = null;
  person.body.traverse((n) => {
    if (!n.isSkinnedMesh) return;
    if (n.userData.part === "body") own.push(n);
    if (n.userData.part === "head") head ??= n;
  });
  // Some collars are part of the head. Under a wetsuit or a robe they go.
  const cut = { value: -1e9 };
  if (head) {
    const m = head.material;
    m.onBeforeCompile = (s) => {
      s.uniforms.cut = cut;
      s.vertexShader = s.vertexShader
        .replace("#include <common>", "#include <common>\nvarying float vHigh;")
        .replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvHigh=position.z;",
        );
      s.fragmentShader = s.fragmentShader
        .replace(
          "#include <common>",
          "#include <common>\nvarying float vHigh;uniform float cut;",
        )
        .replace(
          "#include <color_fragment>",
          "#include <color_fragment>\nif(vHigh<cut){if(cut>146.)diffuseColor.rgb=vec3(.012,.015,.02);else discard;}",
        );
    };
    m.customProgramCacheKey = () => "head";
  }
  const grown = ["man", "woman"].includes(info.gender) && !info.minor;
  function worn(like, geometry, material, shadow) {
    const s = new T.SkinnedMesh(geometry, material);
    s.bind(like.skeleton, like.bindMatrix);
    s.frustumCulled = false;
    s.castShadow = shadow;
    s.receiveShadow = true;
    s.userData.owner = i;
    s.position.copy(like.position);
    s.quaternion.copy(like.quaternion);
    s.scale.copy(like.scale);
    like.parent.add(s);
    return s;
  }
  function bare(material) {
    const from = swimwear[info.gender],
      bones = {};
    person.body.traverse((n) => {
      if (/^Bip0\d/.test(n.name)) bones[name(n.name)] = n;
    });
    const s = worn(own[0], from.geometry, material, true),
      set = from.skeleton.bones.map((b) => bones[name(b.name)]);
    if (set.some((b) => !b)) throw Error("Mismatched skeleton");
    s.bind(
      new T.Skeleton(set, from.skeleton.boneInverses),
      from.bindMatrix.clone(),
    );
    return s;
  }
  // A close neck that grows out of the suit's own neckline.
  function collar(suit) {
    const name_ = (re) =>
        suit.skeleton.bones.findIndex((b) => re.test(name(b.name))),
      neck = name_(/^Neck$/),
      chest = name_(/^Spine2$/),
      mid = new T.Vector3().setFromMatrixPosition(
        suit.skeleton.boneInverses[neck].clone().invert(),
      ),
      g = keep("collar" + info.gender, () => {
        const edge = neckline(suit.geometry),
          pos = [],
          index = [],
          si = [],
          sw = [],
          n = edge.length,
          rows = 9;
        for (let r = 0; r <= rows; r++)
          for (let k = 0; k < n; k++) {
            const t = r / rows,
              [ex, ey, ez] = edge[k],
              a = Math.atan2(ex - mid.x, ey - mid.y),
              // In quickly toward the throat, then up along it.
              u = 1 - (1 - t) ** 2.2,
              top = [
                mid.x + Math.sin(a) * 6.7,
                mid.y - 0.6 + Math.cos(a) * 6.9,
              ];
            pos.push(
              ex + (top[0] - ex) * u,
              ey + (top[1] - ey) * u,
              ez - 0.6 + (mid.z + 5 - ez) * t ** 1.15,
            );
            si.push(chest, neck, 0, 0);
            sw.push(1 - t, t, 0, 0);
            if (r < rows) {
              const c = r * n + k,
                d = r * n + ((k + 1) % n);
              index.push(c, d, c + n, d, d + n, c + n);
            }
          }
        const o = new T.BufferGeometry();
        o.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
        o.setAttribute("skinIndex", new T.Uint16BufferAttribute(si, 4));
        o.setAttribute("skinWeight", new T.Float32BufferAttribute(sw, 4));
        o.setIndex(index);
        o.computeVertexNormals();
        return o;
      }),
      m = worn(
        own[0],
        g,
        keep(
          "collar",
          () =>
            new T.MeshStandardMaterial({
              color: 0x15191d,
              roughness: 0.55,
              side: T.DoubleSide,
            }),
        ),
        true,
      );
    m.bind(suit.skeleton, suit.bindMatrix.clone());
    return m;
  }
  function make(kind) {
    if (kind === "swim") {
      const suit = bare(neoprene(suits[(i * 3 + 2) % suits.length]));
      return [suit, collar(suit)];
    }
    const { colors } = outfits[kind],
      color = colors[(i * 7 + 3) % colors.length],
      list = [];
    for (const n of own) {
      measure(n, name);
      list.push(worn(n, n.geometry, cloth(kind, color), false));
    }
    if (grown)
      list.push(
        worn(own[0], skirt(own[0], kind, name), cloth(kind, color, true), true),
      );
    if (kind === "robe" && grown) {
      const skin = new T.MeshStandardMaterial({
        map: swimwear[info.gender + "Skin"],
        roughness: 0.6,
      });
      // Only hands and lower legs show. The rest is a linen shirt.
      skin.onBeforeCompile = (s) => {
        s.vertexShader = s.vertexShader
          .replace(
            "#include <common>",
            "#include <common>\nvarying vec3 vRest;",
          )
          .replace(
            "#include <begin_vertex>",
            "#include <begin_vertex>\nvRest=position;",
          );
        s.fragmentShader = s.fragmentShader
          .replace(
            "#include <common>",
            "#include <common>\nvarying vec3 vRest;",
          )
          .replace(
            "#include <color_fragment>",
            "#include <color_fragment>\nif(vRest.z>54.&&vRest.z<143.&&abs(vRest.x)<44.)diffuseColor.rgb=vec3(.55,.52,.45);",
          );
      };
      skin.customProgramCacheKey = () => "skin";
      const box = [0.38, 0.4, 0.24, 0.24],
        mine = tone(head.material.map, box),
        theirs = tone(swimwear[info.gender + "Face"], box);
      skin.color.setRGB(
        ...["r", "g", "b"].map((k) =>
          T.MathUtils.clamp(mine[k] / Math.max(0.02, theirs[k]), 0.1, 1.5),
        ),
      );
      list.push(bare(skin));
    }
    return list;
  }
  return (kind) => {
    if (!grown && (kind === "swim" || kind === "robe")) kind = null;
    if (kind === now) return;
    now = kind;
    if (kind) made[kind] ??= make(kind);
    for (const k in made) for (const n of made[k]) n.visible = k === kind;
    // A wetsuit and a robe replace what was worn; coats go over it.
    const over = kind !== "swim" && kind !== "robe";
    for (const n of own) n.visible = over;
    cut.value = kind === "swim" ? 149.4 : kind === "robe" ? 143 : -1e9;
  };
}
