// Only the public random identifier belongs in links. Ownership is an
// HttpOnly cookie, never a URL parameter or a value kept in localStorage.
export const scope =
  location.pathname.match(/^\/v\/[a-f0-9]{32}(?=\/|$)/)?.[0] || "";
export const valley = scope + "/";
export const invite = location.origin + valley;
export const idleAfter = (scope ? 20 : 10) * 60000;
export const sessionExpired = () => location.replace(valley);
export function signalActivity(send) {
  let last = 0;
  return () => {
    if (document.hidden || Date.now() - last < 15000) return;
    last = Date.now();
    send().catch(() => {
      last = 0;
    });
  };
}
export async function endValley() {
  if (
    !scope ||
    !confirm(
      "End this valley for everyone? All residents’ progress, saved keys and this invitation will be erased.",
    )
  )
    return;
  const r = await fetch(scope + "/end", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  });
  if (r.ok || r.status === 410) location.assign("/");
  else throw Error("This valley could not be closed.");
}
