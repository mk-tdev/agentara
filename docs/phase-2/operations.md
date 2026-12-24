# Launch and recovery checklist

[Implementation plan](../../PHASE_2_IMPLEMENTATION_PLAN.md) · [Architecture and benchmarks](architecture.md) · [Mission Control](mission-control.md) · [Enrollment register](residents.md)

**Local operation is available.** Follow [the current runbook](local.md) to start a fresh Phase 2 world with Docker and Node.js. This checklist covers future deployment, importing a legacy world and readiness for remote operation.

## 1. What to ship

| Deliverable | Ready when |
|---|---|
| Release bundle | Pinned Node 24 application, locked dependencies, compiled valley and Mission Control clients, local models and textures for rendering, audio, fonts, licenses, prompt seeds and checksums. An asset check catches missing files before opening a save. |
| Database | Use PostgreSQL locally in Docker and a private RDS instance for a future AWS release. Separate migration, simulation, read and backup roles before remote use. |
| Installer and launcher | Document a local native or containerized database setup, release install, migration dry run, import, start, status, drain, stop, backup and restore. Provide stable entry points, exit codes and an example non-secret configuration. The normal launcher never silently installs, resets, seeds over or upgrades a saved world. |
| Application services | One Node process owns the world clock and runs the HTTP API, SSE feeds, MCP economy, job scheduler and provider adapters. A supervised restart, graceful stop and an exclusive world lease prevent two owners advancing one clock. |
| Operator access | Separate Mission Control entry point, owner bootstrap, revocable authenticated session, read-only observer role, authorized writes, session expiry and audit log. Keep both clients local by default. Remote deployment requires a separate network and identity review. |
| Inference | Local-only mode and deterministic test adapters work offline. Enable connections individually. Include configuration validation, secret rotation, capability checks, model selection, task routing, limits and an immediate stop control. |
| Evidence | Migration comparison report, restored copy, existing and new test results, seven-day pilot, load report, failure drills, provider spend ledger, release manifest and known limitations. |

**Starting hardware for measurement** · One local machine with four available CPU cores, 8 GiB of available memory for the server and database combined and 20 GiB free on SSD for the initial trial. Reserve browser/GPU, database growth and off-host backup capacity separately. These are starting assumptions, not measured minimum specifications. Cloud inference does not require hosting model weights on this machine. Running a local inference server would require a separate resource test.

## 2. Configuration inventory

| Setting | Initial policy |
|---|---|
| Environment and world | Separate development, test and live database names, storage roots, world IDs, session secrets and backup destinations. Do not test on the active town. |
| Client entry points | Keep the valley at its existing local address, because a changed address can strand the browser album. Give Mission Control its own address on a second local port, proposed 4174. Verify both session roles and deep links. |
| Database | Server-only connection, tested schema version, owner lock, query timeout and storage thresholds. |
| Inference | Disabled initially. On enrollment enable only the five approved residents. Supply provider, model ID, capabilities and an approved secret reference for every network route. A missing key leaves local life running. |
| Prompt and persona policy | Published release versions, optional personal overrides, refresh rules, action permissions, age policy, provider allowlists and rollback target. |
| Time and costs | Default 1×, pause on last disconnect, no unattended run. Bound background work to 60 total attempts per simulated day for the pilot, plus a real-time rolling spend ceiling including visitor calls. Configure currency, price versions, quota accounting and explicit fallback destinations. |
| Retention | Retain meaningful world outcomes and aggregate day history for the lifetime of the save, subject to deletion. Working context expires after the turn. Propose 30 real days for optional diagnostic metadata. Let the owner choose visitor transcript retention before enabling external inference. Keep receipts and corrections distinct. |
| Secrets and transport | Keep credentials out of Git, browser storage and exports. Keep authenticated controls separate from public streams. Check origin, request size, authorization and replay protection for changes. Filter before serialization. |
| Startup policy | A health probe or Mission Control inspection alone does not advance the clock. Provide an explicit Run while observing control. On last active viewer disconnect, checkpoint and pause unless authorized unattended limits apply. |

