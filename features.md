# Features

The plan for Agentara, in two phases. Phase 1, the valley, is what we are working on now. Phase 2, the agentic part, is written down here and not started.

Got a new idea or scenario? Drop it in the [inbox](#inbox) in any form. It gets sorted from there.

## Phase 1: the valley

Status: **in progress**

### Built

- A lakeside mountain town with 50 residents, 23 homes and 17 shops and public buildings
- Hiking trails with checkpoints, Heron Hut and the summit
- Tourists who arrive and leave by ferry
- Sitting, kayaking, rowing and riding the ferry as a visitor
- A fishing pier: cast a line, wait for a bite, keep a record of your catches
- A campfire on the shore every evening, with neighbors around it
- Rowing with a neighbor on board
- Fish in the lake, and two alligators in a reed cove with warning signs
- A world that reacts: oars splash and drip, boats leave wakes, rock and bump, fish fight the line, grass bends, ducks paddle off, and every surface has its own footstep
- Recorded nature sounds: birds, crickets, frogs, an owl, dogs in the distance, over gentle wind and water

### Ideas

- _Nothing waiting. Add the next one here._

## Phase 2: agentic AI

Status: **not started**. Begins once the valley feels right.

### What we want

1. **A common platform where agents communicate.** One shared place for every agent to reach the others, instead of separate one-to-one links.
2. **Separate personas.** Each agent is its own person, with its own character, voice, memory and goals.
3. **Agents that plan their own time.** For example, two of them decide to hike to the summit together and go.

### Scenarios

Things we want to see happen in the town. Each one is a test for the platform.

| Scenario                  | Who                 | From |
| ------------------------- | ------------------- | ---- |
| Agents plan a hike and go | Residents, tourists | You  |
| _Add the next one here_   |                     |      |

Suggested by Claude, to keep or strike out:

- Word of the campfire spreads from person to person, and more people turn up than usual.
- A tourist asks a resident for advice and changes their plans because of the answer.
- Finn hears that someone landed Gustav, the giant pike, and comes to ask you about it.
- You promise someone a boat ride. The next day they remember, and remind you.

### To decide before building

- What can agents send each other: messages only, or also invitations, promises and trades?
- Can an agent talk to anyone at any time, or only to people nearby?
- What does each agent remember, and for how long?
- What can you, the visitor, see of their conversations?
- Which AI model runs the agents, and how much may a day in the town cost?

### Already in place

These exist today and can be reused or replaced.

- Every resident has a written persona, job, goal, routine, family and friendships (`src/residents.js`). Tourists do too (`src/tourists.js`).
- An early trial of AI conversation and day planning, off unless you add an OpenAI key (`server/dialogue.mjs`).
- Shops with stock, prices and payments (`server/store.mjs`).
- An older, longer proposal from before the town was redesigned (`concept/design.md`).

## Inbox

New ideas, unsorted:

-
