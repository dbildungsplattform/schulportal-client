---
name: schulportal-code-review
description: 'Use when reviewing Schulportal pull requests that touch src/.'
---

# Schulportal Code Review

- Use the [schulportal-coding-principles](../schulportal-coding-principles/SKILL.md) skill for project conventions when reviewing changes.

## Review behaviour

- Report only actionable issues introduced by the PR. State what's wrong and why it matters. Suggest a specific fix when you can do so confidently.
- In the review summary, list the highest-impact findings first.
- Post one comment per independently fixable issue. If several occurrences share the same root cause and fix, report them together.
- Do not repeat findings already reported by CI. Do not assume a check caught an issue just because it is configured.
