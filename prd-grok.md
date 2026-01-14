Here is a **Product Requirements Document (PRD)** for a **VS Code Assistant Tool** (extension / agent) inspired by Anthropic's Claude Code / Agent SDK capabilities, but specifically targeted at **GitHub Copilot users** in Visual Studio Code.

This tool would bring more autonomous, agentic, Claude-like behavior (read/edit/execute loop, strong reasoning, file-system awareness) into the GitHub Copilot ecosystem — either as a **custom agent**, a **chat participant** extension, or an enhanced MCP-integrated experience — while remaining compatible with existing Copilot workflows.

### Product Requirements Document  
**VS Code Autonomous Coding Assistant (Claude-inspired for Copilot Users)**  
**Codename:** "Copilot Autonomy" or "Agent+ for Copilot"

**Version:** 1.0 (MVP)  
**Date:** January 2026  
**Target Users:** GitHub Copilot Individual / Business / Enterprise users in VS Code who want more agentic, autonomous coding help than current #copilotCodingAgent or standard chat provides.

### 1. Problem Statement & Opportunity

GitHub Copilot in VS Code offers excellent inline completions and chat, but:
- Chat is mostly reactive (suggest → accept/reject).
- Coding agent (#copilotCodingAgent) runs in cloud/GitHub Actions (isolated, slower feedback, PR-based).
- Limited local autonomy: no seamless local read → reason → edit → bash → iterate loop without heavy user intervention.
- Users familiar with Claude Code / Agent SDK miss the "hands-on computer use" feel (direct file edits, bash execution, iterative fixing with high reasoning quality).

**Opportunity:** Create a local-first, highly agentic assistant that feels like Claude Code but lives natively inside Copilot Chat / Agents system — using VS Code Chat Participant API, Custom Agents (.agent.md), and optionally MCP servers.

### 2. Goals & Success Metrics

**Primary Goals**
- Enable autonomous multi-step coding tasks locally in VS Code (fix bug → write test → run test → iterate).
- Match or approach Claude Sonnet-level reasoning quality and tool reliability.
- Zero or minimal context switching (no external CLI needed).
- Respect Copilot safety model (user confirmation for edits/commands).

**Success Metrics (MVP)**
- >70% task completion rate on SWE-bench-like local tasks without manual intervention after initial approval.
- Average turns per task < 8 (planning + actions).
- User NPS ≥ +40 for "feels more powerful than standard Copilot chat".
- <5% unintended file/command executions (safety).

### 3. Target Persona

- Mid-to-senior developer using VS Code + GitHub Copilot daily.
- Works on medium/large codebases (monorepos, multiple languages).
- Frequently fixes bugs, refactors, writes tests, integrates libraries.
- Has tried Claude Code / Cursor / Aider and likes the agentic style but prefers staying in Copilot ecosystem.

### 4. Key Features & Requirements

#### 4.1 Core Agentic Loop (Inspired by Claude Agent SDK)
- **Read** current workspace context (open files, selection, git status, diagnostics).
- **Reason** step-by-step (visible in chat).
- **Tool calls** → execute → observe → replan.
- Streaming reasoning + tool results in Copilot Chat view.
- Supports iterative sessions (resume after pause).

#### 4.2 Built-in Tools (MVP)
Must be implementable via VS Code proposed APIs + MCP where needed.

| Tool              | Description                                                                 | Implementation Path                          | User Confirmation? |
|-------------------|-----------------------------------------------------------------------------|----------------------------------------------|--------------------|
| read_file         | Read full or partial file content                                           | VS Code workspace API                        | No                 |
| edit_file         | Replace/insert/delete in file (diff style)                                  | VS Code edit + apply workspaceEdit           | Yes (preview)      |
| glob_files        | Find files by pattern (e.g. **/*.ts)                                        | VS Code findFiles                            | No                 |
| grep_search       | Search text/pattern across files                                            | ripgrep via task or extension API            | No                 |
| run_bash          | Execute shell command in integrated terminal (npm test, git, etc.)          | VS Code Terminal API or task provider        | Yes (dangerous)    |
| get_diagnostics   | Get errors/warnings from current file/project                               | VS Code languages API                        | No                 |
| apply_diff        | Apply unified diff patch to one/multiple files                              | Built-in Copilot Edits style                 | Yes                |

#### 4.3 User Experience & Integration Points
- Activate via **@autonomy** chat participant or **custom agent** selector (#autonomy).
- Slash commands: /plan, /fix, /test, /refactor.
- Inline @-mentions: @file:src/main.py#L10-50, @selection, @diagnostics.
- **Permission modes** (like Claude):
  - Ask for every edit/command (default)
  - Auto-apply safe edits (edits in open files)
  - Bypass for trusted sessions
- Visual feedback: inline diffs (like Copilot Edits), terminal output streamed to chat.
- Undo stack for agent-applied changes.

#### 4.4 Safety & Controls
- All destructive actions require explicit approval (checkbox / button in chat).
- Scoped to workspace (no global FS access).
- Rate limiting / cost guardrails (token tracking if using paid models).
- Log viewer for agent actions (what was read/edited/run).

#### 4.5 Configuration & Customization
- .github/agents/autonomy.agent.md style file:
  ```yaml
  name: Autonomy
  description: Claude-style autonomous coding agent
  model: claude-3.5-sonnet-20241022 (or BYOK / GitHub Models)
  tools: [read_file, edit_file, run_bash, glob_files, grep_search]
  system_prompt: |
    You are an expert autonomous senior engineer.
    Think step-by-step. Use tools minimally but effectively.
    Always show plan first.
  permission_mode: ask_for_edits
  ```
- User-level custom instructions merged automatically.

### 5. Non-Goals (MVP)
- Full browser control (clicks, screenshots).
- Multi-agent orchestration.
- Remote/cloud execution (use existing #copilotCodingAgent for that).
- Package installation via agent (safety risk).
- Vision / image understanding.

### 6. Technical Approach Options
1. **Pure Custom Agent (.agent.md + built-in tools)** — easiest, no extension publish needed.
2. **Chat Participant Extension** — register @autonomy participant, call Anthropic API directly (with tool definitions), apply edits via VS Code API.
3. **MCP Server + Copilot** — expose local tools via MCP, let Copilot agent call them (future-proof, but more complex).
4. **Hybrid** — custom agent profile + optional extension for advanced tools.

**Recommended MVP path:** Start with Custom Agent (.agent.md) + MCP server for bash/edit power, then evolve to full chat participant extension.

### 7. Risks & Mitigations
- **Risk:** Model loops / hallucinations → Mitigation: strong system prompt + max turns limit.
- **Risk:** Unsafe command execution → Mitigation: default to ask + blocklist common dangerous commands.
- **Risk:** High token cost → Mitigation: caching, short context summaries, user-set budget.
- **Risk:** API dependency (Anthropic key needed) → Mitigation: support GitHub Models / BYOK fallback.

This PRD outlines a realistic evolution toward bringing Claude-like agentic power into the GitHub Copilot VS Code experience without replacing it — focusing on local autonomy, safety, and deep IDE integration.