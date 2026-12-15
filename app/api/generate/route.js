import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { generateArticle } from "../../../lib/generateArticle";
import { GeminiConfigError } from "../../../lib/gemini";

// Server-to-server article generation for the weekly "Inquiry Insights" job: same prompt, GEO rules
// and validate-and-repair loop as the screen (lib/generateArticle.js).
//   POST { title, primaryKeyword, blogType, secondaryKeywords?, category?, userFacts?, approvedFacts?, promotion?: "low" }
//   Authorization: Bearer <GENERATE_API_SECRET>
// Without GENERATE_API_SECRET set the route is closed (it spends Gemini quota).
export const runtime = "nodejs";
export const maxDuration = 300;
export const dynamic = "force-dynamic";

const BLOG_TYPES = new Set(["listicle", "howto", "article", "strategy"]);

function authorized(req) {
  const secret = process.env.GENERATE_API_SECRET;
  if (!secret) return false;
  const given = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const a = Buffer.from(given);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(req) {
  if (!authorized(req)) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  if (!BLOG_TYPES.has(body?.blogType)) return NextResponse.json({ error: "blogType must be listicle, howto, article or strategy." }, { status: 400 });
  try {
    return NextResponse.json(await generateArticle(body));
  } catch (err) {
    const bad = /is required/.test(err.message);
    return NextResponse.json({ error: err.message }, { status: bad ? 400 : err instanceof GeminiConfigError ? 500 : 502 });
  }
}
