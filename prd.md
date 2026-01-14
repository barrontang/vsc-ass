# Product Requirements Document
## VS Code Autonomous Coding Assistant

**Codename:** "Copilot Autonomy"  
**Version:** 1.0 (MVP)  
**Date:** January 2026  
**Authors:** Product Team

---

## Executive Summary

This PRD outlines a VS Code extension that brings Claude-like agentic coding capabilities to GitHub Copilot users. The tool enables autonomous, multi-step coding workflows (read → reason → edit → execute → iterate) while respecting VS Code's safety model and leveraging native extensibility APIs.

---

## 1. Problem Statement & Opportunity

### Current Limitations
GitHub Copilot in VS Code offers excellent inline completions and chat, but:
- **Reactive chat model**: Suggest → accept/reject flow requires constant user intervention
- **Cloud-based agent**: `#copilotCodingAgent` runs in GitHub Actions (isolated, slower feedback, PR-based)
- **Limited local autonomy**: No seamless local read → reason → edit → bash → iterate loop
- **Tool gap**: Users familiar with Claude Code / Agent SDK expect direct file edits, bash execution, and iterative self-correction

### Market Opportunity
Developers increasingly expect AI assistants to:
1. Execute multi-step tasks autonomously (fix bug → write test → run test → iterate)
2. Maintain workspace context across operations
3. Self-correct based on execution feedback
4. Integrate deeply with IDE tooling

**Solution:** A local-first, highly agentic assistant built on VS Code's native AI extensibility stack—combining **Custom Agents**, **Chat Participant API**, **Language Model Tools**, and **MCP servers**.

---

## 2. Goals & Success Metrics

### Primary Goals
| Goal | Description |
|------|-------------|
| Autonomous workflows | Enable multi-step coding tasks locally without constant intervention |
| High reasoning quality | Match Claude Sonnet-level planning and tool-use reliability |
| Zero context switching | No external CLI or terminal required for common tasks |
| Safety-first | Respect VS Code's permission model with user confirmation for destructive actions |

### Success Metrics (MVP)
| Metric | Target |
|--------|--------|
| Task completion rate | >70% on SWE-bench-like local tasks without manual intervention |
| Average turns per task | <8 (planning + actions) |
| User NPS | ≥+40 for "more powerful than standard Copilot chat" |
| Safety incidents | <5% unintended file/command executions |
| Adoption | 1,000+ weekly active users within 3 months of launch |

---

## 3. Target Persona

### Primary User Profile
- **Role:** Mid-to-senior developer using VS Code + GitHub Copilot daily
- **Codebase:** Medium/large projects (monorepos, multi-language)
- **Tasks:** Bug fixes, refactoring, test writing, library integration
- **Experience:** Has tried Claude Code / Cursor / Aider; appreciates agentic workflows but prefers staying in Copilot ecosystem

### User Stories
1. *"As a developer, I want to describe a bug and have the AI find the root cause, fix it, and run tests—without me manually guiding each step."*
2. *"As a team lead, I want to set up coding standards once and have the AI follow them automatically across all tasks."*
3. *"As a security-conscious developer, I want to review and approve all file edits and terminal commands before execution."*

---

## 4. Key Features & Requirements

### 4.1 Core Agentic Loop
Inspired by Claude Agent SDK's `query()` streaming pattern:

```
┌─────────────────────────────────────────────────────────────┐
│  User Prompt  →  Plan  →  Tool Call  →  Observe  →  Replan  │
│       ↑                                              │      │
│       └──────────────── Iterate ─────────────────────┘      │
└─────────────────────────────────────────────────────────────┘
```

**Core Behaviors:**
- **Read**: Workspace context (open files, selection, git status, diagnostics)
- **Reason**: Step-by-step planning visible in chat stream
- **Act**: Tool calls with automatic result observation
- **Iterate**: Self-correction based on execution feedback (errors, test failures)
- **Resume**: Support for pausing and resuming sessions

### 4.2 Built-in Tools (MVP)

