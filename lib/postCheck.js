import { quickAnswerWords, findPlaceholders, closingCta, unverifiedFigureSentences, missingCallboxPlacements, countLongParagraphs, findLoneH3Sections, findSectionsWithoutDigits } from "./geoCheck";
import { parseBlocks } from "./contentBlocks";
import { PROOF_POINTS } from "./proofPoints";
import { TOOL_NAMES, isRoundup, ROUNDUP_TABLE_HEADERS } from "./peers";
import { detectVertical, classifyIntent, foreignDefinitions, VERTICALS } from "./articleContext";
import { hasDash, stripDashes } from "./textClean";

// Meta limits follow checklist Task 3. The description target is 140-152; it is only
// rejected above descHard (156) or below 140, so a 153-156 character line is tolerated.
export const LIMITS = { metaTitleMin: 50, metaTitle: 58, metaDescMin: 140, metaDescription: 152, metaDescHard: 156, qaMin: 40, qaMax: 60, density: 2.5, strayKeyword: 1 };
export const MAX_ATTEMPTS = 5;

const TRAILING_FILLER = /\s+(in|for|to|and|or|the|a|an|of|with|on|at|by|from|your|our|this|that|is|are|as|vs|\d{4})$/i;

// Trims text to fit max. Descriptions (period=true) are only cut at a real sentence end:
// a mid-sentence cut reads badly, so those return null and the caller retries instead.
// Titles are cut at a word boundary and lose any dangling filler word. Returns null when
// no cut of at least min characters exists.
function trimTo(text, min, max, period) {
  if (text.length <= max && (!period || text.endsWith("."))) return text;
  const head = text.slice(0, max + 1);
  if (period) {
    const end = Math.max(head.lastIndexOf(". "), head.endsWith(".") ? head.length - 1 : -1);
    const cut = end >= 0 ? head.slice(0, end + 1) : "";
    return cut.length >= min && cut.length <= max ? cut : null;
  }
  let cut = head.slice(0, head.lastIndexOf(" ")).replace(/[\s,:;-]+$/, "");
  while (TRAILING_FILLER.test(cut)) cut = cut.replace(TRAILING_FILLER, "");
  return cut.length >= min && cut.length <= max ? cut : null;
}

// Code-side meta clamp: an over-long title or description is trimmed at a word or
// sentence boundary instead of burning a retry; a missing final period is added when it
// fits. Anything too short (or unfixable) is returned unchanged and fails validation.
export function clampMeta(metaTitle, metaDescription) {
  const t = stripDashes(str(metaTitle)).replace(/[.:,;-]+$/, "");
  const d = stripDashes(str(metaDescription));
  const title = t.length > LIMITS.metaTitle ? trimTo(t, LIMITS.metaTitleMin, LIMITS.metaTitle, false) || t : t;
  let description = d;
  if (d && d.length > LIMITS.metaDescription) {
    description = trimTo(d, LIMITS.metaDescMin, LIMITS.metaDescription, true) || d;
  } else if (d && !d.endsWith(".") && d.length < LIMITS.metaDescription && d.length >= LIMITS.metaDescMin - 1) {
    description = d.replace(/[!?,;:\s]+$/, "") + ".";
  }
  return { title, description };
}

const WORD_TOLERANCE = 0.15;

