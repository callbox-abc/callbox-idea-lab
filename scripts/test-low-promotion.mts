// Run: npx tsx scripts/test-low-promotion.mts
// The "low" promotion level for the weekly Inquiry Insights post: voice rewrite, closing structure,
// meta description, figures and the duplicate "Last updated" line. Made-up text only.
import { VOICE_HOWTO, VOICE_STRATEGY, VOICE_ARTICLE } from "../lib/blogTypes";
import { blogTypeOf, LOW_PROMOTION_EDITS, LOW_PROMOTION_RULES, lowPromotionVoice, voiceFor } from "../lib/articlePrompt";
import { lowPromotionFailures, neutralizeQuickAnswer, validateArticle } from "../lib/postCheck";
import { normalizeContent } from "../lib/normalizeContent";
import { articleContextBlock } from "../lib/articleContext";
import { dedupeLastUpdated, monthInLastUpdated } from "../lib/generateArticle";

let fail = 0;
const check = (name: string, ok: boolean) => { console.log(ok ? "ok  " : "FAIL", name); if (!ok) fail++; };
const has = (arr: string[], re: RegExp) => arr.some((x) => re.test(x));

// 1. every rewrite still matches a real voice
const voices = [VOICE_HOWTO, VOICE_STRATEGY, VOICE_ARTICLE];
LOW_PROMOTION_EDITS.forEach(([re], i) => check(`voice rewrite #${i + 1} still matches a voice`, voices.some((v) => (re as RegExp).test(v))));
const strat = lowPromotionVoice(VOICE_STRATEGY);
check("strategy: pitch closing replaced", !/trusted long-term partner|1 hard CTA/.test(strat) && /Your Next Step/.test(strat));
check("strategy: no 'stats in 3 sections'", !/at least 3 sections/.test(strat));
check("howto: no Callbox reference section, neutral closing", !/Callbox reference|Founded in 2004/.test(lowPromotionVoice(VOICE_HOWTO)) && /Your Next Step/.test(lowPromotionVoice(VOICE_HOWTO)));
check("article: closing no longer names Callbox first", !/Founded in 2004/.test(lowPromotionVoice(VOICE_ARTICLE)));
const lowPrompt = voiceFor("strategy", [], "low");
check("override comes last in the prompt", lowPrompt.trimEnd().endsWith(LOW_PROMOTION_RULES.trimEnd()));
check("normal prompt unchanged (still has the pitch closing)", /trusted long-term partner/.test(voiceFor("strategy", [], "")) && !/PROMOTION LEVEL: LOW/.test(voiceFor("strategy", [], "")));

// 2. checks
const goodClose = "## Your Next Step\n\nPick one region and one buyer role, and test the outreach there before widening. To talk through your own situation, you can reach the team at [Callbox](https://www.callboxinc.com/).";
const body = "**Last updated:** December 2026\n\nHook paragraph about a stalled forecast call.\n\n> **Quick Answer:** Market entry lead generation is the work of getting first meetings abroad.\n\n## Why it matters\n\nBuyers want local relevance.\n\n## Key Takeaways\n\n- Start small\n- Localize\n\n## Frequently Asked Questions\n\n### What is it?\n\nA process.\n\n";
const qa = "> **Quick Answer:** Market entry lead generation is the work of getting first meetings abroad.";
const good = lowPromotionFailures(body + goodClose, qa, { metaDescription: "Learn how to open a new market with a small team and a clear first test." });
check("a clean low-promotion article has no failures", good.length === 0);

const bad = "**Last updated:** December 2026\n\n## Key Takeaways\n\n- Start small\n\n## Driving Global Revenue With Callbox\n\nThe framework combines intent data with human specialists within a 30-day onboarding window.\n\nEnterprise leaders can leverage Callbox to test new markets.";
const badF = lowPromotionFailures(bad, qa, { metaDescription: "Master market entry for global teams. Book a demo." });
check("heading naming Callbox is flagged", has(badF, /heading names Callbox/));
check("two-paragraph closing is flagged", has(badF, /2 paragraphs/));
check("'leverage Callbox' pitch is flagged", has(badF, /service claim/));
check("a plain call to action naming Callbox is not flagged as a claim", !has(lowPromotionFailures(body + goodClose, qa, {}), /service claim/));
check("meta description call to action is flagged", has(badF, /meta description contains a call to action/));
check("an invented duration is flagged", has(badF, /time or quantity figures/));
check("ending inside Key Takeaways or the FAQ is flagged", has(lowPromotionFailures(body, qa, {}), /ends inside/));
check("a closing paragraph without a link is flagged", has(lowPromotionFailures(body + "## Your Next Step\n\nA neutral takeaway here. Then a plain next step without any link at all.", qa, {}), /no link/));
check("a one-sentence closing is flagged", has(lowPromotionFailures(body + "## Your Next Step\n\n[Book it](https://www.callboxinc.com/).", qa, {}), /1 sentences/));

