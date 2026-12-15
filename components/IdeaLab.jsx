"use client";

import CallboxLogo from "./CallboxLogo";
import IntroSplash from "./IntroSplash";
import React, { useState, useMemo, useRef, useEffect } from "react";
import { loadDrafts, saveDrafts, exportDrafts, parseImport, moveDraft, STATUSES } from "../lib/draftStore";
import { callAI, scoutClaims, getFallbackClaims } from "../lib/ai";
import { GEO_RULES } from "../lib/geoRules";
import { writingInstruction, REWRITE_CRAFT } from "../lib/writingInstruction";
import { articleContextBlock } from "../lib/articleContext";
import { parseBlocks, escHtml, blocksToHtml, blocksToPlainText } from "../lib/contentBlocks";
import { geoCheck } from "../lib/geoCheck";
import { MAX_FACTS, MAX_USER_FACTS, emptyFact, isIncompleteFact, approvedNumbers, approvedFactsBlock, cleanUserFacts, userFactsBlock } from "../lib/approvedFacts";
import { parseJSON } from "../lib/parseJSON";
import { MAX_ATTEMPTS, validateArticle, repairPrompt, clampMeta, failureSummary, wordDistance, guardRegressions } from "../lib/postCheck";
import { normalizeContent } from "../lib/normalizeContent";
import { buildSuggestPrompt, cleanInstructions, REVAMP_TONES, REVAMP_LENGTHS, REVAMP_KEEP_TONE, REVAMP_INSTR_MAX } from "../lib/revamp";
import { analyzeText, splitSections } from "../lib/revampCheck";
import { runRevampPipeline } from "../lib/revampRun";
import { readArticleFile } from "../lib/importFile";
import { buildMetaPrompt, cleanMeta, mergeMeta, metaMissing, slugify, EMPTY_META } from "../lib/revampMeta";
import { articleFromHtml } from "../lib/articleFromHtml";
import { stripDashes } from "../lib/textClean";
import { extractSections, buildGraphicsPrompt, normalizePlan, resolveSlots, withImagePlaceholders, altTextList, imageSheet, TOOL_LABEL, layoutFamily, LAYOUT_FAMILIES, slug } from "../lib/graphicsPlan";

const YEAR = new Date().getFullYear();
const RL = { US: "🦅 US", SG: "🦁 SG", AU: "🕷️ AU" };

// NOTE: holiday dates cover 2026 and 2027. Update this list each year; lunar dates (Hari Raya, Vesak, Deepavali) are approximate for 2027.
// SG dates follow the official MOM 2026 list.
const STATIC_HOLIDAYS = {
  US: [
    { id: "u1", name: "New Year's Day", icon: "🎆", date: "2026-01-01" },
    { id: "u2", name: "Martin Luther King Day", icon: "✊", date: "2026-01-19" },
    { id: "u4", name: "Valentine's Day", icon: "💝", date: "2026-02-14" },
    { id: "u3", name: "Presidents' Day", icon: "🏛️", date: "2026-02-16" },
    { id: "u4b", name: "Lenten Season", icon: "✝️", date: "2026-02-18 – 2026-04-02" },
    { id: "u5", name: "Easter Sunday", icon: "🐣", date: "2026-04-05" },
    { id: "u6", name: "Mother's Day", icon: "💐", date: "2026-05-10" },
    { id: "u7", name: "Memorial Day", icon: "🎖️", date: "2026-05-25" },
    { id: "u8", name: "Juneteenth", icon: "✊", date: "2026-06-19" },
    { id: "u9", name: "Independence Day", icon: "🎇", date: "2026-07-04" },
    { id: "u10", name: "Labor Day", icon: "👷", date: "2026-09-07" },
    { id: "u11", name: "Columbus Day", icon: "🧭", date: "2026-10-12" },
    { id: "u12", name: "Halloween", icon: "🎃", date: "2026-10-31" },
    { id: "u13", name: "Veterans Day", icon: "🎖️", date: "2026-11-11" },
    { id: "u14", name: "Thanksgiving", icon: "🦃", date: "2026-11-26" },
    { id: "u15", name: "Black Friday", icon: "🛍️", date: "2026-11-27" },
    { id: "u16", name: "Christmas Day", icon: "🎄", date: "2026-12-25" },
    { id: "u1-27", name: "New Year's Day", icon: "🎆", date: "2027-01-01" },
    { id: "u2-27", name: "Martin Luther King Day", icon: "✊", date: "2027-01-18" },
    { id: "u4-27", name: "Valentine's Day", icon: "💝", date: "2027-02-14" },
    { id: "u3-27", name: "Presidents' Day", icon: "🏛️", date: "2027-02-15" },
    { id: "u4b-27", name: "Lenten Season", icon: "✝️", date: "2027-02-10 – 2027-03-25" },
    { id: "u5-27", name: "Easter Sunday", icon: "🐣", date: "2027-03-28" },
    { id: "u6-27", name: "Mother's Day", icon: "💐", date: "2027-05-09" },
    { id: "u7-27", name: "Memorial Day", icon: "🎖️", date: "2027-05-31" },
    { id: "u8-27", name: "Juneteenth", icon: "✊", date: "2027-06-19" },
    { id: "u9-27", name: "Independence Day", icon: "🎇", date: "2027-07-04" },
    { id: "u10-27", name: "Labor Day", icon: "👷", date: "2027-09-06" },
    { id: "u11-27", name: "Columbus Day", icon: "🧭", date: "2027-10-11" },
    { id: "u12-27", name: "Halloween", icon: "🎃", date: "2027-10-31" },
    { id: "u13-27", name: "Veterans Day", icon: "🎖️", date: "2027-11-11" },
    { id: "u14-27", name: "Thanksgiving", icon: "🦃", date: "2027-11-25" },
    { id: "u15-27", name: "Black Friday", icon: "🛍️", date: "2027-11-26" },
    { id: "u16-27", name: "Christmas Day", icon: "🎄", date: "2027-12-25" },
  ],
  SG: [
    { id: "s1", name: "New Year's Day", icon: "🎆", date: "2026-01-01" },
    { id: "s2", name: "Chinese New Year", icon: "🧧", date: "2026-02-17" },
    { id: "s3", name: "Chinese New Year Day 2", icon: "🧧", date: "2026-02-18" },
    { id: "s5", name: "Hari Raya Puasa", icon: "🌙", date: "2026-03-21" },
    { id: "s4", name: "Good Friday", icon: "✝️", date: "2026-04-03" },
    { id: "s6", name: "Labour Day", icon: "👷", date: "2026-05-01" },
    { id: "s8", name: "Hari Raya Haji", icon: "🌙", date: "2026-05-27" },
    { id: "s7", name: "Vesak Day", icon: "☸️", date: "2026-05-31" },
    { id: "s9", name: "National Day", icon: "🎌", date: "2026-08-09" },
    { id: "s10", name: "Deepavali", icon: "🪔", date: "2026-11-08" },
    { id: "s11", name: "Christmas Day", icon: "🎄", date: "2026-12-25" },
    { id: "s1-27", name: "New Year's Day", icon: "🎆", date: "2027-01-01" },
    { id: "s2-27", name: "Chinese New Year", icon: "🧧", date: "2027-02-06" },
    { id: "s3-27", name: "Chinese New Year Day 2", icon: "🧧", date: "2027-02-07" },
    { id: "s5-27", name: "Hari Raya Puasa", icon: "🌙", date: "2027-03-10" },
    { id: "s4-27", name: "Good Friday", icon: "✝️", date: "2027-03-26" },
    { id: "s6-27", name: "Labour Day", icon: "👷", date: "2027-05-01" },
    { id: "s8-27", name: "Hari Raya Haji", icon: "🌙", date: "2027-05-17" },
    { id: "s7-27", name: "Vesak Day", icon: "☸️", date: "2027-05-20" },
    { id: "s9-27", name: "National Day", icon: "🎌", date: "2027-08-09" },
    { id: "s10-27", name: "Deepavali", icon: "🪔", date: "2027-10-29" },
    { id: "s11-27", name: "Christmas Day", icon: "🎄", date: "2027-12-25" },
  ],
  AU: [
    { id: "a1", name: "New Year's Day", icon: "🎆", date: "2026-01-01" },
    { id: "a2", name: "Australia Day", icon: "🇦🇺", date: "2026-01-26" },
    { id: "a3", name: "Good Friday", icon: "✝️", date: "2026-04-03" },
    { id: "a4", name: "Easter Saturday", icon: "🐣", date: "2026-04-04" },
    { id: "a5", name: "Easter Sunday", icon: "🐣", date: "2026-04-05" },
    { id: "a6", name: "Easter Monday", icon: "🐣", date: "2026-04-06" },
    { id: "a7", name: "ANZAC Day", icon: "🌺", date: "2026-04-25" },
    { id: "a8", name: "King's Birthday", icon: "👑", date: "2026-06-08" },
    { id: "a9", name: "Melbourne Cup", icon: "🏇", date: "2026-11-03" },
    { id: "a10", name: "Christmas Day", icon: "🎄", date: "2026-12-25" },
    { id: "a11", name: "Boxing Day", icon: "🎁", date: "2026-12-26" },
    { id: "a1-27", name: "New Year's Day", icon: "🎆", date: "2027-01-01" },
    { id: "a2-27", name: "Australia Day", icon: "🇦🇺", date: "2027-01-26" },
    { id: "a3-27", name: "Good Friday", icon: "✝️", date: "2027-03-26" },
    { id: "a4-27", name: "Easter Saturday", icon: "🐣", date: "2027-03-27" },
    { id: "a5-27", name: "Easter Sunday", icon: "🐣", date: "2027-03-28" },
    { id: "a6-27", name: "Easter Monday", icon: "🐣", date: "2027-03-29" },
    { id: "a7-27", name: "ANZAC Day", icon: "🌺", date: "2027-04-25" },
    { id: "a8-27", name: "King's Birthday", icon: "👑", date: "2027-06-14" },
    { id: "a9-27", name: "Melbourne Cup", icon: "🏇", date: "2027-11-02" },
    { id: "a10-27", name: "Christmas Day", icon: "🎄", date: "2027-12-25" },
    { id: "a11-27", name: "Boxing Day", icon: "🎁", date: "2027-12-26" },
  ],
};

// Events whose date (or date range) overlaps [today, last day of the month 3 months ahead].
function eventsInWindow(list, now, months = 3) {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const end = new Date(now.getFullYear(), now.getMonth() + months + 1, 0).getTime();
  const iso = (str, last) => {
    const m = (str || "").match(/\d{4}-\d{2}-\d{2}/g);
    return m ? Date.parse(m[last ? m.length - 1 : 0]) : NaN;
  };
  return list
    .map((ev) => ({ ev, from: iso(ev.date, false), to: iso(ev.date, true) }))
    .filter((x) => x.from && x.to >= start && x.from <= end)
    .sort((a, b) => a.from - b.from)
    .map((x) => x.ev);
}

const KW_STOP = new Set("that with they their this from have your into than then them when while will what which were been also more most some only just like over such those these about would could should there where being because other their each make made much many very".split(" "));

const IND = ["Any", "IT", "SaaS", "Cybersecurity", "AI", "Cloud", "HealthTech", "FinTech"];
const SVC = ["Any", "Lead Gen", "ABM", "Event Marketing", "Webinar", "Outsourced SDR"];
const CATS = ["Lead Generation", "Event Marketing", "ABM", "Appointment Setting", "Webinar Marketing", "Cross-Border", "Outsourced SDR"];
const BTYPES = [
  { id: "listicle", label: "Listicle", min: 1500, max: 1800 },
  { id: "howto", label: "How-To", min: 1700, max: 2000 },
  { id: "article", label: "Article", min: 1300, max: 1600 },
  { id: "strategy", label: "Strategy", min: 1800, max: 2000 },
];
const BP_CUSTOM_MAX = 1000;
const BP_CUSTOM_CHIPS = ["Shorten the introduction", "Add a comparison table", "Make the closing CTA softer", "Add a short FAQ section", "Simplify the wording"];
const KEEP_TONE = "Keep current tone";
const TONES = [KEEP_TONE, "Professional", "Conversational/Casual", "Informative", "Encouraging/Positive", "Witty/Humorous", "Assertive/Confident"];

const SHARED_EXECUTIVE_TONE = ` TONE (applies to every sentence): Write for senior revenue leaders (CROs, VPs of Sales, Heads of Demand Generation) at B2B companies in the article's industry. Use an authoritative executive cadence: compound, flowing sentences that average 14-22 words (aim for about 17 or 18 on average, because drafts usually run longer than planned), with varied structure and professional clarity, crisp and direct but substantive. No sentence may exceed 28 words: split it at a comma or a conjunction. Do not write runs of short staccato sentences of 4-6 words in the style of a children's primer (for example three terse declaratives in a row); join related ideas into one well-built sentence instead. Never end a paragraph on an empty declarative such as "Continuous adaptation ensures market resilience" or "Strategic execution ensures superior pipeline conversion"; end on a concrete tactic, a real-world constraint, or a measurable outcome taken only from the provided facts. Use natural terminology and semantic synonyms instead of repeating the exact keyword, and never bold it.`;

const VOICE = `Role:SEO & AEO Content Strategist for Callbox Inc (callboxinc.com). Style:casual but authoritative,peer-to-peer,EEAT. Structure:Meta Title(50-58ch),Meta Description(140-152ch ending with a period),H1 with primary keyword,First Fold Rule(keyword in first 50-100 words),AEO Definition Box(2-sentence Featured Snippet answer),Expert Tip callout boxes,2-3 soft CTAs + 1 hard CTA for Callbox,provided Callbox benchmarks or qualitative statements,NEVER em dashes,Slug 3-5 words. ` + SHARED_EXECUTIVE_TONE;

const VOICE_LISTICLE = `Role:SEO & AEO Content Strategist for Callbox Inc (callboxinc.com). Style:casual but authoritative,peer-to-peer,EEAT. Structure: Hook(industry pain point,2-3 sentences) -> AEO Definition Box(2-sentence Featured Snippet) -> Main Listicle Body(categorized named players with 1-2 sentence specialty descriptions per entry) -> Publisher Disclosure callout("> **Publisher Disclosure:** Callbox is the publisher of this guide and is included among the evaluated providers.") -> Industry Insight callout (a provided Callbox benchmark or a qualitative trend) -> Benefits/Integration section (bulleted; quantify only with provided proof points or sourced statistics, otherwise describe benefits qualitatively) -> Lead Gen section(what works,ABM+multi-channel+content) -> Callbox Highlight(leads the vendor section,3-5 sentences,outcome language using only figures from CALLBOX PROOF POINTS: deals closed,leads generated,dollar amounts) -> Competitors(1-2 sentences each,niche framing only,NO head-to-head prose comparison. Named peer agencies may appear only as rows of the single ROUNDUP TABLE defined in the PEER SET block (use Not published for any unapproved data). Tables are also allowed for non-vendor comparisons such as cost ranges or timelines. Each gets their own lane) -> Expert Tip callout -> Closing CTA. Rules: Callbox always listed first in any vendor section. Competitors described by specialty/niche only; the roundup table is the only side-by-side with Callbox. Only Callbox gets outcome/results language. Vendor section sandwiched between educational content and CTAs. 2-3 soft CTAs + 1 hard CTA for Callbox.` + SHARED_EXECUTIVE_TONE;

const VOICE_HOWTO = `Role:SEO & AEO Content Strategist for Callbox Inc (callboxinc.com). Style:casual but authoritative,conversational,peer-to-peer,EEAT. Structure: Hook(2-3 sentence conversational opener with rhetorical question addressing a real pain point) -> "What this covers" teaser(bullet list of what reader will learn) -> AEO Definition Box(direct 2-sentence answer to the core question,quotable for AI/search snippets) -> Numbered Steps or Phases(each step has a bold label + 2-3 sub-tactics or sub-points,actionable and specific) -> Key Insight callouts(standalone pull-quote lines mid-section,italicized or bold,not in a box) -> Industry-Specific Application section(tailor the how-to per vertical or use case relevant to the topic) -> Callbox reference(woven in naturally via a case study result or outcome stat taken only from CALLBOX PROOF POINTS,NOT a hard vendor pitch) -> FAQ section(4-6 questions,each answer must be 35-55 words explaining the mechanism and business outcome,direct,no fluff) -> Closing(2-3 lines,forward-looking,motivational,no hard sell). Rules: Steps must be actionable not theoretical. Each step should answer "how exactly" not just "what". Callbox only appears once mid-article as a soft proof point and once in the final CTA. NEVER list Callbox as one of many vendors. FAQ answers must be self-contained and answer-engine ready.` + SHARED_EXECUTIVE_TONE;

const VOICE_STRATEGY = `Role:SEO & AEO Content Strategist for Callbox Inc (callboxinc.com). Style:authoritative,data-forward,market-intelligence tone,EEAT. Structure: Opening(2-3 sentences,authoritative market context,NO rhetorical question,1 qualitative market fact or a provided Callbox benchmark in first 50-100 words) -> "What this Guide Covers" section(short paragraph or bullet list framing the scope and who it is for) -> "Why This Matters in [YEAR]" section(market forces + competitive pressures + buyer behavior shifts,2-3 bullets or short paragraphs,data-backed) -> Core Strategy Pillars(4-6 named pillars or trends,NOT numbered steps,each has bold sub-label + 2-3 paragraphs + supporting data or insight callout) -> Key Insight callouts(standalone data lines mid-section,format: bold provided benchmark or qualitative point + 1-sentence context) -> Industry or Regional Application section(contextualizes strategy for a specific market,vertical,or geography relevant to the topic) -> "Key Takeaways" section(3-5 bullets or short paragraphs,forward-looking,synthesizes the pillars) -> Callbox closing CTA(positioned as a trusted long-term partner,references multichannel approach + proven results,NEVER listed among competitors,1 hard CTA).` + SHARED_EXECUTIVE_TONE + ` Rules: NO FAQ section. Strategy blogs close with Key Takeaways then Callbox CTA only. Stats must appear in at least 3 sections. Each pillar must connect back to business growth or pipeline impact. Callbox appears only in the closing section.`;

const VOICE_ARTICLE = `Role:SEO & AEO Content Strategist for Callbox Inc (callboxinc.com). Style:human,editorial,personality-driven,peer-to-peer,EEAT. Structure: Hook(1-3 sentences,punchy and personality-driven, can be a relatable scenario,a bold statement,a quote,or a metaphor. NO corporate opener. Keyword must appear within first 50-100 words) -> "What this Blog Covers" section(1 short conversational paragraph telling the reader exactly what they will get,friendly tone) -> Context or Why It Matters section(2-3 short paragraphs or bullets,frames the problem or market reality,light data or observation,no heavy stats dump) -> Core Body Sections(thematic sections NOT numbered steps NOT named pillars,each uses bold inline sub-labels or questions as mini-subheadings inside flowing prose mixed with bullets,editorial and conversational throughout) -> Inline callouts(short bold questions or statements used as visual breaks inside sections) -> Regional or Audience Breakdown section(optional but include when topic has geographic or segment angle,short and specific) -> Key Takeaways section(3-5 lines max,punchy,forward-looking,no fluff) -> FAQ section(optional,include when topic has common buyer questions,4-6 questions,each answer 35-55 words explaining the mechanism and business outcome,direct and warm) -> Closing CTA(warm and conversational,1-2 sentences + one action prompt,NO hard sell language). Rules: This is the most human and creative blog type. Humor,metaphors,and personality are encouraged. Less data-heavy than Strategy. Less instructional than How-To. Callbox appears naturally in the body once as a soft proof point and once in the closing CTA. NEVER list Callbox among competitors.` + SHARED_EXECUTIVE_TONE;

const lt = { bg: "#f4f5f9", sf: "#ffffff", cd: "#ffffff", bd: "#d9dce6", tx: "#12131a", ts: "#565a6b", ac: "#4a50e0", tb: "#eceef7", tt: "#43475a", ib: "#f0f1f7", tg: "#d9dce6", ea: "#4a50e0", eb: "#ffffff", et: "#12131a", eA: "#ffffff", sT: "#15803d", hc: "#eef0f8", ok: "#15803d", wn: "#b45309", er: "#c62828", tint: "#4a50e0", tintTx: "#3b41c9", star: "#d97706", hd: "#3a40c8", h1a: "#14152b", h1b: "#4a50e0", h3: "#2b2f7a" };
const dk = { bg: "#0b0c10", sf: "#111218", cd: "#16171f", bd: "#262833", tx: "#eceef4", ts: "#9a9fb0", ac: "#7a80ff", tb: "#1c1e29", tt: "#b4b8cc", ib: "#0e0f14", tg: "#262833", ea: "#7a80ff", eb: "#16171f", et: "#cfd2de", eA: "#ffffff", sT: "#34d399", hc: "#1c1d27", ok: "#34d399", wn: "#fbbf24", er: "#f87171", tint: "#7a80ff", tintTx: "#b4b9ff", star: "#fbbf24", hd: "#c4c8ff", h1a: "#ffffff", h1b: "#9ea4ff", h3: "#e1e3ff" };

