# Phase 2D observation report

24 December 2026 · [Owner controls](local.md#observation-and-validation) · [Evidence locations](operations.md#phase-2d-evidence)

## Independent runs

Nine fresh PostgreSQL temporary worlds used the same resident behavior from the Phase 2C base with observation cohort selection enabled. The [harness](../../tools/observe.mjs) started each at 09:42 with the ordinary initial state. The clock ran for seven or 28 rolling 24-hour periods with a save, reload and verification of time, wallets and plan IDs halfway through. No visitor commands, assigned meetings, clock jumps, weather overrides or prewritten outcomes. All enrolled residents logged decisions in every run. The 5, 10 and 25 counts describe social eligibility in the same physical town of 50. Hybrid and local worlds can diverge after the first different choice.

| Mode | Residents | Seed | Days | Decisions | Plans seen | Accepted | Kept | Declined | Missed | Cancelled | Growth MiB |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Local | 5 | 2601 | 7 | 399 | 2 | 2 | 0 | 0 | 0 | 2 | 2.8 |
| Hybrid | 5 | 2601 | 7 | 361 | 0 | 0 | 0 | 0 | 0 | 0 | 3.8 |
| Local | 5 | 4096 | 7 | 419 | 2 | 2 | 1 | 0 | 0 | 1 | 2.8 |
| Hybrid | 5 | 4096 | 7 | 357 | 1 | 1 | 0 | 0 | 1 | 0 | 3.8 |
| Local | 5 | 7793 | 7 | 375 | 1 | 1 | 0 | 0 | 0 | 1 | 2.8 |
| Hybrid | 5 | 7793 | 7 | 396 | 2 | 2 | 0 | 0 | 1 | 1 | 3.8 |
| Local | 10 | 4096 | 7 | 785 | 5 | 5 | 0 | 0 | 4 | 1 | 3.1 |
| Local | 25 | 4096 | 7 | 1,901 | 49 | 46 | 20 | 3 | 15 | 7 | 3.9 |
| Local | 50 | 4267 | 28 | 15,258 | 569 | 443 | 197 | 125 | 160 | 69 | 24.7 |

A plan is a distinct observed ID across pair and group calendars. Acceptance records an observed committed state. Kept means the last status was met or completed. Outcomes omit other states such as interrupted, expired or still in progress, so columns need not sum. No changed meeting times or group revisions were detected. Sampling once per valley minute can miss transient states. The small hybrid sample did not establish reliable follow-through. There were two misses and one cancellation. The local pilot kept one plan. This comparison does not identify a cause.

## Bounded hybrid trials

Only the five pilot residents could use OpenAI `gpt-6-luna`. Each new isolated week had explicit authorization, a 120-attempt stop and a $0.15 maximum within one UTC date. There were no provider switches. The rest of each week continued locally. Inference settled between simulation steps, so queue measurements here do not predict production network latency. All 360 calls returned content and token usage. A successful transport does not guarantee a valid, timely action.

| Seed | Reached cap on day | Conversations | Speaker lines | Affinity or friendship updates | Stale | USD estimate |
|---|---:|---:|---:|---:|---:|---:|
| 2601 | 6 | 2 | 9 | 2 | 4 | 0.046294725 |
| 4096 | 5 | 5 | 26 | 6 | 5 | 0.040614400 |
| 7793 | 5 | 3 | 19 | 5 | 3 | 0.043653025 |

The three weeks together used an estimated **$0.13056215**, about $0.00622 per simulated day. This is measured usage at configured rates. No provider invoice was available. The daily ceiling includes separate trial commitments. Each person received 14–37 calls per week. The heaviest individual week accounted for 37 of 120 attempts. Three of the five opened conversations, with five, three and two openings across the runs. No speaker repeated an exact opening within a run. The longest measured wait was one simulated minute. Local play emitted no model dialogue. Activity entries about catching up are excluded from line counts.

Reviewing all five first-day journals for hybrid seed 2601 showed breaks followed by returns to work or school, shopping, recreation and changing destinations. A spontaneous eight-turn exchange ended at one participant’s initiative. Both recorded a positive change in affinity, and neither declared friendship. The conversation comprised eight of the nine spoken lines in that week. This is limited evidence for sustained social variety. Separate controlled tests demonstrate how previously stored conflict and recovery can change a later choice. A correlation in an open run alone does not demonstrate that effect.

## Capacity and recovery

- The 50-person run crossed summer, autumn, winter and spring and included 3,286 wet minutes. Individual decision counts ranged from 233 to 389. There were 1,132 recorded interruptions. Temporary relation size reached 25.1 MiB, growing 24.7 MiB. Sampled process RSS peaked at 570.1 MiB. RSS includes runtime caches and the measurement harness. No external requests were made. The accelerated one-minute steps took 16.61 ms at p95 and 104 of 40,320 exceeded 50 ms, excluding asynchronous settlement.
- A separate local real-time sample opened one visitor stream in each of 11 concurrent worlds with 50 residents each. At 1× over 16 seconds, worlds averaged 19.55–19.67 ticks/s. The last 300 callbacks per world included simulation and broadcasts. The worst world p95 was 1.55 ms or less. Ten of 3,300 callbacks exceeded 50 ms, with an 86.38 ms maximum. Six inter-tick gaps exceeded 75 ms during the interval. Process RSS at the final sample was about 1.35 GiB across all worlds. The sample covers maximum world count and one visitor per world on local hardware. Longer traffic tests with more simultaneous visitors and live providers remain useful.
- 231 automated tests passed. Separate Docker checks passed for PostgreSQL persistence, privacy, guest isolation, a repeat legacy import, replacement of a lost writer and a 23-table restore with 50 residents and a pending purchase. Controlled cases covered interruptions, invalid travel, consent, repeated delivery, weekly replacement, route switching, backups, missing usage, cost limits and adapter parity. Only OpenAI received real trial requests.
- Browser checks used an isolated world with spending disabled. The owner searched a real pilot appraisal, added a private note, traced the exchange, captured a period and downloaded a numeric-only export. The GCP rehearsal reopened an isolated save on the previous, candidate, previous and candidate images. All four checks matched the paused baseline.

## Reproduction

With local Docker PostgreSQL available, use `node tools/observe.mjs local 5 2601 7` or `node tools/observe.mjs local 50 4267 28`. Run `PHASE2_LOAD=1 npm run test:sessions` for the 11-world sample. The ordinary suite never starts a paid trial. Hybrid runs require new approval, an explicit opt-in, available daily headroom and a fresh seed. Charge their commitments to the owner’s UTC allowance before resuming the shared world. The harness refuses duplicate paid run markers. Keep private records outside version control.
