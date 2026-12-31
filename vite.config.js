import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

// Runs the functions in api/ during `npm run dev`, the way Vercel runs them in production.
const localApi = () => ({
  name: "local-api",
  configureServer(server) {
    server.middlewares.use("/api", async (req, res) => {
      const file = { site: "/api/site.js", draft: "/api/draft.js" }[req.url.split("?")[0].slice(1)];
      const handler = file && (await server.ssrLoadModule(file))[req.method];
      if (!handler) return res.writeHead(404).end();
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const out = await handler(new Request(`http://localhost${req.originalUrl}`, {
        method: req.method,
        // `host` is a forbidden request header in some runtimes, so set it through Headers.
        headers: new Headers(Object.entries(req.headers).filter(([k, v]) => typeof v === "string" && !k.startsWith(":"))),
        body: chunks.length ? Buffer.concat(chunks) : undefined,
      }));
      res.writeHead(out.status, Object.fromEntries(out.headers)).end(await out.text());
    });
  },
});

export default defineConfig(({ mode }) => {
  process.env.ANTHROPIC_API_KEY ||= loadEnv(mode, process.cwd(), "ANTHROPIC_").ANTHROPIC_API_KEY || "";
  return {
    plugins: [react(), localApi()],
    server: { host: true, allowedHosts: [".vercel.run"] },
  };
});