const linkF = (u: string) => lowPromotionFailures(body + `## Your Next Step\n\nA neutral takeaway for the reader here. [Book a session with Callbox](${u}) to plan it.`, qa, {}).filter((x) => /home page/.test(x));
check("example.com link flagged", linkF("https://example.com/contact").length === 1);
check("a deeper callboxinc.com page flagged", linkF("https://www.callboxinc.com/services/appointment-setting/").length === 1);
check("the home page link is fine (with or without www or slash)", linkF("https://www.callboxinc.com/").length === 0 && linkF("https://callboxinc.com").length === 0);

const f = (t: string, facts = "") => lowPromotionFailures(body + goodClose + "\n\n" + t, qa, { userFacts: facts }).filter((x) => /time or quantity/.test(x));
check("'6 to 9 months' flagged", f("## Table\n\n| Model | Ramp |\n|---|---|\n| In-house | 6 to 9 months per region |").length === 1);
check("'within 72 hours' flagged", f("Consent is needed within 72 hours of collection.").length === 1);
check("'21-day window' flagged", f("Run a 21-day window of outreach.").length === 1);
check("'thirty days' flagged", f("Audit lists every thirty days.").length === 1);
check("a percentage is flagged", f("Replies rose by 40%.").length === 1);
check("a supplied figure is allowed", f("The pilot runs 30 days.", "Pilot length: 30 days").length === 0);
check("a year is fine", f("This matters in 2026.").length === 0);
check("words like 'a week' are fine", f("Check the list once a week.").length === 0);

// 3. validateArticle: the "figure in every section" rule applies only without low
const input = { metaTitle: "Open a New Market With a Small Sales Team", metaDescription: "Learn how to open a new market with a small team and a clear first test of outreach.", content: body + goodClose, title: "t", primaryKeyword: "market entry", blogType: "strategy", wordRange: null, approvedNums: [], userFacts: "" };
const normal = validateArticle(input as any);
const low = validateArticle({ ...input, promotion: "low" } as any);
check("normal mode asks for figures in every section", normal.some((x: string) => /no numerical figures/.test(x)));
check("low mode does not", !low.some((x: string) => /no numerical figures/.test(x)));
check("low mode skips the Callbox-in-closing-opening demand", !low.some((x: string) => /very first sentence of the section under the closing/.test(x)));

// 4. duplicate Last updated
const dup = "**Last updated:** December 2026\n\nIntro.\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n**Last updated:** 2026\n\nMore.";
const d = dedupeLastUpdated(dup);
check("second 'Last updated' removed, first kept", (d.match(/Last updated/gi) || []).length === 1 && d.startsWith("**Last updated:** December 2026"));
check("nothing else removed", d.includes("Intro.") && d.includes("More.") && d.includes("| a | b |"));

