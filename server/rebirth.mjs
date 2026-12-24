import { fresh } from "./simulation.mjs";
import { randomBytes } from "node:crypto";

// One transaction, no schema drops or CASCADE. Never touch a different
// project's tables, the embedded valley, or secrets outside the database.
export async function resetWorld(db, store, live, command) {
  if (
    command.confirm !== "RESET VALLEY" ||
    !["all", "lives"].includes(command.scope) ||
    !live.generation ||
    command.generation !== live.generation
  ) {
    throw Error("Reset confirmation does not match the current valley.");
  }
  if (live.busy) throw Error("Wait for the active conversation to finish.");
  await live.drain();
  const next = fresh(582, randomBytes(4).readUInt32LE());
  await db.transaction(async (tx) => {
    await tx.exec(
      "TRUNCATE town,chats,wages,sales,purchases,pending_resident_orders,pending_guest_orders,wallets,vendors,cafe,allowance_cycle,guests,pilot_state,pilot_events,pilot_annotations,pilot_runs,pilot_reviews RESTART IDENTITY",
    );
    if (command.scope === "all") {
      await tx.exec(
        "TRUNCATE pilot_routes,pilot_versions,pilot_prompts,pilot_credentials,pilot_calls,pilot_usage,pilot_invoices RESTART IDENTITY",
      );
      await tx.exec("INSERT INTO pilot_routes(id,settings) VALUES(1,'{}')");
    } else {
      // Raw request snapshots and call topics contain material from previous lives.
      await tx.exec("UPDATE pilot_calls SET request=NULL,topic='past world'");
    }
    await store.seed(tx);
    Object.assign(next, await store.balances(tx));
    await store.save(next, tx);
  });
  return next;
}
