// Simulation draws only. Session tokens, credentials, receipts and invitations
// always use independent system randomness. One stream per saved town.
import { randomBytes } from "node:crypto";

export function seedWorld(s, seed = randomBytes(4).readUInt32LE()) {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff)
    throw Error("Expected an unsigned 32-bit simulation seed");
  return (s.randomState ??= { seed, value: seed, draws: 0, tick: 0 });
}

export function draw(s) {
  const r = s?.randomState;
  if (!r) return Math.random(); // standalone game
  r.draws++;
  let x = (r.value = (r.value + 0x6d2b79f5) >>> 0);
  x = Math.imul(x ^ (x >>> 15), x | 1);
  x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
}