## 3. Move to PostgreSQL without losing the current valley

This procedure is for an optional import of a legacy PGlite world. Never overwrite an existing Phase 2 database.

1. **Inventory.** Capture the current app revision, world label, simulated clock and schema. Identify the actual configured town directory. The default lakeside save is `.data-lakeside/`. The older coastal `.data/` belongs to a different town and must stay separate.
2. **Create a safe source.** Stop the world gracefully and let the existing store close before copying the directory, or take a verified consistent logical export. Hash the backup and open only a disposable copy with a compatible PGlite version. Never point native PostgreSQL at the embedded files.
3. **Map identities.** Read the original roster version. Match each legacy slot to the frozen ID register. In the current store the visitor occupies the slot after the 50 residents but uses wallet 0. Other wallets use the actor slot plus one. Check tourist offsets, every links array, household references, chat ownership, event participants and wage recipients. Stop on an ambiguous match.
4. **Import logically.** Create a fresh target schema. Import the world checkpoint, resident state, notes, visitor facts, encounters, saved logs, current tours and leisure, chats, balances, cafe, vendors, sales, wages, purchases and passes. Assign repeatable source keys. Migrate the old single provider selection only as a disabled proposal. Never import raw secrets.
5. **Reconcile.** Compare resident, household, visitor and traveler counts, names, slots, clock, statuses, existing order IDs, wallet totals and individual balances, stock, revenue, expiry dates, links and chat counts per person. Check that local history references resolve. Distinguish imported facts from inferred familiarity. Mark absent history as unknown. Do not turn old messages into new actions.
6. **Rehearse.** Reimport into the same test target to prove idempotence. Start offline. Verify two households, one traveler, a purchase retry, a private memory, a calendar conflict and restart. Restore a backup into a second isolated instance and compare again.
7. **Cut over once.** If the original valley resumed during rehearsal, take a fresh final consistent export. Stop the original owner. Repeat import and reconciliation. Switch the launcher to the new database, obtain the lease and start paused. Archive the original save read-only. Never dual-write.
8. **Rollback boundary.** Before new activity, rollback can select the preserved original release and save. After new events exist, first pause and export them. Prefer a compatible app rollback or forward schema repair. Returning to the old snapshot is an explicit restore with a stated loss interval and owner approval. Keep the newer copy available.

## 4. Bring the system up

| Order | Check | Failure behavior |
|---|---|---|
| 1 | Verify release hashes, assets, configuration, storage headroom and secret references. | Report missing items by name only. Do not print secret values. |
| 2 | Open the database, or connect to PostgreSQL after the move. Verify schema version, permissions and the expected world. | Refuse startup on an unexpected or unrecognized save. Never call a fresh-world fallback. |
| 3 | Make sure no other process owns this world. After the move, acquire the exclusive world lease and issue a fencing generation. | A second operator can inspect the current owner. A second world clock cannot start. An expired owner loses write authority. |
| 4 | Restore the last valid checkpoint, reconcile receipts, unfinished delivery, outbox entries, stale provider attempts and time jumps. | Stay paused if outcome ownership or finances are ambiguous. |
| 5 | Validate the 50 identities, 23 households, visitor and 12 tourist definitions. Build spatial and schedule caches. | Block a mismatched roster. Never shift identities by array position. |
| 6 | Start HTTP, filtered event streams and the operator workspace. Check static assets, health and readiness. | Readiness fails until the world is consistent. Loss of a single model route reports degraded AI only. |
| 7 | Run a local-only smoke test on a disposable world. Confirm the live world remains paused and its balance ledger unchanged. | Fix the failing subsystem before enabling paid calls. |
| 8 | With owner approval for paid traffic, test configured routes using synthetic text. Verify one mixed-provider thread and one explicit local-only person. | Keep failed routes disabled. Do not select another vendor automatically. |
| 9 | Confirm the budget, restore point, active cohort and next planned activity in Mission Control. Start the clock. | If limits are missing, run the valley locally with inference disabled. |

