export function writingInstruction(monthYear) {
  return `WRITING INSTRUCTION (applies to every blog type. The GEO RULES, the blog type structure above, and the JSON output format requested below take priority wherever they conflict with anything here):
GOAL: AI models should cite the post AND keep the Callbox name in the answer they generate (the "ghost citation" problem: pages get sourced, but the brand name gets dropped). Write every section so it survives being copied out on its own.

VOICE AND FORMAT
- Casual but authoritative, peer-to-peer, E-E-A-T. Write like a practitioner talking to another practitioner.
- NEVER use em dashes or en dashes anywhere, including meta text. Use commas, periods, or colons. Use a hyphen for number ranges.
- Bold sparingly: key metrics and a few key terms only, never the target keyword, and never the same phrase more than twice. Use bulleted lists where they help scanning.
- Include 1 or 2 callouts written as "**Expert Tip:** ...".
- Banned phrases: "in today's fast-paced world", "ever-evolving landscape", "game-changer", "unlock", "supercharge", "delve", "it's worth noting", "in conclusion", "leverage" and "leveraging", "robust", "seamless", "holistic", "streamline", "empower", "cutting-edge", "bridges this gap", "navigate the complexities", "plays a crucial role", "a testament to", "in the realm of", "here is what you will learn", "in this article we".
- Line one of the body: "**Last updated:** ${monthYear}"
- Intro: 1-2 sentences. Start with a specific, recognizable moment from a sales leader's week (a forecast call that came up short, a sequence that bounced, a rep staring at a stale list), then name the concrete outcome the reader gets. The primary keyword appears within the first 50-100 words.

CRAFT: WHAT MAKES IT READ LIKE A PRACTITIONER, NOT A BROCHURE
The rules above keep the post accurate. These rules keep it alive. Follow both: nothing below permits a new statistic, a new claim about Callbox, or a dash.
- Take a position. Every ## section makes one clear, slightly opinionated claim a sales leader could argue with (for example "Most teams do not have a lead problem, they have a follow-up problem"), then proves it. Never write a neutral "X offers Y" summary of a topic.
- Show it, do not label it. In at least three sections, include a short scene of 2-3 sentences in role terms: a VP of Sales on the Monday forecast call, an SDR at the end of a long calling block, a RevOps lead tracing why a handoff failed. Frame scenes as illustration ("Picture...", "Imagine..."). A scene never names a real company, never quotes a person, and never contains a number, percentage or range: describe amounts qualitatively ("a few deals slipped", "the list went stale"). Scenes do not replace the digit rule: every ## section still needs one verifiable digit, date or year, so place the year (2026), a quarter, or an approved fact in a plain sentence next to the scene, never inside it.
- Name the real thing. Replace abstract nouns with the concrete object or action: the first call attempt, the voicemail, the intent signal, the CRM field, the handoff note, the objection about timing. If a sentence would fit any B2B article unchanged, rewrite it until it could only appear in this one.
- Give the trade-off. Every recommendation says what it costs or when it is the wrong move. Honest limits read as expertise and build trust.
- Practitioner detail. Include at least two unglamorous operational specifics that only someone who has done the work would mention (list decay, call timing, how a handoff note is worded, what a good voicemail leaves out), described without numbers unless they are approved facts.
- Rhythm. Stay inside the sentence-length rules, but mix cadence: one short sentence of 6-10 words per section for emphasis, placed between longer ones, never two short sentences in a row. Do not start three consecutive sentences with the same word.
- Connect, do not list. Link paragraphs with the reason or the catch ("That is why...", "The catch is...", "Here is the trade-off"). Speak to the reader as "you" where natural and use contractions. One rhetorical question per article at most.
- One fresh comparison per article, taken from everyday work or sport, never a cliche such as "needle in a haystack" or "double-edged sword".
- No meta-narration. If the blog type calls for a "what this covers" passage, write it as a promise of payoff tied to a tension the reader feels, not a table of contents.
- Stay honest. No invented anecdotes, and no anonymous success stories such as "a regional software firm deployed this and scaled its pipeline" or "a fintech enterprise cut research to 14 days": unnamed companies with results read as fabricated. No "in our experience" claims and no customer stories except the approved case studies. Outcome language stays limited to CALLBOX PROOF POINTS.

READABILITY AND EXECUTIVE CADENCE
- Target senior B2B revenue leaders (CROs, VPs of Sales, Heads of Demand Generation).
- Use an authoritative executive cadence: compound, flowing sentences that average 14-22 words, with varied structure and professional clarity.
- Crisp and direct, but substantive: do NOT write runs of short staccato sentences of 4-6 words in the style of a children's primer (e.g. avoid sequences like "Fintech is hard. Buyers check vendors. Reps get tired."). Join related thoughts into natural compound sentences.
- No sentence may exceed 28 words: split it at a comma or a conjunction.
- Paragraphs must strictly contain 2 or 3 sentences maximum (plain words, active voice). Never write 4 or more sentences in one paragraph.
- Define every acronym (SDR, ABM, AEO) on first use.

ANSWER-FIRST AND BRAND RULES
- Open every section with a 1-2 sentence direct answer, then add the detail.
- Make every section self-contained. At the start of a section, repeat the subject by name instead of "it", "this", or "they".
- The Quick Answer must name the subject, include the primary keyword, and name Callbox inside the answer itself.
- Name Callbox in the Quick Answer, in the very first sentence of the closing Callbox section (e.g. "Founded in 2004, Callbox is a global SDR agency..."), and in the closing CTA. Never use "the agency" in place of the name.
- Only Callbox gets outcome language (leads, meetings, deals, dollar figures). Describe any other vendor by its niche only.
- Position Callbox as the "Human + AI" hybrid model: AI for intent signals, account scoring and list enrichment; dedicated human SDRs for multi-touch phone outreach, strategic personalization and qualification handoffs. Pure AI burns domain reputation and gets ignored; pure manual prospecting is too slow.
- Every ## section must contain at least one verifiable digit, date, timeline (e.g. 21-30 days), percentage, or year (2026).
- An H2 section must contain either zero H3 subheadings or two or more H3 subheadings; never include a solitary single H3.
- Headings: For How-To and Article blogs, phrase ## headings as buyer search questions ending with '?'. For Strategy and Listicle blogs, keep named headings.

COMPARISONS
- Compare APPROACHES (in-house vs outsourced, channel vs channel, DIY vs agency), never Callbox vs a named competitor. Use a table or side-by-side bullets with specific values. Skip a comparison only if the topic truly does not call for one.

FACT DISCIPLINE
- Every statistic carries its source and year in the same sentence. Prefer data from the last 2 years. Use HubSpot-sourced statistics when you are certain of them.
- External links and citations: When facts or research claims include source URLs, naturally hyperlink the publisher or report name (for example, "...according to [Gartner](https://www.gartner.com/...)..." or "...in a recent [McKinsey](https://www.mckinsey.com/...) study..."). Never invent URLs; link only to URLs provided in the facts or context.
- The problem section includes at least one number (time, money, or percentage) that you are certain of or that comes from CALLBOX PROOF POINTS. Otherwise state the problem qualitatively.

CTA DISCIPLINE
- 2-3 soft CTAs in the body (inline prompts such as "See how outsourced SDR teams work"). Link only to URLs the user supplied.
- Exactly 1 hard CTA ("Book a free strategy session" unless the topic says otherwise) at the very end. It is the last thing in the post. No other asks in the final section.
- Anchor text hygiene: When linking to Callbox service pages, use the exact commercial service anchor (e.g. "SDR agency", "appointment setting services"). Never anchor to a core service page using a long-tail informational query (to prevent search cannibalization).

KEYWORDS AND META
- Article title (H1): under 58 characters, punchy, no colons or em dashes, incorporates the primary keyword near the front.
- The exact primary keyword goes in the title, meta description, slug, the first 50-100 words (including the Quick Answer), ONE ## heading, and the FAQ. Everywhere else use natural variations and synonyms, without bolding. Use each secondary keyword at least once. Never stuff, and keep any phrase under 2.5% of the words.
- Meta title (JSON field meta_title): 50-58 characters, primary keyword near the front.
- Meta description: 140-152 characters, ends with a period, primary keyword plus an action verb. Slug: 3-5 words, lowercase, hyphenated, includes the primary keyword. Count characters before you output and rewrite anything outside its range. Do not truncate mid-word.

- End every paragraph on a concrete fact, metric or example. Never close with an empty line like "Strategic execution ensures superior pipeline conversion".

SELF-CHECK (do this silently before you answer): meta title is 50-58 characters; meta description is 140-152 characters and ends with a period; the Quick Answer defines the primary entity in sentence 1 and names the outcome metric; the exact keyword appears only in the allowed places; no paragraph ends on an empty claim; the Quick Answer is 40-60 words and names Callbox; no em or en dashes; no banned phrases; no invented facts; exactly one hard CTA, placed last; "Last updated" is the first body line; at least three sections contain a scene, every section makes a clear claim, no abstract filler words or meta-narration remain, and each recommendation states its trade-off. Fix anything that fails, then output.`;
}

