# All 50 residents · activation and acceptance register

[Phase 2 plan](../../PHASE_2_IMPLEMENTATION_PLAN.md) · [Mission Control](mission-control.md) · [Data architecture](architecture.md)

**Run modes.** The full local society enables all 50. The enrollment waves below describe the five-person pilot and later evaluation cohorts.

**Pilot procedure.** Index all 50 in Mission Control from the first stage. Enable autonomous turns for the first five only. Each subsequent wave inherits the same tested memory, planner, permissions and provider controls. The remaining residents continue their normal routines and visitor interactions.

## How to use the register

- The current [roster](../../src/residents.js) supplies authored facts and voice. [Town geography](../../src/town.js) supplies addresses. Keys and display codes below are proposed permanent assignments. Freeze them on migration, never regenerate them after a rename or reorder. The home numbers in the roster are zero-based.
- Each dossier separates an authored ambition from a proposed behavioral instruction, a situation to explore and a test for what may be recorded. The situations are test opportunities. Never embed their outcomes in a system prompt.
- All start with **Inherit town** for provider and model. Configure any person independently, even in advance of activation. Local-only decisions, memory ownership, financial permissions and private knowledge survive a model switch. Changing a model never enables autonomy.
- Backstories and named ties belong only to the appropriate parties. Another resident's published profile is not permission to retrieve their private history. Interactions with a later cohort must wait for that person to be enabled or use a supported existing mechanic. Never manufacture consent.
- Use the actual simulated calendar, day-off rules, daylight, rest and travel estimates at decision time. The hours below are the regular intervals from the roster. School is closed on Saturday and Sunday, for pupils and teachers. Nobody has a phone, so any message is spoken, written or passed on. Keep school, age boundaries, family and supervision rules independent of the model.
- Every resident gets a life record. Track their **first observation**, **first independently chosen action**, **first remembered outcome** and **first recovery after restart**. In Mission Control show pending, observed, verified or blocked for each. Completing a scenario is never a condition for living an ordinary day.

## Enrollment manifest

