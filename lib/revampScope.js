import { INTRO_TITLE } from "./revampCheck";

// Lets the instructions themselves say where to revamp: "only the intro", "just section 3",
// "only the FAQ section, leave the rest unchanged". Returns the section indexes to revamp (the same
// indexes the section picker uses) and a label for each, or null when the instruction does not
// restrict the revamp to an area. Everything outside the area is never sent to the AI.

// The restriction words. Without one of these an area name is just context, so the whole article is revamped.
const ONLY = /\b(only|just|alone|exclusively|leave (?:the )?(?:rest|everything else|other\w*)|(?:don'?t|do not|never) (?:touch|change|edit|alter|modify) (?:the )?(?:rest|other\w*|everything else|remaining)|rest (?:should )?(?:stay|remain|unchanged|as is|the same))\b/i;

const ORD = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const norm = (x) => String(x || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const GENERIC = new Set(["the", "this", "that", "whole", "entire", "rest", "other", "same", "next", "following", "above", "below", "article", "blog", "post", "text", "first", "last", "second", "third", "main"]);

export function detectScope(instr, secs) {
  const text = String(instr || "");
  if (!text.trim() || !Array.isArray(secs) || secs.length < 2 || !ONLY.test(text)) return null;
  const hasIntro = secs[0].title === INTRO_TITLE && !/^##\s/.test(secs[0].text);
  const heads = secs.map((s, i) => i).filter((i) => !(i === 0 && hasIntro));
  const found = new Set();
  const low = text.toLowerCase();

  if (hasIntro && /\b(intro(?:duction)?|opening (?:paragraph|section|part)|first paragraph|lead[- ]in)\b/.test(low)) found.add(0);
  if (/\b(conclusion|closing (?:section|paragraph|part)|final section|last section|last part|wrap[- ]?up|outro)\b/.test(low)) found.add(secs.length - 1);

  for (const m of low.matchAll(/\b(?:section|part)\s*#?\s*(\d{1,2})\b|\b(\d{1,2})(?:st|nd|rd|th)\s+(?:section|part)\b|\b(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:section|part)\b|\b(?:section|part)\s+(one|two|three|four|five|six|seven|eight|nine|ten)\b/g)) {
    const n = m[1] ? Number(m[1]) : m[2] ? Number(m[2]) : ORD[m[3] || m[4]];
    if (n >= 1 && n <= heads.length) found.add(heads[n - 1]);
  }

  // A named section: "the pricing section", section "Pricing", or a quoted title.
  const phrases = []; // [words, tryEveryEnding]
  for (const m of text.matchAll(/["\u201c]([^"\u201d]{2,80})["\u201d]/g)) phrases.push([m[1], false]);
  for (const m of text.matchAll(/\b([A-Za-z0-9][A-Za-z0-9 &/'-]{1,60}?)\s+(?:section|part|area|heading)\b/gi)) phrases.push([m[1], true]);
  for (const m of text.matchAll(/\b(?:section|part|area|heading)\s+(?:called|named|titled|on)\s+([A-Za-z0-9][A-Za-z0-9 &/'-]{1,50})/gi)) phrases.push([m[1], false]);
  for (const [ph, endings] of phrases) {
    const all = norm(ph).split(" ").filter(Boolean);
    // "Only the pricing" before the word "section": the area name is the last word or two, so try each ending.
    const tries = endings ? [1, 2, 3, 4].filter((k) => k <= all.length).map((k) => all.slice(-k)) : [all];
    for (const t of tries) {
      const words = t.filter((w) => !GENERIC.has(w));
      if (!words.length) continue;
      for (const i of heads) {
        const title = " " + norm(secs[i].title) + " ";
        if (words.every((w) => title.includes(" " + w + " "))) found.add(i);
      }
    }
  }

  const idx = [...found].sort((a, b) => a - b);
  if (!idx.length) return null;
  return { idx, labels: idx.map((i) => secs[i].title) };
}