| Tool | Description | VS Code API | Confirmation |
|------|-------------|-------------|--------------|
| `Read` | Read full or partial file content | `workspace.fs.readFile` | No |
| `Edit` | Replace/insert/delete in file (diff preview) | `WorkspaceEdit` + `applyEdit` | Yes (preview) |
| `Glob` | Find files by pattern (`**/*.ts`) | `workspace.findFiles` | No |
| `Grep` | Search text/regex across files | `workspace.textSearchProvider` | No |
| `Bash` | Execute shell command in terminal | `Terminal.sendText` | Yes (dangerous) |
| `Diagnostics` | Get errors/warnings from language services | `languages.getDiagnostics` | No |
| `WebSearch` | Search the web for documentation/examples | MCP server | No |

**Permission Modes** (aligned with Claude Agent SDK):
| Mode | Behavior | Use Case |
|------|----------|----------|
| `default` | Prompt for every tool invocation | Maximum control |
| `acceptEdits` | Auto-approve file edits, prompt for Bash | Trusted development |
| `bypassPermissions` | Run without prompts | CI/CD pipelines, automation |

### 4.3 User Experience & Integration

#### Invocation Methods
- **Chat Participant**: `@autonomy` mention in Copilot Chat
- **Custom Agent**: Select from agent picker (defined via `.github/agents/`)
- **Slash Commands**: `/plan`, `/fix`, `/test`, `/refactor`, `/explain`

#### Context References
- `@file:src/main.py#L10-50` - Specific file/lines
- `@selection` - Current editor selection
- `@diagnostics` - Current errors/warnings
- `@terminal` - Recent terminal output

#### Visual Feedback
- Streaming reasoning text in chat
- Inline diff preview for edits (Copilot Edits style)
- Terminal output streamed to chat response
- Progress indicators for multi-step operations
- Undo stack for agent-applied changes

### 4.4 Configuration System

#### Custom Agent Definition (`.github/agents/autonomy.md`)
```markdown
---
name: Autonomy
description: Autonomous coding agent for complex tasks
model: claude-sonnet-4-20250514
tools:
  - Read
  - Edit
  - Glob
  - Grep
  - Bash
permissionMode: acceptEdits
---

# System Instructions

You are an expert autonomous senior engineer. Follow these principles:

1. **Plan First**: Always outline your approach before making changes
2. **Minimal Tool Use**: Use tools effectively but sparingly
3. **Verify Results**: Run tests or checks after modifications
4. **Explain Decisions**: Provide clear reasoning for your choices

## Project Context
- This is a TypeScript monorepo using pnpm
- Follow ESLint rules and Prettier formatting
- Write tests using Vitest
```

#### Custom Instructions Integration
Automatically merges with:
- `.github/copilot-instructions.md` (project-level)
- User-level VS Code settings
- Workspace-specific overrides

### 4.5 Safety & Controls

| Control | Implementation |
|---------|----------------|
| Confirmation dialogs | Button/checkbox in chat for destructive actions |
| Workspace scoping | No access outside workspace root |
| Command blocklist | Prevent `rm -rf`, `sudo`, etc. by default |
| Token budget | User-configurable cost limits |
| Action logging | Full audit trail of reads/edits/commands |
| Max turns | Configurable iteration limit (default: 25) |

---

## 5. Technical Architecture

### 5.1 Implementation Approaches

| Approach | Pros | Cons | Recommended For |
|----------|------|------|-----------------|
| **Custom Agent** (`.github/agents/*.md`) | Zero setup, no extension needed | Limited tool customization | Quick start, simple workflows |
| **Language Model Tool** (Extension) | Deep VS Code API access, Marketplace distribution | Requires extension development | Advanced IDE integration |
| **MCP Server** | Portable across tools, remote deployment | No VS Code API access | External service integration |
| **Chat Participant** (Extension) | Full control over interaction flow | Most complex to build | Complete custom experience |

### 5.2 Recommended MVP Architecture