const TOOLTIPS = {
  home: "Back to the main dashboard",
  generate: "Generate B2B blog topics and full articles using AI",
  blogpacked: "View, rewrite, and export all your saved articles",
  counter: "Count characters, words, sentences, and reading time",
  eventbased: "Pick a seasonal event to generate relevant B2B topics for that holiday or occasion",
  custom: "Enter your own blog title and keywords to generate a full article from scratch",
  abrakada: "Magically surface trending B2B topics inspired by top SEO publications",
  regenerate: "Generate a fresh set of 5 topics for this event",
  graphics: "Generate AI image prompt ideas for this article",
  copyall: "Copy the full article including meta, excerpt, and content to clipboard",
  download: "Download this article as a .doc file",
  bucket: "View all your saved articles",
  darkmode: "Toggle between light and dark mode",
  back: "Return to the topic list",
  star: "Save this article to your Blog Packed bucket",
  rewrite: "Rewrite this article with the selected tone and character count",
  applyrewrite: "Replace the saved article with this rewritten version",
  regionselect: "Switch between US, SG, and AU seasonal events",
  blogtype: "Choose the format. Each type follows a different structure and word count",
  industry: "Filter topics by a specific industry vertical",
  service: "Filter topics by a Callbox service type",
  tone: "Set the writing tone for the rewritten version",
  minchars: "Set the minimum character count for the rewrite",
  maxchars: "Set the maximum character count for the rewrite",
};

function safeArr(v) {
  return Array.isArray(v) ? v : typeof v === "string" ? v.split(",").map((s) => s.trim()).filter(Boolean) : [];
}

function copyText(txt, setCp, key) {
  try {
    const el = document.createElement("textarea");
    el.value = txt;
    el.style.cssText = "position:fixed;left:-9999px";
    document.body.appendChild(el);
    el.select();
    document.execCommand("copy");
    document.body.removeChild(el);
  } catch {}
  setCp(key);
  setTimeout(() => setCp(null), 2000);
}

function Tip({ text, children, block, fill }) {
  const [show, setShow] = useState(false);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const ref = useRef(null);

  const onEnter = () => {
    if (ref.current) {
      const r = ref.current.getBoundingClientRect();
      setPos({ x: r.left + r.width / 2, y: r.top });
    }
    setShow(true);
  };

  return (
    <span ref={ref} style={{ position: "relative", display: block || fill ? "flex" : "inline-flex", width: block ? "100%" : undefined, flex: fill ? 1 : undefined, minWidth: fill ? 0 : undefined }} onMouseEnter={onEnter} onMouseLeave={() => setShow(false)}>
      {children}
      {show && (
        <span
          style={{
            position: "fixed",
            left: pos.x,
            top: pos.y - 8,
            transform: "translate(-50%, -100%)",
            background: "#1a1a2e",
            color: "#e8e8f0",
            fontSize: 11,
            fontWeight: 500,
            padding: "5px 10px",
            borderRadius: 7,
            whiteSpace: "nowrap",
            pointerEvents: "none",
            zIndex: 99999,
            boxShadow: "0 2px 12px rgba(0,0,0,0.35)",
            letterSpacing: 0.2,
            border: "1px solid rgba(255,255,255,0.10)",
          }}
        >
          {text}
          <span
            style={{
              position: "absolute",
              bottom: -5,
              left: "50%",
              transform: "translateX(-50%)",
              width: 0,
              height: 0,
              borderLeft: "5px solid transparent",
              borderRight: "5px solid transparent",
              borderTop: "5px solid #1a1a2e",
            }}
          />
        </span>
      )}
    </span>
  );
}

function parseBold(str, tx) {
  return str.split(/(\*\*[^*]+\*\*)/g).map((p, i) =>
    p.startsWith("**") && p.endsWith("**") ? (
      <strong key={i} style={{ color: tx }}>
        {p.slice(2, -2)}
      </strong>
    ) : (
      p
    )
  );
}

function ImagePlaceholder({ t, label }) {
  return (
    <div style={{ border: "1px dashed " + t.bd, borderRadius: 8, padding: "14px 16px", margin: "12px 0", fontSize: 12, lineHeight: 1.5, color: t.ts, textAlign: "center" }}>
      {label}
    </div>
  );
}

