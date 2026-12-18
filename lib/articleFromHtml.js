// Dependency-free extractor: turns a published web page into the markdown shape the app uses
// ("## " sections, "> " callouts, "- " lists, markdown tables). Pure, so it can be tested.

const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "-", mdash: "-", hellip: "...", rsquo: "'", lsquo: "'", rdquo: '"', ldquo: '"', copy: "(c)", reg: "(R)", trade: "(TM)", bull: "-" };
export function decodeEntities(s) {
  return String(s || "").replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === "#") {
      const n = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : "";
    }
    return ENT[e.toLowerCase()] ?? m;
  });
}

const DROP = ["script", "style", "noscript", "svg", "iframe", "form", "nav", "footer", "aside", "button", "select", "template", "dialog", "canvas", "video", "audio", "figure"];

function stripBlocks(html) {
  let out = html.replace(/<!--[\s\S]*?-->/g, " ");
  for (const tag of DROP) {
    out = out.replace(new RegExp("<" + tag + "\\b[^>]*>[\\s\\S]*?</" + tag + ">", "gi"), " ");
  }
  return out;
}

// Contents of every balanced <tag>...</tag> (handles nesting of the same tag).
function innerAll(html, tag) {
  const re = new RegExp("<(/?)" + tag + "\\b[^>]*>", "gi");
  const out = [];
  let depth = 0;
  let start = -1;
  let m;
  while ((m = re.exec(html))) {
    if (m[1] === "") {
      if (depth === 0) start = m.index + m[0].length;
      depth++;
    } else if (depth > 0) {
      depth--;
      if (depth === 0 && start >= 0) out.push(html.slice(start, m.index));
    }
  }
  return out;
}

function textLen(h) {
  return decodeEntities(h.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim().length;
}

function pickContent(html) {
  const best = (list) => list.sort((a, b) => textLen(b) - textLen(a))[0];
  const art = innerAll(html, "article");
  if (art.length && textLen(best(art)) > 500) return best(art);
  const main = innerAll(html, "main");
  if (main.length && textLen(best(main)) > 500) return best(main);
  // common blog wrappers
  const wrap = [...html.matchAll(/<div\b[^>]*class="[^"]*\b(?:post-content|entry-content|article-body|blog-content|post-body|article-content|single-content|blog-post|rich-text)\b[^"]*"[^>]*>/gi)];
  for (const w of wrap) {
    const rest = html.slice(w.index);
    const inner = innerAll(rest, "div")[0];
    if (inner && textLen(inner) > 500) return inner;
  }
  const body = innerAll(html, "body")[0];
  return body || html;
}

const inline = (h) =>
  decodeEntities(
    h
      .replace(/<br\s*\/?>/gi, " ")
      .replace(/<img\b[^>]*>/gi, "")
      .replace(/<[^>]+>/g, "")
  )
    .replace(/\s+/g, " ")
    .trim();

function tableToMd(inner) {
  const rows = innerAll(inner, "tr").map((r) => [...r.matchAll(/<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]>/gi)].map((c) => inline(c[1]).replace(/\|/g, "/")));
  const good = rows.filter((r) => r.length && r.some(Boolean));
  if (good.length < 2) return "";
  const cols = Math.max(...good.map((r) => r.length));
  const pad = (r) => Array.from({ length: cols }, (_, i) => r[i] || "");
  const line = (r) => "| " + pad(r).join(" | ") + " |";
  return [line(good[0]), "| " + Array(cols).fill("---").join(" | ") + " |", ...good.slice(1).map(line)].join("\n");
}

