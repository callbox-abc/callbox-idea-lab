// Prompt assembly for a custom-title article, shared by the Idea Lab screen and the server-side
// generator (lib/generateArticle.js).

import { BTYPES, VOICE, VOICE_LISTICLE, VOICE_HOWTO, VOICE_STRATEGY, VOICE_ARTICLE } from "./blogTypes";
import { GEO_RULES } from "./geoRules";
import { writingInstruction } from "./writingInstruction";
import { articleContextBlock } from "./articleContext";
import { approvedFactsBlock, userFactsBlock } from "./approvedFacts";

export const blogTypeOf = (blogType) => BTYPES.find((b) => b.id === blogType) || BTYPES[2];

export const monthYearNow = () => new Date().toLocaleString("en-US", { month: "long", year: "numeric" });

// The voice for a blog type plus the GEO rules, the writing instruction and the approved facts.
// "low" promotion level (the weekly Inquiry Insights job): CTA plus at most one relevant mention. It is
// appended after the voice and the GEO rules and says it overrides their Callbox placement rules.
export const LOW_PROMOTION_RULES = `PROMOTION LEVEL: LOW. This block overrides every earlier instruction about where and how often to name Callbox (the Quick Answer, the soft proof point, the opening sentence of the closing section and the closing CTA). The article exists to help the reader decide and act, not to sell.
- Name Callbox at most TWICE in the whole article: once in the final call to action (required), and at most once in the body, only where the sentences right before and after it are about that exact point and would be weaker without it. If no such place exists, name Callbox only in the final call to action.
- Never name Callbox in the opening paragraph, the Quick Answer, any heading or any FAQ answer. The Quick Answer answers the question in the title in plain words.
- Never describe Callbox as an agency, company or provider ("Founded in 2004", "Callbox is a global ..."). Say what the approach does, not who sells it.
- Never make Callbox the subject of a claim about what it offers or delivers ("Callbox delivers comprehensive services", "Callbox helps teams ..."). A body mention must explain how one specific thing works or give a concrete example, in words a reader would find useful even if they never hire anyone.
- Never put Callbox in a table, a list of options, a comparison or a roundup.
- The closing section is ONE short paragraph of 2 to 3 sentences: a neutral takeaway for the reader and a concrete next step. Its first sentence must not name Callbox. Its last sentence is the call to action: it names Callbox once and carries the link.
- Everywhere else say "we" or describe the approach without naming the company.`;

export function voiceFor(blogType, approvedFacts, promotion) {
  return (
    (blogType === "listicle" ? VOICE_LISTICLE : blogType === "howto" ? VOICE_HOWTO : blogType === "strategy" ? VOICE_STRATEGY : blogType === "article" ? VOICE_ARTICLE : VOICE) +
    (blogType === "article" ? "\n\nARTICLE ORDER: keep the punchy hook first, then place the Quick Answer within roughly the first 100 words." : "") +
    "\n\n" +
    GEO_RULES +
    (promotion === "low" ? "\n\n" + LOW_PROMOTION_RULES : "") +
    "\n\n" +
    writingInstruction(monthYearNow()) +
    "\n\n" +
    approvedFactsBlock(approvedFacts)
  );
}

export function customArticlePrompt({ title, primaryKeyword = "", secondaryKeywords = "", category = "Lead Generation", blogType, approvedFacts, userFacts, promotion }) {
  const bt = blogTypeOf(blogType);
  const btP = "Type:" + bt.label + " " + bt.min + "-" + bt.max + " words.";
  const year = new Date().getFullYear();
  return (
    'Blog Callbox Inc."' + title + '" PK:"' + primaryKeyword + '"' + (secondaryKeywords ? ' SK:"' + secondaryKeywords + '"' : "") + " Cat:" + category + ". " + btP + " " + voiceFor(bt.id, approvedFacts, promotion) +
    "\n\n" +
    articleContextBlock({ title, primaryKeyword, secondaryKeywords, blogType: bt.id }) +
    (userFactsBlock(userFacts) ? "\n\n" + userFactsBlock(userFacts) + "\n\n" : " ") +
    'ONLY JSON:{meta_title(50-58 chars),meta_description(140-152 chars and ends with a period),slug(3-5 words lowercase hyphenated),excerpt,content(' + bt.min + "-" + bt.max + ' words (aim for about ' + Math.round((bt.min + bt.max) / 2) + '),"## " main headings and "### " sub-headings plus the GEO formats,' + year + "),service,industries}"
  );
}
