// Word-level diff between the text before and after a revamp, for the highlighted "show changes" view.
// Returns [{ t: "same" | "add" | "del", s }] in reading order, or null when the texts are too long to
// compare cheaply (the caller then just shows the plain text).

const MAX_TOKENS = 2500;

function tokens(text) {
  return String(text || "").match(/\s+|[^\s]+/g) || [];
}

let lastKey = null;
let lastVal = null;

export function wordDiff(before, after) {
  const key = before + "\u0000" + after;
  if (key === lastKey) return lastVal;
  const out = computeDiff(before, after);
  lastKey = key;
  lastVal = out;
  return out;
}

function computeDiff(before, after) {
  const a = tokens(before);
  const b = tokens(after);
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA--;
    endB--;
  }
  const midA = a.slice(start, endA);
  const midB = b.slice(start, endB);
  if (midA.length > MAX_TOKENS || midB.length > MAX_TOKENS) return null;

  const n = midA.length;
  const m = midB.length;
  const w = m + 1;
  const dp = new Uint16Array((n + 1) * w);
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i * w + j] = midA[i] === midB[j] ? dp[(i + 1) * w + j + 1] + 1 : Math.max(dp[(i + 1) * w + j], dp[i * w + j + 1]);
    }
  }

  const parts = [];
  const push = (t, s) => {
    const last = parts[parts.length - 1];
    if (last && last.t === t) last.s += s;
    else parts.push({ t, s });
  };
  if (start) push("same", a.slice(0, start).join(""));
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (midA[i] === midB[j]) {
      push("same", midA[i]);
      i++;
      j++;
    } else if (dp[(i + 1) * w + j] >= dp[i * w + j + 1]) {
      push("del", midA[i++]);
    } else {
      push("add", midB[j++]);
    }
  }
  while (i < n) push("del", midA[i++]);
  while (j < m) push("add", midB[j++]);
  if (endA < a.length) push("same", a.slice(endA).join(""));
  return parts;
}
