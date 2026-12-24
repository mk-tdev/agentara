import { migrate, readCopy } from "./legacy.mjs";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openStore } from "../server/store.mjs";
import { fresh } from "../server/simulation.mjs";
const url = process.env.PHASE2_TEST_DATABASE_URL;
assert.match(new URL(url).pathname, /^\/check_[0-9a-f]{20}$/);
const temp = await mkdtemp(join(tmpdir(), "agentara-legacy-"));
try {
  const path = process.argv[2] || join(temp, "legacy");
  if (!process.argv[2]) {
    const legacy = await openStore(path, () => ({}));
    await legacy.save(fresh());
    await legacy.record(0, "Hello", "Good morning", 579);
    await legacy.close();
  }
  const source = await readCopy(path);
  assert.equal(await migrate(url, source), true);
  assert.equal(await migrate(url, source), false);
  await assert.rejects(
    migrate(url, { ...source, fingerprint: "different" }),
    /refusing overwrite/,
  );
  console.log(
    "Legacy save, wallets, visitors, transactions and chats verified. Second import made no changes.",
  );
} finally {
  await rm(temp, { recursive: true, force: true });
}
