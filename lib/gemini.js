// Server-only Gemini call with the model pool and quota failover. Used by app/api/ai/route.js (the
// screen's proxy) and lib/generateArticle.js (the weekly job). Never import this in the browser.

const DEFAULT_MODELS_POOL = () => [process.env.GEMINI_MODEL || "gemini-2.5-flash", "gemini-3.1-pro-preview", "gemini-3.5-flash-lite"];

// Gemini sometimes answers 429/500/503 during demand spikes. Retry a couple of times
// with a short backoff before giving up, so one blip does not fail a whole generation.
const RETRY_STATUSES = new Set([429, 500, 503]);
const RETRY_DELAYS_MS = [1200, 2500];
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchGemini(url, init) {
  let res = await fetch(url, init);
  for (const delay of RETRY_DELAYS_MS) {
    if (!RETRY_STATUSES.has(res.status)) break;
    await sleep(delay);
    res = await fetch(url, init);
  }
  return res;
}

function getGenerationConfig(model, json, maxOutputTokens) {
  const config = { maxOutputTokens, temperature: 0.7 };
  if (json) config.responseMimeType = "application/json";
  if (/2\.5.*flash/i.test(model)) config.thinkingConfig = { thinkingBudget: 0 };
  else if (/gemini-3.*flash/i.test(model)) config.thinkingConfig = { thinkingLevel: "minimal" };
  else if (/gemini-3.*pro/i.test(model)) {
    // Pro models always think, and thinking tokens count against maxOutputTokens. Keep thinking
    // low and add headroom so the visible answer (e.g. JSON) is not cut off mid-way.
    config.thinkingConfig = { thinkingLevel: "low" };
    config.maxOutputTokens = Math.min(maxOutputTokens + 2048, 16384);
  }
  return config;
}

export class GeminiConfigError extends Error {}
export class GeminiError extends Error {}

// Returns { text, sources, model, finishReason }. Throws GeminiConfigError (no key) or GeminiError
// (every model failed).
export async function generateText({ prompt, maxTokens = 4096, json = false, grounding = false }) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new GeminiConfigError("Missing GEMINI_API_KEY. Set it in .env.local (local) or in your Vercel project settings (production).");

  const maxOutputTokens = Math.min(Math.max(parseInt(maxTokens, 10) || 4096, 256), 8192);
  let lastError = null;

  for (const model of DEFAULT_MODELS_POOL()) {
    const generationConfig = getGenerationConfig(model, json, maxOutputTokens);
    const url = "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent";

    const payload = { contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig };
    if (grounding) payload.tools = [{ googleSearch: {} }];

    try {
      const init = () => ({ method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey }, body: JSON.stringify(payload) });
      let res = await fetchGemini(url, init());
      let data = await res.json().catch(() => ({}));

      // If grounding was requested and failed with 429 quota exhaustion or unsupported, retry immediately without grounding
      if (!res.ok && grounding && (res.status === 429 || /quota|exhausted|limit|unsupported/i.test(data?.error?.message || ""))) {
        delete payload.tools;
        res = await fetchGemini(url, init());
        data = await res.json().catch(() => ({}));
      }

      // If model hit daily free-tier limit or resource exhaustion, fail over to the next model in pool
      if (!res.ok && (res.status === 429 || /quota|exhausted|limit exceeded/i.test(data?.error?.message || ""))) {
        lastError = data?.error?.message || "Quota exceeded on " + model;
        continue;
      }
      if (!res.ok) {
        lastError = data?.error?.message || "Gemini request failed (" + res.status + ").";
        continue;
      }

      const candidate = data?.candidates?.[0];
      const text = (candidate?.content?.parts || []).map((p) => p.text || "").join("");
      if (!text) {
        const reason = data?.promptFeedback?.blockReason;
        lastError = reason ? "Request blocked by Gemini: " + reason : "Gemini returned an empty response.";
        continue;
      }

      // A truncated JSON answer cannot be parsed by the app. Try the next model instead of returning it.
      const pool = DEFAULT_MODELS_POOL();
      if (json && candidate?.finishReason === "MAX_TOKENS" && model !== pool[pool.length - 1]) {
        lastError = "Response from " + model + " was cut off (token limit).";
        continue;
      }

      const sources = [];
      (candidate?.groundingMetadata?.groundingChunks || []).forEach((c) => {
        if (c.web?.uri) sources.push({ title: c.web.title || "", uri: c.web.uri });
      });
      return { text, sources, model, finishReason: candidate?.finishReason || null };
    } catch (err) {
      lastError = err?.message || "Network error reaching Gemini";
    }
  }
  throw new GeminiError("All AI models reached rate limit: " + (lastError || "please try again shortly."));
}
