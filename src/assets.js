import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
export const manager = new T.LoadingManager();
let idle = true;
const queue = [];
manager.onStart = () => (idle = false);
manager.onLoad = () => {
  idle = true;
  queue.splice(0).forEach((ok) => ok());
};
// Resolves once nothing is left to download.
export const settled = () =>
  idle ? Promise.resolve() : new Promise((ok) => queue.push(ok));
const images = new T.TextureLoader(manager),
  models = new GLTFLoader(manager),
  cache = new Map();
export const anisotropy = { value: 8 };
export function texture(path, srgb = true, repeat = true) {
  const k = path + srgb;
  if (!cache.has(k)) {
    const t = images.load("/assets/" + path, () =>
      t.userData.copies?.forEach((c) => (c.needsUpdate = true)),
    );
    if (srgb) t.colorSpace = T.SRGBColorSpace;
    if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = anisotropy.value;
    cache.set(k, t);
  }
  return cache.get(k);
}
export const color = (n) => texture(`textures/${n}_diff.webp`);
export const normal = (n) => texture(`textures/${n}_nor_gl.webp`, false);
export const rough = (n) => texture(`textures/${n}_rough.webp`, false);
export const model = (path) => models.loadAsync("/assets/" + path);
// A tiled material. Geometry carries UVs in meters, `size` is meters per tile.
export function surface(name, size, options = {}) {
  const scaled = (t) => {
    // Share the image, and upload the copy only once it has arrived.
    const c = new T.Texture();
    c.source = t.source;
    c.colorSpace = t.colorSpace;
    c.wrapS = c.wrapT = T.RepeatWrapping;
    c.anisotropy = t.anisotropy;
    c.repeat.setScalar(1 / size);
    if (t.image?.complete) c.needsUpdate = true;
    else (t.userData.copies ??= []).push(c);
    return c;
  };
  return new T.MeshStandardMaterial({
    map: scaled(color(name)),
    normalMap: options.normalMap === null ? null : scaled(normal(name)),
    roughnessMap: scaled(rough(name)),
    vertexColors: true,
    ...options,
  });
}
// Foliage, cloth and hair scatter light. Without this they shine at the edges.
export const matte = (s) => {
  s.fragmentShader = s.fragmentShader.replace(
    "#include <lights_physical_fragment>",
    "#include <lights_physical_fragment>\nmaterial.specularColor=vec3(0.);material.specularColorBlended=vec3(0.);material.specularF90=0.;",
  );
};
export function paint(w, h, draw, options = {}) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = options.data ? T.NoColorSpace : T.SRGBColorSpace;
  // Maps of the ground are looked up by position, so row zero is north.
  t.flipY = !options.data;
  t.anisotropy = 8;
  if (options.repeat) t.wrapS = t.wrapT = T.RepeatWrapping;
  return t;
}
