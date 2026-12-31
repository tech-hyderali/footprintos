import { useState } from "react";
import AuditForm from "./components/AuditForm.jsx";
import { Scorecard } from "./components/Print.jsx";
import Report from "./components/Report.jsx";
import { audit } from "./lib/audit.js";
import { sampleReport } from "./lib/sample.js";

export default function App() {
  const [form, setForm] = useState({ github: "", linkedinUrl: "", portfolio: "", linkedinText: "" });
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [steps, setSteps] = useState([]);
  const [error, setError] = useState("");
  const [report, setReport] = useState(null);

  const show = (r) => { setReport(r); window.scrollTo(0, 0); };
  const run = async () => {
    setBusy(true); setError(""); setSteps([]);
    try { show(await audit(form, token.trim(), (s) => setSteps((all) => [...all, s]))); }
    catch (e) { setError(e instanceof TypeError ? "Could not reach GitHub. Check your connection and try again." : e.message); }
    setBusy(false); setSteps([]);
  };

  return (
    <>
      <nav className="field"><div className="inner">
        <button className="brand" onClick={() => show(null)}>FootprintOS</button>
        <a href="https://github.com/tech-hyderali/footprintos">Source</a>
      </div></nav>
      <main>
        {report ? <Report key={report.at} report={report} onReset={() => show(null)} /> : (
          <section className="field landing">
            <div className="inner split">
              <div className="lede">
                <h1>See the footprint you leave online</h1>
                <p className="lead">Recruiters look you up before they reply. Find out what they see, what hurts you, and what to fix first.</p>
                <AuditForm {...{ form, setForm, token, setToken, busy }} onRun={run} onSample={() => { setError(""); show(sampleReport()); }} />
                <div aria-live="polite">
                  {steps.length > 0 && <ul className="steps">{steps.map((s) => <li key={s}>{s}</li>)}</ul>}
                  {error && <p className="error">{error}</p>}
                </div>
              </div>
              <Scorecard />
            </div>
          </section>
        )}
      </main>
      <footer className="inner">Audit only your own profile, or one you have permission to review. Scores follow fixed rules, not an AI's opinion.</footer>
    </>
  );
}
