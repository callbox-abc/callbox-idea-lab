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
export function voiceFor(blogType, approvedFacts) {
  return (
    (blogType === "listicle" ? VOICE_LISTICLE : blogType === "howto" ? VOICE_HOWTO : blogType === "strategy" ? VOICE_STRATEGY : blogType === "article" ? VOICE_ARTICLE : VOICE) +
    (blogType === "article" ? "\n\nARTICLE ORDER: keep the punchy hook first, then place the Quick Answer within roughly the first 100 words." : "") +
    "\n\n" +
    GEO_RULES +
    "\n\n" +
    writingInstruction(monthYearNow()) +
    "\n\n" +
    approvedFactsBlock(approvedFacts)
  );
}

export function customArticlePrompt({ title, primaryKeyword = "", secondaryKeywords = "", category = "Lead Generation", blogType, approvedFacts, userFacts }) {
  const bt = blogTypeOf(blogType);
  const btP = "Type:" + bt.label + " " + bt.min + "-" + bt.max + " words.";
  const year = new Date().getFullYear();
  return (
    'Blog Callbox Inc."' + title + '" PK:"' + primaryKeyword + '"' + (secondaryKeywords ? ' SK:"' + secondaryKeywords + '"' : "") + " Cat:" + category + ". " + btP + " " + voiceFor(bt.id, approvedFacts) +
    "\n\n" +
    articleContextBlock({ title, primaryKeyword, secondaryKeywords, blogType: bt.id }) +
    (userFactsBlock(userFacts) ? "\n\n" + userFactsBlock(userFacts) + "\n\n" : " ") +
    'ONLY JSON:{meta_title(50-58 chars),meta_description(140-152 chars and ends with a period),slug(3-5 words lowercase hyphenated),excerpt,content(' + bt.min + "-" + bt.max + ' words (aim for about ' + Math.round((bt.min + bt.max) / 2) + '),"## " main headings and "### " sub-headings plus the GEO formats,' + year + "),service,industries}"
  );
}
