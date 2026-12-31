import { useState } from "react";
import { audit } from "./lib/audit.js";
import { CATEGORIES } from "./lib/scoring.js";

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

/* ---------- UI ---------- */
const C = { bg: "#0b0f14", card: "#121821", line: "#1f2a37", tx: "#e6edf3", mute: "#8b9bb0", ac: "#22d3ee", high: "#f87171", medium: "#fbbf24", low: "#60a5fa", info: "#34d399" };
const S = {
  page: { minHeight: "100vh", background: C.bg, color: C.tx, fontFamily: "'DM Sans',sans-serif", padding: "32px 16px" },
  wrap: { maxWidth: 900, margin: "0 auto" },
  card: { background: C.card, border: `1px solid ${C.line}`, borderRadius: 12, padding: 20, marginTop: 16 },
  input: { width: "100%", boxSizing: "border-box", background: C.bg, border: `1px solid ${C.line}`, borderRadius: 8, color: C.tx, padding: "10px 12px", fontFamily: "inherit", fontSize: 14 },
  btn: { background: C.ac, color: "#04222a", border: 0, borderRadius: 8, padding: "11px 20px", fontWeight: 700, fontSize: 15, cursor: "pointer" },
  ghost: { background: "transparent", color: C.ac, border: `1px solid ${C.ac}`, borderRadius: 8, padding: "7px 14px", fontWeight: 600, cursor: "pointer" },
  mono: { fontFamily: "'JetBrains Mono',monospace", fontSize: 12 },
};

const Ring = ({ v }) => {
  const r = 52, c = 2 * Math.PI * r;
  return (
    <svg width="140" height="140" viewBox="0 0 140 140" role="img" aria-label={`Score ${v} out of 100`}>
      <circle cx="70" cy="70" r={r} fill="none" stroke={C.line} strokeWidth="10" />
      <circle cx="70" cy="70" r={r} fill="none" stroke={C.ac} strokeWidth="10" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - v / 100)} transform="rotate(-90 70 70)" style={{ transition: "stroke-dashoffset 1s" }} />
      <text x="70" y="76" textAnchor="middle" fill={C.tx} fontSize="34" fontWeight="700">{v}</text>
      <text x="70" y="96" textAnchor="middle" fill={C.mute} fontSize="11">out of 100</text>
    </svg>
  );
};

const Bar = ({ k, v }) => (
  <div style={{ marginBottom: 10 }}>
    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}><span>{k}</span><span style={S.mono}>{v ?? "Not measured"}</span></div>
    <div style={{ background: C.line, borderRadius: 4, height: 8, marginTop: 4 }}><div style={{ width: `${v ?? 0}%`, height: 8, borderRadius: 4, background: v > 70 ? C.info : v > 45 ? C.medium : C.high, transition: "width 1s" }} /></div>
  </div>
);

const LABELS = { github_bio: "GitHub bio", github_profile_readme: "GitHub profile README", linkedin_about: "LinkedIn About", project_descriptions: "Project descriptions", resume_bullets: "Resume bullets" };

