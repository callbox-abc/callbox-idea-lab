import { NextResponse } from "next/server";
import { generateArticle } from "../../../../lib/generateArticle";
import { GeminiConfigError } from "../../../../lib/gemini";
import { fetchBlogPicks } from "../../../../lib/blogPicks";

// Writes the full article for one of the homepage picks and returns the document HTML the screen's
// "Download .doc" produces (meta table + H1 + body), which is what the post auto-drafter parses.
//   POST { slug }   only a slug that is in the current picks is accepted, so this cannot be used to
//                   write anything else on our Gemini quota.
// Same writer, GEO rules and checks as the weekly post; promotion "low" like the weekly post (Callbox is
// named in the closing call to action plus at most once in the body).
export const runtime = "nodejs";
export const maxDuration = 300;
export const dynamic = "force-dynamic";

export async function POST(req) {
  let slug = "";
  try {
    slug = String((await req.json())?.slug || "");
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  let pick;
  try {
    pick = (await fetchBlogPicks()).picks.find((p) => p.slug === slug);
  } catch (e) {
    return NextResponse.json({ error: "Could not load the picks: " + e.message }, { status: 502 });
  }
  if (!pick) return NextResponse.json({ error: "That pick is no longer on the list. Refresh the page." }, { status: 404 });
  try {
    const out = await generateArticle({
      title: pick.headline,
      primaryKeyword: pick.primaryKeyword,
      secondaryKeywords: pick.secondaryKeywords.join(", "),
      blogType: pick.blogType,
      category: "Lead Generation",
      userFacts: pick.facts,
      promotion: "low",
    });
    // The slug that was checked against the live site is the one the document carries.
    const html = out.html.replace(/(<b>Slug<\/b><\/td><td>)[^<]*(<\/td>)/i, "$1" + pick.slug + "$2");
    return NextResponse.json({ html, title: pick.headline, slug: pick.slug, failures: out.failures, attempts: out.attempts });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: err instanceof GeminiConfigError ? 500 : 502 });
  }
}
