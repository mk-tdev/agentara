// Photographs you have taken. They stay in this browser and go nowhere else;
// the town only hears which sights were in them.
import { scope } from "./session.js";
const name = "agentara-album" + scope,
  most = 120;
let list = [],
  db = null,
  watch = () => {};
const open = () =>
  new Promise((ok, no) => {
    const r = indexedDB.open(name, 1);
    r.onupgradeneeded = () =>
      r.result.createObjectStore("photos", { keyPath: "id" });
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
const work = (mode, fn) =>
  new Promise((ok, no) => {
    const t = db.transaction("photos", mode),
      r = fn(t.objectStore("photos"));
    t.oncomplete = () => ok(r?.result);
    t.onerror = () => no(t.error);
  });
export const album = {
  get photos() {
    return list;
  },
  onchange: (fn) => (watch = fn),
  async load() {
    try {
      db = await open();
      list = (await work("readonly", (s) => s.getAll())).sort(
        (a, b) => b.id - a.id,
      );
      watch();
    } catch {
      // Private windows may refuse storage. Photos then last until you leave.
    }
  },
  async add(photo) {
    list = [photo, ...list];
    const old = list.splice(most);
    watch();
    if (!db) return;
    await work("readwrite", (s) => {
      for (const p of old) s.delete(p.id);
      return s.put(photo);
    }).catch(() => {});
  },
  async remove(id) {
    list = list.filter((p) => p.id !== id);
    watch();
    if (db) await work("readwrite", (s) => s.delete(id)).catch(() => {});
  },
};