export default function App() {
  const [f, setF] = useState({ name: "", role: "Computer Science Student", target: "Software engineering internships", github: "", linkedinUrl: "", portfolio: "", linkedinText: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [trace, setTrace] = useState([]);
  const [res, setRes] = useState(null);
  const [drafts, setDrafts] = useState(null);
  const [ok, setOk] = useState({});
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const run = async () => {
    setBusy(true); setErr(""); setRes(null); setDrafts(null); setOk({}); setTrace([]);
    try { setRes(await audit(f, "", (m) => setTrace((t) => [...t, m]))); } catch (e) { setErr(e.message); }
    setBusy(false);
  };
  const fix = async () => {
    setBusy(true); setErr("");
    try { setDrafts(await draftAll(f, res)); } catch (e) { setErr(e.message); }
    setBusy(false);
  };
  const when = (w) => res.findings.filter((x) => x.when === w && x.action);

  return (
    <div style={S.page}>
      <div style={S.wrap}>
        <h1 style={{ margin: 0, fontSize: 32 }}>FootprintOS</h1>
        <p style={{ color: C.mute, marginTop: 6 }}>See how you appear online, what needs fixing, and what to do first.</p>

        <div style={S.card}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(240px,1fr))", gap: 12 }}>
            {[["name", "Name"], ["role", "Role"], ["target", "Target"], ["github", "GitHub username or URL"], ["linkedinUrl", "LinkedIn URL"], ["portfolio", "Portfolio URL"]].map(([k, l]) => (
              <label key={k} style={{ fontSize: 13, color: C.mute }}>{l}<input style={{ ...S.input, marginTop: 4 }} value={f[k]} onChange={set(k)} /></label>
            ))}
          </div>
          <label style={{ display: "block", fontSize: 13, color: C.mute, marginTop: 12 }}>LinkedIn headline, About and skills (paste text)
            <textarea style={{ ...S.input, marginTop: 4, minHeight: 80 }} value={f.linkedinText} onChange={set("linkedinText")} />
          </label>
          <button style={{ ...S.btn, marginTop: 14, opacity: busy || !f.github ? 0.6 : 1 }} disabled={busy || !f.github} onClick={run}>{busy && !res ? "Auditing..." : "Audit my digital footprint"}</button>
          <p style={{ ...S.mono, color: C.mute, marginBottom: 0 }}>Only public data is read. Nothing is changed on any account.</p>
        </div>

        {err && <div style={{ ...S.card, borderColor: C.high, color: C.high }}>{err}</div>}
        {trace.length > 0 && <div style={{ ...S.card, ...S.mono, color: C.mute }}>{trace.map((t, i) => <div key={i}>{t}</div>)}</div>}

        {res && (<>
          <div style={{ ...S.card, display: "flex", gap: 24, flexWrap: "wrap", alignItems: "center" }}>
            <Ring v={res.total} />
            <div style={{ flex: 1, minWidth: 240 }}>{CATEGORIES.map(({ key, label }) => <Bar key={key} k={label} v={res.scores[key]} />)}</div>
          </div>

          <div style={S.card}>
            <h2 style={{ marginTop: 0 }}>Summary</h2>
            <p style={{ margin: 0 }}>{res.top ? <>Most important issue: <b>{res.top.title}</b>. {res.top.detail}</> : "No significant issues found."}</p>
            {res.findings.some((x) => x.agent === "Security" && x.severity === "high") && <p style={{ color: C.high }}>Security concern: a credential-like string was found. Review it first.</p>}
          </div>

          <h2 style={{ marginBottom: 0 }}>Evidence</h2>
          {res.findings.map((x, i) => (
            <div key={i} style={{ ...S.card, borderLeft: `4px solid ${C[x.severity]}` }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><b>{x.title}</b><span style={{ ...S.mono, color: C.mute }}>{x.agent} agent, confidence {x.confidence}</span></div>
              <p style={{ color: C.mute, margin: "6px 0" }}>{x.detail}</p>
              <ul style={{ ...S.mono, margin: 0, paddingLeft: 18 }}>{x.evidence.map((e, j) => <li key={j}>{e}</li>)}</ul>
            </div>
          ))}

          <h2 style={{ marginBottom: 0 }}>Action plan</h2>
          <div style={{ ...S.card, display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(240px,1fr))", gap: 16 }}>
            {[["today", "Today"], ["week", "This week"], ["month", "This month"]].map(([w, l]) => (
              <div key={w}><b>{l}</b>{when(w).length ? when(w).map((x, i) => <div key={i} style={{ marginTop: 8, fontSize: 14 }}>☐ {x.action}</div>) : <div style={{ color: C.mute, fontSize: 14, marginTop: 8 }}>Nothing needed</div>}</div>
            ))}
          </div>

          <div style={S.card}>
            <h2 style={{ marginTop: 0 }}>Fix my footprint</h2>
            {!drafts ? (<>
              <p style={{ color: C.mute }}>I can prepare a GitHub bio and README, a LinkedIn About section, project descriptions and resume bullets. I cannot publish anything: you review, approve and copy each one yourself.</p>
              <button style={S.btn} disabled={busy} onClick={fix}>{busy ? "Drafting..." : "Prepare drafts"}</button>
            </>) : Object.entries(LABELS).map(([k, l]) => drafts[k] && (
              <div key={k} style={{ marginTop: 14 }}>
                <b>{l}</b>
                <pre style={{ ...S.mono, whiteSpace: "pre-wrap", background: C.bg, border: `1px solid ${C.line}`, borderRadius: 8, padding: 12 }}>{typeof drafts[k] === "string" ? drafts[k] : JSON.stringify(drafts[k], null, 2)}</pre>
                {ok[k] ? <button style={S.ghost} onClick={() => navigator.clipboard.writeText(typeof drafts[k] === "string" ? drafts[k] : JSON.stringify(drafts[k], null, 2))}>Copy approved draft</button> : <button style={S.ghost} onClick={() => setOk({ ...ok, [k]: true })}>Approve</button>}
              </div>
            ))}
          </div>
        </>)}
      </div>
    </div>
  );
}
