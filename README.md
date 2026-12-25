# Agentara

A small alpine town of fifty people, between a mountain and a lake. Residents range from 5 to over 80 years old. They live in 23 households, and each has a job or school, habits, a goal, and people who matter to them. You can watch from above or walk the streets yourself.

[Phase 2E commitment and social intelligence](docs/phase-2/commitments.md) covers travel, attendance, revised plans and two independent 28-day OpenAI trials. Open **Mission Control → Workshop → Plans** to see who actually met. The [operator guide](docs/phase-2/local.md#owner-controls) explains provider checks, scoped spending limits, revision history and memory review.

[Phase 2D observation and validation](docs/phase-2/validation.md) covers the 50-resident season, bounded hybrid pilot and eleven-world load test. The [owner guide](docs/phase-2/local.md#observation-and-validation) explains history, comparison, billing and model controls.

**Phase 2 is available separately.** Run `npm run db:up` and `npm run valley` after installing dependencies to start the new Node.js society with 50 residents on Docker PostgreSQL. Open [Mission Control](http://127.0.0.1:4174/mission) or [the valley](http://127.0.0.1:4174). See [setup and controls](docs/phase-2/local.md) for the five-person option, optional models, tests and recovery. Several people can visit at the same time. The instructions below describe the original game. Its save remains separate.

**Sharing Phase 2** — The main clock starts paused. Sign in to Mission Control with the private value in `.pilot/owner-token` or your configured owner token, then press play beside the clock. In the 3D town, **Valleys** lets anyone copy a visitor link or start a temporary valley. Each host gets their own controls and can play without a key. See [guest valleys and idle rules](docs/phase-2/local.md#sharing-and-guest-valleys) for hosting and costs.

## Run it

Use Node 24. Run `npm ci` on a fresh checkout, then `npm run dev`, and open http://127.0.0.1:4173 in a browser with WebGL 2. After editing browser code, run `npm run build` and reload.

## Getting around

|                 | From above                             | On foot                                |
| --------------- | -------------------------------------- | -------------------------------------- |
| Move            | W A S D or arrows, right-drag to slide | W A S D or arrows, or click the ground |
| Look            | Drag, in any direction                 | Drag                                   |
| Closer, farther | Scroll or pinch                        | Scroll, V for first person             |
| Up, down        | E, Q                                   |                                        |
| Faster          | Hold Shift                             | Hold Shift                             |
| Go somewhere    | Double-click, the map, or a signpost   | The map, or Walk here on a place card  |
| Doors, talking  | Look inside on a place card            | F for doors, E to talk                 |

Escape steps back. Click a resident to meet them. **People** and **Places** list everyone and everywhere, and **News** shows what has been happening. Time can be paused or run at 2× and 4×.

There are 17 shops and public buildings and 23 homes to enter, plus the square, park, playground, bandstand, beach, piers, farm, orchard, and the mountain. You start with $30 to spend at the counters.

## Hiking

Two marked trails start behind the church. Open **Trails** for the elevation profile, checkpoints, and who is up there.

- **Summit Trail** (strenuous, about 1 km each way): Forest Clearing, Valley Lookout, Eagle Rock, Heron Hut, and Heron Peak at 338 m above the lake. It takes a resident about four hours up.
- **Silver Falls Loop** (moderate, about 500 m): up to the falls and back past the lookout.

Reach a checkpoint on foot to collect its stamp. Walking the whole way takes about six minutes in real time, less with Shift held. Automatic walks also speed up with the clock at 2× and 4×.

Residents hike too. They only set out if they can be home before dark, and small children go no farther than the falls. `src/hikes.js` holds the trail facts (distance, climb, time, whether a hike is feasible), and the AI planner already receives them.

## Ferry and visitors

The lake ferry docks at 9:50 AM, 1:20 PM and 5:40 PM, and leaves again half an hour or so later. Open **Town Pier** for the timetable, or follow a passenger to watch the crossing from the deck.

Twelve travelers come and go in six parties, each on its own rhythm. Some stay for the day, some take a room at the Heron Inn, and hikers sleep in the bunks at Heron Hut. They walk, eat, shop and talk like anyone else, and head for the pier in time for their boat. Anyone who misses it gets a room at the inn and takes the next one.

- `src/crossing.js` is the timetable and the route. The boat's position follows from the town clock.
- `src/tourists.js` is the cast: who comes, how often, and what they want to see.
- `server/tourists.mjs` runs their visits. `src/ferry.js` draws the boat.

## Winding down

Walking around, a prompt appears whenever there is something restful to do.

- **Sit (C).** Benches, café chairs, pier edges, pews, cinema seats, the sofas, the hut's long table. The hut's bunks are for lying down. Press C again, or walk off, to get up.
- **Kayaks and rowboats (F).** Two kayaks and a rowboat wait at the Boathouse Dock, one of each at the swimming pier. W paddles, A and D steer, S slows, Shift pulls harder. The whole lake is open. Come close to a shore or pier to step off. Boats left behind return on their own.
- **The ferry (F).** Board while it is docked, walk the deck, or sit at the stern. At the far shore, wait for the return sailing or take the launch straight back.
- **Fishing (F).** Walk to the end of the Fishing Pier, or sit on the edge of any pier with open water in front, and cast a line. When the float dips, press F to pull. Fish go back unless you keep one. The Fishing Pier's card keeps your record.
- **The campfire (C).** Lit on the shore below Lakeside Park from 6:30 to 11:30 PM. Neighbors drift over and there is always a log free for you.
- **Rowing with a neighbor.** Talk to an adult and choose Go rowing. You walk to the nearest rowboat together, and they come ashore when you do.
- **Swimming (X).** Wade in from the beach, or jump from the end of any pier except the ferry's. W A S D swims, X floats on your back, F climbs out.
- **Biscuit (G).** The Hubers' beagle, at the farm. He walks at your side, swims after the boat for a while, and sleeps by the fire. G again sends him home.
- **Marshmallows (T).** Sit by the lit fire. Golden takes about ten seconds. Kwame Mensah brings his guitar most dry evenings.
- **Sauna and hammock.** The sauna is by the west shore. T pours water on the stones, and the lake is a few steps away. The hammock hangs in Lakeside Park.
- **Your cabin.** Next to the sauna. Lie down in the evening and T sleeps until seven. Your biggest catch and last three photos hang on the wall.
- **Telescope (T).** At Valley Lookout. The Moon, Jupiter, Saturn, the town and the ferry.
- **Camera (P).** Space takes the photo. **Album** keeps the last 120 in your browser, and lists the sights to find.
- **The island.** Take a boat, or a long swim.
- **The whole valley.** Walk through the forest, up any slope and right round the lake. The far shore has its own ferry pier.
- **Boats from the water (F).** Swim up to any boat, at a pier or at anchor, and climb in.
- **Start over (H).** Back to the town square from anywhere, in the middle of anything.
- **Alligator Cove.** Two alligators live in the reeds past the east end of the promenade. They slide into the water or sink out of sight if you come close, and never harm anyone.
- **Tea and music.** Sit on the porch of your cabin: T puts the kettle on, M plays the guitar. The guitar also works by the campfire, and there is a piano in the church. Any key on the row plays a note that fits.
- **Breathing (B).** At Heron Peak and on the island, a slow circle with the wind or the waves.
- **Just watch.** The leaf button drifts from one view of the valley to the next. Any key or touch comes back.
- **Riding (F).** Rent a horse at the riding stables, at the top of Church Street by the trailhead. $18 buys a full day. W A S D rides, Shift canters. A horse manages the streets, the meadows and the trails as far as Heron Hut, but not the lake, the piers, open mountainside or the rock steps to the summit. Left alone for four hours, or when the day is up, it goes home. Residents rent horses too, and two are always kept back for visitors.
- **Foraging (X).** Twelve things to pick, three in each season. **Album** keeps one of each, pressed.
- **The cave.** Behind Silver Falls. Walk in at the mouth. T switches on the torch, X trails your hand through the pool. A ladder in the last chamber leads up to the mountain. `src/caverns.js` holds its shape, for walking, drawing and the camera alike.
- **Via ferrata and canyoning.** F at the yellow boards by the falls. W and S climb, X has you lowered down. In the canyon F takes the next drop and X climbs out. Neither runs in a thunderstorm. Routes are in `src/cliff.js`, the tiers of the falls in `src/gorge.js`.
- **Torch, umbrella, helmet.** Q opens the backpack, then 4, 5 and 6.
- **Winter.** Walk out onto the frozen cove to skate. X takes the sled at the top of the run above the Ranger Cabin, and N builds a snowman, in three goes.
- **Scuba diving (Z).** Once you are out of your depth. W swims where you look, Space rises, Q sinks, and V looks through the mask. The weeds are thickest near the shore, and a rowboat lies on the bottom of the west bay.
- **Bears and deer.** Three bears live in the forest beside the trail, from spring to autumn. They look up, huff and walk off if you come close, and never harm anyone. Deer graze in the clearings by day.
- **Warning signs.** `warnings` in `src/town.js` lists them, and `src/signs.js` paints them.
- **Cooking.** K keeps a fish instead of throwing it back, and R grills it at the campfire. B bakes with Karim while he is at the bakery.
- **You.** Settings has eight characters to choose from and says what coat to wear. Everyone changes for the lake, the sauna, the rain and the snow.
- **Cable car (F).** From behind the church to Heron Hut in a minute and a half. Step in when a cabin stops. The trail is still there for walkers.
- **Hot spring (C).** A side path leaves the Falls trail at a yellow board. Time slows while you sit in it. Best after dark, or in snow.
- **Balloon (F).** From the meadow in the east, by day and in dry weather. Space lights the burner. The breeze carries you over the lake and back, and F brings you down on the nearest open ground whenever you like.
- **Bicycle (F).** In the rack by the promenade. Shift pedals harder, X rings the bell. It stays where you leave it.
- **Sailing (F).** The boat with the red sail, at the swimming pier. The yellow flag shows the wind. You cannot sail straight into it, so zigzag.
- **Your backpack (Q).** 1 pitches the tent on flat ground, 2 sets up the easel, 3 lies down under the stars.
  - **The tent.** C lies down, T sleeps until sunrise, U packs up.
  - **The easel.** The view in front of you becomes a watercolor in about forty seconds. It hangs in your cabin.
  - **The stars.** Rest your eyes on a pattern and it draws itself. There are nine, at their real places in the sky.
- **Books (R).** Borrow one of six at the library. Press R wherever you sit or lie down.
- **Night dives.** The torch comes on by itself in the dark. Somewhere in the west bay lies an old bell. X rings it.
- **Smaller animals.** Squirrels, rabbits, butterflies, a fox at dusk, an owl near the trail, and four otters by the swimming pier, who come along when you dive.
- **Big skies.** Northern lights on some clear winter nights, and on misty mornings the summit stands above the clouds.
- **Quiet.** After six seconds of rest or paddling the controls and labels fade. Move the mouse to bring them back.
- **Sound.** Birds, crickets, frogs, an owl, distant dogs and the alligators are field recordings. Wind, water, splashes, footsteps, doors, the ferry and fire are generated in the browser. `src/sound.js` mixes them by place and time of day. The speaker button turns them off.

`src/seats.js` and `src/water.js` hold the shared rules, `server/leisure.mjs` applies them, and `src/craft.js` draws and handles the boats. `src/gatherings.js` holds the campfire and fishing rules, `src/angling.js` and `src/campfire.js` draw them, and `src/wildlife.js` is the fish, reeds and alligators.

- **Water that reacts.** `src/stir.js` simulates a 40 m patch of lake around you. Anything that touches the water calls `touch`, `hull` or `splash`, and `src/landscape.js` draws the result. For a sound, call `cue` from `src/sound.js`.

## Weather, seasons and the week

A season lasts a week and blends into the next. Weather changes by itself. Settings can hold either one still. **News** lists the week, and can skip ahead to an event.

- **Saturday market**, 9:00 AM to 1:20 PM on the square.
- **Boat race**, Sunday at 3 PM. Take a boat to the start off the Boathouse Dock and press R before the horn. Round the three buoys in order.
- **Lantern night**, Wednesday from 8:30 PM. Press L at the water to set your own.
- **Film night**, Monday from 7:20 PM at the cinema.
- **Concert on the lawn**, Friday from 7:10 PM at the bandstand. K claps.
- **Birthday cake**, Tuesday and Thursday from 3:25 PM at the long table, for whoever's day it is.
- **Once a year** (four weeks): the midsummer bonfire, the harvest supper, and the winter lights under the old linden.

`src/almanac.js` holds the calendar and works from the town clock, so the server and every browser agree. `src/weather.js` draws it. `src/swim.js`, `src/dog.js`, `src/wild.js`, `src/night.js` and `src/extras.js` draw the rest, `src/diver.js`, `src/depths.js` and `src/under.js` are the dive, `src/bear.js` models the bears, and `src/sights.js` lists what the camera can find.

`server/riders.mjs` handles residents on horseback, and `balk` in `src/map.js` decides where a horse will go. `src/delights.js` holds the rules for the horse, foraging, ice, sled, tea, music and baking. `src/pleasures.js`, `src/ride.js`, `src/plants.js`, `src/under.js`, `src/cave.js` and `src/film.js` draw them, `src/clothes.js` dresses people, `src/tunes.js` plays the music, and `src/quiet.js` lists the drifting views.

`src/wonders.js` holds the rules for the balloon, cable car, bicycle, tent, easel and hot spring. `src/rides.js` and `src/retreats.js` draw them. `src/critters.js` is the smaller animals, `src/heavens.js` and `src/stars.js` the night sky, `src/library.js` the books, `src/watercolor.js` the paintings, and `src/gap.js` clears branches between you and the camera.

## Conversation

Without an API key, residents answer with short scripted replies based on their own record and what you have told them. For open conversation, add an OpenAI key in Settings. It stays in server memory until the server stops. You can also copy `.env.example` to `.env.local` and set `OPENAI_API_KEY`. `OPENAI_MODEL` changes the model. Messages and character details are then sent to OpenAI and billed to that account. Voice input uses your browser's speech recognition, which may send audio to its provider.

## How it is built

- `src/town.js`, `src/terrain.js`, `src/nature.js` and `src/rooms.js` describe the streets, ground, trees and floor plans. The server and the browser share them, so what you see is what people walk on.
- `src/trails.js` is the line of each trail. The ground is cut to fit it, so moving a point moves the path.
- `src/residents.js` holds the fifty residents. Edit it to change who lives here.
- `src/landscape.js`, `src/buildings.js`, `src/props.js`, `src/mountain.js`, `src/interiors.js`, `src/people.js` and `src/sky.js` draw the town. `src/scene.js` ties them together with the camera and controls.
- `server/` runs the simulation, the PGlite database and the shop counters (an in-process MCP server).
- The town saves to `.data-lakeside/` and pauses when the last tab closes. Set `TOWN_DIR` for a separate town. The earlier coastal town's save in `.data/` is left untouched.
- `npm test` checks routes, doors, seats, two simulated days, conversation, purchases and saving.

## Credits

- People, animals and motion: [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox), MIT
- Surfaces: [Poly Haven](https://polyhaven.com), CC0
- Trees: [EZ-Tree](https://github.com/dgreenheck/ez-tree), MIT
- Birds, crickets, frogs and alligator: [US National Park Service](https://www.nps.gov/subjects/sound/gallery.htm) sound galleries, public domain. Dawn chorus and vireo by Jennifer Jerrett, frogs by Neal Herbert
- Dogs: Piotrek Zyla, [937](https://archive.org/details/aporee_60406_69378), [1183](https://archive.org/details/aporee_64630_74637) and [-194](https://archive.org/details/aporee_54167_61923), public domain
- Type: Overpass, SIL Open Font License

The MIT notices are in [assets/LICENSES.md](assets/LICENSES.md). `tools/build-assets.mjs` converts the original downloads into `assets/`.

See the [original design proposal](concept/design.md) for the longer-term plan. Its artwork predates this town.
