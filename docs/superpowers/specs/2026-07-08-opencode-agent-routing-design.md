**Status:** Locked (post-brainstorming, pre-plan)

# Opencode Agent Routing Design

## Goal

Configure this project's Opencode setup for control and quality by default while preserving existing Opencode behavior wherever possible.

The default conversation agent should use `openai/gpt-5.5` for planning, delegation, and final review. Codebase exploration, implementation, browser testing, and review work should be delegated to specialized agents running cheaper or role-specific models.

## Model Routing

- Default primary agent: `orchestrator` using `openai/gpt-5.5`.
- Explicit fallback primary agent: `orchestrator-fallback` using `verboo/glm-5.2`.
- Small model: `verboo/glm-5.2` for Opencode internal lightweight tasks.
- Implementation agent: `implementer` using `minimax-coding-plan/MiniMax-M3`.
- Built-in `explore` agent: keep built-in behavior, override model to `minimax-coding-plan/MiniMax-M3`.
- `web-tester` agent: use `minimax-coding-plan/MiniMax-M3`.
- `code-review` agent: use `zai-coding-plan/glm-5.2`.

## Agent Behavior

The `orchestrator` and `orchestrator-fallback` agents are primary agents. They should not edit files directly. Their prompt should require delegation for codebase exploration, implementation, verification, testing, review, and multi-step technical tasks.

They may answer directly only for lightweight conversational questions, configuration reasoning, or when the user explicitly asks not to delegate.

## Permissions

- `orchestrator`: `edit: deny`; tool usage for non-editing planning is allowed or asked according to the normal project defaults.
- `orchestrator-fallback`: same as `orchestrator`.
- `implementer`: `edit: allow`; shell commands should remain `ask` unless a narrower allowlist is later justified.
- Built-in model overrides should avoid changing prompts or permissions unless necessary.

## Compatibility Strategy

Use minimal overrides. Do not replace the built-in prompts for `explore`, `web-tester`, or `code-review` unless a specific behavior problem appears. Configure model routing through `opencode.json` and place non-trivial new agent prompts in `.opencode/agents/*.md`.

Opencode's config schema does not support a native per-agent fallback model field, so fallback is represented as a separate primary agent rather than an unsupported `fallback_model` field.

## Expected Files

- `opencode.json` for schema reference, default model, small model, default agent, and built-in agent model overrides.
- `.opencode/agents/orchestrator.md` for the GPT-5.5 planning and delegation prompt.
- `.opencode/agents/orchestrator-fallback.md` for the GLM fallback prompt.
- `.opencode/agents/implementer.md` for the MiniMax M3 implementation prompt.

## Verification

- Validate configuration shape against `https://opencode.ai/config.json`.
- Run an Opencode config/model listing command after writing files if available.
- Restart Opencode after configuration changes, because Opencode does not hot-reload config or agent files.
