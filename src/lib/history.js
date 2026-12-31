// Past audits and ticked actions, kept only in this browser.
const KEEP = 24;
const key = (kind, login) => `footprintos:${kind}:${login.toLowerCase()}`;
const read = (k, fallback) => { try { return JSON.parse(localStorage.getItem(k)) ?? fallback; } catch { return fallback; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage is optional */ } };

/** Could this audit have found the issue again? If not, its absence proves nothing. */
export function wasRechecked(id, checked) {
  const inRepo = id.match(/^(?:secret|file|readme):([^/]+)/);
  if (inRepo) return checked.repos.includes(inRepo[1]);
  if (id === "skills-unsupported" || id === "phone") return checked.linkedin;
  if (id === "handle-differs") return checked.links;
  if (id.startsWith("site-") && id !== "site-unlinked") return checked.site;
  if (id === "thin-readmes") return checked.repos.length > 0;
  return true;
}

/** Compares an audit with an earlier one of the same profile. */
export function compare(now, before) {
  const keys = Object.keys(now.scores);
  const issues = (r) => r.findings.filter((f) => f.severity !== "info");
  const has = (r, id) => issues(r).some((f) => f.id === id);
  const gone = issues(before).filter((f) => !has(now, f.id));
  return {
    since: before.at,
    // Totals built from different categories are not comparable.
    total: keys.every((k) => (now.scores[k] == null) === (before.scores[k] == null)) ? now.total - before.total : null,
    scores: Object.fromEntries(keys.map((k) => [k, now.scores[k] == null || before.scores[k] == null ? null : now.scores[k] - before.scores[k]])),
    cleared: gone.filter((f) => wasRechecked(f.id, now.checked)),
    unknown: gone.filter((f) => !wasRechecked(f.id, now.checked)),
    added: issues(now).filter((f) => !has(before, f.id)),
  };
}

export const loadHistory = (login) => read(key("history", login), []);
export const loadDone = (login) => read(key("done", login), {});
export const saveDone = (login, done) => write(key("done", login), done);
export const clearHistory = (login) => { try { localStorage.removeItem(key("history", login)); } catch { /* storage is optional */ } };

/** Adds an audit to the history and returns the whole list, oldest first. */
export function recordAudit(r) {
  const entry = { at: r.at, total: r.total, scores: r.scores, findings: r.findings.map(({ id, title, severity }) => ({ id, title, severity })) };
  const past = loadHistory(r.login);
  const before = past.at(-1);
  if (before) {
    // Forget ticks for issues that are gone, so they start unticked if they return.
    const done = loadDone(r.login);
    for (const f of compare(r, before).cleared) delete done[f.id];
    saveDone(r.login, done);
  }
  const next = [...past, entry].slice(-KEEP);
  write(key("history", r.login), next);
  return next;
}
