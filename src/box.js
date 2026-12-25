import { useLayoutEffect, useState } from "react";
// How much room an element really has, kept current.
export function useBox(ref) {
  const [box, set] = useState([0, 0]);
  useLayoutEffect(() => {
    const el = ref.current,
      measure = () => set([el.clientWidth, el.clientHeight]),
      see = new ResizeObserver(measure);
    measure();
    see.observe(el);
    return () => see.disconnect();
  }, []);
  return box;
}
