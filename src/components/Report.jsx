import { useState } from "react";
import { toMarkdown, WHEN } from "../lib/export.js";
import { verdict } from "../lib/scoring.js";
import Drafts from "./Drafts.jsx";
import { Scorecard } from "./Print.jsx";

const SEVERITY = { high: "Fix first", medium: "Worth fixing", low: "Minor", info: "Good sign" };
const load = (key) => { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; } };

function download(r) {
  const url = URL.createObjectURL(new Blob([toMarkdown(r)], { type: "text/markdown" }));
  Object.assign(document.createElement("a"), { href: url, download: `footprint-${r.login}.md` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function Report({ report: r, onReset }) {
  const store = `footprint:done:${r.login}`;
  const [done, setDone] = useState(() => (r.sample ? {} : load(store)));
  const [filter, setFilter] = useState("all");
  const top = r.findings.find((f) => f.severity !== "info");
  const leaks = r.findings.filter((f) => f.agent === "Security" && f.severity === "high").length;
  const actions = r.findings.filter((f) => f.action);
  const finished = actions.filter((f) => done[f.id]).length;
  const numbered = r.findings.map((f, i) => ({ ...f, n: i + 1 }));
  const levels = Object.keys(SEVERITY).filter((s) => r.findings.some((f) => f.severity === s));
  const toggle = (id) => {
    const next = { ...done, [id]: !done[id] };
    setDone(next);
    if (!r.sample) try { localStorage.setItem(store, JSON.stringify(next)); } catch { /* storage is optional */ }
  };

  return (
    <>
      <section className="field result">
        <div className="inner split">
          <div className="lede">
            <h1 tabIndex="-1" ref={(el) => el?.focus({ preventScroll: true })}>{r.name}</h1>
            <p className="total"><b>{r.total}</b><span>out of 100<br /><strong>{verdict(r.total)}</strong></span></p>
            {r.sample && <p className="banner">Sample report. This person is invented.</p>}
            {top ? <p className="summary"><strong>{top.title}.</strong> {top.detail}</p> : <p className="summary">Nothing needs fixing in the evidence we checked.</p>}
            {leaks > 0 && top.agent !== "Security" && <p className="summary">{leaks} possible leaked credential{leaks > 1 ? "s" : ""} also found. Deal with that first.</p>}
            <p className="note">{r.counts.repos} original repositories, {r.counts.recent} active in the last year. We looked inside the {r.counts.scanned} most recent.</p>
            <div className="row">
              <button className="primary" onClick={onReset}>{r.sample ? "Audit my footprint" : "New audit"}</button>
              <button onClick={() => download(r)}>Download report</button>
            </div>
          </div>
          <Scorecard scores={r.scores} />
        </div>
      </section>

      <section className="inner" aria-labelledby="plan">
        <header>
          <h2 id="plan">Action plan</h2>
          {actions.length > 0 && <p>{finished} of {actions.length} done</p>}
        </header>
        <div className="plan">
          {WHEN.map(([k, label]) => {
            const items = numbered.filter((f) => f.when === k && f.action);
            return (
              <div key={k}>
                <h3>{label}</h3>
                {items.length === 0 && <p className="quiet">Nothing needed</p>}
                {items.map((f) => (
                  <label key={f.id} className={done[f.id] ? "task done" : "task"}>
                    <input type="checkbox" checked={!!done[f.id]} onChange={() => toggle(f.id)} />
                    <span>{f.action} <a href={`#f${f.n}`} onClick={() => setFilter("all")} aria-label={`See finding ${f.n}`}>See {f.n}</a></span>
                  </label>
                ))}
              </div>
            );
          })}
        </div>
      </section>

      <section className="inner" aria-labelledby="evidence">
        <header>
          <h2 id="evidence">Evidence</h2>
          <div className="filters" role="group" aria-label="Filter findings">
            {["all", ...levels].map((s) => (
              <button key={s} aria-pressed={filter === s} onClick={() => setFilter(s)}>
                {s === "all" ? "All" : SEVERITY[s]} {s === "all" ? r.findings.length : r.findings.filter((f) => f.severity === s).length}
              </button>
            ))}
          </div>
        </header>
        <ol className="findings">
          {numbered.filter((f) => filter === "all" || f.severity === filter).map((f) => (
            <li key={f.id} id={`f${f.n}`} className={f.severity}>
              <span className="marker" aria-hidden="true">{f.n}</span>
              <div>
                <h3>{f.title}</h3>
                <p>{f.detail}</p>
              </div>
              <div className="proof">
                <p><strong className="sev">{SEVERITY[f.severity]}</strong> {f.agent}, {f.confidence.toLowerCase()} confidence</p>
                <ul>{f.evidence.map((e) => <li key={e}>{e}</li>)}</ul>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <Drafts report={r} />
    </>
  );
}
