// Per-article context for the generation prompt: topic scope (Task 5), vertical-matched
// proof (Task 8), benchmarks (Task 9), peer set and roundup table (Tasks 6 and 7).
import { proofPointsBlock, benchmarksBlock } from "./proofPoints";
import { peerBlock, isRoundup } from "./peers";

// Vertical ids match PROOF_POINTS[].vertical.
export const VERTICALS = [
  { id: "it", label: "IT / Tech", re: /\b(it services?|managed service|msp|cloud|saas|software|tech(nology)?|cyber\w*|infosec|devops|data center|ai\b|artificial intelligence|iot|erp)\b/i },
  { id: "logistics", label: "logistics", re: /\b(logistics|freight|supply chain|shipping|warehous\w*|3pl)\b/i },
  { id: "manufacturing", label: "manufacturing", re: /\b(manufactur\w*|industrial|factory)\b/i },
  { id: "healthcare", label: "healthcare", re: /\b(health\w*|medical|pharma\w*)\b/i },
  { id: "finance", label: "finance", re: /\b(fintech|bank\w*|financial services|insurance)\b/i },
];

// IT, SaaS and Cyber share one case-study pool (checklist Task 8).
export function detectVertical(...texts) {
  const hay = texts.filter(Boolean).join(" ");
  if (/\bIT\b/.test(hay)) return "it"; // uppercase only: "it" is a common word
  const hit = VERTICALS.find((v) => v.re.test(hay));
  return hit ? hit.id : "any";
}

// Service-page topics Callbox already ranks for. An article about one must not turn into
// an introduction to another (Task 5).
export const INTENTS = [
  { id: "ppc", label: "PPC / paid search", re: /\b(ppc|paid search|paid media|google ads|adwords|sem\b|cpc|pay[- ]per[- ]click)\b/i, define: /\b(ppc|pay[- ]per[- ]click|paid search|sem|search engine marketing)\b/i },
  { id: "seo", label: "SEO", re: /\b(seo|search engine optimi[sz]ation)\b/i, define: /\b(seo|search engine optimi[sz]ation)\b/i },
  { id: "aeo", label: "AEO / GEO", re: /\b(aeo|geo\b|answer engine|generative engine|ai search)\b/i, define: /\b(aeo|answer engine optimi[sz]ation|geo|generative engine optimi[sz]ation)\b/i },
  { id: "sdr", label: "SDR / appointment setting", re: /\b(sdr|appointment setting|outsourced sales|cold (email|call)\w*|outbound)\b/i, define: /\b(sdr|sales development representatives?|appointment setting)\b/i },
  { id: "abm", label: "ABM", re: /\b(abm|account[- ]based)\b/i, define: /\b(abm|account[- ]based marketing)\b/i },
];

export function classifyIntent(...texts) {
  const hay = texts.filter(Boolean).join(" ");
  const hit = INTENTS.find((i) => i.re.test(hay));
  return hit ? hit.id : "general";
}

// Sentences that define a topic other than the article's own ("SEO is...", "AEO stands for...").
export function foreignDefinitions(content, intentId) {
  if (!intentId || intentId === "general") return [];
  const sents = String(content || "").replace(/[*>#]/g, " ").split(/(?<=[.!?])\s+/);
  const out = [];
  INTENTS.filter((i) => i.id !== intentId).forEach((i) => {
    const term = i.define.source;
    const defRe = new RegExp("(?:^|\\s)(?:" + term + ")\\b[^.!?]{0,60}\\b(?:is|are|means|refers to|stands for)\\b|\\b(?:" + term + ")\\s*\\([^)]{3,60}\\)", "i");
    sents.forEach((s) => {
      if (defRe.test(s)) out.push(s.trim().slice(0, 140));
    });
  });
  return out;
}

export function scopeBlock(intentId) {
  const own = INTENTS.find((i) => i.id === intentId);
  if (!own) return "";
  const others = INTENTS.filter((i) => i.id !== intentId).map((i) => i.label);
  return (
    "TOPIC SCOPE: This article is about " + own.label + " only. Keep it 100% on that topic. Do not include introductory definitions, explainer sections or \"what is\" paragraphs for " + others.join(", ") + ". Callbox already has dedicated service pages for those, and this article must not compete with them. A passing mention by name is fine; defining or explaining them is not."
  );
}

// The "low" promotion level (weekly Inquiry Insights): a neutral table, no Callbox in it, nothing rated.
export const LOW_TABLE_BLOCK = "TABLES: For any comparison use a markdown table of 3 to 4 rows with clear column headers. Compare approaches in general terms (for example in-house hiring, software-only tools, and outsourcing to a specialist team), never named vendors and never Callbox. Every cell is a short phrase that states a trade-off in words; each option has at least one real strength and one real limit. No one-word ratings, no cost or speed ratings, no figures. Put the line \"**Last updated:** [month year]\" ONLY at the top of the article, not under the table.";

export function tableBlock(roundup, low = false) {
  if (low) return roundup ? "" : LOW_TABLE_BLOCK;
  return roundup
    ? ""
    : "TABLES: For any comparison, evaluation or strategy breakdown, use a comprehensive 4-to-5 row markdown table with clear column headers (it is exported as an HTML table). When comparing delivery models, contrast: 1) In-House Team, 2) AI-Only Tools / Software, and 3) Human + AI Agency (Callbox). Evaluate concrete metrics: ramp time to first held meeting, tech stack and tooling overhead ($/rep/mo), contact data verification frequency, compliance logging, and average cost per held meeting. Add the visible line \"**Last updated:** " + new Date().getFullYear() + "\" directly under it.";
}

// ctx: { title, primaryKeyword, secondaryKeywords, blogType, hook, service }
export function articleContextBlock(ctx) {
  const c = ctx || {};
  const vertical = detectVertical(c.title, c.primaryKeyword, c.secondaryKeywords);
  const intent = classifyIntent(c.title, c.primaryKeyword);
  const roundup = isRoundup(c.title, c.blogType);
  return [
    scopeBlock(intent),
    roundup ? peerBlock() : tableBlock(false, c.promotion === "low"),
    c.promotion === "low" ? "" : proofPointsBlock(vertical),
    benchmarksBlock(),
  ]
    .filter(Boolean)
    .join("\n\n");
}