**Graceful shutdown** · Stop taking new commands, stop dispatch, reach a tick boundary, drain or mark outstanding attempts, finish committed deliveries, write and validate a final checkpoint, close streams and database connections, then release world ownership. A stale worker cannot commit under a later generation.

## 5. Monitor and recover

- **World health.** Record tick duration and delay, sequence position, checkpoint age, stuck routes, missing attendees, busy rooms and last successful save. Keep clock lag separate from the rendering frame rate.
- **Storage health.** Track query p95, pool waits, lock age, queue depth, checkpoint size, disk trend, archive lag and age of the latest verified backup. Alert at less than seven days of projected storage or 20% free space. Limit diagnostics and pause safely before disk exhaustion.
- **AI health.** Break down queue age, attempts, stale completions, validation failures, timeouts, throttling, usage and expected charges by person, provider and task. Alert at 80% of the owner's cap. At the cap stop network dispatch and retain local activity.
- **Privacy health.** Audit owner changes, access to private records, exports, provider route changes and deletion completion. Log IDs and revisions. Suppress message bodies, credentials and full prompts from operational logs.
- **Society health.** Review participation by cohort, excessive repetition, unresolved promises, unexpected trust changes, ignored residents and school or work violations. Give quiet behavior room to be normal.

| Incident | First response | Resume condition |
|---|---|---|
| Provider down or selection removed | Disable the affected route, preserve context references and continue local behavior. | Synthetic check passes and the effective route still matches policy. |
| Database unreachable | Pause at a safe boundary, block durable changes and signal stale data. | Reacquire lease, verify generation and reconcile the last committed position. |
| Duplicate delivery or charge concern | Quarantine affected work. Inspect receipt and idempotency keys. | Reconcile once against the authoritative ledger. Never blindly resubmit. |
| Prompt or configuration regression | Disable background work for affected residents and select a known-good revision. | Compare the effective configuration and re-evaluate pending work. |
| Damaged save or bad release | Preserve the faulty copy, isolate the owner and restore to a new target. | Verify identity, clock, account totals, receipts and last recovered event before switching. |
| Exposed provider credential | Disable route, revoke and replace the key at the provider and audit usage. | Confirm the replacement via secret reference and review unintended disclosure. |

### Recovery objectives

For the personal pilot, make encrypted nightly logical backups and another before migrations. Retain seven daily and four weekly copies as an initial proposal. Verify checksums and practice a restore before enabling unattended operation. A nightly backup alone can lose close to a real day of activity after disk loss.

