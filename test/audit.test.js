import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { audit, buildReport } from "../src/lib/audit.js";
import { compare, loadDone, loadHistory, recordAudit, saveDone } from "../src/lib/history.js";
import { findSecret, hasPhone, isLogin, isRiskyPath, mentions, parseLogin, SKILLS } from "../src/lib/rules.js";

const skill = (n) => SKILLS.find((s) => s.name === n);
const base = () => ({
  form: { linkedinText: "", linkedinUrl: "", portfolio: "" },
  user: { login: "ada", bio: "Student", blog: "", followers: 0 },
  repos: [{ name: "one", language: "JavaScript", description: "x", topics: [], pushed_at: new Date().toISOString() }],
  scans: [{ repo: "one", listed: true, readme: "r".repeat(400), risky: [] }],
  site: null,
});

describe("rules", () => {
  it("does not confuse skills that share letters", () => {
    expect(mentions("JavaScript", skill("java"))).toBe(false);
    expect(mentions("Java, C++", skill("java"))).toBe(true);
    expect(mentions("C++", skill("c++"))).toBe(true);
    expect(mentions("Node.js", skill("node"))).toBe(true);
    expect(mentions("PostgreSQL", skill("sql"))).toBe(true);
  });
  it("flags real env files but not templates", () => {
    expect([".env", "app/.env.production", "certs/key.pem"].every(isRiskyPath)).toBe(true);
    expect([".env.example", ".env.sample", "src/env.js"].some(isRiskyPath)).toBe(false);
  });
  it("finds secrets and ignores placeholders", () => {
    expect(findSecret("AWS=AKIA" + "ABCDEFGHIJKLMNOP")).toBe("AWS access key");
    expect(findSecret("API_KEY=your_api_key_goes_here")).toBe(null);
    expect(findSecret("API_KEY=your_api_key_here\nTOKEN=9f8a7b6c5d4e3f2a")).toBe("Credential assignment");
  });
  it("tells phone numbers from date ranges", () => {
    expect(hasPhone("Call +1 (555) 010-1234")).toBe(true);
    expect(hasPhone("Studied 2021 - 2025")).toBe(false);
  });
  it("reads usernames from links", () => {
    expect(parseLogin("https://github.com/ada/repo?x=1")).toBe("ada");
    expect(isLogin("../users")).toBe(false);
  });
});

