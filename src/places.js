import { blocks, cabins } from "./town.js";
import { spots, profiles } from "./map.js";
import { checkpoints } from "./hikes.js";
// One line per place, for the place cards.
const about = {
  coffee: "Espresso, plum cake, and the best seats on the square.",
  hall: "Permits, town meetings, and the desk of the Lake Letter.",
  grocer: "Apples from the orchard and everything else from the valley.",
  florist: "Meadow flowers, tied while you wait.",
  books: "New, used, and one shelf of maps nobody is allowed to buy.",
  cinema: "One screen, eighteen seats, a different film every week.",
  lunch: "Rooms above, lake trout below. Open since 1891.",
  bakery: "The ovens are lit at four. The walnut loaf is gone by ten.",
  library: "Two reading tables and a view of the linden.",
  clinic: "One doctor, one nurse, one pharmacist.",
  school: "A single mixed-age classroom.",
  workshop: "Larch, clay, and sawdust. Half the town’s balconies began here.",
  gym: "Treadmills, weights, and circuits with Kenji.",
  boathouse: "Hulls on trestles and the smell of pine tar.",
  church: "White tower, slate roof, and an organ that needs patience.",
  ranger: "Trail maps, weather notes, and lost gloves.",
  barn: "Alpine cheese and winter hay.",
  plaza: "Where the four streets meet around the fountain.",
  water: "Cold enough to drink, and everyone does.",
  linden: "Older than the town hall. Everyone has sat under it.",
  pier: "The ferry ties up at the end, three times a day. Hop aboard and ride across.",
  dock: "Kayaks and a rowboat, free to take out. They find their own way home. The sailboat ties up at the swimming pier.",
  sea: "A shingle shore and a long row of benches facing the lake.",
  overlook: "The quiet end of the promenade.",
  park: "Lawns, old trees, and a bandstand by the water.",
  stage: "Music on warm evenings.",
  playground: "Swings, a slide, and a disputed seesaw.",
  beach: "Smooth stones, cold clear water, and a kayak by the swimming pier.",
  garden: "Four raised beds and one ambitious pumpkin.",
  bridge: "Stone arch over the mill stream.",
  churchyard: "Old names and a view down to the lake.",
  lookout: "First stop above the trees. The whole town at your feet.",
  trailhead: "Both trails start here, behind the church. Check the weather.",
  falls: "Meltwater comes off the south face in nine drops, pool to pool.",
  eagle: "A ledge at the turn of the path. The nest is on the next one along.",
  hut: "Six bunks, a stove, and one long table. Leave your boots by the door.",
  summit: "Highest point above the town. Lake, valley, and snow behind you.",
  clearing: "A break in the spruces, halfway up.",
  farm: "Cows, goats, sheep, and a view of the lake.",
  pitch: "Two goals and no referee.",
  orchard: "Apple trees above the east road.",
  campfire:
    "Lit at half past six, burning until half past eleven. Pull up a log.",
  jetty: "Perch at dusk, trout at dawn, and one pike nobody can land.",
  mycabin:
    "Yours for as long as you like. A bed, a stove, and a wall for your best catch.",
  sauna:
    "Hot stones, larch benches, and a cold lake eight steps from the door.",
  hammock: "Slung between two posts in the park. First come, first served.",
  market:
    "Honey cake and cheese on Saturdays, nine till one. Bare trestles otherwise.",
  concert: "Chairs in front of the bandstand. Every Friday at ten past seven.",
  bonfire: "A ring of stones, waiting for midsummer.",
  supper: "Room for fourteen. Birthdays, harvest supper, and most lunches.",
  rink: "Freezes hard in deep winter. Skates are by the shore.",
  sledding: "Deep snow, a steep start, and a long slide out.",
  cave: "Six chambers behind the water, with a lake, paintings and a back way out. Bring your torch.",
  ferrata:
    "Iron rungs and a steel cable, 176 meters up beside the falls, with a wire bridge on the way.",
  canyon:
    "Down through the falls by rope, zip line, slide and jump. A guide can take you up.",
  spring:
    "Warm all year, on a ledge off the Falls Path. Best after dark, or in snow.",
  balloon:
    "One balloon, and a breeze that always brings it back. Up by day, in dry weather.",
  cablecar:
    "Ten cabins, over the woods to the hut in a minute and a half. Step in when one stops.",
  stables:
    "Horses by the day. They manage the streets, the meadows and the trails as far as the hut.",
  cabletop: "The upper station, beside the hut. The summit is still a walk.",
  cove: "Two alligators live in the reeds. Read the sign and keep your distance.",
};
const title = (k) =>
  spots[k][2].replace(/^the /, "").replace(/^\w/, (c) => c.toUpperCase());
const isHome = (k) => k.startsWith("house");
export const places = Object.fromEntries(
  Object.keys(spots).map((k) => {
    const names = isHome(k)
      ? [
          ...new Set(
            profiles
              .filter((p) => p.home === k)
              .map((p) => p.name.split(" ").at(-1)),
          ),
        ].join(" and ")
      : "";
    return [
      k,
      {
        key: k,
        title: title(k),
        group: isHome(k)
          ? "Homes"
          : [...blocks, ...cabins].some((b) => b.key === k)
            ? "Shops and buildings"
            : checkpoints.includes(k) ||
                ["cave", "ferrata", "canyon"].includes(k)
              ? "On the mountain"
              : "Outdoors",
        about: isHome(k) ? "Home of the " + names + " household." : about[k],
      },
    ];
  }),
);
