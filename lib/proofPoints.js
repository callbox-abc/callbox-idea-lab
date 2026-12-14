// Every entry must be verified and approved before publishing.
// Pricing figures must only be added here once they have been approved.
// industry is the only scope a proof point may be described as covering.
// vertical is the article vertical the point may be cited in: "any" (company facts)
// or one of the ids in VERTICALS (see articleContext.js: it, saas, cyber, logistics, ...).
export const PROOF_POINTS = [
  { text: "Callbox was founded in 2004.", industry: "company", vertical: "any" },
  { text: "Callbox helped a B2B logistics provider close a $6 million deal from a targeted 12-month appointment-setting campaign.", industry: "B2B logistics", vertical: "logistics" },
  { text: "A logistics firm generated 200+ qualified leads through a Callbox-managed pipeline growth program.", industry: "logistics", vertical: "logistics" },
];

// Proprietary campaign benchmarks (checklist Task 9). PLACEHOLDERS: empty on purpose.
// Add only verified Callbox campaign data, e.g.
//   { metric: "Average IT cold email reply rate", value: "x%", scope: "IT, last 12 months", vertical: "it" }
// Until real rows exist the prompt tells the model to use qualitative statements.
export const BENCHMARKS = [];

const verticalMatches = (p, vertical) => p.vertical === "any" || !vertical || vertical === "any" || p.vertical === vertical;

export function proofPointsFor(vertical) {
  return PROOF_POINTS.filter((p) => verticalMatches(p, vertical));
}

export function proofPointsBlock(vertical) {
  const list = proofPointsFor(vertical);
  const caseStudies = list.filter((p) => p.vertical !== "any");
  if (!list.length) {
    return "CALLBOX PROOF POINTS: none provided. Do not cite any Callbox statistics.";
  }
  let out =
    "CALLBOX PROOF POINTS (the only Callbox facts you may cite):\n" +
    list.map((p) => "- " + p.text + " [industry: " + p.industry + "]").join("\n") +
    "\nDescribe each only as the industry shown.";
  if (vertical && vertical !== "any" && !caseStudies.length) {
    out += "\nNo approved Callbox case study exists for this article's vertical (" + vertical + "). Do not cite any Callbox customer result, case study or deal. Never borrow a case study from another industry.";
  }
  return out;
}

export function benchmarksBlock() {
  if (!BENCHMARKS.length) {
    return "BENCHMARKS: none provided yet. Do not cite generic market statistics (for example \"Statista 2023 says digital ad spend is growing\") and do not quote any reply rate, conversion rate or cost-per-meeting figure. Where a benchmark would fit, write a qualitative statement or one worked example.";
  }
  return (
    "CALLBOX BENCHMARKS (use these instead of generic third-party market statistics; cite them as Callbox campaign data and respect the scope shown):\n" +
    BENCHMARKS.map((b) => "- " + b.metric + ": " + b.value + " [" + b.scope + "]").join("\n") +
    "\nDo not cite generic market-size or ad-spend statistics. A third-party statistic is only allowed when it is from the last two years and names its source and year."
  );
}
