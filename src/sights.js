// Everything there is to find with the camera. `at` is a fixed place with the
// distance it can be taken from; the rest move about, or come and go.
import { spots } from "./map.js";
import { isle, campfire } from "./town.js";
const view = (k, name, hint, range) => ({
  key: k,
  name,
  hint,
  kind: "view",
  at: spots[k].slice(0, 2),
  range,
});
export const sights = [
  ["deer", "Roe deer", "Grazing where the woods open up. Keep still."],
  [
    "bear",
    "Brown bear",
    "Deep in the forest, spring to autumn. Not too close.",
  ],
  ["pike", "A pike", "Dive among the weeds and look for the longest fish."],
  ["heron", "Grey heron", "Fishing in the shallows. Go slowly."],
  ["eagle", "Golden eagle", "Circling over the peak on a dry day."],
  ["duck", "Mallards", "Along the promenade, most of the time."],
  ["alligator", "Alligator", "Heron Point is closer than you think."],
  ["dog", "Biscuit", "The Hubers’ beagle."],
  ["cow", "Cows at pasture", "East of town, chewing."],
  ["leap", "A leaping trout", "Patience, at sunset."],
  ["squirrel", "Red squirrel", "In the park. It keeps a tree between you."],
  ["rabbit", "Rabbits", "In the long grass, early and late."],
  ["fox", "A fox", "After dark, along the edge of town. Stand still."],
  ["owl", "Tawny owl", "On a dead tree beside the summit trail."],
  ["otter", "The otters", "Off the swimming pier, or beside you as you dive."],
]
  .map(([key, name, hint]) => ({ key, name, hint, kind: "animal" }))
  .concat(
    view("summit", "Heron Peak", "From the top, or from the trail below.", 60),
    view("falls", "Silver Falls", "Best from the foot of the drop.", 45),
    view("lookout", "Valley Lookout", "The whole town below you.", 14),
    view("linden", "The old linden", "On the square.", 26),
    view("church", "St. Anne’s", "White tower, slate roof.", 55),
    {
      key: "island",
      name: "The island",
      hint: "Somebody should row out and look.",
      kind: "view",
      at: [isle.x, isle.z],
      range: 40,
    },
    {
      key: "fire",
      name: "The campfire",
      hint: "After half past six.",
      kind: "view",
      at: [campfire.x, campfire.z],
      range: 16,
    },
    ...[
      ["ferry", "The lake ferry", "Three crossings a day."],
      ["sunset", "Sun on the ridge", "First light or last."],
      ["rainbow", "A rainbow", "Sun behind you, rain in front."],
      ["lightning", "Lightning", "Quick hands, or luck."],
      ["star", "A shooting star", "Clear nights. Look up."],
      ["market", "Market day", "Saturday morning."],
      ["race", "The boat race", "Sunday at three."],
      ["lanterns", "Lantern night", "Wednesday, after dark."],
      ["snow", "Snow on the roofs", "Wait for winter."],
      ["bonfire", "The midsummer bonfire", "Once a year, in the park."],
      ["lights", "Winter lights", "The linden, after dark in the cold months."],
      ["snowman", "A snowman", "Somebody has to build it first."],
      ["concert", "The band", "Friday evening at the bandstand."],
      ["aurora", "Northern lights", "Clear winter nights. Face the peak."],
      [
        "cloudsea",
        "A sea of clouds",
        "Be near the summit before breakfast, some mornings.",
      ],
      ["bell", "The sunken bell", "On the lake bed, beyond the swimming pier."],
    ].map(([key, name, hint]) => ({ key, name, hint, kind: "moment" })),
  );
export const sightKeys = new Set(sights.map((q) => q.key));
