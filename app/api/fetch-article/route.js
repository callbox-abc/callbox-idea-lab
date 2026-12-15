import { NextResponse } from "next/server";
import { checkPublicUrl } from "../../../lib/safeUrl";
import { articleFromHtml } from "../../../lib/articleFromHtml";

export const runtime = "nodejs";
export const maxDuration = 30;

const TIMEOUT_MS = 10000;
const MAX_BYTES = 3 * 1024 * 1024;
const MAX_REDIRECTS = 4;

async function readLimited(res) {
  const reader = res.body.getReader();
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > MAX_BYTES) {
      try {
        await reader.cancel();
      } catch {}
      throw new Error("That page is too large to import.");
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

export async function POST(req) {
  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Bad request." }, { status: 400 });
  }
  let current = await checkPublicUrl(body && body.url);
  if (!current.ok) return NextResponse.json({ error: current.error }, { status: 400 });

  try {
    let res;
    // Follow redirects by hand so every hop is checked against the public-address rules.
    for (let hop = 0; ; hop++) {
      res = await fetch(current.url, {
        redirect: "manual",
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: { "User-Agent": "Mozilla/5.0 (compatible; IdeaLabImporter/1.0)", Accept: "text/html,application/xhtml+xml" },
      });
      if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
        if (hop >= MAX_REDIRECTS) return NextResponse.json({ error: "That link redirects too many times." }, { status: 400 });
        const next = await checkPublicUrl(new URL(res.headers.get("location"), current.url).toString());
        if (!next.ok) return NextResponse.json({ error: next.error }, { status: 400 });
        current = next;
        continue;
      }
      break;
    }
    if (!res.ok) return NextResponse.json({ error: "The site answered with an error (" + res.status + "). It may block automated access." }, { status: 502 });
    const type = res.headers.get("content-type") || "";
    if (!/text\/html|application\/xhtml/i.test(type)) return NextResponse.json({ error: "That link isn't a web page." }, { status: 415 });
    const html = await readLimited(res);
    const { title, text, words, description, pageTitle, hero } = articleFromHtml(html);
    if (words < 80) return NextResponse.json({ error: "Couldn't find an article on that page. It may load its text with JavaScript or be behind a login." }, { status: 422 });
    return NextResponse.json({ title, text, words, description, pageTitle, hero, host: current.url.hostname });
  } catch (e) {
    const msg = e && e.name === "TimeoutError" ? "The site took too long to respond." : (e && e.message) || "Couldn't fetch that page.";
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
