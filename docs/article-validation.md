# Article generation, validation and repair

How Callbox Idea Lab turns a title into a checked article, what the automatic checks enforce, and how a failed
draft is repaired. Source of truth is the code; file and function names are given so you can jump to it.

## 1. The loop at a glance

`generateChecked(prompt, ctx)` in `components/IdeaLab.jsx` runs up to `MAX_ATTEMPTS` (5) model calls:

1. **Attempt 1** sends the full writing prompt (voice for the blog type, GEO rules, writing instruction,
   approved facts, and the article context block).
2. **Every later attempt** sends a **repair prompt** built from the best draft so far and its failures.
   It does not rewrite from scratch.
3. After each call the reply goes through, in order:
   `parseJSON` (tolerant) -> `normalizeContent` (strips dashes, cleans markup) -> `clampMeta` (auto-trims the
   meta fields) -> `validateArticle` (the checks below).
4. The draft with the **fewest failures** becomes `best`. On a tie, the draft **closer to the word range**
   wins (`wordDistance`).
5. The loop stops at the first draft with **zero failures**. If all 5 attempts fail, the best draft is
   saved anyway and the red banner lists what still fails (`failureSummary`, one short clause per failure).

`ctx` passed by the callers: `title`, `primaryKeyword`, `blogType`, `wordRange {min,max}`, `approvedNums`
(numbers from the Approved facts editor) and `userFacts` (the free-text facts box, custom articles only).

## 2. Parsing: `lib/parseJSON.js`

Models often put a table inside the `content` string with **raw line breaks** while escaping line breaks
everywhere else. Strict `JSON.parse` rejects that ("Bad control character in string literal"), and the whole
good article used to be discarded as "unreadable". `parseJSON()` tries strict parsing first, then retries
after `escapeControlChars()` escapes raw newline, carriage return and tab characters **inside string
literals only**. Garbage still returns `null`.

## 3. What `validateArticle()` enforces (`lib/postCheck.js`)

Limits live in `LIMITS`: meta title 50-58 characters, meta description 140-152 characters (ends with a
period), Quick Answer 40-60 words, keyword density under 2.5%, at most 1 stray exact-keyword use.
Word count tolerance is 15% either side of the blog type's range (`WORD_TOLERANCE`).

| Area | Failure when |
| --- | --- |
| Meta | title or description missing, outside its range, or description does not end with a period |
| Dashes | any em or en dash in the text |
| Length | article words outside the range minus/plus 15% |
| Quick Answer | missing; not 40-60 words; first sentence does not define the entity; does not name an outcome metric (cost per lead, pipeline velocity, conversion rate, ...) |
| Placeholders | leftover placeholder text such as `[X]` or "lorem" |
| Keyword | exact keyword used more than once outside the opening paragraph, one H2 and the FAQ; keyword bolded; the same phrase bolded repeatedly; any phrase over 2.5% of the words |
| Empty endings | paragraphs closing on a vague claim ("sustainable growth", "drives success") |
| Old statistics | a `%`, `$`, million or billion figure in a non-Callbox sentence citing a year two or more years old |
| **Unapproved figures** | a sentence states a figure that is not an approved proof point or approved fact. Catches digits (`40%`, `$50`, `3x`, `doubled`) **and spelled-out figures** ("an average of six to ten", "a third of buyers", "nine out of ten", "twenty five percent") |
| Closing CTA | the last paragraph does not name Callbox |
| Sentence cadence | the average prose sentence is longer than 22 or shorter than 14 words (needs at least 10 sentences). Headings, table rows, list items and the "Last updated" line are not counted. The repair message lists the 6 longest sentences to split, or short neighbours to join. Defined by `sentenceStats()` and `CADENCE` in `lib/postCheck.js` |
| Structure | no table or list; no visible `**Last updated:** <year>` line |
| Roundups | missing the peer table (Provider / Strategy, Best For, Target Deal Size, Pricing Model / Cost, Avg Conversion Rate), or a software tool listed as a provider |
| Peer table data | any provider-style table (roundup or not) whose Target Deal Size, Pricing Model / Cost or Avg Conversion Rate cell is anything other than "Not published", unless that exact text is in the user's facts |
| Scope | an introductory definition of a different service topic (for example an SEO definition in a PPC article) |
| Case studies | a case study from a different vertical than the article's |

### The unapproved-figure check in detail

The detector is `unverifiedFigureSentences()` in `lib/geoCheck.js`, shared with the GEO card's
"Figures to verify" item so the two cannot disagree.

- A digit figure is cleared when every number in the sentence appears in an approved proof point
  (`lib/proofPoints.js`), in the Approved facts editor, or in the free-text facts box.
- A spelled-out figure cannot be matched to numbers, so only the user's own facts text clears it
  (the matched phrase must appear there).
- A bare word range such as "one or two options" is treated as ordinary prose. It counts only with a
  statistical cue in the same sentence (average, typically, per lead, decision-makers, weeks, ...).
- The repair message quotes up to four offending sentences and tells the model to rewrite them with
  no number, percentage, range or fraction, and not to swap in a different figure.
- Timelines such as "onboarding takes two to four weeks" count as figures on purpose. To publish one,
  add it to Approved facts.

### What counts as a roundup

`isRoundup(title, blogType)` in `lib/peers.js`: always true for the Listicle type; for other types only when the
title has a real ranking or comparison cue (best, top N, vs, compare, alternatives, ranking, leaderboard,
roundup). Audience words such as "companies", "agencies" and "providers" do not count outside the Listicle
type, so "How to Build an ABM Campaign for Cybersecurity Companies" is a normal How-To (no peer table, no
leaderboard graphic). The same function picks the featured-image layout family.

## 4. The repair prompt

`repairPrompt(draft, failures)` sends the best draft as JSON plus:

