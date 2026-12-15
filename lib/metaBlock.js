// Finds the "page details" block that SEO docs carry above the article (H1, Meta title, Meta
// description, Slug...) and takes it out of the text so it is kept as data, not revised as copy.

const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();

const KEY = {
  h1: ["h1", "title", "page title", "article title", "blog title"],
  h2: ["h2", "h2 max 60 char", "h2 max 60 chars", "hero headline", "headline", "sub headline", "subheadline", "subheading"],
  heroDescription: ["hero description", "hero text", "hero subtext", "subtext"],
  meta_title: ["meta title", "seo title", "title tag", "metatitle"],
  meta_description: ["meta description", "seo description", "description", "meta desc", "metadescription"],
  excerpt: ["excerpt", "summary", "short description"],
  slug: ["slug", "url slug", "url", "permalink", "page url", "path"],
  primaryKeyword: ["primary keyword", "focus keyword", "main keyword", "target keyword", "keyword", "focus keyphrase", "primary keyphrase"],
};
const IGNORED = ["secondary keywords", "secondary keyword", "keywords", "category", "categories", "tags", "tag", "author", "date", "publish date", "status", "featured graphic layout", "inline graphic layouts", "featured image", "featured graphic", "word count", "canonical", "canonical url", "reading time", "cta", "audience", "tone", "search intent", "schema"];
const LABEL_TO_FIELD = {};
for (const [field, labels] of Object.entries(KEY)) labels.forEach((l) => (LABEL_TO_FIELD[l] = field));

const fieldOf = (label) => LABEL_TO_FIELD[norm(label)] || (IGNORED.includes(norm(label)) ? "_ignored" : null);

// "Slug /lead-generation/x/" or "Meta description: Compare..." -> the value without its own label.
// Only the field's own label is removed, and a bare one-word label needs a delimiter (":" "-" "|")
// or, for slugs, a following "/", so a real title like "Keyword research for ABM" is left alone.
export function stripLabel(value, field) {
  let v = String(value || "").trim();
  const own = field ? KEY[field] || [] : Object.values(KEY).flat();
  for (let n = 0; n < 2; n++) {
    let hit = false;
    for (const l of [...own].sort((a, b) => b.length - a.length)) {
      const body = l.replace(/ /g, "[\\s_-]*");
      const multi = /\s/.test(l);
      const re = new RegExp("^" + body + (multi ? "(?=[\\s:=|\\u2013\\u2014-]|$)" : "(?=\\s*[:=|\\u2013\\u2014]|\\s+-\\s|\\s*(?:\\/|https?:))") + "\\s*[:=|\\u2013\\u2014-]*\\s*", "i");
      if (re.test(v) && v.replace(re, "").trim().length >= 2) {
        v = v.replace(re, "").trim();
        hit = true;
        break;
      }
    }
    if (!hit) break;
  }
  return v;
}

const HEADER_LINE = /^(#{1,6}\s*)?(seo\b.{0,40}|content metadata|metadata|meta ?data|page details|page info|seo (?:&|and) content metadata|article details|post details)\s*:?\s*$/i;

function parseTable(lines, start) {
  let i = start;
  const rows = [];
  while (i < lines.length && /^\|/.test(lines[i])) {
    if (!/^\|\s*:?-{2,}/.test(lines[i])) rows.push(lines[i].replace(/^\|\s*|\s*\|\s*$/g, "").split(/\s*\|\s*/));
    i++;
  }
  return { rows, end: i };
}

// Returns { text, meta, h1 } where meta has meta_title, meta_description, excerpt, slug, primaryKeyword.
export function extractMetaBlock(text) {
  const lines = String(text || "").split("\n");
  const limit = Math.min(lines.length, 60);
  for (let s = 0; s < limit; s++) {
    if (!/^\|/.test(lines[s])) continue;
    const { rows, end } = parseTable(lines, s);
    const fields = rows.map((r) => fieldOf(r[0]));
    const known = fields.filter((f) => f && f !== "_ignored" && f !== "h1" && f !== "h2");
    if (rows.length >= 2 && fields.filter(Boolean).length >= 2 && known.length >= 1) return take(lines, s, end, rows, fields);
    s = end;
  }
  // "Label: value" lines at the very top
  let s = 0;
  while (s < lines.length && !lines[s].trim()) s++;
  const rows = [];
  let e = s;
  while (e < lines.length) {
    const m = lines[e].match(/^([A-Za-z0-9 &]{2,30})\s*[:=]\s*(.+)$/);
    if (m && fieldOf(m[1])) rows.push([m[1], m[2]]);
    else if (lines[e].trim() && !(rows.length === 0 && HEADER_LINE.test(lines[e].trim()))) break;
    e++;
  }
  const fields = rows.map((r) => fieldOf(r[0]));
  if (rows.length >= 2 && fields.some((f) => f && f !== "_ignored" && f !== "h1" && f !== "h2")) return take(lines, s, e, rows, fields);
  return { text: String(text || ""), meta: null, h1: "" };
}

function take(lines, s, end, rows, fields) {
  const meta = { meta_title: "", meta_description: "", excerpt: "", slug: "", primaryKeyword: "", h1: "", h2: "", heroDescription: "" };
  let h1 = "";
  rows.forEach((r, k) => {
    let f = fields[k];
    // a bare "Description" row next to a "Meta description" row is the hero line, not the meta description
    if (f === "meta_description" && norm(r[0]) === "description" && fields.some((x, j) => x === "meta_description" && norm(rows[j][0]) !== "description")) f = "heroDescription";
    const v = stripLabel(r.slice(1).join(" | ").trim(), f === "_ignored" ? undefined : f);
    if (!f || f === "_ignored") return;
    if (f === "h1") h1 = v;
    else if (f === "h2") meta.h2 = meta.h2 || v;
    else if (!meta[f]) meta[f] = v;
  });
  // With an H2 row, the H1 row is the small pill label and the H2 is the real headline.
  if (meta.h2) meta.h1 = h1;
  else h1 = h1 || "";
  // also remove the label line right above ("SEO & CONTENT METADATA") and the blank lines around
  let from = s;
  let p = s - 1;
  while (p >= 0 && !lines[p].trim()) p--;
  if (p >= 0 && HEADER_LINE.test(lines[p].trim())) from = p;
  const text = [...lines.slice(0, from), ...lines.slice(end)].join("\n").replace(/^\s+/, "").replace(/\n{3,}/g, "\n\n");
  return { text, meta, h1: meta.h2 || h1 };
}
