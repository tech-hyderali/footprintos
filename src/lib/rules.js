// Pure rules: what counts as a skill, a secret, a risky file or a phone number.
export const DAY = 864e5;

// `also` lists other spellings that count as evidence for the same skill.
export const SKILLS = [
  { name: "python" },
  { name: "javascript", also: ["js"] },
  { name: "typescript", also: ["ts"] },
  { name: "java" },
  { name: "react", also: ["reactjs", "react.js"] },
  { name: "node", also: ["nodejs", "node.js"] },
  { name: "sql", also: ["mysql", "postgresql", "postgres", "sqlite", "plpgsql"] },
  { name: "docker", also: ["dockerfile"] },
  { name: "kubernetes", also: ["k8s"] },
  { name: "aws" },
  { name: "security", also: ["cybersecurity"] },
  { name: "machine learning", also: ["machine-learning", "ml"] },
  { name: "devops" },
  { name: "cloud" },
  { name: "c++", also: ["cpp"] },
  { name: "django" },
  { name: "flask" },
  { name: "rust" },
];

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export const hasWord = (text, word) =>
  new RegExp(`(^|[^a-z0-9+#])${esc(word)}(?![a-z0-9+#])`, "i").test(text);
export const mentions = (text, skill) =>
  [skill.name, ...(skill.also || [])].some((w) => hasWord(text, w));

const SECRETS = [
  ["AWS access key", /AKIA[0-9A-Z]{16}/],
  ["GitHub token", /gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,}/],
  ["Private key", /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ["API secret key", /\bsk-[A-Za-z0-9_-]{20,}/],
];
const ASSIGNMENT = /(api[_-]?key|secret|password|token)["']?[ \t]*[=:][ \t]*['"]?([A-Za-z0-9_/+=-]{12,})/gi;
const PLACEHOLDER = /your|example|placeholder|change[_-]?me|xxx|insert|replace|dummy|<|_here/i;

/** Returns the name of the first secret pattern found, or null. Never returns the value. */
export function findSecret(text) {
  if (!text) return null;
  for (const [name, rx] of SECRETS) {
    const m = text.match(rx);
    if (m && !PLACEHOLDER.test(m[0])) return name;
  }
  for (const m of text.matchAll(ASSIGNMENT)) if (!PLACEHOLDER.test(m[2])) return "Credential assignment";
  return null;
}

const RISKY = /(^|\/)(\.env(\.[\w.-]+)?|id_rsa|id_ed25519|[^/]*\.pem|credentials\.json|[^/]*\.p12)$/i;
const TEMPLATE = /\.(example|sample|template|dist|defaults?)$/i;
export const isRiskyPath = (p) =>
  RISKY.test(p) && !TEMPLATE.test(p) && !/(^|\/)node_modules\//.test(p);

export const hasPhone = (text) =>
  (text.match(/\+?\(?\d[\d\s().-]{8,}\d/g) || []).some((m) => {
    if (/^(19|20)\d\d\s*-\s*(19|20)\d\d/.test(m)) return false; // a date range
    const n = m.replace(/\D/g, "").length;
    return n >= 10 && n <= 15;
  });

export const maskEmail = (e) => e.replace(/^(.).*(@.*)$/, "$1•••$2");
export const clamp = (n) => Math.max(0, Math.min(100, Math.round(n)));
export const parseLogin = (s) =>
  s.trim().replace(/^.*github\.com\//i, "").replace(/^@/, "").replace(/[/?#].*$/, "");
export const isLogin = (s) => /^[a-z\d](?:[a-z\d-]{0,38})$/i.test(s);
