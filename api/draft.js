import { draft, InputSchema } from "../server/draft.js";

export const maxDuration = 60;

export async function POST(request) {
  if (!process.env.ANTHROPIC_API_KEY) return Response.json({ error: "Drafts are not set up on this deployment. Add ANTHROPIC_API_KEY on the server to turn them on." }, { status: 501 });
  // Stops other websites from using this endpoint in a browser. It is not
  // authentication: put a rate limit in front of a public deployment.
  const origin = request.headers.get("origin");
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== request.headers.get("host")) return Response.json({ error: "Not allowed" }, { status: 403 });

  const raw = await request.text();
  let body = null;
  try { body = raw.length <= 20_000 ? JSON.parse(raw) : null; } catch { /* handled below */ }
  const input = InputSchema.safeParse(body);
  if (!input.success) return Response.json({ error: "Some details are missing or too long" }, { status: 400 });
  const { status, ...result } = await draft(input.data);
  return Response.json(result, { status });
}
