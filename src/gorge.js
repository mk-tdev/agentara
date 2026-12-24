// Silver Falls, tier by tier. The stream leaves the high meadow at the north
// end, drops from pool to pool down the south face, and ends in the plunge
// pool at the foot of the path. Everything here is plain arithmetic, so that
// the terrain, the water and the people in it all agree.

// [from z, to z, water level], top to bottom.
export const pools = [
  [-304, -298.6, 263],
  [-292.8, -289.4, 226],
  [-285.2, -281.8, 198],
  [-277, -273.2, 172],
  [-268.4, -265.6, 152],
  [-262.8, -257, 140],
  [-252.2, -249.4, 121],
  [-243, -240, 108.5],
  [-238, -234.6, 102],
  [-227.6, -219.6, 92.1],
];
// How you get from each pool to the next.
export const ways = [
  "rope",
  "zip",
  "rope",
  "rope",
  "jump",
  "rope",
  "slide",
  "jump",
  "slide",
];
export const drops = ways.map((way, i) => {
  const [, lip, from] = pools[i],
    [foot, , to] = pools[i + 1];
  return { way, lip, foot, from, to, tall: from - to };
});
export const mouth = pools.at(-1)[1];
const mix = (a, b, k) => a + (b - a) * k;
// Water level anywhere on the falls, or null where the brook takes over.
export function gorgeLevel(z) {
  if (z > mouth || z < -308) return null;
  for (const [from, to, y] of pools) if (z >= from && z <= to) return y;
  if (z < pools[0][0]) return pools[0][2];
  const d = drops.find((q) => z > q.lip && z < q.foot);
  return mix(d.from, d.to, (z - d.lip) / (d.foot - d.lip));
}
export const inPool = (z) => pools.some(([from, to]) => z >= from && z <= to);
// The middle of the stream, close enough to a line on every tier.
const course = [
  [-304, 78.6],
  [-298, 77.7],
  [-288.8, 76.1],
  [-279.2, 74.5],
  [-268.3, 72.6],
  [-259.1, 71.1],
  [-249.7, 69.6],
  [-240.6, 68.3],
  [-232, 67.2],
  [-224.3, 66.3],
  [-218.7, 65.9],
];
export function middle(z) {
  if (z <= course[0][0]) return course[0][1];
  for (let i = 1; i < course.length; i++)
    if (z <= course[i][0]) {
      const [a, x] = course[i - 1],
        [b, u] = course[i];
      return mix(x, u, (z - a) / (b - a));
    }
  return course.at(-1)[1];
}
