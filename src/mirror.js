// What the wet street gives back. The town is drawn a second time, small and
// upside down, in a plane laid along the road just ahead of whoever is looking.
import * as T from "three";
import { height } from "./terrain.js";
export const mirror = {
  map: { value: null },
  matrix: { value: new T.Matrix4() },
  much: { value: 0 },
};
// Drawing the town again for every reflection is the dearest thing on the page.
// Shadows are renewed on one frame and reflections on the next, so that every
// frame has about the same to do. Uneven frames feel slower than slow ones.
let turn = 0;
export const pace = () => ++turn % 2 === 0;
// The lake draws its picture only while some of it can be seen: the graphics
// card says whether any of the water made it past the houses in front.
export function onlyInSight(water) {
  const draw = water.onBeforeRender;
  let query = null,
    asked = false,
    asking = false,
    seen = true,
    last = 0;
  water.onBeforeRender = (renderer, scene, camera) => {
    const gl = renderer.getContext();
    query ??= gl.createQuery();
    if (asked && gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) {
      seen = !!gl.getQueryParameter(query, gl.QUERY_RESULT);
      asked = false;
    }
    // The answer comes a few frames late, so water out of sight is still looked
    // after now and then, and is never far wrong when it comes round a corner.
    if (turn % 2 && (seen || turn - last > 8)) {
      last = turn;
      // Everything already knows where it is this frame.
      const auto = scene.matrixWorldAutoUpdate;
      scene.matrixWorldAutoUpdate = false;
      draw.call(water, renderer, scene, camera);
      scene.matrixWorldAutoUpdate = auto;
    }
    if (!asked) {
      gl.beginQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE, query);
      asking = true;
    }
  };
  water.onAfterRender = (renderer) => {
    if (!asking) return;
    const gl = renderer.getContext();
    gl.endQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE);
    asking = false;
    asked = true;
  };
}
// Three works out where every bone and hinge is, shown or not. Nobody needs
// that of somebody indoors or behind you.
export function restHidden(scene) {
  const move = T.Object3D.prototype.updateMatrixWorld;
  return () => {
    for (const o of scene.children)
      if (o.updateMatrixWorld === move)
        o.updateMatrixWorld = function (force) {
          if (this.visible) move.call(this, force);
        };
  };
}
// `hidden` stays out of the picture. `standin` is seen nowhere else.
export function makeMirror(renderer, scene, hidden, standin) {
  const target = new T.WebGLRenderTarget(640, 360, {
    type: T.HalfFloatType,
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
    samples: 0,
  });
  mirror.map.value = target.texture;
  const eye = new T.PerspectiveCamera(),
    normal = new T.Vector3(),
    at = new T.Vector3(),
    view = new T.Vector3(),
    look = new T.Vector3(),
    plane = new T.Plane(),
    clip = new T.Vector4(),
    q = new T.Vector4(),
    size = 5;
  return {
    update(camera, on) {
      mirror.much.value = on ? 1 : 0;
      // Every other frame is plenty: the picture is looked up by place.
      if (!on || !(turn % 2)) return;
      camera.updateMatrixWorld();
      const from = view.setFromMatrixPosition(camera.matrixWorld);
      look.set(0, 0, -1).transformDirection(camera.matrixWorld);
      const l = Math.hypot(look.x, look.z) || 1,
        x = from.x + (look.x / l) * 9,
        z = from.z + (look.z / l) * 9;
      normal
        .set(
          height(x - size, z) - height(x + size, z),
          size * 2,
          height(x, z - size) - height(x, z + size),
        )
        .normalize();
      at.set(
        x,
        (height(x, z) * 2 +
          height(x - size, z) +
          height(x + size, z) +
          height(x, z - size) +
          height(x, z + size)) /
          6,
        z,
      );
      const above = view.clone().sub(at).dot(normal);
      if (above < 0.05) return;
      eye.position.copy(from).addScaledVector(normal, -2 * above);
      const ahead = look.clone().reflect(normal).add(eye.position);
      eye.up
        .set(0, 1, 0)
        .transformDirection(camera.matrixWorld)
        .reflect(normal);
      eye.lookAt(ahead);
      eye.near = camera.near;
      eye.far = camera.far;
      eye.layers.mask = camera.layers.mask;
      eye.updateMatrixWorld();
      eye.projectionMatrix.copy(camera.projectionMatrix);
      mirror.matrix.value
        .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
        .multiply(eye.projectionMatrix)
        .multiply(eye.matrixWorldInverse);
      // Cut away whatever lies below the road.
      plane.setFromNormalAndCoplanarPoint(
        normal.clone().transformDirection(eye.matrixWorldInverse),
        at.clone().applyMatrix4(eye.matrixWorldInverse),
      );
      clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
      const p = eye.projectionMatrix.elements;
      q.set(
        (Math.sign(clip.x) + p[8]) / p[0],
        (Math.sign(clip.y) + p[9]) / p[5],
        -1,
        (1 + p[10]) / p[14],
      );
      clip.multiplyScalar(2 / clip.dot(q));
      p[2] = clip.x;
      p[6] = clip.y;
      p[10] = clip.z + 1;
      p[14] = clip.w;
      eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
      const seen = hidden.map((o) => o.visible),
        old = renderer.getRenderTarget(),
        shadows = renderer.shadowMap.autoUpdate;
      hidden.forEach((o) => (o.visible = false));
      standin.visible = true;
      renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene, eye);
      renderer.setRenderTarget(old);
      standin.visible = false;
      renderer.shadowMap.autoUpdate = shadows;
      hidden.forEach((o, i) => (o.visible = seen[i]));
    },
  };
}
