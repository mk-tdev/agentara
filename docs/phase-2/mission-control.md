# Mission Control · operator experience

The [Phase 2E operator guide](local.md#owner-controls) lists the available controls and where to find them. Live provider checks require confirmation. Acknowledging an alert, browsing memory and comparing revisions are read-only with respect to resident activity.

[Phase 2 plan](../../PHASE_2_IMPLEMENTATION_PLAN.md) · [50 residents](residents.md) · [Architecture](architecture.md) · [Launch](operations.md)

The [current local console](local.md) runs at [/mission](http://127.0.0.1:4174/mission). The studies below describe the broader design target.

**What the page opens on now.** The studies below were too much to take in at once. The first screen is a picture of the valley with the residents moving on it. Everything else waits for a click.

- **The picture.** Faces stand where the residents are. Light follows the town clock, and live conversations show as speech bubbles. A small badge marks a purchase, a plan, a warmer or cooler feeling. The buttons below pick out who is talking, getting together or asleep. Scroll to zoom and drag to move.
- **A mind.** Click a face. Its brain holds memories, people, places, wishes and what the resident has never said aloud. A larger bubble matters more, and bare folds are room to grow. Point at a person to see every memory that involves them. Click any bubble for the whole story.
- **A group.** Shift-click faces, or press + in **Find**, then **See them together**. **Find** also lists households, workplaces and whoever is talking now. Thick red lines are close, blue lines are at odds. Click a line to read both sides and every word between them.
- **The workshop.** Life records, prompts, transcripts, observation, plans, keys and spending are where they were, one button away.

Addresses such as `/mission#mind-28` and `/mission#group-5-6-7` open directly. The build paints the map from the town's own roads and roofs, so it always matches the 3D valley.

**A separate app for the owner.** Mission Control has its own page, code and address, apart from the valley. It is built to watch the society and learn from it, and it hides nothing about the residents from the owner.

**Design study** · The two screens below are static proposals. They use the real roster, projected valley geography and Petra's existing [Rocketbox character mesh](../../assets/LICENSES.md). The positions, life events, IDs, sample messages and provider assignments illustrate a future session. No live records or visitor chats appear here. The pictures were drawn before two decisions: the pilot now has Mei Tanaka instead of Jonas Keller, and there are no phones. Read each message in them as a note or as something said in person.

## 1. Open on the valley

![Mission Control with all 50 names, a topographic valley view, the five highlighted pilot residents, an event log and Petra Novak's selected record](mission-control.png)

[Open the full-size valley study](mission-control.png)

The first screen answers **Where is everyone, what changed, and whose story should I follow?** The valley stays visible. One selected person connects the roster, a marker, the event log and an inspector. The five pilot residents carry the hybrid indicator. The other 45 still move and accumulate ordinary life records.

- **Left rail.** Display all 50 names in permanent display-code order on a wide screen. Search by first or last name, role, household, location or code. Filter by cohort, school, shift, conversation, group plan, offline model or attention needed. Show tourists and visitor separately. Status text remains available without color.
- **Terrain.** Draw directly from the shared terrain, roads, shore, buildings, trails and room entrances. Toggle people, shared plans, route history, gatherings, transport and weather. A selected resident gets a bearing marker, nameplate, active route and destination. Clusters resolve into people, then a floor plan or ferry deck. Never stack indoor coordinates at the valley origin.
- **Track.** Select a name, a marker, a network node or a message sender. Keep that identity selected across workspaces. Follow opens the actual valley camera. Pin up to three names for comparison. Return to the previous zoom and time on exit.
- **Right rail.** Current location and observation age, personal objective, next commitment, household, inference mode, provider health and actions to follow, inspect or configure. Waiting, asleep, visiting, thinking and provider unavailable are distinct conditions.
- **Bottom log.** Show a chronological stream filtered to the current lens. Freeze scrolling on inspection, count new events and offer Return to live. A location opens the map, a person opens their record, a plan opens its negotiation. Group repeated alerts and keep routine footsteps out of the log.

The operator can scrub history without pausing the simulation. When viewing the past, show the selected time and a prominent **History** indicator. Keep the current clock separately visible. Disable mutations in history. Jumping the actual valley clock is a separate owner command with a preview of affected commitments.

## 2. Open a whole life

![Petra's life record with 12 days on a timeline, day events, an inspected message, related evidence and individual configuration](life-record.png)

[Open the full-size life record](life-record.png)

The second screen answers **What happened, what did this person know, and why did their plans change?** It is the same resident from the first screen. The left rail becomes their identity, the map becomes their life and the right rail explains the selected evidence. The operator can move back to the map without losing the selected event.

### Dossier contents

| Lens | Contents and interaction |
|---|---|
| Identity and household | Authored biography, portrait, age, home, family, role, shift, temperament, speaking style, milestones, days observed, local or hybrid mode and profile change history. Clearly mark authored facts. |
| Timeline | From first recorded day to now. Zoom from year to season, week, day and event. Filter by person, place, source, outcome or missing time. Search aliases and earlier names. Compare any two days. |
| Current life | Needs, intentions, goals, current activity, travel progress, wallet and upcoming calendar. Show the timestamp and source of each value. Do not infer mood from a position marker. |
| Memory | Episodic memories, remembered facts, doubts, corrections, reflections and promises. Open sources, inspect who knew what at the time, and see when a memory influenced a choice. |
| People | Household, authored ties, colleagues, visitor, acquaintances and traveling contacts. Toggle direction, compare trust and reliability over time, then open the event behind a change. |
| Conversations and letters | Speech, letters, passed word and public notices. Show speakers, listeners, who carried a letter, when it was left and read, invitations and whether the person was present. Distinguish authored dialogue from a summary. |
| Plans | Proposals, revisions, replies, accepted times, alternate routes, attendance, cancellations, missed obligations and reasons. Compare agreement with the actual route taken. |
| Work and money | School or work attendance, pay, purchases, pass expiry, failed orders and receipts. Separate earned income, opening balance and spending. Never duplicate a transaction on replay. |
| Decisions | Trigger, available alternatives, vetoed choices, brief rationale, evidence, local rule or model, template revision, latency, cost and executed result. No hidden model reasoning. |
| Configuration | Effective provider, model and task overrides, persona and prompt revisions, permissions, autonomy, memory retention, limits, testing, changes and rollback. |

**Completeness rule.** Make every retained meaningful event reachable, including quiet days and rejected plans. The current 16-entry stream and recent chat window cannot provide this. Page the durable life index. Preserve the original evidence when creating memory summaries. Clearly distinguish written background, imported fragments, observed events, reports, estimates, redactions and unknown intervals. Never invent history to fill a gap.

### Walkthrough to test the design

1. Find **R-029 Petra Novak** on the map. Follow her from the Ranger Cabin toward the forest clearing.
2. Open day 12. Select the note about the trail that Kenji left at the Ranger Cabin. Inspect when he left it and when Petra read it.
3. Open Petra's earlier 11:20 observation. Verify that the note prompted a reply, not the earlier inspection. Inspect the selected evidence and effective negotiation model when the reply exists.
4. Open plan P-018. Kenji and Kofi confirmed the training walk for 17:00 the following day. Petra is an adviser. Advice alone must never mark her as an attendee.
5. Switch to Kofi's perspective. Show what he heard and any invitation he received. Exclude Kenji's note to Petra unless one of them told him about it.
6. Jump to the real outcome after the plan ends. If they turn around early, show the actual furthest checkpoint. Check the resulting memories independently.
7. Change Petra's negotiation model. Compare the previous configuration with the new effective route. Verify existing calendar entries, the record of the earlier model and the other 49 people's settings remain unchanged.

## 3. Other workspaces

**Network.** Start from a person or household and expand one relationship at a time. Use directed links for remembered trust and delivery. Separate authored family, observed interaction, mutual plan and reported claim. A time comparison highlights new and changed relationships. Select an edge to inspect its evidence. Trace a rumor through actual deliveries and distinguish what each recipient heard.

**Plans.** Combine calendar and route overlays. Group by today, upcoming, waiting for reply, at risk, interrupted and completed. Inspect shifts, reserved windows, travel buffers, missed ferry risk and who is still needed. Highlight a conflict without resolving it for the residents.

**System.** Show simulation tick delay, stream age, database health, queue age, failed jobs, inference budget, provider health, restore point and active release. Every warning links to affected residents or a recovery step. Separate “Pause inference”, “Pause valley” and “Inspect history”. Pausing inference lets local life continue. Acknowledge an alert without hiding an ongoing fault.

**Conversations.** Read any exchange, live or later, as a plain transcript with the time and place. Show who was present, who overheard, and what each person did with it afterward. Private ones are marked, and open like the rest.

**Learn.** This is where watching turns into understanding.

- **Daily digest.** One readable page for each town day: who met, what was agreed, what changed between people and what was unusual. Every sentence links to its evidence.
- **Cause and effect.** Pick any event and walk backward to what led to it, or forward to what came of it.
- **Follow a piece of news.** See how it moved through town, who retold it and how it changed on the way.
- **Compare.** Two days, two people, two models, or the same day run again from the same seed with one thing changed.
- **Patterns.** Who starts conversations, who is left out, whose promises hold, what people talk about, and how much each choice cost.
- **Your notes.** Bookmark a moment, write down what you noticed and find it again later.
- **Export.** Save a day, a person or a conversation as readable text, or as data for a spreadsheet.

A digest written by a model is optional, counts toward the spending limit and is marked as a summary.

## 4. Configuration workflow

| Scope | Controls |
|---|---|
| Town | Default inference mode, provider connection and model, task defaults, enabled cohort, schedule, concurrency, hard cost ceilings, retention, unattended operation and emergency stop. |
| Cohort | Preview a bulk policy for the selected people. Show inherited fields, personal exceptions and residents who would start or stop sending data. |
| Person | Local only, inherit or override. Configure provider and model, task exceptions, approved fallbacks, channel permissions, activity limits, goals and editable persona overlay. |
| Task | Separate visitor conversation, resident conversation, deliberation, negotiation and reflection. Display the winning setting and each overridden layer. |
| Connection | Label, endpoint policy, secret reference, model IDs, capability tests, quota, pricing, timeout and last successful check. Never echo a stored credential. |

Begin with one provider. From stage 2.8, support OpenAI, Anthropic Claude, Ollama Cloud and Google Gemini on the same screen. An operator can choose one model for everyone, override only one resident or route a single task differently. Always show both provider and actual model ID in the detailed editor. A provider family alone is an incomplete selection.

**Edit flow** · Draft → validate → compare effective policies → preview a synthetic event → review people, data destinations and estimated cost → publish a revision → verify or roll back. Changing the default preserves exceptions. A separate bulk reset explicitly lists lost exceptions. Changing provider never enrolls someone. A human-confirmed change is recorded as an operator event, never as a resident decision.

Keep active and draft prompts side by side. Highlight altered variables, inherited text and missing values. Show a redacted context preview with evidence references and token usage. A sandbox preview cannot spend valley money, send messages or change a relationship. Live model tests have a separate, labeled cost. Protect identities, age constraints, system permissions and receipts from prompt edits.

**Memory management.** Allow source inspection, correction with provenance, privacy deletion and reprocessing a faulty summary. Preview consequences for derived notes, search indexes, exports and activity summaries. Never rewrite the event log to present an operator correction as something the resident originally knew. For deletion, retain a non-content tombstone where permitted and apply the deletion register to any restored backup.

## 5. Visual language

Use the compositional discipline of a military operations room and the sparse, high-contrast targeting graphics associated with Samaritan in *Person of Interest*. Give Agentara its own symbol, terrain and typography. Keep the visitor's alpine interface separate.

| Element | Direction |
|---|---|
| Surface | Ink **#111C23**, graphite **#19262F**, map paper **#F3F6F4**, slate **#526772**. A pale map sits between dark operator rails. |
| Focus | A single geometric red marker **#D43536**, open corner brackets and a fine leader line identify the selected person. Use a deeper red for small text when contrast requires it. |
| State | Mint **#76DDC0** on dark panels for a healthy live connection. Amber **#FFBD62** for unresolved work. Always pair color with shape and text. |
| Type | Narrow, bold headings for identity, a readable sans serif for dialogue and a monospaced face for time and coordinates. The studies use local fonts. Choose distributable equivalents for the product. |
| Motion | Carry the selected name from index to dossier in one short transition. Keep clocks stable, respect reduced motion and avoid decorative glitch or flashing effects. |
| Layout | Desktop first. At wide widths expose all 50 names in two columns. On narrower screens use one searchable rail and a collapsible evidence drawer. No hidden controls that require hover. |
| Access | Full keyboard traversal, visible focus, text equivalents for map and graph, scalable text and tested contrast. Scope shortcuts to this console and suspend them in text fields. |

**Wireframe decision.** A wall of 50 equal cards obscures location and wastes space when the operator studies one person. Use the persistent index, map and evidence rail for the whole valley. On selection preserve the same geometry and replace the center with a lifetime timeline.

## 6. A separate app, and who may open it

- **Its own address.** The same Node process serves it on a second local port, proposed 4174, while the valley stays on 4173. The browser then treats them as two sites, and the album on the valley's address is not disturbed.
- **Its own code.** It has a separate build and does not load the 3D valley. It shares only the map, roster and calendar data.
- **Its own window.** Follow in valley opens or focuses the valley's window on that person. Closing either one leaves the other running.
- **Running the town from here.** Opening Mission Control does not start the clock. A Run button lets the town live while you watch from here, without the valley open. Closing the last window saves and pauses.
- **Later.** It can be packaged as a desktop app from the same code.

Mission Control is an owner workspace. The owner sees everything about every resident. The rules below protect that view from everyone else. Keep the visitor interface on its own filtered API and event feed. Provide a read-only observer role and a separately authorized operator role. Never turn browser inspection into a way to read private prompts through the ordinary valley endpoint. Keep private material out of public news, autocomplete, counts and error messages.

- [ ] All 50 residents are searchable and each name opens exactly one correct record, including people outside the pilot.
- [ ] Every linked artifact respects the selected world, person, audience and time. Switching between people clears stale evidence.
- [ ] Returning from a historical view cannot accidentally change the live world.
- [ ] A 100-day dossier opens progressively and retains scroll position while new events arrive.
- [ ] A failed provider, a long queue, an unavailable database and an ordinary sleeping resident look different.
- [ ] Every conversation, letter and memory of every resident can be opened by the owner, including those marked private.
- [ ] Opening, using or closing Mission Control never changes what a resident or the visitor character knows.
- [ ] The visitor cannot retrieve operator data by replaying a request, guessing an event ID or subscribing to the privileged stream.
- [ ] A configuration conflict shows a comparison. Repeated submissions cannot double-publish. Rollback restores policy while preserving life history.
- [ ] The controls remain usable by keyboard at small screen widths and at 200% zoom.
