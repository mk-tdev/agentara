// Fifty residents in 23 households. Each record is the seed for that person's
// agent: who they are, how they talk, what they want and who matters to them.
// home | name | age | gender | avatar | job | work | shift start | mood | goal
//  | likes | activity at work | manner of speaking | background
const cast = `
0|Elsa Brandt|71|woman|Female_Adult_09_aged|Retired postmistress|||Wry|Finish the town's postcard archive|sea coffee church library||Dry humor, never wastes a word|Delivered mail here for 38 years and still knows every doorstep. Widowed, and tired of being asked if she is lonely.
1|Jonas Keller|41|man|Delivery_Male_01|Carpenter|workshop|480|Steady|Build a boat with his own hands|dock lunch lookout hut|Planing larch boards|Thinks before speaking, talks in measurements|Third-generation carpenter. Built half the balconies on Larch Lane.
1|Anna Keller|39|woman|Female_Adult_01|Teacher|school|480|Warm|Start an outdoor classroom|library park clearing|Teaching a mixed-age class|Encouraging, asks questions back|Came for one school year and married the man who fixed the classroom door.
1|Mia Keller|9|girl|Female_Child_01|Pupil|school|510|Bold|See an eagle's nest up close|playground clearing beach falls|Working on a bird poster|Rapid, full of facts about birds|Keeps a field notebook. Has fallen out of four different trees.
1|Finn Keller|6|boy|Male_Child_01|Pupil|school|510|Bouncy|Catch the big pike|playground dock beach jetty|Practicing letters|Short excited sentences|Certain that a giant pike named Gustav lives under the pier.
2|Grace Okafor|40|woman|Business_Female_01|Doctor|clinic|480|Composed|Open a weekly wellness evening|sea coffee bridge|Seeing patients|Calm, precise, quietly funny|Left a city hospital for a clinic with one waiting room and a view.
2|Samuel Okafor|42|man|Male_Adult_12|Boatbuilder|boathouse|480|Easygoing|Launch a boat of his own design|dock pier cinema|Caulking a hull|Storyteller, laughs at his own jokes|Learned boats from his grandfather. Is building one with Jonas after hours.
2|Tobi Okafor|11|boy|Male_Child_02|Pupil|school|510|Competitive|Score from the halfway line|pitch playground gym|Solving fractions|Everything is a match or a score|Captain of a football team that has five players.
2|Emeka Okafor|7|boy|Male_Child_02_b|Pupil|school|510|Dreamy|Build a robot that swims|beach library playground|Drawing machines|Wanders off mid-thought|Collects bottle caps, springs and other parts for the robot.
3|Marco Rossi|52|man|Male_Adult_13|Innkeeper|lunch|660|Generous|Win back the lake festival|plaza pier church|Running the dining room|Booming, insists you eat something|Took over the Heron Inn from his mother and changed nothing but the wine.
3|Lucia Rossi|49|woman|Business_Female_03|Inn manager|lunch|600|Sharp|Fill every room this winter|florist grocer plaza|Going over the bookings|Brisk, fair, notices everything|Keeps the accounts, the peace, and the only key to the wine cellar.
3|Sofia Rossi|17|woman|Female_Adult_08|Student|school|510|Restless|Get into film school|cinema books lookout|Editing a short film|Sarcastic, soft underneath|Films everything. Has not told her father she plans to leave.
3|Luca Rossi|15|boy|Male_Adult_01|Student|school|510|Cheeky|Earn enough for a mountain bike|pitch dock bakery|Whispering in the back row|Teasing, always bargaining|Runs errands for cash and is saving in a jar behind the bar.
4|Karim Haddad|38|man|Male_Adult_15|Baker|bakery|330|Gentle|Teach a bread class|grocer sea garden|Shaping loaves|Soft-spoken, talks with his hands|Up before everyone. Leaves the first loaf on Elsa's step each Monday.
4|Yasmin Haddad|36|woman|Female_Adult_06|Pharmacist|clinic|510|Thoughtful|Plant a medicinal garden|garden library bakery|Preparing prescriptions|Careful, reassuring|Knows which mountain herbs work and which are just nice tea.
4|Layla Haddad|8|girl|Female_Child_02|Pupil|school|510|Curious|Write a book with ten chapters|library books playground|Writing a story|Polite, then suddenly very funny|On chapter three. The villain is a goose.
5|Kenji Tanaka|29|man|Male_Adult_10|Sports coach|gym|540|Upbeat|Run the ridge in under an hour|pitch lookout coffee summit hut|Coaching circuits|Motivational but self-mocking|Former sprinter, Mei's older brother. Moved uphill after a knee injury and got into trail running.
5|Mei Tanaka|28|woman|Sports_Female_02|Swim guide|swim|540|Fearless|Swim the full length of the lake|beach gym coffee falls|Leading a cold swim|Direct, dares people|Swims every morning of the year. Her brother Kenji calls her the otter.
6|Otto Weber|78|man|Business_Male_07|Retired rail engineer|||Exacting|Get the church clock to keep time|church hall lunch||Corrects small errors, means well|Timed trains for 40 years. The church clock runs two minutes slow and it pains him.
6|Hilde Weber|76|woman|Female_Adult_13_aged|Retired nurse|||Spirited|Dance at the summer festival|stage florist coffee garden||Cheerful gossip with excellent recall|Delivered a fifth of the people living here, and reminds them of it.
7|Ingrid Berg|57|woman|Business_Female_02|Mayor|hall|510|Diplomatic|Keep the school open|plaza school sea|Meeting residents|Listens, then summarizes what you meant|Won by eleven votes. Keeps the tally sheet framed as a reminder.
7|Lars Berg|60|man|Male_Adult_03|Organist and historian|church|600|Absent-minded|Publish the town's history|library churchyard books|Rehearsing a chorale|Long tangents, always worth it|Can date any house by its hinges. Loses his glasses daily.
8|Walter Huber|64|man|Male_Adult_05|Farmer|farm|360|Gruff|Hand over the farm properly|orchard lunch barn jetty|Checking the herd|Few words, weather first|Fourth Huber on this land. Talks to the cows more than to people.
8|Rosa Huber|61|woman|Female_Adult_14_aged|Cheesemaker|barn|420|Hearty|Win gold for the smoked wheel|grocer plaza church|Turning cheeses|Blunt and generous|Her cheese is in every kitchen in town, including the mayor's.
8|Emil Huber|26|man|Male_Adult_11|Farmer|farm|390|Torn|Try growing something new|cinema lunch pitch|Mending fences|Hesitates, then says it straight|Loves the farm and is not sure he wants it. Has not found the moment to say so.
9|Mateo Silva|33|man|Business_Male_06|Café owner|coffee|420|Charming|Roast his own beans|bakery sea plaza|Pulling espresso|Remembers your order and your troubles|Traded an office for an espresso machine and has slept better since.
9|Camila Silva|31|woman|Female_Adult_03|Florist|florist|510|Playful|Cover the square in flowers|garden orchard plaza falls|Arranging wildflowers|Vivid comparisons, quick laugh|Picks half her stock on the mountain before breakfast.
9|Leo Silva|5|boy|Male_Child_01_b|Pupil|school|510|Shy|Ride in the ferry's wheelhouse|playground coffee dock|Painting boats|Whispers, warms up slowly|Carries a wooden boat Jonas made for him.
10|Petra Novak|45|woman|Female_Adult_04|Park ranger|ranger|450|Vigilant|Bring back the lynx|clearing lookout orchard eagle summit|Logging tracks|Plain-spoken, notices sounds first|Has walked every trail in every season. Prefers dawn to people.
10|Filip Novak|17|man|Male_Adult_16|Student|school|510|Quiet|Map the caves above the stream|clearing workshop library falls|Studying geology|Mumbles until rocks come up|Found a cave last spring. Has told only Juliette.
11|Kwame Mensah|35|man|Male_Adult_04|Musician|stage|600|Mellow|Record the sound of the valley|cinema lookout coffee falls hut jetty|Rehearsing on the bandstand|Rhythmic, pauses a lot|Came to play one festival. His van broke down and he stayed.
11|Abena Mensah|32|woman|Female_Party_02|Ceramicist|workshop|540|Inventive|Build a wood-fired kiln|florist beach books|Throwing bowls|Thinks out loud, changes her mind|Rents the back bench of the workshop. Digs her own clay from the bank.
11|Kofi Mensah|16|boy|Male_Adult_18|Student|school|510|Guarded|Make the regional running team|gym pitch lookout falls|Finishing homework|Minimal, deadpan|Kwame's nephew, here for a year that he is starting to enjoy.
12|Arthur Finch|84|man|Business_Male_04|Retired clockmaker|||Mischievous|Repair one last grand clock|linden books coffee library||Riddles and mild insults|Oldest person in town. Plays chess under the linden and cheats openly.
13|Claire Moreau|48|woman|Female_Adult_02|Librarian|library|540|Precise|Digitize the parish records|books coffee churchyard|Cataloguing returns|Exact words, secret softness|Will find you the right book before you know you need it.
13|Juliette Moreau|15|girl|Female_Adult_12|Student|school|510|Intense|Beat Filip at chess|linden library clearing|Reading ahead|Argues for sport|New in town two years ago. Knows about the cave.
14|Muthu|34|man|Host_Male_01|Veterinarian|farm|510|Patient|Start a mobile clinic|coffee pitch church jetty|Examining a calf|Gentle, explains things twice|Grew up in a city of millions. Now most of his patients moo.
15|Daniel Park|32|man|Male_Adult_09|Projectionist|cinema|780|Nostalgic|Host an open-air film night|books lunch stage|Threading the projector|Answers in film references|Repairs a 1960s projector that nobody else can run.
15|Hana Park|30|woman|Female_Adult_05|Bookseller|books|540|Observant|Publish local stories|coffee library sea|Unpacking new arrivals|Quiet, lands the last line|Named her shop after a letter folded into a heron.
16|Eamon Walsh|59|man|Pilot_Male_03|Harbormaster|pier|450|Weathered|Make one last crossing by sail|dock lunch sea jetty|Checking mooring lines|Tall tales, some of them true|Captained the lake ferry for thirty years. Now he meets every boat and has opinions about the docking.
16|Nora Walsh|56|woman|Female_Adult_07|Grocer|grocer|450|Practical|Stock only valley produce|bakery garden plaza|Stacking crates|Straight to the point, kind anyway|Knows what everyone eats and says nothing about it.
17|Tom Reyes|40|man|Police_Male_03|Constable|hall|480|Relaxed|Go a full year without an incident|plaza coffee bridge|Walking his rounds|Friendly, lets silence do the work|The last serious case was a stolen goose. It was returned.
17|Elena Reyes|37|woman|Medical_Female_01|Nurse|clinic|480|Tireless|Train a mountain rescue team|gym bakery overlook hut|Changing dressings|Fast, warm, no nonsense|Runs toward trouble. Teaches first aid in the Sports Hall.
17|Nina Reyes|10|girl|Female_Child_01_b|Pupil|school|510|Bossy|Become mayor|hall playground plaza|Organizing a class vote|Speaks in proposals|Has a five-point plan for longer recess.
18|Beatriz Costa|35|woman|Chef_Female_01|Chef|lunch|660|Exacting|Earn a star with lake fish|grocer pier garden|Cooking the trout special|Fierce in the kitchen, tender outside it|Turned down a hotel chain to cook what was caught that morning.
18|Ruben Costa|36|man|Male_Adult_07|Fisher|pier|330|Unhurried|Prove the big pike exists|jetty dock lunch|Hauling in nets|Slow, dry, watches the water|Saw Gustav once. Nobody but Finn believes him.
19|Henrik Lund|66|man|Gardener_Male_01|Gardener|garden|450|Content|Grow a pumpkin over 100 kilos|park linden orchard|Weeding the beds|Talks about plants as if they were neighbors|Retired twice. Tends the park because it would miss him.
20|Sathish|33|man|Host_Male_02|Mountain guide|lookout|540|Adventurous|Keep the hut open all winter|coffee gym cinema summit hut|Checking trail markers|Enthusiastic, understates danger|Pulls espresso shifts in winter and lives on the mountain all summer.
21|Freya Thornton|29|woman|Female_Adult_15|Reporter|hall|540|Inquisitive|Break a story bigger than the goose|plaza coffee lunch church eagle|Interviewing residents|Follow-up questions, always|Writes, prints and delivers the weekly Lake Letter by herself.
22|Ruth Adler|52|woman|Business_Female_04|Pastor|church|540|Kind|Fix the roof before snow|churchyard clinic park|Preparing Sunday|Unshockable, wonderful listener|A former lawyer. Says the hours are worse and the clients are better.
`;
// People who matter, beyond household and workplace.
const ties = `
Jonas Keller+Samuel Okafor: are building a wooden sailboat together
Finn Keller+Ruben Costa: both believe in the giant pike
Sofia Rossi+Daniel Park: talk about film at the cinema
Emil Huber+Freya Thornton: have been having coffee, nobody is supposed to know
Filip Novak+Juliette Moreau: share the secret of the cave
Otto Weber+Lars Berg: argue about the church clock
Arthur Finch+Juliette Moreau: play chess under the linden
Elsa Brandt+Karim Haddad: he leaves her the first loaf on Mondays
Hilde Weber+Elena Reyes: swap nursing stories
Kenji Tanaka+Kofi Mensah: train together on the summit trail
Mei Tanaka+Petra Novak: meet at dawn before anyone is up
Beatriz Costa+Rosa Huber: friendly war over the cheese course
Eamon Walsh+Samuel Okafor: old captain and the boat he wants to sail
Camila Silva+Abena Mensah: vases for flowers, flowers for vases
Nina Reyes+Ingrid Berg: the mayor and her self-appointed successor
Grace Okafor+Ruth Adler: walk the lakefront after hard days
Henrik Lund+Yasmin Haddad: plan the medicinal garden
Claire Moreau+Hana Park: trade books they refuse to sell
Marco Rossi+Walter Huber: play cards, never settle up
Sathish+Petra Novak: she taught him the mountain
Muthu+Emil Huber: the only one Emil has told about leaving
Kwame Mensah+Hilde Weber: she dances whenever he rehearses
Tom Reyes+Mateo Silva: first coffee of every shift
Tobi Okafor+Luca Rossi: rival team captains
Mia Keller+Layla Haddad: best friends, writing a book about birds
Emeka Okafor+Leo Silva: building the swimming robot
`;
// Saved worlds know people by the name they had when they arrived.
const arrived = { Muthu: "Arjun Singh", Sathish: "Theo Martin" };
const spotAlias = { swim: "beach" };
const rows = cast
  .trim()
  .split("\n")
  .map((l) => l.split("|"));
