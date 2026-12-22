# Agent instructions and skills

Start with a short entry point in AGENTS.md and load only the guidance relevant to the task.

## What goes where

| Location                                | Purpose                                                                                                                                                                                                             |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [AGENTS.md](../AGENTS.md)               | Entry point for always-on rules, local overrides, and links to relevant skills and principles.                                                                                                                      |
| [`.github/skills/`](../.github/skills/) | Skills describe how to carry out a task or which principles to read.                                                                                                                                                |
| [`.ai/principles/`](principles/)        | Principles capture project knowledge and conventions by topic, including domain knowledge, architecture, and design decisions. Some principles still live in [`.github/.instructions/`](../.github/.instructions/). |

## How the pieces fit together

[AGENTS.md](../AGENTS.md) points agents to skills and principles. A principle can be linked directly from the entry point or selected by a skill, so it only needs to be maintained in one place.

## Maintaining the guidance

- Prefix shared skill names and folders with `schulportal-` so local skills can use the same base name without a naming conflict. The code review skill is the exception for folder names: it uses [`code-review`](../.github/skills/code-review/), the example of a review-focused folder name in [GitHub's guidance on how Copilot uses agent skills](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills#how-copilot-uses-agent-skills).
- Write skills and principles as concise, actionable guidance rather than human-facing walkthroughs. If a rule is conditional, state when it applies and what the agent should do or skip. For example: “If the task needs Kafka or privacyIDEA, enable the `third-party` Compose profile; otherwise, leave it off.” Put commands, URLs, and links next to the decision that needs them.
- Use skills to explain how to carry out a task. Use principles to capture rules and conventions that hold across tasks. State unconditional rules directly, and add a short rationale only if it helps the agent apply the rule correctly.
- Include project-specific details that change what the agent should do. Skip generic tool usage and background that does not affect a decision.
- Extend an existing topic before creating a new file.
- Keep each rule in one place. Link to source code or configuration for dependency versions, command definitions, and settings instead of copying them.
- Keep `.github/skills/` and `.ai/principles/` ignored for local skills and principles. Use `git add -f` only for individual shared files that should be checked into the repository.
