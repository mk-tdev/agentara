# Agentara

A coastal town for 30 AI residents and one human visitor. This is the design proposal. The image depicts a possible morning on day 12.

![Agentara Square with Maya selected outside Cove Coffee](haven-square.png)

[Image generation prompt](image-prompt.md)

## A morning worth watching

Maya is a florist saving for a shop. Leo starts work at the cinema at 9:42. Yesterday he mentioned a vacant storefront. Today they might walk together before his shift. If you join them and offer to help Maya see the space tomorrow, she can remember the offer and ask you about it later.

Three things could change that morning. Leo might need to open early. The café could run out of milk. Maya could decide the coffee money belongs in her savings. Run the same morning under each condition and look for different choices. These are test scenarios, with no predetermined dialogue or required outcome.

## What the visitor sees

- **Observe** — Start or resume the day. Pan from the hillside homes down to the beach, zoom into the square, pause, or speed up time. Select an activity to find the people and place involved. The clock keeps running on the server while the town is open, even if the browser disconnects. Closing the simulation saves it.
- **Follow** — Select Maya to follow her route. Open her timeline to inspect previous days, relationships, commitments, receipts, and progress toward her shop. Show the recorded reason for a change of plan, such as a closed business or an invitation.
- **Enter town** — Walk with keys or click a destination. Approach someone and talk by microphone or text. Show live captions, let either speaker interrupt, and return to normal town speed during conversation. A busy resident may ask to meet later. The visitor has a persistent identity, so a second encounter can build on the first.
- **Manage** — Inspect a business's staff, stock, price list, hours, sales, and rejected orders. Stock adjustments and deliveries leave records. Separate the observer's view from what any resident can know.

## What makes a day persist

Give each resident a home, age, gender, temperament, occupation, earnings, social ties, familiar places, routines, needs, and one long-term ambition. Keep the date they moved in and count days lived in Agentara. Start with a few overlapping households and work circles so people have reasons to meet.

The town owns paths, travel time, opening hours, shifts, and physical presence. Each person knows local landmarks and has their own observations. Maya can know where Leo works and when she last saw him. Finding him elsewhere requires seeing him, asking someone, or arranging a meeting. A shared walk requires agreement, a meeting point, and a route both can follow.

Use the lowest-cost OpenAI model that passes a small set of planning and conversation tests. Ask for decisions at meaningful moments such as waking up, meeting a friend, or having an order refused. Let ordinary code move people, advance needs, and enforce rules between decisions. Limit calls and spend per simulated day, track voice separately, and let existing plans continue through an outage.

Record experiences with timestamps and participants. Keep promises, relationship changes, and important facts available across days. Summarize older experiences at bedtime or when context gets full, retaining links to the underlying events. Retrieve relevant memories by person, place, and goal. A purchase record settles what was paid even if a resident remembers it differently.

## What happens when Maya buys a latte

1. The simulation brings Maya to Cove Coffee. Her agent reads the current menu through the café's Model Context Protocol (MCP) tools and requests one latte with a unique order ID.
2. The café service verifies presence, an open staffed counter, the price, ingredients, and available funds. It takes the buyer identity from the authenticated session. All currency stays inside Agentara.
3. A single PostgreSQL transaction deducts milk and beans, moves money from Maya to the café, creates a receipt, and records an event for delivery. Retrying the same request returns the original receipt. Two orders competing for the last milk cannot both succeed.
4. The committed sale updates the HUD and Maya's memories. If the sale fails, the service returns a reason, leaves balances and stock untouched, and gives Maya the chance to reconsider. Other residents only learn about it through observation or conversation.

Give each business its own API, rules, and MCP tools. Start with one PostgreSQL database with separate schemas and a shared ledger so purchases stay consistent. Run the town and businesses independently of the browser.

| Place | Records and rules |
| --- | --- |
| Cove Coffee | Recipes, ingredient deliveries, orders, staff shifts |
| Waterfront restaurant | Tables, reservations, kitchen capacity, meals, bills |
| Gym | Membership terms, renewals, expiry, check-ins |
| Cinema | Showtimes, seat availability, ticket purchases, admission |
| Jewelry shop | Individual pieces, prices, ownership, gifts |
| Homes, square, beach | Occupancy, paths, meeting spots, jogging routes |

## Build order

1. **One playable morning.** Build a small 3D square in a browser with two homes, the café, and a route to the cinema. Start with Maya, Leo, a barista, and the visitor. Use a TypeScript simulation server, WebSockets for live updates, and PostgreSQL for saved state. Prove walking, a conversation, an accepted or declined invitation, and a real café transaction. Restart the server and verify the next morning's memory and balance.
2. **Thirty residents.** Connect the surrounding streets and homes, add jobs, wages, restocking, and the other venue services. Add voice and live transcripts using OpenAI, plus the full resident history and business views. Run a simulated week and check missed shifts, repetitive behavior, account balances, stock, and actual model spend.
3. **Eighty to ninety residents.** Replay a busy morning at increasing population sizes. Measure decision delays, movement smoothness, voice responsiveness, and cost per simulated day before expanding the map.

The image sets the visual direction. Build the streets, characters, and props as separate scene assets so the camera can move, doors can open, and every visible resident can be followed.
