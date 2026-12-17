import { NextResponse } from "next/server";
import { fetchBlogPicks } from "../../../lib/blogPicks";

// The homepage's "Top Blog Picks for you". Never fails the page: on any problem it answers with no picks.
// The writer facts stay on the server (the write route uses them), so they are not sent to the browser.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { cycle, picks } = await fetchBlogPicks();
    return NextResponse.json({ cycle, picks: picks.map(({ facts, ...p }) => p) });
  } catch {
    return NextResponse.json({ cycle: null, picks: [] });
  }
}
