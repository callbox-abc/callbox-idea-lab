import { clampMeta, LIMITS } from "./postCheck";
import { stripLabel } from "./metaBlock";

// h1 / h2 / heroDescription are the landing-page hero (pill label, headline, line under it) when a page was imported.
export const EMPTY_META = { meta_title: "", meta_description: "", primaryKeyword: "", slug: "", excerpt: "", h1: "", h2: "", heroDescription: "" };

export const slugify = (s) =>
  String(s || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .split("-")
    .slice(0, 8)
    .join("-");

export const metaMissing = (m) => ["meta_title", "meta_description", "primaryKeyword"].filter((k) => !String((m && m[k]) || "").trim());

export function buildMetaPrompt(title, text) {
  return (
    "You are a senior B2B SEO editor. Write the page details for this article. Rules: primary_keyword is the 2 to 5 word phrase a buyer would search, lowercase, taken from what the article is about. " +
    "meta_title is " + LIMITS.metaTitleMin + " to " + LIMITS.metaTitle + " characters with the primary keyword near the front. " +
    "meta_description is " + LIMITS.metaDescMin + " to " + LIMITS.metaDescription + " characters, includes the primary keyword and an action verb, and ends with a period. " +
    "slug is 3 to 5 lowercase hyphenated words including the primary keyword. Use only facts that are in the article. Do not use dashes (hyphens are fine only inside the slug). Count characters before you answer. " +
    'Respond with ONLY JSON: {"primary_keyword":"","meta_title":"","meta_description":"","slug":""}.\n\nTITLE: ' +
    title +
    "\n\nARTICLE:\n" +
    String(text).slice(0, 9000)
  );
}

// Turn the model's JSON into clean meta fields.
export function cleanMeta(parsed, title) {
  const p = parsed && typeof parsed === "object" ? parsed : {};
  const str = (v, field) => (typeof v === "string" ? stripLabel(v.trim(), field) : "");
  const c = clampMeta(str(p.meta_title, "meta_title"), str(p.meta_description, "meta_description"));
  const kw = str(p.primary_keyword || p.primaryKeyword, "primaryKeyword").toLowerCase().slice(0, 80);
  return { meta_title: c.title, meta_description: c.description, primaryKeyword: kw, slug: slugify(str(p.slug, "slug") || kw || title) };
}

// Fill only the empty fields so values a person wrote are never overwritten (unless overwrite is true).
export function mergeMeta(current, fresh, overwrite = false) {
  const out = { ...EMPTY_META, ...current };
  for (const k of ["meta_title", "meta_description", "primaryKeyword", "slug"]) {
    if (overwrite || !String(out[k] || "").trim()) out[k] = fresh[k] || out[k];
  }
  return out;
}

export function metaWarnings(m) {
  const w = [];
  const t = String((m && m.meta_title) || "").length;
  const d = String((m && m.meta_description) || "").length;
  if (t && t > 60) w.push("Meta title is " + t + " characters (max 60).");
  if (d && d > 160) w.push("Meta description is " + d + " characters (max 160).");
  return w;
}
