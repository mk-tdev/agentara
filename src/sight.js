// What is in the picture, and an even beat to draw it to.
import * as T from "three";
const pyramid = new T.Frustum(),
  sight = new T.Matrix4(),
  eye = new T.Vector3(),
  ball = new T.Sphere();
let looked = false;
export function behold(camera) {
  pyramid.setFromProjectionMatrix(
    sight.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
  );
  eye.setFromMatrixPosition(camera.matrixWorld);
  looked = true;
}
// How far off something is, or Infinity when it is outside the picture. The
// margin is for its shadow.
export function glimpse(at, r = 5) {
  if (!looked) return 0;
  ball.center.copy(at);
  ball.radius = r;
  return pyramid.intersectsSphere(ball) ? eye.distanceTo(at) : Infinity;
}
// How long a creature that far away can keep a pose before anyone notices.
export const patience = (d) =>
  d === Infinity
    ? Infinity
    : d > 120
      ? 0.25
      : d > 50
        ? 0.08
        : d > 22
          ? 0.03
          : 0;

// A screen shows pictures at its own steady beat. One that is ready just too
// late waits a whole beat more, and a walk that takes now one beat and now two
// shakes. So draw on every beat, or every second, whichever can be kept up.
export function metronome() {
  let period = 1000 / 60,
    every = 1,
    tick = 0,
    drawn = 0,
    n = 0,
    late = 0,
    busy = 0,
    rest = 0,
    hold = 8000;
  return {
    get every() {
      return every;
    },
    get period() {
      return period;
    },
    // Whether to draw on this beat.
    due(now) {
      const gap = now - tick;
      tick = now;
      if (gap > 4) period = Math.min(period * 1.0004, gap, 1000 / 50);
      const since = now - drawn;
      if (since < (every - 0.5) * period) return false;
      drawn = now;
      // Coming back from somewhere else says nothing about speed.
      if (since > 400) return true;
      n++;
      if (since > (every + 0.5) * period) late++;
      if (n < 60) return true;
      const share = late / n;
      n = late = 0;
      if (share > 0.1 && every * period < 30) {
        every++;
        rest = now + hold;
        // Each try costs a moment's stutter, so try less and less often.
        hold = Math.min(hold * 4, 900000);
      } else if (
        every > 1 &&
        share < 0.04 &&
        now > rest &&
        busy < 0.7 * (every - 1) * period
      )
        every--;
      return true;
    },
    took(ms) {
      busy += (ms - busy) * 0.05;
    },
  };
}
