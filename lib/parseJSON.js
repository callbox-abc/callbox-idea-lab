// Tolerant JSON parsing for model output.
//
// Models often return a table (or other multi-line block) inside the "content" string with RAW
// line breaks, while escaping line breaks everywhere else. Strict JSON.parse rejects that
// ("Bad control character in string literal"), which used to throw away a whole good article.
// escapeControlChars() escapes raw newlines, carriage returns and tabs found INSIDE string
// literals only, so structure outside strings is untouched.

export function escapeControlChars(text) {
  let out = "";
  let inString = false;
  let escaped = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (!inString) {
      if (c === '"') inString = true;
      out += c;
      continue;
    }
    if (escaped) {
      escaped = false;
      out += c;
    } else if (c === "\\") {
      escaped = true;
      out += c;
    } else if (c === '"') {
      inString = false;
      out += c;
    } else if (c === "\n") out += "\\n";
    else if (c === "\r") out += "\\r";
    else if (c === "\t") out += "\\t";
    else out += c;
  }
  return out;
}

// Returns the parsed value, or null when the text cannot be parsed even after repair.
export function parseJSON(text) {
  const t = String(text || "").replace(/```json|```/g, "").trim();
  try {
    return JSON.parse(t);
  } catch {
    try {
      return JSON.parse(escapeControlChars(t));
    } catch {
      return null;
    }
  }
}
