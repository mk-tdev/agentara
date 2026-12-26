// How each person sounds when replies are read aloud. The browser only hands
// over a list of names, so the names tell us who sounds like whom.
const women =
    /\b(female|zira|aria|jenny|michelle|emma|ava|ana|sonia|libby|maisie|natasha|clara|neerja|heera|hazel|susan|catherine|linda|eva|samantha|karen|moira|tessa|fiona|victoria|allison|kate|serena|veena|nicky|joelle|zoe|martha|molly|emily|leah|luna|yan|rosa|asilia|ezinne|imani)\b|google us english/i,
  men =
    /\b(male|david|mark|guy|christopher|eric|roger|steffan|andrew|brian|ryan|thomas|william|liam|prabhat|ravi|george|james|richard|sean|alex|daniel|fred|tom|aaron|arthur|gordon|oliver|rishi|lee|evan|nathan|connor|mitchell|sam|wayne|luke|chilemba|abeo|elimu)\b/i,
  // Joke voices that ship with a Mac.
  novelty =
    /\b(albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|junior|ralph|kathy|eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley)\b/i,
  young = /\b(ana|maisie)\b/i;

export const sounds = ({ name }) =>
  women.test(name) ? "woman" : men.test(name) ? "man" : null;

// Temperament: how high and how fast somebody talks.
const lively = [1.06, 1.1],
  brisk = [1, 1.1],
  firm = [0.95, 1.03],
  soft = [1.02, 0.92],
  slow = [0.96, 0.88],
  even = [1, 0.97];
export const tones = {
  Wry: slow,
  Steady: slow,
  Warm: soft,
  Bold: lively,
  Bouncy: lively,
  Composed: even,
  Easygoing: even,
  Competitive: lively,
  Dreamy: soft,
  Generous: [0.92, 1.05],
  Sharp: brisk,
  Restless: brisk,
  Cheeky: lively,
  Gentle: soft,
  Thoughtful: soft,
  Curious: lively,
  Upbeat: lively,
  Fearless: brisk,
  Exacting: firm,
  Spirited: lively,
  Diplomatic: even,
  "Absent-minded": slow,
  Gruff: [0.88, 0.92],
  Hearty: [0.94, 1.06],
  Torn: slow,
  Charming: even,
  Playful: lively,
  Shy: soft,
  Vigilant: firm,
  Quiet: slow,
  Mellow: slow,
  Inventive: lively,
  Guarded: slow,
  Mischievous: [1.05, 1],
  Precise: firm,
  Intense: brisk,
  Patient: soft,
  Nostalgic: slow,
  Observant: soft,
  Weathered: [0.88, 0.9],
  Practical: firm,
  Relaxed: slow,
  Tireless: brisk,
  Bossy: brisk,
  Unhurried: [0.95, 0.84],
  Content: slow,
  Adventurous: lively,
  Inquisitive: lively,
  Kind: soft,
  Organized: brisk,
  Amiable: even,
  Determined: firm,
  Excitable: lively,
  Bright: lively,
  Placid: slow,
  Keen: lively,
  Carefree: even,
};

// A person's voice, or null when the browser has none that suits, with the
// pitch and rate that make it theirs.
export function voiceFor(p, i, voices) {
  // Small children sound closest to a woman's voice, pitched up.
  const like =
      p.child || p.gender === "woman" || p.gender === "girl" ? "woman" : "man",
    english = voices.filter(
      (v) => /^en\b/i.test(v.lang.replace("_", "-")) && !novelty.test(v.name),
    ),
    // Natural voices first, then those on this computer: the ones Chrome
    // streams can fall silent halfway through a long reply.
    worth = (v) => (/natural/i.test(v.name) ? 2 : v.localService ? 1 : 0),
    best = (list) => {
      const top = Math.max(...list.map(worth));
      return list
        .filter((v) => worth(v) === top)
        .sort((a, b) => (a.name < b.name ? -1 : 1));
    },
    right = english.filter((v) => sounds(v) === like),
    kids = right.filter((v) => young.test(v.name)),
    grown = right.filter((v) => !young.test(v.name)),
    // An unnamed voice may still suit; one we know to be wrong never does.
    pool = best(
      p.child && kids.length
        ? kids
        : grown.length
          ? grown
          : right.length
            ? right
            : english.filter((v) => !sounds(v)),
    ),
    voice = pool.length ? pool[i % pool.length] : null,
    known = voice && sounds(voice) === like;
  let [pitch, rate] = tones[p.mood] ?? even;
  // Without a voice we trust, pitch has to do all the work.
  if (!known) pitch *= like === "woman" ? 1.45 : 0.85;
  if (p.child && !young.test(voice?.name ?? "")) pitch *= p.age < 8 ? 1.4 : 1.3;
  else if (p.minor) pitch *= 1.08;
  if (p.age >= 70) {
    pitch *= 0.93;
    rate *= 0.92;
  }
  // Neighbours who share a voice still differ a little.
  pitch *= 1 + (((i * 3) % 7) - 3) * 0.02;
  // Age and temperament may lower a woman's voice, but never into a man's.
  const least = like === "woman" ? 0.96 : 0.7;
  return {
    voice,
    pitch: Math.min(2, Math.max(least, pitch)),
    rate: Math.max(0.84, rate),
  };
}

// Browsers load their voices on first asking, so ask before they are needed.
export const warmUp = () => void window.speechSynthesis?.getVoices();

export function speak(text, p, i, done) {
  const u = new SpeechSynthesisUtterance(text),
    { voice, pitch, rate } = voiceFor(p, i, window.speechSynthesis.getVoices());
  if (voice) u.voice = voice;
  u.lang = voice?.lang ?? "en-US";
  u.pitch = pitch;
  u.rate = rate;
  u.onend = u.onerror = done;
  window.speechSynthesis.speak(u);
}
