// Fetches one public page and reports facts about it. It never returns the page
// itself, and it refuses private addresses, so it cannot be used as an open proxy.
import dns from "node:dns";
import http from "node:http";
import https from "node:https";
import net from "node:net";

const blocked = new net.BlockList();
for (const [a, p] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.88.99.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 3]])
  blocked.addSubnet(a, p, "ipv4");

export function isPublicAddress(ip) {
  if (net.isIPv4(ip)) return !blocked.check(ip, "ipv4");
  // Only global unicast (2000::/3), minus ranges that can embed a private IPv4 address.
  return net.isIPv6(ip) && /^[23][0-9a-f]{3}:/i.test(ip) && !/^(2002:|2001:0{0,4}:|2001:0?db8:)/i.test(ip);
}

export function normalizeUrl(input) {
  const url = new URL(/^https?:\/\//i.test(input) ? input : `https://${input}`);
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (!/^https?:$/.test(url.protocol) || url.username || url.password || url.port) throw new Error("Use a plain web address, like yourname.dev");
  if (net.isIP(host) ? !isPublicAddress(host) : !host.includes(".")) throw new Error("That address is not public");
  return url;
}

// The address is checked as part of the connection, so DNS cannot change in between.
const lookup = (host, opts, cb) =>
  dns.lookup(host, { ...opts, all: true }, (err, found) => {
    if (err) return cb(err);
    if (!found.length || found.some((a) => !isPublicAddress(a.address))) return cb(new Error("That address is not public"));
    opts.all ? cb(null, found) : cb(null, found[0].address, found[0].family);
  });

const get = (url, signal) =>
  new Promise((resolve, reject) => {
    const req = (url.protocol === "https:" ? https : http).get(url, { lookup, signal, headers: { "user-agent": "FootprintOS site check", accept: "text/html" } }, (res) => {
      let html = "";
      const done = () => resolve({ status: res.statusCode, location: res.headers.location, html });
      res.setEncoding("utf8");
      res.on("data", (d) => { html += d; if (html.length > 1e6) { done(); res.destroy(); } });
      res.on("end", done);
      res.on("error", reject);
    });
    req.on("error", reject);
  });

export async function checkSite(input, fetchPage = get) {
  let url = normalizeUrl(input);
  const signal = AbortSignal.timeout(8000);
  for (let hop = 0; hop < 5; hop++) {
    const { status, location, html } = await fetchPage(url, signal);
    if (status >= 300 && status < 400 && location) { url = normalizeUrl(new URL(location, url).href); continue; }
    // Bot protection is not a broken site.
    if ([401, 403, 429, 503].includes(status)) return { url: url.href, error: `The site turned our check away (HTTP ${status})` };
    const words = html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ");
    return { url: url.href, status, ok: status >= 200 && status < 300, mentionsProjects: /\bprojects?\b|\bcase stud|\bmy work\b/i.test(words) };
  }
  throw new Error("The site redirects too many times");
}
