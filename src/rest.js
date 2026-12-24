// Pages stop asking for news while hidden or forgotten, so that a tab left
// open overnight does not keep the valley, and the bill, running.
import { idleAfter } from "./session.js";
let touched = Date.now(),
  waiting = [],
  tell = () => {};
export const resting = () =>
  document.hidden || Date.now() - touched > idleAfter;
export const onRest = (fn) => (tell = fn);
const wake = () => {
  if (document.hidden) return;
  touched = Date.now();
  if (!waiting.length) return;
  tell(false);
  for (const go of waiting.splice(0)) go();
};
document.addEventListener("visibilitychange", wake);
for (const n of ["pointermove", "pointerdown", "keydown", "wheel"])
  addEventListener(n, wake, { passive: true });
export function awake() {
  if (!resting()) return Promise.resolve();
  tell(true);
  return new Promise((go) => waiting.push(go));
}
