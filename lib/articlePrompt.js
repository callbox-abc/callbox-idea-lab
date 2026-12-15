// Prompt assembly for a custom-title article, shared by the Idea Lab screen and the server-side
// generator (lib/generateArticle.js).

import { BTYPES, VOICE, VOICE_LISTICLE, VOICE_HOWTO, VOICE_STRATEGY, VOICE_ARTICLE } from "./blogTypes";
import { GEO_RULES } from "./geoRules";
import { writingInstruction } from "./writingInstruction";
import { articleContextBlock } from "./articleContext";
import { approvedFactsBlock, userFactsBlock } from "./approvedFacts";

// The "low" promotion level has no figures and no Callbox filler to fill space, so Strategy (the longest
// type) runs 1500-1800 words instead of 1800-2000; the other types keep their ranges.
export const LOW_RANGES = { strategy: { min: 1500, max: 1800 } };
export const blogTypeOf = (blogType, promotion) => {
  const bt = BTYPES.find((b) => b.id === blogType) || BTYPES[2];
  return promotion === "low" && LOW_RANGES[bt.id] ? { ...bt, ...LOW_RANGES[bt.id] } : bt;
};

export const monthYearNow = () => new Date().toLocaleString("en-US", { month: "long", year: "numeric" });

// The voice for a blog type plus the GEO rules, the writing instruction and the approved facts.
// "low" promotion level (the weekly Inquiry Insights job): CTA plus at most one relevant mention, and
// qualitative writing. LOW_PROMOTION_RULES is appended after the voice and the GEO rules and says it
// overrides them; lowPromotionVoice() also rewrites the voice sentences that ask for the opposite
// (a Callbox pitch in the closing, "stats in at least 3 sections"), because a long voice beats a short
// override when they disagree.
export const LOW_PROMOTION_RULES = `PROMOTION LEVEL: LOW. This block overrides every earlier instruction about Callbox and about figures. The article exists to help the reader decide and act, not to sell, and it states nothing it cannot support.
CALLBOX
- Name Callbox at most TWICE in the whole article: once in the final call to action (required), and at most once in the body, only where the sentences right before and after it are about that exact point and would be weaker without it. If no such place exists, name Callbox only in the final call to action.
- Never name Callbox in the opening paragraph, the Quick Answer, any heading, the meta title, the meta description or any FAQ answer. The Quick Answer answers the question in the title in plain words.
- Never describe Callbox as an agency, company or provider ("Founded in 2004", "Callbox is a global ..."). Never make Callbox the subject of a claim about what it offers or delivers ("Callbox delivers ...", "leverage Callbox to ..."). A body mention must explain how one specific thing works or give a concrete example.
- Never put Callbox in a table, a list of options, a comparison or a roundup. Everywhere else say "we" or describe the approach without naming the company.
CLOSING
- The last "## " heading is the closing section. Its heading is neutral and short (for example "Your Next Step") and never names Callbox. It comes after Key Takeaways and the FAQ.
- The closing section is ONE paragraph of 2 to 3 sentences: a neutral takeaway for the reader, then the call to action as the last sentence. The call to action names Callbox once and carries ONE markdown link to https://www.callboxinc.com/ (the home page exactly; never any other address, never a deeper page, never an invented URL, never example.com). Do not describe the approach, the method or what Callbox or outsourced teams do or achieve in the closing: no "predictable pipeline", "scale", "accelerate", "workflows", "solutions" or "services". The call to action is an offer to talk, with the link text being just "Callbox", for example: To talk through your own situation, you can reach the team at [Callbox](https://www.callboxinc.com/).
META
- The meta description says what the reader will learn or be able to do. It contains no call to action: no "book", "demo", "schedule", "contact us", "get started", "free consultation" or similar.
QUICK ANSWER
- It answers the question in the title directly and neutrally. For a how-to title, sentence 1 says how it is done ("You find ... by ...", "Start by ...") and does not define the title phrase as a noun ("Finding X is the process of ..."). It makes no claim about results: no "improves", "optimizes", "accelerates", "increases", "boosts".
TABLES
- A comparison table describes each option's trade-off in words. Never rate options with one-word ratings (Low, High, Moderate, Fast, Slow, Instant, Rigorous, Minimal) and never give one option, least of all outsourcing or an agency, the best value in every column. Each option gets at least one real strength and one real limit. Leave out cost and speed columns you cannot support.
SCENES AND OPENERS
- Use at most TWO short illustrative scenes in the whole article (a paragraph that starts "Picture ..." or "Imagine ..."). This overrides the instruction to include a scene in three sections. Never open two consecutive sections the same way. Use no more than one Expert Tip.
- Do not use the "Monday morning forecast call" scene or a "stale contact list" opener: pick a different, specific setting that fits THIS topic. Use "The catch is" or "The trade-off is" at most once each in the whole article.
READER
- Write for the ONE reader named in the angle (one role or situation). Do not add a second audience (for example finance leaders in an article about IT directors) as a main topic; other roles appear only in one sentence where they matter.
- No absolutes you cannot support: never "guarantees", "proven", "always", "every", "instantly".
BUYER DOUBTS
- If the facts below contain "What makes buyers hesitate", the first doubt listed gets its own "##" heading, phrased as a question the reader would ask (cost: "Is ... worth the cost?"; a provider they already use: "How is this different from ...?"; results: "How do you know the meetings will be the right ones?"), answered honestly and neutrally in 2 to 4 full sentences of prose (a table alone is not an answer) with no claim that any provider is better.
FIGURES
- Use no numbers, percentages, durations, timeframes or ranges ("within 30 days", "6 to 9 months", "72 hours", "3 to 5 years") unless the exact figure is in the facts supplied below. This cancels every earlier instruction to include a figure, benchmark, statistic or timeline in each section or paragraph. Write the point in words or with one concrete worked example instead. Years such as 2026 are fine. In comparison tables compare in words (higher, lower, slower), not in invented numbers.
- Write "**Last updated:**" once, as line one of the body. Do not add a second "Last updated" line under a table.`;

