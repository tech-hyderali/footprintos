import { SKILLS, findSecret, hasPhone, maskEmail, mentions } from "./rules.js";

const finding = (agent, id, severity, confidence, title, detail, evidence, action = "", when = "week") => ({
  agent, id, severity, confidence, title, detail, evidence, action, when,
});

export function identityAgent({ form, user, own, recent }) {
  const out = [];
  const evidence = own.map((r) => [r.language, ...(r.topics || []), r.name, r.description].filter(Boolean).join(" ")).join("\n");
  const compared = !!form.linkedinText.trim();
  const claimed = SKILLS.filter((s) => mentions(form.linkedinText, s));
  const missing = claimed.filter((s) => !mentions(evidence, s)).map((s) => s.name);
  const names = claimed.map((s) => s.name).join(", ");

  if (!compared) {
    out.push(finding("Identity", "linkedin-missing", "low", "LOW", "LinkedIn text not provided", "The skills you claim on LinkedIn could not be compared with your GitHub, so Consistency is left out of your score.", ["No LinkedIn text pasted"], "Paste your LinkedIn headline, About and skills, then run the audit again"));
  } else if (missing.length) {
    const many = missing.length > 2;
    out.push(finding("Identity", "skills-unsupported", many ? "high" : "medium", many ? "HIGH" : "MEDIUM", "LinkedIn skills lack public evidence", "Your public repositories give limited support for some of the skills on your profile.", [`LinkedIn claims: ${names}`, `No matching repo language, topic, name or description for: ${missing.join(", ")}`], `Build or document one project that shows ${missing[0]}, then mention it in the README and on LinkedIn`));
  } else if (claimed.length) {
    out.push(finding("Identity", "skills-match", "info", "HIGH", "LinkedIn skills match your GitHub", "Every skill we recognised on LinkedIn also appears in your public repositories.", [`Matched: ${names}`]));
  }
  if (!user.bio) out.push(finding("Identity", "no-bio", "medium", "HIGH", "GitHub bio is empty", "Visitors cannot tell who you are or what you are aiming for.", ["Profile bio: (empty)"], "Write a one-line GitHub bio with your role and target", "today"));

  const urls = [form.linkedinUrl, form.portfolio].filter(Boolean);
  const reused = urls.some((u) => u.toLowerCase().includes(user.login.toLowerCase()));
  if (urls.length && !reused) out.push(finding("Identity", "handle-differs", "low", "MEDIUM", "Your handle differs across platforms", "One consistent handle makes you easier to find.", [`GitHub: ${user.login}`, `Not found in: ${urls.join(", ")}`], "Align your handles, or link all your profiles to each other"));
  if (recent < 2) out.push(finding("Identity", "quiet", "medium", "MEDIUM", "Little recent public activity", "Few of your repositories show activity in the last year.", [`${recent} original repos pushed in the last 12 months`], "Push one small, documented project this month", "month"));
  return { out, missing, compared, reused };
}

export function portfolioAgent({ form, user, scans, site }) {
  const out = [];
  const url = form.portfolio;
  if (!url && !user.blog) out.push(finding("Portfolio", "no-site", "medium", "HIGH", "No portfolio site found", "A personal site gives recruiters one place to see your work.", ["No portfolio URL given", "GitHub website field: (empty)"], "Publish a simple portfolio with 2 or 3 project case studies", "month"));
  else if (site?.error) out.push(finding("Portfolio", "site-unchecked", "low", "LOW", "Portfolio could not be checked", "Our check did not reach the page. That may be a problem on our side, so open it yourself.", [site.url, site.error], "Open your portfolio in a private window and confirm it loads"));
  else if (site && !site.ok) out.push(finding("Portfolio", "site-down", "high", "HIGH", "Portfolio link is broken", "Anyone who follows this link sees an error.", [`${site.url} returned HTTP ${site.status}`], "Fix or remove the portfolio link", "today"));
  else if (site && !site.mentionsProjects) out.push(finding("Portfolio", "site-no-projects", "medium", "MEDIUM", "Portfolio page does not mention projects", "Recruiters look for project evidence first.", [`${site.url} loaded, but its HTML has no “project” or “work” text`, "Text added by JavaScript is not visible to this check"], "Add a projects section with links to your repos"));
  if (url && !user.blog) out.push(finding("Portfolio", "site-unlinked", "low", "HIGH", "GitHub does not link to your portfolio", "People who find your GitHub have no route to your site.", ["GitHub website field: (empty)"], "Add your portfolio URL to your GitHub profile", "today"));

  const weak = scans.filter((s) => s.readme.length < 300).map((s) => s.repo);
  if (weak.length) out.push(finding("Portfolio", "thin-readmes", weak.length > 2 ? "high" : "medium", "HIGH", "Thin or missing READMEs", "Repositories without documentation are hard to evaluate.", [`Under 300 characters, or no README: ${weak.join(", ")}`], `Add setup steps, usage and a screenshot to ${weak[0]}`));
  return out;
}

export function securityAgent({ form, user, scans }) {
  const out = [];
  for (const s of scans) {
    for (const { path, body } of s.risky) {
      const hit = findSecret(body);
      out.push(hit
        ? finding("Security", `secret:${s.repo}/${path}`, "high", "HIGH", `Credential-like string in ${s.repo}`, "A value matching a secret pattern is publicly readable. Rotate it first, then remove it.", [`${s.repo}/${path}`, `Pattern: ${hit} (value redacted)`], `Rotate the credential in ${s.repo}, remove ${path} and clean the git history`, "today")
        : finding("Security", `file:${s.repo}/${path}`, "medium", "MEDIUM", `Sensitive file committed in ${s.repo}`, "Files like this often hold secrets and should not be public.", [`${s.repo}/${path}`, body == null ? "The file could not be read" : "No secret pattern matched in the file"], `Remove ${path} from ${s.repo} and add it to .gitignore`, "today"));
    }
    const hit = findSecret(s.readme);
    if (hit) out.push(finding("Security", `readme:${s.repo}`, "high", "MEDIUM", `Credential-like string in the ${s.repo} README`, "The documentation contains something that looks like a secret.", [`${s.repo}/README`, `Pattern: ${hit} (value redacted)`], `Replace the value in the ${s.repo} README with a placeholder, and rotate it if it is real`, "today"));
  }
  const unread = scans.filter((s) => !s.listed).map((s) => s.repo);
  if (unread.length) out.push(finding("Security", "unscanned", "low", "HIGH", "Some repositories were not scanned", "GitHub did not return a complete file list, so exposed files there would be missed.", [`Not fully scanned: ${unread.join(", ")}`], "Run the audit again later, or check those repositories by hand"));
  if (user.email) out.push(finding("Security", "email", "low", "HIGH", "Email is public on GitHub", "Public addresses attract spam and phishing.", [`Profile email: ${maskEmail(user.email)}`], "Use a dedicated professional address, or hide it in GitHub settings"));
  if (hasPhone(`${form.linkedinText}\n${user.bio || ""}`)) out.push(finding("Security", "phone", "medium", "MEDIUM", "Phone number may be public", "A phone-like number appears in your profile text.", ["Number pattern found in your LinkedIn text or GitHub bio"], "Remove phone numbers from public profile text", "today"));
  return out;
}

/** Drops findings without evidence; a shaky finding can never be high severity. */
export const critic = (list) =>
  list.filter((x) => x.evidence.length).map((x) => (x.severity === "high" && x.confidence === "LOW" ? { ...x, severity: "medium" } : x));
