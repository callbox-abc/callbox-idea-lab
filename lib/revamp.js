import { REWRITE_CRAFT } from "./writingInstruction";

export const REVAMP_INSTR_MAX = 1500;
export const REVAMP_KEEP_TONE = "Keep current tone";
export const REVAMP_TONES = [REVAMP_KEEP_TONE, "Professional", "Conversational/Casual", "Informative", "Encouraging/Positive", "Witty/Humorous", "Assertive/Confident"];
export const REVAMP_LENGTHS = [
  ["same", "Keep length"],
  ["shorter", "Shorter (about 20% less)"],
  ["longer", "Longer (about 20% more)"],
];

// One-click revamp goals. Each is an instruction the user can add and edit; none asks for new facts.
export const REVAMP_GOALS = [
  { label: "Stronger intro", instruction: "Rewrite the opening so the first two sentences answer the reader's main question and make them want to keep reading." },
  { label: "More scannable", instruction: "Make it easier to scan: shorter paragraphs, clearer sub-headings, and turn dense lists inside sentences into bullet lists." },
  { label: "Simpler language", instruction: "Simplify the wording to about an 8th grade reading level. Replace jargon and long sentences with plain words, without losing meaning." },
  { label: "Stronger CTA", instruction: "Make the closing call to action clearer and more specific about the next step the reader should take." },
  { label: "Cut the fluff", instruction: "Remove filler, repetition and vague phrases. Keep every point, but say it in fewer words." },
  { label: "Add an FAQ", instruction: "Add a short FAQ section at the end with 3 to 4 questions a buyer would ask, answered only from facts already in the article." },
];

// Clean free-text instructions the same way the Rewrite Options field does.
export function cleanInstructions(s) {
  return String(s || "")
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/"{3,}/g, '"')
    .trim()
    .slice(0, REVAMP_INSTR_MAX);
}

// Build the revamp prompt. The text is revised according to the user's instructions; facts stay locked.
export function buildRevampPrompt(text, instructions, tone = REVAMP_KEEP_TONE, length = "same") {
  const instr = cleanInstructions(instructions);
  const toneLine = tone === REVAMP_KEEP_TONE ? "Keep the article's existing tone." : "Use a " + tone + " tone.";
  const lenLine =
    length === "shorter" ? "Make it roughly 20% shorter by cutting descriptive body sentences first." : length === "longer" ? "Make it roughly 20% longer by deepening explanations and concrete detail, never by padding." : "Keep the overall length within about 10% of the original.";
  const figureSource = instr ? "the original text or in the USER INSTRUCTIONS below" : "the original text";
  const factLock =
    "FACT LOCK: Do not add, remove, round or change any number, percentage, dollar amount, company name, client name or claim. Every figure in the output must already appear in " +
    figureSource +
    ". Do not add new mentions of Callbox beyond the original count. Never invent statistics, quotes or case studies. Do not add new numbers, times, dates or named people anywhere, including inside a scene or example.";
  const instrBlock = instr
    ? '\n\nUSER INSTRUCTIONS (follow these closely, even where they change structure, emphasis or the length of a section; the only things they cannot override are FACT LOCK and the ban on inventing claims. If an instruction contains a number, name or claim, you may use it exactly as written, since the user supplied it):\n"""\n' + instr + '\n"""'
    : "";
  return (
    "Revamp this Callbox blog article. " +
    toneLine +
    " " +
    lenLine +
    ' Write in the same language as the article. Keep markdown structure ("## " sections, "### " sub-points, "> " callouts, tables, numbered lists) unless the USER INSTRUCTIONS ask otherwise. ONLY return the revamped article text, no preamble and no commentary.\n\n' +
    factLock +
    "\n\n" +
    REWRITE_CRAFT +
    instrBlock +
    "\n\n" +
    text
  );
}

// ---- Section-targeted revamp ------------------------------------------------------------
export function buildSectionPrompt(target, allTitles, instructions, tone = REVAMP_KEEP_TONE, length = "same") {
  const base = buildRevampPrompt("", instructions, tone, length).replace(/\n\n$/, "");
  const outline = allTitles.map((t, i) => i + 1 + ". " + t).join("\n");
  const blocks = target.map((s, k) => "<<<SECTION " + (k + 1) + ">>>\n" + s.text).join("\n\n");
  return (
    base +
    "\n\nYou are revising ONLY some sections of a longer article. ARTICLE OUTLINE (context only, do not output it):\n" +
    outline +
    "\n\nReturn exactly " +
    target.length +
    " section" +
    (target.length === 1 ? "" : "s") +
    ", each starting with its marker line <<<SECTION n>>> exactly as given, in the same order. Keep each section's heading line unless the instructions say to change it. Do not add or drop sections.\n\n" +
    blocks
  );
}

export function parseSectioned(raw, n) {
  const parts = String(raw || "").split(/<<<SECTION\s+(\d+)>>>/);
  const out = [];
  for (let i = 1; i < parts.length; i += 2) out.push([Number(parts[i]), (parts[i + 1] || "").trim()]);
  if (out.length !== n || !out.every(([num, body], k) => num === k + 1 && body)) return null;
  return out.map(([, body]) => body);
}

// The server rejects prompts over 40,000 characters, so a repair never re-sends a long original:
// it gets the revised text plus the exact problems and the figures that are allowed.
export const PROMPT_BUDGET = 30000;
export function buildRepairPrompt(previous, failures, original, allowedFigures = []) {
  const withOriginal = previous.length + original.length < PROMPT_BUDGET - 3000;
  return (
    "Fix ONLY the problems listed below in the revised text. Keep everything else exactly as it is, keep any <<<SECTION n>>> marker lines, and return ONLY the corrected text with no commentary.\n\nPROBLEMS:\n" +
    failures.map((f) => "- " + f.msg).join("\n") +
    (withOriginal
      ? "\n\nORIGINAL TEXT (the source of truth for facts and length):\n" + original
      : "\n\nThe original is not repeated because it is long. Original length: about " + original.trim().split(/\s+/).length + " words." + (allowedFigures.length ? " The only numbers allowed are: " + allowedFigures.slice(0, 80).join(", ") + "." : "")) +
    "\n\nREVISED TEXT TO FIX:\n" +
    previous
  );
}

export function buildSuggestPrompt(text) {
  return (
    "You are a senior B2B content editor. Read this article and suggest up to 5 specific revisions that would make it clearer, more persuasive or easier to scan. Base each one on a real weakness you can see in THIS text and name the section it applies to. Do not suggest adding statistics, quotes or new claims. " +
    'Respond with ONLY a JSON array like [{"label":"2 to 4 words","instruction":"one imperative sentence"}].\n\nARTICLE:\n' +
    String(text).slice(0, 12000)
  );
}
