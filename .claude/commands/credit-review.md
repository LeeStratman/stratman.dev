---
description: Review a learn article for borrowed ideas, claims, or wording that lack a citation
argument-hint: <post-slug>
---

Review `src/content/articles/$ARGUMENTS.md` for credit. The goal is that every idea,
claim, quotation, and figure that came from someone else is credited. The
automated checks (`pnpm check:credit`) and the wording comparison
(`pnpm review:originality $ARGUMENTS`) can't catch an idea whose source was
never cited, so that's what this review is for.

Read the post and the entries it cites in `src/content/references.yaml`. Then
flag, in order of how sure you are:

1. **Named or well-known ideas with no citation**, for example a law, principle,
   or framework with an originator (Conway's law, Brooks's law, information
   hiding, "simple vs. easy"), or a distinctive framing that clearly comes from
   a known author, talk, or book.
2. **Specific factual claims** (numbers, dates, history, research findings) with
   no citation.
3. **Passages that read like a paraphrase of a specific source**, cited or not.
   Quote the passage and say which source it resembles.
4. **Figures and code** adapted from somewhere without `credit: adapted`.

Rules for the review:

- Don't flag the author's own opinions, experience, or common knowledge in the field.
- Name the likely source as precisely as you can (author, title, year), and say
  how confident you are. Never invent a source or details of one; if you aren't
  sure of the details, say so and describe what to look for.
- Don't edit the post. Report only.

Output one entry per finding:

```
Line <n> — <the claim or idea, quoted or summarized>
Likely source: <author, title, year, or "unsure: <what to look for>">
Confidence: high | medium | low
Why: <one sentence>
```

End with one line: `<count> finding(s)`, or `No uncredited ideas found.`
