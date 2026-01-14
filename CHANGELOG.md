# Changelog

All notable changes to the Copilot Autonomy extension will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-01-14

### Added
- Initial release of Copilot Autonomy
- Chat participant `@autonomy` for autonomous coding assistance
- Language model tools:
  - `autonomy_readFile` - Read file contents
  - `autonomy_editFile` - Edit files with diff preview
  - `autonomy_createFile` - Create new files
  - `autonomy_glob` - Find files by pattern
  - `autonomy_grep` - Search text across files
  - `autonomy_bash` - Execute shell commands
  - `autonomy_diagnostics` - Get errors and warnings
  - `autonomy_listDir` - List directory contents
- Slash commands: `/plan`, `/fix`, `/test`, `/refactor`, `/explain`
- Permission system with three modes: `default`, `acceptEdits`, `bypassPermissions`
- Safety features:
  - Confirmation dialogs for destructive actions
  - Command blocklist for dangerous patterns
  - Workspace scoping
  - Max turns limit
- Action logging with export capability
- MCP server for additional tools (web search, fetch URL)
- Custom agent template (`.github/agents/autonomy.md`)
- Custom instructions support (`.github/copilot-instructions.md`)

### Security
- Blocked dangerous shell command patterns by default
- All file edits require user confirmation in default mode
- Terminal commands always require confirmation unless in bypass mode
