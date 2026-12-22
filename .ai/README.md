# Agent instructions and skills

This guide explains where the project's Copilot instructions, skills, and principles live and how to maintain them.

## What goes where

| Location                                                                | Purpose                                                                                                                        |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| [`.github/copilot-instructions.md`](../.github/copilot-instructions.md) | Entry point for always-on rules, local overrides, and links to relevant skills and principles.                                 |
| [`.github/skills/`](../.github/skills/)                                 | Skills describe how to carry out a task or which principles to read.                                                           |
| [`.ai/principles/`](principles/)                                        | Principles capture project knowledge and conventions by topic, including domain knowledge, architecture, and design decisions. |

## How the pieces fit together

[`.github/copilot-instructions.md`](../.github/copilot-instructions.md) points agents to skills and principles. A principle can be linked directly from the entry point or selected by a skill, so it only needs to be maintained in one place.

For machine-specific settings or personal workflow preferences, create an optional `.github/copilot-instructions.local.md`. Git ignores it, and the shared Copilot instructions tell agents to read it if present.

## Maintaining the guidance

- Keep each skill's `name` equal to its folder name. Prefix shared skills with `schulportal-` to avoid collisions with local skills. Use [`code-review`](../.github/skills/code-review/) for the review skill, following [GitHub's guidance on review-focused skills](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills#how-copilot-uses-agent-skills).
- Write skills and principles as concise, actionable guidance rather than human-facing walkthroughs. If a rule is conditional, state when it applies and what the agent should do or skip. For example: “If the task needs Kafka or privacyIDEA, enable the `third-party` Compose profile; otherwise, leave it off.” Put commands, URLs, and links next to the decision that needs them.
- Use skills to explain how to carry out a task. Use principles to capture rules and conventions that hold across tasks. State unconditional rules directly, and add a short rationale only if it helps the agent apply the rule correctly.
- Include project-specific details that change what the agent should do. Skip generic tool usage and background that does not affect a decision.
- Extend an existing topic before creating a new file.
- Keep each rule in one place. Link to source code or configuration for dependency versions, command definitions, and settings instead of copying them.
- Keep `.github/skills/` and `.ai/principles/` ignored for local skills and principles. Use `git add -f` only for individual shared files that should be checked into the repository.
