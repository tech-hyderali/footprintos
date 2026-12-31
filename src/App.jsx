import { useState } from "react";
import Report from "./components/Report.jsx";
import Sky from "./components/Sky.jsx";
import { audit } from "./lib/audit.js";
import { recordAudit } from "./lib/history.js";

async function draftAll(f, res) {
  const cut = (s, n) => (s || "").slice(0, n);
  const r = await fetch("/api/draft", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      name: cut(f.name || res.name, 200), role: cut(f.role, 200), target: cut(f.target, 200), bio: cut(res.bio, 500),
      repos: res.repos.map((x) => ({ ...x, description: cut(x.description, 500) })),
      findings: res.findings.slice(0, 40).map((x) => cut(x.title, 300)),
    }),
  });
  const body = await r.json().catch(() => ({ error: "Drafts are not available on this deployment." }));
  if (!r.ok) throw new Error(body.error);
  return body.drafts;
}

const LABELS = { github_bio: "GitHub bio", github_profile_readme: "GitHub profile README", linkedin_about: "LinkedIn About", project_descriptions: "Project descriptions", resume_bullets: "Resume bullets" };
const FIELDS = [["name", "Name"], ["role", "Role"], ["target", "Target"], ["github", "GitHub username or URL"], ["linkedinUrl", "LinkedIn URL"], ["portfolio", "Portfolio URL"]];
const WORDS = ["profile", "readme", "commits", "links", "skills", "bio", "evidence", "projects"];

export default function App() {
  const [f, setF] = useState({ name: "", role: "Computer Science Student", target: "Software engineering internships", github: "", linkedinUrl: "", portfolio: "", linkedinText: "" });
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [trace, setTrace] = useState([]);
  const [res, setRes] = useState(null);
  const [drafts, setDrafts] = useState(null);
  const [ok, setOk] = useState({});
  const bind = (k) => ({ id: k, value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }) });

  const run = async (e) => {
    e.preventDefault();
    setBusy("audit"); setErr(""); setRes(null); setDrafts(null); setOk({}); setTrace([]);
    try {
      const report = await audit(f, "", (m) => setTrace((t) => [...t, m]));
      setRes({ report, history: recordAudit(report) });
    } catch (x) { setErr(x instanceof TypeError ? "Could not reach GitHub. Check your connection and try again." : x.message); }
    setBusy("");
  };
  const fix = async () => {
    setBusy("draft"); setErr("");
    try { setDrafts(await draftAll(f, res.report)); } catch (x) { setErr(x.message); }
    setBusy("");
  };
  const words = res ? [res.report.login, ...res.report.repos.flatMap((r) => [r.name, r.language]).filter(Boolean)] : WORDS;
  const error = err && <p className="error" role="alert">{err}</p>;

  return (
    <>
      <Sky words={words} />
      <main>
        <header>
          <h1>FootprintOS</h1>
          <p>See how you appear online, what needs fixing, and what to do first.</p>
        </header>

        <form onSubmit={run}>
          <div className="fields">
            {FIELDS.map(([k, l]) => <label key={k}>{l}<input {...bind(k)} required={k === "github"} autoCapitalize={k === "name" ? "words" : "none"} spellCheck="false" /></label>)}
            <label className="wide">LinkedIn headline, About and skills (paste text)<textarea {...bind("linkedinText")} rows="4" /></label>
          </div>
          <button className="primary" disabled={!!busy}>{busy === "audit" ? "Auditing..." : "Audit my digital footprint"}</button>
          <p className="small">Only public data is read. Nothing is changed on any account.</p>
        </form>

        {!res && error}
        {!res && !busy && (
          <video className="launch" controls playsInline preload="none" width="1920" height="1080" style={{ maxWidth: "100%", height: "auto" }} poster="/launch.webp" src="/launch.mp4" aria-label="FootprintOS launch video, 42 seconds">
            <track kind="captions" src="/launch.vtt" srcLang="en" label="English" />
          </video>
        )}
        {trace.length > 0 && <ul className={busy === "audit" ? "trace busy" : "trace"} aria-live="polite">{trace.map((t) => <li key={t}>{t}</li>)}</ul>}

        {res && (
          <Report key={res.report.at} {...res}>
            <section aria-labelledby="fix">
              <h2 id="fix">Fix my footprint</h2>
              {!drafts && <>
                <p>I can prepare a GitHub bio and README, a LinkedIn About section, project descriptions and resume bullets. I cannot publish anything: you review, approve and copy each one yourself.</p>
                <button className="primary" disabled={!!busy} onClick={fix}>{busy === "draft" ? "Drafting..." : "Prepare drafts"}</button>
              </>}
              {error}
              {drafts && Object.entries(LABELS).map(([k, l]) => drafts[k] && (
                <div className="draft" key={k}>
                  <h3>{l}</h3>
                  <pre>{drafts[k]}</pre>
                  {ok[k] ? <button onClick={() => navigator.clipboard.writeText(drafts[k]).then(() => setOk({ ...ok, [k]: "copied" }), () => setErr("Your browser blocked copying. Select the text and copy it yourself."))}>{ok[k] === "copied" ? "Copied" : "Copy approved draft"}</button>
                    : <button onClick={() => setOk({ ...ok, [k]: true })}>Approve</button>}
                </div>
              ))}
            </section>
          </Report>
        )}
      </main>
    </>
  );
}
