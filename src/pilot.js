// Simulation slots are zero-based. Fail closed on roster changes in the server.
export const pilot = [16, 32, 28, 17, 25];
export const providers = {
  local: "Local rules",
  openai: "OpenAI",
  anthropic: "Anthropic Claude",
  ollama: "Ollama Cloud",
  gemini: "Google Gemini",
};
export const routeFor = (routes, i) =>
  routes[i] ??
  (pilot.includes(i) ? routes.pilot : undefined) ??
  routes.town ?? { provider: "local", model: "" };
