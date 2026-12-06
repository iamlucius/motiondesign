---
description: Turn a finished carousel into an X thread and a website article
argument-hint: "<carousel slug>"
---

Repurpose `content/carousels/$ARGUMENTS/`.

1. Check that the carousel has a `compliance.md` with no open "high" items. If it doesn't, stop and say what's open.
2. **In parallel**, run web-repurposer twice:
   - X thread → `content/threads/$ARGUMENTS.md`
   - website article → `content/web/$ARGUMENTS.md`
3. **compliance-checker** on both (write `content/threads/$ARGUMENTS.compliance.md` and `content/web/$ARGUMENTS.compliance.md`), then apply the fixes.
4. Show me: post 1 of the thread, the article's title and meta description, the word count, the internal links used, and any TODO placeholders.
