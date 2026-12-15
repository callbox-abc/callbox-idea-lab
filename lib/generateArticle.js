// Server-side article generation: the same prompt, GEO rules and validate-and-repair loop as the
// Idea Lab screen, run without the browser (used by app/api/generate/route.js, the weekly
// "Inquiry Insights" job). Server-only.

import { generateText } from "./gemini";
import { stripDashes } from "./textClean";
import { customArticlePrompt, blogTypeOf, monthYearNow } from "./articlePrompt";
import { runCheckedLoop } from "./checkedLoop";
import { approvedNumbers, cleanUserFacts } from "./approvedFacts";
import { failureSummary } from "./postCheck";
import { articleDocHtml } from "./articleDoc";

const slugify = (s) =>
  String(s || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .split("-")
    .slice(0, 5)
    .join("-");

// The writing rules ask for a "Last updated" line at the top and another under every table; the low
// promotion level keeps only the first.
export function dedupeLastUpdated(content) {
  let seen = false;
  return String(content || "")
    .split("\n")
    .filter((l) => {
      if (!/^\s*\**last updated\b/i.test(l)) return true;
      if (seen) return false;
      seen = true;
      return true;
    })
    .join("\n")
    .replace(/\n{3,}/g, "\n\n");
}

// "Last updated: 2026" -> "Last updated: December 2026" (the writer sometimes leaves the month out).
export function monthInLastUpdated(content, monthYear) {
  return String(content || "").replace(/^(\s*\**last updated:?\**:?\s*)(?:19|20)\d\d\s*$/im, "$1" + monthYear);
}

// input: { title, primaryKeyword, secondaryKeywords?, category?, blogType, userFacts?, approvedFacts? }
// Returns { article, html, failures, attempts, model } where article has meta_title, meta_description,
// slug, excerpt, content (Markdown). `failures` lists the checks that still fail ([] when clean).
export async function generateArticle(input) {
  const title = String(input.title || "").trim();
  const primaryKeyword = String(input.primaryKeyword || "").trim();
  if (!title) throw new Error("title is required");
  if (!primaryKeyword) throw new Error("primaryKeyword is required");
  const bt = blogTypeOf(input.blogType, input.promotion === "low" ? "low" : "");
  const userFacts = cleanUserFacts(input.userFacts);
  const approvedFacts = Array.isArray(input.approvedFacts) ? input.approvedFacts : [];
  // "low": CTA plus at most one relevant mention of Callbox (the weekly job). Anything else: the usual rules.
  const promotion = input.promotion === "low" ? "low" : "";

  const prompt = customArticlePrompt({
    title,
    primaryKeyword,
    secondaryKeywords: input.secondaryKeywords || "",
    category: input.category || "Lead Generation",
    blogType: bt.id,
    approvedFacts,
    userFacts,
    promotion,
  });
  let model = null;
  const best = await runCheckedLoop(
    prompt,
    { title, primaryKeyword, blogType: bt.id, wordRange: { min: bt.min, max: bt.max }, approvedNums: approvedNumbers(approvedFacts), userFacts, promotion },
    async (p) => {
      const out = await generateText({ prompt: p, maxTokens: 8192, json: true });
      model = out.model;
      return stripDashes(out.text || "");
    }
  );
  if (!best) throw new Error("The AI response could not be read after every attempt.");
  const a = best.parsed;
  const article = {
    title,
    primaryKeyword,
    blogType: bt.id,
    meta_title: a.meta_title || "",
    meta_description: a.meta_description || "",
    slug: a.slug || slugify(primaryKeyword || title),
    excerpt: a.excerpt || "",
    content: promotion === "low" ? monthInLastUpdated(dedupeLastUpdated(a.content || ""), monthYearNow()) : a.content || "",
  };
  return {
    article,
    // The same document HTML as the screen's "Copy HTML" (meta table, H1, body): what the drafter parses.
    html: articleDocHtml(article),
    failures: best.failures.map(failureSummary),
    attempts: best.attempts,
    model,
  };
}
