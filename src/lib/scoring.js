import { clamp } from "./rules.js";

const PENALTY = { high: 30, medium: 12, low: 4, info: 0 };
export const CATEGORIES = [
  { key: "presence", label: "Professional Presence" },
  { key: "technical", label: "Technical Evidence" },
  { key: "consistency", label: "Consistency" },
  { key: "security", label: "Security Exposure" },
  { key: "discoverability", label: "Discoverability" },
];

const list = (xs) => (xs.length > 3 ? `${xs.slice(0, 3).join(", ")} and ${xs.length - 3} more` : xs.join(", "));

// These start at 100 and lose points; the others start at 0 and earn them.
export const SUBTRACTIVE = ["consistency", "security"];

/**
 * Scores each category and keeps the working. A part is { label, points, max, note };
 * a deduction has negative points and no max. A category we could not measure has a
 * null score and is left out of the total.
 */
export function score({ user, own, scans, recent, findings, site, identity }) {
  const siteOk = !!site?.ok;
  const n = own.length || 1;
  const part = (label, points, max, note) => ({ label, points: Math.round(points * 10) / 10, max, note });
  const yesNo = (label, ok, max, yes, no) => part(label, ok ? max : 0, max, ok ? yes : no);
  const thin = scans.filter((s) => s.readme.length < 300).map((s) => s.repo);
  const plain = own.filter((r) => !r.description).map((r) => r.name);
  const untagged = own.filter((r) => !r.topics?.length).map((r) => r.name);
  const langs = [...new Set(own.map((r) => r.language).filter(Boolean))];
  const siteNote = site?.error ? "The site could not be checked" : site ? "The site returned an error" : "No portfolio address found";
  const bio = (max) => yesNo("GitHub bio", user.bio, max, "Present", "Empty");
  const penalties = findings.filter((x) => x.agent === "Security" && PENALTY[x.severity] && x.id !== "unscanned");

  const breakdown = {
    presence: [
      part("README quality", (40 * (scans.length - thin.length)) / (scans.length || 1), 40, thin.length ? `Thin or missing in ${list(thin)}` : scans.length ? "Every scanned repo has a full README" : "No repositories to scan"),
      bio(25),
      yesNo("Portfolio site loads", siteOk, 20, "Loaded", siteNote),
      part("Repo descriptions", (15 * (own.length - plain.length)) / n, 15, plain.length ? `Missing in ${list(plain)}` : own.length ? "Every repo has one" : "No original repos"),
    ],
    technical: [
      part("Original projects", Math.min(40, own.length * 8), 40, `${own.length} found, 5 for full points`),
      part("Languages", Math.min(30, langs.length * 10), 30, `${list(langs) || "None detected"}. 3 for full points`),
      part("Recent work", Math.min(30, recent * 10), 30, `${recent} updated in the last 12 months, 3 for full points`),
    ],
    consistency: identity.compared ? [
      ...identity.missing.map((s) => part(s, -20, undefined, "On LinkedIn, but not visible on GitHub")),
      ...(recent === 0 ? [part("No recent work", -20, undefined, "No repo updated in the last 12 months")] : []),
    ] : null,
    security: scans.length && scans.every((s) => !s.listed) ? null
      : penalties.map((x) => part(x.title, -PENALTY[x.severity], undefined, x.evidence[0])),
    discoverability: [
      bio(25),
      yesNo("Website link", user.blog || siteOk, 25, "Found", "No link on your GitHub profile"),
      part("Repo topics", (20 * (own.length - untagged.length)) / n, 20, untagged.length ? `Missing in ${list(untagged)}` : own.length ? "Every repo has topics" : "No original repos"),
      yesNo("Same handle elsewhere", identity.reused, 15, "Matches your other links", "Not found in a LinkedIn or portfolio address you entered"),
      part("Followers", Math.min(15, user.followers * 3), 15, `${user.followers} followers, 5 for full points`),
    ],
  };
  const scores = Object.fromEntries(CATEGORIES.map(({ key }) => {
    const parts = breakdown[key];
    const start = SUBTRACTIVE.includes(key) ? 100 : 0;
    return [key, parts && clamp(parts.reduce((a, x) => a + x.points, start))];
  }));
  const measured = Object.values(scores).filter((v) => v != null);
  return { scores, breakdown, total: clamp(measured.reduce((a, b) => a + b, 0) / measured.length) };
}
