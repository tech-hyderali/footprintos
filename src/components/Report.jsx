import { useEffect, useRef, useState } from "react";
import { clearHistory, compare, loadDone, saveDone } from "../lib/history.js";
import { CATEGORIES, SUBTRACTIVE } from "../lib/scoring.js";
import { Delta, Meter, PixelNumber } from "./Pixels.jsx";

const WHEN = [["today", "Today"], ["week", "This week"], ["month", "This month"]];
const SEVERITY = { high: "High", medium: "Medium", low: "Low", info: "Good" };
// Today's audits show a time, so two on the same day can be told apart.
const day = (at) => {
  const d = new Date(at);
  return d.toDateString() === new Date().toDateString()
    ? d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
    : d.toLocaleDateString([], { day: "numeric", month: "short" });
};

function Category({ category: { key, label }, report: r, delta }) {
  const value = r.scores[key], parts = r.breakdown[key];
  return (
    <details className="category">
      <summary>
        <span className="name">{label}</span>
        <span className="value"><Delta value={delta} /> <b>{value ?? "Not measured"}</b></span>
        <Meter value={value} />
        <span className="how">How is this scored?</span>
      </summary>
      {!parts ? (
        <p>{key === "consistency" ? "Paste your LinkedIn text and audit again to measure this." : "GitHub did not return a complete file list, so this could not be measured."} It is left out of your total.</p>
      ) : (
        <ul>
          {SUBTRACTIVE.includes(key) && <li><b>100</b><span>Starting score<small>{parts.length ? "Points come off for each issue" : "Nothing took points off"}</small></span></li>}
          {parts.map((p, i) => (
            <li key={i}>
              <b>{p.max ? `${p.points}/${p.max}` : `−${-p.points}`}</b>
              <span>{p.label}<small>{p.note}</small></span>
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}

function Progress({ report: r, history, change, onClear }) {
  const names = (list) => <ul>{list.map((f) => <li key={f.id}>{f.title}</li>)}</ul>;
  return (
    <section aria-labelledby="progress">
      <h2 id="progress">Progress</h2>
      <ol className="history">
        {history.slice(-10).map((h) => <li key={h.at}><b>{h.total}</b><Meter value={h.total} column /><span>{day(h.at)}</span></li>)}
      </ol>
      {!change ? <p>This is your first saved audit. Fix something, run it again, and the difference shows here.</p> : (
        <>
          {change.total == null && <p>Your last audit measured different categories, so the two totals cannot be compared directly.</p>}
          <div className="columns">
            <div className="cleared"><h3>No longer found</h3>{change.cleared.length ? names(change.cleared) : <p>Nothing yet</p>}
              {change.cleared.some((f) => /^(secret|readme):/.test(f.id)) && <p>Old commits can still hold a leaked key. Make sure you replaced it, not only deleted it.</p>}</div>
            <div><h3>New since {day(change.since)}</h3>{change.added.length ? names(change.added) : <p>Nothing new</p>}</div>
            {change.unknown.length > 0 && <div><h3>Not checked this time</h3>{names(change.unknown)}</div>}
          </div>
        </>
      )}
      <p className="small">Saved only in this browser. <button className="link" onClick={() => confirm(`Delete the saved audits for ${r.login} from this browser?`) && onClear()}>Clear history</button></p>
    </section>
  );
}

export default function Report({ report: r, history: initial, children }) {
  const top = useRef(null);
  const [history, setHistory] = useState(initial);
  const [done, setDone] = useState(() => loadDone(r.login));
  const before = history.filter((h) => h.at < r.at).at(-1);
  const change = before && compare(r, before);
  const actions = r.findings.filter((f) => f.action);

  useEffect(() => { top.current.focus({ preventScroll: true }); top.current.scrollIntoView({ block: "start" }); }, []);
  const toggle = (id) => {
    const next = { ...done };
    if (next[id]) delete next[id]; else next[id] = Date.now();
    setDone(next); saveDone(r.login, next);
  };

  return (
    <>
      <section className="score" ref={top} tabIndex="-1" aria-label="Your score">
        <div>
          <PixelNumber value={r.total} />
          <p>out of 100</p>
          {change && change.total != null && <p><Delta value={change.total} /> since {day(change.since)}</p>}
        </div>
        <div>{CATEGORIES.map((c) => <Category key={c.key} category={c} report={r} delta={change?.scores[c.key]} />)}</div>
      </section>

      <section aria-labelledby="summary">
        <h2 id="summary">Summary</h2>
        <p>{r.top ? <>Most important issue: <b>{r.top.title}</b>. {r.top.detail}</> : "No significant issues found."}</p>
        {r.findings.some((x) => x.agent === "Security" && x.severity === "high") && <p><b>Security concern:</b> a credential-like string was found. Review it first.</p>}
      </section>

      <Progress report={r} history={history} change={change} onClear={() => { clearHistory(r.login); setHistory(history.slice(-1)); }} />

      <section aria-labelledby="evidence">
        <h2 id="evidence">Evidence</h2>
        <ul className="findings">
          {r.findings.map((x) => (
            <li key={x.id}>
              <span className={`tag ${x.severity}`}>{SEVERITY[x.severity]}</span>
              <div>
                <h3>{x.title}</h3>
                <p>{x.detail}</p>
                <ul>{x.evidence.map((e) => <li key={e}>{e}</li>)}</ul>
                <p className="small">{x.agent} agent, {x.confidence.toLowerCase()} confidence</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="plan">
        <h2 id="plan">Action plan {actions.length > 0 && <span>{actions.filter((f) => done[f.id]).length}/{actions.length} done</span>}</h2>
        <div className="columns">
          {WHEN.map(([w, label]) => {
            const items = actions.filter((f) => f.when === w);
            return (
              <div key={w}>
                <h3>{label}</h3>
                {items.length === 0 && <p>Nothing needed</p>}
                {items.map((f) => (
                  <label key={f.id} className="task">
                    <input type="checkbox" checked={!!done[f.id]} onChange={() => toggle(f.id)} />
                    <span><span>{f.action}</span>{done[f.id] < r.at && <small>You ticked this, but the audit still finds it.</small>}</span>
                  </label>
                ))}
              </div>
            );
          })}
        </div>
      </section>
      {children}
    </>
  );
}
