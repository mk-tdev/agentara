# Agentara Phase 2 — A society in the valley

- **Status** · The 50-resident valley is live. [Phase 2A](#phase-2a--stabilization) has passed the stabilization checks. [Phase 2B](#phase-2b--living-minds) has passed release checks for all 50 residents. [Phase 2C](#phase-2c--living-society) adds shared plans, communication, handoffs and ferry-party memory. [Phase 2D](#phase-2d--observation-and-validation) adds owner observation, task routing and bounded validation. [Phase 2E](#phase-2e--commitment-and-social-intelligence) connects agreements to actual journeys and first-hand memories. [Start the local society](docs/phase-2/local.md).
- **Current target** · All 50 residents in 23 households, with a separate five-person test mode. Ferry parties retain their schedules and can remember local advice. Cohorts below are validation milestones.
- **Storage** · Docker PostgreSQL 16 locally and on the [GCP host](deploy/gcp/README.md). The original game stays on its own PGlite save. The Cloud Run gateway wakes the host on demand. AWS is an alternative only.

### Implemented scope and remaining work

The Node.js server runs the 20 Hz valley and a once-per-town-minute social check. All 50 are eligible for individual leisure choices, nearby conversations, negotiated outings, verified meetings, shared walks, memories and directional affinity. Local rules handle most work. A positive server call allowance and a configured route can enable provider replies. Mission Control has its own page with live roster, map, history, relationships, plans and model controls. See [the operating guide](docs/phase-2/local.md) for exactly what runs today.

**Live inference milestone.** The first five can use a shared route while all 50 remain active. Mission Control supports provider credentials, model selection, group discussions, per-turn usage and estimated costs. See the [observed session and limitations](docs/phase-2/local.md#first-observed-session).

**Agent Control.** All 50 residents have editable personal prompts, live context, private working memory and automatic local compaction. Mission Control exposes request snapshots and two reset scopes. See [Agent Control](docs/phase-2/local.md#agent-control).

The backlog below governs the next releases. Sections 1–14 retain the detailed design, examples and original stage numbers for traceability. A capability passing a fixture and a behavior observed in an unscripted valley are separate results. A local change still needs a release and deployment verification.

## Remaining implementation and acceptance work

### Operating rules for every milestone

- Preserve resident IDs, existing saves, credentials, prompts, wallets, histories, guest boundaries and the original standalone game. Use additive migrations, disposable databases and an isolated copy for trials. Keep the live valley out of test fixtures.
- The main valley has a $5 real-day ceiling shared by all residents and visitor inference. Use local simulation after exhaustion. Only its owner resumes the clock after startup or ten idle minutes. Never raise the budget during a rollout or charge for time asleep.
- Keep ten temporary guest valleys in addition to the main valley. Each starts in local mode, uses its own optional OpenAI, Claude or Gemini credentials and expires after twenty idle minutes. An invitation confers visitor access only. The owner of the main valley also has Ollama Cloud.
- Keep everyday conversation and voluntary walks available with consent, proximity and safety checks. Preserve the $100 starting balance and weekly replacement. Do not assign encounters, friendships or outcomes in open observation runs.

### Phase 2A — Stabilization

Covers 2.0, 2.8 and the infrastructure gates in 2.9. The [release record](docs/phase-2/operations.md#phase-2a-release-record) identifies the tested revision and rollback procedure.

| Work | Status | Acceptance evidence |
|---|---|---|
| Filter shared state on the server | Verified | Verify full and movement frames for two visitors, returning guests and the main valley. Keep public poses, arrivals, stock, personal history and passes. Hide private diaries, resident relationship scores, other balances and prompt data. Verify owner access separately. |
| Restrict purchase responses | Verified | Successful, repeated, admitted and declined orders expose only the result. Retrying one receipt across counters cannot spend twice. |
| Recover paid resident purchases | Verified | Interrupt after charging and during the following checkpoint. Recover the purchase limit, activity and receipt exactly once, without moving anyone. Verify both reset scopes and old saves. |
| Persistence and crash recovery | Verified | The transaction includes chat and journal changes. Guest receipts survive disconnects. Recovery reconciles pending orders, calls, conversations, calendar windows and weekly balances. Tests interrupt commits and a PostgreSQL writer. Queue overflow and lost writes stop the simulation and report service errors. |
| Migration and deterministic replay | Verified | Imported a copy of the original lakeside save twice without changing the source. The second import was a no-op. Replayed a seeded day across a restart. A separate hybrid test verifies recorded answers and ordered commands offline. |
| Restore and rollback | Verified | Restored the PostgreSQL test archive and an isolated copy of the GCP disk. Exercised rollback after a failed build and verified the corrected image against the same saved data. |
| Public access | Verified | Tested owner access, session revocation, visitor history deletion, guest limits, stale links, credential rotation with fixtures, and cross-valley isolation. See [retention and recovery](docs/phase-2/operations.md#data-access-and-retention). |
| Release and deployment | Release checks passed | Clean build, 185 regression tests, five PostgreSQL scenarios, legacy import, logical restore, the permanent valley plus ten temporary valleys and a GCP rehearsal. Keep the previous image and private snapshot for rollback. |

**Boundary.** Replay runs against controlled inputs in isolated experiments. Production does not record visitor sessions for replay. A checkpoint restores the last durable movement state. Uncommitted interactions can stop mid-conversation. The recovery path retains outstanding charges and never repeats inference to fill a gap. The longer trials are documented in the [Phase 2D report](docs/phase-2/validation.md).

**Exit criteria.** No unauthorized disclosure, duplicate charge, lost confirmed purchase, unintended inference, save corruption or change to guest ownership. Record the tested commit, migration, backup reference, elapsed restore time and rollback procedure in the [operations checklist](docs/phase-2/operations.md). Re-run the incident test after every fix.

### Phase 2B — Living minds

Extends 2.2 and 2.4. The Node.js society runs this for the full roster. See [Living Minds in Mission Control](docs/phase-2/local.md#living-minds) for controls and interpretation.

- [x] **Personal projects.** Keep the biography goal, track a voluntary, time-based effort target, motivation, priority, milestones, interruptions, reviews, revisions and abandonment. Show alternatives in the life record. Keep travel, meals, sleep, school, shifts, weather and spending checks local.
- [x] **Memory.** Rank up to six audience-filtered experiences by topic, source, confidence, recency and importance. Distinguish claims, private appraisals and observed events. Retain references to possible corrections and promises through working-memory compaction and reload. Read confirmed plans from their own records.
- [x] **Relationships.** Track directional familiarity, trust, tension and recent evidence. Apply the observer’s history to future partner preferences. Preserve visitor-specific history, deletion and consent. Keep earlier opening lines within their original pair. Give speakers control over whether to propose a meeting or finish speaking.
- [x] **Scheduling.** Prioritize waiting residents and let independent work continue during slow requests. Track waits, missed opportunities, fallbacks, stale answers and the distribution of estimated costs. Exercise a slow provider, a network failure and an exhausted allowance with isolated fixtures.
- [x] **Overnight simulation.** Use local movement for explicit advances of up to one day. Warn before a longer jump crosses an outing and reconcile unresolved plans without giving attendance credit. Keep the shared clock owner-controlled. Paused and idle time create no catch-up inference.

**First observation.** An isolated local run used seed 2601, normal starting conditions and 14,400 ticks at 4×. All 50 residents made choices. Of 23 residents who developed a recurring interest, 20 logged time toward it and two reached their effort target. The checkpoint restored the same projects. No provider or visitor was involved. This measures local behavior only.

**Release validation**

- [x] **Two independent 14-day runs.** Seeds 2601 and 7793 each produced 170 projects across all 50 residents. In seed order, 135 and 127 reached their targets, 2 and 5 were abandoned, and 10 and 9 active projects had stalled for at least a day at the end. There were 578 and 592 interruptions and 72 and 63 cashier-confirmed project purchases. Distinct arrival days now count toward project goals. Spending stays optional.
- [x] **Recall and privacy.** Retrieved an old promise and correction after 185 unrelated events. Ambiguous corrections remain unresolved. Both topic search and a local scorer found the correction in 150 of 150 repetitions of the same fixture. The scorer added time and showed no gain on this query. Keep topic search as the default.
- [x] **Decisions and cost.** Matched histories showed that tension and recovery can change a later choice. In a separate day without intervention, OpenAI served all 50 residents before the 480-call trial ceiling triggered local simulation. Estimated spend was $0.106, with the largest individual share at 11.16%. The run recorded 205 lines involving 28 residents, 42 relationship records across 22 residents and four project revisions. No spontaneous conflict and recovery sequence was observed. The mixed OpenAI, Claude, Gemini and Ollama test exercised 421 calls with offline responses. Only OpenAI was tested live.
- [x] **Continuity.** Tested service settlement, interrupted plans, weather, both weekly replacements and reloads in isolated runs. Rehearsed upgrade, rollback and reopening against an isolated PostgreSQL copy of the hosted valley. The saved clock, history and financial checks matched. See [operating instructions](docs/phase-2/local.md#living-minds).

### Phase 2C — Living society

Completes 2.3 and 2.5–2.7, then extends 2.9.

- [x] Deliver letters, pass messages through intermediaries and publish notice-board items. Track author, audience, delivery, reading, hearsay and correction. Show nearby speech and waiting behavior only when observable.
- [x] Extend pair agreements to three or more people, optional attendees, reservations, revised terms, conflicts, late replies, withdrawal, cancellation, rescheduling and future visitor commitments. Confirm human participation explicitly. Test simultaneous proposals and restart in transit.
- [x] Execute multi-stop trips with physical attendance, shared transport, regrouping, weather alternatives and a safe return. Verify resident access to the cable car and hot spring. Record actual routes and partial outcomes.
- [x] Implement single-day favors, item custody, deliveries and hand-offs. Check distance, remaining stock, recipient acknowledgement and retry safety. Let the participants remember help and decide what it means.
- [x] After the resident gates, give the six tourist parties continuity, agency and knowledge boundaries across ferry visits. Preserve existing ferry routines when disabled.

**Phase 2C release checks.** All 50 residents can use the [Living Society controls](docs/phase-2/local.md#living-society). Mission Control → Plans shows replies and revisions, actual stops, private delivery records, handoffs and ferry visits. [Operational evidence](docs/phase-2/operations.md#phase-2c-release-rehearsal) covers deployment and recovery.

The controlled Kenji and Kofi test revises the time, walks to the trailhead and lookout, reopens the database in transit and checks next-day memories. A separate three-person test requires physical regrouping and all three returns home. Other tests cover safety-screened provider responses using an offline adapter, optional attendees, conflicts, consent, stale replies, weather, cabin seats and hot spring access.

**Independent observation.** A fresh seven-day local run with seed 4096 used no visitor, assigned meetings, injected dialogue or provider calls. All 50 made decisions. The results reflect one seed. A completed pair walk requires its endpoint, and a completed group plan also requires return home.

| Type | Proposed | Refused | Countered | Accepted | Completed |
|---|---:|---:|---:|---:|---:|
| Pair | 152 | 32 | 0 | 120 | 42 |
| Group | 1 | 0 | 0 | 1 | 1 |

Two of three letters reached a door and were read. Two reports reached recipients through intermediaries. Four notices recorded 112 reads by other residents. Nine purchased loaves were offered and received. All six ferry parties had visit records. Counteroffers were verified in a fixture only. One completed group plan is too little evidence to estimate a typical completion rate.

**Current limits.** In-person group proposals support up to four people and eight stops. The visitor confirmation card currently supports an individual meeting in Market Square. The implemented same-day favors are carrying letters, passing word and handing over a paid loaf. Additional errands, further goods, visitor-led itineraries and wider transport choices remain extensions. The original five-person and standalone modes keep their existing routines.

**Exit criteria for 2B and 2C.** Prove the [pilot sequence](#first-end-to-end-demonstration) with controlled fixtures, then observe independent behavior in a separate save. Report proposals, refusals, counteroffers, accepted and completed outings separately, including zero counts. Never force a social outcome to pass a test.

### Phase 2D — Observation and validation

See [operator instructions](docs/phase-2/local.md#observation-and-validation) and [measurements, privacy boundaries and limitations](docs/phase-2/validation.md). The following release checks cover all 50 residents. Optional extensions in the design sections below remain separate.

- [x] Extend Mission Control with causal timelines, alternatives considered, message provenance, plan revisions, group routes, favor outcomes, searchable history, comparative runs, owner notes and redacted exports.
- [x] Add task-level routing, explicit failover, hot-switch tests and provider parity fixtures. Reconcile estimated and billed spend, display unknown charges, and monitor per-resident usage and the global ceiling. Any unattended experiment requires a separate explicit opt-in and stop limits.
- [x] Run the [seven-day pilot](#how-to-judge-whether-the-society-feels-alive) on several recorded seeds with local and hybrid runs. Check all five life records and the 10- and 25-resident cohorts before signing off the full roster.
- [x] Run the 28-day seasonal test with all 50, restart, weather, privacy, spending and recovery checks. Measure real-time tick latency against 50 ms, database growth, memory, failure rates, active streams and peak load with ten guests plus the main valley. Publish aggregate results and link protected evidence separately.

**Observed on 24 December 2026.** All nine independent runs passed the cohort and midpoint reload checks. The three hybrid pilot weeks used 360 OpenAI calls for an estimated $0.13056215. They produced 10 conversations, 54 lines and 13 relationship updates. All three accepted plans ended without a verified meeting. The local 50-person season produced 197 verified meetings or completed outings. No encounters or outcomes were assigned. The short eleven-world test registered 10 callbacks above 50 ms in 3,300 samples. Longer load monitoring, direct invoice integration and more evidence of spontaneous plan revisions remain follow-ups.

**Baseline.** The archived Day 3 run recorded 50 residents with successful calls, 35 speakers, 33 conversations, 188 lines, two mutual friendships and zero new confirmed plans from those conversations. The estimated run cost was $0.16217. Reassess on fresh runs after each behavioral change.

### Phase 2E — Commitment and social intelligence

**Scope.** All 50 residents and the smaller cohorts. Preserve existing saves, routes, prompts, visitor privacy, the owner clock and spending limits. Use existing decisions and clocks. No assigned partners, fixed dialogue, guaranteed arrivals, extra inference jobs or invisible travel.

**P0 · Reliable execution**

- [x] Use the same travel estimate, commitment lookup, departure checks and detour policy for pair and group commitments. Preserve group revisions, optional members and explicit visitor consent.
- [x] Recheck actual position and buffer before departure. Protect school, shifts, sleep and occupied visitors. Filter optional destinations and allow rerouting from an interrupted walk without teleporting. Verify physical attendance separately from finishing a route.
- [x] Persist per-person departure, redirection, arrival, waiting and outcome evidence with the calendar. Explain misses and disruption in Mission Control without showing private causes to another resident.

**P1 · Social consequences**

- [x] Remember first-hand attendance and waiting. Use prior experiences in later choices. Allow a resident to explain, decline or suggest different terms when they actually meet again. No automatic blame, friendship, apology or rebooking.
- [x] Preserve the previous agreement until both accept the same revision. Discard stale decisions. Keep an audit trail through reload and skip.

**P2 · Evidence and remaining work**

- [x] Compare unattended local runs against the Phase 2D season using the same start, seed and observer. Report attendance, final completion, cancellations, disruptions and misses independently. Recheck the first-day missed appointments without forcing them to recur.
- [x] Test delayed decisions, route conflicts, consent, privacy, recovery, the existing valley and maximum guest count. Rehearse deployment and rollback against an isolated copy.
- [x] Trace the Market Square encounter and indoor and dock delays, verify actual travel, observe voluntary revisions and complete two independently authorized 28-day hybrid trials. OpenAI ran live. Claude, Gemini and Ollama used offline tests pending credentials.
- [x] Ship confirmed provider checks, prompt and route comparison and restoration, memory review, scoped limits, operational alerts and focused accessibility checks. See [owner controls](docs/phase-2/local.md#owner-controls).
- [x] Run a 100-day local world, the million-entry 1× test, concurrent guest worlds, the burst, recovery and isolation checks.
- [ ] Record the full 30-minute 4× result and the final-build repeat of the 100-day observation. The [release record](docs/phase-2/commitments.md#release-evidence-at-handoff) distinguishes completed tests from interim readings.

**24 December 2026** · All 50 residents made decisions. The final 28-day local season recorded 404 verified meetings across 467 accepted commitments, eight revised outings and one miss. Two independent hybrid seasons produced 93 OpenAI conversations. All seven conversation-originated agreements led to verified meetings. The check and trials cost an estimated $0.527123405. [Read the evidence and limitations](docs/phase-2/commitments.md#follow-up-observations).

Broader visitor itineraries, indoor activities, group dialogue, additional errands and deeper tourist agency remain separate extensions.

**Beyond Phase 2.** Track expanded inventory and independent business services via MCP, multi-day favors and larger economic or household changes separately from these gates. See [scope](#13-scope-and-decisions-to-revisit) and the [feature roadmap](features.md).

[Pilot cast](#2-start-with-these-five-people) · [Provider settings](#4-make-every-person-portable-across-providers) · [Hybrid decisions](#5-hybrid-intelligence-and-scheduling) · [Shared plans](#8-shared-plans-that-actually-happen) · [Delivery sequence](#11-delivery-sequence) · [Acceptance tests](#12-verification-and-expansion-criteria) · [Ideas from features.md](#14-ideas-carried-over-from-featuresmd)

## Phase 2 design package

| Open | What to look for |
|---|---|
| [All 50 residents](docs/phase-2/residents.md) | Find someone by household or activation wave. Each person has a stable identity, authored goal, decision cue, example situation and verification check. |
| [Architecture and storage](docs/phase-2/architecture.md) · [Diagram](docs/phase-2/architecture.svg) | Trace the live simulation, private knowledge, prompt versions, provider calls, transactions, life history and backups. Review the database decision and capacity tests. |
| [Mission Control](docs/phase-2/mission-control.md) · [Valley overview](docs/phase-2/mission-control.png) · [Life record](docs/phase-2/life-record.png) | Explore the proposed owner console, follow a resident from first observation to today, verify a decision and change settings at the right scope. Both screens use illustrative activity. |
| [Launch and recovery](docs/phase-2/operations.md) | Prepare the deployment, rehearse save import, restore a backup, start safely, authorize model spending and check readiness at each wave. |

## 1. The experience we want

Open Agentara on a quiet afternoon. Kenji and Kofi meet at the Sports Hall. One suggests a training walk. Kofi has school the next morning, so they consider another time. Petra knows the trail and might join. The following day, the people who agreed actually turn up, walk together, respond to the weather and remember what happened. If you meet them later, each can tell you their own version.

This is an example of a possible day. **No named character is required to suggest a hike or say yes.** An invitation declined for a good reason is a successful decision. The engineering goal is to make a shared outing possible, observable and consequential.

The valley should still feel restful. Residents can be quiet, change their minds, keep things private or spend an afternoon alone. The visitor can watch without managing them.

### Decisions for the first release

| Decision | Direction |
|---|---|
| Intelligence | Hybrid. Local rules run ordinary life. A language model can handle conversation, ambiguity, negotiation and selected reflections. |
| Providers | Start with one connected provider and build the gateway so others fit in. Then support OpenAI, Anthropic Claude, Ollama Cloud and Google Gemini as first-class options, with one town default, an optional provider and model per person, and optional task overrides. |
| Communication | No phones. People talk face to face, write letters, pass word along and read the notice board. One shared service records all of it. Each person knows only what reached them. |
| Agency | Each person controls their own response. The simulation validates actions and records what actually happened. |
| Observation | Mission Control is a separate app for the owner. It shows everything, including private conversations, letters and memories. The valley itself reveals only what the visitor could see or was told. |
| Time | Keep the current pause-on-last-disconnect behavior by default. A night's sleep is lived through, never skipped. Offer bounded unattended operation after recovery and budget controls are tested. |
| Cost | No model calls until enabled. All autonomous and human-initiated calls pass through one metered scheduler. |
| Storage | Node.js owns the clock and keeps live motion in memory. PostgreSQL stores the Phase 2 world from the first run. Keep the legacy save independent. |

**Pilot exit test.** In a controlled run, residents initiate contact, disagree over timing, agree to a feasible version of a plan, meet, travel together, handle a disruption and recall the outcome after a restart. In a separate open-ended run, see whether they initiate meaningful interactions without being assigned a story. Track both results separately.

## 2. Start with these five people

The pilot uses the people already defined in [the resident roster](src/residents.js). Keep their biographies, relationships, homes, shifts and avatars. Introduce a stable ID for each person before storing any new records. The IDs below are proposed permanent keys.

| Resident | Existing life | What this person tests |
|---|---|---|
| Kenji Tanaka · `kenji-tanaka` | 29, sports coach. Wants to run the ridge in under an hour. Trains with Kofi. | Initiating an outing, balancing an ambition with another person's pace and keeping a commitment. |
| Kofi Mensah · `kofi-mensah` | 16, student. Wants to make the regional running team. Guarded and concise. | Independent choice, school hours, age-appropriate activities and the freedom to decline an adult's suggestion. |
| Petra Novak · `petra-novak` | 45, park ranger. Knows the high trails and values quiet mornings. | Distinguishing a work round from a personal outing, considering trail conditions and suggesting a safer route. |
| Mateo Silva · `mateo-silva` | 33, runs the Lakeside Café. Wants to roast his own beans. | Work interruptions, repeat customers, remembering an order and deciding which news is appropriate to share. |
| Mei Tanaka · `mei-tanaka` | 28, swim guide. Wants to swim the full length of the lake. Kenji's sister, and meets Petra at dawn. | Household ties, a friendship outside work, dawn meetings, and changing course when the weather does. |

In five-person mode, all 50 residents stay visible and follow their routines. The other 45 residents and the 12 recurring tourists retain existing behavior and visitor interaction. They can be seen, encountered and remembered. They do not gain autonomous language-model turns or silently accept commitments. Petra can remember what she taught Theo, but a plan requiring Theo's agreement must remain pending or be deferred.

**Why these five.** Mei connects the group. She is Kenji's sister and Petra's friend, and Kenji trains with Kofi, so four of the five already matter to each other. Mateo is the one they would all run into. Jonas and Samuel join together in the next wave, because their boat needs both of them.

The human visitor may join a conversation or accept an invitation explicitly. No agent or model speaks for the human. Keep one visitor identity and the existing avatar choices.

### Three stories to exercise the system

1. **A training walk.** Kenji and Kofi already train together. A proposed school-morning outing should encounter a real conflict. They can agree to a shorter after-school walk, propose another day or decline. Petra can offer guidance without joining.
2. **A familiar face at the café.** Mateo serves the visitor twice. A completed purchase and a stated preference are different evidence. He may remember a usual order, ask before ordering and recognize a correction. No automatic charge.
3. **A promise kept or missed.** Mei and Petra agree to meet by the lake at dawn. Something holds Petra up, and there is no phone. She can ask someone heading that way to pass on the word, arrive late, or not come at all. Mei's reaction depends on what she actually knew. A warning that reached her and an unexplained absence should have different consequences.

These scenarios cover existing ties, new relationships, private information, a human participant, a business transaction and a promise that cannot be corrected by phone.

## 3. Reuse the valley as the source of truth

[![Proposed architecture for the valley, Mission Control, the agent system and the town database](docs/phase-2/architecture.png)](docs/phase-2/architecture.svg)

See [what lives where](docs/phase-2/architecture.md#what-lives-where) for the storage, ownership and retention decisions. The arrows describe the proposed deployment.

| Existing component | Phase 2 integration |
|---|---|
| [Resident profiles](src/residents.js) and [tourists](src/tourists.js) | Seed identities and relationships. Map stable IDs to the existing simulation slots. Preserve the visitor slot, tourist offsets and wallet mapping. |
| [Simulation](server/simulation.mjs) | Keep the clock, shifts, sleep, events, destination selection and arrival logic. Add decision points, commitment checks and outcome events. |
| [Movement](server/movement.mjs), [map](src/map.js), [rooms](src/rooms.js) | Reuse route finding, door transitions, seats, proximity, collision checks and movement. The agent asks to reach a place or person. |
| [Hikes](src/hikes.js), [calendar](src/almanac.js), [crossing](src/crossing.js), [newer places](src/wonders.js) | Supply travel estimates, daylight limits, weather, events, ferry departures and cable car rides to feasibility checks. |
| [Leisure](server/leisure.mjs) and [tourist routines](server/tourists.mjs) | Reuse tested activity rules. Extend visitor-only actions to explicit actors individually, after validating the behavior for residents. |
| [Server](server/index.mjs) | Replace the single-provider planner timer and global chat lock with scheduling per actor and thread. Keep the 50 ms tick and existing motion stream. |
| [Dialogue](server/dialogue.mjs) | Extract persona assembly, local replies and provider-independent tasks. Route visitor chat and background reasoning through the same gateway. |
| [Store](server/store.mjs) | Use a dedicated PostgreSQL adapter for Phase 2 with transactional social checkpoints. Preserve wages, receipts, stock checks and in-process MCP purchases. Write ordinary PostgreSQL statements, so a later move to the native server changes the connection and not the code. |
| [Interface](src/main.jsx) and [3D scene](src/scene.js) | Keep the valley, controls and visitor camera. Add social cues only. Mission Control is a separate app with its own page and code. |

### One decision from start to finish

```text
A resident arrives, receives a message or approaches a deadline
    ↓
The server determines who can perceive the event
    ↓
Each eligible resident receives a private observation
    ↓
A local evaluator checks needs, duties, commitments and available actions
    ├─ routine choice → local decision
    └─ ambiguous choice → bounded context → selected provider → proposal
    ↓
Validate identity, evidence, permissions, current time and physical feasibility
    ↓
Execute through existing simulation commands or domain services
    ↓
Record outcome → notify eligible people → update memories and relationships
```

Use one asynchronous work queue inside the server for the pilot. Never await a provider in a simulation tick. The renderer may show someone listening or waiting while a request is pending. Everyone else continues their day. A slow response must never freeze walking, speech controls, weather or the town clock.

## 4. Make every person portable across providers

**A resident belongs to Agentara.** Identity, memory, relationships, calendar, ongoing conversations and goals live in the town database. A model receives the minimum context needed for the current task. Switching models must never require exporting a provider's conversation history.

### 4.1 Separate three choices

1. **Who is enabled?** A pilot allowlist controls which residents may generate autonomous decisions. A town-wide provider selection does not enroll the other residents.
2. **When should a model be used?** A local policy decides whether the situation merits a request. Local-only mode overrides model routing.
3. **Which model handles this task?** Resolve a configured connection and model for the person and task. Available tasks include visitor dialogue, resident dialogue, deliberation, negotiation and reflection.

### 4.2 Connections and routing

A connection has a display name, adapter, server-side credential reference, endpoint policy, available model IDs, capability settings, limits and optional pricing. Multiple connections to one provider are allowed. Model names and rates are configuration data, so a new model does not require changing a character or rebuilding the valley.

| Priority | Selection | Example |
|---|---|---|
| 1 | Person and task override | Petra uses a specific Gemini model for negotiation. |
| 2 | Person default | Petra uses an Anthropic Claude model for her other tasks. |
| 3 | Town task default | Residents inheriting town settings use an Ollama Cloud model for reflection. |
| 4 | Town default | All other model tasks use the selected OpenAI model. |
| 5 | No eligible route | Continue locally, defer, or signal unavailability according to task. |

An explicit **Local only** setting at town or person level blocks network inference for that scope. **Inherit** removes an override. A disabled or broken explicit connection is a failure, never implicit permission to send the task to another vendor.

#### Example mixed-provider pilot

| Person | Normal model route | Exception |
|---|---|---|
| Kenji | Inherit town default | Inherit town reflection route |
| Kofi | Ollama Cloud | Local reflection |
| Petra | Anthropic Claude | Gemini for negotiation |
| Mateo | Google Gemini | No exception |
| Mei | OpenAI | No exception |

These assignments demonstrate routing and carry no preference about model quality. A single-provider setup is equally valid. Choose one connection and model, leave all overrides empty and every enabled resident inherits it. **Apply to all** previews which overrides would be cleared and whether it affects task defaults. Changing the default alone preserves overrides.

### 4.3 Common model contract

| Input to the gateway | Result returned to the simulation |
|---|---|
| Request ID, actor ID, task, world revision, deadline and maximum output | Request ID, resolved route version, completion status, measured or estimated usage and latency |
| Persona, permitted observations, relevant memories, current conversation and options | Optional utterance, intended recipient, one proposed action with typed arguments, or an explicit decision to wait |
| Allowed action types, candidate IDs, response format and constraints | Validation result, normalized failure category and optional reference to supporting observations |

The server binds the actor, credentials and permissions. The model cannot select another identity, call arbitrary endpoints, directly update the database or invent approval. Store short factual decision summaries and evidence references for observers. Do not request or retain private model reasoning.

### 4.4 Provider adapters

Build a small gateway with one real adapter first, for whichever provider the owner chooses. Add the rest at stage 2.8, until there are independent adapters for **OpenAI, Anthropic Claude, Ollama Cloud and Google Gemini**. Also provide a deterministic fake adapter for tests and a local rules path requiring no connection. A future provider should need one adapter, a capability description and contract tests. Adding it should leave simulation, memory and conversation code unchanged.

- Each adapter handles its own credentials, message format, optional streaming, structured responses, usage reporting, timeouts, cancellation and errors. Remove the shared OpenAI-specific key prefix check from the common settings flow.
- Verify the selected provider and model's capabilities during implementation. Native tool calling, strict schemas, streaming and remote conversation state are optional. Keep a plain-text structured-response path with local schema validation.
- If a model produces valid speech but an invalid action, suppress any statement claiming the invalid action succeeded. Allow one bounded repair when useful, then degrade locally. Models that cannot reliably meet the action contract may still be selected for dialogue.
- Keep provider-specific options inside the adapter. Explicitly show unsupported tasks in Mission Control. Never silently replace the chosen model with a different one.
- Switching a route increments its version. Preserve the last committed turn, invalidate stale pending decisions, account for any billable work and use the new route on the next eligible turn.
- Failover across providers is opt-in per connection or person. Show which providers may receive context before enabling it. The default fallback is local behavior or a deferred decision.

### 4.5 Setting up models

**Mission Control → System → Intelligence** should let the owner add a connection, select a model, test it with synthetic text, see capabilities, choose a default, configure exceptions and disable inference immediately. Label potentially billable tests before running them.

Each resident's inspector shows their effective route by task, where the selection came from, last successful response and current fallback status. Show a preview such as “Petra · negotiation · Gemini · personal override” before applying changes.

**Mixed-provider conversations.** If Kenji speaks using OpenAI and Petra responds using Claude, the server delivers Kenji's spoken words to Petra. Her model receives those words and her own permitted context. Kenji's private notes, hidden observations and original model request stay out of Petra's prompt. Make this distinction visible in Mission Control. Restrict a sensitive thread or visitor conversation to approved providers when needed. If no permitted route exists, keep that turn local or defer it.

Store secrets only in server memory or server-side secret references. Persist non-secret selections separately. Never put tokens in browser storage, world snapshots, model prompts, event streams, database exports or logs. If credentials are missing after restart, preserve the selections and explain how to reconnect. Browser transcription and spoken playback remain separate from the text reasoning provider.

## 5. Hybrid intelligence and scheduling

### 5.1 What stays local

| Situation | Default behavior |
|---|---|
| Walking to work, attending school, sleeping, finding a seat, crossing a door | Use existing simulation rules. |
| Hunger, fatigue, social needs, weather response, spending limits | Update local state at meaningful intervals and choose from feasible options. |
| Seeing a familiar face, greeting someone or acknowledging a routine message | Use local context and brief varied responses, or remain silent. |
| A meaningful conversation, unusual invitation, ambiguous choice or conflict between goals | Request a model turn if enabled, useful and within budget. |
| Calculating a route, checking availability, reserving a place, spending money or changing trust | Validate and execute locally. |
| Recalling a known fact or due promise | Query the database directly. Use a model only if interpretation is needed. |
| A significant day with unresolved experiences | Consider a short reflection. A quiet day needs no call. |

At each decision point, remove impossible actions first. Check sleep, current activity, safety, obligations, travel time, capacity, money and age restrictions. Score what remains using urgency, goals, personality, social context, effort, recent repetition and a small amount of seeded variation. If one routine option clearly wins, take it locally.

Keep this order of precedence for execution. Immediate safety and physical constraints come first, then protected duties and accepted commitments, then discretionary plans and ordinary preferences. A conflict triggers communication or replanning. A model suggestion cannot silently displace school or a scheduled shift.

### 5.2 What triggers work

- A person arrives, sees a familiar person or receives a relevant message.
- A meaningful need crosses a threshold, a deadline approaches or a goal becomes feasible.
- A weather change, delayed arrival, missed ferry or unavailable resource threatens an existing plan.
- A visitor starts speaking. Give this priority over optional background work.
- The day begins or ends and the resident has unresolved matters.

Deduplicate events by cause and actor. Limit repeated greetings, invitations and conversations between the same people. Allow one active deliberation per person and one speaker at a time per conversation. Coalesce non-urgent updates while a person is occupied. A reply alone must not force another model call.

### 5.3 Initial operating limits

These are proposed pilot defaults for measurement, not forecasts of provider charges.

| Control | Starting value |
|---|---|
| Autonomous model use | Off until explicitly enabled |
| Background requests | Up to 60 attempts per simulated day across the five, including repairs and retries |
| Background fairness | Soft allowance of 12 per person per simulated day. Lend unused capacity only within the town cap. |
| Concurrency | Two background calls town-wide plus one reserved visitor slot, subject to connection limits |
| Ordinary autonomous conversation | Up to six generated turns total, then close or defer. Reopen only for a meaningful new event. |
| Deliberation context | Start with up to six retrieved memories, eight recent turns and a compact list of valid actions. Trim to the model's configured token budget. |
| Real-world spend | Owner-set rolling 24-hour maximum across every provider, plus optional per-connection and per-person limits |
| Modes | Local only, Economy, Balanced and Deep. Modes change trigger thresholds and context allowances. Hard limits always apply. |

At normal speed a full valley day takes about 48 real minutes. At 4× it takes about 12. A simulated-day cap alone cannot protect an unattended real-world budget. Reserve estimated maximum cost atomically before dispatch. Reconcile actual usage afterward, including failed or stale responses where applicable. Keep unresolved charges reserved until reconciled or explicitly reviewed.

Use configurable provider/model rates and units. Display estimated versus reported usage separately. Require a rate or explicit conservative ceiling for metered routes under a money cap. For fixed subscriptions, track requests, tokens and quota separately. Never interpret absent pricing as zero. Keep visitor calls outside the background count but inside the real-world spending limit.

If capacity runs out, ordinary life and confirmed plans continue locally. Defer optional reflections, avoid repeated retries and tell the visitor when open-ended dialogue is unavailable. A provider outage should affect only the people and tasks using it.

## 6. Communication and personal knowledge

**There are no phones in the valley.** News travels at walking speed, and that is part of its character. Someone who is late cannot say so, a letter waits on a doormat, and a rumor changes as it is retold.

Build a durable record of communication shared by residents, tourists when enabled and the human visitor. Store ordered turns, who was present and how each item reached each person. A conversation can reference a plan without becoming the authoritative calendar.

| Channel | Who can participate | Delivery |
|---|---|---|
| Nearby speech | People within speaking range in the same space | Recheck proximity for each spoken turn. Pause or end when someone leaves. |
| Letter or note | Anyone who can write and knows where the other person lives, works or will be | The sender carries it or gives it to someone going that way. It is left at a door, a workplace or a meeting point, and read when the recipient gets there. Record who carried it, and when it was left and read. |
| Group conversation | The people present | Everyone within hearing takes part. Someone who arrives later knows only what they are told. |
| Passing word on | Anyone, by asking a person to tell another | The messenger tells it when they next meet, in their own words, and may forget. Keep the original and the retelling as separate records. |
| Public notice | Anyone who actually reads the board on the square or the weekly Lake Letter | Record who has read it. A notice reaches people over days, not all at once. |

**What people can say or write** includes questions, invitations, acceptances, declines, counteroffers, reminders, promises, withdrawals and cancellations. Reserve trades, loans and transferable assets for a later transactional workflow. A message saying “I paid” is never evidence of payment.

### Conversation lifecycle

1. A resident notices someone. Check proximity, availability, shared interests, existing ties and recent interruptions. Either person may prefer silence.
2. Reserve attention briefly. Face the participants toward each other or leave them seated where appropriate. Avoid obstructing doors and paths.
3. Construct one speaker's view. Include what they heard and remember. Exclude the other person's private goals, letters and unobserved decisions.
4. Deliver one validated turn. The recipient independently decides to respond, act, defer or end the conversation.
5. Convert explicit, valid proposals into separate records. Never infer a confirmed appointment from polite wording alone.
6. Close the encounter, release attention and record the experience for each eligible participant. Resume work, walking or leisure.

Deliveries have unique IDs. Reconnects, duplicate responses and server restarts must not replay a turn or create duplicate plans. If two residents approach each other simultaneously, merge the attempts into one encounter.

### How long talking takes

A model may need several seconds to answer. At 1× a five-second wait is two and a half town minutes. At 4× it is ten. Without a rule, six turns at 4× would cost two people an hour of their day.

- Give a chance meeting up to 20 town minutes, and a planned talk up to 45. When the time is used up, people say goodbye with a local line and can pick it up next time.
- Allow up to six generated turns at 1×, three at 2× and two at 4×. A conversation the visitor takes part in holds the clock at 1×.
- A work shift, school, the ferry and an agreed meeting always end a chat in time to get there.
- While an answer is pending, people pause, look at the view or nod. If it is too late to be useful, drop it and still count its cost.

### Who knows what

Separate **world facts**, **personal observations** and **reported claims**. Mei can know that Mateo *said* the trail was closed without knowing whether it is closed. Preserve the source and confidence. Private conversations and letters never leak through the public feed, summaries or another character's prompt.

Residents can know public geography and their familiar places. They cannot query every person's live coordinates or calendar. They can ask around for someone, remember when they last saw them, go and look for them, or propose a meeting time in person or by letter. Overhearing can be added later with explicit distance, audibility and audience rules.

## 7. Memory, personality and relationships

### 7.1 A resident's record

- **Stable identity** includes the existing biography, voice, household, background and authored ties. Add a few behaviorally meaningful traits such as sociability, reliability, curiosity and willingness to take risks.
- **Changing state** includes energy, hunger, social satisfaction, stress, current activity and availability. Update through time and events. Use the current wallet as the sole money balance.
- **Goals** have a horizon, priority, milestones, prerequisites, evidence of progress and next review time. A long-term ambition can influence today's choices even if the valley cannot yet support the final outcome.
- **Current intention** contains one concise, observable objective, its deadline and the next feasible step. Clear or revise it when circumstances change.

Start with one existing long-term goal per pilot resident, one short-term objective and a small number of needs. Verify that each affects behavior before adding more variables.

### 7.2 Memory lifecycle

| Memory | Example | Storage and retrieval |
|---|---|---|
| Working | “I am discussing tomorrow with Petra.” | Current encounter and recent turns. Expire when the interaction ends. |
| Episodic | “We turned back at Silver Falls in heavy rain.” | Timestamp, place, witnesses, outcome and personal significance. |
| Factual and spatial | “The visitor prefers tea.” | Source, confidence, date learned and corrections. Distinguish preference from a single purchase. |
| Social | “Petra sent word that she would be late.” | Person-specific evidence used to update the relationship. |
| Prospective | “Meet at the trailhead at four.” | Read from active commitments and reminders. Never depend on summary recall. |
| Reflective | “Afternoons work better for training with Kofi.” | Short conclusions linked to supporting memories. Revise when contradicted. |

Start with indexed retrieval by actor, people, topic, place, recency, importance and open commitments. Apply visibility filters before ranking. Include contrary evidence when a fact is disputed. Defer embeddings until retrieval tests demonstrate a need. Conversation and memory portability must not depend on a particular embedding vendor.

At bedtime or when records grow beyond a threshold, compact low-value repetitions into a daily summary. Merge older summaries weekly. Pin important events, unresolved promises, corrections and relationship milestones. Keep the evidence references. A failed summary leaves original records intact. Provide retention and delete controls for visitor conversations, including derived notes and summaries. Keep operational receipts separate.

### 7.3 Relationships develop in both directions

Preserve authored family and friend ties. Add a directional record for each meaningful pair with familiarity, trust, affection, respect, perceived reliability and tension. Each dimension has a bounded range and an evidence history. A resident can like somebody they do not trust.

Apply changes from verified events and the person's own observations. Count one completed encounter once. Cap repeated low-value gains, let temporary tension settle over time and require sustained evidence for major relationship changes. A model may suggest an interpretation. The local rules decide whether any score changes.

Examples include a kept promise increasing reliability, a timely apology limiting tension, and a shared outing increasing familiarity. A canceled outing due to weather does not automatically penalize anyone. Feed the resulting relationship back into future invitations, willingness to help and conversational tone.

The five-person pilot focuses on friendship, family, mentoring, cooperation and disagreement. Later adult relationships require mutual interest, age and family checks, and respect for refusal. Keep all interactions involving Kofi and other minors age-appropriate. Do not derive romantic interest from a high friendship score.

## 8. Shared plans that actually happen

A shared plan belongs to the group. Each participant owns their response and calendar reservation. A personal destination suggestion in the current `p.plan` field cannot represent a group agreement.

### 8.1 Plan record

Record the organizer, purpose, current revision, participants and roles, required attendees or minimum group size, meeting point, route, departure window, expected return, preparation time, resources, response deadline, late-arrival policy, alternate route and cancellation conditions. Use absolute simulated minutes so a plan survives midnight and restart.

**Lifecycle** · Proposed → Inviting → Negotiating → Confirmed → Preparing → Meeting → Underway → Completed. A plan can also be declined, expire, be canceled or enter replanning. Record each transition and who caused it.

### 8.2 Agreement rules

- Check actual work and school schedules, prior commitments, travel to and from the activity, sleep, current location, pace, capacity and restrictions. Future weather is a forecast or an uncertainty, never privileged knowledge of the future.
- Each invitation references one plan revision. Counteroffers create a new revision. Changes to time, destination, required cost or activity require fresh consent from affected participants.
- Put tentative holds on accepted windows with an expiry. Confirm required participants and convert holds to reservations in one transaction. Serialize conflicting acceptances so no one is double-booked.
- Silence is not consent. A plan can proceed without an optional member only when its agreed conditions allow it. Notify everyone of changes.
- The visitor accepts, declines or counters through an explicit control. A casual “sounds nice” in a chat may open a confirmation card.
- Allow independent withdrawal. Release calendar holds, seats and other resources on cancellation or expiry. Financial refunds require an actual transaction policy.

### 8.3 Execution in the valley

| Stage | What the server does | What the observer sees |
|---|---|---|
| Preparation | Work backward from the meeting time, including travel and a buffer. Recheck availability and conditions. | A resident finishes an activity and sets out early. |
| Rendezvous | Route each person independently to a free spot near the meeting point. Verify physical arrival. | Early arrivals wait or talk. Someone who is late cannot tell them, unless word was sent ahead. |
| Departure | Check attendance, agreed grace period, capacity and return deadline. | The group starts, postpones or leaves a note at the meeting point. |
| Travel | Route members through shared waypoints at a pace suitable for the slowest member. Regroup at junctions and preserve collision spacing. | People walk together, spread out on narrow sections and wait at checkpoints. |
| Disruption | Re-evaluate remaining daylight, weather, fatigue, blocked routes and withdrawals. Apply a safe return immediately if needed. | The group rests, shortens the route, seeks shelter or turns back. |
| Completion | Verify actual milestones, release resources, record each person's outcome and next destination. | Participants return to their own lives and remember their experience. |

Use existing [hiking rules](src/hikes.js) plus a group estimate covering **every leg** and each participant's journey home. The current feasibility helper only applies its detailed checks to selected high destinations. Short walks still need calendar and travel checks.

**Weekends come first.** Today the students have school all seven days, and there is not enough daylight after school for the summit. Kofi can never make the climb he trains for. Close the school on Saturday and Sunday for pupils and teachers.

Kenji and Petra already share the same rotating day off, one day in four. It falls on a weekend twice in 28 days, once on a Saturday and once on a Sunday. To reach the summit and return before dark, Kenji and Kofi must leave home before about ten in the morning. A summit walk for the three of them is therefore rare and has to be agreed well ahead, which makes it a good test. A shorter training walk suits an ordinary weekday after school. Recalculate against current schedules instead of hard-coding either result.

**The cable car changes the mountain.** Residents cannot ride it yet. Once they can, include it in journey times in both directions. It makes Heron Hut reachable after work and offers a safe way down in bad weather. A ride up is not a climb: it earns no trail stamps, and someone training for the ridge may refuse it.

**More places to go together.** The hot spring, balloon, tent, sailboat, stargazing and library books are visitor-only today. Open them to residents one at a time, each with its own limits on places, weather and time of day. Start with the cable car and the hot spring.

If the group reaches Heron Hut and turns back, the outing can be completed with a partial route. Nobody earns a summit memory or stamp without reaching the summit.

## 9. Persistence, actions and recovery

### 9.1 Proposed records

| Records | Ownership and invariants |
|---|---|
| Agent identities, state, goals and milestones | Stable ID and world ID. Link to existing simulation slots through an explicit registry. |
| Connections, routing policies and usage reservations | Non-secret settings, resolved route versions, usage, estimates and budget windows. |
| World events and observations | Event ID, cause, simulated time, audience and separately recorded perceptions. |
| Conversations, letters, passed word, notices and deliveries | Ordered turns, who was present, who carried what, and one delivery per recipient. |
| Memories, facts, summaries and evidence | Owner, source, importance, corrections and retention policy. |
| Relationships and relationship changes | Directed pair, dimension changes and a unique source event per change. |
| Plans, revisions, participants, calendar holds and milestones | Revision-scoped consent, conflict checks, expiry and physical completion evidence. |
| Pending decisions and action receipts | Actor, idempotency key, world revision, expiry, status and outcome. |
| Existing town, wallets, stock, sales, purchases, wages and chats | Leave these tables as they are. Preserve record identities and balances on any later move. Reference existing receipts from social events. |

Phase 2 starts in its own PostgreSQL world. For a future import of an existing save, follow the [save import and recovery procedure](docs/phase-2/operations.md). Preserve the current lakeside save, visitor history, tourist identities, existing notes, logs, encounters and wallet balances. Convert encounter counts into familiarity evidence only. Do not invent a shared history from a number. Test migration on a copy, verify counts and balances, and keep a restorable pre-migration backup.

### 9.2 Action boundary and MCP

Start with a small, typed action catalog. Each action has an actor, target, preconditions, cost if any, expiry, receipt and visible failure reason.

| Capability | Pilot examples |
|---|---|
| Observe | Inspect surroundings, recall a known fact, estimate a journey, check one's own calendar. |
| Communicate | Speak, ask a question, write a letter, ask someone to pass on word, invite, decline, counter or cancel. |
| Organize | Propose a plan, place a hold, confirm the agreed revision, signal arrival or withdraw. |
| Act | Walk to a place, wait, use an available seat, start a supported activity or return home. |
| Spend | Buy an existing item or use a valid pass through the existing MCP services. |

Keep domain validation in one place for local decisions, model proposals and visitor requests. Bind the buyer or sender on the server. Restrict actions to known IDs and the actor's permissions. Treat conversations, recalled notes and external provider output as untrusted data. Only existing services can change stock or money. Unsupported actions, including building a new boat or reserving an unimplemented restaurant table, stay aspirations until their mechanics exist.

### 9.3 Time, concurrency and failure

- **Two clocks.** Use simulated time for schedules, memories and deadlines. Use real time for network timeouts, concurrency, rate limits and rolling spend.
- **Stale answers.** Before applying a reply, check that the actor, conversation, plan revision, route version, location and allowed actions are still relevant. Discard obsolete proposals. Preserve usage accounting.
- **Atomic outcomes.** Commit durable social changes and their follow-up events together. Use a durable outbox for effects that cross into the live simulation. Apply each effect once using its receipt ID, then reconcile on restart.
- **Restart.** Reload calendars and unfinished plans, reconcile current arrivals, expire outdated holds and recover pending work without duplicating purchases or speech. Never replay all missed model calls.
- **Sleeping.** Today, sleeping until morning uses `leap`, which moves the clock and places everyone afresh. Evening plans would be lost every time the visitor goes to bed, in the cabin or in the tent. Run the hours in between at high speed instead, with local rules and no model calls. In a trial with the current simulation, a night from 22:00 to 07:00 took under one second. People keep their evening plans, walk home and remember it. Conversations that need a model wait until morning.
- **Longer jumps.** Skipping ahead to an event uses the same method when it is up to a day away. For anything longer, warn before skipping a confirmed outing, mark missed events accurately, and never manufacture experiences or blame people for the jump.
- **Pause.** Stop background dispatch on pause.
- **Repeatable runs.** Residents' choices currently use plain `Math.random` in more than 20 places. Replace it with one seeded generator whose state is saved with the town. The same seed, commands and recorded model answers must then give the same day.
- **Unattended operation.** Keep it off by default. Later allow an explicit maximum runtime, end time and real-world budget. Stop on the configured boundary, save and provide a return summary. Avoid hidden catch-up charges while the server was stopped.
- **Disable Phase 2.** Stop new inference immediately, clear transient attention locks and preserve durable records. Existing local routines continue. On re-enable, reconcile expired commitments before scheduling more work.

## 10. The visitor and Mission Control

These are two separate places. In the valley you are a visitor. In Mission Control you are the owner, and you see everything.

### In the valley

Keep it quiet. Add only what a person standing there would notice: short speech bubbles nearby, people facing one another as they talk, someone waiting at a meeting point, a letter on a doormat. The People card keeps today's public facts. Settings keeps one switch to turn agents off, and a link that opens Mission Control.

### Mission Control, a separate app

![Mission Control concept showing the valley, all 50 residents and Petra's selected profile](docs/phase-2/mission-control.png)

Mission Control is where you watch the society and learn from it. It has its own page, its own code and its own address, served by the same Node process. It opens in its own window, so it can sit beside the valley or on a second screen. It works without the 3D valley being open, and nothing in it slows the valley down. It can be packaged as a desktop app later without changing how it works.

**Nothing is hidden from the owner.** Every conversation, letter, passed word, memory, goal, plan, relationship and purchase can be opened, for every resident, including the ones marked private. The two exceptions are passwords and keys, which are never shown, and a model's hidden reasoning, which is never stored. Residents do not know they are observed. Nothing you read there enters their memory, or what your visitor character is supposed to know.

Open [Petra's life record](docs/phase-2/life-record.png) to see how you could trace a shared outing back to a conversation. The [interaction specification](docs/phase-2/mission-control.md) covers the map, timelines, configuration, authority and failure states.

| Workspace | What it answers |
|---|---|
| Valley | Where is everyone, what are they doing, and what just changed? |
| Residents | Who is this person? Open their whole life: goals, needs, memories, letters, conversations, money and plans. |
| Conversations | Read any exchange live or later, see who was present, and follow what each of them did with it. |
| Network | How do people feel about each other, in both directions, and which event changed that? How did a piece of news travel? |
| Plans | Who agreed to what, what was changed, who came and how it ended. |
| Learn | What happened today, why, and how does this week differ from the last? Daily digest, cause and effect, comparisons, your own notes, and export. |
| System | Which decisions were local and which used a model, what they cost, and whether everything is healthy. Providers, limits and prompts are set here. |

Mission Control grows with every stage below, so there is something to observe from the first conversation onward.

**Keep the two apart in the code as well.** The shared valley uses a server-filtered feed. Visitor chat history is scoped to the visiting browser. Keep the full life records behind Mission Control's separate session and test both feeds whenever either schema changes.

## 11. Delivery sequence

Each stage should be independently switchable and testable in a separate valley save. Keep all unlisted characters on the existing simulation throughout the pilot.

The order puts a complete small story first. Everything after stage 2.1 widens something that already works.

| Stage | Build in this order | What Mission Control gains | Evidence to move forward |
|---|---|---|---|
| **2.0 · Protect the valley** | Copy the save and capture baseline behavior. Add stable IDs for all 50, new tables, feature switches, an event log and seeded randomness. Close the school at weekends. Live through the night instead of jumping. | The separate app, with a map, all 50 names and the live event log. Read-only. | Existing saves reopen with the same people, visitor, balances and history. The same seed gives the same day. Disabled mode makes no AI calls. |
| **2.1 · The first story** | Kenji and Kofi only. A scripted stand-in for the model first, then one real provider with a spending limit. The simplest version of talking, one agreement, one walk and one memory. | The conversation as it happens, the plan it led to, what each of them remembers, its cost and the spending limit. | See [the first end-to-end demonstration](#first-end-to-end-demonstration). |
| **2.2 · Individual minds** | Enable all five. Needs, goals, local candidate selection, observations, bounded work queue, attention and interruption rules. | Each person's goals, needs and reasons for a choice, including what they decided against. | All five maintain distinct daily routines. Work, school, safety and sleep survive slow responses and provider outages. |
| **2.3 · Conversations and letters** | Nearby speech with time limits, then letters, passing word on and the notice board. Per-person knowledge. | Every conversation and letter, who carried it, who knows what, and how news travels. | Two residents initiate and finish a conversation without the visitor. A letter arrives later than speech. A third person cannot recall a private exchange. |
| **2.4 · Lasting consequences** | Memory retrieval, corrections, daily summaries, directed relationships with evidence, including each person's relationship with the visitor. | Life records and the relationship network, with the event behind every change. | A later decision changes because of a real prior experience. Restart preserves that effect. |
| **2.5 · Agreement** | Calendar availability, structured invitations, revision handling, holds, counteroffers, human responses and cancellation. | The Plans workspace, from proposal to outcome. | A school conflict prompts a decline or counteroffer. Concurrent invitations cannot double-book anybody. |
| **2.6 · Shared execution** | A short café meeting, then a multi-stop hike, regrouping, weather interruption and safe return. The cable car and hot spring for residents. | Attendance, the route actually walked, and why it differed from the plan. | The group physically meets, travels and records the outcome. Neither timing nor success is inferred solely from dialogue. |
| **2.7 · Small favors** | Things you can carry and hand over. Take a letter up to the hut, carry bread to Arthur, find the lost goat. | Who asked, who helped, and what came of it. | A favor is remembered by the person it was done for, and changes how they greet you. |
| **2.8 · Any model, whole picture** | The other provider adapters, routes per person and per task, switching in mid-conversation. Optional bounded unattended operation. | History, comparisons, digests, export, prompt editing and provider settings. Mission Control is complete. | Five residents can use mixed routes. Changing one affects nobody else. The owner can reconstruct a day, see why a plan changed, stop spending and restore a save. |
| **2.9 · Expand deliberately** | Five → ten → 25 → 50 residents. Then the tourists. Stress test PostgreSQL at each population size. | Filters, groups and speed for 50 full lives. | Each cohort passes the same integrity, performance, privacy and cost checks before the next is enabled. |

### First end-to-end demonstration

This is stage 2.1, and the first thing to build after protecting the save. Kenji and Kofi meet, discuss a walk, resolve a timing conflict, walk together and recall it the next day. You watch it from Mission Control while it happens, and can also stand on the trail and see them pass.

Use the scripted stand-in first, so every step can be tested without cost, then one real provider. Keep it small on purpose: two people, one agreement at a time, the lookout as the only destination, and a handful of memories each. Petra, Mateo and Mei stay on their ordinary routines until stage 2.2.

Stop here and look at it together. If watching the two of them is not interesting yet, improve that before adding people or features.

## 12. Verification and expansion criteria

### Required automated checks

| Area | Test |
|---|---|
| Existing valley | Retain the current movement, crossing, household, weather, leisure, visitor, transaction and persistence tests. Add a pilot-disabled regression run. |
| Routing | Verify inheritance, task overrides, individual overrides, explicit local mode, disabled connections, missing credentials, hot switching and opt-in failover. |
| Provider parity | Give each adapter the same synthetic task fixtures. Check normalized outcomes, malformed responses, rate limits, timeout, cancellation and usage handling. Use live provider smoke tests only when explicitly enabled and budgeted. |
| Knowledge | Verify same-room speech, unread letters, word that was passed on or forgotten, hearsay, source correction and redaction from visitor streams. |
| Memory | Recall a promise after compaction and restart. Correct a mistaken preference. Ensure the correction survives the next summary. |
| Relationships | A duplicate event changes trust once. A friendship can be asymmetric. A weather cancellation carries no automatic penalty. |
| Plans | Exercise conflicting invitations, stale acceptances, optional attendees, late arrivals, withdrawal, route changes, missed meetings and restart during an outing. |
| Physical reality | No teleporting, shared seat, movement through walls, false summit claim, impossible route or charge away from a valid counter. |
| Economics | Failed purchases leave stock and wallet unchanged. Retries produce one receipt. No action spends another person's money. |
| Resilience | Run with no providers, one provider offline, delayed responses, exhausted budget, 4× speed, pause, a night's sleep, a skipped day, disconnect and restart. |

### How to judge whether the society feels alive

Run a **seven-day pilot** using several recorded random seeds. Separate controlled tests with supplied decisions from open-ended observation with no prescribed meetings. Compare local-only and hybrid runs under comparable conditions. Record model choices, route changes and cost limits for each run.

- Review one day from each pilot resident's perspective. Can the observer explain what they wanted, what interrupted them and what changed afterward?
- Track who starts conversations, who declines, who speaks repeatedly and who is overlooked. Check for repeated greetings, runaway exchanges and one resident monopolizing the budget.
- Track proposals, revisions, kept promises, missed commitments and justified cancellations. Sample the actual event history behind the numbers.
- Check whether a remembered experience affects a later choice. Look for differences between relationships that develop and relationships that remain casual.
- Measure tick latency against the existing 50 ms interval, queue age, stale replies, model calls per person, usage by provider and cost per simulated and real day.
- Treat unauthorized disclosure, duplicate charges, double-bookings, fabricated completion and budget overruns as release blockers. If autonomy is dull, tune opportunities and decision rules before raising call limits.

### Rollout after the pilot

Use the [enrollment manifest](docs/phase-2/residents.md#enrollment-manifest) for exact membership and the [launch checklist](docs/phase-2/operations.md) for promotion criteria. Moving to the next wave changes autonomy eligibility. It leaves personal identity, history, model overrides and spending limits intact.

**Ten residents.** Add connected people who make existing relationships actionable. Suggested next five are Jonas Keller, Samuel Okafor, Anna Keller, Kwame Mensah and Camila Silva. This brings in the boat project with both of its builders, household obligations, Kofi's family and the café owner's household.

**Twenty-five residents.** Include a broader mix of ages, occupations and social circles. Exercise family talk at home, shop interactions, competing invitations, quieter residents and public events.

**Fifty residents.** Run for a full 28-day seasonal cycle with bounded inference. Review fairness, repeated interactions, memory growth, database size, failure recovery and owner-defined spending limits. Keep the overall ceiling fixed until the owner changes it. The pilot's 60 requests a day would be about one per person here, so decide the new limit from measured costs before this step.

**Tourists.** Add the six ferry parties using the same identity and communication system. Respect departure times, overnight stays and what a visitor could know. Test a tourist asking a resident for advice, revising a trip and remembering it on their next visit.

## 13. Scope and decisions to revisit

The first release includes local autonomy, one model provider growing to four, Mission Control as its own app, conversation, basic persistent memory, evolving relationships, shared plans, physical follow-through and enough observation to explain outcomes.

Defer automated trading, full business management, autonomous construction, deeper household changes, favors that run for many days, romantic storylines, phones and any service beyond the database until the basic social loop is dependable. Keep [the feature roadmap](features.md) as the place for wider valley ideas.

Select exact model IDs, credentials, price assumptions and a real-world spending ceiling when configuring a deployment. Decide visitor transcript retention and unattended runtime before enabling those options. None is required for local development with the fake adapter.

**Definition of done for the five.** You can follow one person through the valley, witness a conversation they initiated, see a mutual decision change their calendar, watch them carry it out or renegotiate it, return later and hear a grounded recollection. You can then change the model behind that person without changing who they are.

## 14. Ideas carried over from features.md

[features.md](features.md) stays the place to add new ideas. This section gives each Phase 2 idea already written there a stage in this plan, so none is lost. Nothing here has been started.

### What we want

| Wish | Where the plan covers it |
|---|---|
| A common platform where agents communicate | [Section 6](#6-communication-and-personal-knowledge), stage 2.3 |
| Separate personas, each with their own character, voice, memory and goals | [Section 7](#7-memory-personality-and-relationships), stages 2.2 and 2.4 |
| Agents that plan their own time, such as two of them hiking to the summit | [Section 8](#8-shared-plans-that-actually-happen), stages 2.5 and 2.6 |

### Neighbors, favors and the cabin

| Idea | Proposed stage | What it still needs |
|---|---|---|
| **Neighbors who remember you.** People greet you by how well they know you. | 2.4 | A relationship record between the visitor and each resident, like the ones residents have with each other. |
| Kwame saves you a seat by the fire. | 2.9, once Kwame is enrolled | A way to hold a campfire seat for someone, with an expiry. |
| Someone leaves honey cake at your cabin after you have helped them. | After small favors | A gift that is really paid for or baked, placed on the porch, and found later. |
| **Small favors.** Carry bread to Arthur, find a lost goat, take a letter up to Heron Hut. No timers and no scores. | 2.7 | Items you can carry and hand over. Letters already travel this way from stage 2.3, so that favor comes first. |
| **Make the cabin yours.** A rocking chair, a stove to light, a garden that grows with the seasons, a shelf for things you find. | Can be built any time, without agents | Only the second half, neighbors noticing and remembering, depends on stage 2.4. |

### Scenarios to use as tests

| Scenario | From | Proposed stage | Passes when |
|---|---|---|---|
| Agents plan a hike and go | You | 2.6 | The group agrees, meets, walks and remembers it. Tourists join after the residents are stable. |
| Word of the campfire spreads and more people turn up than usual | Suggested | 2.3 | Every extra guest can be traced to someone who told them. |
| A tourist asks a resident for advice and changes their plans | Suggested | 2.9, with the tourists | The new plan refers to the advice, and still catches the ferry. |
| Finn hears that someone landed Gustav and comes to ask you about it | Suggested | 2.9, once Finn is enrolled | The news reached Finn through a real conversation. A fish you did not catch never becomes a rumor. |
| You promise someone a boat ride, and the next day they remind you | Suggested | 2.5 | The promise survives a night's sleep and a restart. |

### Questions that were open

| Question in features.md | Answer in this plan | Still yours to decide |
|---|---|---|
| Messages only, or also invitations, promises and trades? | Speech, letters, invitations and promises. Trades later. | |
| Can agents talk to anyone at any time? | No, and there are no phones. People talk when they are near each other. Otherwise they write a letter, pass on word or put up a notice. | |
| What does each agent remember, and for how long? | Six kinds of memory, with daily and weekly summaries. | How long your own conversations are kept. |
| What can you see of their conversations? | Everything, in Mission Control. In the valley, only what you could overhear or were told. | |
| Which model, and what may a day cost? | One provider at first, then any of four, with a spending limit you set. | The first model and the limit. |

Encounters with dangerous animals belong to Phase 1 and stay in [features.md](features.md).
