import { postgres } from "../server/postgres.mjs";
import { rotateVault } from "../server/credentials.mjs";
const {
  PHASE2_DATABASE_URL: url,
  PHASE2_VAULT_KEY: before,
  PHASE2_NEXT_VAULT_KEY: after,
} = process.env;
if (process.argv[2] !== "--rotate" || !url || !before || !after)
  throw Error(
    "Stop the writer, configure both keys, supply the DB URL and use --rotate",
  );
const db = await postgres(url);
try {
  const count = await rotateVault(db, before, after);
  console.log(
    "Verified replacement for %d saved credentials. Switch the runtime key before starting.",
    count,
  );
} finally {
  await db.close();
}
