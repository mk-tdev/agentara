// Simulation slots are zero-based. Fail closed on roster changes in the server.
export const pilot = [16, 32, 28, 17, 25];
export const providers = {
  local: "Local rules",
  openai: "OpenAI",
  anthropic: "Anthropic Claude",
  ollama: "Ollama Cloud",
  gemini: "Google Gemini",
};
export const tasks = {
  leisure: "Personal decisions",
  conversation: "Resident conversations",
  discussion: "Group discussions",
  visitor: "Visitor chat",
  safety: "Visitor safety",
};
export const routeKey = (scope, task) =>
  task ? scope + ":" + task : String(scope);
export function routeFor(routes, i, task) {
  for (const scope of [i, ...(pilot.includes(i) ? ["pilot"] : []), "town"]) {
    const found =
      routes[routeKey(scope, task)] ??
      (task === "safety" ? routes[routeKey(scope, "visitor")] : undefined) ??
      routes[scope];
    if (found) return found;
  }
  return { provider: "local", model: "" };
}
