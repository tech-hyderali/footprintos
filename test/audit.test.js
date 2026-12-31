import { afterEach, describe, expect, it, vi } from "vitest";
import { audit, buildReport } from "../src/lib/audit.js";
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
