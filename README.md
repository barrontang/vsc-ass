# Copilot Autonomy

<p align="center">
  <img src="resources/icon.png" alt="Copilot Autonomy" width="128" height="128">
</p>

<p align="center">
  <strong>Autonomous coding assistant with Claude-like agentic capabilities for GitHub Copilot users</strong>
</p>

<p align="center">
  <a href="#features">Features</a> •
  <a href="#installation">Installation</a> •
  <a href="#usage">Usage</a> •
  <a href="#configuration">Configuration</a> •
  <a href="#tools">Tools</a> •
  <a href="#safety">Safety</a>
</p>

---

## Overview

Copilot Autonomy brings **Claude-like agentic coding capabilities** to VS Code. It enables autonomous, multi-step coding workflows that can read files, make edits, search code, run commands, and iterate until tasks are complete.

Unlike standard Copilot chat which requires constant user guidance, Copilot Autonomy can:

- 🔄 Execute multi-step tasks autonomously
- 📖 Read and understand your codebase
- ✏️ Make targeted edits with diff previews
- 🔍 Search for files and text patterns
- 🖥️ Run shell commands (with your approval)
- 🔧 Check for errors and fix them
- 🔁 Iterate until the task is complete

## Features

### 🤖 Agentic Loop

```
User Prompt → Plan → Tool Call → Observe → Replan → Iterate
```

The agent follows a systematic workflow:
1. **Understand** - Analyze your request
2. **Plan** - Create a step-by-step approach
3. **Execute** - Use tools to make changes
4. **Verify** - Check for errors and test
5. **Iterate** - Fix issues and continue

### 🛠️ Built-in Tools

| Tool | Description | Confirmation |
|------|-------------|--------------|
| **Read File** | Read file contents with line numbers | No |
| **Edit File** | Make precise text replacements | Yes (preview) |
| **Create File** | Create new files | Yes (preview) |
| **Find Files** | Search by glob pattern | No |
| **Search Text** | Grep across codebase | No |
| **Run Command** | Execute shell commands | Yes (dangerous) |
| **Diagnostics** | Get errors and warnings | No |
| **List Directory** | Explore project structure | No |

### 💬 Slash Commands

- `/plan` - Create a detailed implementation plan
- `/fix` - Find and fix bugs
- `/test` - Write and run tests
- `/refactor` - Refactor code for better quality
- `/explain` - Explain how code works
- `/record` - Save the current conversation to `record.md`

## Installation

### From VS Code Marketplace

1. Open VS Code
2. Go to Extensions (Ctrl+Shift+X)
3. Search for "Copilot Autonomy"
4. Click Install

### From Source

```bash
# Clone the repository
git clone https://github.com/copilot-autonomy/vscode-extension.git
cd vscode-extension

# Install dependencies
npm install

# Compile
npm run compile

# Launch in development mode
# Press F5 in VS Code
```

## Usage

### Quick Start

1. Open the Chat view (Ctrl+Shift+I)
2. Type `@autonomy` followed by your request
3. Review and approve any file changes or commands

### Examples

```
@autonomy Fix the bug in the login function and run the tests

@autonomy /plan Create a REST API for user management

@autonomy /refactor Extract the validation logic into a separate module

@autonomy /test Write unit tests for the utils module
```

### Using Context References

- `@file:src/main.ts#L10-50` - Reference specific file lines
- `@selection` - Reference current editor selection
- `@diagnostics` - Reference current errors/warnings

## Configuration

### Settings

| Setting | Default | Description |
|---------|---------|-------------|
| `copilotAutonomy.permissionMode` | `default` | Permission mode for tools |
| `copilotAutonomy.maxTurns` | `25` | Maximum turns per session |
| `copilotAutonomy.blockedCommands` | `[...]` | Blocked shell command patterns |
| `copilotAutonomy.showReasoningSteps` | `true` | Show reasoning in chat |
| `copilotAutonomy.enableTelemetry` | `true` | Enable anonymous telemetry |

### Permission Modes

| Mode | Behavior |
|------|----------|
| `default` | Ask for confirmation on every tool use |
| `acceptEdits` | Auto-approve file edits, ask for commands |
| `bypassPermissions` | Run all tools without confirmation ⚠️ |

