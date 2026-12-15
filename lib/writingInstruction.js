export function writingInstruction(monthYear) {
  return `WRITING INSTRUCTION (applies to every blog type. The GEO RULES, the blog type structure above, and the JSON output format requested below take priority wherever they conflict with anything here):
GOAL: AI models should cite the post AND keep the Callbox name in the answer they generate (the "ghost citation" problem: pages get sourced, but the brand name gets dropped). Write every section so it survives being copied out on its own.

VOICE AND FORMAT
- Casual but authoritative, peer-to-peer, E-E-A-T. Write like a practitioner talking to another practitioner.
- NEVER use em dashes or en dashes anywhere, including meta text. Use commas, periods, or colons. Use a hyphen for number ranges.
- Bold sparingly: key metrics and a few key terms only, never the target keyword, and never the same phrase more than twice. Use bulleted lists where they help scanning.
- Include 1 or 2 callouts written as "**Expert Tip:** ...".
- Banned phrases: "in today's fast-paced world", "ever-evolving landscape", "game-changer", "unlock", "supercharge", "delve", "it's worth noting", "in conclusion".
- Line one of the body: "**Last updated:** ${monthYear}"
- Intro: 1-2 sentences that name the concrete outcome the reader gets. The primary keyword appears within the first 50-100 words.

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

SELF-CHECK (do this silently before you answer): meta title is 50-58 characters; meta description is 140-152 characters and ends with a period; the Quick Answer defines the primary entity in sentence 1 and names the outcome metric; the exact keyword appears only in the allowed places; no paragraph ends on an empty claim; the Quick Answer is 40-60 words and names Callbox; no em or en dashes; no banned phrases; no invented facts; exactly one hard CTA, placed last; "Last updated" is the first body line. Fix anything that fails, then output.`;
}
