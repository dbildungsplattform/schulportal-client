# Schulportal Project Guidelines

This file provides default AI agent instructions for the Schulportal project.
For customization options and the instruction layout, see [.ai/README.md](../.ai/README.md).

## Local Overrides

If `.github/copilot-instructions.local.md` exists, read it for local preferences and environment details. It may override shared defaults, but not always-on rules or explicit task requirements. If it is absent, continue with the shared defaults.

## Context Loading

Load the following instruction files based on your current task:

- Before planning, implementing, or reviewing code changes (including PR reviews), load the [schulportal-coding-principles](.github/skills/schulportal-coding-principles/SKILL.md) skill.
- When working on CI/CD, Docker, Kubernetes/Helm, or local infrastructure, load the [schulportal-devops](.github/skills/schulportal-devops/SKILL.md) skill.
- When the task depends on an `SPSH-` ticket, use Jira MCP to read the current issue before relying on its requirements or status. If Jira is unavailable, say so and ask for any missing details needed to proceed.

## Always-on rules

- **Scope:** Make the smallest change that fully addresses the request. Leave unrelated refactors and cleanup out.
