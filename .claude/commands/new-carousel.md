---
description: Build one carousel end to end (stats → ICT explainer → hooks → slides + PNGs → compliance)
argument-hint: "<topic or idea-id, e.g. I-001>"
---

Build a carousel for: **$ARGUMENTS**

## 0. Set up
- If the argument is an idea id (`I-NNN`), read `content/ideas/I-NNN_*.md`. If it's a topic, first create an idea file from `_IDEA_TEMPLATE.md` and score it.
- Choose a kebab-case `<slug>` and create `content/carousels/<slug>/` with `brief.md` (copy the idea's hook options, promise, outline, ICT tie-in and data question). Set the idea's `status: in-progress`.

## 1. In parallel (one message, two Task calls)
- **stats-analyst** (only if `needs_data: true`): answer the brief's data question. Output: `content/stats/scripts/<slug>.py`, `content/stats/findings/<slug>.md|.json`, chart SVGs.
- **ict-educator**: write the Concept / Explanation / Setup tie-in / Chart example / Common mistake / Website links sections in `brief.md`.

## 2. hook-writer
Rank 5–10 hooks into `brief.md`. A stat hook may only use numbers from the findings JSON.

## 3. carousel-builder
Write `slides.md` and `caption.md`, build `render/slides.html` and render it with `node content/brand/kit/render.mjs content/carousels/<slug>/render/slides.html`. It must look at every PNG and get QA to 0 errors.

## 4. compliance-checker
Write `content/carousels/<slug>/compliance.md`. Then apply the fixes yourself (or send them back to carousel-builder) and re-render. Don't block on "low" items; list them.

## 5. Report back
Show: the chosen hook, the contact sheet (`render/contact-sheet.png`), the QA summary, the compliance verdict with any open items, and the TODO placeholders still showing. Update `content/ideas/backlog.md` (status → in-progress; it becomes "posted" when the creator logs it in `content/performance/log.md`).
