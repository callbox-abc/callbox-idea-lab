// Replaces em and en dashes. Number ranges keep a hyphen ("5–10" -> "5-10");
// every other dash becomes a comma so the sentence still reads naturally.
export function stripDashes(s) {
  if (typeof s !== "string") return s;
  return s
    .replace(/(\d)\s*[–—]\s*(\d)/g, "$1-$2")
    .replace(/\s*[–—]\s*/g, ", ")
    .replace(/,\s*,/g, ",");
}

export const hasDash = (s) => /[–—]/.test(s || "");