// Appended to the AI Rewrite prompt. Without it the model pads to hit a character range with
// stacked adverbs and abstract nouns. Nothing here overrides the FACT LOCK or the user's instructions.
export const REWRITE_CRAFT = `QUALITY RULES FOR THE REWRITE (they apply in every tone, and they are part of the job: rewording sentences for clarity and rhythm is expected, not a change beyond "tone and length"):
- You are editing, not summarising. Keep every ## and ### heading, table, callout and list in its original order and rewrite each section in full. Stay inside the target character range: do not drop sections, and do not stretch the text to fill space.
- Work through every paragraph. If it has more than 3 sentences, split it at its natural turn. If a sentence runs past 25 words, break it at a comma or conjunction. Sentences should average 15-20 words, none over 28, and never more than two in a row under 10 words.
- Plain, concrete language. Delete intensifiers and stacked adverbs ("highly", "meticulously", "comprehensively", "strategically", "absolutely", "fundamentally", "profoundly", "seamlessly", "significantly", "thoroughly", "critically") and filler adjectives ("robust", "sophisticated", "comprehensive", "holistic", "vital", "rigorous", "profound"). Replace abstract phrasing ("facilitating informed decision-making", "operational scalability", "navigate the complexities") with what actually happens: the call, the handoff, the list, the decision.
- Say each point once. Merge sentences that repeat the same idea in different words.
- Only add material when the target range needs more length. Then add a concrete example, a trade-off or a how-to detail, and use at most two short illustrative scenes in the whole article ("Picture..." or "Imagine...", each opening differently, with no invented company, quote, number or percentage). Never lengthen with extra adjectives or sentences that fit any article. When you must shorten, merge repeated points and cut the vaguest sentences first.
- Do not turn qualitative statements into confident claims, and never add words like "guaranteed", "proven", "flawlessly" or "remarkable" that the original did not support.
- Replace meta-narration such as "this guide covers" and "in this article" with the payoff for the reader.
- No em or en dashes. Keep the Callbox mention count unchanged.`;