For persistent unattended operation, target at most five real minutes of lost work after host failure and a 30-minute restoration time. Require off-host base backups with continuous WAL archiving or a managed equivalent, monitor actual archive lag and prove both targets during a timed restore. A logical dump is a separate export and cannot replace the base backup for WAL replay. See [PostgreSQL continuous recovery](https://www.postgresql.org/docs/current/continuous-archiving.html).

Keep recovery copies encrypted and credentials separately recoverable. On restore apply the deletion register before any data is shown, invalidate live sessions, assign a fresh world generation and disable paid calls until reconciled. Document the browser album's separate recovery path.

### Phase 2A recovery drill

Run `npm run test:recovery` with the project's Compose database available. The harness generates disposable database names, ignores deployment credentials and keeps the archive in memory. It upgrades a synthetic older save, verifies an existing balance, sale and chat, interrupts the checkpoint after a new debit, and checks repeated loads. It then dumps the isolated schema and restores it into a second empty database. It compares every table, reopens the 50-person world and applies one outstanding receipt exactly once. Both databases are removed at the end. The elapsed time measures this small fixture only.

Before a hosted cutover, retain the previous image and snapshot. Restore a backup onto an isolated disk and host with public access and provider egress disabled. Start paused. Verify schema, clock, identities, latest events, appointments, wallets, stock, outstanding receipts, prompts, route configuration, key access and spend totals. Confirm that no provider call was issued. Record the tested revision, backup reference, elapsed time, recovered timestamp and any differences without copying secrets or visitor transcripts. Discard the isolated copy after review.

If a check fails, halt promotion. Keep the original host authoritative. Before reverting a deployed build, pause and drain the writer, retain a fresh backup, and reconcile outstanding orders with a compatible build. Older code ignores pending receipts. Never start two writers or overwrite newer live data with a rehearsal copy.

## 6. Activation gates

- [ ] **Preflight.** Backups verified, dry run repeatable, configuration permissions tested and no changes to the original save.
- [ ] **Wave A, 5.** Seven simulated days with the five pilots. Verify one independent conversation, a letter delivered and read, a refusal, a renegotiated appointment, an actual shared outing, remembered consequences, mixed routing and an offline restart.
- [ ] **Wave B, 10.** Confirm household privacy, shared project history and individual overrides. Test two people using different providers while a third stays local.
- [ ] **Wave C, 25.** Exercise a school day, community event, calendar contention, one scarce item, a slow provider and a failed budget reservation. Rehearse wave D load on an isolated copy.
- [ ] **Wave D, 50.** Pass the [capacity gates](architecture.md#capacity-hypothesis-and-proof) and full [roster checks](residents.md). Record a 28-day seasonal run with a restart, weather interruptions, privacy review, spend reconciliation and a restore drill.
- [ ] **Ongoing.** Promote only after reviewing actual costs and failure logs. Keep tourists on existing routines until the resident release is accepted. No cohort promotion automatically raises the owner's spending limit.

## 7. Phase 2A release checks

### Data, access and retention

- The gateway accepts same-origin browser writes and rejects private infrastructure paths. The backend checks host, content type and origin. Readiness never starts inference. Anonymous visitors can use the 3D view, their own controls, receipts and history. The overview, identity changes, prompts, usage, reset and speed require owner access. Guest control requires the host cookie scoped to that valley. Invites grant no administrative permission.
- Visitor-to-visitor speech stays in memory. Main-valley resident chat history is retained until the visitor clears that conversation or the owner resets lives. Clear chat removes that browser's saved exchange, its journal channel, feed, event and linked request copies. Acquaintance counts, financial records and usage totals stay. Guest data expires with the worker. Existing backups age out separately. Prompt debugging snapshots are cleared on startup after 30 days. Protect historic backups and apply relevant deletions before restoring public access.
- Owner cookies expire after one hour. Sign out everywhere revokes all current main sessions. Restart invalidates the in-memory sessions and guest links. For rotation, stop the app after draining. Back up the database and old runtime file privately. Replace the owner token through the protected runtime file. To rotate the vault, provision distinct old and new 32-byte base64 keys in a private environment with PHASE2_DATABASE_URL, PHASE2_VAULT_KEY and PHASE2_NEXT_VAULT_KEY. Run `node tools/rotate-vault.mjs --rotate` under the writer lease. Only after verification succeeds, install the new runtime key, remove the staging variable and restart paused. Keep each backup paired with its old key under restricted access. Rotate individual provider credentials separately through System. No production keys are rotated by the test.
- Snapshots contain both data and secrets. Restrict restore access to authorized operators. The daily schedule retains seven days. Manual pre-release snapshots have their own lifecycle. Keep only for the rollback window and remove explicitly after it closes.

### Offline rehearsal

1. Run `npm run test:legacy` for a synthetic legacy save or append `-- /path/to/stopped-lakeside-copy`. The tool makes another temporary copy. It checks the world version, slots, wallets, visitor references and per-table records in a new database. It verifies a second import is a no-op, rejects a different source, discards browser tokens and starts offline. The test database is removed. For a permanent one-time import, call `readCopy` and `migrate` from `tools/legacy.mjs` against an empty dedicated target. An old save without embedded names relies on the lakeside slot order. Verify the original roster before any cutover.
2. Use `node tools/replay.mjs record .pilot/day.json` and `node tools/replay.mjs verify .pilot/day.json` with a new private filename. The recorder saves seed, ordered commands, model fixtures and three outcome digests. The verifier reloads a checkpoint halfway through the day. It compares world, minds and history. The hybrid test uses an injected responder, rejects unexpected calls and stores responses without keys or prompts. Replay controls apply to isolated experiments only. Public traffic and live network timing are never recorded for replay.
3. Run the regression, PostgreSQL, recovery and session suites on disposable databases. The recovery suite includes failed transactions, lost writer, reacquisition, old saves and a full logical restore. Keep the main clock paused after restart. Investigate a failed checkpoint or queue overflow in service logs before resuming. The supervisor restarts the failed writer. Calls whose settlement was interrupted retain their reservation and are marked interrupted.
4. Rehearse on an isolated snapshot with outbound traffic denied. Verify the owner login, plan status, inventory, spend, history and identities before and after the replacement with `deploy/gcp/verify.mjs`. Confirm a fresh cold boot, streaming reconnect and idle shutdown. Compare the same evidence again in production. Never resume paid calls as a test.

### Phase 2A release record

The 24 December 2026 application build is [e51a7d6](https://github.com/mk-tdev/agentara/commit/e51a7d65136eb9708e90057762842040da450fc9), tree `5bc69df`. The follow-up release commit changes only the offline replay harness, tests and documentation. The runtime bundle is identical.

| Gate | Evidence |
|---|---|
| Compatibility | A separate checkout installed locked dependencies, built both clients and passed 185 tests. Five PostgreSQL scenarios, ten guest hosts plus the permanent host, guest expiry, anonymous denial, cold reconnect and owner revocation passed. A temporary browser session followed a resident, asked a local question, cleared the chat and verified owner sign-out. |
| Upgrade | Additive startup schema for resident and visitor receipts, a stock day and a visitor reference on model calls. Existing receipts stay historical. The legacy importer passed on a synthetic save and a copy of the original lakeside save. |
| Recovery | The local logical restore compared 20 tables. A failed checkpoint left its pending receipt intact. A replacement PostgreSQL connection acquired the lease after a simulated writer loss. The restored app required no model calls. |
| Cloud recovery | Manual snapshot of the stopped disk at 12:09 UTC, with prefix `agentara-pre2a-`. A temporary copy on a separate network had no public address or service account. Firewall policy blocked outbound traffic. The host running the restored volume started the service in about 17 seconds on a cold boot. This measures service startup, excluding snapshot transfer, disk provisioning and gateway latency. The restored application passed inspection before and after the upgrade and again after a power cycle. |
| Rollback | The first candidate lacked file read permissions. The health check failed and the original container was successfully restored on the rehearsal VM. The rebuilt image checks readable files under its unprivileged UID during the build. Keep the stopped container named `agentara-pre2a` during the rollback window. Follow the [GCP release procedure](../../deploy/gcp/README.md#offline-release-and-rollback). |
| Cost and privacy | No paid inference was needed. Comparisons used aggregate digests of plans, history, routes, credentials, wallets, sales, inventory and spend. Private evidence and backups remain outside the repository. |

See [Phase 2D](validation.md) for the seven-day pilot, 28-day season and peak concurrency sample. The rehearsal used the scheduled idle behavior and existing Cloud Run gateway configuration. The gateway did not require a new build.

### Phase 2B release rehearsal

The 24 December 2026 runtime archive has SHA-256 `dbb63330d06d9f7f04b8ef92cf76b3b99bc5e52a94273b7b004d8cceee77ff5b`. The image uses the first twelve characters after `phase2b-`. The existing Cloud Run gateway and PostgreSQL volume remain in place. Living Minds rebuilds older recall indexes from stored events without a population reset.

- Both clients built and 201 tests passed. Docker checks covered PostgreSQL, the main valley plus ten temporary worlds, recovery of 20 tables, writer replacement and repeat legacy import. A local visitor used **Walk here → Skip to destination** and reached the library interior with borrowing and exit controls.
- The isolated PostgreSQL rehearsal ran the previous image, the candidate, the previous image and the candidate again. No outbound network was available. Clock, plan status, history, settings and financial checks matched at each step. A second disposable copy advanced through four calendar events across five valley dates. It crossed the weekly boundary in changing weather, settled 151 orders and made zero model calls. Keep the prior container and the private pre-release archive for the rollback window. Follow the [GCP release procedure](../../deploy/gcp/README.md#offline-release-and-rollback).
- The [Phase 2B observations](../../PHASE_2_IMPLEMENTATION_PLAN.md#phase-2b--living-minds) distinguish local simulation, offline provider checks and the budgeted OpenAI trial. These experiments never write to the permanent valley.

### Phase 2C release rehearsal

The 24 December 2026 runtime archive has SHA-256 `2b0bfff42274d0218b34e940f08885f056ed03ea799a377c63dc2a9e03b1eaa8`. It includes the cave, cable car, equipment and waterfall changes from b978009. The database keeps its schema. The private community records are initialized when a 50-resident society first opens and saved in the normal checkpoint.

- The build and 227 tests passed. Additional PostgreSQL runs covered the writer lease, legacy import, the permanent host plus ten guests and logical recovery of 20 tables in 278 ms. The browser check used a temporary local database with inference disabled. The [independent week](../../PHASE_2_IMPLEMENTATION_PLAN.md#phase-2c--living-society) reports failures and successes separately from the controlled outing.
- A PostgreSQL copy on a network-isolated GCP container was checked on Phase 2B, Phase 2C, Phase 2B again and Phase 2C again. All 50 resident records passed the owner check on both versions. The clock, plan status, settings, history and financial comparisons matched throughout.
- For deployment follow the [GCP release procedure](../../deploy/gcp/README.md#offline-release-and-rollback). Keep the pre-release private database archive and previous container. After any new community writes, verify the latest save on an isolated copy before rolling back. A previous image will not run the new calendar.

### Phase 2D evidence

The [public results](validation.md) contain aggregate metrics. The operator holds the evidence index locally at `.pilot/observations/README.md` on the validation workstation. Follow its relative links to each daily series and the five-person journal samples. The private test, usage and load logs live under `.pilot/release-2d/`. These files are deliberately excluded from Git, release archives and HTTP routes. The live owner console only queries its own database. It never imports trial events.

The runtime archive SHA-256 is `3d8314b7b5dd674f3e2e5ec2ef8d15c9c14c4f13ebb7d454d5d8d6b61303054f`. The valley JavaScript and CSS hashes match Phase 2C. The owner client and Node service changed. The database update adds two nullable call fields and three operator tables. The previous image can reopen the save. After any rollback, verify the idle timer, keep the shared clock paused and carry forward all external trial commitments for the same UTC date before resuming. Use the [rollback procedure](../../deploy/gcp/README.md#offline-release-and-rollback).

### Phase 2E follow-up

The [observations and capacity measurements](commitments.md#follow-up-observations) separate local, live OpenAI and synthetic tests. Local operator evidence is indexed at `.pilot/final2e/README.md`. Release archive SHA-256 is `25b61b206e4a73f61518e2b4e2bc2f48c6b4215365805dd371d837da460bf6f7`. The unminified player bundle and player CSS matched the prior release. The minifier renamed symbols.

Use `VERIFY_OPERATIONS=1` with the existing GCP read-only checks for this build. Preserve the external UTC trial commitment when rolling back. The previous service cannot enforce the new granular limits or memory reviews. Keep inference stopped on the previous build until those constraints have been reviewed.
