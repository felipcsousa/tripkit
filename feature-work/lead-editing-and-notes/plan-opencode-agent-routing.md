# Opencode Agent Routing Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Configure Opencode so GPT-5.5 is the default planning/delegation agent while MiniMax M3 handles implementation and exploration, with GLM-based fallback/review routing.

**Architecture:** Add a project-local `opencode.json` with minimal model overrides and dedicated agent prompt files under `.opencode/agents/`. Preserve built-in Opencode behavior by overriding only models for built-in agents where possible.

**Tech Stack:** Opencode project configuration, Markdown agent definitions, JSON schema validation via Opencode startup/model listing.

---

### Task 1: Project Opencode Config

**Files:**
- Create: `opencode.json`
- Create: `.opencode/agents/orchestrator.md`
- Create: `.opencode/agents/orchestrator-fallback.md`
- Create: `.opencode/agents/implementer.md`

**Step 1: Add config**

Create `opencode.json` with `$schema`, `default_agent: orchestrator`, global `model: openai/gpt-5.5`, `small_model: verboo/glm-5.2`, and agent model routing.

**Step 2: Add primary orchestration agents**

Create `orchestrator` and `orchestrator-fallback` as primary agents with `edit: deny`. Their prompts must require delegating codebase exploration, implementation, verification, testing, review, and multi-step technical tasks to subagents.

**Step 3: Add implementer agent**

Create `implementer` as a subagent with `minimax-coding-plan/MiniMax-M3`, `edit: allow`, and `bash: ask`.

**Step 4: Validate**

Run: `opencode models`

Expected: command succeeds, proving Opencode can parse the merged config and list models.

### Task 2: Custom Config Mapping

**Files:**
- Read-only inventory of project and global Opencode locations.

**Step 1: List project config locations**

Inspect `opencode.json` and `.opencode/`.

**Step 2: List global config locations**

Inspect `~/.config/opencode/` at directory level and identify config, agents, commands, skills, and plugins.

**Step 3: Summarize for review**

Report custom project config, global config, project agents, global agents, custom commands, custom skills, and plugins without modifying global files.
