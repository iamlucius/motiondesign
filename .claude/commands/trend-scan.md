---
description: Scan what traders are talking about this week and write today's trend report
argument-hint: "[optional focus, e.g. gold, prop firms]"
---

Run the **trend-scout** subagent to write `content/trends/<today YYYY-MM-DD>_trend-report.md`.

Focus (optional): $ARGUMENTS

Tell trend-scout:
- Today's date, and the path of the previous report (the newest file in `content/trends/`), so it can mark ongoing stories.
- Check every quoted price move with a `content/stats/scripts/trend_factcheck_<date>.py` script (copy the newest one and change the dates and markets).

When it's done, show me:
1. The summary table.
2. Any place where the data contradicted the headlines.
3. What was unreachable (blocked sites, login walls).
