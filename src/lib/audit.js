import { critic, identityAgent, portfolioAgent, securityAgent } from "./agents.js";
import { DAY, isLogin, isRiskyPath, parseLogin } from "./rules.js";
import { score } from "./scoring.js";

const SCAN_LIMIT = 6;
const ORDER = { high: 0, medium: 1, low: 2, info: 3 };

function githubClient(token) {
  return async (path) => {
    const r = await fetch(`https://api.github.com${path}`, {
      headers: { accept: "application/vnd.github+json", ...(token && { authorization: `Bearer ${token}` }) },
    });
    if (r.ok) return r.json();
    if (r.status === 404) throw new Error("GitHub has no public profile with that username. Check the spelling.");
    if (r.status === 401) throw new Error("GitHub rejected that token. Check it, or leave the field empty.");
    if (r.status === 429 || r.headers.get("x-ratelimit-remaining") === "0") {
      const reset = Number(r.headers.get("x-ratelimit-reset")) * 1000;
      const at = reset ? ` It resets at ${new Date(reset).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}.` : "";
      throw new Error(`GitHub's hourly request limit is used up.${at}`);
    }
    throw new Error(`GitHub returned an error (${r.status}). Try again in a moment.`);
  };
}

const text = async (url) => {
  try { const r = await fetch(url); return r.ok ? await r.text() : null; } catch { return null; }
};

async function checkSite(url) {
  try {
    const r = await fetch(`/api/site?url=${encodeURIComponent(url)}`);
    const body = await r.json();
    return r.ok ? body : { url, error: body.error || "The check failed" };
  } catch {
    return { url, error: "The site checker is not available on this deployment" };
  }
}

async function scanRepo(gh, login, r) {
  const tree = await gh(`/repos/${login}/${r.name}/git/trees/${encodeURIComponent(r.default_branch)}?recursive=1`).catch(() => null);
  const paths = (tree?.tree || []).filter((x) => x.type === "blob").map((x) => x.path);
  const raw = (p) => text(`https://raw.githubusercontent.com/${login}/${r.name}/${[...r.default_branch.split("/"), ...p.split("/")].map(encodeURIComponent).join("/")}`);
  const readmePath = paths.find((p) => /^readme(\.\w+)?$/i.test(p)) || (tree ? null : "README.md");
  const [readme, risky] = await Promise.all([
    readmePath ? raw(readmePath) : "",
    Promise.all(paths.filter(isRiskyPath).slice(0, 5).map(async (path) => ({ path, body: await raw(path) }))),
  ]);
  return { repo: r.name, listed: !!tree && !tree.truncated, readme: readme || "", risky };
}

/** Turns collected data into a report. Pure, so it can be tested without a network. */
export function buildReport({ form, user, repos, scans, site }, now = Date.now()) {
  const own = repos.filter((r) => !r.fork);
  const recent = own.filter((r) => now - new Date(r.pushed_at) < 365 * DAY).length;
  const identity = identityAgent({ form, user, own, recent });
  const findings = critic([
    ...securityAgent({ form, user, scans }),
    ...portfolioAgent({ form, user, scans, site }),
    ...identity.out,
  ]).sort((a, b) => ORDER[a.severity] - ORDER[b.severity]);
  return {
    login: user.login,
    name: user.name || user.login,
    bio: user.bio || "",
    at: now,
    counts: { repos: own.length, scanned: scans.length, recent },
    repos: own.slice(0, SCAN_LIMIT).map(({ name, language, description }) => ({ name, language, description })),
    // What this audit was able to look at, so a later one is compared fairly.
    checked: {
      linkedin: identity.compared,
      links: !!(form.linkedinUrl || form.portfolio),
      site: !!site && !site.error,
      repos: scans.filter((s) => s.listed).map((s) => s.repo),
    },
    findings,
    top: findings.find((x) => x.severity !== "info"),
    ...score({ user, own, scans, recent, findings, site, identity }),
  };
}

export async function audit(form, token, log) {
  const login = parseLogin(form.github);
  if (!isLogin(login)) throw new Error("Enter a GitHub username, like octocat, or a link to a profile.");
  const gh = githubClient(token);
  log("Reading the GitHub profile");
  const user = await gh(`/users/${login}`);
  if (user.type === "Organization") throw new Error("That is an organization. FootprintOS audits personal profiles.");
  const repos = await gh(`/users/${login}/repos?per_page=100&sort=pushed`);
  const own = repos.filter((r) => !r.fork && r.size !== 0);
  const picked = own.slice(0, SCAN_LIMIT);
  log(`Scanning ${picked.length} of ${own.length} original repositories for READMEs and exposed files`);
  const url = form.portfolio || user.blog;
  if (url) log("Checking the portfolio site");
  const [scans, site] = await Promise.all([
    Promise.all(picked.map((r) => scanRepo(gh, user.login, r))),
    url ? checkSite(url) : null,
  ]);
  log("Weighing the evidence");
  return buildReport({ form, user, repos, scans, site });
}
