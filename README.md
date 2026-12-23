# Agentara

Thirty residents and one visitor share a coastal town with eight districts. Every resident has a separate address, a workplace, a shift, favorite places and a personal goal.

The first version of Fountain Square upgrades automatically. Existing chats, memories and the visitor wallet keep their original identities. A server restart clears any OpenAI key entered through Settings.

## Play locally

Use Node 24 and npm. Run `npm ci` on a fresh checkout, then `npm run dev`. Open [Agentara](http://127.0.0.1:4173) in a WebGL 2 browser. The server binds to the local machine. Run one instance per database. The server rebuilds the browser app when starting. Run `npm run build` and refresh after browser-only edits.

- Select a district label to move the camera there. When visiting, select a place or tap the inset map to walk across town. The green arrow shows your location and heading. The line shows the current leg of your route. Inside, the inset switches to a floor plan.
- Drag to pan, right-drag or Shift-drag to rotate and tilt, and scroll to zoom toward the pointer. Arrow keys turn and tilt, Q and R turn, and + and − zoom. On a touch screen pinch to zoom and twist or slide two fingers to orbit. Click the wordmark to reset the camera. The clock controls pause and advance the town. Between midnight and 6:40 AM, observers can skip to 7 AM.
- **Interiors** lists the residents currently inside Cove Coffee, Blue Marlin, West End Gym, the cinema and 30 homes. Select one as an observer to look inside. While visiting, select one to walk there and enter. Press **F** at the door to enter or leave, or use **Exit** from inside to walk back out.
- Search Residents by name, occupation or address. Select a home or workplace from a profile to find it. **Today** opens recent history and encounter counts. **Follow** tracks their walk.
- Choose **Enter town** for first person. Drag to look around and use WASD to walk relative to your view, or tap the ground. **V** switches between first person and orbit. Press **E** near a resident or click a resident to approach automatically. Type a message or use the microphone. **Invite for a walk** starts a shared outing. Escape closes the conversation.
- Open **Businesses** and choose a destination. Walk to the entrance or inside and open its nearby action to buy from the counter. Visitors start with $30 in simulated money. Residents earn $25 once per working day. The gym sells a seven-day membership. The cinema and museum sell day passes. Existing passes let you check in again without a second charge.
- Closing the last tab saves and suspends the town. Everyone using the same server shares the same visitor. Local history, transcripts and sales persist under `.data/`. For an independent town set `TOWN_DIR` to a different directory.

## Conversation and planning

Without a key, residents choose destinations through routines and preferences. Offline replies are limited to topics such as names, work, goals, coffee and recent conversations.

For unscripted replies, open the gear menu and enter an OpenAI API key. The server keeps a key entered there in memory until disconnected or restarted. Alternatively copy `.env.example` to `.env.local`, set `OPENAI_API_KEY` and restart. The default model is `gpt-6-luna`. Set `OPENAI_MODEL` to override it with a Responses API model supporting reasoning effort `none`.

OpenAI requests use the supplied account and may incur charges. Dialogue sends the message, recent turns, selected memories and character context. The optional **AI planning** toggle allows up to 12 background decisions per real minute across town, with at least two minutes between calls for one resident. The simulation validates destinations and handles movement and purchases locally. Planning switches off after an API error.

Speech uses browser recognition and playback. In a compatible browser, allow microphone access and speak one turn at a time. The interim transcript appears in the text field. Your browser may send audio to its speech recognition provider. Typed messages work without microphone permission.

## Implementation and scope

- Three.js geometry, articulated residents, procedural textures, animated water, and a React HUD. The playable space includes streets, bridges, parks, beaches and piers. The 34 furnished interiors are separate scenes connected to the streets at their entrances. Residents travel to workstations, seats, exercise equipment and beds. The remaining businesses operate at street counters. Passes and purchases are separate from entering the room. Vehicles are stationary.
- Node simulation with server-sent events. The server maintains routes, collision checks, work routines, encounter counts and individual memories. Shared floor plans define walls, furniture, doors and navigation for both people and visitors. The clock advances while a tab is connected. Lighting stays in daytime for this version.
- PGlite embedded PostgreSQL stores the town, wallets, stock, chat history and receipts. Twelve businesses share an in-process MCP server with transactional purchase tools. Shop counters are always available and stock replenishes at midnight. Shift pay is a simulation credit, separate from business revenue.
- Run `npm test` to check walkability, paired movement, proximity, restart persistence, transactions, and the OpenAI interface with mocked responses.

See the [original design proposal](concept/design.md) for the longer-term plan and concept artwork. The artwork predates the name Agentara.
