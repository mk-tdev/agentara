// What you do, on its way to the valley: one thing at a time and in order.
// Of these only the newest matters, so they never pile up.
const latest = new Set(["move", "paddle", "climb"]);
export function makeOutbox(
  post,
  now = () => performance.now(),
  clock = Date.now,
) {
  const queue = [];
  let busy = null,
    settled = -1e9,
    number = 0,
    told = -1e9,
    lost = false;
  // Footsteps the server has not heard about yet.
  const trail = {
    room: null,
    steps: [],
    step(room, pos) {
      if (room !== trail.room) Object.assign(trail, { room, steps: [] });
      const last = trail.steps.at(-1);
      if (!last || Math.hypot(pos[0] - last[0], pos[1] - last[1]) > 1.2)
        trail.steps.push([pos[0], pos[1]]);
    },
    clear() {
      if (trail.steps.length) trail.steps = [];
    },
  };
  async function pump() {
    if (busy) return;
    while ((busy = queue.shift())) {
      const { name, data, done } = busy,
        steps = trail.steps,
        said = name === "move" ? { ...data, n: number } : data,
        walked = name === "move" && data.room === trail.room,
        n = walked ? steps.length : 0;
      try {
        const answer = await post(
          name,
          n ? { ...said, via: steps.slice() } : said,
        );
        // More steps may have been taken in the meantime. Those stay.
        if (n && trail.steps === steps) steps.splice(0, n);
        settled = name === "move" ? now() : -1e9;
        if (name === "move") lost = false;
        done.forEach(([ok]) => ok(answer));
      } catch (e) {
        if (name === "move") lost = true;
        done.forEach(([, no]) => no(e));
      }
    }
  }
  return {
    trail,
    send(name, data = {}) {
      if (name === "move") {
        // Always counting up, over a reload and across two pages as well.
        number = Math.max(number + 1, clock());
        told = now();
      }
      return new Promise((ok, no) => {
        const last = queue.at(-1);
        if (latest.has(name) && last?.name === name) {
          last.data = data;
          last.done.push([ok, no]);
        } else queue.push({ name, data, done: [[ok, no]] });
        pump();
      });
    },
    // News that left before your last steps got there says where you were, not
    // where you are. After a long silence the server is believed anyway.
    lost: () => lost && !busy,
    stale: (heard) => number > (heard ?? 0) && now() - told < 12000,
    // Whether the server may still be a few steps behind you.
    unsettled: () =>
      busy?.name === "move" ||
      queue.some((q) => q.name === "move") ||
      now() - settled < 300,
  };
}
