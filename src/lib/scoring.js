import { clamp } from "./rules.js";

const PENALTY = { high: 30, medium: 12, low: 4, info: 0 };
export const CATEGORIES = [
  { key: "presence", label: "Professional presence", about: "Bio, READMEs, descriptions and a working portfolio" },
  { key: "technical", label: "Technical evidence", about: "Original projects, languages and recent work" },
  { key: "consistency", label: "Consistency", about: "Whether GitHub backs up what LinkedIn says" },
  { key: "security", label: "Security", about: "Leaked keys, sensitive files and contact details" },
  { key: "discoverability", label: "Discoverability", about: "Topics, links and one handle everywhere" },
];

/** A category we could not measure is null, and is left out of the total. */
export function score({ user, own, scans, recent, findings, siteOk, identity }) {
  const n = own.length || 1;
  const share = (test, list = own) => list.filter(test).length / (list.length || 1);
  const langs = new Set(own.map((r) => r.language).filter(Boolean)).size;
  const scores = {
    presence: clamp(40 * share((s) => s.readme.length >= 300, scans) + 25 * !!user.bio + 20 * !!siteOk + 15 * (own.filter((r) => r.description).length / n)),
    technical: clamp(Math.min(40, own.length * 8) + Math.min(30, langs * 10) + Math.min(30, recent * 10)),
    consistency: identity.compared ? clamp(100 - 20 * identity.missing.length - (recent === 0 ? 20 : 0)) : null,
    security: scans.length && scans.every((s) => !s.listed) ? null
      : clamp(100 - findings.filter((x) => x.agent === "Security" && x.id !== "unscanned").reduce((a, x) => a + PENALTY[x.severity], 0)),
    discoverability: clamp(25 * !!user.bio + 25 * !!(user.blog || siteOk) + 20 * share((r) => r.topics?.length) + 15 * identity.reused + Math.min(15, user.followers * 3)),
  };
  const measured = Object.values(scores).filter((v) => v != null);
  return { scores, total: clamp(measured.reduce((a, b) => a + b, 0) / measured.length) };
}

export const verdict = (n) => (n >= 80 ? "Strong" : n >= 60 ? "Solid, with gaps" : n >= 40 ? "Faint in places" : "Barely visible");
