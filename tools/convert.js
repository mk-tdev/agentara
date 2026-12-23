// Browser half of tools/build-assets.mjs. FBX parsing needs a DOM.
import * as T from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
const blank =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
const manager = new T.LoadingManager();
manager.setURLModifier((u) => (u.includes(".fbx") ? u : blank));
const load = (u) => new FBXLoader(manager).loadAsync(u);
async function glb(scene, animations = []) {
  const buf = await new GLTFExporter().parseAsync(scene, {
    binary: true,
    animations,
    onlyVisible: false,
  });
  let s = "";
  const b = new Uint8Array(buf);
  for (let i = 0; i < b.length; i += 32768)
    s += String.fromCharCode(...b.subarray(i, i + 32768));
  return btoa(s);
}
window.model = async (url) => {
  const o = await load(url);
  let mesh;
  o.traverse((n) => (mesh = n.isSkinnedMesh ? n : mesh));
  let g = mesh.geometry;
  const mats = [].concat(mesh.material);
  // Regroup triangles so each material is a single draw call.
  const order = [];
  const groups = g.groups.length
    ? g.groups
    : [{ start: 0, count: g.attributes.position.count, materialIndex: 0 }];
  const out = [];
  mats.forEach((_, m) => {
    const start = order.length;
    for (const q of groups)
      if (q.materialIndex === m)
        for (let i = q.start; i < q.start + q.count; i++) order.push(i);
    if (order.length > start)
      out.push({ start, count: order.length - start, materialIndex: m });
  });
  const flat = new T.BufferGeometry();
  for (const k of ["position", "normal", "uv", "skinIndex", "skinWeight"]) {
    const a = g.attributes[k],
      n = a.itemSize,
      v = new a.array.constructor(order.length * n);
    order.forEach((from, to) => {
      for (let j = 0; j < n; j++) v[to * n + j] = a.array[from * n + j];
    });
    flat.setAttribute(k, new T.BufferAttribute(v, n));
  }
  const slim = mergeVertices(flat, 1e-4);
  out.forEach((q) => slim.addGroup(q.start, q.count, q.materialIndex));
  mesh.geometry = slim;
  mesh.material = mats.map((m) => new T.MeshStandardMaterial({ name: m.name }));
  if (mats.length === 1) mesh.material = mesh.material[0];
  o.children.filter((c) => c.isLight).forEach((c) => o.remove(c));
  return { data: await glb(o), mats: mats.map((m) => m.name) };
};
window.motions = async (list) => {
  const clips = [];
  let skeleton;
  for (const [name, url, seconds] of list) {
    const o = await load(url),
      clip = o.animations[0];
    skeleton ??= o;
    const n = Math.min(clip.duration, seconds),
      fps = seconds < 3 ? 30 : 12,
      frames = Math.max(2, Math.round(n * fps) + 1);
    const tracks = [];
    for (const t of clip.tracks) {
      const [bone, prop] = t.name.split(".");
      if (
        /Nub|Footsteps|Helper|Motion|Expose/.test(bone) ||
        (prop !== "quaternion" && !(bone === "Bip01" && prop === "position"))
      )
        continue;
      if (
        /Bip01_[MLR]*(Jaw|.*Lip|Mouth|Eye|Cheek|Nose|Mass|Canin|Inner|Outer|Middle|Tongue)/.test(
          bone,
        )
      )
        continue;
      const f = t.createInterpolant(),
        times = [],
        values = [];
      for (let i = 0; i < frames; i++) {
        const s = (i * n) / (frames - 1);
        times.push(s);
        values.push(...f.evaluate(s));
      }
      if (prop === "position")
        // Remove travel. The simulation decides where people stand.
        for (let i = 0; i < frames; i++) {
          values[i * 3] = 0;
          values[i * 3 + 2] = 0;
        }
      tracks.push(
        prop === "position"
          ? new T.VectorKeyframeTrack(t.name, times, values)
          : new T.QuaternionKeyframeTrack(t.name, times, values),
      );
    }
    clips.push(new T.AnimationClip(name, n, tracks).optimize());
  }
  skeleton.children.filter((c) => !c.isBone).forEach((c) => skeleton.remove(c));
  return glb(skeleton, clips);
};
