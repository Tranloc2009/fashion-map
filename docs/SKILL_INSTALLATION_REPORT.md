# LOCALFIT — Skill Installation & Validation Report

**Date:** 2026-11-28  
**Project:** LOCALFIT (Ho Chi Minh City Fashion Discovery & Community Platform)  
**Branch:** `codex/localfit-foundation`

---

## 1. Environment & Built-In Skill Discovery

### Google AI Studio Build Mode Built-In Skills
- **Discovery Mechanism:** System-level skills are provided to the agent via virtualized read paths (`/skills/system_skills/*/SKILL.md`) declared in the agent system prompt. They are not exposed directly on the container shell filesystem (`/skills/system_skills` does not exist in bash).
- **Relevant Built-In Skills Verified:**
  - `frontend-design` (`/skills/system_skills/frontend_design/SKILL.md`) — Read and active. Covers domain-native aesthetics, zero-pill metadata discipline, 3-zone Top Bar Contract, 60-30-10 color balance, 15% mobile sticky cap, and zero-broken-image rules.
  - `computer-use` (`/skills/system_skills/computer_use/SKILL.md`) — Active for Playwright CLI browser inspection across responsive breakpoints.
  - `ultra-mode` (`/skills/system_skills/ultra_mode/SKILL.md`) — Active for test-first verification and browser critique loops.

### Skills CLI (`npx skills`) Availability
- **CLI Version Verified:** `npx --yes skills --version` → `1.9.1`
- **Project-Level Directory:** `./.agents/skills/` (universal project skill location recognized by `skills list` and readable directly by the agent via `view_file`).
- **Agent Isolation Check:** Running `npx skills add ... --copy` also created `./.claude/skills/`. Per Part 4 security & hygiene rules ("Do not install skills into an unrelated agent"), `./.claude/` was removed immediately so only the universal project-level `./.agents/skills/` directory remains tracked.

---

## 2. Pre-Installation Security & Source Verification

Before running any installation command, every upstream skill directory was inspected via the GitHub API and raw content fetch:

| Skill | Source Repository | Upstream Path | License | Executable Scripts | Skills CLI Security Assessment |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `frontend-design` | `https://github.com/anthropics/skills` | `skills/frontend-design` | Apache-2.0 (`LICENSE.txt`) | None (`SKILL.md`, `LICENSE.txt` only) | Gen: Safe · Socket: 0 alerts · Snyk: Low Risk |
| `web-design-guidelines` | `https://github.com/vercel-labs/agent-skills` | `skills/web-design-guidelines` | MIT (Vercel Labs) | None (`SKILL.md`, `references/command.md` only) | Gen: Safe · Socket: 0 alerts · Snyk: Low Risk |
| `vercel-react-best-practices` | `https://github.com/vercel-labs/agent-skills` | `skills/react-best-practices` | MIT (`SKILL.md` frontmatter) | None (`SKILL.md`, `AGENTS.md`, `README.md`, `rules/*.md` only) | Gen: Safe · Socket: 0 alerts · Snyk: Low Risk |

---

## 3. Actual Installation Results

### Skill 01 — `frontend-design`
- **Command Run:** `npx --yes skills add anthropics/skills --skill frontend-design -y --copy`
- **Outcome:** Succeeded.
- **Installed Path:** `.agents/skills/frontend-design/` (`SKILL.md`, `LICENSE.txt`)
- **Agent Read Verification:** Verified directly via `view_file` on `/.agents/skills/frontend-design/SKILL.md` (72 lines).

### Skill 02 — `web-design-guidelines`
- **Command Run:** `npx --yes skills add vercel-labs/agent-skills --skill web-design-guidelines -y --copy`
- **Outcome:** Succeeded.
- **Installed Path:** `.agents/skills/web-design-guidelines/` (`SKILL.md`, `references/command.md`)
- **Agent Read Verification:** Verified directly via `view_file` on `/.agents/skills/web-design-guidelines/references/command.md` (192 lines, pinned SHA-256 `d246b026f4f29b5823a9cc857f9edf3d2507002e055e32040cadeaf3b38e0234`).

### Skill 03 — `vercel-react-best-practices` (Canonical Name Note)
- **Initial Command Run:** `npx --yes skills add vercel-labs/agent-skills --skill react-best-practices -y --copy`
- **Actual Result:** Returned `[SKILLS_NO_MATCHING_SKILLS]` because the skill directory `skills/react-best-practices` declares `name: vercel-react-best-practices` in its `SKILL.md` frontmatter.
- **Corrected Command Run:** `npx --yes skills add vercel-labs/agent-skills --skill vercel-react-best-practices -y --copy`
- **Outcome:** Succeeded.
- **Installed Path:** `.agents/skills/vercel-react-best-practices/` (`SKILL.md`, `AGENTS.md`, `README.md`, `rules/*.md`)
- **Agent Read Verification:** Verified directly via `view_file` on `/.agents/skills/vercel-react-best-practices/SKILL.md` (150 lines).

---

## 4. `npx skills list --json` Verification Output

All three skills are confirmed `scope: "project"` and `status: "tracked"` under `/app/applet/.agents/skills/`:
1. `frontend-design` (`anthropics/skills`) → `/app/applet/.agents/skills/frontend-design`
2. `web-design-guidelines` (`vercel-labs/agent-skills`) → `/app/applet/.agents/skills/web-design-guidelines`
3. `vercel-react-best-practices` (`vercel-labs/agent-skills`) → `/app/applet/.agents/skills/vercel-react-best-practices`

> **Important Runtime Note:** Google AI Studio Build Mode automatically loads its own built-in system skills, whereas project-level `.agents/skills/` files are read explicitly by the agent via `view_file` prior to design, audit, and React refactoring work. Both built-in `frontend-design` and the three project-installed skills are actively applied in this repository.