export function metaTitle(html) {
  const og = html.match(/<meta[^>]+property=["']og:title["'][^>]*content=["']([^"']+)["']/i) || html.match(/<meta[^>]+content=["']([^"']+)["'][^>]*property=["']og:title["']/i);
  const h1 = html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
  const t = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const raw = (h1 && inline(h1[1])) || (og && decodeEntities(og[1])) || (t && inline(t[1])) || "";
  return raw.replace(/\s+[|\u2013\u2014-]\s+[^|\u2013\u2014-]{2,40}$/, "").trim().slice(0, 140);
}

export function metaDescription(html) {
  const tag = (re) => {
    const m = html.match(re);
    return m ? decodeEntities(m[1]).replace(/\s+/g, " ").trim() : "";
  };
  return (
    tag(/<meta[^>]+name=["']description["'][^>]*content=["']([^"']*)["']/i) ||
    tag(/<meta[^>]+content=["']([^"']*)["'][^>]*name=["']description["']/i) ||
    tag(/<meta[^>]+property=["']og:description["'][^>]*content=["']([^"']*)["']/i) ||
    ""
  );
}

const sameText = (a, b) => a.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim() === b.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

// A "## Title" right under the page title just repeats it.
export function dropLeadingTitle(text, title) {
  if (!title) return text;
  const lines = text.split("\n");
  const first = lines.findIndex((l) => l.trim());
  if (first >= 0 && /^##\s+/.test(lines[first]) && sameText(lines[first].replace(/^##\s+/, ""), title)) return lines.slice(first + 1).join("\n").trim();
  return text;
}

// The hero block of a landing or blog page: a small pill label, the big headline and one line under it.
// In the content team's sheet these are "H1" (pill), "H2" (headline) and "Description".
export function heroOf(html) {
  const m = /<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(html);
  if (!m) return null;
  const headline = inline(m[1]);
  if (!headline) return null;
  const before = html.slice(Math.max(0, m.index - 900), m.index);
  let eyebrow = "";
  const nodes = [...before.matchAll(/>([^<>]{3,90})</g)];
  const last = nodes[nodes.length - 1];
  if (last) {
    const lead = before.slice(Math.max(0, last.index - 260), last.index);
    const tail = before.slice(last.index + last[0].length);
    // it counts as a pill/eyebrow only when its own element looks like one and no paragraph sits between it and the h1
    if (/class="[^"]*(rounded-full|badge|pill|eyebrow|uppercase|tracking-)/i.test(lead) && !/<p\b/i.test(tail)) eyebrow = decodeEntities(last[1]).replace(/\s+/g, " ").trim();
  }
  const after = html.slice(m.index + m[0].length, m.index + m[0].length + 2500);
  const pm = /<p\b[^>]*>([\s\S]*?)<\/p>/i.exec(after);
  const d = pm ? inline(pm[1]) : "";
  return { eyebrow, headline, description: d.length >= 15 && d.length <= 300 ? d : "" };
}

// Word marks the bullet or number of a list paragraph with a "downlevel-revealed" block that is not a
// comment, so its glyph would leak into the text. Swap it for a private marker that says which kind it was.
function markGlyphs(html) {
  return html.replace(/<!\[if !supportLists\]>([\s\S]*?)<!\[endif\]>/gi, (m, g) => {
    const t = decodeEntities(g.replace(/<[^>]+>/g, "")).replace(/\s+/g, "");
    return /^(\d+|[a-z]|[ivxlc]+)[.)]$/i.test(t) ? "\u0003N\u0003" : "\u0003B\u0003";
  });
}

// Flatten nested lists: every <li> becomes its own closed item that carries its number (0 = bullet),
// so an item that contains a sub-list no longer swallows the first sub-item.
function normalizeLists(html) {
  const re = /<(\/?)(ul|ol|li)\b[^>]*>/gi;
  const stack = [];
  let out = "";
  let last = 0;
  let open = false;
  let m;
  while ((m = re.exec(html))) {
    out += html.slice(last, m.index);
    last = m.index + m[0].length;
    const closing = m[1] === "/";
    const tag = m[2].toLowerCase();
    if (tag === "li") {
      if (open) out += "</li>";
      open = false;
      if (!closing) {
        const top = stack[stack.length - 1];
        if (top) top.n++;
        out += '<li data-o="' + (top && top.ordered ? top.n : 0) + '">';
        open = true;
      }
    } else {
      if (open) out += "</li>";
      open = false;
      if (closing) stack.pop();
      else stack.push({ ordered: tag === "ol", n: 0 });
    }
  }
  return out + html.slice(last);
}

// Bold survives a paste as **text**, which the app renders. Google Docs wraps everything in a
// <b style="font-weight:normal">, so that wrapper must not count.
function boldMarks(h) {
  let s = h.replace(/<(strong|b)\b([^>]*)>([\s\S]*?)<\/\1>/gi, (m, t, a, inner) => (/font-weight:\s*(?:normal|[1-4]00)\b/i.test(a) ? inner : "\u0004" + inner + "\u0005"));
  s = s.replace(/<span\b[^>]*font-weight:\s*(?:bold|[6-9]00)\b[^>]*>([\s\S]*?)<\/span>/gi, "\u0004$1\u0005");
  return s;
}
function applyBold(s) {
  let out = "";
  let buf = "";
  let depth = 0;
  for (const ch of s) {
    if (ch === "\u0004") {
      if (depth === 0) {
        out += buf;
        buf = "";
      }
      depth++;
    } else if (ch === "\u0005") {
      if (depth > 0 && --depth === 0) {
        const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(buf);
        out += m[2] ? m[1] + "**" + m[2] + "**" + m[3] : m[1] + m[3];
        buf = "";
      }
    } else if (depth > 0) buf += ch;
    else out += ch;
  }
  return out + buf;
}
const inlineBold = (h) => applyBold(inline(boldMarks(h))).replace(/\*\*(\s+)\*\*/g, "$1").replace(/\s+/g, " ").trim();

// Returns { title, text, words, description, pageTitle, hero }. { paste: true } is for text copied
// out of Word or Google Docs: it keeps bold and numbering and never drops a paragraph as "boilerplate".
export function articleFromHtml(rawHtml, opts = {}) {
  const paste = !!opts.paste;
  const html = markGlyphs(String(rawHtml || ""));
  const title = metaTitle(html);
  const content = normalizeLists(pickContent(stripBlocks(html)));
  const blocks = [];
  const tokenRe = /<(h[1-6]|p|li|blockquote|table|pre)\b([^>]*)>([\s\S]*?)<\/\1>/gi;
  let m;
  let seenTitle = false;
  while ((m = tokenRe.exec(content))) {
    const tag = m[1].toLowerCase();
    const attrs = m[2] || "";
    const inner = m[3];
    if (tag === "table") {
      const md = tableToMd(inner);
      if (md) blocks.push(md);
      continue;
    }
    let txt = paste && !/^h[1-6]$/.test(tag) ? inlineBold(inner) : inline(inner);
    const glyph = /\u0003([NB])\u0003/.exec(txt);
    txt = txt.replace(/\u0003[NB]\u0003/g, "").trim();
    if (!txt) continue;
    if (tag === "p" && (glyph || /mso-list/i.test(attrs))) {
      blocks.push(glyph && glyph[1] === "N" ? "1. " + txt : "- " + txt);
      continue;
    }
    if (tag === "h1") {
      if (!seenTitle && txt.toLowerCase() === title.toLowerCase()) {
        seenTitle = true;
        continue;
      }
      blocks.push("## " + txt);
    } else if (tag === "h2") blocks.push("## " + txt);
    else if (/^h[3-6]$/.test(tag)) blocks.push("### " + txt);
    else if (tag === "li") {
      const o = /data-o="(\d+)"/.exec(attrs);
      blocks.push(o && o[1] !== "0" ? o[1] + ". " + txt : "- " + txt);
    }
    else if (tag === "blockquote") blocks.push("> " + txt);
    else if (txt.length > 1) blocks.push(txt);
  }
  // drop exact duplicates that sit next to each other and tiny boilerplate lines
  const clean = blocks.filter((b, i) => b !== blocks[i - 1] && (paste || !/^(share|tweet|read more|related posts?|subscribe|sign up|follow us)\b/i.test(b)) && b.length > 1);
  // join list items tightly, everything else with a blank line; numbered runs count 1, 2, 3...
  const kind = (b) => (/^- /.test(b) ? "ul" : /^\d+\. /.test(b) ? "ol" : "");
  let text = "";
  let num = 0;
  clean.forEach((b, i) => {
    const ordered = /^\d+\. /.test(b);
    num = ordered ? (i > 0 && /^\d+\. /.test(clean[i - 1]) ? num + 1 : 1) : 0;
    const line = ordered ? b.replace(/^\d+\. /, num + ". ") : b;
    text += (i === 0 ? "" : kind(b) && kind(b) === kind(clean[i - 1]) ? "\n" : "\n\n") + line;
  });
  text = dropLeadingTitle(text.trim(), title);
  const words = text ? text.split(/\s+/).length : 0;
  const pt = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return { title, text, words, description: metaDescription(html), pageTitle: pt ? inline(pt[1]).slice(0, 200) : "", hero: heroOf(stripBlocks(html)) };
}
