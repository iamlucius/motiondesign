# Lyceum Studio

A local web UI for the content engine. Every button runs one of the repo's own Claude Code commands (`.claude/commands`) and agents (`.claude/agents`) headlessly, streams what they're doing, and shows the results: backlog, carousels and trend reports.

```bash
npm run studio          # or: node studio/server.mjs
```

Open **http://127.0.0.1:4317**.

## What you can do

| Panel | Runs | Typical time |
|---|---|---|
| **New → Ideas** | `/idea-batch <n> focus: …` | 3–8 min |
| **New → Carousel** | `/new-carousel <idea id or topic>`: stats → explainer → hooks → slides → compliance | 10–30 min |
| **New → Trends** | `/trend-scan [focus]` | 5–15 min |
| **New → Revise** | Edits a carousel from your notes, re-renders, re-checks compliance | 3–10 min |
| **New → Ask** | Anything, or any command (`/weekly-plan`, `/repurpose <slug>`, `/new-video …`) | varies |
| **Carousel → Re-render** | `render.mjs` only, no Claude (use after filling `PLACEHOLDERS.md`) | ~20 s |

While a run is going you see each step: which agent is working, every file read or written, every script run (click a row for its output), and anything blocked. When it ends you get the summary, the cost Claude Code reports, links to the changed files, and a box to **reply**, which continues the same session (e.g. "make slide 3 shorter").

One run at a time, because runs edit the same backlog.

## Needs

- **Claude Code**, signed in on this computer. Run `claude` once in this folder and type `/login`. The studio uses that login, so runs count against your Claude plan, or your API key if that's how Claude Code is set up. Use **Run settings → Stop at ($)** to cap a run.
- Node 22.18+, Python 3 with `pandas numpy pillow yfinance ccxt`, and Playwright with Chromium (see `content/brand/kit/README.md`). The header dots show what's installed; hover them for details.
- macOS or Linux. On Windows, use WSL, or set `CLAUDE_BIN` to the full path of `claude.exe`.

Settings: `PORT` (default 4317), `CLAUDE_BIN` (default `claude`).

## What a run is allowed to do

Runs are headless, so nobody can approve a permission prompt mid-run. Instead:

- **Allowed:** reading files, writing and editing files inside this repo, web search and fetch, the engine's subagents, and these shell commands: `python3 content/stats/scripts/…`, `python3 content/brand/kit/…`, `node content/brand/kit/…`, `ls`, `mkdir -p content/…`, `cp content/…`.
- **Everything else is denied automatically** (git, rm, installs, other commands). The run carries on without it, and the result lists what was blocked.

The list is `ALLOWED_TOOLS` at the top of `studio/server.mjs`; edit it if a run keeps getting blocked on something you're happy to allow. Stats scripts the agents write can run arbitrary Python, which is how the data work gets done, so keep the studio on your own machine. It only listens on 127.0.0.1 and refuses requests from other websites. Review changes with `git diff` before you post anything.

## Files

- `server.mjs`: starts runs (`claude -p … --output-format stream-json`), turns their output into events for the page, and serves `content/` read-only.
- `index.html`, `app.js`, `studio.css`: the page. No build step and no dependencies; it uses the Lyceum fonts from `content/brand/kit/fonts/`.

Run history lives in memory and is cleared when the server restarts. The sessions themselves are kept by Claude Code: `claude --resume <session id>` continues one in the terminal (the id is shown at the top of each run).