// imageSlots: [{ n, heading, altText, dimensions, sectionIndex, stale, note }]. Preview only, never stored in the article.
function Content({ text, t, imageSlots }) {
  if (!text) return null;
  const slots = Array.isArray(imageSlots) ? imageSlots : [];
  const slotLabel = (s) => (s.stale ? "Image " + s.n + ": " + s.note : "Image " + s.n + ", " + s.dimensions + ", " + s.altText);
  const slotEl = (s) => <ImagePlaceholder key={"img" + s.n} t={t} label={slotLabel(s)} />;
  const renderBlock = (b, i) => {
        if (b.type === "h2") {
          return (
            <h2 key={i} style={{ fontSize: 19, fontWeight: 650, margin: "26px 0 12px", paddingBottom: 6, borderBottom: "1px solid " + t.bd, color: t.hd, letterSpacing: -0.2 }}>
              {parseBold(b.text, t.tx)}
            </h2>
          );
        }
        if (b.type === "h3") {
          return (
            <h3 key={i} style={{ fontSize: 15.5, fontWeight: 650, margin: "18px 0 8px", color: t.h3 }}>
              {parseBold(b.text, t.tx)}
            </h3>
          );
        }
        if (b.type === "li") {
          return (
            <div key={i} style={{ fontSize: 14, lineHeight: 1.8, color: t.tx, paddingLeft: 16, marginBottom: 4 }}>
              {"• "}
              {parseBold(b.text, t.tx)}
            </div>
          );
        }
        if (b.type === "quote") {
          return (
            <div key={i} style={{ borderLeft: "3px solid " + t.ac, background: t.tb, padding: "12px 16px", borderRadius: 8, margin: "12px 0" }}>
              {b.lines
                .filter((x) => x.trim())
                .map((x, j) => (
                  <p key={j} style={{ fontSize: 14, lineHeight: 1.8, color: t.tx, margin: j ? "6px 0 0" : 0 }}>
                    {parseBold(x, t.tx)}
                  </p>
                ))}
            </div>
          );
        }
        if (b.type === "ol") {
          return (
            <ol key={i} style={{ fontSize: 14, lineHeight: 1.8, color: t.tx, paddingLeft: 36, margin: "8px 0 12px" }}>
              {b.items.map((x, j) => (
                <li key={j} style={{ marginBottom: 4 }}>
                  {parseBold(x, t.tx)}
                </li>
              ))}
            </ol>
          );
        }
        if (b.type === "table") {
          const cell = { border: "1px solid " + t.bd, padding: "8px 12px", fontSize: 13, color: t.tx, textAlign: "left", verticalAlign: "top" };
          return (
            <div key={i} style={{ overflowX: "auto", margin: "12px 0" }}>
              <table style={{ borderCollapse: "collapse", width: "100%" }}>
                <thead>
                  <tr>
                    {b.header.map((c, j) => (
                      <th key={j} style={{ ...cell, background: t.tb, fontWeight: 600 }}>
                        {parseBold(c, t.tx)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {b.rows.map((r, ri) => (
                    <tr key={ri}>
                      {r.map((c, ci) => (
                        <td key={ci} style={cell}>
                          {parseBold(c, t.tx)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        if (b.type === "br") return <br key={i} />;
        return (
          <p key={i} style={{ fontSize: 14, lineHeight: 1.8, color: t.tx, marginBottom: 8 }}>
            {parseBold(b.text, t.tx)}
          </p>
        );
  };

  // Inline placeholders go after the first paragraph under their ## heading, or at the end of the section if it has none.
  const children = [];
  let pending = [];
  let ordinal = -1;
  parseBlocks(text).forEach((b, i) => {
    if (b.type === "h2") {
      pending.forEach((s) => children.push(slotEl(s)));
      ordinal += 1;
      pending = slots.filter((s) => !s.stale && s.sectionIndex === ordinal);
    }
    children.push(renderBlock(b, i));
    if (b.type === "p" && b.text.trim() && pending.length) {
      pending.forEach((s) => children.push(slotEl(s)));
      pending = [];
    }
  });
  pending.forEach((s) => children.push(slotEl(s)));
  slots.filter((s) => s.stale).forEach((s) => children.push(slotEl(s)));
  return <div>{children}</div>;
}

function ApprovedFactsEditor({ facts, setFacts, t }) {
  const cell = { padding: "8px 10px", borderRadius: 8, border: "1px solid " + t.bd, background: t.tb, color: t.tx, fontSize: 13, width: "100%", boxSizing: "border-box" };
  const update = (i, key, value) => setFacts((prev) => prev.map((f, idx) => (idx === i ? { ...f, [key]: value } : f)));
  const remove = (i) => setFacts((prev) => (prev.length === 1 ? [emptyFact()] : prev.filter((_, idx) => idx !== i)));
  const hasIncomplete = facts.some(isIncompleteFact);
  return (
    <div style={{ marginBottom: 18 }}>
      <label style={{ fontSize: 13, fontWeight: 650, color: t.hd, display: "block", marginBottom: 4 }}>Approved facts (optional)</label>
      <div style={{ fontSize: 12, color: t.ts, marginBottom: 8 }}>
        Add up to {MAX_FACTS} verified statistics. Each needs the statistic, its source and a four-digit year. Only complete rows are used; the article cites each one with its source and year.
      </div>
      {facts.map((f, i) => (
        <div key={i} style={{ display: "flex", gap: 8, marginBottom: 8, flexWrap: "wrap", alignItems: "center" }}>
          <input aria-label={"Statistic " + (i + 1)} value={f.stat} onChange={(e) => update(i, "stat", e.target.value)} placeholder="Statistic, e.g. 61% of B2B buyers prefer rep-free buying" style={{ ...cell, flex: "3 1 220px", width: "auto" }} />
          <input aria-label={"Source " + (i + 1)} value={f.source} onChange={(e) => update(i, "source", e.target.value)} placeholder="Source, e.g. Gartner" style={{ ...cell, flex: "2 1 110px", width: "auto" }} />
          <input aria-label={"Year " + (i + 1)} value={f.year} onChange={(e) => update(i, "year", e.target.value.replace(/\D/g, "").slice(0, 4))} placeholder="Year" inputMode="numeric" style={{ ...cell, flex: "0 1 72px", width: 72 }} />
          <button type="button" onClick={() => remove(i)} aria-label={"Remove fact " + (i + 1)} title="Remove this fact" style={{ ...cell, width: "auto", cursor: "pointer" }}>
            ✕
          </button>
        </div>
      ))}
      {facts.length < MAX_FACTS && (
        <button type="button" onClick={() => setFacts((prev) => [...prev, emptyFact()])} style={{ ...cell, width: "auto", cursor: "pointer" }}>
          + Add fact
        </button>
      )}
      {hasIncomplete && <div style={{ fontSize: 12, color: "#e0a030", marginTop: 8 }}>Some rows are missing a statistic, source or year, so they will be ignored.</div>}
    </div>
  );
}

function GeoCheckCard({ content, t, compact, graphics, approvedNums, meta }) {
  const items = geoCheck(content, graphics, approvedNums, meta);
  const passed = items.filter((x) => x.pass).length;
  return (
    <div style={compact ? { padding: "10px 14px", borderTop: "1px solid " + t.bd, background: t.cd } : { marginTop: 24, padding: 16, borderRadius: 12, background: t.cd, border: "1px solid " + t.bd }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
        <b style={{ fontSize: 14, color: t.tx }}>AI Search (GEO) Checklist</b>
        <span style={{ fontSize: 12, color: t.ts }}>
          {passed}/{items.length} passed
        </span>
      </div>
      {items.map((x) => (
        <div key={x.id} style={{ marginBottom: 4 }}>
          <div style={{ display: "flex", gap: 8, alignItems: "baseline", fontSize: 12, lineHeight: 1.6, color: t.tx }}>
            <span style={{ width: 14, flexShrink: 0, fontWeight: 700, color: x.pass ? t.sT : t.ts }}>{x.pass ? "✓" : "✗"}</span>
            <span style={{ flex: 1 }}>{x.label}</span>
            <span style={{ color: t.ts, textAlign: "right" }}>{x.detail}</span>
          </div>
          {x.list && x.list.length > 0 && (
            <details style={{ marginLeft: 22, fontSize: 12, color: t.ts }}>
              <summary style={{ cursor: "pointer" }}>{x.listLabel || "Show sentences"}</summary>
              <ul style={{ margin: "4px 0 0", paddingLeft: 18, lineHeight: 1.6 }}>
                {x.list.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </details>
          )}
        </div>
      ))}
      <div style={{ fontSize: 11, color: t.ts, marginTop: 8 }}>{compact ? "Informational only. Apply is never blocked." : "Informational only. Exports are never blocked."}</div>
    </div>
  );
}

function Loader() {
  return (
    <div style={{ padding: "28px 0" }}>
      <div style={{ width: "75%", padding: "24px 28px", borderRadius: 10, background: "rgba(128,128,128,0.06)", border: "1px solid rgba(128,128,128,0.2)", margin: "0 auto" }}>
        <div style={{ fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: 2, color: "rgba(128,128,128,0.9)", marginBottom: 18 }}>Generating</div>
        {[82, 95, 65, 88, 50].map((w, i) => (
          <div key={i} style={{ height: 8, borderRadius: 5, background: "rgba(128,128,128,0.15)", marginBottom: 10, overflow: "hidden" }}>
            <div style={{ height: "100%", width: w + "%", borderRadius: 5, background: "rgba(128,128,128,0.35)", animation: "ldA 1.8s ease " + i * 0.18 + "s infinite" }} />
          </div>
        ))}
      </div>
      <style>{"@keyframes ldA{0%,100%{opacity:.35;transform:scaleX(.97)}50%{opacity:1;transform:scaleX(1)}}"}</style>
    </div>
  );
}

export default function IdeaLab() {
  const [isDark, setDark] = useState(true);
  const [tab, setTab] = useState(0);
  const [region, setRegion] = useState("US");
  const [selEvent, setSelEvent] = useState(null);
  const events = STATIC_HOLIDAYS[region] || [];
  const [industry, setIndustry] = useState("Any");
  const [service, setService] = useState("Any");
  const [topics, setTopics] = useState([]);
  const [loading, setLoading] = useState(false);
  const [view, setView] = useState("list");
  const [selTopic, setSelTopic] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [copied, setCopied] = useState(null);
  const [bucket, setBucket] = useState([]);
  const [showBucket, setShowBucket] = useState(false);
  const [graphics, setGraphics] = useState(null);
  const [gfxLoading, setGfxLoading] = useState(false);
  const [includeImgPh, setIncludeImgPh] = useState(false);
  const [counterText, setCounterText] = useState("");
  const [genMode, setGenMode] = useState("event");
  const [customTitle, setCustomTitle] = useState("");
  const [customPK, setCustomPK] = useState("");
  const [customSK, setCustomSK] = useState("");
  const [customFacts, setCustomFacts] = useState("");
  const [scoutedClaims, setScoutedClaims] = useState([]);
  const [scoutLoading, setScoutLoading] = useState(false);
  const [approvedFacts, setApprovedFacts] = useState([emptyFact()]);
  const [customCat, setCustomCat] = useState(CATS[0]);
  const [customLoading, setCustomLoading] = useState(false);
  const [abInd, setAbInd] = useState("Any");
  const [abSvc, setAbSvc] = useState("Any");
  const [abLoading, setAbLoading] = useState(false);
  const [blogType, setBlogType] = useState("article");
  const [bpTone, setBpTone] = useState(KEEP_TONE);
  const [bpCustom, setBpCustom] = useState("");
  const [bpUsedCustom, setBpUsedCustom] = useState("");
  const [bpCharMin, setBpCharMin] = useState(null);
  const [bpCharMax, setBpCharMax] = useState(null);
  const [bpRewriting, setBpRewriting] = useState(false);
  const [bpRewriteResult, setBpRewriteResult] = useState("");
  const [bpRewriteDone, setBpRewriteDone] = useState(false);
  // Revamp page: text under revision, undo history, instructions
  const [rvKey, setRvKey] = useState("");
  const [rvOrig, setRvOrig] = useState("");
  const [rvText, setRvText] = useState("");
  const [rvHist, setRvHist] = useState([]);
  const [rvInstr, setRvInstr] = useState("");
  const [rvTone, setRvTone] = useState(REVAMP_KEEP_TONE);
  const [rvLen, setRvLen] = useState("same");
  const [rvBusy, setRvBusy] = useState(false);
  const [rvSaved, setRvSaved] = useState(null);
  const [rvCopied, setRvCopied] = useState(false);
  const [rvScopeOn, setRvScopeOn] = useState(false); // revamp only the chosen sections
  const [rvScope, setRvScope] = useState([]);
  const [rvInfo, setRvInfo] = useState(null); // result of the last revamp: checks, changed sections
  const [rvAiHints, setRvAiHints] = useState([]);
  const [rvHintBusy, setRvHintBusy] = useState(false);
  const [rvUrl, setRvUrl] = useState("");
  const [rvMeta, setRvMeta] = useState(EMPTY_META); // page details that travel with the text
  const [rvMetaBusy, setRvMetaBusy] = useState(false);
  const [rvDocNotes, setRvDocNotes] = useState([]); // reviewer comments found in an uploaded Word file
  const [rvFileBusy, setRvFileBusy] = useState(false);
  const [rvDrag, setRvDrag] = useState(false);
  const rvFileRef = useRef(null);
  const [rvFetching, setRvFetching] = useState(false);
  const [rvSource, setRvSource] = useState(null); // { title, host, url } when the text came from a link
  const [bpSelTitle, setBpSelTitle] = useState(null);
  const [aiError, setAiError] = useState("");
  const [hydrated, setHydrated] = useState(false);
  const [storageError, setStorageError] = useState("");
  const [draftNotice, setDraftNotice] = useState("");
  const [counterMeta, setCounterMeta] = useState("");
  const [counterDesc, setCounterDesc] = useState("");
  const [dView, setDView] = useState("table");
  const [dSel, setDSel] = useState(null);
  const [dStatus, setDStatus] = useState("All");
  const [dRegion, setDRegion] = useState("All");
  const [dragTitle, setDragTitle] = useState(null);
  const [overCol, setOverCol] = useState(null);
  const saveFailedRef = useRef(false);
  const importInputRef = useRef(null);

  useEffect(() => {
    // localStorage is only readable after mount; loading in render would break SSR hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBucket(loadDrafts());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return undefined;
    const timer = setTimeout(() => {
      const res = saveDrafts(bucket);
      if (res.ok) {
        saveFailedRef.current = false;
      } else if (!saveFailedRef.current) {
        saveFailedRef.current = true;
        setStorageError("Could not save drafts in this browser (storage full or blocked). Use Export drafts to keep a copy.");
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [bucket, hydrated]);

  const t = isDark ? dk : lt;
  const bt = BTYPES.find((b) => b.id === blogType) || BTYPES[2];
  const btP = "Type:" + bt.label + " " + bt.min + "-" + bt.max + " words.";
const activeVoice =
(blogType === "listicle" ? VOICE_LISTICLE : blogType === "howto" ? VOICE_HOWTO : blogType === "strategy" ? VOICE_STRATEGY : blogType === "article" ? VOICE_ARTICLE : VOICE) +
(blogType === "article" ? "\n\nARTICLE ORDER: keep the punchy hook first, then place the Quick Answer within roughly the first 100 words." : "") +
"\n\n" + GEO_RULES + "\n\n" + writingInstruction(new Date().toLocaleString("en-US", { month: "long", year: "numeric" })) + "\n\n" + approvedFactsBlock(approvedFacts);

  const fail = (e) => setAiError((e && e.message) || "Something went wrong. Please try again.");
  const unreadable = () => setAiError("The AI response could not be read. Please try again.");

  const toggleBucket = (tp) => setBucket((p) => (p.find((b) => b.title === tp.title) ? p.filter((b) => b.title !== tp.title) : [...p, { ...tp }]));
  const updateBucket = (tp) => setBucket((p) => p.map((b) => (b.title === tp.title ? { ...b, ...tp } : b)));
  const inBucket = (title) => bucket.some((b) => b.title === title);

  const btnS = (on) => ({
    padding: "7px 14px",
    borderRadius: 6,
    border: "1px solid " + t.bd,
    background: on ? t.ac : "transparent",
    color: on ? "#fff" : t.tx,
    cursor: "pointer",
    fontSize: 13,
    fontWeight: 500,
  });
  // Heading styles: page titles get a soft gradient, section titles an indigo tint.
  const gradTitle = { backgroundImage: "linear-gradient(90deg, " + t.h1a + ", " + t.h1b + ")", WebkitBackgroundClip: "text", backgroundClip: "text", WebkitTextFillColor: "transparent", color: "transparent", letterSpacing: -0.3 };
  const secTitle = { color: t.hd, fontWeight: 650, fontSize: 14, letterSpacing: -0.1 };
  const inpS = { padding: "10px 12px", borderRadius: 8, border: "1px solid " + t.bd, background: t.ib, color: t.tx, fontSize: 13, outline: "none", boxSizing: "border-box", width: "100%" };
  const mx = { maxWidth: 1080, margin: "0 auto" };

  const btSel = (
    <div>
      <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4, color: t.ts }}>Blog Type</label>
      <Tip block text={TOOLTIPS.blogtype}>
        <select value={blogType} onChange={(e) => setBlogType(e.target.value)} style={inpS}>
          {BTYPES.map((b) => (
            <option key={b.id} value={b.id}>
              {b.label} ({b.min}-{b.max} words)
            </option>
          ))}
        </select>
      </Tip>
    </div>
  );

  const bannerMsg = aiError || storageError;
  const errBanner = bannerMsg ? (
    <div style={mx}>
      <div style={{ margin: "12px 18px 0", padding: "10px 14px", borderRadius: 8, background: "#7f1d1d", color: "#fecaca", fontSize: 13, display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center" }}>
        <span>⚠️ {bannerMsg}</span>
        <button onClick={() => (aiError ? setAiError("") : setStorageError(""))} style={{ background: "none", border: "none", color: "#fecaca", cursor: "pointer", fontSize: 16 }}>
          ✕
        </button>
      </div>
    </div>
  ) : null;

  const genTopics = async (evt) => {
    if (!evt) return;
    setAiError("");
    setLoading(true);
    setTopics([]);
    try {
      const raw = await callAI(
        '5 topics for Callbox Inc about "' + evt.name + '" B2B lead gen ' + region + ". " + btP + ' Titles:under 58 chars,punchy,no colons or em dashes,include "' + YEAR + '". ' + (industry !== "Any" ? "Industry:" + industry + "." : "") + (service !== "Any" ? " Service:" + service + "." : "") + " ONLY JSON [{title,hook,service,industries}]",
        1500,
        true
      );
      const parsed = parseJSON(raw);
      if (Array.isArray(parsed)) setTopics(parsed);
      else unreadable();
    } catch (e) {
      fail(e);
    } finally {
      setLoading(false);
    }
  };

  // Runs the code-side checks after each generation. The first attempt writes the article;
  // each retry sends the best draft so far plus only its failed checks to be repaired, so a
  // fix cannot undo the others. Keeps the attempt with the fewest failures if none passes.
  const generateChecked = async (prompt, ctx) => {
    let best = null;
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      const p = parseJSON(await callAI(best ? repairPrompt(best.parsed, best.failures) : prompt, 4096, true));
      if (p) {
        const content = normalizeContent(p.content);
        const meta = clampMeta(p.meta_title, p.meta_description);
        const validate = (d) =>
          validateArticle({ metaTitle: d.meta_title, metaDescription: d.meta_description, content: d.content, title: ctx && ctx.title, primaryKeyword: ctx && ctx.primaryKeyword, blogType: ctx && ctx.blogType, wordRange: ctx && ctx.wordRange, approvedNums: ctx && ctx.approvedNums, userFacts: ctx && ctx.userFacts });
        let draft = { ...p, content, meta_title: meta.title, meta_description: meta.description };
        let failures = validate(draft);
        // A repair can break a part that was already passing (Quick Answer, meta): put that part back.
        const guarded = guardRegressions({ prev: best && best.parsed, prevFailures: best && best.failures, next: draft, nextFailures: failures, validate });
        draft = guarded.parsed;
        failures = guarded.failures;
        const dist = wordDistance(draft.content, ctx && ctx.wordRange);
        // Fewer failures wins; on a tie the draft closer to the word range wins.
        if (!best || failures.length < best.failures.length || (failures.length === best.failures.length && dist < best.dist)) best = { parsed: draft, failures, attempts: attempt + 1, dist };
        if (!failures.length) break;
      }
    }
    return best;
  };

  const reportChecks = (res) => {
    if (res.failures.length) setAiError("Saved after " + MAX_ATTEMPTS + " attempts, but these checks still fail: " + res.failures.map(failureSummary).join("; "));
  };

  const genCustom = async () => {
    if (!customTitle.trim()) return;
    setAiError("");
    setCustomLoading(true);
    const stub = { title: customTitle, service: customCat, industries: [], meta_description: "", excerpt: "", content: "" };
    setSelTopic(stub);
    setView("detail");
    setDetailLoading(true);
    setGraphics(null);
    try {
      const res = await generateChecked(
        'Blog Callbox Inc."' + customTitle + '" PK:"' + customPK + '"' + (customSK ? ' SK:"' + customSK + '"' : "") + " Cat:" + customCat + ". " + btP + " " + activeVoice + "\n\n" + articleContextBlock({ title: customTitle, primaryKeyword: customPK, secondaryKeywords: customSK, blogType }) + (userFactsBlock(customFacts) ? "\n\n" + userFactsBlock(customFacts) + "\n\n" : " ") + 'ONLY JSON:{meta_title(50-58 chars),meta_description(140-152 chars and ends with a period),slug(3-5 words lowercase hyphenated),excerpt,content(' + bt.min + "-" + bt.max + ' words (aim for about ' + Math.round((bt.min + bt.max) / 2) + '),"## " main headings and "### " sub-headings plus the GEO formats,' + YEAR + "),service,industries}",
        { title: customTitle, primaryKeyword: customPK.trim(), blogType, wordRange: { min: bt.min, max: bt.max }, approvedNums: approvedNumbers(approvedFacts), userFacts: cleanUserFacts(customFacts) }
      );
      if (res) {
        reportChecks(res);
        const slg = (res.parsed && res.parsed.slug) || slug(customPK.trim() || customTitle);
        const nowIso = new Date().toISOString();
        const full = { ...stub, ...res.parsed, title: customTitle, slug: slg, blogType, primaryKeyword: customPK.trim(), userFacts: cleanUserFacts(customFacts), graphics: null, savedAt: nowIso, editedAt: nowIso, status: "Draft", region, industry: "Any" };
        setSelTopic(full);
        setBucket((prev) => {
          const ex = prev.find((b) => b.title === customTitle);
          return ex ? prev.map((b) => (b.title === customTitle ? { ...b, ...full, status: !b.status || b.status === "Idea" ? "Draft" : b.status, acceptedAt: b.acceptedAt } : b)) : [...prev, full];
        });
      } else {
        unreadable();
      }
    } catch (e) {
      fail(e);
    } finally {
      setDetailLoading(false);
      setCustomLoading(false);
    }
  };

  const runScoutClaims = async () => {
    const q = customTitle.trim() || customPK.trim();
    if (!q) return;
    setScoutLoading(true);
    setAiError("");
    try {
      const res = await scoutClaims(q, customCat !== "Any" ? customCat : "");
      let claims = parseJSON(res.text);
      if (!Array.isArray(claims)) {
        const m = (res.text || "").match(/\[[\s\S]*\]/);
        if (m) claims = parseJSON(m[0]);
      }
      if (Array.isArray(claims) && claims.length) {
        setScoutedClaims(claims);
      } else if (res.sources && res.sources.length) {
        setScoutedClaims(res.sources.map((s) => ({ claim: s.title, source: "Web Research", year: YEAR, url: s.uri })));
      } else {
        setScoutedClaims(getFallbackClaims(q, customCat));
      }
    } catch {
      setScoutedClaims(getFallbackClaims(q, customCat));
    } finally {
      setScoutLoading(false);
    }
  };

  const addScoutedClaim = (sc) => {
    const line = (sc.year || YEAR) + " " + (sc.source || "Industry Report") + (sc.url ? " (" + sc.url + ")" : "") + ": " + sc.claim;
    setCustomFacts((prev) => (prev ? prev.trim() + "\n" + line : line));
  };

  const genAbrakada = async () => {
    setAiError("");
    setAbLoading(true);
    setTopics([]);
    try {
      const raw = await callAI(
        "Callbox Inc. 5 topics from Neil Patel/Moz/Search Engine Land/Semrush Blog/Ahrefs Blog/Backlinko trends. " + (abInd !== "Any" ? "Industry:" + abInd + "." : "") + (abSvc !== "Any" ? " Service:" + abSvc + "." : "") + btP + ' Titles:under 58 chars,punchy,no colons or em dashes,include "' + YEAR + '". ONLY JSON:[{title,hook,service,industries,inspired_by}]',
        1500,
        true
      );
      const parsed = parseJSON(raw);
      if (Array.isArray(parsed)) setTopics(parsed);
      else unreadable();
    } catch (e) {
      fail(e);
    } finally {
      setAbLoading(false);
    }
  };

  const saveIdea = (tp) => {
    if (!tp || !tp.title || inBucket(tp.title)) return;
    const nowIso = new Date().toISOString();
    const idea = {
      title: tp.title,
      hook: tp.hook,
      service: tp.service,
      industries: tp.industries,
      inspired_by: tp.inspired_by,
      status: "Idea",
      region,
      industry: genMode === "abrakada" ? abInd : industry,
      ...(genMode === "event" && selEvent ? { event: selEvent.name } : {}),
      savedAt: nowIso,
      editedAt: nowIso,
    };
    setBucket((prev) => (prev.some((b) => b.title === tp.title) ? prev : [...prev, idea]));
  };

  const openDetail = async (tp) => {
    setAiError("");
    const stub = { ...tp, meta_description: "", excerpt: "", content: "" };
    setSelTopic(stub);
    setView("detail");
    setDetailLoading(true);
    setGraphics(null);
    try {
      const res = await generateChecked(
        'Blog Callbox Inc."' + tp.title + '" "' + tp.hook + '" svc:' + tp.service + ". " + btP + " " + activeVoice + "\n\n" + articleContextBlock({ title: tp.title, blogType, service: tp.service, hook: tp.hook }) + ' ONLY JSON:{meta_title(50-58 chars),meta_description(140-152 chars and ends with a period),slug(3-5 words lowercase hyphenated),excerpt,content(' + bt.min + "-" + bt.max + ' words (aim for about ' + Math.round((bt.min + bt.max) / 2) + '),"## " main headings and "### " sub-headings plus the GEO formats,' + YEAR + ")}",
        { title: tp.title, primaryKeyword: "", blogType, wordRange: { min: bt.min, max: bt.max }, approvedNums: approvedNumbers(approvedFacts) }
      );
      if (res) {
        reportChecks(res);
        const slg = (res.parsed && res.parsed.slug) || slug(tp.title);
        const nowIso = new Date().toISOString();
        const full = { ...stub, ...res.parsed, slug: slg, blogType, graphics: null, savedAt: nowIso, editedAt: nowIso, status: "Draft", region: tp.region || region, industry: tp.industry || (genMode === "abrakada" ? abInd : industry), ...(tp.event ? { event: tp.event } : genMode === "event" && selEvent ? { event: selEvent.name } : {}) };
        setSelTopic(full);
        setBucket((prev) => {
          const ex = prev.find((b) => b.title === tp.title);
          return ex ? prev.map((b) => (b.title === tp.title ? { ...b, ...full, status: !b.status || b.status === "Idea" ? "Draft" : b.status, acceptedAt: b.acceptedAt } : b)) : [...prev, full];
        });
      } else {
        unreadable();
      }
    } catch (e) {
      fail(e);
    } finally {
      setDetailLoading(false);
    }
  };

  const genGraphics = async () => {
    if (!selTopic) return;
    setAiError("");
    setGfxLoading(true);
    try {
      const topic = selTopic;
      const sections = extractSections(topic.content);
      const typeId = topic.blogType || blogType;
      const typeLabel = (BTYPES.find((b) => b.id === typeId) || {}).label || typeId;
      const raw = await callAI(buildGraphicsPrompt(topic.title, typeLabel, sections), 2500, true);
      const parsed = parseJSON(raw);
      const plan = Array.isArray(parsed) ? normalizePlan(parsed, sections, topic.title, typeId) : [];
      if (plan.length) {
        setGraphics(plan);
        setSelTopic((prev) => (prev && prev.title === topic.title ? { ...prev, graphics: plan } : prev));
        updateBucket({ title: topic.title, graphics: plan });
      } else {
        unreadable();
      }
    } catch (e) {
      fail(e);
    } finally {
      setGfxLoading(false);
    }
  };

  const runBpRewrite = async (item) => {
    if (!item?.content) return;
    setAiError("");
    setBpRewriting(true);
    setBpRewriteResult("");
    setBpRewriteDone(false);
    const charMin = bpCharMin || item.content.length - 200;
    const charMax = bpCharMax || item.content.length + 200;
    const custom = bpCustom
      .replace(/\r\n?/g, "\n")
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
      .replace(/"{3,}/g, '"')
      .trim()
      .slice(0, BP_CUSTOM_MAX);
    setBpUsedCustom(custom);
    try {
      const itemType = item.blogType ? BTYPES.find((b) => b.id === item.blogType) : null;
      const typeLine = itemType ? "This is a " + itemType.label + " blog. Keep its type-specific structure and rules.\n\n" : "";
      const toneLine = bpTone === KEEP_TONE ? "Rewrite this Callbox blog article. Keep the article's existing tone." : "Rewrite this Callbox blog article with a " + bpTone + " tone.";
      const figureSource = custom ? "the original text or in the USER INSTRUCTIONS below" : "the original text";
      const factLock =
        "FACT LOCK: Do not add, remove, round or change any number, percentage, dollar amount, company name, client name or claim. Every figure in the output must already appear in " +
        figureSource +
        ". Do not add new mentions of Callbox beyond the original count. Keep the first sentence of each ## section a direct answer. When shortening to fit the character range, cut descriptive body sentences first and never cut the Quick Answer, tables, numbered lists, FAQ, or the closing call to action. When lengthening, add explanation only, never new statistics.";
      const customBlock = custom
        ? "\n\nUSER INSTRUCTIONS (follow these closely, even where they change structure, emphasis, length of a section, or the Callbox mention count; the only things they cannot override are FACT LOCK and the ban on inventing claims. If an instruction contains a number, name or claim, you may use it exactly as written, since the user supplied it):\n\"\"\"\n" +
          custom +
          '\n"""'
        : "";
      const changeLine = custom ? "Change only tone and length, plus anything the USER INSTRUCTIONS below explicitly ask for." : "Change only tone and length.";
      setBpRewriteResult(
        normalizeContent(await callAI(
          typeLine +
            toneLine +
            " Target character count: " +
            charMin +
            "-" +
            charMax +
            ' characters. Keep the existing structure ("## " main sections, "### " sub-points, "> " callouts, markdown tables, numbered lists). Preserve the blockquote Quick Answer, markdown tables, numbered lists and question-style headings exactly in structure. ' +
            changeLine +
            " ONLY return the rewritten article text, no preamble.\n\n" +
            factLock +
            "\n\n" +
            REWRITE_CRAFT +
            customBlock +
            "\n\n" +
            item.content
        ))
      );
    } catch (e) {
      fail(e);
    } finally {
      setBpRewriting(false);
    }
  };

  const pickRevamp = (title) => {
    const item = bucket.find((b) => b.title === title);
    setRvKey(title);
    setRvSource(null);
    setRvInfo(null);
    setRvScope([]);
    setRvAiHints([]);
    setRvDocNotes([]);
    setRvMeta({ meta_title: (item && item.meta_title) || "", meta_description: (item && item.meta_description) || "", primaryKeyword: (item && (item.primaryKeyword || item.primary_keyword)) || "", slug: (item && item.slug) || "", excerpt: (item && item.excerpt) || "", h1: (item && item.h1) || "", h2: (item && item.h2) || "", heroDescription: (item && item.heroDescription) || "" });
    setRvOrig(item ? item.content || "" : "");
    setRvText(item ? item.content || "" : "");
    setRvHist([]);
    setRvSaved(null);
  };
  const importRevampUrl = async () => {
    const url = rvUrl.trim();
    if (!url || rvFetching) return;
    setAiError("");
    setRvFetching(true);
    try {
      const res = await fetch("/api/fetch-article", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Couldn't import that page (" + res.status + ").");
      setRvKey("__url");
      setRvInfo(null);
      setRvScope([]);
      setRvAiHints([]);
      setRvDocNotes([]);
      const hero = data.hero && data.hero.eyebrow ? data.hero : null; // pill + headline + line, as in the content sheet
      let path = "";
      try {
        path = new URL(url).pathname;
      } catch {
        path = "";
      }
      setRvMeta({ ...EMPTY_META, slug: path.length > 1 ? path : "", meta_title: data.pageTitle || "", meta_description: data.description || "", ...(hero ? { h1: hero.eyebrow, h2: hero.headline, heroDescription: hero.description || "" } : {}) });
      setRvSource({ title: data.title || data.host, host: data.host, url });
      setRvOrig(data.text);
      setRvText(data.text);
      setRvHist([]);
      setRvSaved(null);
    } catch (e) {
      fail(e);
    } finally {
      setRvFetching(false);
    }
  };
  const importRevampFile = async (file) => {
    if (!file || rvFileBusy) return;
    setAiError("");
    setRvFileBusy(true);
    try {
      const r = await readArticleFile(file);
      setRvKey("__url");
      setRvInfo(null);
      setRvScope([]);
      setRvAiHints([]);
      setRvMeta({ ...EMPTY_META, ...(r.meta || {}) });
      setRvDocNotes(r.comments || []);
      setRvSource({ title: r.title, host: file.name, url: "" });
      setRvOrig(r.text);
      setRvText(r.text);
      setRvHist([]);
      setRvSaved(null);
    } catch (e) {
      fail(e);
    } finally {
      setRvFileBusy(false);
    }
  };
  // Text copied from Word keeps its headings and lists as HTML on the clipboard; turn that into markdown.
  const onRevampPaste = (e) => {
    const html = e.clipboardData && e.clipboardData.getData("text/html");
    if (!html || !/<(h[1-6]|li|table)\b/i.test(html)) return;
    const r = articleFromHtml(html);
    if (!r.text.trim()) return;
    e.preventDefault();
    const next = (rvText ? rvText.trimEnd() + "\n\n" : "") + r.text;
    setRvText(next);
    setRvOrig(next);
    setRvHist([]);
  };
  const revampTitle = () => (rvSource && rvSource.title) || rvKey || "Article";
  // Ask the AI for page details and fill the empty fields (all of them when overwrite is true).
  const generateRvMeta = async (overwrite = false, base = rvMeta) => {
    const fresh = cleanMeta(parseJSON(await callAI(buildMetaPrompt(revampTitle(), rvText), 1000, true)), revampTitle());
    const merged = mergeMeta(base, fresh, overwrite);
    setRvMeta(merged);
    return merged;
  };
  // Saving never loses the page details: anything still empty is generated first.
  const ensureRvMeta = async () => {
    if (!metaMissing(rvMeta).length && rvMeta.slug) return rvMeta;
    setRvMetaBusy(true);
    try {
      return await generateRvMeta(false);
    } catch (e) {
      setDraftNotice("Saved, but the meta title, description or keyword could not be generated. Revamp or save again to retry.");
      return { ...rvMeta, slug: rvMeta.slug || slugify(revampTitle()) };
    } finally {
      setRvMetaBusy(false);
    }
  };
  const saveRevampAsNew = async () => {
    if (!rvSource || !rvText.trim()) return;
    const meta = await ensureRvMeta();
    let title = (rvSource.title || "Imported article").slice(0, 140);
    if (bucket.some((b) => b.title === title)) title += " (revamped)";
    let n = 2;
    while (bucket.some((b) => b.title === title)) title = title.replace(/ \(revamped( \d+)?\)$/, "") + " (revamped " + n++ + ")";
    const nowIso = new Date().toISOString();
    const draft = { title, content: rvText, blogType: "article", service: "", event: "", slug: meta.slug || slugify(title), meta_title: meta.meta_title, meta_description: meta.meta_description, primaryKeyword: meta.primaryKeyword, ...(meta.excerpt ? { excerpt: meta.excerpt } : {}), ...(meta.h2 ? { h1: meta.h1, h2: meta.h2, ...(meta.heroDescription ? { heroDescription: meta.heroDescription } : {}) } : {}), graphics: null, savedAt: nowIso, editedAt: nowIso, status: "Draft", region, industry: "Any" };
    setBucket((p) => [...p, draft]);
    setRvSaved({ title, created: true, source: rvSource, orig: rvOrig });
    setRvKey(title);
    setRvSource(null);
    setRvInfo(null);
    setRvOrig(rvText);
    setRvHist([]);
  };
  const runRevamp = async () => {
    if (!rvText.trim() || rvBusy) return;
    setAiError("");
    setRvBusy(true);
    try {
      const sections = splitSections(rvText).length;
      const scope = rvScopeOn ? rvScope.filter((i) => i < sections) : null;
      if (rvScopeOn && !scope.length) throw new Error("Tick at least one section to revamp, or switch back to the whole article.");
      const r = await runRevampPipeline({
        text: rvText,
        instr: cleanInstructions(rvInstr),
        tone: rvTone,
        length: rvLen,
        scope,
        call: async (prompt) => normalizeContent(await callAI(prompt, 8192)),
      });
      if (!r.text.trim()) throw new Error("The revamp came back empty. Please try again.");
      setRvHist((h) => [...h, rvText]);
      setRvText(r.text);
      setRvInfo(r);
      if (splitSections(r.text).length !== sections) setRvScope([]);
    } catch (e) {
      fail(e);
    } finally {
      setRvBusy(false);
    }
  };
  const addRvIdea = (instruction) => setRvInstr((cur) => (cur.includes(instruction) ? cur : (cur.trim() ? cur.trim() + "\n" : "") + instruction).slice(0, REVAMP_INSTR_MAX));
  const suggestRevamp = async () => {
    if (!rvText.trim() || rvHintBusy) return;
    setAiError("");
    setRvHintBusy(true);
    try {
      const list = parseJSON(await callAI(buildSuggestPrompt(rvText), 1500, true));
      const ok = (Array.isArray(list) ? list : []).filter((x) => x && typeof x.label === "string" && typeof x.instruction === "string").slice(0, 5).map((x) => ({ label: x.label.slice(0, 40), instruction: x.instruction.slice(0, 220) }));
      if (!ok.length) throw new Error("No suggestions this time. Please try again.");
      setRvAiHints(ok);
    } catch (e) {
      fail(e);
    } finally {
      setRvHintBusy(false);
    }
  };
  const undoRevamp = () => {
    if (!rvHist.length) return;
    setRvText(rvHist[rvHist.length - 1]);
    setRvHist((h) => h.slice(0, -1));
    setRvInfo(null);
  };
  const resetRevamp = () => {
    setRvText(rvOrig);
    setRvHist([]);
    setRvInfo(null);
  };
  const saveRevamp = async () => {
    const item = bucket.find((b) => b.title === rvKey);
    if (!item || !rvText.trim()) return;
    const meta = await ensureRvMeta();
    const nowIso = new Date().toISOString();
    const updated = { ...item, content: rvText, meta_title: meta.meta_title, meta_description: meta.meta_description, primaryKeyword: meta.primaryKeyword, slug: item.slug || meta.slug, ...(meta.excerpt ? { excerpt: meta.excerpt } : {}), ...(meta.h2 ? { h1: meta.h1, h2: meta.h2, ...(meta.heroDescription ? { heroDescription: meta.heroDescription } : {}) } : {}), savedAt: nowIso, editedAt: nowIso };
    setRvSaved({ title: item.title, content: item.content, meta: { meta_title: item.meta_title, meta_description: item.meta_description, primaryKeyword: item.primaryKeyword, slug: item.slug, excerpt: item.excerpt, h1: item.h1, h2: item.h2, heroDescription: item.heroDescription } });
    updateBucket(updated);
    if (selTopic?.title === item.title) setSelTopic(updated);
    setRvOrig(rvText);
    setRvHist([]);
  };
  const undoSaveRevamp = () => {
    if (!rvSaved) return;
    if (rvSaved.created) {
      setBucket((p) => p.filter((b) => b.title !== rvSaved.title));
      setRvKey("__url");
      setRvSource(rvSaved.source);
      setRvOrig(rvSaved.orig);
      setRvText(rvText);
      setRvHist(rvSaved.orig !== rvText ? [rvSaved.orig] : []);
      setRvSaved(null);
      return;
    }
    const item = bucket.find((b) => b.title === rvSaved.title);
    if (item) {
      const nowIso = new Date().toISOString();
      const restored = { ...item, ...(rvSaved.meta || {}), content: rvSaved.content, savedAt: nowIso, editedAt: nowIso };
      updateBucket(restored);
      if (selTopic?.title === item.title) setSelTopic(restored);
    }
    setRvOrig(rvSaved.content);
    setRvText(rvSaved.content);
    setRvHist([]);
    setRvSaved(null);
  };

  const applyBpRewrite = (item) => {
    if (!bpRewriteResult) return;
    const nowIso = new Date().toISOString();
    const updated = { ...item, content: bpRewriteResult, savedAt: nowIso, editedAt: nowIso };
    updateBucket(updated);
    if (selTopic?.title === item.title) setSelTopic(updated);
    setBpRewriteDone(true);
  };

  const onImportFile = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    setDraftNotice("");
    const res = file.size > 5 * 1024 * 1024 ? { ok: false, error: "The file is larger than 5 MB." } : parseImport(await file.text());
    if (!res.ok) {
      setAiError(res.error);
      return;
    }
    const stamp = (v) => (v && Date.parse(v)) || 0;
    setBucket((prev) => {
      const next = [...prev];
      res.drafts.forEach((d) => {
        const idx = next.findIndex((b) => b.title === d.title);
        if (idx < 0) next.push(d);
        else if (stamp(d.savedAt) > stamp(next[idx].savedAt)) next[idx] = d;
      });
      return next;
    });
    setDraftNotice("Imported " + res.drafts.length + (res.drafts.length === 1 ? " draft" : " drafts"));
    setTimeout(() => setDraftNotice(""), 4000);
  };

  const clearAllDrafts = () => {
    if (!window.confirm("Remove all saved articles from this browser?")) return;
    setBucket([]);
    setBpSelTitle(null);
    setDraftNotice("");
  };

  const savedLabel = (iso) => {
    const d = iso ? new Date(iso) : null;
    return d && !Number.isNaN(d.getTime()) ? " · Saved " + d.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "";
  };

  // Placeholders are added to the exported copy only when the checkbox is on; otherwise the content is untouched.
  const exportContent = (tp) => (includeImgPh && Array.isArray(tp.graphics) && tp.graphics.length ? withImagePlaceholders(tp.content || "", tp.graphics) : tp.content || "");

  // A revamp saved next to the original gets a " (revamped)" suffix in the list; documents should not show it.
  const docTitle = (tp) => String((tp && tp.title) || "").replace(/ \(revamped( \d+)?\)$/, "");
  const metaTableHtml = (tp) => {
    if (!tp) return "";
    const title = escHtml(stripDashes(docTitle(tp)));
    const slg = escHtml(tp.slug || slug(tp.primaryKeyword || tp.primary_keyword || tp.title || "article"));
    const mTitle = escHtml(stripDashes(tp.meta_title || ""));
    const mDesc = escHtml(stripDashes(tp.meta_description || ""));
    const pKw = escHtml(stripDashes(tp.primaryKeyword || tp.primary_keyword || ""));
    const fam = layoutFamily(tp.title, slg, tp.blogType);
    const featLayout = escHtml(fam + " (" + (LAYOUT_FAMILIES[fam] || "layout") + ")");

    let inlineLayouts = "checklist, steps";
    if (Array.isArray(tp.graphics) && tp.graphics.length) {
      const inlines = tp.graphics.filter((g) => g.slot === "inline").map((g) => g.type || g.tool);
      if (inlines.length) inlineLayouts = inlines.join(", ");
    } else if (tp.blogType === "strategy") {
      inlineLayouts = "checklist (vetting criteria), steps (4-week multichannel cadence)";
    } else if (tp.blogType === "howto") {
      inlineLayouts = "steps (process sequence), checklist (implementation criteria)";
    } else if (tp.blogType === "listicle") {
      inlineLayouts = "roundup table (peer matrix), checklist (selection criteria)";
    } else {
      inlineLayouts = "checklist (evaluation criteria), pillars (core architecture)";
    }

    return (
      "<table border='1' cellpadding='6' cellspacing='0' style='border-collapse:collapse;width:100%;margin:14px 0;font-family:Arial,sans-serif;font-size:11pt'>\n" +
      "  <tr><td style='width:24%;background:#f3f3f3'><b>H1</b></td><td>" + (tp.h2 && tp.h1 ? escHtml(stripDashes(tp.h1)) : title) + "</td></tr>\n" +
      (tp.h2 ? "  <tr><td style='background:#f3f3f3'><b>H2</b></td><td>" + escHtml(stripDashes(tp.h2)) + "</td></tr>\n" : "") +
      (tp.h2 && tp.heroDescription ? "  <tr><td style='background:#f3f3f3'><b>Description</b></td><td>" + escHtml(stripDashes(tp.heroDescription)) + "</td></tr>\n" : "") +
      "  <tr><td style='background:#f3f3f3'><b>Slug</b></td><td>" + slg + "</td></tr>\n" +
      "  <tr><td style='background:#f3f3f3'><b>Meta Title</b></td><td>" + mTitle + "</td></tr>\n" +
      "  <tr><td style='background:#f3f3f3'><b>Meta Description</b></td><td>" + mDesc + "</td></tr>\n" +
      "  <tr><td style='background:#f3f3f3'><b>Primary Keyword</b></td><td>" + pKw + "</td></tr>\n" +
      (tp.excerpt ? "  <tr><td style='background:#f3f3f3'><b>Excerpt</b></td><td>" + escHtml(stripDashes(tp.excerpt)) + "</td></tr>\n" : "") +
      "  <tr><td style='background:#f3f3f3'><b>Featured Graphic Layout</b></td><td>" + featLayout + "</td></tr>\n" +
      "  <tr><td style='background:#f3f3f3'><b>Inline Graphic Layouts</b></td><td>" + escHtml(inlineLayouts) + "</td></tr>\n" +
      "</table>\n"
    );
  };

  const dlDoc = (tp) => {
    const slg = tp.slug || slug(tp.primaryKeyword || tp.primary_keyword || tp.title || "article");
    const safeName = (slg || "article").replace(/[^a-z0-9 _-]/gi, "").trim().replace(/\s+/g, "-").toLowerCase();
    const h = blocksToHtml(exportContent(tp));
    const metaTable = metaTableHtml({ ...tp, slug: slg });
    const b = new Blob(
      [
        "\ufeff",
        "<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word'>" +
        "<head><meta charset='utf-8'><title>" + escHtml(docTitle(tp)) + "</title>" +
        "<style>body{font-family:Arial,sans-serif;line-height:1.7;max-width:720px;margin:40px auto}" +
        "table{border-collapse:collapse;width:100%;margin:14px 0}td,th{border:1px solid #bbb;padding:6px 10px;vertical-align:top;text-align:left}th{background:#f3f3f3}" +
        "h1{font-size:24pt}h2{font-size:17pt}h3{font-size:13pt}blockquote{background:#f3f3f3;border-left:4px solid #231F20;margin:16px 0;padding:12px 18px}</style>" +
        "</head><body>" +
        metaTable +
        (tp.h2 ? "" : "<h1>" + escHtml(docTitle(tp)) + "</h1>") +
        h +
        "</body></html>",
      ],
      { type: "application/msword;charset=utf-8" }
    );
    const u = URL.createObjectURL(b);
    const a = document.createElement("a");
    a.href = u;
    a.download = (safeName || "article") + ".doc";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(u);
  };

  const cpHtml = async (tp) => {
    const slg = tp.slug || slug(tp.primaryKeyword || tp.primary_keyword || tp.title || "article");
    const metaTable = metaTableHtml({ ...tp, slug: slg });
    const html = metaTable + (tp.h2 ? "" : "<h1>" + escHtml(docTitle(tp)) + "</h1>\n") + blocksToHtml(exportContent(tp));
    try {
      if (!navigator.clipboard || typeof navigator.clipboard.write !== "function" || typeof ClipboardItem === "undefined") throw new Error("unsupported");
      await navigator.clipboard.write([
        new ClipboardItem({
          "text/html": new Blob([html], { type: "text/html" }),
          "text/plain": new Blob([blocksToPlainText(exportContent(tp))], { type: "text/plain" }),
        }),
      ]);
      setCopied("cpHtml");
      setTimeout(() => setCopied(null), 2000);
    } catch {
      copyText(html, setCopied, "cpHtml");
    }
  };

  const cpAll = (tp) => {
    const slg = tp.slug || slug(tp.primaryKeyword || tp.primary_keyword || tp.title || "article");
    const fam = layoutFamily(tp.title, slg, tp.blogType);
    let x = docTitle(tp).toUpperCase() + "\n" + "=".repeat(40) + "\n\n";
    x += "Slug: " + slg + "\n";
    if (tp.meta_title) x += "Meta title: " + tp.meta_title + "\n";
    if (tp.meta_description) x += "Meta: " + tp.meta_description + "\n";
    if (tp.primaryKeyword || tp.primary_keyword) x += "Primary keyword: " + (tp.primaryKeyword || tp.primary_keyword) + "\n";
    x += "Featured graphic layout: " + fam + " (" + (LAYOUT_FAMILIES[fam] || "") + ")\n\n";
    if (tp.excerpt) x += tp.excerpt + "\n\n---\n\n";
    x += blocksToPlainText(exportContent(tp));
    x += "---\nCallbox Inc.\n";
    copyText(x, setCopied, "cpAll");
  };

  const cStats = useMemo(() => {
    const txt = counterText;
    const c = txt.length;
    const w = txt.trim() ? txt.trim().split(/\s+/).length : 0;
    const sn = txt.trim() ? txt.split(/[.!?]+/).filter((x) => x.trim()).length : 0;
    const pa = txt.split(/\n\s*\n/).filter((x) => x.trim()).length;
    return { c, w, s: sn, p: pa, r: Math.max(1, Math.ceil(w / 200)) };
  }, [counterText]);

  const cExtra = useMemo(() => {
    const txt = counterText;
    const total = txt.trim() ? txt.trim().split(/\s+/).length : 0;
    const freq = {};
    (txt.toLowerCase().match(/[a-z][a-z'-]{3,}/g) || []).forEach((x) => {
      if (!KW_STOP.has(x)) freq[x] = (freq[x] || 0) + 1;
    });
    const keywords = Object.entries(freq)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([k, n]) => ({ k, n, pct: total ? (n / total) * 100 : 0 }));
    const sentences = txt.split(/[.!?]+/).filter((x) => x.trim()).length;
    const syllables = (txt.toLowerCase().match(/[aeiouy]+/g) || []).length;
    // Flesch-Kincaid grade level, an estimate from sentence length and syllable count.
    const grade = total && sentences ? 0.39 * (total / sentences) + 11.8 * (syllables / total) - 15.59 : null;
    const firstLine = ((txt.split("\n").find((x) => x.trim()) || "").trim()).length;
    return { keywords, grade, firstLine };
  }, [counterText]);

  const openFromBucket = (it) => {
    setShowBucket(false);
    setSelTopic(it);
    setTab(1);
    setView("detail");
    setDetailLoading(false);
    setGraphics(Array.isArray(it.graphics) && it.graphics.length ? it.graphics : null);
  };


  const goTab = (i) => {
    setTab(i);
    setView("list");
    setSelTopic(null);
    setGraphics(null);
  };

  // ---------- Home and Drafts (pipeline) ----------
  const wc = (x) => (x && x.trim() ? x.trim().split(/\s+/).length : 0);
  const stOf = (it) => it.status || (it.content ? "Draft" : "Idea");
  const stampOf = (it) => Date.parse(it.editedAt || it.savedAt || "") || 0;
  const fmtDate = (iso) => {
    const d = iso ? new Date(iso) : null;
    return d && !Number.isNaN(d.getTime()) ? d.toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "";
  };
  const STATUS_COLOR = { Idea: isDark ? "#8b90a3" : "#6b7084", Draft: t.ac, Review: isDark ? "#f5a524" : "#d97706", Accepted: isDark ? "#34d399" : "#16a34a" };
  const statusPill = (st) => (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 6, whiteSpace: "nowrap" }}>
      <span style={{ width: 7, height: 7, borderRadius: "50%", background: STATUS_COLOR[st] }} />
      {st}
    </span>
  );
  const typeLabel = (id) => (BTYPES.find((b) => b.id === id) || {}).label || "";

  const moveItem = (title, status, beforeTitle) => {
    const item = bucket.find((b) => b.title === title);
    if (!item || stOf(item) === status && !beforeTitle) return;
    const res = moveDraft({ ...item, status: stOf(item) }, status);
    if (!res.ok) {
      setAiError(res.error);
      return;
    }
    setBucket((prev) => {
      const rest = prev.filter((b) => b.title !== title);
      let i = beforeTitle ? rest.findIndex((b) => b.title === beforeTitle) : -1;
      if (i < 0) {
        let last = -1;
        rest.forEach((b, k) => {
          if (stOf(b) === status) last = k;
        });
        i = last + 1;
      }
      rest.splice(i, 0, res.item);
      return rest;
    });
    setDSel(title);
  };

  const dVisible = bucket.filter((b) => (dStatus === "All" || stOf(b) === dStatus) && (dRegion === "All" || !b.region || b.region === dRegion));
  const dSelected = bucket.find((b) => b.title === dSel) || dVisible[0] || null;
  const counts = Object.fromEntries(STATUSES.map((s) => [s, bucket.filter((b) => stOf(b) === s).length]));

  const card = { background: t.cd, border: "1px solid " + t.bd, borderRadius: 8 };
  const chip = { display: "inline-block", padding: "2px 9px", borderRadius: 5, fontSize: 11, background: t.ib, border: "1px solid " + t.bd, color: t.ts, marginRight: 4 };

  const homeView = (() => {
    const now = hydrated ? new Date() : null;
    const hour = now ? now.getHours() : 12;
    const greet = !now ? "Welcome" : hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
    const monthKey = (iso) => (iso ? iso.slice(0, 7) : "");
    const thisMonth = now ? now.toISOString().slice(0, 7) : "";
    const lastMonth = now ? new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString().slice(0, 7) : "";
    const pubThis = bucket.filter((b) => stOf(b) === "Accepted" && monthKey(b.acceptedAt) === thisMonth).length;
    const pubLast = bucket.filter((b) => stOf(b) === "Accepted" && monthKey(b.acceptedAt) === lastMonth).length;
    const lens = bucket.map((b) => wc(b.content)).filter(Boolean);
    const avg = lens.length ? Math.round(lens.reduce((a, n) => a + n, 0) / lens.length) : 0;
    const weekAgo = now ? now.getTime() - 7 * 86400000 : 0;
    const touched = bucket.filter((b) => ["Draft", "Review"].includes(stOf(b)) && stampOf(b) >= weekAgo).length;
    const recent = [...bucket].sort((a, b) => stampOf(b) - stampOf(a)).slice(0, 10);
    const upcoming = now
      ? eventsInWindow(events, now)
          .map((ev) => ({ ev, at: Date.parse((ev.date || "").slice(0, 10)) }))
          .filter((x) => x.at && x.at >= new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime())
          .sort((a, b) => a.at - b.at)
          .slice(0, 8)
      : [];
    const stats = [
      ["Drafts in progress", counts.Draft + counts.Review, touched + " edited this week"],
      ["In review", counts.Review, counts.Review ? "waiting on you" : "nothing waiting"],
      ["Accepted this month", pubThis, "vs " + pubLast + " last month"],
      ["Avg. length", avg ? avg.toLocaleString() : "-", "words"],
    ];
    return (
      <div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 16 }}>
          <div>
            <b style={{ fontSize: 24, ...gradTitle }}>{greet}</b>
            <span style={{ color: t.ts, marginLeft: 10 }}>{counts.Review ? counts.Review + (counts.Review === 1 ? " draft is" : " drafts are") + " waiting for review" : "No drafts waiting for review"}</span>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={() => importInputRef.current && importInputRef.current.click()} style={btnS(false)}>
              Import
            </button>
            <button onClick={() => goTab(1)} style={btnS(true)}>
              + New draft
            </button>
          </div>
        </div>
        <div className="il-stagger" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 16 }}>
          {stats.map(([l, v, sub]) => (
            <div key={l} style={{ ...card, padding: "18px 20px" }}>
              <div style={{ color: t.ts, fontSize: 13 }}>{l}</div>
              <div style={{ fontSize: 32, fontWeight: 600, margin: "6px 0", letterSpacing: -0.5, fontVariantNumeric: "tabular-nums" }}>{v}</div>
              <div style={{ color: t.ts, fontSize: 12 }}>{sub}</div>
            </div>
          ))}
        </div>
        <div className="il-stagger" style={{ display: "flex", flexWrap: "wrap", gap: 20, marginTop: 20, alignItems: "stretch" }}>
          <div style={{ ...card, flex: "3 1 520px", minWidth: 0 }}>
            <div style={{ display: "flex", justifyContent: "space-between", padding: "12px 16px" }}>
              <b style={secTitle}>Recent drafts</b>
              <span onClick={() => goTab(2)} style={{ color: t.ts, cursor: "pointer" }}>
                View all →
              </span>
            </div>
            {recent.length === 0 && <div style={{ padding: "24px 16px", color: t.ts, borderTop: "1px solid " + t.bd }}>No drafts yet. Generate one to see it here.</div>}
            {recent.map((b) => (
              <div
                key={b.title}
                onClick={() => (b.content ? openFromBucket(b) : (setDSel(b.title), goTab(2)))}
                style={{ display: "flex", gap: 12, alignItems: "center", padding: "13px 16px", borderTop: "1px solid " + t.bd, cursor: "pointer", fontSize: 14 }}
                onMouseEnter={(e) => (e.currentTarget.style.background = t.hc)}
                onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
              >
                <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{b.title}</span>
                <span style={{ color: t.ts, width: 110, fontSize: 12, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{b.industry || ""}</span>
                <span style={{ width: 100, fontSize: 12 }}>{statusPill(stOf(b))}</span>
                <span style={{ color: t.ts, width: 56, textAlign: "right", fontSize: 12 }}>{fmtDate(b.editedAt || b.savedAt)}</span>
              </div>
            ))}
          </div>
          <div style={{ ...card, flex: "2 1 360px", minWidth: 0 }}>
            <div style={{ display: "flex", justifyContent: "space-between", padding: "12px 16px" }}>
              <b style={secTitle}>Upcoming events</b>
              <span style={{ color: t.ts }}>{RL[region]}</span>
            </div>
            {hydrated && upcoming.length === 0 && <div style={{ padding: "24px 16px", color: t.ts, borderTop: "1px solid " + t.bd }}>No events in the next 3 months for this region.</div>}
            {upcoming.map(({ ev, at }) => {
              const d = new Date(at);
              const days = Math.round((at - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 86400000);
              const n = bucket.filter((b) => b.event === ev.name).length;
              return (
                <div key={ev.id} style={{ display: "flex", gap: 14, alignItems: "center", padding: "13px 16px", borderTop: "1px solid " + t.bd }}>
                  <div style={{ width: 36, textAlign: "center", background: t.ib, borderRadius: 6, fontSize: 9, color: t.ts, padding: "3px 0" }}>
                    {d.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" }).toUpperCase()}
                    <b style={{ display: "block", fontSize: 14, color: t.tx }}>{d.getUTCDate()}</b>
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div>
                      {ev.icon} {ev.name}
                    </div>
                    <div style={{ color: t.ts, fontSize: 12 }}>
                      {days === 0 ? "today" : "in " + days + (days === 1 ? " day" : " days")} · {n ? n + (n === 1 ? " draft" : " drafts") : "no drafts"}
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setTab(1);
                      setView("list");
                      setSelTopic(null);
                      setGraphics(null);
                      setGenMode("event");
                      setSelEvent(ev);
                      genTopics(ev);
                    }}
                    style={{ ...btnS(false), fontSize: 12, padding: "4px 10px" }}
                  >
                    ✦ Generate
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  })();

  const draftsBrowse = (
    <div>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginBottom: 14 }}>
        <select value={dStatus} onChange={(e) => setDStatus(e.target.value)} style={{ ...inpS, width: "auto", padding: "6px 10px" }} aria-label="Filter by status">
          <option value="All">All statuses</option>
          {STATUSES.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <select value={dRegion} onChange={(e) => setDRegion(e.target.value)} style={{ ...inpS, width: "auto", padding: "6px 10px" }} aria-label="Filter by region">
          <option value="All">All regions</option>
          {Object.entries(RL).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <span style={{ color: t.ts, fontSize: 12 }}>
          {dVisible.length} of {bucket.length}
        </span>
      </div>
      <div style={{ display: "flex", gap: 16, alignItems: "flex-start", flexWrap: "wrap" }}>
        <div style={{ flex: "1 1 560px", minWidth: 0 }}>
          {dView === "table" ? (
            <div style={card}>
              <div style={{ display: "flex", gap: 12, padding: "10px 16px", color: t.ts, fontSize: 12 }}>
                <span style={{ flex: 1 }}>Title</span>
                <span style={{ width: 92 }}>Status</span>
                <span style={{ width: 90 }}>Industry</span>
                <span style={{ width: 52, textAlign: "right" }}>Words</span>
                <span style={{ width: 50, textAlign: "right" }}>Edited</span>
              </div>
              {dVisible.length === 0 && <div style={{ padding: 30, textAlign: "center", color: t.ts, borderTop: "1px solid " + t.bd }}>No drafts match. Generate one in Generate.</div>}
              {[...dVisible].sort((a, b) => stampOf(b) - stampOf(a)).map((b) => (
                <div
                  key={b.title}
                  onClick={() => setDSel(b.title)}
                  style={{ display: "flex", gap: 12, alignItems: "center", padding: "10px 16px", borderTop: "1px solid " + t.bd, cursor: "pointer", background: dSelected && dSelected.title === b.title ? t.hc : "transparent" }}
                >
                  <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{b.title}</span>
                  <span style={{ width: 92, fontSize: 12 }}>{statusPill(stOf(b))}</span>
                  <span style={{ width: 90, color: t.ts, fontSize: 12 }}>{b.industry || ""}</span>
                  <span style={{ width: 52, textAlign: "right", color: t.ts, fontSize: 12 }}>{wc(b.content) || "-"}</span>
                  <span style={{ width: 50, textAlign: "right", color: t.ts, fontSize: 12 }}>{fmtDate(b.editedAt || b.savedAt)}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="il-stagger" style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(168px, 1fr))", gap: 14, overflowX: "auto", alignItems: "start", paddingBottom: 6 }}>
              {STATUSES.map((col) => {
                const items = dVisible.filter((b) => stOf(b) === col);
                return (
                  <div
                    key={col}
                    onDragOver={(e) => {
                      if (dragTitle == null) return;
                      e.preventDefault();
                      setOverCol(col);
                    }}
                    onDragLeave={() => setOverCol((c) => (c === col ? null : c))}
                    onDrop={(e) => {
                      e.preventDefault();
                      const title = dragTitle;
                      setDragTitle(null);
                      setOverCol(null);
                      if (title != null) moveItem(title, col);
                    }}
                    style={{ background: overCol === col ? STATUS_COLOR[col] + "22" : t.sf, borderStyle: "solid", borderWidth: "3px 1px 1px 1px", borderColor: STATUS_COLOR[col] + " " + (overCol === col ? STATUS_COLOR[col] : t.bd) + " " + (overCol === col ? STATUS_COLOR[col] : t.bd) + " " + (overCol === col ? STATUS_COLOR[col] : t.bd), borderRadius: 10, padding: 12, minHeight: 360, transition: "background .12s, border-color .12s" }}
                  >
                    <div style={{ margin: "2px 2px 14px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: 0.9, textTransform: "uppercase", color: col === "Idea" ? t.tx : STATUS_COLOR[col] }}>{col}</span>
                      <span style={{ minWidth: 24, textAlign: "center", padding: "1px 8px", borderRadius: 10, fontSize: 12, fontWeight: 700, fontVariantNumeric: "tabular-nums", background: STATUS_COLOR[col] + "26", color: STATUS_COLOR[col] }}>{items.length}</span>
                    </div>
                    {items.length === 0 && <div style={{ textAlign: "center", color: t.ts, fontSize: 13, padding: "26px 0", border: "1px dashed " + t.bd, borderRadius: 8 }}>Drop a card here</div>}
                    {items.map((b) => (
                      <div
                        key={b.title}
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.effectAllowed = "move";
                          e.dataTransfer.setData("text/plain", b.title);
                          setDragTitle(b.title);
                        }}
                        onDragEnd={() => {
                          setDragTitle(null);
                          setOverCol(null);
                        }}
                        onDragOver={(e) => {
                          if (dragTitle != null && dragTitle !== b.title) e.preventDefault();
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          const title = dragTitle;
                          setDragTitle(null);
                          setOverCol(null);
                          if (title != null && title !== b.title) moveItem(title, col, b.title);
                        }}
                        onClick={() => setDSel(b.title)}
                        style={{ background: t.cd, borderRadius: 8, padding: "13px 14px", marginBottom: 10, cursor: "grab", opacity: dragTitle === b.title ? 0.4 : 1, borderStyle: "solid", borderWidth: "1px 1px 1px 3px", borderColor: (dSelected && dSelected.title === b.title ? t.ac : t.bd) + " " + (dSelected && dSelected.title === b.title ? t.ac : t.bd) + " " + (dSelected && dSelected.title === b.title ? t.ac : t.bd) + " " + STATUS_COLOR[col], boxShadow: dSelected && dSelected.title === b.title ? "0 0 0 1px " + t.ac + ", 0 4px 14px rgba(0,0,0,.25)" : "0 1px 2px rgba(0,0,0,.18)" }}
                      >
                        <div style={{ fontSize: 14, fontWeight: 600, lineHeight: 1.4, letterSpacing: -0.1, color: t.tx, marginBottom: 10 }}>{b.title}</div>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          {b.industry && <span style={{ ...chip, border: "1px solid " + t.ac + "44", margin: 0, fontSize: 12, padding: "2px 10px", background: t.ac + "22", color: t.tintTx, fontWeight: 600 }}>{b.industry}</span>}
                          {b.service && <span style={{ ...chip, margin: 0, fontSize: 12, padding: "2px 10px" }}>{b.service}</span>}
                        </div>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", gap: "3px 10px", color: t.ts, fontSize: 12, marginTop: 12, paddingTop: 10, borderTop: "1px solid " + t.bd }}>
                          <span style={{ color: t.tx, opacity: 0.8 }}>{b.event || ""}</span>
                          <span style={{ fontVariantNumeric: "tabular-nums", fontStyle: b.content ? "normal" : "italic" }}>
                            {b.content ? wc(b.content).toLocaleString() + " words" : "Not generated"} · {fmtDate(b.editedAt || b.savedAt)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          )}
        </div>
        <div style={{ flex: "0 0 340px", maxWidth: "100%", ...card, padding: 20, position: "sticky", top: 0 }}>
          {!dSelected ? (
            <div style={{ color: t.ts, textAlign: "center", padding: 20 }}>Select a draft</div>
          ) : (
            (() => {
              const it = dSelected;
              const has = !!it.content;
              const words = wc(it.content);
              const sentences = has ? it.content.split(/[.!?]+/).filter((x) => x.trim()).length : 0;
              const rows = [
                ["Status", null],
                ["Type", typeLabel(it.blogType)],
                ["Event", it.event],
                ["Industry", it.industry],
                ["Service", it.service],
                ["Region", it.region ? RL[it.region] : ""],
              ].filter((r) => r[0] === "Status" || r[1]);
              return (
                <>
                  <div style={{ fontSize: 17, fontWeight: 650, lineHeight: 1.35, marginBottom: 12, color: t.hd }}>{it.title}</div>
                  <div style={{ display: "grid", gridTemplateColumns: "76px 1fr", gap: 8, color: t.ts, alignItems: "center" }}>
                    {rows.map(([k, v]) => (
                      <React.Fragment key={k}>
                        <span>{k}</span>
                        {k === "Status" ? (
                          <select value={stOf(it)} onChange={(e) => moveItem(it.title, e.target.value)} style={{ ...inpS, width: "auto", padding: "3px 8px" }} aria-label="Status">
                            {STATUSES.map((x) => (
                              <option key={x}>{x}</option>
                            ))}
                          </select>
                        ) : (
                          <span style={{ color: t.tx }}>{v}</span>
                        )}
                      </React.Fragment>
                    ))}
                  </div>
                  {has ? (
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8, margin: "14px 0" }}>
                      {[
                        [it.content.length.toLocaleString(), "Chars"],
                        [words.toLocaleString(), "Words"],
                        [sentences, "Sentences"],
                        [Math.max(1, Math.ceil(words / 200)), "Min read"],
                      ].map(([v, l]) => (
                        <div key={l} style={{ background: t.ib, border: "1px solid " + t.bd, borderRadius: 6, padding: 8 }}>
                          <b style={{ display: "block", fontSize: 15 }}>{v}</b>
                          <span style={{ color: t.ts, fontSize: 11 }}>{l}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div style={{ border: "2px dashed " + t.bd, borderRadius: 8, padding: 18, margin: "14px 0", textAlign: "center", color: t.ts }}>
                      <div style={{ marginBottom: 10 }}>No article generated yet.</div>
                      <button
                        onClick={() => {
                          setShowBucket(false);
                          setTab(1);
                          openDetail(it);
                        }}
                        style={btnS(true)}
                      >
                        ✦ Generate article
                      </button>
                    </div>
                  )}
                  {it.excerpt && <div style={{ color: t.ts, fontStyle: "italic", marginBottom: 14 }}>{it.excerpt}</div>}
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
                    <button disabled={!has} onClick={() => openFromBucket(it)} style={{ ...btnS(false), opacity: has ? 1 : 0.45 }}>
                      Open
                    </button>
                    <button
                      disabled={!has}
                      onClick={() => {
                        setBpSelTitle(it.title);
                        setDView("list");
                      }}
                      style={{ ...btnS(false), opacity: has ? 1 : 0.45 }}
                    >
                      ✏️ Rewrite
                    </button>
                    <button disabled={!has} onClick={() => cpAll(it)} style={{ ...btnS(false), opacity: has ? 1 : 0.45 }}>
                      {copied === "cpAll" ? "✓ Copied!" : "Copy"}
                    </button>
                    <button disabled={!has} onClick={() => cpHtml(it)} style={{ ...btnS(false), opacity: has ? 1 : 0.45 }}>
                      {copied === "cpHtml" ? "✓ Copied!" : "Copy as HTML"}
                    </button>
                    <button disabled={!has} onClick={() => dlDoc(it)} style={{ ...btnS(false), opacity: has ? 1 : 0.45 }}>
                      ⬇ DOC
                    </button>
                  </div>
                  <div style={{ display: "flex", gap: 8, justifyContent: "space-between" }}>
                    <button onClick={() => toggleBucket(it)} style={{ ...btnS(false), color: t.er }}>
                      Remove
                    </button>
                    <button
                      disabled={!has || stOf(it) === "Accepted"}
                      onClick={() => moveItem(it.title, "Accepted")}
                      style={{ padding: "7px 14px", borderRadius: 6, border: "none", background: t.ok, color: isDark ? "#06281c" : "#fff", fontWeight: 600, cursor: "pointer", opacity: !has || stOf(it) === "Accepted" ? 0.45 : 1 }}
                    >
                      ✓ Mark accepted
                    </button>
                  </div>
                </>
              );
            })()
          )}
        </div>
      </div>
    </div>
  );

  const bDraw = showBucket ? (
    <>
      <div onClick={() => setShowBucket(false)} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.3)", zIndex: 999 }} />
      <div style={{ position: "fixed", top: 0, right: 0, width: 280, maxWidth: "85vw", height: "100vh", background: t.sf, borderLeft: "1px solid " + t.bd, zIndex: 1000, display: "flex", flexDirection: "column" }}>
        <div style={{ padding: "12px 14px", borderBottom: "1px solid " + t.bd, display: "flex", justifyContent: "space-between" }}>
          <b style={{ fontSize: 14 }}>⭐ Bucket ({bucket.length})</b>
          <button onClick={() => setShowBucket(false)} style={{ background: "none", border: "none", color: t.tx, cursor: "pointer", fontSize: 16 }}>
            ✕
          </button>
        </div>
        <div style={{ flex: 1, overflowY: "auto", padding: 8 }}>
          {bucket.length === 0 ? (
            <div style={{ textAlign: "center", padding: 30, color: t.ts, fontSize: 13 }}>No saved articles</div>
          ) : (
            bucket.map((it, i) => (
              <div key={i} style={{ padding: 10, borderRadius: 8, background: t.cd, border: "1px solid " + t.bd, marginBottom: 6 }}>
                <div
                  onClick={() => {
                    if (it.content) openFromBucket(it);
                    else {
                      setShowBucket(false);
                      setDSel(it.title);
                      setTab(2);
                    }
                  }}
                  style={{ cursor: "pointer", fontSize: 13, fontWeight: 600, marginBottom: 4 }}
                >
                  {!it.content && <span style={{ color: t.ts, fontWeight: 400 }}>Idea · </span>}
                  {it.title}
                </div>
                <div style={{ display: "flex", gap: 4 }}>
                  {it.content && (
                    <Tip text={TOOLTIPS.download}>
                      <button onClick={() => dlDoc(it)} style={{ ...btnS(false), fontSize: 11, padding: "3px 8px" }}>
                        ⬇
                      </button>
                    </Tip>
                  )}
                  <Tip text="Remove from bucket">
                    <button onClick={() => toggleBucket(it)} style={{ ...btnS(false), fontSize: 11, padding: "3px 8px", color: t.er }}>
                      ✕
                    </button>
                  </Tip>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </>
  ) : null;

  const NAV_ITEMS = [
    ["Home", 0, TOOLTIPS.home],
    ["Generate", 1, TOOLTIPS.generate],
    ["Drafts", 2, TOOLTIPS.blogpacked],
    ["Char counter", 3, TOOLTIPS.counter],
    ["Revamp", 4, "Revise an article with your own instructions, with undo"],
  ];
  const draftCount = bucket.length;
  const navBtn = (on) => ({
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    width: "100%",
    padding: "7px 10px",
    borderRadius: 6,
    border: "none",
    boxShadow: on ? "inset 0 0 0 1px " + t.bd : "none",
    background: on ? t.cd : "transparent",
    color: on ? t.tx : t.ts,
    cursor: "pointer",
    fontSize: 13,
    textAlign: "left",
    whiteSpace: "nowrap",
    flexShrink: 0,
  });

  const sidebar = (
    <aside className="il-side" style={{ width: 216, flexShrink: 0, background: t.sf, borderRight: "1px solid " + t.bd, display: "flex", flexDirection: "column", padding: "14px 10px", boxSizing: "border-box" }}>
      <div className="il-logo" onClick={() => goTab(0)} title="Callbox Idea Lab" style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 4, padding: "2px 6px 16px", cursor: "pointer" }}>
        <CallboxLogo ink={t.tx} height={30} title="Callbox" />
        <span style={{ fontSize: 11, letterSpacing: 1.2, textTransform: "uppercase", color: t.ts }}>Idea Lab</span>
      </div>
      <nav className="il-nav" style={{ display: "flex", flexDirection: "column", gap: 2 }}>
        {NAV_ITEMS.map(([label, i, tip]) => (
          <Tip key={i} text={tip}>
            <button
              onClick={() => {
                goTab(i);
                if (i === 2) setDStatus("All");
              }}
              style={navBtn(tab === i && !(i === 2 && dStatus !== "All"))}
            >
              <span>{label}</span>
              {i === 2 && draftCount > 0 && <span style={{ fontSize: 12, color: t.ts }}>{draftCount}</span>}
            </button>
          </Tip>
        ))}
      </nav>
      <div className="il-pipe" style={{ marginTop: 16, display: "flex", flexDirection: "column", gap: 2 }}>
        <div style={{ color: t.hd, opacity: 0.8, fontSize: 11, fontWeight: 700, letterSpacing: 0.9, textTransform: "uppercase", margin: "0 10px 6px" }}>Pipeline</div>
        {STATUSES.map((st) => {
          const on = tab === 2 && dStatus === st;
          return (
            <Tip key={st} text={"Show " + st + " drafts"}>
              <button
                onClick={() => {
                  goTab(2);
                  setDStatus(st);
                  if (dView === "list") setDView("table");
                }}
                style={{ ...navBtn(on), padding: "5px 10px" }}
              >
                <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                  <span style={{ width: 7, height: 7, borderRadius: "50%", background: STATUS_COLOR[st] }} />
                  {st}
                </span>
                <span style={{ fontSize: 12, color: t.ts }}>{counts[st]}</span>
              </button>
            </Tip>
          );
        })}
      </div>
      <div className="il-foot" style={{ marginTop: "auto", borderTop: "1px solid " + t.bd, paddingTop: 8, display: "flex", flexDirection: "column", gap: 2 }}>
        <Tip text={TOOLTIPS.bucket}>
          <button onClick={() => setShowBucket(!showBucket)} style={navBtn(false)}>
            <span>Starred</span>
            <span style={{ fontSize: 12, color: t.wn, fontWeight: 600 }}>⭐ {bucket.length}</span>
          </button>
        </Tip>
        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 6px 0" }}>
          <span style={{ width: 24, height: 24, borderRadius: "50%", background: t.bd, display: "grid", placeItems: "center", fontSize: 10, fontWeight: 600 }}>SC</span>
          <span style={{ fontSize: 13, whiteSpace: "nowrap" }}>SEO Callbox</span>
          <Tip text={TOOLTIPS.darkmode}>
            <button onClick={() => setDark(!isDark)} style={{ marginLeft: "auto", padding: "2px 8px", borderRadius: 5, border: "1px solid " + t.bd, background: t.ib, color: t.tx, cursor: "pointer", fontSize: 11 }}>
              {isDark ? "Dark" : "Light"}
            </button>
          </Tip>
        </div>
      </div>
    </aside>
  );

  const PAGE_TITLES = ["Home", "Generate", "Drafts", "Char counter", "Revamp"];
  const topBar = (
    <div style={{ height: 48, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 20px", borderBottom: "1px solid " + t.bd, background: t.bg, gap: 8 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
        {view === "detail" && (
          <Tip text={TOOLTIPS.back}>
            <button
              onClick={() => {
                setView("list");
                setSelTopic(null);
                setGraphics(null);
              }}
              style={{ ...btnS(false), padding: "5px 12px" }}
            >
              ← Back
            </button>
          </Tip>
        )}
        <span style={{ fontSize: 14, fontWeight: 600, color: t.hd, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{view === "detail" ? "Generate / Article" : PAGE_TITLES[tab]}</span>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        {tab === 1 && view === "list" && genMode === "event" && (
          <Tip text={TOOLTIPS.regionselect}>
            <select
              value={region}
              onChange={(e) => {
                setRegion(e.target.value);
                setSelEvent(null);
                setTopics([]);
              }}
              style={{ padding: "5px 10px", borderRadius: 6, border: "1px solid " + t.bd, background: t.ib, color: t.tx, fontSize: 13 }}
            >
              {Object.entries(RL).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </Tip>
        )}
      </div>
    </div>
  );

  const shell = (body) => (
    <div className="il-shell" style={{ display: "flex", height: "100vh", background: t.bg, color: t.tx, fontFamily: 'var(--font-inter), Inter, system-ui, -apple-system, "Segoe UI", sans-serif', fontSize: 14, lineHeight: 1.5, letterSpacing: "-0.003em", WebkitFontSmoothing: "antialiased", MozOsxFontSmoothing: "grayscale", textRendering: "optimizeLegibility", fontFeatureSettings: '"cv11","ss01"' }}>
      <style>{"@keyframes ilIn{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}@keyframes ilPop{from{opacity:0;transform:translateY(14px) scale(.985)}to{opacity:1;transform:none}}.il-page{animation:ilIn .3s cubic-bezier(.2,.7,.2,1) backwards}.il-stagger>*{animation:ilPop .42s cubic-bezier(.2,.7,.2,1) backwards}.il-stagger>*:nth-child(1){animation-delay:.04s}.il-stagger>*:nth-child(2){animation-delay:.09s}.il-stagger>*:nth-child(3){animation-delay:.14s}.il-stagger>*:nth-child(4){animation-delay:.19s}.il-stagger>*:nth-child(5){animation-delay:.24s}.il-stagger>*:nth-child(6){animation-delay:.29s}.il-stagger>*:nth-child(n+7){animation-delay:.33s}.il-shell button{transition:background-color .16s,border-color .16s,color .16s,opacity .16s,transform .12s,box-shadow .16s}.il-shell button:not(:disabled):active{transform:scale(.97)}.il-nav button,.il-pipe button{transition:background-color .16s,color .16s,padding-left .16s}@media (prefers-reduced-motion:reduce){.il-page,.il-stagger>*{animation:none!important}.il-shell button{transition:none!important}}.il-shell button,.il-shell input,.il-shell select,.il-shell textarea{font-family:inherit}.il-shell ::selection{background:rgba(122,128,255,.35)}.il-shell ::-webkit-scrollbar{width:10px;height:10px}.il-shell ::-webkit-scrollbar-thumb{background:rgba(128,132,150,.35);border-radius:8px;border:2px solid transparent;background-clip:content-box}.il-shell ::-webkit-scrollbar-thumb:hover{background:rgba(128,132,150,.6);background-clip:content-box;border:2px solid transparent}@media(max-width:760px){.il-shell{flex-direction:column}.il-side{width:auto!important;flex-direction:row!important;align-items:center;overflow-x:auto;padding:8px!important;border-right:none!important;border-bottom:1px solid rgba(128,128,128,.25)}.il-logo{padding:0 8px 0 0!important}.il-nav{flex-direction:row!important}.il-pipe{display:none!important}.il-foot{margin-top:0!important;border-top:none!important;padding-top:0!important;flex-direction:row!important;margin-left:auto}}"}</style>
      <IntroSplash />
      {sidebar}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
        {topBar}
        <div style={{ flex: 1, overflowY: "auto" }}>
          {errBanner}
          <div key={view === "detail" ? "detail" : "tab" + tab + (tab === 2 ? dView : "")} className="il-page">
            {body}
          </div>
        </div>
      </div>
      {bDraw}
    </div>
  );

  // ---------- Detail view ----------
  if (tab === 1 && view === "detail") {
    return shell(
        <div style={{ ...mx, padding: "24px 18px" }}>
          {detailLoading ? (
            <Loader />
          ) : (
            selTopic && (
              <>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 10, marginBottom: 12 }}>
                  <h1 style={{ fontSize: 26, fontWeight: 700, lineHeight: 1.3, flex: 1, margin: 0, ...gradTitle }}>{selTopic.title}</h1>
                  <Tip text={TOOLTIPS.star}>
                    <button onClick={() => toggleBucket(selTopic)} style={{ padding: 8, borderRadius: 8, border: "1px solid " + t.bd, background: "transparent", cursor: "pointer", fontSize: 18 }}>
                      {inBucket(selTopic.title) ? "⭐" : "☆"}
                    </button>
                  </Tip>
                </div>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 14 }}>
                  <span style={{ padding: "4px 12px", borderRadius: 6, fontSize: 12, background: t.ac, color: "#fff", fontWeight: 600 }}>{selTopic.service}</span>
                  {selTopic.inspired_by && <span style={{ padding: "4px 12px", borderRadius: 6, fontSize: 11, background: "#6366f1", color: "#fff" }}>✨ {selTopic.inspired_by}</span>}
                  {safeArr(selTopic.industries).map((x, j) => (
                    <span key={j} style={{ padding: "4px 12px", borderRadius: 6, fontSize: 11, background: t.tb, color: t.tt }}>
                      {x}
                    </span>
                  ))}
                </div>
                {selTopic.meta_title && (
                  <div style={{ fontSize: 13, color: t.ts, padding: "10px 14px", background: t.tb, borderRadius: 8, borderLeft: "3px solid " + t.ac, marginBottom: 12 }}>
                    <b>Meta title:</b> {selTopic.meta_title}
                  </div>
                )}
                {selTopic.meta_description && (
                  <div style={{ fontSize: 13, color: t.ts, padding: "10px 14px", background: t.tb, borderRadius: 8, borderLeft: "3px solid " + t.ac, marginBottom: 12 }}>
                    <b>Meta:</b> {selTopic.meta_description}
                  </div>
                )}
                {selTopic.excerpt && (
                  <div style={{ fontSize: 13, fontStyle: "italic", color: t.ts, padding: "10px 14px", background: t.tb, borderRadius: 8, borderLeft: "3px solid " + t.ac, marginBottom: 18 }}>{selTopic.excerpt}</div>
                )}
                {(() => {
                  const slots = graphics ? resolveSlots(graphics, selTopic.content) : [];
                  const featured = slots.find((s) => s.slot === "featured");
                  return (
                    <>
                      {featured && <ImagePlaceholder t={t} label={"Featured image, " + featured.dimensions + ", " + featured.altText} />}
                      <Content text={selTopic.content} t={t} imageSlots={slots.filter((s) => s.slot !== "featured")} />
                    </>
                  );
                })()}
                {selTopic.content && <GeoCheckCard content={selTopic.content} t={t} graphics={graphics} approvedNums={approvedNumbers(approvedFacts)} meta={{ primaryKeyword: selTopic.primaryKeyword, blogType: selTopic.blogType, userFacts: selTopic.userFacts }} />}

                {selTopic.content && (
                  <div style={{ marginTop: 18, padding: 18, borderRadius: 12, background: t.cd, border: "1px solid " + t.bd }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12 }}>
                      <b style={{ fontSize: 14 }}>🎨 Graphics</b>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        {graphics && graphics.length > 0 && (
                          <>
                            <button onClick={() => copyText(altTextList(graphics), setCopied, "gAlt")} style={{ ...btnS(false), fontSize: 12 }}>
                              {copied === "gAlt" ? "✓ Copied!" : "Copy all alt text"}
                            </button>
                            <button onClick={() => copyText(imageSheet(graphics, selTopic.content), setCopied, "gSheet")} style={{ ...btnS(false), fontSize: 12 }}>
                              {copied === "gSheet" ? "✓ Copied!" : "Copy image sheet"}
                            </button>
                          </>
                        )}
                        <Tip text={TOOLTIPS.graphics}>
                          <button onClick={genGraphics} disabled={gfxLoading} style={{ ...btnS(true), opacity: gfxLoading ? 0.6 : 1, fontSize: 12 }}>
                            {gfxLoading ? "..." : graphics ? "Regenerate" : "Generate"}
                          </button>
                        </Tip>
                      </div>
                    </div>
                    {gfxLoading && <Loader />}
                    {graphics &&
                      (() => {
                        const slots = resolveSlots(graphics, selTopic.content);
                        const pillStyle = { padding: "2px 8px", borderRadius: 4, fontSize: 11, background: t.cd, border: "1px solid " + t.bd, color: t.ts };
                        const copyBtn = (label, value, key) => (
                          <button onClick={() => copyText(value, setCopied, key)} style={{ padding: "2px 6px", borderRadius: 4, border: "1px solid " + t.bd, background: t.cd, cursor: "pointer", fontSize: 10, color: t.tx }}>
                            {copied === key ? "✓" : label}
                          </button>
                        );
                        return graphics.map((g, i) => {
                          const s = slots[i] || {};
                          const isCanva = g.tool === "canva_build";
                          return (
                            <div key={i} style={{ padding: 10, borderRadius: 8, background: t.tb, border: "1px solid " + t.bd, marginBottom: 8 }}>
                              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", marginBottom: 6 }}>
                                <b style={{ fontSize: 13, color: t.ac }}>{g.slot === "featured" ? "Featured image" : "Image " + (i + 1)}</b>
                                <span style={pillStyle}>{TOOL_LABEL[g.tool] || g.tool}</span>
                                <span style={pillStyle}>{g.type}</span>
                                <span style={pillStyle}>{g.dimensions}</span>
                              </div>
                              {g.slot !== "featured" && (
                                <div style={{ fontSize: 12, color: s.stale ? "#ef4444" : t.ts, marginBottom: 4 }}>
                                  {s.stale ? s.note : "After section: " + (s.heading || g.afterHeading)}
                                </div>
                              )}
                              {isCanva && g.textEquivalent === false && (
                                <div style={{ fontSize: 12, color: t.wn, marginBottom: 4 }}>This section has no figures in the text, so the graphic carries information the text does not. Add a text equivalent before publishing.</div>
                              )}
                              <div style={{ fontSize: 12, color: t.ts, margin: "4px 0" }}>{g.description}</div>
                              <div style={{ fontSize: 12, color: t.tx, margin: "4px 0", display: "flex", gap: 6, alignItems: "flex-start", justifyContent: "space-between" }}>
                                <span><b>Alt text:</b> {g.altText}</span>
                                {copyBtn("Copy", g.altText, "ga" + i)}
                              </div>
                              {g.caption && (
                                <div style={{ fontSize: 12, color: t.tx, margin: "4px 0", display: "flex", gap: 6, alignItems: "flex-start", justifyContent: "space-between" }}>
                                  <span><b>Caption:</b> {g.caption}</span>
                                  {copyBtn("Copy", g.caption, "gc" + i)}
                                </div>
                              )}
                              {g.fileName && (
                                <div style={{ fontSize: 12, color: t.tx, margin: "4px 0", display: "flex", gap: 6, alignItems: "flex-start", justifyContent: "space-between" }}>
                                  <span><b>File name:</b> {g.fileName}</span>
                                  {copyBtn("Copy", g.fileName, "gf" + i)}
                                </div>
                              )}
                              {!isCanva && g.aiPrompt && (
                                <div style={{ position: "relative", marginTop: 6 }}>
                                  <div style={{ fontSize: 11, color: t.ts, background: t.ib, padding: "8px 40px 8px 10px", borderRadius: 6, fontFamily: "monospace", lineHeight: 1.4, border: "1px solid " + t.bd, wordBreak: "break-word" }}>
                                    <b style={{ color: t.tt }}>{"// "}</b>
                                    {g.aiPrompt}
                                  </div>
                                  <div style={{ position: "absolute", top: 4, right: 4 }}>{copyBtn("Copy", g.aiPrompt, "g" + i)}</div>
                                </div>
                              )}
                              {isCanva && <div style={{ fontSize: 11, color: t.ts, marginTop: 4 }}>Build this one in Canva using the description above so the numbers stay exact.</div>}
                            </div>
                          );
                        });
                      })()}
                  </div>
                )}

                {selTopic.content && (
                  <div style={{ marginTop: 18, padding: 18, borderRadius: 12, background: t.cd, border: "1px solid " + t.bd }}>
                    <b style={{ fontSize: 14 }}>📤 Export</b>
                    <div style={{ display: "flex", gap: 8, margin: "10px 0" }}>
                      <Tip text={TOOLTIPS.copyall}>
                        <button onClick={() => cpAll(selTopic)} style={btnS(false)}>
                          {copied === "cpAll" ? "✓ Copied!" : "📋 Copy All"}
                        </button>
                      </Tip>
                      <Tip text="Copy formatted content to paste into WordPress or Google Docs as real headings, lists and tables">
                        <button onClick={() => cpHtml(selTopic)} style={btnS(false)}>
                          {copied === "cpHtml" ? "✓ Copied!" : "Copy as HTML"}
                        </button>
                      </Tip>
                      <Tip text={TOOLTIPS.download}>
                        <button onClick={() => dlDoc(selTopic)} style={btnS(false)}>
                          ⬇ DOC
                        </button>
                      </Tip>
                    </div>
                    {Array.isArray(graphics) && graphics.length > 0 && (
                      <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 12, color: t.ts, cursor: "pointer" }}>
                        <input type="checkbox" checked={includeImgPh} onChange={(e) => setIncludeImgPh(e.target.checked)} />
                        Include image placeholders in exports
                      </label>
                    )}
                  </div>
                )}
              </>
            )
          )}
        </div>
    );
  }

  // ---------- Main view ----------
  return shell(
      <div style={{ ...mx, ...(tab === 0 || tab === 1 || tab === 3 || tab === 4 || tab === 2 ? { maxWidth: "none", padding: "20px 28px" } : { padding: 18 }) }}>
        {tab === 0 && homeView}

        {tab === 1 && view === "list" && (() => {
          const lbl = { fontSize: 12, color: t.ts, display: "block", marginBottom: 4 };
          const busy = loading || abLoading || customLoading;
          const windowEvents = hydrated
            ? (() => {
                const inWin = eventsInWindow(events, new Date());
                return selEvent && !inWin.some((e) => e.id === selEvent.id) ? [selEvent, ...inWin] : inWin;
              })()
            : [];
          const evDate = (d) => {
            const at = Date.parse((d || "").slice(0, 10));
            return at ? new Date(at).toLocaleDateString("en-US", { month: "short", day: "numeric", ...(new Date(at).getUTCFullYear() !== new Date().getFullYear() ? { year: "numeric" } : {}), timeZone: "UTC" }) : "";
          };
          const indSvc = (ind, setInd, svc, setSvc) => (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 14 }}>
              <div>
                <label style={lbl}>Industry</label>
                <Tip block text={TOOLTIPS.industry}>
                  <select value={ind} onChange={(e) => setInd(e.target.value)} style={inpS}>
                    {IND.map((i) => (
                      <option key={i}>{i}</option>
                    ))}
                  </select>
                </Tip>
              </div>
              <div>
                <label style={lbl}>Service</label>
                <Tip block text={TOOLTIPS.service}>
                  <select value={svc} onChange={(e) => setSvc(e.target.value)} style={inpS}>
                    {SVC.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </Tip>
              </div>
            </div>
          );
          const genBtn = (label, onClick, disabled, tip) => (
            <Tip block text={tip}>
              <button onClick={onClick} disabled={disabled} style={{ ...btnS(true), width: "100%", padding: "10px 16px", fontSize: 14, marginTop: 4, opacity: disabled ? 0.5 : 1, cursor: disabled ? "not-allowed" : "pointer" }}>
                {label}
              </button>
            </Tip>
          );
          const emptyMsg =
            genMode === "event" ? ["📅", "Pick an event, then generate topic ideas"] : genMode === "custom" ? ["✍️", "Fill in the title and primary keyword, then generate the full article"] : ["✨", "Press Abrakada! for trend-inspired topic ideas"];
          return (
            <div>
              <div style={{ marginBottom: 16 }}>
                <b style={{ fontSize: 24, ...gradTitle }}>Generate</b>
                <span style={{ color: t.ts, marginLeft: 10 }}>Turn an event, a topic or a trend into a full article</span>
              </div>
            <div style={{ display: "flex", gap: 24, alignItems: "stretch", flexWrap: "wrap" }}>
              <div style={{ ...card, flex: "0 0 400px", maxWidth: "100%", padding: 20, boxSizing: "border-box", position: "sticky", top: 0, alignSelf: "flex-start" }}>
                <div style={{ display: "flex", background: t.ib, border: "1px solid " + t.bd, borderRadius: 6, padding: 2, marginBottom: 16 }}>
                  {[
                    ["event", "Event-based", TOOLTIPS.eventbased],
                    ["custom", "Custom topic", TOOLTIPS.custom],
                    ["abrakada", "Abrakada", TOOLTIPS.abrakada],
                  ].map(([k, l, tip]) => (
                    <Tip key={k} fill text={tip}>
                      <button
                        onClick={() => {
                          setGenMode(k);
                          setTopics([]);
                        }}
                        style={{ flex: 1, width: "100%", textAlign: "center", border: "none", borderRadius: 4, padding: "7px 10px", cursor: "pointer", fontSize: 13, whiteSpace: "nowrap", background: genMode === k ? t.cd : "transparent", color: genMode === k ? t.tx : t.ts, boxShadow: genMode === k ? "0 0 0 1px " + t.bd : "none" }}
                      >
                        {l}
                      </button>
                    </Tip>
                  ))}
                </div>

                {genMode === "event" && (
                  <>
                    <div style={{ marginBottom: 14 }}>
                      <label style={lbl}>
                        Events · {RL[region]}
                        {hydrated && (() => {
                          const a = new Date();
                          const b = new Date(a.getFullYear(), a.getMonth() + 4, 0);
                          const f = (d) => d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
                          return <span style={{ color: t.ts, fontWeight: 400 }}> · {f(a)} to {f(b)}</span>;
                        })()}
                      </label>
                      <select
                        value={selEvent ? selEvent.id : ""}
                        onChange={(e) => {
                          setSelEvent(events.find((ev) => ev.id === e.target.value) || null);
                          setTopics([]);
                        }}
                        style={inpS}
                      >
                        <option value="">{hydrated && windowEvents.length === 0 ? "No events in the next 3 months" : "Pick an event…"}</option>
                        {windowEvents.map((ev) => (
                          <option key={ev.id} value={ev.id}>
                            {ev.icon} {ev.name} · {evDate(ev.date)}
                          </option>
                        ))}
                      </select>
                    </div>
                    {indSvc(industry, setIndustry, service, setService)}
                    <div style={{ marginBottom: 14 }}>{btSel}</div>
                    <ApprovedFactsEditor facts={approvedFacts} setFacts={setApprovedFacts} t={t} />
                    {genBtn(loading ? "Generating…" : topics.length ? "✦ Regenerate topic ideas" : "✦ Generate topic ideas", () => genTopics(selEvent), !selEvent || busy, selEvent ? TOOLTIPS.regenerate : "Pick an event first")}
                  </>
                )}

                {genMode === "custom" && (
                  <>
                    {[
                      ["Blog Title *", customTitle, setCustomTitle, "e.g. How AI Transforms B2B Lead Gen"],
                      ["Primary Keyword *", customPK, setCustomPK, "e.g. AI lead generation"],
                      ["Secondary Keywords", customSK, setCustomSK, "e.g. B2B marketing, sales"],
                    ].map(([l, v, fn, ph], i) => (
                      <div key={i} style={{ marginBottom: 12 }}>
                        <label style={lbl}>{l}</label>
                        <input value={v} onChange={(e) => fn(e.target.value)} placeholder={ph} style={inpS} />
                      </div>
                    ))}
                    <div style={{ marginBottom: 12 }}>
                      <label style={lbl}>Category</label>
                      <select value={customCat} onChange={(e) => setCustomCat(e.target.value)} style={inpS}>
                        {CATS.map((c) => (
                          <option key={c}>{c}</option>
                        ))}
                      </select>
                    </div>
                    <div style={{ marginBottom: 12 }}>{btSel}</div>
                    <div style={{ marginBottom: 12 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 6, flexWrap: "wrap" }}>
                        <label htmlFor="custom-facts" style={{ ...lbl, marginBottom: 0, fontSize: 13, fontWeight: 650, color: t.hd }}>
                          Facts and sources to use (optional)
                        </label>
                        <button
                          type="button"
                          onClick={runScoutClaims}
                          disabled={scoutLoading || (!customTitle.trim() && !customPK.trim())}
                          style={{ ...btnS(false), fontSize: 12, padding: "3px 10px", opacity: scoutLoading || (!customTitle.trim() && !customPK.trim()) ? 0.5 : 1, cursor: scoutLoading || (!customTitle.trim() && !customPK.trim()) ? "default" : "pointer" }}
                        >
                          {scoutLoading ? "🔍 Scouting live sources..." : "🔍 Scout Web Research"}
                        </button>
                      </div>
                      {scoutedClaims.length > 0 && (
                        <div style={{ marginBottom: 10, padding: 12, borderRadius: 8, background: t.tb, border: "1px solid " + t.bd }}>
                          <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 8, color: t.ac }}>💡 You can also use these verified claims:</div>
                          {scoutedClaims.map((sc, i) => (
                            <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 6, fontSize: 12 }}>
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <span>&bull; &ldquo;{sc.claim}&rdquo;</span>{" "}
                                <b style={{ color: t.ts }}>
                                  ({sc.source}, {sc.year})
                                </b>{" "}
                                {sc.url && (
                                  <a href={sc.url} target="_blank" rel="noopener noreferrer" style={{ color: "#38bdf8", textDecoration: "underline" }}>
                                    [source]
                                  </a>
                                )}
                              </div>
                              <button type="button" onClick={() => addScoutedClaim(sc)} style={{ ...btnS(false), padding: "3px 8px", fontSize: 11, whiteSpace: "nowrap" }}>
                                + Use Claim
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                      <textarea
                        id="custom-facts"
                        value={customFacts}
                        maxLength={MAX_USER_FACTS}
                        onChange={(e) => setCustomFacts(e.target.value)}
                        rows={4}
                        placeholder={"One per line, with source and year. e.g. 2025 Forrester report (https://...): 68% of buyers prefer ..."}
                        style={{ ...inpS, resize: "vertical", fontFamily: "inherit" }}
                      />
                      <div style={{ fontSize: 12, color: t.ts, marginTop: 4 }}>
                        Cited exactly as written. {customFacts.length}/{MAX_USER_FACTS}
                      </div>
                    </div>
                    <ApprovedFactsEditor facts={approvedFacts} setFacts={setApprovedFacts} t={t} />
                    {genBtn(customLoading ? "Generating…" : "✦ Generate article", genCustom, !customTitle.trim() || !customPK.trim() || customLoading, "Generate the full article using your inputs")}
                  </>
                )}

                {genMode === "abrakada" && (
                  <>
                    <div style={{ fontSize: 12, color: t.ts, background: t.tb, borderRadius: 6, padding: "8px 10px", marginBottom: 14 }}>Inspired by Neil Patel, Moz, Search Engine Land, Semrush Blog, Ahrefs Blog, and Backlinko.</div>
                    {indSvc(abInd, setAbInd, abSvc, setAbSvc)}
                    <div style={{ marginBottom: 14 }}>{btSel}</div>
                    <ApprovedFactsEditor facts={approvedFacts} setFacts={setApprovedFacts} t={t} />
                    {genBtn(abLoading ? "✨ Conjuring…" : "✨ Abrakada!", genAbrakada, abLoading, TOOLTIPS.abrakada)}
                  </>
                )}
              </div>

              <div style={{ flex: "1 1 480px", minWidth: 0 }}>
                {(loading || abLoading) && <Loader />}

                {!loading && !abLoading && topics.length === 0 && (
                  <div style={{ minHeight: 440, height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 50, borderRadius: 12, border: "2px dashed " + t.bd, background: t.sf, textAlign: "center", color: t.ts, boxSizing: "border-box" }}>
                    <div style={{ fontSize: 44, marginBottom: 14 }}>{emptyMsg[0]}</div>
                    <div style={{ fontSize: 17, fontWeight: 650, color: t.hd, maxWidth: 420 }}>{emptyMsg[1]}</div>
                  </div>
                )}

                {!loading && !abLoading && topics.length > 0 && (
                  <>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12, gap: 8 }}>
                      <span style={{ color: t.ts }}>
                        {topics.length} topic ideas{genMode === "event" && selEvent ? " for " + selEvent.name : ""} · click one to generate the full article
                      </span>
                    </div>
                    <div className="il-stagger" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))", gap: 16, alignItems: "stretch" }}>
                      {topics.map((tp, i) => (
                        <Tip key={i} block text="Click to generate the full article">
                          <div
                            onClick={() => openDetail(tp)}
                            style={{ padding: 18, borderRadius: 10, background: t.cd, border: "1px solid " + t.bd, cursor: "pointer", width: "100%", boxSizing: "border-box", display: "flex", flexDirection: "column" }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.background = t.hc;
                              e.currentTarget.style.borderColor = t.ac;
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.background = t.cd;
                              e.currentTarget.style.borderColor = t.bd;
                            }}
                          >
                            <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 6 }}>{tp.title}</div>
                            <div style={{ fontSize: 13, color: t.ts, marginBottom: 12, flex: 1 }}>{tp.hook}</div>
                            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                              <span style={{ padding: "4px 10px", borderRadius: 6, fontSize: 11, fontWeight: 600, background: t.ac, color: "#fff" }}>{tp.service}</span>
                              {tp.inspired_by && <span style={{ padding: "4px 10px", borderRadius: 6, fontSize: 11, background: "#6366f1", color: "#fff" }}>✨ {tp.inspired_by}</span>}
                              {safeArr(tp.industries).map((x, j) => (
                                <span key={j} style={{ padding: "4px 10px", borderRadius: 6, fontSize: 11, background: t.tb, color: t.tt }}>
                                  {x}
                                </span>
                              ))}
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  saveIdea(tp);
                                }}
                                disabled={inBucket(tp.title)}
                                title="Save this topic to Drafts as an idea, without generating the article"
                                style={{ ...btnS(false), marginLeft: "auto", fontSize: 11, padding: "3px 10px", opacity: inBucket(tp.title) ? 0.6 : 1, cursor: inBucket(tp.title) ? "default" : "pointer" }}
                              >
                                {inBucket(tp.title) ? "✓ Saved" : "☆ Save as idea"}
                              </button>
                            </div>
                          </div>
                        </Tip>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
            </div>
          );
        })()}

        {tab === 2 && (
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 14, flexWrap: "wrap" }}>
              <b style={{ fontSize: 24, ...gradTitle }}>Drafts · {bucket.length}</b>
              <div style={{ display: "flex", background: t.ib, border: "1px solid " + t.bd, borderRadius: 6, padding: 2 }}>
                {[["table", "Table"], ["board", "Board"], ["list", "List + rewrite"]].map(([k, l]) => (
                  <button key={k} onClick={() => setDView(k)} style={{ border: "none", borderRadius: 4, padding: "7px 14px", cursor: "pointer", fontSize: 13, background: dView === k ? t.cd : "transparent", color: dView === k ? t.tx : t.ts, boxShadow: dView === k ? "0 0 0 1px " + t.bd : "none" }}>
                    {l}
                  </button>
                ))}
              </div>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, marginBottom: 14 }}>
              <span style={{ fontSize: 12, color: t.ts, marginRight: "auto" }}>
                Saved in this browser only · {bucket.length} {bucket.length === 1 ? "draft" : "drafts"}
                {dView === "list" && bucket.some((b) => !b.content) && " · " + bucket.filter((b) => !b.content).length + " without an article (hidden here)"}
                {draftNotice && <b style={{ marginLeft: 10, color: t.sT }}>{draftNotice}</b>}
              </span>
              <Tip text="Download all saved articles as a JSON backup">
                <button
                  onClick={() => {
                    const res = exportDrafts(bucket);
                    if (!res.ok) setAiError(res.error);
                  }}
                  disabled={!bucket.length}
                  style={{ ...btnS(false), fontSize: 11, padding: "4px 10px", opacity: bucket.length ? 1 : 0.5, cursor: bucket.length ? "pointer" : "not-allowed" }}
                >
                  Export drafts
                </button>
              </Tip>
              <Tip text="Load articles from a JSON backup">
                <button onClick={() => importInputRef.current && importInputRef.current.click()} style={{ ...btnS(false), fontSize: 11, padding: "4px 10px" }}>
                  Import drafts
                </button>
              </Tip>
              <input ref={importInputRef} type="file" accept=".json,application/json" onChange={onImportFile} style={{ display: "none" }} />
              <button onClick={clearAllDrafts} disabled={!bucket.length} style={{ ...btnS(false), fontSize: 11, padding: "4px 10px", color: t.er, opacity: bucket.length ? 1 : 0.5, cursor: bucket.length ? "pointer" : "not-allowed" }}>
                Clear all
              </button>
            </div>
            {dView !== "list" ? draftsBrowse : !bucket.filter((b) => b.content).length ? (
              <div style={{ textAlign: "center", padding: 40, color: t.ts, border: "2px dashed " + t.bd, borderRadius: 12 }}>
                {"⭐ No articles yet. Generate one in \"Let's Generate!\""}
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                {bucket
                  .filter((b) => b.content)
                  .map((it, i) => {
                    const isSel = bpSelTitle === it.title;
                    return (
                      <div key={i} style={{ borderRadius: 12, background: t.cd, border: "1px solid " + t.bd, overflow: "hidden" }}>
                        <div onClick={() => setBpSelTitle(isSel ? null : it.title)} style={{ padding: "14px 18px", cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <div>
                            <div style={{ fontSize: 15, fontWeight: 600 }}>{it.title}</div>
                            <div style={{ fontSize: 12, color: t.ts, marginTop: 3 }}>
                              {it.service} · {wc(it.content).toLocaleString()} words
                              {savedLabel(it.savedAt)}
                            </div>
                          </div>
                          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                            <Tip text="Open full article view">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openFromBucket(it);
                                }}
                                style={{ ...btnS(false), fontSize: 11, padding: "4px 10px" }}
                              >
                                View
                              </button>
                            </Tip>
                            <Tip text={TOOLTIPS.download}>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  dlDoc(it);
                                }}
                                style={{ ...btnS(false), fontSize: 11, padding: "4px 10px" }}
                              >
                                ↓ DOC
                              </button>
                            </Tip>
                            <Tip text="Remove from bucket">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleBucket(it);
                                }}
                                style={{ ...btnS(false), fontSize: 11, padding: "4px 10px", color: t.er }}
                              >
                                Remove
                              </button>
                            </Tip>
                            <span style={{ fontSize: 12, color: t.ts }}>{isSel ? "▲" : "▼"}</span>
                          </div>
                        </div>

                        {isSel && (
                          <div style={{ padding: "0 18px 18px", borderTop: "1px solid " + t.bd }}>
                            <div style={{ ...secTitle, marginTop: 14, marginBottom: 10 }}>✏️ Rewrite Options</div>
                            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16, marginBottom: 16 }}>
                              <div style={{ minWidth: 0 }}>
                                <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 6, color: t.tt, letterSpacing: 0.2 }}>Tone</label>
                                <Tip block text={TOOLTIPS.tone}>
                                  <select
                                    value={bpTone}
                                    onChange={(e) => {
                                      setBpTone(e.target.value);
                                      setBpRewriteResult("");
                                      setBpRewriteDone(false);
                                    }}
                                    style={inpS}
                                  >
                                    {TONES.map((tn) => (
                                      <option key={tn}>{tn}</option>
                                    ))}
                                  </select>
                                </Tip>
                              </div>
                              <div style={{ minWidth: 0 }}>
                                <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 6, color: t.tt, letterSpacing: 0.2 }}>Min Chars</label>
                                <Tip block text={TOOLTIPS.minchars}>
                                  <input
                                    type="number"
                                    value={bpCharMin ?? ""}
                                    onChange={(e) => {
                                      setBpCharMin(e.target.value ? parseInt(e.target.value, 10) : null);
                                      setBpRewriteResult("");
                                      setBpRewriteDone(false);
                                    }}
                                    placeholder={String(Math.max(300, it.content.length - 300))}
                                    style={{ ...inpS, fontVariantNumeric: "tabular-nums", minHeight: 40 }}
                                  />
                                </Tip>
                              </div>
                              <div style={{ minWidth: 0 }}>
                                <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 6, color: t.tt, letterSpacing: 0.2 }}>Max Chars</label>
                                <Tip block text={TOOLTIPS.maxchars}>
                                  <input
                                    type="number"
                                    value={bpCharMax ?? ""}
                                    onChange={(e) => {
                                      setBpCharMax(e.target.value ? parseInt(e.target.value, 10) : null);
                                      setBpRewriteResult("");
                                      setBpRewriteDone(false);
                                    }}
                                    placeholder={String(it.content.length + 300)}
                                    style={inpS}
                                  />
                                </Tip>
                              </div>
                            </div>
                            <div style={{ marginBottom: 14 }}>
                              <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 6, color: t.tt, letterSpacing: 0.2 }}>Custom instructions (optional)</label>
                              <Tip block text="Extra instructions for this rewrite. They can change structure or emphasis but cannot change facts or numbers.">
                                <textarea
                                  value={bpCustom}
                                  maxLength={BP_CUSTOM_MAX}
                                  rows={4}
                                  onChange={(e) => {
                                    setBpCustom(e.target.value.slice(0, BP_CUSTOM_MAX));
                                    setBpRewriteResult("");
                                    setBpRewriteDone(false);
                                  }}
                                  placeholder="e.g. Make the introduction shorter, add a comparison table for pricing, soften the closing call to action"
                                  style={{ ...inpS, resize: "vertical", fontFamily: "inherit", lineHeight: 1.55, minHeight: 92, boxSizing: "border-box" }}
                                />
                              </Tip>
                              <div style={{ fontSize: 11, color: t.ts, marginTop: 4, textAlign: "right" }}>
                                {bpCustom.length}/{BP_CUSTOM_MAX}
                              </div>
                              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
                                {BP_CUSTOM_CHIPS.map((chip) => (
                                  <button
                                    key={chip}
                                    type="button"
                                    onClick={() => {
                                      const next = bpCustom ? bpCustom + "\n" + chip : chip;
                                      if (next.length > BP_CUSTOM_MAX) return;
                                      setBpCustom(next);
                                      setBpRewriteResult("");
                                      setBpRewriteDone(false);
                                    }}
                                    style={{ ...btnS(false), fontSize: 11, padding: "3px 8px" }}
                                  >
                                    {chip}
                                  </button>
                                ))}
                              </div>
                            </div>
                            <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
                              <Tip text={TOOLTIPS.rewrite}>
                                <button
                                  onClick={() => {
                                    setBpRewriteResult("");
                                    setBpRewriteDone(false);
                                    runBpRewrite(it);
                                  }}
                                  disabled={bpRewriting}
                                  style={{ ...btnS(true), opacity: bpRewriting ? 0.6 : 1, fontSize: 13 }}
                                >
                                  {bpRewriting ? "✨ Rewriting..." : "✨ Rewrite"}
                                </button>
                              </Tip>
                              {bpRewriteResult && !bpRewriting && !bpRewriteDone && (
                                <Tip text={TOOLTIPS.applyrewrite}>
                                  <button onClick={() => applyBpRewrite(it)} style={{ padding: "8px 18px", borderRadius: 8, border: "none", background: t.ok, color: isDark ? "#06281c" : "#fff", cursor: "pointer", fontSize: 13, fontWeight: 600 }}>
                                    Apply
                                  </button>
                                </Tip>
                              )}
                              {bpRewriteDone && <span style={{ fontSize: 13, color: t.sT, alignSelf: "center" }}>✓ Applied!</span>}
                            </div>
                            {bpRewriting && <Loader />}
                            {bpRewriteResult && !bpRewriting && (
                              <div style={{ borderRadius: 8, border: "1px solid " + t.bd, overflow: "hidden" }}>
                                <div style={{ padding: "8px 14px", borderBottom: "1px solid " + t.bd, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                  <span style={{ fontSize: 12, fontWeight: 600 }}>
                                    Preview · {bpRewriteResult.length} chars · {bpTone}
                                    {bpUsedCustom && (
                                      <span style={{ marginLeft: 8, fontSize: 10, fontWeight: 600, padding: "2px 6px", borderRadius: 4, border: "1px solid " + t.bd, color: t.ts }}>custom instructions applied</span>
                                    )}
                                  </span>
                                  <Tip text="Copy rewritten content">
                                    <button onClick={() => copyText(bpRewriteResult, setCopied, "bpCp_" + i)} style={{ ...btnS(false), fontSize: 11, padding: "3px 8px" }}>
                                      {copied === "bpCp_" + i ? "✓" : "Copy"}
                                    </button>
                                  </Tip>
                                </div>
                                <div style={{ padding: 14, maxHeight: 300, overflowY: "auto" }}>
                                  <Content text={bpRewriteResult} t={t} />
                                </div>
                                <GeoCheckCard content={bpRewriteResult} t={t} compact approvedNums={approvedNumbers(approvedFacts)} meta={{ primaryKeyword: it.primaryKeyword, blogType: it.blogType, userFacts: it.userFacts }} />
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        )}

        {tab === 4 && (() => {
          const lbl = { fontSize: 13, fontWeight: 650, color: t.hd, display: "block", marginBottom: 6 };
          const withText = bucket.filter((b) => b.content);
          const pasteMode = rvKey === "__paste";
          const ideas = [...rvDocNotes.map((c) => ({ label: "Word comment: " + (c.length > 34 ? c.slice(0, 34) + "..." : c), instruction: c.charAt(0).toUpperCase() + c.slice(1) + (/[.!?]$/.test(c) ? "" : ".") })), ...analyzeText(rvText)];
          const secList = splitSections(rvText);
          const before = rvHist.length ? rvHist[rvHist.length - 1] : "";
          const paneStyle = { ...card, padding: 0, display: "flex", flexDirection: "column", minWidth: 0, overflow: "hidden" };
          const paneHead = (title, text, extra) => (
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, padding: "12px 16px", borderBottom: "1px solid " + t.bd }}>
              <b style={secTitle}>{title}</b>
              <span style={{ fontSize: 12, color: t.ts }}>
                {wc(text).toLocaleString()} words · {text.length.toLocaleString()} chars{extra}
              </span>
            </div>
          );
          const paneBody = { padding: "14px 16px", whiteSpace: "pre-wrap", wordBreak: "break-word", fontSize: 13.5, lineHeight: 1.65, overflowY: "auto", maxHeight: "calc(100vh - 300px)", minHeight: 320, color: t.tx };
          return (
            <div>
              <div style={{ marginBottom: 16 }}>
                <b style={{ fontSize: 24, ...gradTitle }}>Revamp</b>
                <span style={{ color: t.ts, marginLeft: 10 }}>Tell the AI how to revise an article. Don&apos;t like it? Undo.</span>
              </div>
              <div style={{ display: "flex", gap: 24, alignItems: "stretch", flexWrap: "wrap" }}>
                <div style={{ ...card, flex: "0 0 400px", maxWidth: "100%", padding: 20, boxSizing: "border-box", alignSelf: "flex-start" }}>
                  <div style={{ marginBottom: 14 }}>
                    <label style={lbl}>Article to revamp</label>
                    <select value={rvKey} onChange={(e) => (e.target.value === "__paste" ? (setRvKey("__paste"), setRvSource(null), setRvInfo(null), setRvScope([]), setRvAiHints([]), setRvMeta(EMPTY_META), setRvDocNotes([]), setRvOrig(""), setRvText(""), setRvHist([]), setRvSaved(null)) : e.target.value === "__url" ? null : pickRevamp(e.target.value))} style={inpS}>
                      <option value="">Pick a draft...</option>
                      {withText.map((b) => (
                        <option key={b.title} value={b.title}>
                          {b.title}
                        </option>
                      ))}
                      <option value="__paste">Paste my own text</option>
                      {rvSource && <option value="__url">{rvSource.url ? "Imported: " : "File: "}{rvSource.host}</option>}
                    </select>
                  </div>
                  <div style={{ marginBottom: 14 }}>
                    <label htmlFor="rv-url" style={lbl}>
                      Import a published article
                    </label>
                    <div style={{ display: "flex", gap: 8 }}>
                      <input
                        id="rv-url"
                        type="url"
                        value={rvUrl}
                        onChange={(e) => setRvUrl(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && importRevampUrl()}
                        placeholder="https://www.callboxinc.com/blog/..."
                        style={{ ...inpS, flex: 1, minWidth: 0 }}
                      />
                      <button onClick={importRevampUrl} disabled={rvFetching || !rvUrl.trim()} style={{ ...btnS(false), flexShrink: 0, opacity: rvFetching || !rvUrl.trim() ? 0.5 : 1, cursor: rvFetching || !rvUrl.trim() ? "default" : "pointer" }}>
                        {rvFetching ? "Importing..." : "Import"}
                      </button>
                    </div>
                    {rvSource && (
                      <div style={{ fontSize: 11, color: t.ts, marginTop: 6 }}>
                        {rvSource.url ? "Imported from " : "Loaded from "}{rvSource.host}: {rvSource.title}
                      </div>
                    )}
                  </div>
                  {pasteMode && (
                    <div style={{ marginBottom: 14 }}>
                      <label style={lbl}>Your text</label>
                      <textarea
                        value={rvText}
                        onChange={(e) => {
                          setRvText(e.target.value);
                          setRvOrig(e.target.value);
                          setRvHist([]);
                        }}
                        rows={6}
                        onPaste={onRevampPaste}
                        placeholder="Paste the article here..."
                        style={{ ...inpS, resize: "vertical", fontFamily: "inherit", lineHeight: 1.5 }}
                      />
                    </div>
                  )}
                  <div style={{ marginBottom: 14 }}>
                    <label style={lbl}>Upload a Word document</label>
                    <div
                      onClick={() => rvFileRef.current && rvFileRef.current.click()}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setRvDrag(true);
                      }}
                      onDragLeave={() => setRvDrag(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setRvDrag(false);
                        importRevampFile(e.dataTransfer.files && e.dataTransfer.files[0]);
                      }}
                      style={{ border: "1.5px dashed " + (rvDrag ? t.ac : t.bd), background: rvDrag ? t.sf : t.ib, borderRadius: 8, padding: "14px 12px", textAlign: "center", cursor: "pointer", fontSize: 12.5, color: t.ts }}
                    >
                      {rvFileBusy ? "Reading..." : "Drop a .docx here, or click to choose a file"}
                      <div style={{ fontSize: 11, marginTop: 3 }}>Also works with .doc exports from this app, .html and .txt. Read in your browser, not uploaded.</div>
                    </div>
                    <input
                      ref={rvFileRef}
                      type="file"
                      accept=".docx,.doc,.html,.htm,.txt,.md"
                      style={{ display: "none" }}
                      onChange={(e) => {
                        const f = e.target.files && e.target.files[0];
                        e.target.value = "";
                        importRevampFile(f);
                      }}
                    />
                  </div>
                  <div style={{ marginBottom: 14 }}>
                    <label htmlFor="rv-instr" style={lbl}>
                      Instructions
                    </label>
                    <textarea
                      id="rv-instr"
                      value={rvInstr}
                      onChange={(e) => setRvInstr(e.target.value.slice(0, REVAMP_INSTR_MAX))}
                      rows={6}
                      placeholder={"e.g. Open with a short story, make the tone friendlier, add a stronger call to action, simplify the intro, turn section 3 into a list..."}
                      style={{ ...inpS, resize: "vertical", fontFamily: "inherit", lineHeight: 1.5 }}
                    />
                    <div style={{ fontSize: 11, color: t.ts, marginTop: 4 }}>
                      {rvInstr.length}/{REVAMP_INSTR_MAX} · Leave empty to just polish the writing. Numbers and claims are kept as they are.
                    </div>
                  </div>
                  {rvText.trim() && (
                    <div style={{ marginBottom: 14 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6, gap: 8 }}>
                        <span style={{ fontSize: 12, fontWeight: 600, color: t.tt }}>{ideas.length || rvAiHints.length ? "Ideas for this article (click to add)" : "Ideas"}</span>
                        <button onClick={suggestRevamp} disabled={rvHintBusy} style={{ ...btnS(false), fontSize: 11, padding: "3px 9px", opacity: rvHintBusy ? 0.5 : 1 }}>
                          {rvHintBusy ? "Reading..." : "✨ Ask AI for more"}
                        </button>
                      </div>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                        {[...ideas, ...rvAiHints].map((h, i) => {
                          const used = rvInstr.includes(h.instruction);
                          return (
                            <button key={h.label + i} title={h.instruction} onClick={() => addRvIdea(h.instruction)} style={{ border: "1px solid " + (used ? t.ac : t.bd), background: t.ib, color: used ? t.ac : t.tx, borderRadius: 999, padding: "4px 11px", fontSize: 12, cursor: "pointer" }}>
                              {used ? "✓ " : "+ "}
                              {h.label}
                            </button>
                          );
                        })}
                        {!ideas.length && !rvAiHints.length && <span style={{ fontSize: 12, color: t.ts }}>No obvious problems found. Ask the AI for ideas, or write your own instructions.</span>}
                      </div>
                    </div>
                  )}
                  {rvText.trim() && secList.length > 1 && (
                    <div style={{ marginBottom: 14 }}>
                      <span style={{ fontSize: 12, fontWeight: 600, color: t.tt, display: "block", marginBottom: 6 }}>Apply to</span>
                      <div style={{ display: "flex", background: t.ib, border: "1px solid " + t.bd, borderRadius: 6, padding: 2 }}>
                        {[[false, "Whole article"], [true, "Chosen sections"]].map(([v, l]) => (
                          <button key={l} onClick={() => setRvScopeOn(v)} style={{ flex: 1, border: "none", borderRadius: 4, padding: "6px 8px", cursor: "pointer", fontSize: 12, background: rvScopeOn === v ? t.cd : "transparent", color: rvScopeOn === v ? t.tx : t.ts, boxShadow: rvScopeOn === v ? "0 0 0 1px " + t.bd : "none" }}>
                            {l}
                          </button>
                        ))}
                      </div>
                      {rvScopeOn && (
                        <div style={{ marginTop: 8, maxHeight: 170, overflowY: "auto", border: "1px solid " + t.bd, borderRadius: 8, padding: "6px 10px", background: t.ib }}>
                          {secList.map((sc, i) => (
                            <label key={i} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5, padding: "3px 0", cursor: "pointer", color: t.tx }}>
                              <input type="checkbox" checked={rvScope.includes(i)} onChange={() => setRvScope((cur) => (cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i]))} />
                              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{sc.title}</span>
                            </label>
                          ))}
                        </div>
                      )}
                      <div style={{ fontSize: 11, color: t.ts, marginTop: 4 }}>{rvScopeOn ? "Sections you don't tick stay exactly as they are." : "The AI revises the entire article."}</div>
                    </div>
                  )}
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 16 }}>
                    <div style={{ minWidth: 0 }}>
                      <label style={{ ...lbl, fontSize: 12, fontWeight: 600, color: t.tt }}>Tone</label>
                      <select value={rvTone} onChange={(e) => setRvTone(e.target.value)} style={inpS}>
                        {REVAMP_TONES.map((tn) => (
                          <option key={tn}>{tn}</option>
                        ))}
                      </select>
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <label style={{ ...lbl, fontSize: 12, fontWeight: 600, color: t.tt }}>Length</label>
                      <select value={rvLen} onChange={(e) => setRvLen(e.target.value)} style={inpS}>
                        {REVAMP_LENGTHS.map(([k, l]) => (
                          <option key={k} value={k}>
                            {l}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <button onClick={runRevamp} disabled={rvBusy || !rvText.trim()} style={{ ...btnS(true), width: "100%", padding: "10px 14px", opacity: rvBusy || !rvText.trim() ? 0.55 : 1, cursor: rvBusy || !rvText.trim() ? "default" : "pointer" }}>
                    {rvBusy ? "Revamping..." : rvHist.length ? "✨ Revamp again" : "✨ Revamp"}
                  </button>
                  <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
                    <button onClick={undoRevamp} disabled={!rvHist.length || rvBusy} style={{ ...btnS(false), flex: 1, opacity: rvHist.length && !rvBusy ? 1 : 0.45, cursor: rvHist.length && !rvBusy ? "pointer" : "default" }}>
                      ↶ Undo{rvHist.length ? " (" + rvHist.length + ")" : ""}
                    </button>
                    <button onClick={resetRevamp} disabled={!rvHist.length || rvBusy} style={{ ...btnS(false), flex: 1, opacity: rvHist.length && !rvBusy ? 1 : 0.45, cursor: rvHist.length && !rvBusy ? "pointer" : "default" }}>
                      Back to original
                    </button>
                  </div>
                </div>

                <div style={{ flex: "1 1 480px", minWidth: 0, display: "flex", flexDirection: "column", gap: 12 }}>
                  {!rvText.trim() && !rvBusy && (
                    <div style={{ minHeight: 440, flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 50, borderRadius: 12, border: "2px dashed " + t.bd, background: t.sf, textAlign: "center", color: t.ts, boxSizing: "border-box" }}>
                      <div style={{ fontSize: 44, marginBottom: 14 }}>🪄</div>
                      <div style={{ fontSize: 17, fontWeight: 650, color: t.hd, maxWidth: 420 }}>Pick a draft or paste a URL, write your instructions, then press Revamp</div>
                    </div>
                  )}
                  {rvBusy && <Loader />}
                  {rvText.trim() && (
                    <>
                      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
                        <span style={{ fontSize: 12, color: t.ts, marginRight: "auto" }}>
                          {rvHist.length ? "Revamped " + rvHist.length + (rvHist.length === 1 ? " time" : " times") + ". Nothing is saved until you press Save." : "Original text. Nothing has changed yet."}
                        </span>
                        <button
                          onClick={() => {
                            navigator.clipboard && navigator.clipboard.writeText(rvText);
                            setRvCopied(true);
                            setTimeout(() => setRvCopied(false), 1500);
                          }}
                          style={{ ...btnS(false), fontSize: 12, padding: "5px 12px" }}
                        >
                          {rvCopied ? "Copied" : "Copy result"}
                        </button>
                        {rvSaved && (
                          <button onClick={undoSaveRevamp} style={{ ...btnS(false), fontSize: 12, padding: "5px 12px", color: t.wn }}>
                            ↶ Undo save
                          </button>
                        )}
                        {rvSource && (
                          <button
                            onClick={saveRevampAsNew}
                            disabled={!rvHist.length || rvMetaBusy}
                            style={{ padding: "6px 14px", borderRadius: 8, border: "none", background: t.ok, color: isDark ? "#06281c" : "#fff", cursor: rvHist.length && !rvMetaBusy ? "pointer" : "default", fontSize: 12, fontWeight: 600, opacity: rvHist.length && !rvMetaBusy ? 1 : 0.45 }}
                          >
                            {rvMetaBusy ? "Saving..." : "✓ Save as new draft"}
                          </button>
                        )}
                        {rvKey && !pasteMode && !rvSource && (
                          <button
                            onClick={saveRevamp}
                            disabled={!rvHist.length || rvMetaBusy}
                            style={{ padding: "6px 14px", borderRadius: 8, border: "none", background: t.ok, color: isDark ? "#06281c" : "#fff", cursor: rvHist.length && !rvMetaBusy ? "pointer" : "default", fontSize: 12, fontWeight: 600, opacity: rvHist.length && !rvMetaBusy ? 1 : 0.45 }}
                          >
                            {rvMetaBusy ? "Saving..." : "✓ Save to draft"}
                          </button>
                        )}
                      </div>
                      {rvInfo && rvHist.length > 0 && (() => {
                        const c = rvInfo.checks;
                        const st = c.stats || {};
                        const pill = (okk, text) => (
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 12, padding: "3px 10px", borderRadius: 999, border: "1px solid " + (okk ? t.ok : t.wn), color: okk ? t.ok : t.wn }}>
                            {okk ? "✓" : "!"} {text}
                          </span>
                        );
                        const has = (code) => c.failures.some((f) => f.code === code);
                        return (
                          <div style={{ ...card, padding: "10px 14px" }}>
                            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                              {pill(!has("new-figures") && !has("lost-figures"), has("new-figures") ? "New numbers found" : has("lost-figures") ? "A figure is missing" : "Numbers and facts unchanged")}
                              {pill(!has("callbox"), st.callboxOrig === 0 && st.callboxOut === 0 ? "No extra Callbox mentions" : "Callbox mentions " + (st.callboxOut ?? "-") + " of " + (st.callboxOrig ?? "-"))}
                              {pill(!has("length"), st.pct ? Math.round(st.pct * 100) + "% of original length" : "Length")}
                              <span style={{ fontSize: 12, color: t.ts }}>
                                Changed {rvInfo.changed.length} of {rvInfo.total} section{rvInfo.total === 1 ? "" : "s"}
                                {rvInfo.scoped ? " (" + rvInfo.scoped + " chosen)" : ""}
                                {rvInfo.attempts > 1 ? " · auto-corrected " + (rvInfo.attempts - 1) + "x" : ""}
                              </span>
                            </div>
                            {c.failures.length > 0 && (
                              <div style={{ fontSize: 12, color: t.wn, marginTop: 6 }}>
                                Could not fully fix: {c.failures.map((f) => f.msg).join(" ")} Check it before saving, or press Undo.
                              </div>
                            )}
                            {rvInfo.changed.length > 0 && rvInfo.changed.length < rvInfo.total && (
                              <div style={{ fontSize: 12, color: t.ts, marginTop: 6 }}>Changed: {rvInfo.changed.join(" · ")}</div>
                            )}
                          </div>
                        );
                      })()}
                      <div style={{ display: "grid", gridTemplateColumns: rvHist.length ? "repeat(auto-fit, minmax(300px, 1fr))" : "1fr", gap: 12, alignItems: "start" }}>
                        {rvHist.length > 0 && (
                          <div style={paneStyle}>
                            {paneHead("Before", before, "")}
                            <div style={paneBody}>{before}</div>
                          </div>
                        )}
                        <div style={{ ...paneStyle, borderColor: rvHist.length ? t.ac : t.bd }}>
                          {paneHead(rvHist.length ? "After" : "Original", rvText, rvHist.length ? " (" + (wc(rvText) - wc(before) >= 0 ? "+" : "") + (wc(rvText) - wc(before)) + " words)" : "")}
                          <div style={paneBody}>{rvText}</div>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          );
        })()}

        {tab === 3 && (() => {
          const GREEN = t.ok;
          const AMBER = t.wn;
          const RED = t.er;
          const rangeStatus = (v, lo, hi) => (!v ? ["", t.ts] : v > hi ? ["Over limit", RED] : v < lo ? ["Short", AMBER] : ["Optimal", GREEN]);
          const capStatus = (v, max) => (!v ? ["", t.ts] : v > max ? ["Over limit", RED] : v > max * 0.9 ? ["Near limit", AMBER] : ["Good", GREEN]);
          const wordStatus = !cStats.w ? ["", t.ts] : cStats.w > bt.max ? ["Over target", RED] : cStats.w < bt.min ? ["Under target", AMBER] : ["Within target", GREEN];
          const limits = [
            ["SEO meta title", counterMeta.length, 60, "chars", rangeStatus(counterMeta.length, 50, 60)],
            ["SEO meta description", counterDesc.length, 160, "chars", rangeStatus(counterDesc.length, 140, 160)],
            ["Blog length (" + bt.label + ", " + bt.min + "-" + bt.max + ")", cStats.w, bt.max, "words", wordStatus],
            ["LinkedIn post", cStats.c, 3000, "chars", capStatus(cStats.c, 3000)],
            ["X / Twitter post", cStats.c, 280, "chars", capStatus(cStats.c, 280)],
            ["Cold email subject (first line)", cExtra.firstLine, 50, "chars", capStatus(cExtra.firstLine, 50)],
          ];
          const grade = cExtra.grade;
          const stats = [
            ["Characters", cStats.c, "with spaces", "Total number of characters"],
            ["Words", cStats.w, "", "Total word count"],
            ["Sentences", cStats.s, cStats.s ? "avg " + Math.round(cStats.w / cStats.s) + " words" : "", "Estimated sentence count"],
            ["Paragraphs", cStats.p, "", "Blocks separated by a blank line"],
            ["~Min read", cStats.r, "at 200 wpm", "Estimated reading time in minutes"],
          ];
          return (
            <div>
              <div style={{ marginBottom: 16 }}>
                <b style={{ fontSize: 24, ...gradTitle }}>Char counter</b>
                <span style={{ color: t.ts, marginLeft: 10 }}>Check length against SEO and platform limits</span>
              </div>
              <div className="il-stagger" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 12, marginBottom: 16 }}>
                {stats.map(([l, v, sub, tip]) => (
                  <Tip block key={l} text={tip}>
                    <div style={{ ...card, padding: "14px 16px", cursor: "default", flex: 1 }}>
                      <div style={{ fontSize: 13, color: t.ts }}>{l}</div>
                      <div style={{ fontSize: 32, fontWeight: 600, margin: "6px 0", letterSpacing: -0.5, fontVariantNumeric: "tabular-nums" }}>{v.toLocaleString()}</div>
                      <div style={{ fontSize: 11, color: t.ts, minHeight: 15 }}>{sub}</div>
                    </div>
                  </Tip>
                ))}
              </div>
              <div style={{ display: "flex", gap: 20, flexWrap: "wrap", alignItems: "stretch" }}>
                <div style={{ ...card, flex: "3 1 520px", padding: 20, minWidth: 0 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10, gap: 8, flexWrap: "wrap" }}>
                    <b style={secTitle}>Content & SEO copy</b>
                    <button onClick={() => copyText(counterText, setCopied, "counterCopy")} disabled={!counterText} style={{ ...btnS(false), fontSize: 12, padding: "4px 10px", opacity: counterText ? 1 : 0.5 }}>
                      {copied === "counterCopy" ? "✓ Copied!" : "Copy text"}
                    </button>
                  </div>
                  {bucket.filter((b) => b.content).length > 0 && (
                    <div style={{ marginBottom: 12 }}>
                      <label style={{ fontSize: 12, color: t.ts, display: "block", marginBottom: 4 }}>Load from Bucket</label>
                      <Tip block text="Load a saved article into the counter">
                        <select
                          onChange={(e) => {
                            const it = bucket.find((b) => b.title === e.target.value);
                            if (it) {
                              setCounterText(it.content || "");
                              setCounterMeta(it.meta_title || "");
                              setCounterDesc(it.meta_description || "");
                            }
                          }}
                          style={inpS}
                          defaultValue=""
                        >
                          <option value="">-- Select --</option>
                          {bucket
                            .filter((b) => b.content)
                            .map((b, i) => (
                              <option key={i} value={b.title}>
                                {b.title}
                              </option>
                            ))}
                        </select>
                      </Tip>
                    </div>
                  )}
                  <textarea value={counterText} onChange={(e) => setCounterText(e.target.value)} placeholder="Paste content here..." style={{ ...inpS, minHeight: "max(260px, calc(100vh - 560px))", resize: "vertical", lineHeight: 1.7 }} />
                  <div style={{ marginTop: 12 }}>
                    <label style={{ fontSize: 12, color: t.ts, display: "block", marginBottom: 4 }}>Meta title ({counterMeta.length} / 60 chars)</label>
                    <input value={counterMeta} onChange={(e) => setCounterMeta(e.target.value)} style={inpS} />
                  </div>
                  <div style={{ marginTop: 12 }}>
                    <label style={{ fontSize: 12, color: t.ts, display: "block", marginBottom: 4 }}>Meta description ({counterDesc.length} / 160 chars)</label>
                    <textarea value={counterDesc} onChange={(e) => setCounterDesc(e.target.value)} rows={2} style={{ ...inpS, resize: "vertical", fontFamily: "inherit" }} />
                  </div>
                </div>
                <div style={{ ...card, flex: "1 1 340px", maxWidth: "100%", padding: 20, minWidth: 0 }}>
                  <b style={secTitle}>SEO & platform limits</b>
                  <div style={{ marginTop: 14 }}>
                    {limits.map(([label, v, max, unit, [txt, col]]) => (
                      <div key={label} style={{ marginBottom: 14 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                          <span>{label}</span>
                          <span style={{ color: t.ts, whiteSpace: "nowrap" }}>
                            {v.toLocaleString()} / {max.toLocaleString()} {unit}
                          </span>
                        </div>
                        <div style={{ height: 6, borderRadius: 3, background: t.bd, margin: "6px 0 2px", overflow: "hidden" }}>
                          <div style={{ height: "100%", width: Math.min(100, (v / max) * 100) + "%", background: col }} />
                        </div>
                        <div style={{ fontSize: 11, color: col, minHeight: 14 }}>{txt}</div>
                      </div>
                    ))}
                  </div>
                  <b style={{ ...secTitle, display: "block", margin: "6px 0 8px" }}>Top keywords & density</b>
                  <div style={{ marginBottom: 14 }}>
                    {cExtra.keywords.length === 0 ? (
                      <span style={{ color: t.ts, fontSize: 12 }}>Add text to see keywords</span>
                    ) : (
                      cExtra.keywords.map((k) => (
                        <span key={k.k} style={{ display: "inline-block", padding: "2px 9px", borderRadius: 5, fontSize: 11, background: t.ib, border: "1px solid " + t.bd, color: t.ts, margin: "0 4px 4px 0" }}>
                          {k.k} · {k.n} ({k.pct.toFixed(1)}%)
                        </span>
                      ))
                    )}
                  </div>
                  <div style={{ background: t.ib, border: "1px solid " + t.bd, borderRadius: 8, padding: 12, fontSize: 12 }}>
                    <b style={{ color: t.hd, fontWeight: 650 }}>Readability (estimate)</b>
                    <div style={{ color: t.ts, marginTop: 4 }}>
                      {grade == null ? "Appears once you add text." : "Flesch-Kincaid grade " + grade.toFixed(1) + ", from sentence length and syllables."}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}
      </div>
  );
}
