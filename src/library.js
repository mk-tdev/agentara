// Short books to borrow from the library and read wherever there is a seat.
// Every one was written for this valley. A blank line starts a new page.
export const books = {
  ferry: {
    title: "The Slowest Ferry",
    by: "A keeper of the lake",
    color: 0x31596b,
    pages: [
      "The first ferry on this lake had no timetable. It left when it was full, and it was full when the captain said so.",
      "Some days that meant nine people and a goat. Other days it meant one person who looked as if they needed the crossing.",
      "A merchant once complained. He had measured the lake, he said, and at a proper speed it could be crossed in half the time.",
      "“I’m sure it could,” said the captain. “What would you do with the other half?”\n\nThe merchant opened his mouth, and looked at the water, and was still looking at it when they arrived.",
      "They say he took the ferry every week after that. He never did say why. The captain never did ask.",
      "The ferry has an engine now, and a timetable by the door. But if you sit at the stern and watch the wake, you will find that the old boat is still in there, taking exactly as long as it likes.",
    ],
  },
  bear: {
    title: "The Bear Who Overslept",
    by: "For small readers",
    color: 0x7a5230,
    pages: [
      "There was once a bear who slept straight through the spring.",
      "The snow melted. The bear slept. The primroses came up. The bear slept, with a primrose on his nose.",
      "“Somebody should wake him,” said the squirrel. “He’s missing it.”\n\n“He looks happy,” said the deer. “Let’s keep some of it for him.”",
      "So the deer remembered which stream had sung the loudest. The squirrel put by a handful of catkins. The owl learned the best of the blackbird’s songs by heart, and practiced it, not very well, all summer.",
      "The bear woke up in September. “Oh dear,” he said. “Is it over?”\n\n“Sit down,” they said.",
      "And they told him the whole spring from the beginning. It took until the first snow. The bear said it was the best one he had ever had.",
    ],
  },
  weather: {
    title: "Notes on Weather",
    by: "From the Ranger Station",
    color: 0x5f7a5a,
    pages: [
      "Mist on the lake at six means sun by ten. Go anyway. The mist is the good part.",
      "Rain that comes from the peak is short and means it. Rain that comes over the lake has nowhere to be, and will stay for supper.",
      "Thunder: count the seconds, divide by three, and that is how many kilometers you have to feel brave in.",
      "When swallows fly low, bring in the washing. When cows lie down, it means the cows were tired.",
      "The wind drops at sunset almost every day. For about ten minutes the lake is a mirror and nobody in town finishes a sentence.",
      "First snow is always later than the children say and earlier than the roofers hoped.\n\nWrite down one thing about the sky each evening. After a year you will have a book. It will not be useful. Keep it.",
    ],
  },
  bell: {
    title: "The Bell Under the Lake",
    by: "An old story, told again",
    color: 0x3d4a75,
    pages: [
      "St. Anne’s was to have two bells. The first came over the mountain on a cart. The second came by water, on a raft, in November.",
      "No one was hurt. The raft tipped, very slowly, like someone bowing. The bell went down through the green water, and people on the shore said they heard it ring once on the bottom.",
      "They sent for divers, and the divers sent a bill, and the village looked at the bill and decided that one bell was plenty.",
      "After that the fishermen used it to find their way. Drop a line west of the swimming pier, they said, and if your sinker sings, you are over the bell and the perch are to your left.",
      "The church bell rings the hours. The other keeps no time at all.",
      "If you ever stand on the shore on a very still evening and think you hear two bells, it is only the echo off the mountain. Everyone will tell you so. They will all say it a little too quickly.",
    ],
  },
  walk: {
    title: "How to Walk Uphill",
    by: "Forty years on the summit trail",
    color: 0x9a4a36,
    pages: [
      "Start slower than you want to. Then slow down.",
      "Do not look at the summit. It has seen people looking at it before, and it moves back.",
      "Look instead at the next bend. Bends are friendly. They are always about as far away as they seem.",
      "When you stop for breath, do not say you are stopping for breath. Say, “Look at that.” There is always something to be looking at, and by the third time you will not be pretending.",
      "Eat your sandwich one stop before the place you planned to eat it.",
      "At the top, sit down before you take a picture. The view has been there for some time, and so far it has waited for everybody.",
    ],
  },
  night: {
    title: "A Small Guide to the Dark",
    by: "The keeper of the lookout telescope",
    color: 0x2b2540,
    pages: [
      "Your eyes need twenty minutes. For the first five you will see nothing and feel foolish. That is what the first five are for.",
      "Lie down. Standing up to look at the sky is like reading a map on a wall from the side.",
      "There is a Plough, a Swan, a Hunter, and a Queen in a chair, though the chair is mostly up to you.",
      "The stars that twinkle are stars. The ones that hold steady are planets, and they are holding steady because they are close, in the sense that a neighbor two valleys over is close.",
      "In winter, on some nights, a green light comes up behind the peak and folds itself like a curtain in a window. No one has ever managed to be bored by it.",
      "Before you go in, find one star and decide it is yours. No one checks. It will be there tomorrow, a few minutes early.",
    ],
  },
};
export const titles = Object.fromEntries(
  Object.entries(books).map(([k, b]) => [k, b.title]),
);