// 5. round 3: neutral closing, tables, scenes, Quick Answer, buyer doubts, month
const only = (t: string, re: RegExp, opts: any = {}) => lowPromotionFailures(body + goodClose + "\n\n" + t, opts.qa ?? qa, opts).filter((x) => re.test(x));
check("closing link text other than Callbox flagged", has(lowPromotionFailures(body + "## Your Next Step\n\nStart with one role. Explore how modern [SDR agency](https://www.callboxinc.com/) workflows help.", qa, {}), /link text/));
check("closing pitch words flagged", has(lowPromotionFailures(body + "## Your Next Step\n\nStart with one role. To build a predictable pipeline, talk to [Callbox](https://www.callboxinc.com/).", qa, {}), /closing makes a pitch/));
check("the neutral closing passes", lowPromotionFailures(body + goodClose, qa, {}).length === 0);
const table = "\n| Model | Ramp Time | Overhead | Verification | Cost |\n|---|---|---|---|---|\n| In-House | Slow | High | Manual | High |\n| Agency | Fast | Low | Rigorous | Moderate |\n";
check("one-word rating table flagged", only(table, /one-word ratings/).length === 1);
const okTable = "\n| Model | Strength | Limit |\n|---|---|---|\n| In-house | Full control of messaging | Hiring and training take time |\n| Outsourced | Starts with a trained team | Less direct control day to day |\n";
check("a table with strengths and limits passes", only(okTable, /one-word ratings/).length === 0);
check("three scenes flagged, two fine", only("Picture a rep.\n\nImagine a founder.\n\nPicture a buyer.", /scenes/).length === 1 && only("Picture a rep.\n\nImagine a founder.", /scenes/).length === 0);
check("two Expert Tips flagged", only("> **Expert Tip:** one\n\n> **Expert Tip:** two", /Expert Tips/).length === 1);
check("Quick Answer result claim flagged", only("", /claims a result/, { qa: "> **Quick Answer:** You find CFOs by mapping roles, which improves reply rates." }).length === 1);
const howto = { blogType: "howto" };
check("how-to Quick Answer defining the phrase flagged", only("", /defines the title phrase/, { ...howto, qa: "> **Quick Answer:** How to find CFO emails is the process of combining signals." }).length === 1 && only("", /defines the title phrase/, { ...howto, qa: "> **Quick Answer:** Finding tech decision makers is the systematic process of verifying leaders." }).length === 1);
check("how-to Quick Answer that answers how passes", only("", /defines the title phrase/, { ...howto, qa: "> **Quick Answer:** You find tech decision makers by mapping buying roles first, then verifying each contact." }).length === 0);
const facts = "Reader context\nWhat makes buyers hesitate: cost, and whether a qualified meeting is worth what it costs; how this differs from the provider they already use. Answer neutrally.";
check("first buyer doubt without a heading flagged", only("## Why mapping matters\n\nText.", /buyer doubt/, { userFacts: facts }).length === 1);
check("first buyer doubt with a cost question heading and prose passes", only("## Is outsourcing worth the cost?\n\nIt depends on how many meetings your own team can hold today. Hiring adds salary and management time before the first meeting.", /buyer doubt/, { userFacts: facts }).length === 0);
check("no doubts in the facts, nothing required", only("", /buyer doubt/, { userFacts: "Reader context only" }).length === 0);
check("month added to a year-only Last updated", monthInLastUpdated("**Last updated:** 2026\n\nText", "December 2026").startsWith("**Last updated:** December 2026"));
check("a Last updated with a month is untouched", monthInLastUpdated("**Last updated:** March 2026\n\nText", "December 2026").startsWith("**Last updated:** March 2026"));
check("plain 'Last updated: 2026' also fixed", monthInLastUpdated("Last updated: 2026\n\nText", "December 2026").startsWith("Last updated: December 2026"));

// 6. the old prompt pieces that fight the low level
const ctxLow = articleContextBlock({ title: "How to Reach Tech Buyers", primaryKeyword: "reach tech buyers", secondaryKeywords: "", blogType: "howto", promotion: "low" });
const ctxNorm = articleContextBlock({ title: "How to Reach Tech Buyers", primaryKeyword: "reach tech buyers", secondaryKeywords: "", blogType: "howto" });
check("normal mode keeps the three-model Callbox table", /Human \+ AI Agency \(Callbox\)/.test(ctxNorm));
check("low mode: neutral table, Callbox and ratings gone", /never Callbox/.test(ctxLow) && !/Human \+ AI Agency|ramp time/i.test(ctxLow));
const qaNoMetric = "> **Quick Answer:** You reach tech buyers by mapping the roles that sign off, then confirming each contact before outreach, which keeps the first message relevant to the reader and respectful of their time here.";
const vIn = { metaTitle: "Reach Tech Buyers Without Hiring a Research Team Now", metaDescription: "Learn how to reach tech buyers with a small team and a clear first test of outreach and a plan for the quarter.", content: body.replace(qa, qaNoMetric) + goodClose, title: "How to Reach Tech Buyers", primaryKeyword: "reach tech buyers", blogType: "howto", wordRange: null, approvedNums: [], userFacts: "" };
const needsMetric = (r: string[]) => r.some((x) => /business outcome it affects|must define the primary entity/.test(x));
check("normal mode still demands a metric and a definition", needsMetric(validateArticle(vIn as any)));
check("low mode does not", !needsMetric(validateArticle({ ...vIn, promotion: "low" } as any)));

