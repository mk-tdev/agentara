# Run the 50-resident society

[Plan](../../PHASE_2_IMPLEMENTATION_PLAN.md) · [Architecture](architecture.md) · [Release checklist](operations.md)

## Start on your machine

Use Node.js 24 and Docker Compose. From the project root on a fresh checkout run the following.

```sh
npm ci
npm run db:up
npm run valley
```

Open [Mission Control](http://127.0.0.1:4174/mission) and sign in with the value in `.pilot/owner-token` or your configured `PHASE2_OWNER_TOKEN`. Keep that secret private. Press play beside the clock to run the main clock. **System** also offers 2× and 4×. One simulated minute lasts two seconds at 1×. Open [the 3D valley](http://127.0.0.1:4174/) to join as a visitor. The console refreshes about every 1.5 seconds. Life records read committed history, so new events may take another checkpoint to appear.

| Command | Scope |
|---|---|
| `npm run dev` | Original valley on port 4173, original PGlite folder and .env.local. Docker is optional here. |
| `npm run valley` | All 50 residents make local decisions and may talk. The visitor and ferry parties keep their own routines. |
| `npm run pilot` | Same PostgreSQL world with Kenji, Kofi, Mei, Petra and Mateo enabled. Stop the other Phase 2 process first. Switching to five cancels pending plans involving excluded residents on the next social update. |
| `npm test` | Existing tests plus social scenarios using temporary in-process databases. |
| `npm run test:sessions` | Builds the clients and runs the HTTP and worker tests on a disposable local database. Exercises all ten slots with fake keys, scripted chat and an accelerated idle clock. |
| `npm run test:postgres` | Creates a random, disposable database on the local Compose instance. Exercises the Node adapter, owner lock, receipts, privacy, routing, restart and 50-person simulation. Removes the test database afterward. |
| `npm run test:recovery` | Uses two disposable Compose databases to upgrade an older test save, interrupt a purchase checkpoint, run a logical backup and restore, compare all tables and verify recovery. Uses synthetic data and no provider. |
| `npm run test:legacy` | Rehearses a repeatable legacy import and refusal to overwrite a different world. |
| `npm run db:stop` | Stop the database after stopping the Node server with Ctrl+C. The volume remains. |

**The first Phase 2 launch starts a new world.** These modes never import the old save automatically. Keep the legacy world intact. For migration, use the offline importer in the [the reconciliation checklist](operations.md#3-move-to-postgresql-without-losing-the-current-valley) on an isolated copy.

## Sharing and guest valleys

**Public activity.** In shared worlds a visitor sees a resident's position, current activity and public news such as arrivals. The People card shows public news only when there is something to display. Private diaries, changing relationship scores, balances and till revenue stay off the shared feed. The viewer still sees their own wallet, passes, history and familiarity. Older activity entries without a publication flag stay private. The original standalone mode keeps its local diary view.

**Main valley.** This is the permanent PostgreSQL save. Copy its visitor URL from **Valleys**. Visitors can observe, walk, chat with residents and meet other visitors. When AI is running, their resident chats can spend the main owner's allowance. The clock and new model calls stop after ten minutes without activity, on manual pause and on server startup. Only the signed-in owner can resume in Mission Control. While paused, visitors can still walk and get scripted replies. Any requests already sent to providers may still incur charges.

**Create a valley.** Choose **Valleys → Create a valley**. Up to ten guest valleys can exist alongside the main one. Each starts on day one with all 50 residents, a fresh economy, default prompts and local routines. Hosts get a separate Mission Control and may share the **Invite visitors** URL. That link grants visitor access only. The creator's browser holds a separate HttpOnly session cookie. Keep that browser profile and the link. Clearing cookies or losing the session means losing host access. A local loopback link works only on the same machine.

**Optional AI.** In the guest valley, open **Valleys → Open Mission Control → Workshop → System**. Save a key for OpenAI, Anthropic Claude or Google Gemini, select the provider and model in the route form and save. Choose the town, first five, or one person. Individual routes win. In a guest valley a first-five route applies only to those five. Edit identities and instructions in **Agent Control**. The host can read resident conversations and pays for model use by all visitors in that valley. Each temporary valley has its own $5 estimated UTC daily allowance. Starting another valley starts a new allowance. Set provider-side limits too. No main keys or saved prompts are imported. Remove a key to return residents using it to simulation, or explicitly choose **Local rules**. Replacing a key affects existing routes immediately.

**Lifetime.** The simulation runs while a visible visitor or console is active. Keyboard, pointer, scrolling and deliberate game interactions count. Polling and an open stream alone do not renew a valley. A returning visitor can keep a guest valley alive. After 20 idle minutes, **End valley**, or a server restart, the guest invitation expires and the worker, temporary data and keys disappear. A new valley gets a new link. Downloaded files, browser photos and external provider records can outlive a session.

**Hosting.** Use one long-running Node process, a dedicated PostgreSQL session for each world (allow at least 11 plus operational headroom), and a role with temporary table privileges. Each guest worker uses its own PostgreSQL temporary schema and encryption key. Closing the database session removes its temporary tables. Keep the database on a direct connection or session pool with session cleanup. Transaction pooling cannot support these worlds. Set `PUBLIC_URL` to the exact HTTPS origin, preserve the public Host header at the proxy and disable buffering for event streams. Forward `/v/*`, `/sessions` and the root routes to the same instance. Keep provider secrets and owner tokens out of logs. Limit session creation, connections and chat traffic at the edge. The in-process creation limit uses the direct peer address, which can be the proxy.

## Follow a day

1. Press / on the opening map and type a name. Select a resident to open their mind, then **Whole life record**. Inspect decisions, household, memories and the two directions of a relationship. Return with Escape.
2. Check **Plans** after people have had time to meet. The first invitations depend on who is within speaking range. A counteroffer can move a walk past a shift. Invitations expire on separation. Rain or a time jump can prevent a meeting. A completed walk requires two verified arrivals at the final destination.
3. Use **System** for the first five or town default, or a person's life record for an override. Select **Inherit default** to clear an override. Saving checks the configuration revision and preserves the person's identity. All 50 are eligible for local reasoning even with zero provider calls.
4. To test a restart, note the day, selected life event, relationship and wallet. Stop Node, restart the same mode and check the record. Never run two clocks against one world. The database session lock rejects the second owner.

## Living in the valley

Select a place and choose **Walk here**. While the route is active, **Skip to destination** moves just your visitor to an available spot at the destination, including inside accessible buildings. It leaves the valley clock and everyone else alone. If the arrival area is full, keep walking or try again later.

- In Phase 2 each wallet starts at $100, including the visitor and travelers. Every seven simulated days from the first 9:42 AM, balances return to exactly $100. Purchases debit the account. Work still controls the daily schedule, but no longer adds shift pay. No message about the funding source enters memory. The original embedded game has separate economics.
- Everyone gets the valley’s public places, goods and prices. The personal record adds home, interests, duties and known relationships. Free time has no fixed afternoon slot. When a resident has time, the model can pick an available place, stay where they are, go home or leave time open. It can propose a duration of 20 to 180 minutes. Walking continues while a provider responds. A late answer is discarded if the resident has already left. A stay at the same spot can extend a visit by up to 25 minutes, followed by time for local activity. Visits use one countdown starting at arrival. Work rounds use normal collision checks without repeating purchases or work check-ins. Mission Control shows daily priorities based on shifts, weather, meals, interests and recent visits. A later choice depends on travel, current activities, commitments, work or school, sleep and weather. Younger children have a smaller set of destinations and an earlier curfew. Local rules handle short activities between choices. The rules handle travel and transactions, so a decision alone does not prove arrival.
- An arrival near someone may add a contact to the life record. “Caught up with” records proximity. Only a message event records spoken words. Speakers get a few real things to talk about: their own recent doings, town news, the coming event, their goal and the other person. They can see their own recent openers with this particular listener to avoid repeating them. Eligible model residents can choose to greet each other or pass, even without time for a walk. An exchange stops if they separate. Nobody needs a scheduled group event to talk.
- Ask a neighbor where they live or invite them for a walk. Short, unambiguous questions about a home or a walk pass local input checks. Other requests go through contextual screening for harmful or sexual intent. The server checks every model reply before showing, speaking or saving it. The same check covers every line residents say to each other. A refused line is withheld and ends the conversation. This adds one small call for each spoken line. Classifier payloads are redacted in the ledger. Allowed inputs still go to the provider and can appear in saved requests.
- An adult resident can go somewhere with you now, agree to meet you later, suggest another time, or say no and why. Name a place and, for later, a time. When they agree, their plans for that time give way and they really go. Choose **Go to … with …** to walk together, or close the chat and follow them. If a reply promises something the resident cannot do, the server asks once more, then answers with the real reason. Work, sleep and promises to others come first, and children do not go off with visitors.
- A visitor can address all 50 residents. In the permanent valley, when neither a personal nor a town route is set, direct visitor chat can use the pilot’s provider, including for a resident whose background routine is local. An explicit local route blocks that fallback. One complete visitor exchange typically requires two or three calls, all charged to the same allowance. Without an available safety check the server withholds the exchange.

## Agent Control

Open [Agent Control](http://127.0.0.1:4174/mission#agents) and select a resident. All 50 have separate lives, including those set to local rules. You can prepare prompts before enabling a provider.

- **Prompts** starts with the resident’s actual profile, home, relationships, job, shift, interests and goals. Edit the personal identity or set shared and individual instructions for the valley, everyday voice, free time, chance encounters, visitor chat, opening a conversation, responding and group discussion. Each layer accepts up to 3,000 UTF-8 bytes. Saving creates a revision and applies on the next model turn. Restoring a personal layer resumes inheritance. The simulation still controls permissions, schedules, movement and transactions. Editing a biography cannot reassign a house or create a real friendship.
- **Context** shows the current day, completed days, activity, location, destination, nearby residents, known people, commitments, weather, wallet and schedule. The preview shows the saved visitor context before an incoming question. For other audiences the server builds a separate view of memory.
- **Memory** condenses older events into dated counts and selected excerpts when the recent buffer crosses 5,200 UTF-8 bytes. The server keeps daily life, visitor, pair and group memories separate. No provider call is needed. The assembled instructions and input have a 24,000-byte application budget, independent of any particular model’s token window. Old excerpts can fall out of working memory. Visitor questions can retrieve up to two older exchanges by keyword. Open the life record for the full timeline and use Message for conversations. Existing worlds rebuild missing journals from recorded events on startup.
- In **Conversations**, click **View prompt** beside a spoken line to open the exact request for its speaker. You can also open individual calls directly from the call ledger.
- **Requests** shows the instructions and input for each new provider attempt, including private messages. Request texts older than 30 days are erased when the server starts. Costs and conversations stay. Provider credentials stay outside the prompt. Never put secrets in an instruction. Keep access to this console and its database private.

### Living Minds

Select a resident in [Agent Control](http://127.0.0.1:4174/mission#agents) and open **Goals**. The biography supplies the long-term ambition. The resident may have no current project. An enabled model can start, revise or drop one during an ordinary free-time decision. The same request also selects a destination. **Prompts → Free time** shows the instructions. Existing overrides and older destination-only replies still work.

In local mode, returning voluntarily to a previously visited favorite place can establish a recurring interest. Mission Control labels that inference. Goals count time spent at the place and arrivals on distinct valley days. Inferred interests call for two days. Residents can choose a target of one to fourteen days. The cashier can confirm a related purchase, which is always optional. Finishing a project records the effort without certifying a skill. **Residents → Timeline** records other options, interruptions and milestones. The resident's own assessment and physically verified meetings influence whom they approach later. In **Goals**, expand a relationship to see its recent evidence. Temporary tension eases with time. Trust changes with new observations.

**Memory → Recall index** shows up to 112 short records per resident. The server filters by audience before selecting up to six relevant experiences. It also searches older PostgreSQL conversations within the same audience for relevant claims, promises and corrections. Speech remains reported information. Only an unambiguous correction from the original speaker can link to a prior claim. A spoken promise alone cannot book an outing. Exact plan terms remain in the plan record. A visitor's exchanges and walk invitation remain separate from every other visitor's. The first load of a pre-2B checkpoint reconstructs the index from the resident's existing events. No reset or new credentials are required.

**System → Resident decisions** reports background wait times in valley minutes, stale replies and fallbacks. A missed opportunity means the resident waited at least 15 minutes and became ineligible before dispatch. **Conversations → Spend by resident** shows estimated shares of priced calls for the current UTC day. Unpriced calls can still hold part of the allowance. The existing shared daily ceiling remains in force.

Only an explicit local simulation advance can run the accelerated overnight path. Shared visitors cannot skip time. A stopped or idle valley resumes from its saved time. The original standalone game keeps its own clock behavior.

For isolated observations, run `node tools/living-trial.mjs --weeks` for two 14-day local runs or `node tools/living-trial.mjs --offline` for a mixed provider test. Each creates fresh in-memory worlds. Neither uses a key. The optional `--openai` mode spends real money using OPENAI_API_KEY. It stops paid calls at 480 requests or a $0.50 allowance and finishes the day locally. Check remaining owner budget before running it. Its database is separate from the main ledger.

### Living Society

Use **Mission Control → Workshop → Plans** to inspect the shared calendar, expand a trip to see revisions, individual replies, actual stops and the return outcome. Letters, relayed messages, public notices, bakery handoffs and returning ferry parties have separate sections. The owner sees the records. A visitor sees the square board only on site, a nearby talking or waiting indicator without a transcript, and their own invitation.

Residents keep what they promise you. They set out in time, wait forty valley minutes, and stay a while once you are together. Suggest something else at any point and the new plan replaces the old one. A suggestion of theirs needs your answer, in words or with **Confirm meeting**. Rain moves the meeting under a roof. If they are late, move, or give up waiting, a short message appears beside the plan. Ask them about it afterwards: they remember what really happened. Come in person. You can withdraw at any time. A chat message or a disconnected browser cannot count as attendance. The visit never moves your avatar automatically.

In **Agent Control → Prompts → Free time**, the resident can choose an optional social action alongside the existing place and project decision. Written language and retellings from a model pass the reply safety check. A local decision can share an observed place and visit time. An unread letter stays out of the recipient's prompt. The carrier sees only the address of a sealed letter. Spoken reports are attributed to their source. A resident can hand over a purchased walnut loaf once, on that same day, if the person receiving it agrees in range. No extra currency or stock is minted.

Group proposals currently require an in-person organizer and up to three other residents. A route has one to eight stops within the same daylight window. Invitations can be made up to a week ahead. Accepted plans hold the calendar until participants are released. Actual cabin seats are assigned together at boarding. Walking, weather, missed meetings and partial returns all count toward the observed outcome. Unavailable seats and missed meetings can prevent completion.

All six ferry parties use local choices and remember recommendations across visits. Set PHASE2_TOURISTS=0 to use the original ferry behavior. The standalone game and five-person test mode retain their original routines. Private community data stays in the existing PostgreSQL pilot_state checkpoint and individual events in pilot_events. No extra migrations, service or keys are needed. Both reset scopes clear these records.

For an independent local week run `node tools/society-trial.mjs 4096 7`. This uses a fresh in-memory world, no provider access, no guest commands and no arranged encounters. Counts refer to proposals, including those still open at the end. Group completions include verified returns home. The pair totals use the existing pair walk endpoint.

### Commitment and social intelligence

Open [Mission Control → Workshop → Plans](http://127.0.0.1:4174/mission#plans) as the owner. **Open** shows unresolved invitations and trips. **Met** shows verified attendance. **Missed** shows expired meeting windows. **Disrupted** includes cancellations, interruptions and partial outings. A walk can appear under both Met and Disrupted. Expand any plan to compare the agreement with the observed departures, initial travel estimates, changes of course, arrivals and waiting times. Select a name to inspect that resident. Missing timings on older saves are left blank.

Residents can redirect a journey as a meeting approaches. A pair meeting needs both people physically close together at the agreed spot from five minutes early through 24 minutes late. A group needs its confirmed members at the first stop and any participating visitor physically present within the existing group window. The simulator keeps ordinary obligations, weather, and visitor consent in force. Skipping time never inserts a meeting.

**Observe → Compare** and numeric exports distinguish attended plans, completed routes, misses and cancellations by plan ID within the selected dates. Attendance and completion can fall on different days. New counters start with structured events recorded from Phase 2E onward. **Today** can still recognize older journal entries. A resident remembers their own wait. A private delay in the owner view does not tell a neighbor what happened.

If both people reach different edges of the same gathering place, one can approach a vacant point with a clear line of sight. If blocked, the other can try. An available person standing in a narrow indoor aisle can step aside. A move to clear the way never triggers a second purchase. A crowd can still delay a meeting.

Local pairs can reconsider an existing appointment if they are within earshot and still free before departure. One may suggest an earlier opening that allows for the journey. Both calendars and the proposal revision are rechecked when the other replies. Separation, conflicting duties or a stale proposal leave the original appointment in force. Model conversations keep their own negotiation path.

See [the observation report](commitments.md) for results and reproduction commands.

### Owner controls

Select a resident in the roster. The same tools apply to all 50 people. A guest host can administer only their own temporary world. Anyone joining by invitation gets the visitor experience.

| Where | What the owner can do |
|---|---|
| **System → Check a provider** | Inspect the effective primary route for a task. Confirm one billable test without sending resident or visitor context. It works with the clock paused. The emergency inference stop still takes priority. No retry or fallback. A reservation above $0.02 is refused. The test counts toward that resident, task, provider and world budget. |
| **System → Daily limits** | Set calls, dollars or both for a provider, task, person or person and task. Blank removes that extra limit. Zero disables that scope. Every applicable limit must admit the next reservation. Failed and interrupted calls retain unresolved amounts. Unpriced historical attempts prevent new spending under a matching dollar limit. All counters use UTC. |
| **System → Policy revisions** | Compare routes and limits with a saved version. Restore as a new revision. Credentials, usage and an active inference stop survive. History begins at the settings present on upgrade. Saving a stale version fails. |
| **Agent control → Prompts → Compare and restore prompts** | View an earlier layer, compare it with the current layer and publish a restoration. Finish the current draft first. Revision zero removes the override. |
| **Agent control → Memory → Review memory** | Preview an attributed correction of up to 240 characters, exclude an experience or restore original recall. This changes future retrieval for that person within the original audience. Original receipts, transcripts and relationship scores stay intact. The review remains accessible after compaction. Clearing a visitor’s history removes its private reviews. |
| **System** | Check the last database save and active alerts for stalled checkpoints, slow ticks, residents waiting for decisions, failed routes and daily limits. Acknowledge an alert locally while investigating. Acknowledgement lasts for the open view and does not clear the condition. |

Both reset scopes clear memory reviews. Resetting everything clears policy history as well. Operator inspection alone does not start model requests. Keep a backup before changing a live world.

### Master reset

Use **Master reset** in Agent Control, choose a scope, then type **RESET VALLEY** and confirm. Back up first if you want to recover the world. Both options restart at Day 1, 9:42 AM with the original households, starting balances and inventory. They erase the current Phase 2 lives, history, plans, relationships learned during play, economy, visitor progress and model request contents. The server rejects a stale confirmation or an active conversation. It resets only the application tables in one transaction.

- **Everything in Phase 2** also clears prompt edits, saved provider keys, routes, usage counters and cost records. All routes return to local rules. Environment keys remain available if you choose a provider again. The independent UTC spending total survives even a full reset, so restarting a world cannot reopen a spent budget.
- **Lives and economy only** keeps prompts, routes, encrypted provider keys and usage and cost records. Paid activity can resume immediately.

Neither option touches the separate embedded save, environment files, backups, browser photos, external provider records or existing charges.

## Several visitors at once

Every browser is its own visitor, with a name, look, wallet, album, stamps and private conversations. Visitors see each other in the 3D valley, in the People list and on the Mission Control map.

- Residents, shops, weather, the clock, boats, the ferry and town events are shared. A resident talks to one visitor at a time. A boat in use cannot be taken by someone else. Biscuit the dog follows each visitor separately, and only they see him do it.
- Residents remember each visitor separately. What one visitor says is never put in another visitor's prompt.
- The host controls time in Mission Control. Visitor actions cannot change the clock, skip ahead or alter the weather.
- New visitor identities start with $100. A visitor who closes the page gives up their place after a minute and can return later as the same person.

Visitors can write to each other from **People**, by selecting someone, or with E when standing close. A line goes to one person or to everyone. It appears above the speaker's head and in the open conversation. These lines are kept in server memory only: the last 60 of each conversation, until either person has been gone for a minute. They are never written to the database, sent to a model or shown in Mission Control. A visitor can send 8 lines in 15 seconds, up to 300 letters each, and can mute anyone. Muting lasts between visits, and the muted person is not told.

Each visitor has a horse, a bicycle and a balloon of their own. Others see them while they are in use or left somewhere. A balloon cannot take off within 45 meters of another one in the air. A cable car cabin has four places.

### Settings for a published valley

| Variable | Meaning |
|---|---|
| `PUBLIC_URL` | The address visitors use, for example `https://valley.example.com`. Turns on published mode: `PHASE2_OWNER_TOKEN` and `PHASE2_VAULT_KEY` become required, cookies are secure with https, and visitors cannot change time or weather. |
| `HOST` | Network address to listen on. The default is `127.0.0.1`. Use `0.0.0.0` behind a proxy that provides HTTPS. |
| `MAX_VISITORS` | Visitors at one time, 24 by default. Others see a message and are let in when there is room. |
| `VISITOR_CHATS` | Resident chats per visitor per hour in Phase 2, 40 by default. The daily allowance is shared within each valley. |

## How residents talk and make plans

- In **Agent Control → Prompts**, the shared **Everyday voice** layer applies to spoken turns. A resident can have a personal override. The world and identity layers also inform free time. **Chance encounter**, **Start a conversation**, and **Reply or negotiate** give the speaker a choice of speaking, staying silent or leaving. There is no required topic, relationship outcome or number of turns.
- Each nearby pair shares what was said. Each speaker sees their own memory and appraisal of the other. The latest 32 spoken turns fit in the working transcript subject to the context budget. Both journals keep the full conversation. Either resident can say goodbye or leave silently. Separation, sleep, imminent commitments, invalid or repeated output, or loss of model access can also end an exchange. The server does not retry a saved in-flight turn after a restart.
- **Conversations** shows the transcript, calls and decisions. **Network** draws the whole town as a web of faces. Warm lines are close, blue lines are at odds. **Life record → People** shows each direction separately. **Today** sums up a day: what was overheard, plans made and kept, new friends and changed feelings. It reads saved records and makes no model calls. Relationships start from the biographies: 45 points for a household, 12 to 35 for an old tie. After listening, a speaker can feel much warmer, warmer, the same, cooler or much cooler, worth up to 4 points either way. One conversation counts once, however long it is. Staying to talk without bad feeling adds one more. Each speaker also keeps a short private impression of the other, which only they and you can see. Friendship is a separate choice. Only two positive choices count as mutual. Existing biography ties and household membership remain intact.
- Each speaker sees up to three openings: public places and times that already fit both diaries. They can pick one or name their own terms. The place, day and time said aloud are what gets booked. A counteroffer replaces it. The engine checks the location, time, travel and duties. Only the other resident can accept a valid open offer. Plans require physical arrival to count as a meeting. A walk also has to reach its destination. A casual suggestion in speech does not create a booking.
- The optional operator-arranged five-person discussion is separate from spontaneous conversations. It does not run by default.

## Live conversations and costs

1. In [System](http://127.0.0.1:4174/mission#system), select **First five residents**. Set provider and model together. Save the route. The order is personal override, first five where applicable, then town default. Select Local rules to stop model use at that scope. Personal overrides still win.
2. **Server credentials** shows each provider's source. The server loads provider keys from the process or .env.pilot, then falls back to .env. An owner-saved credential takes precedence for the entire provider. Removing that override restores the environment key if present. This is separate from revoking a key with the provider. A key never belongs in the model field.
3. [Conversations](http://127.0.0.1:4174/mission#conversations) shows the current group discussion and recent exchanges. **Arrange discussion** needs ten calls remaining, a credential and an active model for each participant. The five finish previous plans and walk to Market Square. Each speaks twice in a fixed order, with new lines generated from their own profile, local timetable, approved locations and previous turns. The operator sets the topic. The dialogue can still contain mistakes. It never changes bookings or the map. Separation, weather, interrupted turns or a missing provider end the session.
4. **Provider calls** shows the latest 100 attempts, including errors, latency and reported usage. The daily total includes all logged attempts for the UTC date. One call shared among five life records counts once. Failed requests can count toward the limit with unknown charges. A stale or malformed reply can incur a cost even if it is discarded.
5. Prices are estimates in USD based on reported token counts. The defaults use standard prices for [GPT-6 Luna](https://developers.openai.com/api/docs/models/gpt-6-luna), [GPT-5.4 nano](https://developers.openai.com/api/docs/models/gpt-5.4-nano) and [GPT-4.1 nano](https://developers.openai.com/api/docs/models/gpt-4.1-nano). Built-in estimates also cover [Claude Haiku 4.5](https://platform.claude.com/docs/en/about-claude/pricing) and [Gemini 3.1 Flash-Lite](https://ai.google.dev/gemini-api/docs/pricing#gemini-3.1-flash-lite). For a different model or contract, **Set custom pricing** accepts four per-million rates. Stored call costs remain fixed when rates change. Unpriced usage is flagged. Compare with provider billing for discounts, tiers, fees and actual invoices.

### First observed session (before autonomous choices)

Day 1, Friday, Market Square. All five were physically present before speaking. Ten GPT-6 Luna turns used 3,904 input and 344 output tokens with a calculated standard-rate cost of $0.0005624. The group discussed an easy training walk, a trail check and a tentative 4:15 meeting. The dialogue assumed school on Saturday, misstated some duty times and invented a paved loop. The original record remains intact. Future prompts include actual weekday, personal duty hours and known places. A fixture verifies that Kofi sees school closed on Saturday. This revised prompt has not been replayed against a paid model.

## Optional external reasoning

Keep the default for free offline operation. To enable inference create the ignored file `.env.pilot` locally. Set `PHASE2_DAILY_USD=5` and only the keys you need. Restart the server and choose a provider and model ID in Mission Control. An optional `PHASE2_DAILY_CALLS` sets a second limit for bounded tests. Leaving both variables unset disables external calls.

The server allows up to $5 per real UTC day across all residents and providers. Lower dollar limits are supported. The PostgreSQL table `pilot_spend` holds the shared amount across restarts and resets. The gateway reserves estimated cost using input bytes, a framing allowance, the highest input tier and output limits. It reconciles to reported usage when available and keeps the hold for unknown charges. Routes without rates cannot make calls. When the next reservation will not fit, the town uses local simulation until midnight UTC. The estimate depends on configured prices, provider metering and tokenization. Provider-side billing controls are a separate safeguard.

| Route | Server variable | Request protocol |
|---|---|---|
| OpenAI | `OPENAI_API_KEY` | [Chat completions](https://platform.openai.com/docs/api-reference/chat) |
| Anthropic Claude | `ANTHROPIC_API_KEY` | [Messages](https://platform.claude.com/docs/en/api/messages/create) |
| Ollama Cloud | `OLLAMA_API_KEY` | [Cloud chat](https://docs.ollama.com/cloud) |
| Google Gemini | `GEMINI_API_KEY` | [OpenAI compatibility](https://ai.google.dev/gemini-api/docs/openai) |

Use a text model compatible with the route. Model calls cover free-time choices, chance encounters, nearby openings and replies, arranged group turns, visitor chat and safety checks. They use dialogue from the relevant participants only. No cloud transcripts are needed to resume. Local rules keep residents moving and arranging walks. When no key is configured, a route uses local rules, the budget is exhausted or the clock is paused, visitors get short scripted replies with local input filtering. A provider error during a live exchange can still interrupt that turn. A failed model turn ends an arranged discussion. Never enter a key as a model ID. Model IDs are stored in the database and visible to the owner.

## Owner access and key recovery

Mission Control always requires owner sign-in. On loopback, the first launch creates a private `.pilot/owner-token` file if you have not provided `PHASE2_OWNER_TOKEN`. The HttpOnly, SameSite sign-in cookie expires after one hour. Signing out invalidates it on the server. For publication set `PHASE2_OWNER_TOKEN` to a high-entropy secret of at least 32 characters. Set `PHASE2_VAULT_KEY` to a base64-encoded 32-byte key held outside PostgreSQL. Keep the same vault key when moving a save with encrypted credentials. Public operation additionally needs HTTPS and the deployment work below.

Locally the first key save generates .pilot/vault-key unless the server has a vault key. Back it up separately from the database. The pilot_credentials table contains AES-256-GCM ciphertext bound to the provider. Losing the vault key prevents decryption. The pilot_calls table holds per-request metadata and the instructions and context assembled for each new call. Transcripts, including visitor questions, remain sensitive owner data in pilot_events. Restrict and encrypt backups. Review visitor consent and retention before public launch.

## Storage and recovery

The local service uses PostgreSQL 16 in the named Docker volume `agentara_phase2` on loopback port 55432. The bootstrap tool creates a random password in `.pilot/db-password` once. Preserve it with the volume. Keep the file out of Git and out of screenshots. Destroying the volume deletes the new society. Never use a volume-removing Compose command as a restart.

The `agentara` schema stores the ordinary town, wallets, chats and MCP economy. Each checkpoint atomically updates the town, bounded per-person working memory, relationship changes, plans and appended timeline rows. A person is identified by a frozen roster slot. Opening a previously saved world with a changed name/order fails closed. The registry needs a reviewed migration for any such changes. `pilot_routes` holds the active revision, `pilot_usage` the UTC reservations, `pilot_events` the life index and `pilot_state` the social checkpoint. Node.js supplies the base personas and prompt defaults. The pilot_prompts table stores shared and personal prompt revisions. The pilot_state checkpoint includes compacted journals. See the longer-term storage and auditing design in [architecture.md](architecture.md).

Stop the Node server before a planned backup. Keep the database running. Save the dump in a private location outside the repository. These examples use the local Docker configuration.

```sh
umask 077
docker compose exec -T db pg_dump -U agentara -Fc valley > "$HOME/agentara-$(date +%Y%m%d-%H%M%S).dump"
```

Test restoration into a new empty database with `pg_restore --exit-on-error`. Verify the clock, actor count, latest plan, usage, balances and receipts before considering cutover. Follow the [recovery drill](operations.md#phase-2a-recovery-drill) before promoting a build.

**Resident orders.** Phase 2 creates `pending_resident_orders` alongside the existing ledgers. A new paid resident order writes a pending receipt in the same transaction as the debit, inventory and sale. The next successful world and social checkpoint clears only the receipts it includes. After a crash, startup restores the private activity at the recorded purchase minute and the daily spending guard. It leaves position, clock and ledger unchanged. Existing historical receipts are never replayed. Both reset scopes clear pending receipts. New visitor orders also store a pending receipt until the guest record commits. Re-entry repairs a missing diary entry without replaying a debit. A restart closes an interrupted conversation and releases expired offers. Unsaved movement returns to the last checkpoint.

## Deployment

The active hosted environment uses [Google Cloud in Singapore](../../deploy/gcp/README.md). The following AWS notes are an alternative deployment plan.

[Supabase Free](https://supabase.com/pricing) includes PostgreSQL with 500 MB database storage and 5 GB egress. Fifty people alone do not determine whether it fits. At 10,000 entries of 1 KiB each per simulated day the example workload would use about 10 MB daily before extra tables, indexes or storage overhead. These are assumptions, not a measured capacity limit. [Vercel Hobby functions](https://vercel.com/docs/functions/configuring-functions/duration) have a 300-second limit with Fluid compute. This simulation needs one continuous clock while observed.

Use Docker PostgreSQL locally. For a future AWS deployment, package Node.js, the static clients and assets as one service. Use [ECS](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/ecs_services.html) with one active task, a private [RDS PostgreSQL instance in a VPC](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_VPC.WorkingWithRDSInstanceinaVPC.html) and [automated backups](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_WorkingWithAutomatedBackups.html). Drain the previous owner before a replacement takes the lock. Put credentials in Secrets Manager. Test certificate validation, a separate migration role, backup restoration, rolling restarts, server-sent event reconnection and cost alarms.

**Before you publish.** The server now has published mode: visitor separation, host and origin checks, a required owner sign-in, a visitor limit and a chat limit. For any additional deployment, configure HTTPS, database backups and gateway traffic limits. Decide how long to keep visitor conversations. Rehearse against a separate copy. No AWS or Supabase resources are provisioned by these commands.

## Observation and validation

Open **Mission Control → Workshop → Observe** or visit [the local observer](http://127.0.0.1:4174/mission#observe) with the owner session. The host of a guest valley sees only that valley. An invite alone grants no access.

- **History** searches saved event fields and notes, including literal keywords. Combine a resident, event type and 1-based valley day. Search again for a fresh snapshot or page back. Select a row, then follow its conversation, plan, favor, message, correction or call ID. **Same day** shows the surrounding journal. A timestamp alone does not establish a cause. Alternatives are the ones actually recorded. Some older entries have no reference. Recent route and handoff summaries can age out, leaving the original entries. The same exchange can appear in two journals.
- **Owner notes** stay in a separate table. They never enter a prompt, resident memory, visitor stream or export. Clear a note by emptying it and saving. A world reset clears notes and comparison snapshots. Forgetting a visitor chat removes notes on the deleted events.
- **Compare** freezes totals over an inclusive span of saved valley days. Give each capture a private label. The table shows the second period minus the first. The selector lists the latest 100 captures in this world. Export sends only numeric counts and day numbers. Keep private evidence separate if comparing independent saves.
- **Costs** lists all 50 residents including those with no calls. Pick a UTC date to inspect attempts, backups, unsuccessful requests and missing prices. Enter the invoice amount attributable to that provider, day and world. Variance is billed minus known estimates and stays unknown if any cost is missing. This is manual reconciliation. A blank invoice clears it. The server keeps reservations even when an attempt fails. The live daily ceiling includes the configured external trial allowance. Reconciliation cannot increase the allowance.

### Model controls

Under **System** or a resident’s record, choose a scope, task and model. Personal task and personal default take priority, followed by pilot task and pilot default for the first five, then town task and town default. Inherit removes that setting. A visitor safety task inherits the visitor route within the same scope if absent. A missing safety verdict fails closed. The permanent valley retains its original direct-chat pilot fallback when no personal or town route applies. Negotiation shares the conversation route. Reflection, scheduling and physical movement stay local.

The default failure path stays local. An optional priced backup can receive the same instructions and context once on a missing key, timeout, transport error, 429 or 5xx. A refused answer, safety block, invalid choice, price or budget problem never triggers cross-provider retry. Both requests consume capacity when sent. Guest hosts must store their own supported keys. **Residents → Effective routes** shows source, backup, availability and last successful task response since task tracking began. Older calls appear as legacy usage. **System → Stop paid inference** persists across restarts and preserves configured routes while daily life continues. Already dispatched calls may still be billed.

See [the validation report](validation.md) for cohort measurements and limitations.