const str = (v) => (typeof v === "string" ? v.trim() : "");
const plain = (s) => String(s || "").replace(/\*\*|__|`|^>\s*/gm, "").replace(/\s+/g, " ").trim();
const wordCount = (s) => (s.trim() ? s.trim().split(/\s+/).length : 0);
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
const kwRe = (kw, flags) => new RegExp("(?<![a-z0-9])" + esc(kw.trim()) + "(?![a-z0-9])", flags || "gi");

const QA_PREFIX = "> **Quick Answer:**";
const FAQ_RE = /\bfaq|frequently asked/i;
const METRIC_RE = /cost per (lead|meeting|held meeting|acquisition)|\bcpl\b|\bcac\b|pipeline velocity|conversion rate|reply rate|meeting rate|win rate|sales cycle|close rate/i;
const EMPTY_END_RE = /\b(strategic execution|continuous adaptation|superior (pipeline|results|conversion|growth)|market resilience|sustainable (growth|success)|long[- ]term success)\b|\b(ensures?|ensuring|drives|fuels|unlocks|empowers|paves the way|guarantees)\b[^.!?]{0,80}\b(success|growth|conversion|resilience|excellence|performance|advantage|outcomes?|roi|results)\b/i;
const STOP = new Set("the a an and or of to in on for with is are was were be by as at from that this it its your you our we they their can will not but if then than into more most how what why when which who".split(" "));

// Splits the body into lines tagged with the section they sit in.
function bodyLines(content) {
  let inFaq = false;
  return String(content || "").split("\n").map((raw) => {
    if (/^##\s/.test(raw)) inFaq = FAQ_RE.test(raw);
    return { raw, text: plain(raw.replace(/^#{1,6}\s+/, "")), h2: /^##\s/.test(raw), inFaq };
  });
}

const quote = (t, n) => {
  const x = plain(t);
  return '"' + (x.length > n ? x.slice(0, n).replace(/\s+\S*$/, "") + "..." : x) + '"';
};

// Exact-match keyword use outside the allowed zones: opening 120 words, one H2 (and its
// section), the FAQ. Everything else must use natural variations (Task 1).
// Returns the offending sentences with the ## section they sit in, so a repair prompt can
// point at them.
export function strayKeywordSpots(content, keyword) {
  const kw = str(keyword);
  if (!kw) return [];
  const re = kwRe(kw);
  let words = 0;
  let h2Used = false;
  let inKwSection = false;
  let heading = "(intro)";
  const spots = [];
  bodyLines(content).forEach((l) => {
    if (l.h2) {
      heading = l.text;
      inKwSection = false;
      if (!h2Used && !l.inFaq && re.test(l.text)) {
        h2Used = true;
        inKwSection = true;
      }
      re.lastIndex = 0;
    }
    const hits = (l.text.match(kwRe(kw)) || []).length;
    const inOpening = words < 120;
    if (hits && !(inOpening || l.inFaq || inKwSection)) {
      const sents = l.text.split(/(?<=[.!?])\s+/).filter((x) => kwRe(kw).test(x));
      spots.push({ heading, hits, text: sents.length ? sents.join(" ") : l.text });
    }
    words += wordCount(l.text);
  });
  return spots;
}

export function strayKeywordUses(content, keyword) {
  return strayKeywordSpots(content, keyword).reduce((n, x) => n + x.hits, 0);
}

// Words per ## section, so a length repair can name where to add or cut.
export function sectionWordCounts(content) {
  const out = [];
  bodyLines(content).forEach((l) => {
    if (l.h2) out.push({ heading: l.text, words: 0, faq: l.inFaq });
    else if (out.length) out[out.length - 1].words += wordCount(l.text);
  });
  return out.filter((x) => !x.faq);
}

// 0 when the draft is inside the word range, otherwise how far outside it is (as a share
// of the nearest bound). Breaks ties between drafts with the same number of failures.
export function wordDistance(content, wordRange) {
  if (!wordRange || !wordRange.min) return 0;
  const wc = wordCount(plain(String(content || "")));
  if (wc < wordRange.min) return (wordRange.min - wc) / wordRange.min;
  if (wc > wordRange.max) return (wc - wordRange.max) / wordRange.max;
  return 0;
}

export function boldStats(content, keyword) {
  const bolds = (String(content || "").match(/\*\*([^*\n]+)\*\*/g) || []).map((b) => b.slice(2, -2).trim().toLowerCase());
  const kw = str(keyword).toLowerCase();
  const kwBold = kw ? bolds.filter((b) => b.includes(kw)).length : 0;
  const counts = new Map();
  bolds.forEach((b) => b.length > 3 && !/^(quick answer|expert tip|last updated|key insight|industry insight)/.test(b) && counts.set(b, (counts.get(b) || 0) + 1));
  const repeated = [...counts.entries()].filter(([, n]) => n >= 3).map(([b]) => b);
  return { kwBold, repeated };
}

// Highest-density phrase (2-3 words) as a percentage of all words.
export function topPhraseDensity(content) {
  const toks = (plain(content).toLowerCase().match(/[a-z0-9][a-z0-9'-]*/g) || []);
  const total = toks.length;
  if (total < 100) return { phrase: "", pct: 0, count: 0 };
  const counts = new Map();
  [2, 3].forEach((n) => {
    for (let i = 0; i + n <= total; i++) {
      const g = toks.slice(i, i + n);
      if (STOP.has(g[0]) || STOP.has(g[n - 1])) continue;
      const k = g.join(" ");
      counts.set(k, (counts.get(k) || 0) + 1);
    }
  });
  let best = { phrase: "", pct: 0, count: 0 };
  counts.forEach((c, k) => {
    const pct = (c / total) * 100;
    if (c >= 4 && pct > best.pct) best = { phrase: k, pct, count: c };
  });
  return best;
}

export function emptyEndings(blocks) {
  const out = [];
  blocks.forEach((b) => {
    if (b.type !== "p" || !b.text) return;
    const sents = b.text.split(/(?<=[.!?])\s+/).filter((s) => s.trim());
    const last = (sents[sents.length - 1] || "").trim();
    if (last && !/\d/.test(last) && !/callbox/i.test(last) && EMPTY_END_RE.test(last)) out.push(last.slice(0, 200));
  });
  return out;
}

function staleStats(content, year) {
  const out = [];
  plain(content).split(/(?<=[.!?])\s+/).forEach((s) => {
    if (/callbox/i.test(s) || !/(%|\$|\bmillion\b|\bbillion\b)/i.test(s)) return;
    const years = (s.match(/\b(19|20)\d{2}\b/g) || []).map(Number);
    if (years.length && Math.max(...years) <= year - 2) out.push(s.trim().slice(0, 110));
  });
  return out;
}

const tableBlocks = (blocks) => blocks.filter((b) => b.type === "table");

// Deterministic checks run in code after every generation. Returns a list of
// plain-language failures; an empty list means the article may be kept.
// Prose sentences only (no headings, tables, list items, "Last updated" line).
// Used for the executive-cadence check on Strategy articles.
export function sentenceStats(content) {
  const sents = [];
  String(content || "").split("\n").forEach((raw) => {
    const l = raw.replace(/\*\*|__|`/g, "").replace(/^>\s*/, "").trim();
    if (!l || /^#|^\||^[-*]\s|^\d+\.\s|^last updated/i.test(l)) return;
    l.split(/(?<=[.!?])\s+(?=[A-Z0-9(])/).forEach((x) => { const n = x.split(/\s+/).filter(Boolean).length; if (n) sents.push({ text: x, words: n }); });
  });
  const avg = sents.length ? sents.reduce((a, b) => a + b.words, 0) / sents.length : 0;
  return { sents, avg };
}
export const CADENCE = { min: 14, max: 22 };

// Result verbs in the Quick Answer are swapped for neutral ones in code: the model keeps slipping one in
// ("ensures", "improves") and a repair round costs more than the swap. Only the Quick Answer line.
const RESULT_SWAPS = [
  [/\bensuring\b/gi, "helping"], [/\bensures\b/gi, "helps"], [/\bensure\b/gi, "help"],
  [/\b(?:improves|optimi[sz]es|accelerates|boosts|maximi[sz]es|drives)\b/gi, "supports"],
  [/\b(?:improving|optimi[sz]ing|accelerating|boosting|maximi[sz]ing|driving)\b/gi, "supporting"],
  [/\b(?:improve|optimi[sz]e|accelerate|boost|maximi[sz]e)\b/gi, "support"],
  [/\benables\b/gi, "lets"], [/\benabling\b/gi, "letting"],
  [/\bproven\s+/gi, ""],
];
export function neutralizeQuickAnswer(content) {
  return String(content || "").replace(/^(>\s*\*\*Quick Answer:\*\*)(.*)$/im, (_, label, rest) => label + RESULT_SWAPS.reduce((t, [re, to]) => t.replace(re, to), rest));
}

