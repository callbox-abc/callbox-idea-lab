// "Top Blog Picks for you": the 5 extra blog angles the Monday Inquiry Insights job keeps next to its
// featured post. They live in the case study generator app (Supabase); this reads them server to server
// with the secret both apps already share (GENERATE_API_SECRET here, IDEA_LAB_API_SECRET there).
// Env: GENERATOR_URL (the generator's address). Without it, or when it does not answer, there are no picks
// and the homepage simply leaves the section out.

const BLOG_TYPES = new Set(["listicle", "howto", "article", "strategy"]);

// The last good answer is kept in memory and shown if the generator is slow or down, and the generator
// itself is asked at most every 10 minutes (the picks only change on Mondays or when someone makes them).
const FRESH_MS = 10 * 60 * 1000;
let last = null; // { at, value }

export async function fetchBlogPicks() {
  if (last && Date.now() - last.at < FRESH_MS) return last.value;
  try {
    const value = await loadBlogPicks();
    if (value.configured) last = { at: Date.now(), value };
    return value;
  } catch (e) {
    if (last) return last.value;
    throw e;
  }
}

async function loadBlogPicks() {
  const base = String(process.env.GENERATOR_URL || "").trim().replace(/\/+$/, "");
  const secret = process.env.GENERATE_API_SECRET;
  if (!base || !secret) return { cycle: null, picks: [], configured: false };
  const res = await fetch(base + "/api/blog-picks", { headers: { Authorization: "Bearer " + secret }, signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error("The picks service answered " + res.status + ".");
  const j = await res.json();
  const picks = (Array.isArray(j.picks) ? j.picks : [])
    .filter((p) => p && p.headline && p.primaryKeyword && p.slug && BLOG_TYPES.has(p.blogType))
    .slice(0, 5)
    .map((p) => ({
      slug: String(p.slug),
      headline: String(p.headline),
      primaryKeyword: String(p.primaryKeyword),
      secondaryKeywords: Array.isArray(p.secondaryKeywords) ? p.secondaryKeywords.map(String) : [],
      angle: String(p.angle || ""),
      blogType: p.blogType,
      themeLabel: String(p.themeLabel || ""),
      facts: String(p.facts || ""),
    }));
  return { cycle: j.cycle || null, picks, configured: true };
}
