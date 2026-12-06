---
description: Generate n scored content ideas from the latest trend report and hook bank, then re-rank the backlog
argument-hint: "[n=10] [focus: …]"
---

Arguments: **$ARGUMENTS**. The number is how many ideas to generate (default 10). Anything after "focus:" narrows the batch to that theme; keep the pillar mix as close as the focus allows.

1. Read:
   - the newest `content/trends/*_trend-report.md` (if it's more than 3 days old, run /trend-scan first)
   - `content/brand/HOOK_BANK.md`, `content/brand/VOICE.md`
   - `content/ideas/backlog.md` and the existing idea files (don't duplicate)
   - `content/performance/log.md` (lean towards what has worked)
2. Write each idea as `content/ideas/I-NNN_<slug>.md` from `content/ideas/_IDEA_TEMPLATE.md`, continuing from the highest existing I-number. For each:
   - 2–3 raw hook options, using the hook-bank formats
   - a one-line promise, an outline (one line per slide or beat), the ICT tie-in, and which of his setups it uses
   - `needs_data: true` plus the exact question for stats-analyst if any number is involved. **No numbers in ideas that no script has produced yet.** Write "X%" or "TODO".
   - a score: timeliness, engagement, save/share, brand fit, effort (5 = easiest), and the total out of 25
3. Keep the batch close to the pillar mix in `content/ideas/backlog.md`: ~30% trend reactions, 25% stats, 20% ICT concepts, 10% my setups, 10% prop firms, 5% mistakes/psychology/risk.
4. Re-rank `content/ideas/backlog.md`: sort by total, break ties on timeliness, and give timely ideas a "use by" date. Move posted ideas to the Done table.
5. Show me the ranked table and recommend the top pick, with one line on why.
