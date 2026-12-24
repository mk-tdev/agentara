// One week from the first morning, including time spent asleep.
export const weekAt = (time) =>
  Math.max(0, Math.floor((time - 582) / (7 * 1440)));
