# Phase 2E · Commitment and social intelligence

## What changed

A resident could accept a walk, choose a distant outing, and stay on that route until it ended. By the time the appointment took priority the meeting window could already be closed. The local invitation path could also pick a time that worked for one person during the other person's shift.

- Both calendars must fit the proposed time, including travel. A resident can decline. A replacement proposed in conversation takes effect only after the other person accepts the same revision. Replies arriving after the underlying agreement changed cannot overwrite it.
- Pair and group plans share travel estimates, detour checks and departure records. A resident can set off earlier or change course from their actual position. Existing work, school, rest, weather and visitor restrictions still apply.
- Scheduling, seeing each other and finishing a trip are separate events. The owner can follow an individual journey in [Mission Control → Plans](local.md#commitment-and-social-intelligence). Only an observed meeting counts as attendance.
- A resident who waited remembers their own experience. Someone who ran late can leave extra time in future. A later conversation can draw on that history. There is no automatic blame, apology, follow-up invitation or new model job.

## A first-day example

An independent replay of seed 4267 started at 09:42. Kofi Mensah and Filip Novak agreed at 13:08 to meet at the football pitch at 15:30. In the old replay, a trip toward Silver Falls took Kofi away from the appointment. Their meeting expired. In the revised replay Filip arrived at 15:13 and Kofi at 15:22. The first eligible observation of the pair together was at 15:25. They finished their walk at Market Square at 16:38.

The old first 24 hours contained five missed pair meetings. The revised 24 hours had zero and 13 completed pair walks. Six confirmed plans and a walk were still open. The residents made their own choices, so the two sets of appointments can differ.

## Independent observations

Each run used a fresh temporary PostgreSQL schema with all 50 residents, one-minute steps, ordinary weather and a midpoint save and reload. No visitor commands, named partners, forced routes, preset dialogue or changes to the permanent valley. The local decision engine made all choices with provider access disabled. These runs cost $0 in inference. The [Phase 2D baseline](validation.md) used the same season seed, start time and duration.

| Build | Seed | Days | Proposed | Declined | Accepted | Attended | Kept | Interrupted | Cancelled | Missed | Open |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 2D | 4267 | 28 | 569 | 125 | 443 | — | 197 | — | 69 | 160 | — |
| 2E | 4267 | 28 | 616 | 140 | 476 | 389 | 362 | 27 | 72 | 7 | 8 |
| 2E | 4096 | 7 | 158 | 37 | 121 | 95 | 87 | 8 | 14 | 6 | 6 |
| 2E | 7793 | 7 | 168 | 37 | 131 | 105 | 96 | 9 | 18 | 0 | 8 |

The observer samples distinct plan IDs once a minute. Kept uses the same final status definition in both builds, either met or completed. All 362 kept plans in the new season were completed outings, including six group trips. Attendance overlaps other columns. All 27 interrupted walks had already met. Dashes indicate unavailable baseline breakdowns. The two seasons diverged after individual decisions changed.

Among accepted plans, the share kept rose from 44.5% to 76.1% and misses fell from 36.1% to 1.5%. In the new season 81.7% met. Weather accounted for all 72 cancellations. Six misses had one person still travelling at expiry. In the seventh both people reached Market Square but no pair encounter was verified. The arrival records alone cannot explain the failed check. Keep this case open for closer observation.

The repeat season recorded 15,474 decisions across all 50 residents, 50 plans with a change of course, four seasons and 3,286 wet minutes. Database growth was 26.7 MiB. Accelerated one-minute steps had a p95 of 18.31 ms, with 233 of 40,320 over 50 ms. No spontaneous revisions were observed in these three local runs.

## Validation and limits

- The first scheduling pass exposed three conflicts between the same pair's calendars in one season. The final pass rechecks both people before accepting. A separate regression test isolates that conflict. Controlled tests also cover a change of route across reload, a late traveler, private recollections, mutual revision and delayed replies.
- All 237 tests passed. PostgreSQL, repeat legacy import, recovery of 23 tables including a pending purchase, and isolation of the permanent valley plus ten guest valleys passed separately. A short local sample with one stream per world had a worst per-world p95 of 1.15 ms and 9 of 3,300 callbacks over 50 ms. The maximum was 63.90 ms.
- Browser checks used an isolated save with spending disabled. The owner expanded a completed walk, checked individual arrival and wait times and filtered the calendar on a narrow screen.
- GCP rehearsal used an isolated PostgreSQL copy with external networking disabled. The previous build, candidate, rollback and reopened candidate matched the paused baseline.
- The season measures local behavior. Live negotiation frequency and the effect of provider latency need independent hybrid trials with separate spending approval. A 100-day capacity run and longer concurrent visitor tests remain open.

## Reproduction

With [local Docker PostgreSQL](local.md) running, use the commands below. Each local rerun replaces the files for its seed and duration in the ignored `.pilot/observations-2e/` directory. The summary contains aggregate outcomes, the plans file contains individual journeys, and the review file contains first-day pilot events. Keep private evidence out of Git.

```sh
node tools/observe.mjs local 50 4267 28
node tools/observe.mjs local 50 4096 7
node tools/observe.mjs local 50 7793 7
PHASE2_LOAD=1 npm run test:sessions
```