const LOW_CLOSING = 'Closing section (its OWN neutral "## " heading placed AFTER the Key Takeaways and the FAQ, such as "## Your Next Step", never naming Callbox; ONE paragraph of 2-3 sentences: a neutral takeaway for the reader, then one call to action as the last sentence, naming Callbox once, with a link)';

// The voice with its Callbox pitch and number-forcing sentences replaced. A phrase that is not found is
// skipped, so a reworded voice degrades to the override block alone (scripts/test-low-promotion.mts
// fails if any of these stops matching).
export const LOW_PROMOTION_EDITS = [
  [/Callbox closing CTA\(positioned as a trusted long-term partner[^)]*\)/, LOW_CLOSING],
  [/Closing section \(its OWN "## " heading[\s\S]*?\)\. Rules:/, LOW_CLOSING + ". Rules:"],
  [/Callbox reference\(woven in naturally[^)]*\)/, "Worked example section(one concrete scenario that shows the method in action, no vendor named)"],
  [/Strategy blogs close with Key Takeaways then Callbox CTA only\./, "Strategy blogs close with Key Takeaways then the closing section only."],
  [/Stats must appear in at least 3 sections\./, "Use no statistics, figures or durations unless they are supplied."],
  [/Callbox appears in the Quick Answer, once mid-article as a soft proof point, in the first sentence of the closing section, and in the final CTA, and nowhere else as a pitch\./, "Callbox is named only as the promotion level block says."],
  [/Callbox appears naturally in the body once as a soft proof point, in the first sentence of the closing section, and in its action prompt\./, "Callbox is named only as the promotion level block says."],
];
export function lowPromotionVoice(voice) {
  return LOW_PROMOTION_EDITS.reduce((v, [from, to]) => v.replace(from, to), String(voice || ""));
}

export function voiceFor(blogType, approvedFacts, promotion) {
  const low = promotion === "low";
  const voice = blogType === "listicle" ? VOICE_LISTICLE : blogType === "howto" ? VOICE_HOWTO : blogType === "strategy" ? VOICE_STRATEGY : blogType === "article" ? VOICE_ARTICLE : VOICE;
  return (
    (low ? lowPromotionVoice(voice) : voice) +
    (blogType === "article" ? "\n\nARTICLE ORDER: keep the punchy hook first, then place the Quick Answer within roughly the first 100 words." : "") +
    "\n\n" +
    GEO_RULES +
    "\n\n" +
    writingInstruction(monthYearNow()) +
    "\n\n" +
    approvedFactsBlock(approvedFacts) +
    // Last, so it has the final word over everything above.
    (low ? "\n\n" + LOW_PROMOTION_RULES : "")
  );
}

export function customArticlePrompt({ title, primaryKeyword = "", secondaryKeywords = "", category = "Lead Generation", blogType, approvedFacts, userFacts, promotion }) {
  const bt = blogTypeOf(blogType, promotion);
  const btP = "Type:" + bt.label + " " + bt.min + "-" + bt.max + " words.";
  const year = new Date().getFullYear();
  return (
    'Blog Callbox Inc."' + title + '" PK:"' + primaryKeyword + '"' + (secondaryKeywords ? ' SK:"' + secondaryKeywords + '"' : "") + " Cat:" + category + ". " + btP + " " + voiceFor(bt.id, approvedFacts, promotion) +
    "\n\n" +
    articleContextBlock({ title, primaryKeyword, secondaryKeywords, blogType: bt.id, promotion }) +
    (userFactsBlock(userFacts) ? "\n\n" + userFactsBlock(userFacts) + "\n\n" : " ") +
    'ONLY JSON:{meta_title(50-58 chars),meta_description(140-152 chars and ends with a period),slug(3-5 words lowercase hyphenated),excerpt,content(' + bt.min + "-" + bt.max + ' words (aim for about ' + Math.round((bt.min + bt.max) / 2) + '),"## " main headings and "### " sub-headings plus the GEO formats,' + year + "),service,industries}"
  );
}