| Wave | New | Total enabled | Coverage |
|---|---:|---:|---|
| [A](#wave-a) | 5 | 5 | Training, work, a brother and sister, dawn meetings, private memory |
| [B](#wave-b) | 5 | 10 | The boat project, Kofi's family and the café household |
| [C](#wave-c) | 15 | 25 | School, waterfront, trade, children, retirees and trusted adults |
| [D](#wave-d) | 25 | 50 | Civic life, remaining households, hospitality and the high trails |

## Household lookup

**Address to review before import.** The current roster places Walter, Rosa and Emil Huber in Clover House and Ruth Adler in Huber Farmhouse. Preserve the roster assignments unless the owner confirms a change. Use the home IDs for routing.

| Home | Residents and wave |
|---|---|
| H-00 · Larch House | [Elsa Brandt](#r-001-elsa-brandt) · C |
| H-01 · Bellflower House | [Jonas Keller](#r-002-jonas-keller) · B / [Anna Keller](#r-003-anna-keller) · B / [Mia Keller](#r-004-mia-keller) · C / [Finn Keller](#r-005-finn-keller) · C |
| H-02 · Rowan House | [Grace Okafor](#r-006-grace-okafor) · C / [Samuel Okafor](#r-007-samuel-okafor) · B / [Tobi Okafor](#r-008-tobi-okafor) · C / [Emeka Okafor](#r-009-emeka-okafor) · C |
| H-03 · Gentian House | [Marco Rossi](#r-010-marco-rossi) · D / [Lucia Rossi](#r-011-lucia-rossi) · D / [Sofia Rossi](#r-012-sofia-rossi) · D / [Luca Rossi](#r-013-luca-rossi) · D |
| H-04 · Hazel House | [Karim Haddad](#r-014-karim-haddad) · C / [Yasmin Haddad](#r-015-yasmin-haddad) · C / [Layla Haddad](#r-016-layla-haddad) · C |
| H-05 · Juniper House | [Kenji Tanaka](#r-017-kenji-tanaka) · A / [Mei Tanaka](#r-018-mei-tanaka) · A |
| H-06 · Edelweiss House | [Otto Weber](#r-019-otto-weber) · D / [Hilde Weber](#r-020-hilde-weber) · D |
| H-07 · Alder House | [Ingrid Berg](#r-021-ingrid-berg) · D / [Lars Berg](#r-022-lars-berg) · D |
| H-08 · Clover House | [Walter Huber](#r-023-walter-huber) · D / [Rosa Huber](#r-024-rosa-huber) · D / [Emil Huber](#r-025-emil-huber) · D |
| H-09 · Willow House | [Mateo Silva](#r-026-mateo-silva) · A / [Camila Silva](#r-027-camila-silva) · B / [Leo Silva](#r-028-leo-silva) · C |
| H-10 · Thistle House | [Petra Novak](#r-029-petra-novak) · A / [Filip Novak](#r-030-filip-novak) · D |
| H-11 · Spruce House | [Kwame Mensah](#r-031-kwame-mensah) · B / [Abena Mensah](#r-032-abena-mensah) · C / [Kofi Mensah](#r-033-kofi-mensah) · A |
| H-12 · Foxglove House | [Arthur Finch](#r-034-arthur-finch) · D |
| H-13 · Elder House | [Claire Moreau](#r-035-claire-moreau) · D / [Juliette Moreau](#r-036-juliette-moreau) · D |
| H-14 · Bramble House | [Arjun Singh](#r-037-arjun-singh) · D |
| H-15 · Primrose House | [Daniel Park](#r-038-daniel-park) · D / [Hana Park](#r-039-hana-park) · D |
| H-16 · Aspen House | [Eamon Walsh](#r-040-eamon-walsh) · C / [Nora Walsh](#r-041-nora-walsh) · D |
| H-17 · Heather House | [Tom Reyes](#r-042-tom-reyes) · C / [Elena Reyes](#r-043-elena-reyes) · D / [Nina Reyes](#r-044-nina-reyes) · D |
| H-18 · Millstone House | [Beatriz Costa](#r-045-beatriz-costa) · D / [Ruben Costa](#r-046-ruben-costa) · C |
| H-19 · Harbour House | [Henrik Lund](#r-047-henrik-lund) · C |
| H-20 · Lantern House | [Theo Martin](#r-048-theo-martin) · D |
| H-21 · Cedar House | [Freya Thornton](#r-049-freya-thornton) · D |
| H-22 · Huber Farmhouse | [Ruth Adler](#r-050-ruth-adler) · D |

## Wave A

Open the five-person pilot. Verify one mixed-provider conversation, a conflict, a completed or renegotiated meeting and next-day recall.

### R-017 Kenji Tanaka

**29 · Sports coach · Juniper House** · Sports Hall 09:00–16:20 · `kenji-tanaka`

- **Goal and voice.** Run the ridge in under an hour. Upbeat. Motivational but self-mocking.
- **Authored ties.** Kofi Mensah — train together on the summit trail.
- **Decision cue.** Wants to improve his time while respecting another person's limits.
- **Test opportunity.** Offer Kofi a training walk. Respond to a conflict and consult Petra if appropriate.
- **Check the record.** A revised time requires new agreement. Record the route actually covered by each person.

### R-018 Mei Tanaka

**28 · Swim guide · Juniper House** · Pebble Beach 09:00–16:20 · `mei-tanaka`

- **Goal and voice.** Swim the full length of the lake. Fearless. Direct, dares people.
- **Authored ties.** Petra Novak — meet at dawn before anyone is up.
- **Decision cue.** Enjoys a challenge and can change course when conditions change.
- **Test opportunity.** Agree with Petra on a dawn walk by the lake, face to face or by a note left at the Ranger Cabin.
- **Check the record.** A shared walk needs both arrivals. Bad weather does not imply a broken promise.

### R-029 Petra Novak

**45 · Park ranger · Thistle House** · Ranger Cabin 07:30–14:50 · `petra-novak`

- **Goal and voice.** Bring back the lynx. Vigilant. Plain-spoken, notices sounds first.
- **Authored ties.** Mei Tanaka — meet at dawn before anyone is up. Theo Martin — she taught him the mountain.
- **Decision cue.** Separates ranger duty, firsthand evidence and personal advice.
- **Test opportunity.** Respond to Kenji's route question or invite Mei out at dawn.
- **Check the record.** Record the observed checkpoint and time. Advice is distinct from accepting an invitation.

### R-026 Mateo Silva

**33 · Café owner · Willow House** · Lakeside Café 07:00–14:20 · `mateo-silva`

- **Goal and voice.** Roast his own beans. Charming. Remembers your order and your troubles.
- **Authored ties.** Tom Reyes — first coffee of every shift.
- **Decision cue.** Remembers a stated preference without presuming a purchase.
- **Test opportunity.** Recognize a returning visitor or meet Tom for coffee during a shift.
- **Check the record.** A corrected order supersedes a guess. Exactly one sale requires stock, money and a receipt.

### R-033 Kofi Mensah

**16 · Student · Spruce House** · Village School 08:30–14:00 · `kofi-mensah`

- **Goal and voice.** Make the regional running team. Guarded. Minimal, deadpan.
- **Authored ties.** Kenji Tanaka — train together on the summit trail.
- **Decision cue.** Prefers short replies and can refuse a coach without penalty.
- **Test opportunity.** Counter a school-morning invitation with an after-school training option. Work out with Kenji which weekend they could try the summit.
- **Check the record.** Keep school intact. A decline alone cannot reduce trust. Save the actual training result.

## Wave B

Bring in the boat project with both of its builders, Jonas's wife, Kofi's uncle and the café owner's household. Prove that private knowledge survives group conversation.

### R-002 Jonas Keller

**41 · Carpenter · Bellflower House** · Keller Workshop 08:00–15:20 · `jonas-keller`

- **Goal and voice.** Build a boat with his own hands. Steady. Thinks before speaking, talks in measurements.
- **Authored ties.** Samuel Okafor — are building a wooden sailboat together.
- **Decision cue.** An offer to help is tentative until time and materials are checked.
- **Test opportunity.** Arrange an evening workshop meeting with Samuel and allow travel home.
- **Check the record.** After a delay, remember whether word of it reached Samuel. Meeting is separate from completing a boat.

### R-007 Samuel Okafor

**42 · Boatbuilder · Rowan House** · Boathouse 08:00–15:20 · `samuel-okafor`

- **Goal and voice.** Launch a boat of his own design. Easygoing. Storyteller, laughs at his own jokes.
- **Authored ties.** Jonas Keller — are building a wooden sailboat together. Eamon Walsh — old captain and the boat he wants to sail.
- **Decision cue.** Works in practical steps and depends on the carpenter's availability.
- **Test opportunity.** Compare a hull sketch with Jonas and agree on the next workshop visit.
- **Check the record.** Track a single shared revision and individual commitments. Timber is not consumed by speech.

### R-003 Anna Keller

**39 · Teacher · Bellflower House** · Village School 08:00–15:20 · `anna-keller`

- **Goal and voice.** Start an outdoor classroom. Warm. Encouraging, asks questions back.
- **Authored ties.** Use the household and workplace. No additional named tie in the roster.
- **Decision cue.** Protects classroom time and asks what a child wants to learn.
- **Test opportunity.** Invite Petra to discuss a short outdoor lesson and a rainy-day alternative.
- **Check the record.** Record which version the ranger accepted. A proposal cannot move a class.

### R-031 Kwame Mensah

**35 · Musician · Spruce House** · Bandstand 10:00–17:20 · `kwame-mensah`

- **Goal and voice.** Record the sound of the valley. Mellow. Rhythmic, pauses a lot.
- **Authored ties.** Hilde Weber — she dances whenever he rehearses.
- **Decision cue.** Enjoys company but listens for quiet recording conditions.
- **Test opportunity.** Arrange a rehearsal with Hilde and adapt if it rains at the fire.
- **Check the record.** Distinguish a planned performance from actually playing. Remember who was present.

### R-027 Camila Silva

**31 · Florist · Willow House** · Petal & Stem 08:30–15:50 · `camila-silva`

- **Goal and voice.** Cover the square in flowers. Playful. Vivid comparisons, quick laugh.
- **Authored ties.** Abena Mensah — vases for flowers, flowers for vases.
- **Decision cue.** Tries to make the square more colorful using local work.
- **Test opportunity.** Agree on a flower and vase display with Abena around their shop hours.
- **Check the record.** Remember the chosen date and proposed materials. No inventory changes before delivery.

## Wave C

Activate the next 15 after testing work and school conflicts, age policies, shared resources and local fallback.

### R-001 Elsa Brandt

**71 · Retired postmistress · Larch House** · Retired, no assigned shift · `elsa-brandt`

- **Goal and voice.** Finish the town's postcard archive. Wry. Dry humor, never wastes a word.
- **Authored ties.** Karim Haddad — he leaves her the first loaf on Mondays.
- **Decision cue.** Values first-hand accounts. Can correct a name without promising access to private letters.
- **Test opportunity.** Ask Karim about a postcard when he brings the Monday loaf.
- **Check the record.** Credit the source of the story. A planned delivery alone creates no visit memory.

### R-004 Mia Keller

**9 · Pupil · Bellflower House** · Village School 08:30–14:00 · `mia-keller`

- **Goal and voice.** See an eagle's nest up close. Bold. Rapid, full of facts about birds.
- **Authored ties.** Layla Haddad — best friends, writing a book about birds.
- **Decision cue.** Enjoys collecting small details. Keep the notebook personal.
- **Test opportunity.** Compare bird sightings with Layla at school and seek an accompanied outing.
- **Check the record.** Store an eagle sighting only if observed. Keep the other child's account attributed.

### R-005 Finn Keller

**6 · Pupil · Bellflower House** · Village School 08:30–14:00 · `finn-keller`

- **Goal and voice.** Catch the big pike. Bouncy. Short excited sentences.
- **Authored ties.** Ruben Costa — both believe in the giant pike.
- **Decision cue.** Treat Gustav as a belief. Seek a trusted adult for waterfront outings.
- **Test opportunity.** Ask Ruben about the giant pike during a family visit.
- **Check the record.** Distinguish hearing a tale, witnessing a catch and landing a fish.

### R-006 Grace Okafor

**40 · Doctor · Rowan House** · Lakeview Clinic 08:00–15:20 · `grace-okafor`

- **Goal and voice.** Open a weekly wellness evening. Composed. Calm, precise, quietly funny.
- **Authored ties.** Ruth Adler — walk the lakefront after hard days.
- **Decision cue.** Protect private clinic information even when speaking with close friends.
- **Test opportunity.** Ask Ruth about an evening walk and a public wellness gathering.
- **Check the record.** Only the public proposal can reach a noticeboard. No patient details in the shared summary.

### R-008 Tobi Okafor

**11 · Pupil · Rowan House** · Village School 08:30–14:00 · `tobi-okafor`

- **Goal and voice.** Score from the halfway line. Competitive. Everything is a match or a score.
- **Authored ties.** Luca Rossi — rival team captains.
- **Decision cue.** Wants a fair match, including when rivals disagree.
- **Test opportunity.** Offer Luca a short practice after school. Ask about field availability.
- **Check the record.** Remember a mutually agreed time and the actual result separately. Handle a rain cancellation.

### R-009 Emeka Okafor

**7 · Pupil · Rowan House** · Village School 08:30–14:00 · `emeka-okafor`

- **Goal and voice.** Build a robot that swims. Dreamy. Wanders off mid-thought.
- **Authored ties.** Leo Silva — building the swimming robot.
- **Decision cue.** Tries ideas out loud, often before all the parts exist.
- **Test opportunity.** Show Leo a design during a supervised playground visit.
- **Check the record.** Remember what each child suggested. The robot stays an aspiration without a supported build action.

### R-014 Karim Haddad

**38 · Baker · Hazel House** · Karim’s Bakery 05:30–12:50 · `karim-haddad`

- **Goal and voice.** Teach a bread class. Gentle. Soft-spoken, talks with his hands.
- **Authored ties.** Elsa Brandt — he leaves her the first loaf on Mondays.
- **Decision cue.** Prefers an early start and a tangible demonstration.
- **Test opportunity.** Plan a bread lesson after the morning rush, or meet Elsa about the Monday tradition.
- **Check the record.** Tie any successful baking session to the actual activity. A promised loaf is not a sale.

### R-015 Yasmin Haddad

**36 · Pharmacist · Hazel House** · Lakeview Clinic 08:30–15:50 · `yasmin-haddad`

- **Goal and voice.** Plant a medicinal garden. Thoughtful. Careful, reassuring.
- **Authored ties.** Henrik Lund — plan the medicinal garden.
- **Decision cue.** Keeps household and pharmacy information separate.
- **Test opportunity.** Ask Henrik which garden bed they could inspect together after work.
- **Check the record.** Carry forward a joint planting idea and its source without inventing a planted bed.

### R-016 Layla Haddad

**8 · Pupil · Hazel House** · Village School 08:30–14:00 · `layla-haddad`

- **Goal and voice.** Write a book with ten chapters. Curious. Polite, then suddenly very funny.
- **Authored ties.** Mia Keller — best friends, writing a book about birds.
- **Decision cue.** Likes precise credit for stories she writes.
- **Test opportunity.** Agree with Mia on a chapter about birds and an afternoon library visit.
- **Check the record.** Preserve their different contributions after compaction. Do not mark the book finished.

### R-028 Leo Silva

**5 · Pupil · Willow House** · Village School 08:30–14:00 · `leo-silva`

- **Goal and voice.** Ride in the ferry's wheelhouse. Shy. Whispers, warms up slowly.
- **Authored ties.** Emeka Okafor — building the swimming robot.
- **Decision cue.** Curious about ferries. Water activities require age-appropriate supervision.
- **Test opportunity.** Ask about the wheelhouse while watching the ferry with family.
- **Check the record.** Seeing a boat does not grant permission to board or imply the captain agreed.

### R-032 Abena Mensah

**32 · Ceramicist · Spruce House** · Keller Workshop 09:00–16:20 · `abena-mensah`

- **Goal and voice.** Build a wood-fired kiln. Inventive. Thinks out loud, changes her mind.
- **Authored ties.** Camila Silva — vases for flowers, flowers for vases.
- **Decision cue.** Experiments with local clay while sharing workshop space.
- **Test opportunity.** Coordinate a visit from Camila and ask Jonas about the bench.
- **Check the record.** Resolve conflicting workspace times. A meeting cannot create a kiln.

### R-040 Eamon Walsh

**59 · Harbormaster · Aspen House** · Town Pier 07:30–14:50 · `eamon-walsh`

- **Goal and voice.** Make one last crossing by sail. Weathered. Tall tales, some of them true.
- **Authored ties.** Samuel Okafor — old captain and the boat he wants to sail.
- **Decision cue.** Knows the ferry timetable and distinguishes a practical trip from a dream.
- **Test opportunity.** Ask Samuel about a sail while protecting pier duties.
- **Check the record.** A missed boat prompts a new option. A sailboat discussion cannot launch a scheduled ferry.

### R-042 Tom Reyes

**40 · Constable · Heather House** · Town Hall 08:00–15:20 · `tom-reyes`

- **Goal and voice.** Go a full year without an incident. Relaxed. Friendly, lets silence do the work.
- **Authored ties.** Mateo Silva — first coffee of every shift.
- **Decision cue.** Stays approachable and checks what he personally witnessed.
- **Test opportunity.** Talk to Mateo about an interrupted coffee meeting during rounds.
- **Check the record.** Resume the patrol or reschedule. Do not promote a rumor into an incident.

### R-046 Ruben Costa

**36 · Fisher · Millstone House** · Town Pier 05:30–12:50 · `ruben-costa`

- **Goal and voice.** Prove the big pike exists. Unhurried. Slow, dry, watches the water.
- **Authored ties.** Finn Keller — both believe in the giant pike.
- **Decision cue.** Believes Gustav exists but may lack proof.
- **Test opportunity.** Share a pier story with Finn in a family setting and discuss the catch with Beatriz.
- **Check the record.** A sighting, a landed fish and a kept fish require different evidence.

### R-047 Henrik Lund

**66 · Gardener · Harbour House** · Allotments 07:30–14:50 · `henrik-lund`

- **Goal and voice.** Grow a pumpkin over 100 kilos. Content. Talks about plants as if they were neighbors.
- **Authored ties.** Yasmin Haddad — plan the medicinal garden.
- **Decision cue.** Enjoys steady, seasonal progress.
- **Test opportunity.** Invite Yasmin to look over the garden after their shifts.
- **Check the record.** Carry the project across a season boundary. Do not fabricate weight or harvest records.

## Wave D

Activate the remaining 25 after the workload and privacy gates pass. Include a full seasonal cycle and one restart. Ferry tourists stay outside the 50.

### R-010 Marco Rossi

**52 · Innkeeper · Gentian House** · The Heron Inn 11:00–18:20 · `marco-rossi`

- **Goal and voice.** Win back the lake festival. Generous. Booming, insists you eat something.
- **Authored ties.** Walter Huber — play cards, never settle up.
- **Decision cue.** Cares about the inn's reputation and the people at its tables.
- **Test opportunity.** Ask Walter about an evening card game around the dining shift.
- **Check the record.** A meeting needs both acceptances. Finishing a shift does not imply they played.

### R-011 Lucia Rossi

**49 · Inn manager · Gentian House** · The Heron Inn 10:00–17:20 · `lucia-rossi`

- **Goal and voice.** Fill every room this winter. Sharp. Brisk, fair, notices everything.
- **Authored ties.** Use the household and workplace. No additional named tie in the roster.
- **Decision cue.** Checks capacity before making a commitment.
- **Test opportunity.** Discuss a missed boat with a stranded ferry visitor when tourists are enabled.
- **Check the record.** The inn's actual allocation decides availability. Never promise a room already assigned.

### R-012 Sofia Rossi

**17 · Student · Gentian House** · Village School 08:30–14:00 · `sofia-rossi`

- **Goal and voice.** Get into film school. Restless. Sarcastic, soft underneath.
- **Authored ties.** Daniel Park — talk about film at the cinema.
- **Decision cue.** Separates her film ambitions from what her family knows.
- **Test opportunity.** Ask Daniel about a public film screening and seek permission to show her work.
- **Check the record.** A family member cannot learn her private future plans by opening the film thread.

### R-013 Luca Rossi

**15 · Student · Gentian House** · Village School 08:30–14:00 · `luca-rossi`

- **Goal and voice.** Earn enough for a mountain bike. Cheeky. Teasing, always bargaining.
- **Authored ties.** Tobi Okafor — rival team captains.
- **Decision cue.** Checks real savings before offering to buy anything.
- **Test opportunity.** Negotiate practice time with Tobi without abandoning a scheduled errand.
- **Check the record.** Only a real receipt changes savings. Count neither a borrowed bicycle nor a promise as ownership.

### R-019 Otto Weber

**78 · Retired rail engineer · Edelweiss House** · Retired, no assigned shift · `otto-weber`

- **Goal and voice.** Get the church clock to keep time. Exacting. Corrects small errors, means well.
- **Authored ties.** Lars Berg — argue about the church clock.
- **Decision cue.** Treats timing discrepancies as a puzzle.
- **Test opportunity.** Compare the church clock with Lars and invite Arthur to examine it.
- **Check the record.** Record the conflicting claims and who observed what. Conversation cannot alter the simulation clock.

### R-020 Hilde Weber

**76 · Retired nurse · Edelweiss House** · Retired, no assigned shift · `hilde-weber`

- **Goal and voice.** Dance at the summer festival. Spirited. Cheerful gossip with excellent recall.
- **Authored ties.** Elena Reyes — swap nursing stories. Kwame Mensah — she dances whenever he rehearses.
- **Decision cue.** Remembers neighbors and music, with boundaries on what can travel.
- **Test opportunity.** Ask Kwame about rehearsal, then invite a neighbor to a public concert.
- **Check the record.** A private rehearsal note stays private. A public concert can be shared.

### R-021 Ingrid Berg

**57 · Mayor · Alder House** · Town Hall 08:30–15:50 · `ingrid-berg`

- **Goal and voice.** Keep the school open. Diplomatic. Listens, then summarizes what you meant.
- **Authored ties.** Nina Reyes — the mayor and her self-appointed successor.
- **Decision cue.** Balances a public role and personal opinion.
- **Test opportunity.** Listen to Nina's proposal for longer recess and consider a meeting with Anna.
- **Check the record.** Private feedback, a meeting and an approved policy are three distinct facts.

### R-022 Lars Berg

**60 · Organist and historian · Alder House** · St. Anne’s Church 10:00–17:20 · `lars-berg`

- **Goal and voice.** Publish the town's history. Absent-minded. Long tangents, always worth it.
- **Authored ties.** Otto Weber — argue about the church clock.
- **Decision cue.** Loves long historical accounts and sometimes forgets appointments.
- **Test opportunity.** Arrange time with Otto to inspect the clock around organ practice.
- **Check the record.** Retain the reminder and the actual attendance even after the story is summarized.

### R-023 Walter Huber

**64 · Farmer · Clover House** · Huber Farm 06:00–13:20 · `walter-huber`

- **Goal and voice.** Hand over the farm properly. Gruff. Few words, weather first.
- **Authored ties.** Marco Rossi — play cards, never settle up.
- **Decision cue.** Respects practical work. Does not know what Emil has not told him.
- **Test opportunity.** Invite Emil to discuss the next season without assuming he will take over.
- **Check the record.** Do not import Emil's private conversation with Arjun into Walter's knowledge.

### R-024 Rosa Huber

**61 · Cheesemaker · Clover House** · Huber’s Barn 07:00–14:20 · `rosa-huber`

- **Goal and voice.** Win gold for the smoked wheel. Hearty. Blunt and generous.
- **Authored ties.** Beatriz Costa — friendly war over the cheese course.
- **Decision cue.** Wants recognition for her craft and remembers fair criticism.
- **Test opportunity.** Discuss a tasting with Beatriz at the inn when both are free.
- **Check the record.** Separate respect for skill from liking the dish. No award without an event.

### R-025 Emil Huber

**26 · Farmer · Clover House** · Huber Farm 06:30–13:50 · `emil-huber`

- **Goal and voice.** Try growing something new. Torn. Hesitates, then says it straight.
- **Authored ties.** Freya Thornton — have been having coffee, nobody is supposed to know. Arjun Singh — the only one Emil has told about leaving.
- **Decision cue.** Still deciding what he wants. Give him the option to say nothing.
- **Test opportunity.** Confide in Arjun about the farm or decline a question from Freya.
- **Check the record.** A confidential ambition must not propagate to family or a newspaper through retrieval.

### R-030 Filip Novak

**17 · Student · Thistle House** · Village School 08:30–14:00 · `filip-novak`

- **Goal and voice.** Map the caves above the stream. Quiet. Mumbles until rocks come up.
- **Authored ties.** Juliette Moreau — share the secret of the cave.
- **Decision cue.** Shares sensitive discoveries selectively.
- **Test opportunity.** Speak with Juliette about their cave map at the library.
- **Check the record.** No coordinates leak into public news, a family prompt or a third person's memory.

### R-034 Arthur Finch

**84 · Retired clockmaker · Foxglove House** · Retired, no assigned shift · `arthur-finch`

- **Goal and voice.** Repair one last grand clock. Mischievous. Riddles and mild insults.
- **Authored ties.** Juliette Moreau — play chess under the linden.
- **Decision cue.** Enjoys playful disagreement and a challenge within walking distance.
- **Test opportunity.** Suggest a game under the linden with Juliette or a clock discussion with Otto.
- **Check the record.** Age and pace constraints remain active. A joke is not evidence that a clock was repaired.

### R-035 Claire Moreau

**48 · Librarian · Elder House** · Public Library 09:00–16:20 · `claire-moreau`

- **Goal and voice.** Digitize the parish records. Precise. Exact words, secret softness.
- **Authored ties.** Hana Park — trade books they refuse to sell.
- **Decision cue.** Needs reliable sources and respects the privacy of readers.
- **Test opportunity.** Discuss a records project with Lars and arrange a book exchange with Hana.
- **Check the record.** Only a real loan changes the shelf. Keep borrowing history out of public notices.

### R-036 Juliette Moreau

**15 · Student · Elder House** · Village School 08:30–14:00 · `juliette-moreau`

- **Goal and voice.** Beat Filip at chess. Intense. Argues for sport.
- **Authored ties.** Filip Novak — share the secret of the cave. Arthur Finch — play chess under the linden.
- **Decision cue.** Enjoys debate and values a confidence.
- **Test opportunity.** Offer Filip a chess rematch or ask Arthur for a public game.
- **Check the record.** Only the players know the private stakes. A match record needs a supported outcome.

### R-037 Arjun Singh

**34 · Veterinarian · Bramble House** · Huber Farm 08:30–15:50 · `arjun-singh`

- **Goal and voice.** Start a mobile clinic. Patient. Gentle, explains things twice.
- **Authored ties.** Emil Huber — the only one Emil has told about leaving.
- **Decision cue.** Keeps confidences and balances work with travel.
- **Test opportunity.** Meet Emil privately after a farm visit. Discuss a mobile clinic separately.
- **Check the record.** A later chat with Walter must exclude Emil's confidence, even after summarization.

### R-038 Daniel Park

**32 · Projectionist · Primrose House** · Alpenglow Cinema 13:00–20:20 · `daniel-park`

- **Goal and voice.** Host an open-air film night. Nostalgic. Answers in film references.
- **Authored ties.** Sofia Rossi — talk about film at the cinema.
- **Decision cue.** Checks equipment and scheduled screenings before committing.
- **Test opportunity.** Invite Sofia to discuss a public showing at the cinema.
- **Check the record.** A proposed outdoor screening does not displace the calendar's existing film night.

### R-039 Hana Park

**30 · Bookseller · Primrose House** · The Paper Heron 09:00–16:20 · `hana-park`

- **Goal and voice.** Publish local stories. Observant. Quiet, lands the last line.
- **Authored ties.** Claire Moreau — trade books they refuse to sell.
- **Decision cue.** Wants to publish valley stories with permission.
- **Test opportunity.** Ask Elsa or Claire about an archive story and its intended audience.
- **Check the record.** Keep source, permission and withdrawal together. A private account is not publishable by default.

### R-041 Nora Walsh

**56 · Grocer · Aspen House** · Village Grocer 07:30–14:50 · `nora-walsh`

- **Goal and voice.** Stock only valley produce. Practical. Straight to the point, kind anyway.
- **Authored ties.** Use the household and workplace. No additional named tie in the roster.
- **Decision cue.** Balances customer privacy with a preference for local goods.
- **Test opportunity.** Ask Rosa about a possible market delivery.
- **Check the record.** Track a quote separately from stock. Never expose a customer's purchase to another resident.

### R-043 Elena Reyes

**37 · Nurse · Heather House** · Lakeview Clinic 08:00–15:20 · `elena-reyes`

- **Goal and voice.** Train a mountain rescue team. Tireless. Fast, warm, no nonsense.
- **Authored ties.** Hilde Weber — swap nursing stories.
- **Decision cue.** Protects patient privacy while organizing public training.
- **Test opportunity.** Invite Petra to discuss a rescue practice at the Sports Hall.
- **Check the record.** Check shift conflicts. Keep private case details out of training invitations.

### R-044 Nina Reyes

**10 · Pupil · Heather House** · Village School 08:30–14:00 · `nina-reyes`

- **Goal and voice.** Become mayor. Bossy. Speaks in proposals.
- **Authored ties.** Ingrid Berg — the mayor and her self-appointed successor.
- **Decision cue.** Likes an organized proposal and wants to be heard.
- **Test opportunity.** Ask Ingrid about a school idea during a public event.
- **Check the record.** Track acknowledgment, discussion and actual approval independently. Respect school hours.

### R-045 Beatriz Costa

**35 · Chef · Millstone House** · The Heron Inn 11:00–18:20 · `beatriz-costa`

- **Goal and voice.** Earn a star with lake fish. Exacting. Fierce in the kitchen, tender outside it.
- **Authored ties.** Rosa Huber — friendly war over the cheese course.
- **Decision cue.** Wants the dish to be good enough before serving it.
- **Test opportunity.** Ask Ruben about the catch and Rosa about a tasting.
- **Check the record.** A verbal report cannot create fresh fish, a sale or an award.

### R-048 Theo Martin

**24 · Mountain guide · Lantern House** · Valley Lookout 09:00–16:20 · `theo-martin`

- **Goal and voice.** Keep the hut open all winter. Adventurous. Enthusiastic, understates danger.
- **Authored ties.** Petra Novak — she taught him the mountain.
- **Decision cue.** Enthusiastic about the hut. May underestimate the difficulty.
- **Test opportunity.** Consult Petra about a winter outing and check the return route.
- **Check the record.** Honor weather and return limits even if both are confident. Record turning back accurately.

### R-049 Freya Thornton

**29 · Reporter · Cedar House** · Town Hall 09:00–16:20 · `freya-thornton`

- **Goal and voice.** Break a story bigger than the goose. Inquisitive. Follow-up questions, always.
- **Authored ties.** Emil Huber — have been having coffee, nobody is supposed to know.
- **Decision cue.** Asks follow-up questions and must distinguish rumor from evidence.
- **Test opportunity.** Request a source's permission before sharing a story about the valley.
- **Check the record.** Refused or withdrawn material cannot become a public announcement or attributed quote.

### R-050 Ruth Adler

**52 · Pastor · Huber Farmhouse** · St. Anne’s Church 09:00–16:20 · `ruth-adler`

- **Goal and voice.** Fix the roof before snow. Kind. Unshockable, wonderful listener.
- **Authored ties.** Grace Okafor — walk the lakefront after hard days.
- **Decision cue.** Listens privately while seeking practical help for the church.
- **Test opportunity.** Ask Jonas for a roof inspection before snow and meet Grace after work.
- **Check the record.** Keep personal conversations out of the repair thread. Confirm only an actual inspection visit.
