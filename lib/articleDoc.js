// The meta table and document HTML that the Idea Lab "Download .doc" and "Copy HTML" buttons produce.
// The drafter (callbox-draft-pusher) reads this table (H1, Slug, Meta Title, Meta Description, Primary
// Keyword) when it parses an uploaded doc. Shared with the server-side generator, whose result carries
// the same HTML so the weekly job feeds the drafter exactly what an uploaded doc would.

import { stripDashes } from "./textClean";
import { escHtml, blocksToHtml } from "./contentBlocks";
import { layoutFamily, LAYOUT_FAMILIES, slug } from "./graphicsPlan";

// A revamp saved next to the original gets a " (revamped)" suffix in the list; documents should not show it.
export const docTitle = (tp) => String((tp && tp.title) || "").replace(/ \(revamped( \d+)?\)$/, "");

export function metaTableHtml(tp) {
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
}

// metaTable + H1 + body, as the "Copy HTML" button builds it (no image placeholders).
export function articleDocHtml(tp) {
  const slg = tp.slug || slug(tp.primaryKeyword || tp.primary_keyword || tp.title || "article");
  return metaTableHtml({ ...tp, slug: slg }) + (tp.h2 ? "" : "<h1>" + escHtml(docTitle(tp)) + "</h1>\n") + blocksToHtml(tp.content || "");
}
