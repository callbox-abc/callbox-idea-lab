import { buildRevampPrompt, buildSectionPrompt, buildRepairPrompt, parseSectioned, PROMPT_BUDGET } from "./revamp";
import { splitSections, joinSections, checkRevamp, cleanOutput, changedSections, figuresIn } from "./revampCheck";

export const MAX_REPAIRS = 2;

// Revise the whole article, or only the chosen sections, then check the result and repair it up to
// MAX_REPAIRS times. `call(prompt)` returns the model text. Unchosen sections are never touched.
export async function runRevampPipeline({ text, instr, tone, length, scope, call }) {
  const secs = splitSections(text);
  const idx = Array.isArray(scope) && scope.length && scope.length < secs.length ? [...new Set(scope)].filter((i) => i >= 0 && i < secs.length).sort((a, b) => a - b) : null;
  const target = idx ? idx.map((i) => secs[i]) : null;
  const origPart = idx ? target.map((s) => s.text).join("\n\n") : text;
  if (origPart.length > PROMPT_BUDGET - 4000) {
    throw new Error(idx ? "The chosen sections are too long to revamp together. Choose fewer sections." : "This article is too long to revamp in one go. Switch to \"Chosen sections\" and revamp a few sections at a time.");
  }
  let prompt = idx ? buildSectionPrompt(target, secs.map((s) => s.title), instr, tone, length) : buildRevampPrompt(text, instr, tone, length);
  let best = null;
  let attempts = 0;
  for (let a = 0; a <= MAX_REPAIRS; a++) {
    attempts = a + 1;
    const raw = cleanOutput(await call(prompt));
    let parts = null;
    let part = raw;
    let res;
    if (idx) {
      parts = parseSectioned(raw, idx.length);
      if (parts) part = parts.join("\n\n");
    }
    if (idx && !parts) res = { ok: false, failures: [{ code: "markers", msg: "Return exactly " + idx.length + " sections, each starting with its <<<SECTION n>>> marker line." }], stats: {} };
    else res = checkRevamp({ orig: origPart, out: part, instr, length });
    const score = (idx && !parts ? 100 : 0) + res.failures.length;
    if (!best || score < best.score) best = { raw, parts, part, res, score };
    if (res.ok) break;
    if (a < MAX_REPAIRS) prompt = buildRepairPrompt(raw, res.failures, idx ? target.map((s, k) => "<<<SECTION " + (k + 1) + ">>>\n" + s.text).join("\n\n") : origPart, [...figuresIn(origPart), ...figuresIn(instr)]);
  }
  if (best.score >= 100) throw new Error("The AI didn't keep the section format. Please try again.");
  let out = best.part;
  if (idx) {
    const next = secs.map((s) => ({ ...s }));
    idx.forEach((i, k) => (next[i].text = best.parts[k]));
    out = joinSections(next);
  }
  return { text: out, checks: best.res, attempts, scoped: idx ? idx.length : 0, ...changedSections(text, out) };
}
