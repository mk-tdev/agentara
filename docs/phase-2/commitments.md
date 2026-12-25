# Phase 2E · Commitment and social intelligence

[Follow-up observations](#follow-up-observations) · [Capacity and recovery](#capacity-and-recovery) · [Operator controls](local.md#owner-controls)

## What changed

A resident could accept a walk, choose a distant outing, and stay on that route until it ended. By the time the appointment took priority the meeting window could already be closed. The local invitation path could also pick a time that worked for one person during the other person's shift.

- Both calendars must fit the proposed time, including travel. A resident can decline. A replacement proposed in conversation takes effect only after the other person accepts the same revision. Replies arriving after the underlying agreement changed cannot overwrite it.
- Pair and group plans share travel estimates, detour checks and departure records. A resident can set off earlier or change course from their actual position. Existing work, school, rest, weather and visitor restrictions still apply.
- Scheduling, seeing each other and finishing a trip are separate events. The owner can follow an individual journey in [Mission Control → Workshop → Plans](local.md#commitment-and-social-intelligence). Only an observed meeting counts as attendance.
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

Among accepted plans, the share kept rose from 44.5% to 76.1% and misses fell from 36.1% to 1.5%. In the new season 81.7% met. Weather accounted for all 72 cancellations. Six misses had one person still travelling at expiry. In the seventh both people reached Market Square but no pair encounter was verified. The arrival records alone cannot explain the failed check. The follow-up below traced the two positions and tested the approach.

The repeat season recorded 15,474 decisions across all 50 residents, 50 plans with a change of course, four seasons and 3,286 wet minutes. Database growth was 26.7 MiB. Accelerated one-minute steps had a p95 of 18.31 ms, with 233 of 40,320 over 50 ms. No spontaneous revisions were observed in these three local runs.

## Validation and limits

- The first scheduling pass exposed three conflicts between the same pair's calendars in one season. The final pass rechecks both people before accepting. A separate regression test isolates that conflict. Controlled tests also cover a change of route across reload, a late traveler, private recollections, mutual revision and delayed replies.
- All 237 tests passed. PostgreSQL, repeat legacy import, recovery of 23 tables including a pending purchase, and isolation of the permanent valley plus ten guest valleys passed separately. A short local sample with one stream per world had a worst per-world p95 of 1.15 ms and 9 of 3,300 callbacks over 50 ms. The maximum was 63.90 ms.
- Browser checks used an isolated save with spending disabled. The owner expanded a completed walk, checked individual arrival and wait times and filtered the calendar on a narrow screen.
- GCP rehearsal used an isolated PostgreSQL copy with external networking disabled. The previous build, candidate, rollback and reopened candidate matched the paused baseline.
- The initial season measured local behavior only. The follow-up below covers the separately authorized OpenAI trials, 100-day observation, live capacity and longer concurrent visitor test.

## Reproduction

With [local Docker PostgreSQL](local.md) running, use the commands below. Each local rerun replaces the files for its seed and duration in the ignored `.pilot/observations-2e-final/` directory. The summary contains aggregate outcomes, the plans file contains individual journeys, and the review file contains first-day pilot events. Keep private evidence out of Git.

```sh
node tools/observe.mjs local 50 4267 28
node tools/observe.mjs local 50 4096 7
node tools/observe.mjs local 50 7793 7
node tools/observe.mjs local 50 80213 100
PHASE2_LOAD=soak npm run test:sessions
node tools/test-postgres.mjs --pool-check
node tools/test-postgres.mjs --pressure
node tools/test-postgres.mjs --crash
node tools/capacity.mjs --smoke
# Omit --smoke only for the full one-hour isolated capacity test.
```

## Follow-up observations

The original missed encounter at Market Square had two valid arrivals roughly 5.6 metres apart. The encounter radius is five metres. A pair can now seek a clear nearby approach, with either person able to try if the first is boxed in. The same check applies at a shared walk’s endpoint. We also traced a blocked indoor exit to a standing customer in a narrow aisle. A resident who is free to move can walk aside. Work, visitors, seats, ongoing conversations and other appointments are protected.

### Live OpenAI trials

Two fresh worlds ran 28 simulated days each, starting at 09:42 with all 50 residents and a midpoint reload. No one arranged encounters, supplied turns or selected plans. A town-wide OpenAI route used `gpt-6-luna`. The observer allowed 160 attempts on day one and 20 more per day up to 700 and $0.49 per world. Local decisions took over whenever the allowance was exhausted. The observer waited for pending jobs between simulated minutes, so these runs measure decisions and outcomes under bounded spending. They cannot estimate real-time provider throughput.

| Measure | Seed 8611 | Seed 9533 |
|---|---:|---:|
| Residents making decisions | 50 | 50 |
| Residents with a successful paid request | 44 | 45 |
| Successful requests / attempts | 700 / 700 | 700 / 700 |
| Conversations / spoken turns | 47 / 199 | 46 / 207 |
| Speakers / directional relationship records | 33 / 48 | 34 / 54 |
| Conversation-originated agreements / verified meetings | 2 / 2 | 5 / 5 |
| All proposals / accepted | 593 / 465 | 574 / 446 |
| Physically met / kept through finish | 400 / 363 | 376 / 349 |
| Interrupted after meeting / partial group | 37 / 1 | 27 / 0 |
| Missed / cancelled / still open | 3 / 56 / 5 | 4 / 60 / 6 |
| Changes to accepted times | 7 | 14 |
| Stale decisions / maximum eligible wait in valley minutes | 3 / 3 | 4 / 3 |
| Database growth in bytes | 34,521,088 | 34,168,832 |
| Estimated provider charges | $0.269810135 | $0.257307370 |

The 406 turns count each speaker’s line once. Relationship records capture one person's assessment and can repeat within a pair. Across both trials 45 distinct people used the model. Five made only local decisions. All seven agreements from model conversations were physically verified, including five meetings and two completed outings. The 21 changed appointments came from local decisions. No model-originated agreement was spontaneously renegotiated. The small sample cannot establish a typical success rate. No resident was made to request a turn or revise an appointment to satisfy a test.

A separate owner connectivity check took 2,861 ms and cost an estimated $0.000005900. The combined estimate of $0.527123405 is based on returned usage and configured prices. There were no unpriced requests. Provider invoices remain the authority. The $1 authorization was specific to these two trials and one check. Anthropic, Gemini and Ollama were exercised offline because live credentials were unavailable.

The live trials preceded the final doorway, aisle and alternate-approach fixes. Local replays and regression tests cover those changes. The public report contains aggregate evidence only. The operator's private index links the original trial files and a searchable view of all 93 conversations. They were never imported into the shared valley.

### Local decisions on the release build

| Seed / days | Proposals | Accepted | Verified together | Finished | Interrupted | Partial | Missed | Cancelled | Open | Revised |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 4267 / 28 | 607 | 467 | 404 | 360 | 44 | 1 | 1 | 55 | 6 | 8 |
| 4096 / 7 | 158 | 124 | 100 | 92 | 8 | 0 | 0 | 21 | 3 | 3 |
| 7793 / 7 | 163 | 130 | 110 | 91 | 19 | 0 | 0 | 14 | 6 | 2 |

All 50 made decisions in each run. A revision is counted once per appointment. Verified attendance can overlap a later interruption. The repeat season recorded 15,557 decisions, 86.5% attendance and 77.1% completion among accepted plans. All eight revised outings finished. The remaining missed appointment involved an actual delay leaving a crowded dock. The other person waited at Market Square. This is a different failure from both people arriving too far apart. More residents met than in the first 2E season, but 44 walks ended early compared with 27 previously. These are observations from differing trajectories, not a guarantee of future attendance.

## Capacity and recovery

Synthetic stress tests use disposable databases and no model keys. They are excluded from the counts above. The real-time test used the intended four-vCPU GCP host, PostgreSQL 16.16, seed 80213 and an isolated server snapshot taken during development (archive prefix `7aa3d9ba03c5`). PostgreSQL was capped at 1.2 CPUs and 4 GiB and Node at two CPUs and 3 GiB. The disk had 18 GiB free. An illustrative minute-26 sample showed the app at 4.17% CPU and 227 MiB, with PostgreSQL at 636 MiB. A million indexed synthetic entries occupied 1,000,161,280 bytes. The run started after bulk load and analysis with no explicit cache flush. The faster leg reused the database. The visitor streamed continuously while three operator clients polled in parallel. Twenty different dossiers plus repeated filtered searches exercised the same server APIs as the console.

The final release also passed a separate 10,000-entry smoke test at both speeds. Its tick p95/p99 values were 0.52/6.18 ms at 1× and 7.77/36.57 ms at 4×. This shorter test includes the later navigation and operator changes.

- The local PostgreSQL burst wrote 6,000 synthetic entries over 60 seconds alongside 15 spontaneous confirmations and 20 order attempts. Nine sales were recorded. Stock, wallet, duplicate receipts and active participant reservations agreed. The p95 values were 4.01 ms per journal batch, 25.09 ms per checkpoint and 25.66 ms per order. Drain took 31 ms.
- A separate diagnostic loaded 100,000 synthetic entries. Each pass used 60 batches of eight writes and four reads. The current session’s p95 wait through transaction start was 14.83 then 13.93 ms. The four-writer, two-reader pool measured 4.11 then 2.55 ms. The session met the service targets and retains the exclusive lease and private guest schemas. This diagnostic does not validate multiple world writers.
- The five-minute local test ran one stream in the permanent-world fixture and one in each of ten temporary valleys. All eleven worlds advanced at 19.63–19.69 ticks per second. The worst per-world p95 in the final rolling windows was 2.12 ms. Two late ticks were recorded during the test. The worlds used no billable calls.
- Fifty simultaneous offline model triggers exercised visitor priority and provider isolation. Four killed-worker tests interrupted a commitment, a charge, prompt publication and a checkpoint. Each was verified across two restarts. A separate logical restore verified 25 tables, all 50 residents and a pending order. Repeating the legacy import made no changes.
- All 248 automated tests passed. Browser checks covered keyboard input and submission, a 390-pixel viewport, 200% zoom, comparing and restoring a scoped limit, and excluding and restoring a memory. This is a focused accessibility check. It does not certify full assistive-technology compatibility.

### Release evidence at handoff

The 30-minute GCP 1× run recorded 35,522 ticks, 19.73 ticks/s, p95 2.073 ms and p99 15.343 ms. Thirty callbacks exceeded 50 ms. History and search p95 were 10.547 and 51.062 ms respectively. At 12 minutes of 4×, 14,525 ticks had p95 10.924 ms and p99 33.030 ms, with 66 over 50 ms and a 430 ms maximum. This is an interim sample. The full 30-minute 4× gate remains open.

An independent 100-day local observation on the earlier movement build recorded 55,580 decisions by 50 residents, 1,655 accepted plans, 1,432 verified meetings, 1,307 finishes and 17 misses. Storage grew by 109,535,232 bytes. A repeat on the final movement build was still running at handoff. The figures above for the two weeks and 28-day season use the final movement build.
