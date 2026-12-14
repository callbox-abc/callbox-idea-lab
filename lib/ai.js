import { stripDashes } from "./textClean";

// Client-side helper. Calls our own /api/ai route, which holds the Gemini key
// server-side. The key is never exposed to the browser.
export async function callAI(prompt, maxTokens = 4096, json = false) {
  const res = await fetch("/api/ai", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt, maxTokens, json }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "AI request failed (" + res.status + ")");

  return stripDashes(data.text || "");
}

// Scouts verified research claims and live URLs using Google Search Grounding.
export async function scoutClaims(topic, vertical = "") {
  const prompt =
    'Find 3 verified 2025 or 2026 enterprise statistics or research findings for: "' +
    topic +
    '"' +
    (vertical ? " in the " + vertical + " industry" : "") +
    '. Sources must be primary research firms (Gartner, Forrester, McKinsey, Bain, HubSpot, or government regulators). Output a clean JSON array of objects: [{"claim": "Specific metric or factual finding", "source": "Publisher Name", "year": "2025 or 2026", "url": "https://..."}]. Output JSON array directly without backticks.';

  const res = await fetch("/api/ai", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt, maxTokens: 2048, grounding: true }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Scout request failed (" + res.status + ")");

  return { text: stripDashes(data.text || ""), sources: data.sources || [] };
}
