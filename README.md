# FootprintOS

**Audit how a student appears online, find what hurts them, and get a prioritized plan to fix it.**

FootprintOS takes a student's public GitHub, LinkedIn text and portfolio site, investigates them with a set of specialist modules, and produces a scored, evidence-backed report with an action plan. It can also draft improved profile content, which the user must review and approve before using.

It sits at the intersection of AI, cybersecurity and personal branding for students.

## What it does

Enter your details, a GitHub username and, optionally, your portfolio and LinkedIn text, then click **Audit my digital footprint**. You get:

- **Scorecard:** an overall score out of 100 plus five category scores
- **Summary:** the most important issue and any security concern
- **Evidence:** findings with a severity, a confidence level and the facts behind them
- **How is this scored?** Under each bar, where every point was earned or lost
- **Progress:** each audit is saved in your browser, so the next one shows what changed, what is no longer found and what is new
- **Action plan:** tasks for today, this week and this month, with checkboxes that are remembered
- **Fix my footprint:** AI drafts of profile text, each of which you approve before copying

## How it works

```
GitHub API ─┐
Site check ─┼─► Identity, Portfolio and Security agents ─► Critic ─► Scoring ─► Report
LinkedIn ───┘                                                                     │
                                         Copy ◄── your approval ◄── Claude drafts ┘
```

The audit is deterministic and rule-based. Claude is used only for drafting. The critic drops findings without evidence and stops a low-confidence finding from being high severity.

## Scoring

Each category is scored 0-100. The overall score is the average of the categories that could be measured.

| Category | How it is calculated |
|---|---|
| Professional Presence | README quality (40), GitHub bio (25), portfolio site loads (20), repos with descriptions (15) |
| Technical Evidence | Original repos, up to 40 (8 each); languages, up to 30 (10 each); repos active in the last 12 months, up to 30 (10 each) |
| Consistency | 100, minus 20 per LinkedIn skill with no public evidence, minus 20 if no repo was active in 12 months. Not measured without LinkedIn text |
| Security Exposure | 100, minus penalties per security finding (high 30, medium 12, low 4). Not measured if no repository could be fully scanned |
| Discoverability | Bio (25), website link (25), repos with topics (20), same handle in your other links (15), followers up to 15 |

A skill counts as supported when its name, or a common alternative such as `k8s`, appears as a whole word in a repo's language, topics, name or description.

## Security checks

Only public information is read, and nothing on any account is changed. The Security agent checks the six most recently pushed original repositories for:

- Committed files such as `.env`, `id_rsa`, `*.pem`, `credentials.json` and `*.p12`. Templates such as `.env.example` are ignored
- Secret-like patterns in those files and in READMEs: AWS keys, GitHub tokens, private keys, `sk-` style keys, and credential assignments. Obvious placeholders are ignored

It also checks for a phone-like number in the LinkedIn text or bio.

Matched secrets are never displayed. Audit only your own profiles, or ones you are authorized to review.

## Tech stack

| Layer | Tech |
|---|---|
| Frontend | React 19, Vite 8, plain CSS, Geist Mono (self-hosted), dithered canvas header |
| Server | Two small functions in `api/`, in the format Vercel runs |
| Data | GitHub REST API and raw.githubusercontent.com |
| AI | Claude, through the official Anthropic SDK |
| Tests | Vitest |

## Getting started

Requires Node.js 22.12 or newer.

```bash
git clone https://github.com/tech-hyderali/footprintos.git
cd footprintos
npm install
npm run dev
```

`npm run dev` also runs the functions in `api/`. Run the tests with `npm test`.

### Enable "Fix my footprint" (optional)

The audit works without any key. For drafts, copy `.env.example` to `.env` and set `ANTHROPIC_API_KEY`. The key stays on the server.

When you deploy, set the same variable in your host's settings. **The drafting endpoint has no login.** It rejects requests from other websites and limits input size, but a script can still call it and spend your credit. Add a rate limit at your host and a spend limit in the Claude Console before you share a deployment that has a key.

If you used the older `VITE_ANTHROPIC_KEY`, remove it. If you ever deployed with it set, revoke that key, because it was included in the public JavaScript.

## Project structure

```
api/        HTTP endpoints: site.js (portfolio check), draft.js (Claude drafts)
server/     The logic behind those endpoints
src/lib/    rules, agents, scoring, audit, history and dithering
src/components/   report, pixel parts and header art
src/App.jsx the form and drafts
test/       Vitest tests
```

## Limitations

- **LinkedIn is not scraped.** You paste the text, because scraping is unreliable and against LinkedIn's terms.
- **GitHub limits requests without a token to 60 an hour.** An audit uses up to 8.
- **The portfolio check reads HTML only,** so text added by JavaScript is not seen.
- **Skill matching is keyword-based** and can miss skills that are shown but named differently.
- **Progress stays in one browser.** Clearing site data removes it, and it does not sync.
- **Only current files are scanned,** not git history, so a secret that was committed and later deleted is not found.

## Roadmap

- Scan git history for secrets
- Match a profile against a job description
- Apply approved changes through the GitHub API, with confirmation for each change

## License

MIT
