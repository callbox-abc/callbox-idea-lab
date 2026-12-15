import { articleFromHtml, dropLeadingTitle } from "./articleFromHtml";
import { docxToArticle } from "./docxText";
import { extractMetaBlock } from "./metaBlock";

// Pull the page-details block (H1, Meta title, Slug...) out of the article text and keep it as data.
export function stripMetaTable(r) {
  const x = extractMetaBlock(r.text);
  if (!x.meta) return r;
  return { ...r, title: x.h1 || r.title, text: x.text.trim(), words: x.text.trim() ? x.text.trim().split(/\s+/).length : 0, meta: x.meta };
}

export const MAX_FILE_BYTES = 5 * 1024 * 1024;

// Turn an uploaded file into { title, text, words }. Supports .docx, Word-style .doc that is really
// HTML (what this app exports), .html, .txt and .md. Throws a readable Error otherwise.
export async function readArticleFile(file) {
  if (!file) throw new Error("No file chosen.");
  if (file.size > MAX_FILE_BYTES) throw new Error("That file is larger than 5 MB.");
  const buf = await file.arrayBuffer();
  const head = new Uint8Array(buf.slice(0, 8));
  const name = (file.name || "").replace(/\.[a-z0-9]+$/i, "");
  let r;
  if (head[0] === 0x50 && head[1] === 0x4b) r = await docxToArticle(buf);
  else if (head[0] === 0xd0 && head[1] === 0xcf) throw new Error("This is an old binary .doc file. Open it in Word and use Save As .docx, then upload that.");
  else {
    const txt = new TextDecoder("utf-8").decode(buf).replace(/^\ufeff/, "");
    if (/^\s*(<!doctype|<html|<head|<body|<\?xml)/i.test(txt) || /<html[\s>]/i.test(txt.slice(0, 2000))) r = articleFromHtml(txt);
    else if (/^MIME-Version:/i.test(txt)) throw new Error("This is a Word web-archive file. Open it in Word and use Save As .docx, then upload that.");
    else {
      const t = txt.replace(/\r\n?/g, "\n").trim();
      r = { title: "", text: t, words: t ? t.split(/\s+/).length : 0 };
    }
  }
  r = stripMetaTable(r);
  r.text = dropLeadingTitle(r.text, r.title);
  r.words = r.text ? r.text.split(/\s+/).length : 0;
  if (!r.meta && r.description) r.meta = { meta_title: r.pageTitle || "", meta_description: r.description, primaryKeyword: "", slug: "" };
  if (r.words < 30) throw new Error("Couldn't find enough text in that file.");
  return { ...r, title: r.title || name, meta: r.meta || {}, comments: r.comments || [] };
}