```
┌────────────────────────────────────────────────────────────────┐
│                        VS Code Extension                        │
├─────────────────────┬──────────────────────────────────────────┤
│  Chat Participant   │  Language Model Tools                     │
│  (@autonomy)        │  - ReadTool, EditTool, GlobTool          │
│                     │  - GrepTool, BashTool, DiagnosticsTool   │
├─────────────────────┴──────────────────────────────────────────┤
│                    MCP Server (Optional)                        │
│  - WebSearch, Database, External APIs                           │
└────────────────────────────────────────────────────────────────┘
```

**Phase 1 (MVP):** Custom Agent + MCP server for basic tools  
**Phase 2:** Chat Participant extension with full tool suite  
**Phase 3:** Advanced features (sessions, hooks, multi-agent)

### 5.3 Key VS Code APIs Used
- `vscode.chat.createChatParticipant()` - Register chat participant
- `vscode.lm.tools` - Register and invoke language model tools
- `vscode.workspace.applyEdit()` - Apply file modifications
- `vscode.window.createTerminal()` - Execute shell commands
- `vscode.languages.getDiagnostics()` - Access error/warning info
- `ChatResponseStream` - Stream responses with markdown, buttons, progress

---

## 6. Non-Goals (MVP)

| Excluded | Rationale |
|----------|-----------|
| Browser control (clicks, screenshots) | Scope creep, security concerns |
| Multi-agent orchestration | Complexity; defer to v2 |
| Remote/cloud execution | Use existing `#copilotCodingAgent` |
| Package installation | Security risk without sandboxing |
| Vision/image understanding | Model capability limitations |
| Notebook execution | Separate product area |

---

## 7. Risks & Mitigations

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Model loops/hallucinations | Medium | High | Strong system prompt + max turns limit + loop detection |
| Unsafe command execution | Medium | Critical | Default to ask + command blocklist + workspace scoping |
| High token cost | High | Medium | Context caching, streaming, user-set budget alerts |
| API key dependency | Medium | Medium | Support GitHub Models, Azure OpenAI, BYOK options |
| Extension review delays | Medium | Medium | Start with Custom Agent approach for faster iteration |
| Competitive response | High | Medium | Focus on Copilot integration as differentiator |

---

## 8. Success Criteria & Milestones

### Phase 1: Foundation (Weeks 1-4)
- [ ] Custom Agent definition with basic tools (Read, Edit, Glob)
- [ ] MCP server for Bash execution
- [ ] Basic permission flow (ask for edits)
- [ ] Internal dogfooding release

### Phase 2: Extension (Weeks 5-8)
- [ ] Chat Participant with full tool suite
- [ ] Streaming responses with progress indicators
- [ ] Custom instructions integration
- [ ] VS Code Marketplace submission

### Phase 3: Polish (Weeks 9-12)
- [ ] Session persistence and resume
- [ ] Advanced permission modes
- [ ] Telemetry and success metrics
- [ ] Public launch

---

## 9. Open Questions

1. **Model selection**: Should users be able to switch models mid-session?
2. **Cost visibility**: How prominently should token usage be displayed?
3. **Team features**: Should agent definitions sync via `.github/` or settings sync?
4. **Offline mode**: Support for local models (Ollama, llama.cpp)?

---

## 10. References

- [VS Code Chat Participant API](https://code.visualstudio.com/api/extension-guides/ai/chat)
- [VS Code Language Model Tools API](https://code.visualstudio.com/api/extension-guides/ai/tools)
- [VS Code MCP Integration](https://code.visualstudio.com/docs/copilot/customization/mcp-servers)
- [VS Code Custom Agents](https://code.visualstudio.com/docs/copilot/customization/custom-agents)
- [Claude Agent SDK Quickstart](https://platform.claude.com/docs/en/agent-sdk/quickstart)
- [Claude Agent SDK Permissions](https://platform.claude.com/docs/en/agent-sdk/permissions)

---

*This PRD outlines a realistic path to bringing Claude-like agentic capabilities into the GitHub Copilot VS Code experience—prioritizing local autonomy, safety, and deep IDE integration.*