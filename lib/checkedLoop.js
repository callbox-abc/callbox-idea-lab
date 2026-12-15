// The validate-and-repair loop, shared by the Idea Lab screen (browser) and the server-side
// generator (lib/generateArticle.js). The first attempt writes the article; each retry sends the
// best draft so far plus only its failed checks to be repaired, so a fix cannot undo the others.
// Keeps the attempt with the fewest failures if none passes. `callModel(prompt)` returns the
// model's reply text (JSON requested).

import { parseJSON } from "./parseJSON";
import { normalizeContent } from "./normalizeContent";
import { MAX_ATTEMPTS, neutralizeQuickAnswer, validateArticle, repairPrompt, clampMeta, wordDistance, guardRegressions } from "./postCheck";

export async function runCheckedLoop(prompt, ctx, callModel) {
  let best = null;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const p = parseJSON(await callModel(best ? repairPrompt(best.parsed, best.failures) : prompt));
    if (p) {
      const normalized = normalizeContent(p.content);
      const content = ctx && ctx.promotion === "low" ? neutralizeQuickAnswer(normalized) : normalized;
      const meta = clampMeta(p.meta_title, p.meta_description);
      const validate = (d) =>
        validateArticle({
          metaTitle: d.meta_title,
          metaDescription: d.meta_description,
          content: d.content,
          title: ctx && ctx.title,
          primaryKeyword: ctx && ctx.primaryKeyword,
          blogType: ctx && ctx.blogType,
          wordRange: ctx && ctx.wordRange,
          approvedNums: ctx && ctx.approvedNums,
          userFacts: ctx && ctx.userFacts,
          promotion: ctx && ctx.promotion,
        });
      let draft = { ...p, content, meta_title: meta.title, meta_description: meta.description };
      let failures = validate(draft);
      // A repair can break a part that was already passing (Quick Answer, meta): put that part back.
      const guarded = guardRegressions({ prev: best && best.parsed, prevFailures: best && best.failures, next: draft, nextFailures: failures, validate });
      draft = guarded.parsed;
      failures = guarded.failures;
      const dist = wordDistance(draft.content, ctx && ctx.wordRange);
      // Fewer failures wins; on a tie the draft closer to the word range wins.
      if (!best || failures.length < best.failures.length || (failures.length === best.failures.length && dist < best.dist)) {
        best = { parsed: draft, failures, attempts: attempt + 1, dist };
      }
      if (!failures.length) break;
    }
  }
  return best;
}
