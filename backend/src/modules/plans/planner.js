// Pure planning rules: Gemini prompt, plan validation and the AI-free fallback.

export const PLAN_LENGTH = 7;
export const GEMINI_TIMEOUT_MS = 10_000;

// rules: { allowed: domains with a suitable activity, targets: selected goals among them }
// Returns why days break the rules, or null when the plan is valid.
export function planProblem(days, rules) {
  return null;
}

// feedback: [{ date, domain, difficulty, feedback }] oldest first.
export function fallbackPlan(rules, feedback) {
  return [];
}

// input: what Gemini may see about the child (age, goals, feedback). No name, birth date or disability.
export function buildPrompt(input, rules) {
  return '';
}

// Gemini's plan when it is valid and in time, else the fallback. Failures are logged, never thrown.
export async function draftPlan({ ask, input, rules, log, timeoutMs = GEMINI_TIMEOUT_MS }) {
  return fallbackPlan(rules, input.feedback);
}
