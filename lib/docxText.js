import { decodeEntities } from "./articleFromHtml";

// Read the text of a .docx (a zip of XML files) with no dependencies, in the browser or Node.
// Only "word/document.xml" is read. Output is the app's markdown shape.

const MAX_XML_BYTES = 20 * 1024 * 1024;

async function inflateRaw(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  const reader = stream.getReader();
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > MAX_XML_BYTES) {
      try {
        await reader.cancel();
      } catch {}
      throw new Error("That document is too large to read.");
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let o = 0;
  for (const c of chunks) {
    out.set(c, o);
    o += c.length;
  }
  return out;
}

async function readZipEntry(buf, wanted, optional = false) {
  const dv = new DataView(buf);
  const bytes = new Uint8Array(buf);
  let eocd = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("That file isn't a valid .docx.");
  const count = dv.getUint16(eocd + 10, true);
  let p = dv.getUint32(eocd + 16, true);
  const dec = new TextDecoder();
  for (let n = 0; n < count; n++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const method = dv.getUint16(p + 10, true);
    const csize = dv.getUint32(p + 20, true);
    const nameLen = dv.getUint16(p + 28, true);
    const extraLen = dv.getUint16(p + 30, true);
    const commentLen = dv.getUint16(p + 32, true);
    const local = dv.getUint32(p + 42, true);
    const name = dec.decode(bytes.subarray(p + 46, p + 46 + nameLen));
    if (name === wanted) {
      const lnameLen = dv.getUint16(local + 26, true);
      const lextraLen = dv.getUint16(local + 28, true);
      const start = local + 30 + lnameLen + lextraLen;
      const data = bytes.subarray(start, start + csize);
      if (method === 0) return dec.decode(data);
      if (method === 8) return dec.decode(await inflateRaw(data));
      throw new Error("That .docx uses an unsupported compression.");
    }
    p += 46 + nameLen + extraLen + commentLen;
  }
  if (optional) return null;
  throw new Error("That file doesn't look like a Word document.");
}

const attr = (xml, re) => (xml.match(re) || [])[1] || "";
function paraText(p) {
  const parts = [...p.matchAll(/<w:t\b[^>]*>([\s\S]*?)<\/w:t>|<w:(?:tab|br|cr)\b[^>]*\/>/g)].map((m) => (m[1] === undefined ? " " : m[1]));
  return decodeEntities(parts.join("")).replace(/\s+/g, " ").trim();
}

function tableMd(tbl) {
  const rows = [...tbl.matchAll(/<w:tr\b[\s\S]*?<\/w:tr>/g)].map((r) => [...r[0].matchAll(/<w:tc\b[\s\S]*?<\/w:tc>/g)].map((c) => paraText(c[0].replace(/<\/w:p>/g, " </w:p>")).replace(/\|/g, "/")));
  const good = rows.filter((r) => r.length && r.some(Boolean));
  if (good.length < 2) return "";
  const cols = Math.max(...good.map((r) => r.length));
  const pad = (r) => Array.from({ length: cols }, (_, i) => r[i] || "");
  const line = (r) => "| " + pad(r).join(" | ") + " |";
  return [line(good[0]), "| " + Array(cols).fill("---").join(" | ") + " |", ...good.slice(1).map(line)].join("\n");
}

export function documentXmlToArticle(xml) {
  const body = (xml.match(/<w:body\b[^>]*>([\s\S]*)<\/w:body>/) || [0, xml])[1];
  const items = [...body.matchAll(/<w:tbl\b[\s\S]*?<\/w:tbl>|<w:p\b[\s\S]*?<\/w:p>|<w:p\b[^>]*\/>/g)].map((m) => m[0]);
  const parsed = items.map((it) => {
    if (it.startsWith("<w:tbl")) return { kind: "table", text: tableMd(it) };
    const style = attr(it, /<w:pStyle\b[^>]*w:val="([^"]*)"/);
    const lvl = /^(?:heading|titre|überschrift|encabezado)\s*(\d)$/i.exec(style.replace(/\s+/g, " ")) || /^heading(\d)$/i.exec(style);
    return { kind: "p", text: paraText(it), level: /^title$/i.test(style) ? 0 : lvl ? Number(lvl[1]) : null, list: /<w:numPr\b/.test(it) || /^list/i.test(style), quote: /^(quote|intensequote)$/i.test(style) };
  });
  const h1 = parsed.filter((x) => x.kind === "p" && x.level === 1 && x.text).length;
  const h2 = parsed.filter((x) => x.kind === "p" && x.level === 2 && x.text).length;
  const h1IsTitle = h1 === 1 && h2 > 0;
  let title = "";
  const blocks = [];
  for (const x of parsed) {
    if (x.kind === "table") {
      if (x.text) blocks.push(x.text);
      continue;
    }
    if (!x.text) continue;
    if (x.level === 0 || (x.level === 1 && h1IsTitle && !title)) {
      if (!title) title = x.text;
      else blocks.push("## " + x.text);
    } else if (x.level === 1) blocks.push("## " + x.text);
    else if (x.level === 2) blocks.push(h1IsTitle || h1 === 0 ? "## " + x.text : "### " + x.text);
    else if (x.level >= 3) blocks.push("### " + x.text);
    else if (x.list) blocks.push("- " + x.text);
    else if (x.quote) blocks.push("> " + x.text);
    else blocks.push(x.text);
  }
  let text = "";
  blocks.forEach((b, i) => {
    text += (i === 0 ? "" : b.startsWith("- ") && blocks[i - 1].startsWith("- ") ? "\n" : "\n\n") + b;
  });
  text = text.trim();
  if (!title) {
    const first = blocks.find((b) => !/^(#|>|-|\|)/.test(b) && b.length < 140);
    title = first || "";
  }
  return { title, text, words: text ? text.split(/\s+/).length : 0 };
}

// Reviewer comments in the margin often hold the real editing instructions.
export function commentsFromXml(xml) {
  return [...String(xml || "").matchAll(/<w:comment\b[\s\S]*?<\/w:comment>/g)].map((m) => paraText(m[0].replace(/<\/w:p>/g, " </w:p>"))).filter((t) => t.length > 3).slice(0, 8);
}

export async function docxToArticle(arrayBuffer) {
  const article = documentXmlToArticle(await readZipEntry(arrayBuffer, "word/document.xml"));
  let comments = [];
  try {
    comments = commentsFromXml(await readZipEntry(arrayBuffer, "word/comments.xml", true));
  } catch {
    comments = [];
  }
  return { ...article, comments };
}
