// People who come over on the ferry. They travel in parties, stay for a few
// hours or a few nights, and keep coming back on their own rhythm. They sit
// after the visitor in every list, so residents keep their numbers.
import { profiles, visitorId } from "./residents.js";

// home is where they sleep: "pier" means they leave the same day.
// every, offset | which days they come. in, out | which boat they take.
// musts | what they came for, in order. likes | everything else.
export const parties = [
  {
    name: "The Vermeers",
    home: "pier",
    nights: 0,
    every: 2,
    offset: 0,
    in: 0,
    out: 2,
    musts: ["playground", "lunch"],
    likes: ["beach", "coffee", "bakery", "farm", "park", "plaza", "clearing"],
  },
  {
    name: "The Whitlocks",
    home: "pier",
    nights: 0,
    every: 3,
    offset: 0,
    in: 0,
    out: 1,
    musts: ["coffee", "church"],
    likes: ["sea", "linden", "florist", "books", "stage", "bridge"],
  },
  {
    name: "Callum and Inés",
    home: "hut",
    nights: 1,
    every: 3,
    offset: 0,
    in: 0,
    out: 2,
    musts: ["trailhead", "eagle", "hut", "summit"],
    likes: ["lookout", "eagle", "lunch", "beach"],
  },
  {
    name: "Stefan Ilić",
    home: "hut",
    nights: 1,
    every: 3,
    offset: 1,
    in: 0,
    out: 2,
    musts: ["falls", "eagle", "hut", "summit"],
    likes: ["lookout", "bridge", "coffee", "churchyard"],
  },
  {
    name: "Desmond Clarke",
    home: "lunch",
    nights: 5,
    every: 7,
    offset: 5,
    in: 1,
    out: 1,
    musts: ["library"],
    likes: [
      "coffee",
      "books",
      "lookout",
      "church",
      "sea",
      "farm",
      "workshop",
      "boathouse",
      "linden",
    ],
  },
  {
    name: "Hailey and Linh",
    home: "lunch",
    nights: 1,
    every: 3,
    offset: 1,
    in: 1,
    out: 2,
    musts: ["plaza", "falls"],
    likes: ["coffee", "beach", "cinema", "florist", "bakery", "lookout"],
  },
];
// party | name | age | gender | avatar | work back home | from | mood | goal
//  | manner of speaking | background
const cast = `
0|Saskia Vermeer|38|woman|Female_Adult_17|Radio producer|Utrecht|Organized|Eat one whole meal sitting down|Brisk, narrates the plan, laughs at herself|Has a list for the day and knows that nobody will follow it.
0|Joris Vermeer|40|man|Male_Adult_02|Bridge engineer|Utrecht|Amiable|Find out how the ferry engine works|Asks how everything was built|Counts the arches on every bridge he crosses.
0|Lotte Vermeer|10|girl|Female_Child_01_c|Pupil|Utrecht|Determined|Swim farther out than her dad|Asks why, then asks why again|Is keeping score of every animal she sees.
0|Pim Vermeer|7|boy|Male_Child_01_c|Pupil|Utrecht|Excitable|Feed a goat|Loud, happy, easily distracted|Was promised goats.
1|Margaret Whitlock|66|woman|Female_Adult_11_aged|Retired botanist|Leeds|Bright|See an alpine gentian in the wild|Exact about plants, vague about everything else|Married to Gerald for 41 years and still walks ahead of him.
1|Gerald Whitlock|68|man|Male_Adult_14|Retired bus driver|Leeds|Placid|Find the best cake on the lake|Comfortable silences and gentle jokes|Rates every café in a small brown notebook.
2|Callum Reid|27|man|Sports_Male_04|Physiotherapist|Glasgow|Keen|Stand on Heron Peak before breakfast|Quick, cheerful, talks while climbing|Has climbed something every weekend since he was nineteen.
2|Inés Vidal|24|woman|Female_Adult_12_b|Geology student|Girona|Curious|Bring home a perfect piece of mica|Points at rocks mid-sentence|Met Callum on a rope in Scotland. Carries too many stones.
3|Stefan Ilić|33|man|Male_Adult_08|Photographer|Novi Sad|Patient|Photograph the eagle in flight|Quiet, describes everything as light|Has waited nine hours for one picture and would do it again.
4|Desmond Clarke|47|man|Business_Male_05|Travel writer|Bristol|Observant|Write one honest page about this town|Dry, precise, collects other people's sentences|Came for a night two years ago and keeps finding reasons to return.
5|Hailey Brooks|26|woman|Female_Party_01|Nurse|Portland|Carefree|Do nothing on purpose for two days|Easy, sunny, exaggerates|Finished a run of night shifts and booked the first place with a lake.
5|Linh Tran|27|woman|Female_Adult_03_b|Illustrator|Seattle|Dreamy|Fill a sketchbook before the boat home|Trails off, then notices something exactly|Draws strangers and gives them the picture.
`;
const small = { 7: 0.93, 10: 1.03 };
const rows = cast
  .trim()
  .split("\n")
  .map((l) => l.split("|"));
export const tourists = rows.map(
  ([party, name, age, gender, avatar, job, from, mood, goal, voice, story]) => {
    const crew = rows.filter((r) => r[0] === party),
      trip = parties[party];
    age = Number(age);
    return {
      tourist: true,
      party: Number(party),
      name,
      age,
      gender,
      avatar,
      job,
      from,
      mood,
      goal,
      voice,
      story,
      work: null,
      task: null,
      shift: null,
      hours: 0,
      rounds: null,
      home: trip.home,
      likes: [...new Set([...trip.musts, ...trip.likes])],
      child: age < 13,
      minor: age < 18,
      ties: [],
      family: rows.flatMap((r, j) =>
        r[0] === party && r[1] !== name ? [visitorId + 1 + j] : [],
      ),
      // A party walks at the speed of its slowest member.
      pace: Math.min(
        ...crew.map((r) => (r[2] < 13 ? 1.15 : r[2] > 62 ? 1 : 1.3)),
      ),
      size: small[age] || 1,
    };
  },
);
parties.forEach((p, n) => {
  p.members = tourists.flatMap((t, j) =>
    t.party === n ? [visitorId + 1 + j] : [],
  );
});
// Everyone with a name, by their place in the list of people. The visitor,
// who has no record, leaves a gap.
export const folk = [...profiles, null, ...tourists];
