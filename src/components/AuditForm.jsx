export default function AuditForm({ form, setForm, token, setToken, busy, onRun, onSample }) {
  const bind = (k) => ({ id: k, value: form[k], onChange: (e) => setForm({ ...form, [k]: e.target.value }) });
  return (
    <form className="audit" onSubmit={(e) => { e.preventDefault(); onRun(); }}>
      <label htmlFor="github">GitHub username</label>
      <div className="go">
        <input {...bind("github")} required autoCapitalize="none" autoCorrect="off" spellCheck="false" placeholder="octocat" />
        <button className="primary" disabled={busy}>{busy ? "Auditing…" : "Audit my footprint"}</button>
      </div>
      <details>
        <summary>Add LinkedIn and portfolio</summary>
        <div className="fields">
          <label>Portfolio address<input {...bind("portfolio")} inputMode="url" placeholder="yourname.dev" /></label>
          <label>LinkedIn address<input {...bind("linkedinUrl")} inputMode="url" placeholder="linkedin.com/in/yourname" /></label>
          <label className="wide">LinkedIn headline, About and skills
            <textarea {...bind("linkedinText")} rows="4" placeholder="Paste the text here. We compare it with your repositories." />
          </label>
          <label className="wide">GitHub token, only if you hit the request limit
            <input id="token" type="password" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value)} />
            <small>Sent only to GitHub and forgotten when you close the page. A token with no permissions is enough.</small>
          </label>
        </div>
      </details>
      <p className="note">
        Only public data is read, and nothing on your accounts changes.{" "}
        <button type="button" className="link" onClick={onSample} disabled={busy}>See a sample report</button>
      </p>
    </form>
  );
}