- each failure as a top-level `- ` bullet, with any detail lines (quoted sentences, section lists)
  indented underneath so they read as detail, not extra failures (`formatFailures`)
- fixed rules: fix only the listed problems, keep everything else, count characters and words, expand
  without inventing statistics, rewrite only the Quick Answer line when that is the problem, no dashes
- an instruction to return the full corrected JSON with the same keys

Failure messages are written to be specific, because generic feedback did not converge:

- **Too short:** aims for the middle of the range and splits the shortfall across the three thinnest
  sections ("write roughly N new words in each, rewriting the section in full"), because models add
  noticeably less than asked.
- **Quick Answer too short:** asks for 48-55 words in total and one more full sentence, for the same reason.
- **Stray keyword:** quotes each offending sentence with its section.
- **Closing CTA:** quotes the current last paragraph and asks to rewrite only that paragraph.
- **Meta title too short:** asks for 53 to 56 characters in total and says how many to add, because "add about
  N characters" kept landing at 48-49.

### Regression guard

A repair asked to fix one thing sometimes rewrites the whole article and breaks a part that was already fine
(typically the Quick Answer collapsing to 20-25 words, or the meta title shrinking). `guardRegressions()` in
`lib/postCheck.js` runs after every repair:

- It looks at three self-contained parts: the Quick Answer line, the meta title and the meta description.
- If a part passed in the previous best draft but fails in the new one, the previous version of just that part
  is put back (a dropped Quick Answer line is re-inserted after the line that preceded it).
- The restored draft is kept only if it validates no worse than the draft as the model wrote it. Everything
  else in the new draft, including its length, stays as written.
- It never touches other failures (length, keywords, figures, tables) and does nothing on the first attempt.

## 5. Other behaviour worth knowing

- **Meta auto-trim:** `clampMeta` shortens an over-long title at a word boundary (dropping a dangling
  filler word) and an over-long description only at a sentence end. Anything too short is left for a retry.
- **Model call:** `app/api/ai/route.js` proxies Gemini. Default model `gemini-3.5-flash-lite` (override with
  `GEMINI_MODEL`). Thinking is disabled for Flash models, which otherwise use thousands of tokens and cause
  truncation. 429, 500 and 503 responses are retried after 1.5 s and 3.5 s. Output is capped at 4096 tokens
  per call, which fits the longest article but leaves little margin.
- **Graphics:** `lib/graphicsPlan.js` picks a layout family for the featured image from the title
  (roundup -> leaderboard or bento, playbook -> stack, funnel, numbered steps -> sequence, default bento).

## 6. What is NOT blocking

The GEO card (`lib/geoCheck.js`, `GeoCheckCard`) scores more than the validator enforces. These show on the
card but never trigger a repair: paragraphs over 3 sentences, a `##` section with a single `###`, a figure
in every section, Callbox mentioned 6 times or fewer, Callbox in the opening of the closing section, a text
equivalent for image data, question-style headings, and image plan completeness. Observed in generated
articles: Callbox mentioned 8 times in a roundup, and a closing section that is one very long paragraph.

## 7. Placeholders waiting for real data

- `BENCHMARKS` in `lib/proofPoints.js` is empty on purpose. Until verified Callbox campaign benchmarks are
  added, articles must stay qualitative. Anything that looks like a statistic is blocked by the check above.
- Only one vertical (logistics) has approved case studies. Articles for other verticals may not cite one.
- The peer table uses "Not published" for every unapproved cell.

## 8. Verification log (2026-12-14)

Live runs against the real `/api/ai` route with `gemini-3.5-flash-lite`, all checks above active:

- Detector unit cases: 10 spelled-out and digit figures flagged, 9 ordinary sentences left alone;
  approved digits and the user's facts text both clear a sentence.
- Replay over 8 saved articles: 12 sentences flagged, every one a real unverified figure (for example an
  attributed "twenty five percent" search-volume claim, "fifteen hours per rep weekly", and onboarding
  timelines).
- 9 live generations (3 Listicle, 3 Article, 3 Strategy): **8 finished with zero failures**, in 2 to 5
  attempts (9 to 26 seconds). The ninth ended with one failure (meta description 136 characters) after
  5 attempts. In one Listicle run the figure check fired and the next attempt removed the figure.
- Not covered: only one topic per type, so this shows the loop works, not how often it converges overall.

Follow-up runs after adding the roundup split, the peer-table check and the regression guard:

- A How-To for "Cybersecurity Companies" had been given a peer table with invented tiers and prices
  ("Enterprise tier", "Monthly retainer"). It is now a plain How-To; replaying the old article gives 8 flagged cells.
- Regression guard: 9 unit cases pass (restores Quick Answer and meta title, re-inserts a dropped line,
  leaves already-failing parts and unrelated failures alone, refuses a restore that validates worse).
- Live, guard active: in 12 runs across Strategy, How-To and Listicle, 11 finished clean; the guard acted 8 times,
  mostly to put back a Quick Answer a length repair had broken. The unfinished run was stuck on a 48-49 character
  meta title, which led to the stronger message above. After that change the same fintech Strategy topic
  finished clean in 6 of 6 runs.
- Still seen occasionally (about 1 attempt in 40): the model nests JSON inside the content string with
  double-escaped quotes, which the tolerant parser cannot repair. The attempt is lost and the loop moves on.

## 9. Testing it yourself

Lint: `npx eslint app lib components`. For a live check, start `npx next dev -p 3111` with a Gemini key in
`.env.local` and POST to `/api/ai`, or generate from the UI. Note `next dev` writes an `AGENTS.md` into the
project root; it is safe to delete.

Graph tooling for this repo lives one level up in `tools/graphify/` (run `bash tools/graphify/update.sh`).
