// Category boundaries for roundups and comparisons (checklist Task 7).
// Edit these lists to change who counts as a peer and what counts as a tool.
export const PEER_AGENCIES = ["Belkins", "CIENCE", "Martal Group"];
export const TOOLS_WE_USE = ["HubSpot", "LinkedIn Campaign Manager"];
// Software names that must never appear as a row in a provider comparison table.
export const TOOL_NAMES = ["HubSpot", "LinkedIn Campaign Manager", "Salesforce", "Apollo", "ZoomInfo", "Outreach", "Salesloft", "Semrush", "Mailchimp", "Zoho"];

// Words that really mean "this article ranks or compares options".
export const ROUNDUP_CUE_RE = /\b(best|top\s*\d*|vs\.?|versus|compar\w*|alternatives?|ranking|leaderboard|roundup)\b/i;
// Words that usually only name the audience ("... for Cybersecurity Companies"). They make a title a
// roundup only for the Listicle type, never on their own: a How-To for "companies" is not a ranking.
export const AUDIENCE_RE = /\b(providers?|agencies|companies)\b/i;
const LISTICLE_RE = /^listicle$/i;
// blogType may be the id ("listicle") or the display label ("Listicle").
export const isRoundup = (title, blogType) => LISTICLE_RE.test(String(blogType || "")) || ROUNDUP_CUE_RE.test(String(title || ""));

export const ROUNDUP_TABLE_HEADERS = ["Provider / Strategy", "Best For", "Target Deal Size", "Pricing Model / Cost", "Avg Conversion Rate"];

export function peerBlock() {
  return (
    "PEER SET (this article compares providers):\n" +
    "- Compare Callbox only against B2B lead generation and SDR agencies. The approved peers are: " + PEER_AGENCIES.join(", ") + ", Callbox itself. Do not name any other agency.\n" +
    "- Software is never a peer. If you mention tools, put them under a separate heading or table labeled \"Tech Stack / Tools We Use\" (for example " + TOOLS_WE_USE.join(", ") + ") and describe them as tools Callbox uses, not as alternatives to Callbox.\n" +
    "- PUBLISHER DISCLOSURE: Directly above the provider comparison table, include a visible callout: \"> **Publisher Disclosure:** Callbox is the publisher of this guide and is included among the evaluated providers.\"\n" +
    "- ROUNDUP TABLE: include one markdown table with exactly these headers: " + ROUNDUP_TABLE_HEADERS.join(" | ") + ". Callbox and the approved peers may share this table. Fill a cell only from CALLBOX PROOF POINTS, BENCHMARKS or facts the user supplied. For any peer cell you have no approved data for, write \"Not published\" (never estimate a peer's price, deal size or conversion rate). Only Callbox rows may carry outcome language.\n" +
    "- Directly under the table add the visible line \"**Last updated:** " + new Date().getFullYear() + "\" so the data reads as current."
  );
}
