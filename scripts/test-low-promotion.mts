// Run: npx tsx scripts/test-low-promotion.mts
// The "low" promotion level for the weekly Inquiry Insights post: voice rewrite, closing structure,
// meta description, figures and the duplicate "Last updated" line. Made-up text only.
import { VOICE_HOWTO, VOICE_STRATEGY, VOICE_ARTICLE } from "../lib/blogTypes";
import { LOW_PROMOTION_EDITS, LOW_PROMOTION_RULES, lowPromotionVoice, voiceFor } from "../lib/articlePrompt";
import { lowPromotionFailures, validateArticle } from "../lib/postCheck";
import { dedupeLastUpdated } from "../lib/generateArticle";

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
const goodClose = "## Your Next Step\n\nPick one region and one buyer role, and test the outreach there before widening. [Book a free strategy session with Callbox](https://www.callboxinc.com/) to plan it.";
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

console.log(fail ? `\n${fail} FAILED` : "\nall passed");
process.exit(fail ? 1 : 0);
