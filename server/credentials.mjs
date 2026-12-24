import { randomBytes, createCipheriv, createDecipheriv } from "node:crypto";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { parseEnv } from "node:util";
import { providers } from "../src/pilot.js";

const remote = Object.keys(providers).filter((p) => p !== "local");
const variable = (p) => p.toUpperCase() + "_API_KEY";

// Only import provider settings. The original .env PORT belongs to the 3D game.
export async function phaseEnvironment(env = process.env) {
  const result = { ...env };
  const file = await readFile(".env", "utf8").catch((e) => {
    if (e.code !== "ENOENT") throw e;
    return "";
  });
  const local = parseEnv(file);
  for (const k of [...remote.map(variable), "OPENAI_MODEL"])
    result[k] ??= local[k];
  return result;
}

async function masterKey(env) {
  if (env.PHASE2_VAULT_KEY) {
    const b = Buffer.from(env.PHASE2_VAULT_KEY, "base64");
    if (b.length !== 32) throw Error("Expected a 32 byte vault key");
    return b;
  }
  if (env.NODE_ENV === "production")
    throw Error("Set PHASE2_VAULT_KEY in the server secret store");
  await mkdir(".pilot", { mode: 0o700, recursive: true });
  const path = ".pilot/vault-key";
  try {
    await writeFile(path, randomBytes(32), { mode: 0o600, flag: "wx" });
  } catch (e) {
    if (e.code !== "EEXIST") throw e;
  }
  return readFile(path);
}

export async function credentials(db, env) {
  const saved = new Map();
  const key = async () => masterKey(env);
  for (const row of (
    await db.query("SELECT provider,sealed FROM pilot_credentials")
  ).rows) {
    const b = Buffer.from(row.sealed, "base64");
    const d = createDecipheriv("aes-256-gcm", await key(), b.subarray(0, 12));
    d.setAAD(Buffer.from(row.provider));
    d.setAuthTag(b.subarray(12, 28));
    saved.set(
      row.provider,
      Buffer.concat([d.update(b.subarray(28)), d.final()]).toString(),
    );
  }
  return {
    get: (p) => saved.get(p) ?? env[variable(p)],
    status: () =>
      Object.fromEntries(
        remote.map((p) => [
          p,
          saved.has(p) ? "vault" : env[variable(p)] ? "environment" : "missing",
        ]),
      ),
    async change(provider, value, remove) {
      if (!remote.includes(provider)) return { error: "Unknown provider" };
      if (remove === true) {
        await db.query("DELETE FROM pilot_credentials WHERE provider=$1", [
          provider,
        ]);
        saved.delete(provider);
      } else {
        if (typeof value !== "string" || !/^\S{12,2048}$/.test(value))
          return { error: "Enter a valid key without spaces." };
        const iv = randomBytes(12);
        const c = createCipheriv("aes-256-gcm", await key(), iv);
        c.setAAD(Buffer.from(provider));
        const ciphertext = Buffer.concat([c.update(value), c.final()]);
        const sealed = Buffer.concat([iv, c.getAuthTag(), ciphertext]).toString(
          "base64",
        );
        await db.query(
          "INSERT INTO pilot_credentials(provider,sealed) VALUES($1,$2) ON CONFLICT(provider) DO UPDATE SET sealed=excluded.sealed",
          [provider, sealed],
        );
        saved.set(provider, value);
      }
      return { credentials: this.status() };
    },
  };
}
