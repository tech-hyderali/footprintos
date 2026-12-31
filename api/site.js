import { checkSite } from "../server/site.js";

export async function GET(request) {
  const url = new URL(request.url, "http://localhost").searchParams.get("url");
  if (!url || url.length > 500) return Response.json({ error: "Give a web address to check" }, { status: 400 });
  try {
    return Response.json(await checkSite(url));
  } catch (e) {
    const known = /^(Use a|That address|The site)/.test(e.message);
    return Response.json({ error: known ? e.message : "The site did not respond" }, { status: 422 });
  }
}