// ctx (all optional): { title, primaryKeyword, blogType }
const lines = (t) => String(t || "").split("\n");
const CTA_META_RE = /\b(?:book|schedule|request|claim|get)\b[^.]{0,25}\b(?:demo|call|consultation|session|quote|trial)\b|\bget started\b|\bcontact (?:us|callbox)\b|\bcall us\b|\bfree (?:demo|consultation|trial|session|quote)\b|\bdemo\b/i;
const NUMW = "(?:\\d+(?:[.,]\\d+)?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fourteen|fifteen|twenty|thirty|forty|sixty|ninety)";
const DURATION_RE = new RegExp("\\b" + NUMW + "(?:\\s*(?:to|-|\u2013|or)\\s*" + NUMW + ")?[\\s-]*(?:business\\s+days?|days?|weeks?|months?|quarters?|years?|hours?|minutes?|seconds?)\\b", "i");
const PERCENT_RE = /\d+(?:\.\d+)?\s*(?:%|percent|per cent)/i;

// Checks for promotion "low": at most 2 Callbox mentions, none in the Quick Answer, and no sentence that
// describes Callbox as an agency or company. Link URLs are not counted ("callboxinc.com" in a link).
export function lowPromotionFailures(text, qaLine, { metaDescription = "", userFacts = "", blogType = "" } = {}) {
  const out = [];
  const bare = String(text || "").replace(/\]\([^)]*\)/g, "]");
  const mentions = (bare.match(/callbox/gi) || []).length;
  if (mentions > 2) out.push("Callbox is named " + mentions + " times; the limit is 2 (one in the final call to action, at most one in the body where it clearly fits). Remove the other mentions and say \"we\" or describe the approach instead.");
  if (/callbox/i.test(String(qaLine || ""))) out.push("The Quick Answer names Callbox. Rewrite it to answer the title's question in plain words without naming Callbox.");
  const pitch = bare.split(/(?<=[.!?])\s+/).filter((s) => /callbox\s+is\s+(?:a|an|the)\b[^.]{0,90}\b(?:agency|company|provider|firm|partner|leader)\b|founded in (?:19|20)\d\d/i.test(s));
  if (pitch.length) out.push("A sentence describes Callbox as an agency or company (" + quote(pitch[0], 110) + "). Rewrite it to say what the approach does, without introducing Callbox as a seller."); 
  const claim = bare.split(/(?<=[.!?])\s+|\n+/).filter((s) => /\bleverag\w*\s+\[?callbox|\[?callbox\]?['\u2019]?s?\s+(?:delivers?|offers?|provides?|specializes?|helps?|combines?|builds?|enables?|ensures?|brings?|supports?)\b/i.test(s));
  if (claim.length) out.push("A sentence makes Callbox the subject of a service claim (" + quote(claim[0], 110) + "). Rewrite it to explain how the point works or give a concrete example, or delete the mention.");
  const listed = String(text || "").split("\n").filter((l) => /^\s*(?:\||[-*]\s|\d+\.\s)/.test(l) && /callbox/i.test(l.replace(/\]\([^)]*\)/g, "]")));
  if (listed.length) out.push("Callbox appears in a table or list of options (" + quote(listed[0].trim(), 110) + "). Remove Callbox from tables and lists.");

  // Headings never name Callbox.
  const callboxHeading = lines(text).find((l) => /^#{1,6}\s/.test(l) && /callbox/i.test(l));
  if (callboxHeading) out.push("A heading names Callbox (" + quote(callboxHeading.replace(/^#+\s*/, ""), 90) + "). Rename it to a neutral heading; Callbox is never named in a heading.");

  // The closing section: its own neutral heading, ONE short paragraph, ending on a call to action with a link.
  const all = lines(text);
  let lastH2 = -1;
  all.forEach((l, i) => { if (/^##\s/.test(l)) lastH2 = i; });
  if (lastH2 >= 0) {
    const head = all[lastH2].replace(/^##\s+/, "");
    if (/key takeaways?|takeaways?|\bfaq\b|frequently asked/i.test(head)) {
      out.push('The article ends inside "' + head + '". Add a last "## " section after it (for example "## Your Next Step"): ONE paragraph of 2 to 3 sentences, a neutral takeaway and then the call to action with a link.');
    } else {
      const paras = all.slice(lastH2 + 1).join("\n").split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
      const n = paras.length ? paras[0].replace(/\]\([^)]*\)/g, "]").split(/(?<=[.!?])\s+(?=[A-Z\[])/).length : 0;
      if (paras.length !== 1) out.push('The closing section under "' + head + '" has ' + paras.length + " paragraphs. It must be ONE paragraph of 2 to 3 sentences: a neutral takeaway, then the call to action. Delete everything else in it.");
      else if (n < 2 || n > 3) out.push('The closing paragraph under "' + head + '" has ' + n + " sentences; it must have 2 or 3.");
      else if (!/\]\(https?:\/\/[^)\s]+\)/.test(paras[0])) out.push("The closing paragraph has no link. Its last sentence is the call to action and carries a markdown link to https://www.callboxinc.com/.");
    }
  }

  // Links: only the Callbox home page. No page address is supplied, so a deeper page or any other address is invented.
  const badLinks = [...String(text || "").matchAll(/\]\((https?:\/\/[^)\s]+)\)/g)].map((m) => m[1]).filter((u) => {
    try {
      const x = new URL(u);
      const host = x.hostname.replace(/^www\./, "");
      return host !== "callboxinc.com" || x.pathname.replace(/\/+$/, "") !== "" || x.search || x.hash;
    } catch {
      return true;
    }
  });
  if (badLinks.length) out.push("A link goes somewhere other than the Callbox home page (" + quote(badLinks[0], 80) + "). The only allowed link is https://www.callboxinc.com/ . Use it, or remove the link; never invent an address.");

  // Meta description: no call to action.
  if (CTA_META_RE.test(String(metaDescription || ""))) out.push("The meta description contains a call to action (" + quote(metaDescription, 120) + "). Rewrite it to say what the reader will learn or be able to do, with no \"book\", \"demo\", \"schedule\", \"contact us\" or \"get started\".");

  // Quick Answer: no result claims; a how-to answers "how" instead of defining the title phrase.
  const qa = String(qaLine || "").replace(/^>\s*\*\*Quick Answer:\*\*\s*/i, "");
  if (qa) {
    const claim = qa.match(/\b(improv|optimi[sz]|accelerat|increas|boost|maximi[sz]|drive[sd]?\b|ensur|proven|enabl)\w*/i);
    if (claim) out.push('The Quick Answer claims a result ("' + claim[0] + '"). Keep it to a neutral answer; no outcome claims.');
    const first = qa.split(/(?<=[.!?])\s+/)[0] || "";
    if (/^howto$/i.test(blogType) && (/^how to\b/i.test(first) || /^[A-Z][a-z]+ing\b[^.]{0,80}\b(?:is|are) (?:the|a|an)\b/.test(first))) {
      out.push('The Quick Answer defines the title phrase ("' + quote(first, 70) + '"). For a how-to, sentence 1 says how it is done ("You ... by ...").');
    }
  }

  // Absolutes and the stock scene openers.
  const absolute = lines(text).filter((l) => !/^\s*>?\s*\**expert tip/i.test(l)).map((l) => l.replace(/\]\([^)]*\)/g, "]")).find((l) => /\b(?:guarantee[sd]?|guaranteeing|proven)\b/i.test(l));
  if (absolute) out.push("The text states an unsupported absolute (" + quote(absolute.match(/[^.!?]*\b(?:guarantee[sd]?|guaranteeing|proven)\b[^.!?]*/i)[0].trim(), 90) + '). Say what usually happens, or cut it; never "guarantees" or "proven".');
  if (/\bmonday (?:morning )?(?:pipeline )?(?:forecast|review) (?:call|meeting)\b/i.test(text)) out.push('The text uses the stock "Monday morning forecast call" scene. Use a different, specific setting that fits this topic.');
  for (const phrase of ["the catch is", "the trade-off is"]) {
    const n = (String(text).toLowerCase().match(new RegExp(phrase, "g")) || []).length;
    if (n > 1) out.push('"' + phrase + '" appears ' + n + " times; use it at most once.");
  }

  // Tables: no one-word ratings of the options.
  const RATING = /^(?:low|high|moderate|medium|fast|slow|instant|immediate|rigorous|minimal|strict|continuous|standardi[sz]ed|variable|managed)$/i;
  const rated = lines(text).filter((l) => /^\s*\|/.test(l) && !/^\s*\|[\s:|-]+\|?\s*$/.test(l) && l.split("|").map((c) => c.trim()).filter((c) => RATING.test(c)).length >= 2);
  if (rated.length) out.push("A comparison table rates options with one-word ratings (" + quote(rated[0].replace(/\s+/g, " ").trim(), 90) + "). Describe each option's trade-off in words, with a real strength and a real limit for every option.");

  // Scenes and callouts.
  const scenes = lines(text).filter((l) => /^\s*(?:Picture|Imagine)\b/.test(l)).length;
  if (scenes > 2) out.push("The article has " + scenes + ' scenes that start "Picture" or "Imagine". Keep at most two and write the other sections plainly.');
  const tips = lines(text).filter((l) => /^\s*>?\s*\**Expert Tip/i.test(l)).length;
  if (tips > 1) out.push("The article has " + tips + " Expert Tips; keep one.");

  // The closing offers to talk: the link text is the name, and the sentence makes no claim about results.
  const lastHead = all.map((l, i) => (/^##\s/.test(l) ? i : -1)).filter((i) => i >= 0).pop();
  if (lastHead !== undefined) {
    const closing = all.slice(lastHead + 1).join(" ");
    const sentences = closing.replace(/\]\([^)]*\)/g, "]").split(/(?<=[.!?])\s+(?=[A-Z\[])/).filter(Boolean);
    if (sentences.length && !/\[[^\]]+\]/.test(sentences[sentences.length - 1]) && /\[[^\]]+\]/.test(closing.replace(/\]\([^)]*\)/g, "]"))) out.push("The call to action with the link must be the LAST sentence of the closing; the neutral takeaway comes first.");
    const anchor = (closing.match(/\[([^\]]+)\]\(https?:\/\/[^)\s]+\)/) || [])[1];
    if (anchor && !/^callbox$/i.test(anchor.trim())) out.push('The closing link text is "' + quote(anchor, 40) + '". Use just "Callbox" as the link text.');
    const pitch = closing.replace(/\]\([^)]*\)/g, "]").match(/\b(predictable|accelerat\w*|scal(?:e|ing)|tailored|proven|streamline\w*|workflows?|solutions?|services?|agency|schedule|book|consultation|demo|today)\b/i);
    if (pitch) out.push('The closing makes a pitch ("' + pitch[0] + '"). Restate the reader\'s next step, then offer to talk, e.g. "To talk through your own situation, you can reach the team at [Callbox](https://www.callboxinc.com/)."');
  }

  // Buyer doubts: the first one listed in the facts gets its own heading.
  const doubts = (String(userFacts).match(/What makes buyers hesitate:\s*([^\n]*)/i) || [])[1] || "";
  const firstDoubt = doubts.split(";")[0].toLowerCase();
  if (firstDoubt) {
    const allLines = lines(text);
    const headIdx = allLines.map((l, i) => (/^#{2,3}\s/.test(l) ? i : -1)).filter((i) => i >= 0);
    const heads = headIdx.map((i) => allLines[i]).join("\n");
    const want = /cost|worth/.test(firstDoubt) ? /\b(?:cost|costs|price|pricing|worth|afford\w*)\b/i : /provider|already/.test(firstDoubt) ? /differ|already|current|existing|switch|compare|versus|\bvs\b|alongside/i : /promised|match|results/.test(firstDoubt) ? /result|expect|promise|quality|measure|right ones|know/i : null;
    // The section under the matching heading must be prose: at least two sentences outside tables and lists.
    const hit = want ? headIdx.find((i) => want.test(allLines[i])) : undefined;
    let proseSentences = 0;
    if (hit !== undefined) {
      const stop = headIdx.find((i) => i > hit && /^##\s/.test(allLines[i]));
      const body = allLines.slice(hit + 1, stop === undefined ? undefined : stop).filter((l) => l.trim() && !/^\s*(?:\||[-*]\s|\d+\.\s|#)/.test(l)).join(" ");
      proseSentences = body.replace(/\]\([^)]*\)/g, "]").split(/(?<=[.!?])\s+(?=[A-Z\[])/).filter((x) => x.trim().length > 20).length;
    }
    if (want && hit !== undefined && proseSentences < 2) out.push('The section on this buyer doubt ("' + quote(allLines[hit].replace(/^#+\s*/, ""), 70) + '") must answer it in at least two full sentences of prose; a table alone is not an answer.');
    if (want && !want.test(heads)) out.push('The facts name this buyer doubt first: "' + quote(doubts.split(";")[0], 90) + '". Give it its own heading phrased as a question and answer it neutrally.');
  }

  // Figures: no durations, ranges or percentages that the supplied facts do not contain.
  const facts = String(userFacts || "").toLowerCase();
  const claims = [];
  lines(text).forEach((l) => {
    if (/^last updated|^\*\*last updated/i.test(l.trim())) return;
    l.replace(/\]\([^)]*\)/g, "]").split(/(?<=[.!?])\s+|\s*\|\s*/).forEach((s) => {
      const m = s.match(DURATION_RE) || s.match(PERCENT_RE);
      if (m && !facts.includes(m[0].toLowerCase())) claims.push(s.trim());
    });
  });
  if (claims.length) out.push("The text states " + claims.length + " time or quantity figures that no supplied fact contains (" + claims.slice(0, 3).map((c) => quote(c, 80)).join("; ") + "). Remove each figure and make the point in words or with one concrete example. Do not swap in a different number.");
  return out;
}

export function validateArticle({ metaTitle, metaDescription, content, title, primaryKeyword, blogType, wordRange, approvedNums, userFacts, promotion }) {
  const low = promotion === "low";
  const failures = [];
  const text = String(content || "");
  const year = new Date().getFullYear();

  // 1. Metadata clamps and punctuation (Tasks 3 and 11.1, 11.2)
  const mt = str(metaTitle);
  if (!mt) failures.push("meta_title is missing. Write a meta title of " + LIMITS.metaTitleMin + "-" + LIMITS.metaTitle + " characters.");
  else if (mt.length > LIMITS.metaTitle) failures.push("meta_title is " + mt.length + " characters (" + quote(mt, 90) + "). Shorten it by about " + (mt.length - LIMITS.metaTitle + 2) + " characters to land at 50-58, keeping the primary keyword near the front.");
  else if (mt.length < LIMITS.metaTitleMin) failures.push("meta_title is " + mt.length + " characters (" + quote(mt, 90) + "). Rewrite it as a title of 53 to 56 characters in total (count them): it is " + mt.length + " now, so add at least " + (53 - mt.length) + " characters, for example a benefit or the year, while keeping the primary keyword near the front.");

  const md = str(metaDescription);
  if (!md) failures.push("meta_description is missing. Write one of " + LIMITS.metaDescMin + "-" + LIMITS.metaDescription + " characters ending with a period.");
  else {
    if (md.length > LIMITS.metaDescHard) failures.push("meta_description is " + md.length + " characters (" + quote(md, 120) + "). Cut about " + (md.length - 146) + " characters to land at 140-152 and end with a period.");
    else if (md.length < LIMITS.metaDescMin) failures.push("meta_description is " + md.length + " characters (" + quote(md, 120) + "). Add about " + (146 - md.length) + " characters (a concrete benefit or action) to land at 140-152 and end with a period.");
    if (!md.endsWith(".")) failures.push("meta_description must end with a period.");
  }
  if (hasDash(mt) || hasDash(md) || hasDash(text)) failures.push("The text contains an em dash or en dash. Use commas, colons or periods instead.");

  if (wordRange && wordRange.min) {
    const wc = wordCount(plain(text));
    const lo = Math.round(wordRange.min * (1 - WORD_TOLERANCE));
    const hi = Math.round(wordRange.max * (1 + WORD_TOLERANCE));
    if (wc < lo || wc > hi) {
      const secs = sectionWordCounts(text).filter((x) => x.heading);
      if (wc < lo) {
        // Aim for the middle of the range: models add noticeably less than they are asked to.
        const add = Math.round((wordRange.min + wordRange.max) / 2) - wc;
        const thin = [...secs].sort((a, b) => a.words - b.words).slice(0, 3);
        const each = Math.round(add / Math.max(thin.length, 1));
        const shortest = thin.map((x) => '"' + x.heading + '" (' + x.words + " words now)");
        failures.push("The article is " + wc + " words but must be " + wordRange.min + "-" + wordRange.max + ". Add about " + add + " words in total: write roughly " + each + " NEW words in each of these thin sections, rewriting each section in full with concrete explanation or worked examples (no new statistics), not just one extra sentence: " + shortest.join(", ") + ". You tend to add less than asked, so be generous.");
      } else {
        const cut = wc - Math.round(wordRange.max * 0.95);
        const longest = [...secs].sort((a, b) => b.words - a.words).slice(0, 3).map((x) => '"' + x.heading + '" (' + x.words + " words)");
        failures.push("The article is " + wc + " words but must be " + wordRange.min + "-" + wordRange.max + ". Cut about " + cut + " words of descriptive sentences from the longest sections: " + longest.join(", ") + ".");
      }
    }
  }

  // 2. Quick Answer (Task 4)
  const qa = quickAnswerWords(text);
  if (qa < 0) failures.push('The Quick Answer blockquote is missing. Add a single line starting with "> **Quick Answer:** ".');
  else {
    const qaLine = text.split("\n").find((l) => l.trim().startsWith(QA_PREFIX)) || "";
    const qaText = plain(qaLine.trim().slice(QA_PREFIX.length));
    const first = qaText.split(/(?<=[.!?])\s+/)[0] || "";
    const cur = " Current Quick Answer: " + quote(qaText, 800) + " Rewrite ONLY this one line.";
    const keep = " Keep sentence 1 as a definition of the primary entity and keep naming the outcome metric.";
    if (qa < LIMITS.qaMin || qa > LIMITS.qaMax) {
      // Models under-correct, so ask for a clearly in-range total and (when short) a whole extra sentence.
      const delta = qa < LIMITS.qaMin
        ? "Rewrite it as 48-55 words in total. It is " + qa + " now, so you must add at least " + (48 - qa) + " words: add one more full sentence on how it works or who it is for, not just a few words"
        : "Rewrite it as 45-55 words in total by cutting about " + (qa - 50) + " words";
      failures.push("The Quick Answer is " + qa + " words (not counting the label) but must be " + LIMITS.qaMin + "-" + LIMITS.qaMax + ". " + delta + "." + cur + keep);
    }
    if (!low && !/\b(is|are|refers to|means|describes)\b/i.test(first)) failures.push('The first sentence of the Quick Answer must define the primary entity (for example "X is a ...").' + cur);
    if (!low && !METRIC_RE.test(qaText)) failures.push("The Quick Answer must name the business outcome it affects (cost per lead, pipeline velocity, conversion rate, cost per meeting or reply rate). Name the metric only; do not add a figure." + cur);
  }

  const placeholders = findPlaceholders(text);
  if (placeholders.length) failures.push("The article contains placeholder text (" + placeholders.slice(0, 3).join(", ") + "). Replace each with a qualitative statement.");

  // 3. Keyword discipline (Tasks 1 and 11.3)
  const kw = str(primaryKeyword);
  if (kw) {
    const spots = strayKeywordSpots(text, kw);
    const stray = spots.reduce((n, x) => n + x.hits, 0);
    if (stray > LIMITS.strayKeyword) {
      const list = spots.slice(0, 5).map((x) => '- under "' + x.heading + '": ' + quote(x.text, 170)).join("\n");
      failures.push('The exact keyword "' + kw + '" appears ' + stray + " times outside the opening paragraph, one H2 and the FAQ (allowed: " + LIMITS.strayKeyword + "). Reword the keyword in these sentences using a synonym or shorter phrase, and leave everything else unchanged:\n" + list);
    }
  }
  const bold = boldStats(text, kw);
  if (bold.kwBold > 1) failures.push("The target keyword is bolded " + bold.kwBold + " times. Do not bold the keyword.");
  if (bold.repeated.length) failures.push('The same phrase is bolded repeatedly ("' + bold.repeated[0] + '"). Bold each phrase at most twice.');
  const dens = topPhraseDensity(text);
  if (dens.pct > LIMITS.density) failures.push('The phrase "' + dens.phrase + '" makes up ' + dens.pct.toFixed(1) + "% of the words (" + dens.count + " uses). Keep any phrase under " + LIMITS.density + "%.");

  // 4. Cadence and data quality (Tasks 2 and 9)
  const blocks = parseBlocks(text);
  const ends = emptyEndings(blocks);
  if (ends.length) failures.push("These paragraphs end on an empty claim. Delete each closing sentence or replace it with a concrete fact, metric or example:\n" + ends.slice(0, 4).map((x) => "- " + quote(x, 190)).join("\n"));
  const stale = staleStats(text, year);
  if (stale.length) failures.push('A third-party statistic is older than two years: "' + stale[0] + '". Remove it or use a current, named source.');

  // Statistics must come from the approved proof points or the user's approved facts. Digits and
  // spelled-out figures ("an average of six to ten") are both caught.
  const unverified = unverifiedFigureSentences(text, approvedNums, userFacts);
  if (unverified.length)
    failures.push(
      "The article states figures that are not in the approved facts (found " + unverified.length + "). Rewrite each sentence qualitatively with no number, percentage, range or fraction, and do not swap in a different figure. Sentences:\n" +
        unverified.slice(0, 4).map((x) => "- " + quote(x, 190)).join("\n")
    );

  // Callbox placements: Quick Answer, closing section opening sentence, and final CTA
  const qaLine = text.split("\n").find((l) => l.trim().startsWith(QA_PREFIX)) || "";
  const missingPlacements = missingCallboxPlacements(blocks, qaLine);
  if (!low && missingPlacements.includes("closing section opening")) {
    failures.push("The very first sentence of the section under the closing ## heading must explicitly name Callbox (for example: 'Founded in 2004, Callbox is a global SDR agency...'). Rewrite that opening sentence to lead with Callbox.");
  }
  if (missingPlacements.includes("CTA")) {
    failures.push("The closing call to action (the last paragraph) does not name Callbox. Rewrite ONLY that last paragraph so it names Callbox once and keeps its call to action; it must remain the last thing in the article.");
  }

  // Low promotion level: the final CTA names Callbox (checked above), plus at most one relevant body mention.
  if (low) failures.push(...lowPromotionFailures(text, qaLine, { metaDescription: md, userFacts, blogType }));

  // Paragraph sentence limit: maximum 3 sentences per paragraph (Task 5 of GEO rules)
  const longParas = countLongParagraphs(blocks);
  if (longParas.length > 0) {
    failures.push("Found " + longParas.length + " paragraph(s) with more than 3 sentences. Split every long paragraph so it has 2 or 3 sentences maximum.");
  }

  // Outline balance: no lone H3 under any H2
  const loneH3 = findLoneH3Sections(blocks);
  if (loneH3.length > 0) {
    failures.push("Section(s) have a single ### sub-heading (" + loneH3.join(", ") + "). An H2 section must contain either 0 or 2+ H3 sub-headings; never a single solitary H3.");
  }

  // Figures in every section
  const noDigits = findSectionsWithoutDigits(blocks);
  if (!low && noDigits.length > 0) {
    failures.push("Section(s) contain no numerical figures or dates: " + noDigits.slice(0, 3).join(", ") + ". Every ## section must include at least one concrete benchmark, year, timeline (e.g. 21-30 days), or percentage.");
  }

  // Question-style headings for How-To and Article
  if (/^(howto|article)$/i.test(blogType)) {
    const h2s = blocks.filter((b) => b.type === "h2" && !/\bfaq|frequently asked\b/i.test(b.text));
    const qCount = h2s.filter((b) => b.text.trim().endsWith("?")).length;
    if (h2s.length && (qCount / h2s.length) < 0.5) {
      failures.push("For " + blogType + " blogs, at least 50% of ## headings must be phrased as buyer search questions ending with '?'.");
    }
  }

  // Executive cadence: average sentence length must sit in 14-22 words.
  const { sents, avg } = sentenceStats(text);
  if (sents.length >= 10) {
    if (avg > CADENCE.max) {
      const longest = [...sents].sort((a, b) => b.words - a.words).slice(0, 6);
      failures.push("The average sentence is " + avg.toFixed(1) + " words but must be " + CADENCE.min + "-" + CADENCE.max + ". Split the longest sentences into two at a comma or conjunction, keeping every fact, and do not add or remove content. Start with these:\n" + longest.map((x) => "- (" + x.words + " words) " + quote(x.text, 190)).join("\n"));
    } else if (avg < CADENCE.min) {
      const shortest = sents.filter((x) => x.words <= 8).slice(0, 6);
      failures.push("The average sentence is " + avg.toFixed(1) + " words but must be " + CADENCE.min + "-" + CADENCE.max + ". Join short neighbouring sentences into compound executive sentences" + (shortest.length ? ", for example:\n" + shortest.map((x) => "- " + quote(x.text, 120)).join("\n") : "") + ".");
    }
  }

  // 5. Structure (Tasks 6 and 11.4)
  const tables = tableBlocks(blocks);
  const hasList = blocks.some((b) => b.type === "ol" || b.type === "li");
  if (!tables.length && !hasList) failures.push("The article has no table or structured list. Add at least one markdown table or list.");
  if (!new RegExp("last updated[^\\n]*" + year, "i").test(text)) failures.push('Add a visible "**Last updated:** ' + year + '" line.');

  // 6. Roundup category alignment (Task 7)
  if (isRoundup(title, blogType)) {
    const peerTable = tables.find((t) => /provider|strategy/i.test(t.header.join(" ")) && /best for/i.test(t.header.join(" ")));
    if (!peerTable) failures.push("Add the roundup table with headers: " + ROUNDUP_TABLE_HEADERS.join(" | ") + ".");
    tables.forEach((t) => {
      const firstCol = t.rows.map((r) => plain(r[0] || ""));
      const tool = firstCol.find((c) => TOOL_NAMES.some((n) => new RegExp("\\b" + esc(n) + "\\b", "i").test(c)));
      if (tool) failures.push('"' + tool + '" is software, not a provider. List tools under a separate "Tech Stack / Tools We Use" heading, never in the provider table.');
    });
  }

  // Any provider-style table (roundup or not) may only carry approved data in its data columns.
  // Deal size, pricing and conversion rate are never approved by default, so every provider
  // cell in those columns must say "Not published" unless the user supplied that exact text.
  const peerShaped = tables.find((t) => /provider|strategy/i.test(t.header.join(" ")) && /best for/i.test(t.header.join(" ")));
  if (peerShaped) {
    const userLower = String(userFacts || "").toLowerCase();
    const dataCols = ["target deal size", "pricing model", "avg conversion rate"];
    const bad = [];
    peerShaped.header.forEach((h, ci) => {
      if (!dataCols.some((c) => plain(h).toLowerCase().startsWith(c))) return;
      peerShaped.rows.forEach((r) => {
        const cell = plain(r[ci] || "");
        if (cell && !/^not published\.?$/i.test(cell) && !userLower.includes(cell.toLowerCase())) bad.push(plain(r[0] || "row") + " / " + plain(h) + ': "' + cell + '"');
      });
    });
    if (bad.length) failures.push('The peer table states data that is not approved (found ' + bad.length + '). Replace each of these cells with exactly "Not published", and do not guess tiers, prices or rates:\n' + bad.slice(0, 8).map((x) => "- " + x).join("\n"));
  }

  // 7. Topic scope (Task 5)
  const intent = classifyIntent(title, kw);
  const foreign = foreignDefinitions(text, intent);
  if (foreign.length) failures.push('Off-topic definition found: "' + foreign[0] + '". Remove introductory definitions of other service topics and stay on the article\'s own topic.');

  // 8. Industry alignment of cited case studies (Tasks 8 and 11.5)
  const vertical = detectVertical(title, kw);
  if (vertical !== "any") {
    const caseSents = plain(text).split(/(?<=[.!?])\s+/).filter((s) => /callbox|clients?\b|customers?\b|case study|helped/i.test(s));
    const wrong = [...new Set(PROOF_POINTS.filter((p) => p.vertical !== "any" && p.vertical !== vertical).map((p) => p.vertical))];
    wrong.forEach((id) => {
      const v = VERTICALS.find((x) => x.id === id);
      const hit = v && caseSents.find((s) => v.re.test(s));
      if (hit) failures.push("A " + v.label + " case study is cited in an article about a different vertical (" + vertical + '): "' + hit.slice(0, 90) + '". Cite only same-vertical proof or none.');
    });
  }

  return failures;
}

// One short line per failure for the UI banner: the first sentence of the first line.
export function failureSummary(failure) {
  const first = String(failure || "").split("\n")[0].trim();
  const sentence = first.split(/(?<=[.!?])\s+(?=[A-Z])/)[0] || first;
  const short = sentence.length > 160 ? sentence.slice(0, 157).replace(/\s+\S*$/, "") + "..." : sentence;
  return short.replace(/[.;]+$/, "");
}

// Top-level "- " bullet per failure; any extra lines (quoted sentences, section lists) are
// indented under it so they read as detail, not as separate failures.
function formatFailures(failures) {
  return failures
    .map((f) => {
      const [head, ...rest] = String(f).split("\n");
      return "- " + head + (rest.length ? "\n" + rest.map((x) => "    " + x.trim()).join("\n") : "");
    })
    .join("\n");
}

// ---- Regression guard -------------------------------------------------------------------
// A repair asked to fix one thing sometimes rewrites the whole article and breaks a part that was
// already fine (typically the Quick Answer collapsing to 20 words, or the meta title shrinking).
// The parts below are self-contained, so if one passed in the previous draft and fails in the new
// one, the previous version of just that part is put back.
const PART_FAILURES = {
  metaTitle: /^meta_title\b/,
  metaDescription: /^meta_description\b/,
  quickAnswer: /^The (?:first sentence of the )?Quick Answer\b/,
};

const qaLineIndex = (lines) => lines.findIndex((l) => l.trim().startsWith(QA_PREFIX));

// Returns the new content with the previous Quick Answer line restored, or null if it cannot be placed.
function restoreQuickAnswer(prevContent, nextContent) {
  const prevLines = String(prevContent || "").split("\n");
  const pi = qaLineIndex(prevLines);
  if (pi < 0) return null;
  const nextLines = String(nextContent || "").split("\n");
  const ni = qaLineIndex(nextLines);
  if (ni >= 0) {
    nextLines[ni] = prevLines[pi];
    return nextLines.join("\n");
  }
  // The new draft dropped the line: re-insert it after the line that preceded it before.
  let anchor = pi - 1;
  while (anchor >= 0 && !prevLines[anchor].trim()) anchor--;
  const at = anchor >= 0 ? nextLines.findIndex((l) => l.trim() === prevLines[anchor].trim()) : -1;
  if (at < 0) return null;
  nextLines.splice(at + 1, 0, "", prevLines[pi]);
  return nextLines.join("\n");
}

// prev/next: parsed drafts ({ meta_title, meta_description, content, ... }) with their failure lists.
// validate(parsed) must return the failure list for a draft. Returns { parsed, failures, restored }.
// The restored draft is used only when it is not worse than the draft as the model wrote it.
export function guardRegressions({ prev, prevFailures, next, nextFailures, validate }) {
  const unchanged = { parsed: next, failures: nextFailures, restored: [] };
  if (!prev || !nextFailures || !nextFailures.length) return unchanged;
  const has = (list, re) => (list || []).some((f) => re.test(f));
  const fixed = { ...next };
  const restored = [];
  Object.entries(PART_FAILURES).forEach(([part, re]) => {
    if (has(prevFailures, re) || !has(nextFailures, re)) return; // it did not pass before, or it passes now
    if (part === "metaTitle" && prev.meta_title) {
      fixed.meta_title = prev.meta_title;
      restored.push(part);
    } else if (part === "metaDescription" && prev.meta_description) {
      fixed.meta_description = prev.meta_description;
      restored.push(part);
    } else if (part === "quickAnswer") {
      const content = restoreQuickAnswer(prev.content, fixed.content);
      if (content) {
        fixed.content = content;
        restored.push(part);
      }
    }
  });
  if (!restored.length) return unchanged;
  const failures = validate(fixed);
  return failures.length <= nextFailures.length ? { parsed: fixed, failures, restored } : unchanged;
}

// Repair prompt: sends the best draft so far with only the failed checks, so a fix on one
// point cannot undo the others (a full rewrite resets everything).
export function repairPrompt(draft, failures) {
  const d = draft || {};
  const json = JSON.stringify({ meta_title: d.meta_title || "", meta_description: d.meta_description || "", excerpt: d.excerpt || "", content: d.content || "", service: d.service || "", industries: d.industries || [] });
  return (
    "You wrote the article below as JSON. It FAILED these automatic checks:\n" + formatFailures(failures) +
    "\n\nFix ONLY those problems. Keep every other sentence, heading, table and the overall structure exactly as written. While fixing:" +
    "\n- Count characters and words before you answer. Meta title 50-58 characters. Meta description 140-152 characters, ending with a period." +
    "\n- If the article is too short, expand existing sections with concrete explanation or a worked example. If too long, cut descriptive sentences first. Never add statistics, prices, client names or case studies." +
    "\n- If the Quick Answer is wrong, rewrite only that one blockquote line, keeping the \"> **Quick Answer:** \" prefix." +
    "\n- Never use em dashes or en dashes. Do not add a Table of Contents." +
    "\n\nARTICLE JSON:\n" + json +
    "\n\nReturn ONLY the full corrected JSON with the same keys: meta_title, meta_description, excerpt, content, service, industries."
  );
}

export function regenerationNote(failures) {
  return "\n\nYOUR PREVIOUS ATTEMPT FAILED THESE AUTOMATIC CHECKS. Rewrite the whole article and fix every one:\n- " + failures.join("\n- ");
}
