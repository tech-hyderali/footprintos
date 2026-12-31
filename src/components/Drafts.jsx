import { useState } from "react";

const LABELS = { github_bio: "GitHub bio", linkedin_about: "LinkedIn About", resume_bullets: "Resume bullets", project_descriptions: "Project descriptions", github_profile_readme: "GitHub profile README" };

export default function Drafts({ report: r }) {
  const [who, setWho] = useState({ name: r.name, role: "Computer Science student", target: "Software engineering internships" });
  const [drafts, setDrafts] = useState(null);
  const [approved, setApproved] = useState({});
  const [copied, setCopied] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const bind = (k) => ({ value: who[k], maxLength: 200, onChange: (e) => setWho({ ...who, [k]: e.target.value }) });

  const generate = async (e) => {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      const res = await fetch("/api/draft", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...who, bio: r.bio, repos: r.repos.map((x) => ({ ...x, description: x.description?.slice(0, 500) ?? null })), findings: r.findings.slice(0, 40).map((f) => f.title.slice(0, 300)) }),
      });
      const body = await res.json().catch(() => ({ error: "Drafts are not available on this deployment." }));
      if (!res.ok) throw new Error(body.error);
      setDrafts(body.drafts); setApproved({});
    } catch (err) { setError(err.message); }
    setBusy(false);
  };
  const copy = async (k) => {
    try { await navigator.clipboard.writeText(drafts[k]); setCopied(k); } catch { setError("Your browser blocked copying. Select the text and copy it yourself."); }
  };

  return (
    <section className="field fix" aria-labelledby="fix">
      <div className="inner">
        <h2 id="fix">Fix my footprint</h2>
        <p className="lead">Claude drafts new profile text from the facts in this report. You edit and approve each piece before you can copy it, and nothing is published for you.</p>
        {r.sample ? <p><strong>Run an audit on your own profile to get drafts.</strong></p> : (
          <form className="fields" onSubmit={generate}>
            <label>Name<input id="who-name" {...bind("name")} /></label>
            <label>What you are now<input id="who-role" {...bind("role")} /></label>
            <label>What you are aiming for<input id="who-target" {...bind("target")} /></label>
            <button className="primary" disabled={busy}>{busy ? "Drafting…" : drafts ? "Draft again" : "Prepare drafts"}</button>
          </form>
        )}
        {error && <p className="error" role="alert">{error}</p>}
        {drafts && (
          <div className="drafts">
            {Object.entries(LABELS).map(([k, label]) => (
              <article key={k}>
                <label htmlFor={`d-${k}`}>{label}</label>
                <textarea id={`d-${k}`} rows={k === "github_bio" ? 3 : 9} value={drafts[k]} onChange={(e) => { setDrafts({ ...drafts, [k]: e.target.value }); setApproved({ ...approved, [k]: false }); setCopied(""); }} />
                {approved[k]
                  ? <button className="primary" onClick={() => copy(k)}>{copied === k ? "Copied" : "Copy"}</button>
                  : <button onClick={() => setApproved({ ...approved, [k]: true })}>Approve</button>}
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
