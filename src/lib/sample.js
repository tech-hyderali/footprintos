import { buildReport } from "./audit.js";

// An invented student, run through the real rules.
const ago = (d) => new Date(Date.now() - d * 864e5).toISOString();
const long = "A documented project with setup steps, usage notes and screenshots. ".repeat(6);
const repo = (name, language, description, days, topics = []) => ({ name, language, description, topics, pushed_at: ago(days), fork: false });

export const sampleReport = () => ({
  ...buildReport({
    form: { linkedinText: "CS student. Python, React, SQL, Docker, AWS", linkedinUrl: "", portfolio: "samplestudent.example" },
    user: { login: "samplestudent", name: "Sample Student", bio: "CS student building tools for campus life", blog: "", followers: 4, email: null },
    repos: [
      repo("campus-bus-tracker", "JavaScript", "Live bus times in React", 12, ["react"]),
      repo("lecture-notes-search", "Python", "Search across lecture PDFs", 41, ["sqlite"]),
      repo("weather-bot", "Python", null, 90),
      repo("dotfiles", "Shell", null, 210),
    ],
    scans: [
      { repo: "campus-bus-tracker", listed: true, readme: long, risky: [] },
      { repo: "lecture-notes-search", listed: true, readme: long, risky: [] },
      { repo: "weather-bot", listed: true, readme: "# weather-bot", risky: [{ path: ".env", body: "WEATHER_API_KEY=9f8a7b6c5d4e3f2a1b0c" }] },
      { repo: "dotfiles", listed: true, readme: "", risky: [] },
    ],
    site: { url: "https://samplestudent.example/", ok: true, status: 200, mentionsProjects: true },
  }),
  sample: true,
});
