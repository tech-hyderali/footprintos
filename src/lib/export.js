import { CATEGORIES } from "./scoring.js";
export const WHEN = [["today", "Today"], ["week", "This week"], ["month", "This month"]];

export function toMarkdown(r) {
  const lines = [`# Digital footprint: ${r.login}`, "", ...(r.sample ? ["_Sample report. This person is invented._", ""] : []),
    `Audited ${new Date(r.at).toLocaleDateString()}. Overall score: **${r.total}/100**`, "", "| Category | Score |", "|---|---|",
    ...CATEGORIES.map((c) => `| ${c.label} | ${r.scores[c.key] ?? "Not measured"} |`), "", "## Findings"];
  r.findings.forEach((f, i) => lines.push("", `### ${i + 1}. ${f.title}`, "", `Severity: ${f.severity}. Confidence: ${f.confidence.toLowerCase()}.`, "", f.detail, "", ...f.evidence.map((e) => `- ${e}`)));
  lines.push("", "## Action plan");
  for (const [k, label] of WHEN) {
    const items = r.findings.filter((f) => f.when === k && f.action);
    if (items.length) lines.push("", `### ${label}`, "", ...items.map((f) => `- [ ] ${f.action}`));
  }
  return lines.join("\n") + "\n";
}