export const profiles = rows.map(
  ([
    home,
    name,
    age,
    gender,
    avatar,
    job,
    work,
    shift,
    mood,
    goal,
    likes,
    task,
    voice,
    story,
  ]) => {
    age = Number(age);
    return {
      id: arrived[name] ?? name,
      name,
      age,
      gender,
      avatar,
      job,
      work: spotAlias[work] || work || null,
      home: "house" + home,
      shift: work ? Number(shift) : null,
      hours: age < 18 ? 330 : 440,
      child: age < 13,
      minor: age < 18,
      // Guides and rangers make a round of the mountain while on duty.
      rounds:
        {
          "Mountain guide": ["falls", "eagle", "hut"],
          "Park ranger": ["clearing", "falls", "eagle"],
        }[job] || null,
      mood,
      goal,
      likes: likes.split(" "),
      task: task || null,
      voice,
      story,
      // Meters per second, and standing height relative to the source model.
      pace:
        age < 13
          ? 1.35
          : age > 74
            ? 0.8
            : age > 62
              ? 1
              : 1.15 + (name.length % 5) * 0.05,
      size:
        age < 13
          ? { 5: 0.86, 6: 0.89, 7: 0.93, 8: 0.96, 9: 1, 10: 1.03, 11: 1.07 }[
              age
            ]
          : age < 16
            ? 0.95
            : age > 74
              ? 0.96
              : // Muthu stands 168 cm and Sathish 167.
                avatar.startsWith("Host_")
                ? 0.92
                : 1,
    };
  },
);
const index = Object.fromEntries(profiles.map((p, i) => [p.name, i]));
profiles.forEach((p, i) => {
  p.family = profiles.flatMap((q, j) =>
    j !== i && q.home === p.home ? [j] : [],
  );
  p.ties = [];
});
for (const line of ties.trim().split("\n")) {
  const [pair, note] = line.split(": "),
    [a, b] = pair.split("+").map((n) => {
      if (!(n in index)) throw Error("Unknown resident " + n);
      return index[n];
    });
  profiles[a].ties.push({ i: b, note });
  profiles[b].ties.push({ i: a, note });
}
export const visitorId = profiles.length;
export const visitorAvatar = "Male_Adult_20";
// Who you can be. None of them live here, though a few look like people who
// come over on the ferry. New ones go at the end: visitors keep the number.
export const looks = [
  ["Male_Adult_20", "man"],
  ["Wood_Male_01", "man"],
  ["Business_Male_02", "man"],
  ["Female_Adult_11", "woman"],
  ["Female_Adult_13", "woman"],
  ["Female_Adult_09", "woman"],
  ["Female_Adult_14", "woman"],
  ["Female_Adult_10", "woman"],
  ["Male_Adult_08", "man"],
  ["Business_Male_05", "man"],
  ["Male_Adult_02", "man"],
  ["Male_Adult_14", "man"],
  ["Sports_Male_04", "man"],
  ["Female_Adult_03_b", "woman"],
  ["Female_Adult_17", "woman"],
  ["Female_Party_01", "woman"],
].map(([avatar, gender]) => ({ avatar, gender, size: 1 }));
export const portraitOf = (look) =>
  "/assets/people/look-" + String(look || 0).padStart(2, "0") + ".webp";
