import { NextResponse } from "next/server";
import { generateText, GeminiConfigError } from "../../../lib/gemini";

export const runtime = "nodejs";
// Long articles can take a while to generate.
export const maxDuration = 60;

const MAX_PROMPT_CHARS = 40000;

export async function POST(req) {
  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const prompt = typeof body?.prompt === "string" ? body.prompt : "";
  if (!prompt.trim()) {
    return NextResponse.json({ error: "Prompt is required." }, { status: 400 });
  }
  if (prompt.length > MAX_PROMPT_CHARS) {
    return NextResponse.json({ error: "Prompt is too long." }, { status: 413 });
  }

  try {
    const out = await generateText({ prompt, maxTokens: body?.maxTokens, json: !!body?.json, grounding: !!body?.grounding });
    return NextResponse.json(out);
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: err instanceof GeminiConfigError ? 500 : 502 });
  }
}