### Custom Agent Configuration

Create `.github/agents/autonomy.md` in your project:

```markdown
---
name: Autonomy
description: Custom coding agent for this project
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

Custom instructions for your project...
```

## Tools

### Read File

Read file contents with optional line range:

```json
{
  "path": "src/utils.ts",
  "startLine": 10,
  "endLine": 50
}
```

### Edit File

Replace text in a file (shows diff preview):

```json
{
  "path": "src/utils.ts",
  "oldText": "function oldName(",
  "newText": "function newName("
}
```

### Create File

Create a new file:

```json
{
  "path": "src/newFile.ts",
  "content": "export function hello() {\n  return 'world';\n}"
}
```

### Find Files (Glob)

Search for files by pattern:

```json
{
  "pattern": "**/*.test.ts",
  "maxResults": 50
}
```

### Search Text (Grep)

Search for text across files:

```json
{
  "query": "TODO|FIXME",
  "isRegex": true,
  "include": "**/*.ts"
}
```

### Run Command (Bash)

Execute a shell command:

```json
{
  "command": "npm test",
  "cwd": "packages/core"
}
```

### Diagnostics

Get errors and warnings:

```json
{
  "path": "src/index.ts",
  "severity": "error"
}
```

## Safety

Copilot Autonomy is designed with safety as a priority:

### 🔒 Built-in Protections

- **Confirmation dialogs** for file edits and commands
- **Workspace scoping** - no access outside project
- **Command blocklist** - dangerous patterns blocked
- **Max turns limit** - prevents infinite loops
- **Action logging** - full audit trail

### ⚠️ Blocked Commands

By default, these patterns are blocked:

- `rm -rf`
- `sudo`
- `chmod 777`
- `> /dev/`
- `mkfs`
- `dd if=`

### 📋 Action Logging

View the action log:
- Command Palette → "Copilot Autonomy: View Action Log"

## MCP Server (Optional)

For advanced features like web search, install the MCP server:

```bash
cd mcp-server
npm install
npm run build
```

Configure in VS Code settings:

```json
{
  "copilot.chat.mcpServers": {
    "autonomy": {
      "command": "node",
      "args": ["path/to/mcp-server/dist/index.js"]
    }
  }
}
```

## Development

### Project Structure

```
├── src/
│   ├── extension.ts          # Extension entry point
│   ├── participants/
│   │   └── autonomyParticipant.ts  # Chat participant
│   ├── tools/
│   │   ├── index.ts          # Tool registration
│   │   ├── readFile.ts       # Read file tool
│   │   ├── editFile.ts       # Edit file tool
│   │   ├── createFile.ts     # Create file tool
│   │   ├── glob.ts           # Find files tool
│   │   ├── grep.ts           # Search text tool
│   │   ├── bash.ts           # Run command tool
│   │   ├── diagnostics.ts    # Diagnostics tool
│   │   └── listDir.ts        # List directory tool
│   └── utils/
│       ├── actionLogger.ts   # Action logging
│       └── permissionManager.ts  # Permission handling
├── mcp-server/               # Optional MCP server
├── .github/
│   ├── agents/
│   │   └── autonomy.md       # Custom agent definition
│   └── copilot-instructions.md  # Project instructions
├── package.json              # Extension manifest
└── tsconfig.json             # TypeScript config
```

### Building

```bash
npm install
npm run compile
```

### Testing

```bash
npm test
```

### Debugging

1. Press F5 to launch Extension Development Host
2. Open a test workspace
3. Use `@autonomy` in chat

## Contributing

Contributions are welcome! Please read our [Contributing Guide](CONTRIBUTING.md).

## License

MIT License - see [LICENSE](LICENSE) for details.

## Acknowledgments

- Inspired by [Claude Code](https://claude.ai) and [Claude Agent SDK](https://platform.claude.com/docs/en/agent-sdk)
- Built on [VS Code Chat Participant API](https://code.visualstudio.com/api/extension-guides/ai/chat)
- Thanks to the GitHub Copilot team for the extensibility framework