const sTable = "\n| Approach | Cost | Speed | Overhead |\n|---|---|---|---|\n| In-house | Fixed and high | Slow | High |\n| Outsourced | Variable | Fast | Low |\n";
check("a table whose rows hold two ratings is flagged", only(sTable, /one-word ratings/).length === 1);
check("CTA in the first sentence of the closing flagged", has(lowPromotionFailures(body + "## Your Next Step\n\nTo talk it through, reach the team at [Callbox](https://www.callboxinc.com/). Review your metrics and pick one region.", qa, {}), /LAST sentence/));
check("'schedule a consultation' in the closing flagged", has(lowPromotionFailures(body + "## Your Next Step\n\nPick one region first. To schedule a consultation, reach the team at [Callbox](https://www.callboxinc.com/).", qa, {}), /closing makes a pitch/));
check("'proven' and 'enables' in the Quick Answer flagged", only("", /claims a result/, { qa: "> **Quick Answer:** This proven strategy enables you to reach buyers." }).length === 1);

// 7. round 4
check("'budget' in an unrelated heading no longer satisfies the cost doubt", only("## Uncovering budget cycles\n\nAsk when budgets close. Time the proposal to match.", /buyer doubt/, { userFacts: facts }).length === 1);
check("a cost heading with only a table is flagged", only("## Is it worth the cost?\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n## Next", /full sentences of prose/, { userFacts: facts }).length === 1);
check("the second doubt is not required", only("## Is it worth the cost?\n\nIt depends on your own team. Hiring adds salary before the first meeting.", /buyer doubt/, { userFacts: facts }).length === 0);
check("spelled-out seconds flagged", f("State the reason for your call within the first fifteen seconds.").length === 1);
check("'guarantees' flagged, 'proven' flagged", only("Cheap lists guarantee bounced messages.", /absolute/).length === 1 && only("A proven method.", /absolute/).length === 1);
check("the stock Monday forecast call scene flagged", only("Picture a Monday morning forecast call where the pipeline looks full.", /forecast call/).length === 1 && only("Picture a Thursday pipeline review.", /forecast call/).length === 0);
check("'The catch is' twice flagged, once fine", only("The catch is a. The catch is b.", /appears 2 times/).length === 1 && only("The catch is a.", /appears/).length === 0);
const qaFixed = neutralizeQuickAnswer("Hook.\n\n> **Quick Answer:** This proven approach ensures you reach buyers, improving reply rates and enabling growth.\n\n## H\n\nIt ensures nothing here.");
check("Quick Answer result verbs swapped", /helps you reach buyers, supporting reply rates and letting growth/.test(qaFixed) && !/proven/.test(qaFixed));
check("the rest of the article is untouched", /It ensures nothing here\./.test(qaFixed));
check("Strategy is 1500-1800 in low mode, 1800-2000 otherwise; other types unchanged", blogTypeOf("strategy", "low").min === 1500 && blogTypeOf("strategy", "low").max === 1800 && blogTypeOf("strategy").min === 1800 && blogTypeOf("howto", "low").min === 1700);

// 8. FAQ answers are plain paragraphs
const faqIn = "## Frequently Asked Questions\n\n### How do you find IT directors?  \n### You find them by mapping roles and checking company news before any outreach.\n\n### What do finance leaders want?\n\n**They want cost reduction, lower risk and a clear return on the purchase.**\n\n### A normal question?\n\nA normal answer.\n\n## Your Next Step\n\nTalk.";
const faqOut = normalizeContent(faqIn);
check("an answer written as a ### heading becomes a paragraph", /### How do you find IT directors\?\n You|### How do you find IT directors\?\nYou find them/.test(faqOut) && !/### You find/.test(faqOut));
check("a fully bold answer is unwrapped", /### What do finance leaders want\?\n\nThey want cost reduction/.test(faqOut) && !/\*\*They want/.test(faqOut));
check("question trailing spaces are trimmed", !/\?  \n/.test(faqOut));
check("a normal Q and A and the next section are untouched", /### A normal question\?\n\nA normal answer\./.test(faqOut) && /## Your Next Step\n\nTalk\./.test(faqOut));
check("normalizeContent is idempotent here", normalizeContent(faqOut) === faqOut);
check("a bold lead-in inside an answer is kept", /\*\*Note:\*\* text/.test(normalizeContent("### Q?\n\n**Note:** text here and more.")));

console.log(fail ? `\n${fail} FAILED` : "\nall passed");
process.exit(fail ? 1 : 0);
