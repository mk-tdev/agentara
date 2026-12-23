# Architecture and storage for 50 residents

[Phase 2 plan](../../PHASE_2_IMPLEMENTATION_PLAN.md) · [Roster](residents.md) · [Mission Control](mission-control.md) · [Launch checklist](operations.md)

**Decision for implementation** · One authoritative Node simulation process and the embedded PGlite database the town already uses. Move to native PostgreSQL when measurements call for it. Serve the valley and Mission Control as two separate apps with different permissions. Run inference asynchronously. Keep a copy of the save before every schema change. No infrastructure has been installed or benchmarked.

![Architecture showing the valley client and Mission Control, live simulation, agent decisions, model adapters, the town database and backup storage](architecture.png)

[Scalable diagram](architecture.svg) · Blue paths carry application requests and updates. Green marks world operations. Purple marks selected inference tasks. Red marks privileged controls. Dashed links run only when needed. Adapters run on our server. Only a validated request crosses to a configured inference provider.

## Start embedded, move when needed

The hard part is reconstructing a coherent life while new events are arriving. An operator may be searching 100 days of conversations at the instant two people agree to a hike, someone buys the last latte and a provider returns a late response. Population count alone is a poor capacity estimate.

| Candidate | Where it fits | Decision |
|---|---|---|
| Current embedded PGlite | PostgreSQL inside the Node process, with nothing to install. Its [single connection](https://github.com/electric-sql/pglite#limitations) serializes database work. | **Start here.** Two to 25 residents, one owner and short, indexed reads. Add new tables beside the existing ones, so today's save needs no import. |
| Native PostgreSQL | Concurrent reads and writes using [MVCC](https://www.postgresql.org/docs/current/mvcc-intro.html), transactions across plans and money, searchable text with [GIN indexes](https://www.postgresql.org/docs/current/textsearch-indexes.html), and [backup and recovery options](https://www.postgresql.org/docs/current/backup.html). | **Move when a limit below is reached**, and before wave D at the latest. One migration, one active writer for the world, a small pool for database access. |
| Separate vector store, graph store, Redis or external message broker | Could accelerate measured bottlenecks later. Each adds another recovery and privacy boundary. | Defer. Start with indexed evidence, relationship rows, a transactional jobs table and reconstructible RAM caches. Consider semantic retrieval only after measuring failed recall. |

**When to move.** Any one of these is enough:

- Database work pushes the simulation tick over 25 ms at the 95th percentile, after slow queries have been indexed or moved to a worker thread.
- The first page of a life record takes over 200 ms, or a history search over 500 ms, while the town is running.
- A second process needs the database at the same time.
- Unattended operation needs recovery to within minutes, not to the last nightly copy.
- Wave D is next.

**What makes the move cheap.** Write ordinary PostgreSQL statements, keep them behind one adapter and number every migration. Mission Control reads through the Node server and never opens the database itself. Run the database tests against both from wave C onward.

**When that time comes,** deploy a supported PostgreSQL major, pin the exact tested image and client versions in the release manifest, and test upgrades on a restored copy. Keep the SQL adapter separate from domain logic. Use real PostgreSQL for migration, locking and recovery tests. There is no requirement to support two live stores.

## What lives where

| Information | Authoritative location | Update and retention |
|---|---|---|
| Roster, voice, backstory, places, terrain, assets, default prompts, migrations | Version-controlled release files. Existing [roster](../../src/residents.js), [town](../../src/town.js), [assets](../../assets/LICENSES.md) and proposed prompt directory | Import versioned defaults once. A later release proposes a diff against the installed revision. Never overwrite an operator edit on boot. |
| Resident identity, household, profile revisions, traits and personal instructions | Database · identities, households, persona revisions, current revision pointers | 50 stable IDs plus separate visitor and tourist namespaces. Display code and simulation index are mappings. Archive superseded revisions. |
| Prompt text and model settings | Database · prompt versions, assignments, provider connections, routing rules, limits, approved model IDs, price revisions | Keep exact published templates and overlays with author, effective time, parent and hash. Read cached immutable revisions. A rollback publishes a new pointer and an audit event. |
| Provider keys, database credentials and session secrets | Local OS secret store or deployment secret service, injected into server memory | The database holds opaque references. Never put secret values in configuration exports, logs, prompts, client bundles or backups of the app database. Rotate independently. |
| Live position, pose, steering, camera and short-lived spatial queries | Server RAM for physical state and client RAM for animation and camera | Server is authoritative for physical changes. Stream motion. Checkpoint the resumable subset. Camera and particles can be recreated. |
| Clock, weather, seasonal state, local routines, visitor, tourists, ferry, boats, dog, seats, activities and trip progress | Database · worlds and versioned world checkpoints | Retain a bounded ring of recent valid checkpoints plus daily anchors. Include sequence number, simulated time, release, RNG state where used and pending activity references. |
| Needs, intentions, goals, milestones and constraints | Database · resident state and goal history, with active values in RAM | Persist transitions and checkpoint continuous values. Capture relevant needs when an important decision is made. |
| Durable memory | Database · observations, episodes, facts, corrections, summaries and evidence links | Scope by owner and world, include source, confidence, place and known-at time. Rebuild compact recall views without destroying history. |
| Working context of one inference | Server RAM · assembled when the turn is dispatched | Discard rendered prompt and provider payload after use. Retain a permitted source manifest, template IDs, purpose and usage receipt. Never depend on provider conversation state. |
| Conversation and knowledge | Database · conversations, who was present, letters, passed word, notices, delivery and reading | Store each item once with everyone it actually reached. A recipient learns it at perception time. Respect deletion, redaction and consent boundaries. |
| Relationships | Database · directed edges, changes and supporting event IDs | Keep authored connections distinct from measured trust and familiarity. Index both endpoints. Store only meaningful changed edges. |
| Plans | Database · revisions, invitations, holds, reservations, attendance, interruptions, outcomes | Bind consent to a revision. Exclude overlapping confirmed intervals for the same person. Use an expiry for provisional holds. |
| Economy and businesses | Database · existing wallets, cafe, sales, vendors, purchases, wages, passes and new receipts | Preserve cent values and original order IDs. Keep the two current MCP purchase tools as the transaction entry points. Link life events to receipts without copying balances into prompts unnecessarily. |
| Life history and operator actions | Database · events, participant index, day summaries, decisions, control audit | Preserve durable outcomes, corrections and verified sources. Rebuild timeline, network and daily views from authorized records. |
| Work queue and costs | Database · jobs, leases, attempts, usage reservations, actual usage, delivery outbox | Persist before dispatch. Real time controls deadlines and charges. Keep an unresolved request reserved across restarts. |
| Personal photographs and preferences | Existing [browser album](../../src/album.js) in IndexedDB, sound preference in local storage | Keep photos device-local. Server may retain sight IDs already reported. Offer a separate voluntary album export. A database backup cannot restore browser storage. |
| Deployment assets and recovery | Immutable application release bundle, encrypted backup destination on another volume or host | Manifest ties a database recovery point to a schema, assets, prompt revisions and app build. Back up secrets separately under operator control. |

### Divide live state from recorded life

One row currently holds the town's serialized state. [The store](../../server/store.mjs) also keeps wallets, purchases, wages and visitor chats in separate tables. [The server](../../server/index.mjs) currently broadcasts a full record about once per second, sends intermediate movement updates and saves about every five seconds while observed.

Keep the smooth motion path. Replace the growing full-world save with a **bounded physical checkpoint** and a **durable history of meaningful outcomes**. Exclude unlimited logs, chat text, memory, secrets and duplicate balances from checkpoints. Record departure, route change, place entry, arrival, activity start/end and exceptional interruptions. Store a compressed route reference or significant waypoints for later playback. Do not store a row for every step.

The life record is a factual history from import onward. Locations between waypoints are estimates. A missing interval stays a gap. The database never fabricates an earlier childhood, movement replay or conversation that the original save did not contain.

## Data relationships

Every record is scoped to a world. Use a stable UUID for each entity and an ordered, committed event position within a world. Keep absolute simulation time, world epoch and wall-clock timestamp distinct. A clock skip is a recorded event. A restored branch gets a new epoch so late provider responses cannot affect its future.

```mermaid
erDiagram
    WORLD ||--o{ RESIDENT : contains
    WORLD ||--o{ CHECKPOINT : resumes
    WORLD ||--o{ EVENT : orders
    RESIDENT ||--o{ PERSONA_REVISION : owns
    RESIDENT ||--o{ ASSIGNMENT : uses
    ASSIGNMENT }o--|| PROMPT_VERSION : selects
    ASSIGNMENT }o--|| ROUTE_POLICY : selects
    RESIDENT ||--o{ LIFE_ENTRY : appears_in
    EVENT ||--o{ LIFE_ENTRY : indexes
    EVENT ||--o{ OBSERVATION : perceived_as
    RESIDENT ||--o{ OBSERVATION : knows
    OBSERVATION }o--o{ MEMORY : supports
    RESIDENT ||--o{ MEMORY : recalls
    RESIDENT ||--o{ EDGE : source
    RESIDENT ||--o{ EDGE : target
    CONVERSATION ||--o{ PRESENCE : heard_by
    RESIDENT ||--o{ PRESENCE : takes_part
    CONVERSATION ||--o{ MESSAGE : contains
    LETTER ||--|| MESSAGE : carries
    MESSAGE ||--o{ DELIVERY : reaches
    PLAN ||--|{ REVISION : changes
    REVISION ||--o{ COMMITMENT : accepted_as
    RESIDENT ||--o{ COMMITMENT : reserves
    RESIDENT ||--o{ DECISION : makes
    DECISION ||--o{ ATTEMPT : requests
    ATTEMPT ||--o| USAGE_RECEIPT : accounts
    DECISION ||--o{ EVENT : produces
```

This diagram shows conceptual resident relationships. Use a common actor registry for residents, visitor and tourists so all three can take part in conversations without changing legacy IDs. Use typed foreign keys for receipts, messages and plan references. Use JSONB for versioned details that vary by event, never as the only index for a person's entire history.

### Read paths and indexes

| Query | Proposed access path |
|---|---|
| All 50 on the map | In-memory positions and one bulk status read. Push deltas, avoid 50 individual requests. |
| One life, newest first | Participant index on world, actor, simulated minute descending and event position descending. Page by the last pair, 50 entries per fetch. Index both participants in a meeting. |
| What did Petra know on day 12? | Filter observations by owner, audience and known-at cutoff. Retrieve corrected facts as of that point. Follow evidence links to the underlying event. |
| Search by words or person | Use a GIN text index plus indexed owner, topic, place and time filters. Apply permission rules before snippets, ranking, totals or autocomplete. |
| Relationship graph at a time | Read a daily edge snapshot and apply subsequent deltas. Keep directed pairs unique. Fifty residents have at most 2,450 directed resident pairs without self-links. |
| Calendar conflict | Index world, actor and time range. Enforce overlap checks inside the same transaction as confirmation. A losing request returns a counteroffer opportunity. |
| Worker claim | Partial index on ready work, priority and next eligible time. Claim a short lease in a transaction. Use [skip-locked reads](https://www.postgresql.org/docs/current/sql-select.html) only for queue consumers. |
| Live reconnect | Clients retain an authorized stream cursor. Resume from retained deltas or receive a fresh filtered snapshot. A sequence gap never authorizes a broader stream. |

## Prompts and context belong to the valley

### Authoring and publication

Use a small set of reusable task templates for dialogue, negotiation, deliberation and reflection. Compose them with each of the 50 resident profiles. Avoid 50 copies of the same instructions. Separate non-editable world rules and action permissions from mutable voice, biography, goals and style. A prompt cannot grant a tool permission.

1. Seed versioned shared templates and resident profiles from the release. Record provenance. Keep authored secrets private to the correct resident.
2. In Mission Control, create a draft for a task, cohort or person. Show the effective result and changed settings for each affected resident. Validate required variables and reject missing bindings.
3. Preview with a synthetic case, compare two versions, inspect the audience and count estimated input tokens. A paid test is a separate deliberate action.
4. Publish atomically. Invalidate caches by revision, mark outstanding incompatible proposals stale and audit the operator, scope and diff. Preserve the actor's memories, relationships and calendar.
5. Roll back by choosing a previous published version. Preserve the actual versions used by historical decisions. Redact deleted personal data even in an older preview.

### Assemble one turn

Resolve the person and task route, then build the smallest authorized packet. Include common constraints, persona and voice, perceived situation, due commitments, relevant evidence, recent delivered speech, locally feasible choices and the response contract. Reserve space for the response. Trim low-priority recall before obligations or action restrictions. If the remaining packet cannot fit, use a local response or defer.

**Example** · Petra finds a note from Kenji at the Ranger Cabin, asking about the route. She may retrieve her own 11:20 trail observation and what the note says. An unshared conversation between Kenji and Kofi cannot enter the request. The operator sees which records were included, why the model route applied, which proposal was returned and what validation allowed. If the trail report is corrected afterward, the historical decision retains its earlier evidence version subject to redaction.

For each request record actor, task, event cutoff, template and persona versions, permitted evidence references, route and model IDs, adapter version, latency, usage, status and outcome. Store validated speech or action in its domain record. Do not save raw provider payloads, hidden reasoning, credentials or a duplicate private transcript in telemetry. Context reconstruction is evidence-based, with no promise of reproducing an identical model reply.

## Write path and restart correctness

1. The simulation identifies a meaningful change and assigns a unique cause. A logical operation receives one stable request ID across retries.
2. A short transaction validates current versions, permissions and constraints. Commit the outcome, participant index, visibility, budget or money changes and delivery outbox together as applicable. Each effect has a uniqueness constraint. Never hold a database connection during inference.
3. Publish committed changes. Apply movement commands on a tick boundary. Only an observed arrival can confirm attendance. If a route fails, emit a failure and release any hold.
4. Capture a consistent checkpoint with the last **applied** event position. Serialize checkpoint writes and retain a previous good generation. On restart restore the checkpoint, replay later committed effects once and reconcile plans, clock, leases and reservations. Never reissue a paid request merely because a process died.
5. If storage is unavailable, freeze durable actions and pause world advancement at a safe boundary. Show a stale-state banner and reconnect. Never fall back silently to a new empty world. If only a provider fails, local simulation continues.

## Capacity hypothesis and proof

These numbers are test inputs and acceptance goals. No throughput result has been measured.

- Fifty residents at 20 ticks per second imply 1,000 resident updates per second before tourists and the visitor. With all 63 people present the upper count is 1,260. Keep these in RAM. The renderer can interpolate between updates.
- Budget for **200 indexed life entries per resident per simulated day** as a sizing example. That is 10,000 entries per valley day, 280,000 per 28-day year and one million over 100 days. A shared event may produce multiple entries.
- At the nominal rate one day lasts 2,880 real seconds, or 720 at 4×. That example averages about 3.5 or 13.9 life entries per second. Simultaneous arrivals, work shifts and group conversations create bursts. Life entries are only part of total write traffic.
- At an assumed 1 KiB per indexed entry plus its share of event content, 100 days is about 0.95 GiB **before** additional indexes, chat, memory, physical checkpoints, logs and backup overhead. Measure actual table and index sizes after the first seven days. Forecast days remaining and alert before the disk fills.

### Load test before enabling wave D

Run on the intended host with an isolated database and synthetic data. Run it on the embedded database first, then on native PostgreSQL with four connections for world writes and jobs and two for operator reads. Use bounded queries and a local SSD. Record CPU, RAM, disk, PostgreSQL version, pool wait, cache state, build and random seed with results.

| Test | Proposed release gate |
|---|---|
| 100 days of data, all 50 residents, visitor, 12 tourists, three observer tabs, 1× then 4× | Run 30 real minutes per speed. Tick work p95 under 25 ms and p99 under 50 ms. No sustained backlog. |
| 100 life entries per second for 60 seconds while purchases and confirmations race | p95 committed transactional action under 100 ms locally. Zero duplicate effects, incorrect balances or conflicting reservations. Drain after burst within 30 seconds. |
| Open 20 different dossiers and search history while simulation continues | p95 first timeline page under 200 ms and filtered history search under 500 ms at the server. Exclude model latency. |
| Fifty simultaneous decision triggers with deterministic slow and failing adapters | Enforce concurrency and spend caps, isolate unrelated providers and keep visitor priority. No checked-out connection idles behind a provider call. |
| Kill during a commitment, charge, prompt publication and checkpoint in separate trials | Recover each committed outcome exactly once. A lost in-flight response remains unresolved until reconciled. |
| Seven-day mixed pilot and 28-day all-resident run | Record database growth, latency, agent fairness, expired work, costs and recovery evidence. Repeat with cold and warm caches. |

Use end-to-end simulation traces plus custom SQL workloads such as [pgbench scripts](https://www.postgresql.org/docs/current/pgbench.html). Measure inference wait separately. If targets fail, inspect query plans, lock contention, event-loop stalls, snapshot size and pool wait before increasing resources. Fix the measured bottleneck, repeat the same workload and attach results to the release record.
