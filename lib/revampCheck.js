// Pure helpers that make Revamp precise: split an article into sections, check a revision
// against the original (facts, length, Callbox mentions, format), and spot weak spots locally.

export const INTRO_TITLE = "Introduction";
export const wordCount = (x) => (x && x.trim() ? x.trim().split(/\s+/).length : 0);

export function splitSections(text) {
  const secs = [];
  let cur = { title: INTRO_TITLE, lines: [] };
  for (const line of String(text || "").split("\n")) {
    if (/^##\s+/.test(line)) {
      secs.push(cur);
      cur = { title: line.replace(/^##\s+/, "").trim(), lines: [line] };
    } else cur.lines.push(line);
  }
  secs.push(cur);
  return secs.map((s) => ({ title: s.title, text: s.lines.join("\n").replace(/^\n+|\n+$/g, "") })).filter((s, i) => s.text.trim() || i > 0);
}
export const joinSections = (secs) => secs.map((s) => s.text).join("\n\n");

// Every figure in the text, with its unit, so "61%" and "61 percent" match but "$5M" and "$5K" do not.
// List and heading numbering ("1. ", "## 2. ") is not a figure.
export function figuresIn(text) {
  const t = String(text || "").replace(/https?:\/\/\S+/g, "").replace(/^\s*(?:[#>]+\s*|[-*]\s+)?\d+[.)]\s+/gm, "");
  const out = new Set();
  for (const m of t.matchAll(/(\d[\d,]*(?:\.\d+)?)(?:\s?(percent|million|billion|trillion|thousand)\b|(%)|([kmbx])\b)?/gi)) {
    const num = m[1].replace(/,/g, "").replace(/\.$/, "");
    const unit = m[3] ? "%" : m[2] ? (m[2].toLowerCase() === "percent" ? "%" : m[2][0].toLowerCase()) : (m[4] || "").toLowerCase();
    out.add(num + unit);
  }
  return out;
}

// Capitalised words in the middle of a sentence (company, product and person names). A new one in the
// revision means the AI invented a name.
function namesIn(text) {
  const names = new Set();
  for (const line of String(text || "").split("\n")) {
    if (/^\s*(#|\|)/.test(line)) continue;
    const toks = line.replace(/^\s*(?:[-*>]\s+|\d+[.)]\s+)/, "").replace(/\*\*/g, "").split(/\s+/).filter(Boolean);
    toks.forEach((tok, i) => {
      if (i === 0 || /[.!?:]["')\]]*$/.test(toks[i - 1])) return;
      const w = tok.replace(/^[("'\[]+|[.,;:!?)"'\]]+$/g, "").replace(/['\u2019]s$/, "");
      if (/^[A-Z][A-Za-z0-9&-]{2,}$/.test(w)) names.add(w.toLowerCase());
    });
  }
  return names;
}

const callboxCount = (x) => (String(x || "").match(/callbox/gi) || []).length;
// Only an instruction that names something to take out lets figures disappear. "Cut the fluff" or
// "Simplify the wording" must keep every figure.
const wantsCut = (instr) => /\b(remove|delete|cut|drop|shorten|trim|condense|merge|combine)\b[^.\n]{0,60}\b(sections?|paragraphs?|stats?|statistics?|numbers?|figures?|data|examples?|case stud(?:y|ies)|intro\w*|conclusion|parts?|lists?|tables?|quotes?|sentences?)\b/i.test(instr || "");

// Strip wrappers the model sometimes adds around the article.
export function cleanOutput(raw) {
  let s = String(raw || "").replace(/\r\n?/g, "\n").trim();
  s = s.replace(/^(here('s| is)|sure|certainly|of course|okay)\b[^\n]*\n+/i, "").trim();
  s = s.replace(/^```[a-z]*\n?/i, "").replace(/\n?```$/, "").trim();
  return s;
}

export function checkRevamp({ orig, out, instr = "", length = "same" }) {
  const failures = [];
  const o = figuresIn(orig);
  const allowed = figuresIn(instr);
  const n = figuresIn(out);
  const added = [...n].filter((x) => !o.has(x) && !allowed.has(x));
  if (added.length) failures.push({ code: "new-figures", items: added, msg: "These numbers are not in the original or the instructions, so remove or rewrite them: " + added.slice(0, 10).join(", ") });
  const lost = [...o].filter((x) => !n.has(x));
  if (lost.length && length !== "shorter" && !wantsCut(instr)) failures.push({ code: "lost-figures", items: lost, msg: "These figures from the original are missing, so put them back exactly: " + lost.slice(0, 10).join(", ") });
  const known = new Set((orig + " " + instr).toLowerCase().match(/[a-z0-9&-]+/g) || []);
  const newNames = [...namesIn(out)].filter((x) => !known.has(x));
  if (newNames.length) failures.push({ code: "new-names", items: newNames, msg: "These names are not in the original or the instructions, so remove them or use the original wording: " + newNames.slice(0, 8).join(", ") });
  const cbO = callboxCount(orig);
  const cbN = callboxCount(out);
  if (cbN > cbO && !/callbox/i.test(instr)) failures.push({ code: "callbox", msg: "Callbox is mentioned " + cbN + " times but the original mentions it " + cbO + " times. Remove the extra mentions." });
  const wo = wordCount(orig);
  const wn = wordCount(out);
  const pct = wo ? wn / wo : 1;
  const [lo, hi] = length === "shorter" ? [0.6, 0.92] : length === "longer" ? [1.08, 1.5] : instr.trim() ? [0.7, 1.4] : [0.88, 1.12];
  if (wo && (pct < lo || pct > hi)) {
    const target = length === "shorter" ? "about 80%" : length === "longer" ? "about 120%" : instr.trim() ? "between 80% and 120%" : "within 10%";
    failures.push({ code: "length", msg: "The text is " + Math.round(pct * 100) + "% of the original length (" + wn + " words vs " + wo + "). Bring it to " + target + " of the original." });
  }
  if (!out.trim()) failures.push({ code: "empty", msg: "The result is empty." });
  return { ok: failures.length === 0, failures, stats: { pct, wordsOrig: wo, wordsOut: wn, callboxOrig: cbO, callboxOut: cbN, added, lost } };
}

// Which sections differ from the original, matched by exact text.
export function changedSections(origText, outText) {
  const norm = (x) => x.replace(/\s+/g, " ").trim();
  const o = splitSections(origText);
  const n = splitSections(outText);
  const oset = new Set(o.map((s) => norm(s.text)));
  const nset = new Set(n.map((s) => norm(s.text)));
  const changed = n.filter((s) => !oset.has(norm(s.text))).map((s) => s.title);
  const removed = o.filter((s) => !nset.has(norm(s.text))).length;
  return { changed, total: n.length, removed };
}

const FILLER = /\b(in today's (?:fast-paced|digital|competitive)[^.]*|it is important to note|it'?s worth noting|game[- ]?changer|leverage|unlock|delve|seamless(?:ly)?|robust|cutting-edge|revolutioni[sz]e|in conclusion|at the end of the day|moreover|furthermore)\b/gi;
const sentencesOf = (p) => p.split(/(?<=[.!?])\s+/).filter((x) => x.trim());

// Free, local read of an article: concrete revision ideas the user can add with one click.
export function analyzeText(text) {
  const t = String(text || "");
  const words = wordCount(t);
  if (words < 60) return [];
  const paras = t.split(/\n{2,}/).map((p) => p.trim()).filter((p) => p && !/^(#|>|-|\||\d+[.)]\s)/.test(p));
  const hints = [];
  const longParas = paras.filter((p) => sentencesOf(p).length > 3).length;
  if (longParas >= 2) hints.push({ label: "Split long paragraphs", instruction: "Split paragraphs longer than three sentences into shorter ones." });
  const sents = paras.flatMap(sentencesOf);
  const avg = sents.length ? sents.reduce((a, s) => a + wordCount(s), 0) / sents.length : 0;
  if (avg > 22) hints.push({ label: "Shorten sentences", instruction: "Shorten long sentences. Aim for an average of 15 to 20 words." });
  const filler = [...new Set((t.match(FILLER) || []).map((x) => x.toLowerCase()))];
  if (filler.length >= 2) hints.push({ label: "Cut filler phrases", instruction: "Remove filler phrases such as " + filler.slice(0, 3).map((f) => '"' + f + '"').join(", ") + " and say it plainly." });
  const firstPara = paras[0] || "";
  if (firstPara && !/[?]/.test(firstPara) && !/(?<![A-Za-z])\d/.test(firstPara.split(/(?<=[.!?])\s+/)[0] || "")) hints.push({ label: "Stronger opening", instruction: "Rewrite the opening so the first sentence names the reader's problem or a concrete moment, not a general statement." });
  const tail = t.split(/\s+/).slice(-140).join(" ");
  if (!/\b(book|schedule|contact|talk to|get in touch|learn more|request|start|reach out|speak with)\b/i.test(tail)) hints.push({ label: "Add a closing call to action", instruction: "Finish with a short, specific call to action for the reader." });
  if (words > 600 && !/^(-|\|)/m.test(t)) hints.push({ label: "More scannable", instruction: "Turn one dense passage into a short list or table where it fits." });
  return hints.slice(0, 5);
}
