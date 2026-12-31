import http from "node:http";
import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "../api/draft.js";
import { GET } from "../api/site.js";
import { draft } from "../server/draft.js";
import { checkSite, isPublicAddress, normalizeUrl } from "../server/site.js";

describe("site check", () => {
  it("refuses private addresses in every spelling", () => {
    for (const ip of ["127.0.0.1", "10.1.2.3", "169.254.169.254", "192.168.1.1", "100.64.0.1", "::1", "fd00::1", "fe80::1", "::ffff:127.0.0.1", "2002:7f00:1::", "64:ff9b::7f00:1"]) expect(isPublicAddress(ip), ip).toBe(false);
    for (const ip of ["8.8.8.8", "2606:4700::1111"]) expect(isPublicAddress(ip), ip).toBe(true);
    for (const u of ["http://127.0.0.1", "http://2130706433", "http://0x7f.1", "http://[::1]/", "localhost", "file:///etc/passwd", "http://a.dev:22", "http://u:p@a.dev"]) expect(() => normalizeUrl(u), u).toThrow();
  });
  it("does not connect when a hostname resolves to a private address", async () => {
    const dns = await import("node:dns");
    const hits = vi.fn();
    const server = http.createServer(hits).listen(0);
    const spy = vi.spyOn(dns.default, "lookup").mockImplementation((h, o, cb) => cb(null, [{ address: "127.0.0.1", family: 4 }]));
    const res = await GET(new Request("http://x/api/site?url=http://rebind.example"));
    expect(res.status).toBe(422);
    expect((await res.json()).error).toBe("That address is not public");
    expect(spy).toHaveBeenCalled();
    expect(hits).not.toHaveBeenCalled();
    spy.mockRestore(); server.close();
  });
  it("rechecks redirects", async () => {
    await expect(checkSite("a.dev", async () => ({ status: 302, location: "http://169.254.169.254/", html: "" }))).rejects.toThrow(/not public/);
  });
  it("reports facts, not page content", async () => {
    expect(await checkSite("a.dev", async () => ({ status: 200, html: "<script>projects</script><h1>Projects</h1>" }))).toEqual({ url: "https://a.dev/", status: 200, ok: true, mentionsProjects: true });
    expect((await checkSite("a.dev", async () => ({ status: 200, html: "<script>projects</script>" }))).mentionsProjects).toBe(false);
    expect((await checkSite("a.dev", async () => ({ status: 403, html: "" }))).error).toBeTruthy();
  });
});

describe("drafts", () => {
  afterEach(() => vi.unstubAllEnvs());
  const post = (body, origin = "http://localhost") => POST(new Request("http://localhost/api/draft", { method: "POST", headers: new Headers({ host: "localhost", ...(origin && { origin }) }), body }));
  it("guards the endpoint", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    expect((await post("{}")).status).toBe(501);
    vi.stubEnv("ANTHROPIC_API_KEY", "test");
    expect((await post("{}", "https://evil.example")).status).toBe(403);
    expect((await post("{}", null)).status).toBe(403);
    expect((await post("not json")).status).toBe(400);
    expect((await post("{}")).status).toBe(400);
  });
  it("handles a refusal and a finished draft", async () => {
    const client = (r) => ({ beta: { messages: { parse: async () => r } } });
    expect((await draft({}, client({ stop_reason: "refusal", parsed_output: null }))).status).toBe(502);
    expect(await draft({}, client({ stop_reason: "end_turn", parsed_output: { github_bio: "hi" } }))).toEqual({ status: 200, drafts: { github_bio: "hi" } });
  });
});