describe("report", () => {
  it("leaves unmeasured categories out of the total", () => {
    const r = buildReport(base());
    expect(r.scores.consistency).toBe(null);
    const { presence, technical, security, discoverability } = r.scores;
    expect(r.total).toBe(Math.round((presence + technical + security + discoverability) / 4));
  });
  it("does not call an unscanned account secure", () => {
    const d = base(); d.scans[0].listed = false;
    const r = buildReport(d);
    expect(r.scores.security).toBe(null);
    expect(r.findings.some((f) => f.id === "unscanned")).toBe(true);
  });
  it("never puts a secret in the report", () => {
    const d = base(); d.scans[0].risky = [{ path: ".env", body: "TOKEN=9f8a7b6c5d4e3f2a" }];
    const r = buildReport(d);
    expect(r.findings[0].severity).toBe("high");
    expect(JSON.stringify(r)).not.toContain("9f8a7b6c5d4e3f2a");
  });
  it("survives an account with no repositories", () => {
    expect(buildReport({ ...base(), repos: [], scans: [] }).total).toBeGreaterThanOrEqual(0);
  });
  it("gives every finding a unique id", () => {
    const d = base(); d.user.bio = ""; d.scans[0].readme = "TOKEN=9f8a7b6c5d4e3f2a";
    d.scans[0].risky = [".env", "app/.env"].map((path) => ({ path, body: "TOKEN=9f8a7b6c5d4e3f2a" }));
    const ids = buildReport(d).findings.map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("score breakdown", () => {
  it("adds up to the score shown", () => {
    const d = base();
    d.form.linkedinText = "Rust, Java";
    d.scans[0].risky = [{ path: ".env", body: "TOKEN=9f8a7b6c5d4e3f2a" }];
    const r = buildReport(d);
    for (const [k, parts] of Object.entries(r.breakdown)) {
      const start = ["consistency", "security"].includes(k) ? 100 : 0;
      expect(Math.round(parts.reduce((a, p) => a + p.points, start)), k).toBe(r.scores[k]);
    }
    expect(r.scores.consistency).toBe(60);
    expect(r.scores.security).toBe(70);
  });
});

describe("progress", () => {
  const leaky = () => { const d = base(); d.scans[0].risky = [{ path: ".env", body: "TOKEN=9f8a7b6c5d4e3f2a" }]; return d; };
  beforeEach(() => {
    const m = new Map();
    vi.stubGlobal("localStorage", { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("reports cleared and new issues", () => {
    const later = base(); later.user.bio = "";
    const c = compare(buildReport(later, 2), buildReport(leaky(), 1));
    expect(c.cleared.map((f) => f.id)).toEqual(["secret:one/.env"]);
    expect(c.added.map((f) => f.id)).toContain("no-bio");
    expect(c.scores.security).toBe(30);
  });
  it("does not claim progress on something it could not check", () => {
    const later = base(); later.scans = [{ repo: "two", listed: true, readme: "r".repeat(400), risky: [] }];
    const c = compare(buildReport(later), buildReport(leaky()));
    expect(c.cleared).toEqual([]);
    expect(c.unknown.map((f) => f.id)).toEqual(["secret:one/.env"]);
  });
  it("does not compare totals built from different categories", () => {
    const withText = base(); withText.form.linkedinText = "JavaScript";
    expect(compare(buildReport(withText), buildReport(base())).total).toBe(null);
  });
  it("saves audits without evidence, and forgets ticks for cleared issues", () => {
    recordAudit(buildReport(leaky(), 1));
    saveDone("ada", { "secret:one/.env": 5, "quiet": 5 });
    expect(recordAudit(buildReport(base(), 2)).length).toBe(2);
    expect(loadDone("ADA")).toEqual({ quiet: 5 });
    expect(JSON.stringify(loadHistory("ada"))).not.toMatch(/evidence|9f8a/);
  });
  it("still works when storage is blocked", () => {
    vi.stubGlobal("localStorage", { getItem() { throw new Error(); }, setItem() { throw new Error(); } });
    expect(recordAudit(buildReport(base())).length).toBe(1);
  });
});

describe("audit", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("explains a missing profile and a spent rate limit", async () => {
    const form = { ...base().form, github: "ada" };
    vi.stubGlobal("fetch", async () => new Response("{}", { status: 404 }));
    await expect(audit(form, "", () => {})).rejects.toThrow(/no public profile/);
    vi.stubGlobal("fetch", async () => new Response("{}", { status: 403, headers: { "x-ratelimit-remaining": "0" } }));
    await expect(audit(form, "", () => {})).rejects.toThrow(/request limit/);
  });
  it("sends the token to GitHub's API only", async () => {
    const seen = [];
    const repo = { ...base().repos[0], default_branch: "main", size: 1 };
    vi.stubGlobal("fetch", async (url, init) => {
      seen.push([url, init?.headers?.authorization]);
      if (url.includes("/git/trees/")) return Response.json({ tree: [{ type: "blob", path: "readme.md" }] });
      if (url.includes("/repos?")) return Response.json([repo]);
      if (url.includes("api.github.com/users/")) return Response.json(base().user);
      return new Response("hello");
    });
    await audit({ ...base().form, github: "ada" }, "tok", () => {});
    expect(seen.some(([u]) => u.endsWith("/main/readme.md"))).toBe(true);
    for (const [u, auth] of seen) expect(auth).toBe(u.startsWith("https://api.github.com/") ? "Bearer tok" : undefined);
  });
});
