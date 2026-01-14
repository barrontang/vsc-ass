# Contributing to Copilot Autonomy

Thank you for your interest in contributing to Copilot Autonomy! This document provides guidelines and information for contributors.

## Getting Started

### Prerequisites

- Node.js 18+
- VS Code 1.96+
- Git

### Development Setup

1. Fork and clone the repository:
   ```bash
   git clone https://github.com/YOUR_USERNAME/copilot-autonomy.git
   cd copilot-autonomy
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Open in VS Code:
   ```bash
   code .
   ```

4. Press F5 to launch the Extension Development Host

## Project Structure

```
├── src/
│   ├── extension.ts          # Extension entry point
│   ├── participants/         # Chat participant implementations
│   ├── tools/                # Language model tools
│   └── utils/                # Utility classes
├── mcp-server/               # Optional MCP server
├── .github/                  # GitHub templates and agent configs
└── test/                     # Test files
```

## Code Style

- Use TypeScript for all new code
- Follow the existing code style
- Use ESLint and Prettier for formatting
- Add JSDoc comments for public APIs
- Keep files under 300 lines when possible

## Testing

Run tests:
```bash
npm test
```

Write tests for:
- All new tools
- Permission logic
- Error handling paths

## Submitting Changes

### Bug Reports

1. Check existing issues first
2. Include VS Code version, extension version, and OS
3. Provide steps to reproduce
4. Include error messages and logs

### Feature Requests

1. Check existing issues and discussions
2. Describe the use case
3. Explain expected behavior
4. Consider implementation approach

### Pull Requests

1. Create a branch from `main`:
   ```bash
   git checkout -b feature/your-feature-name
   ```

2. Make your changes with clear commits

3. Update documentation if needed

4. Add tests for new functionality

5. Ensure all tests pass:
   ```bash
   npm test
   npm run lint
   ```

6. Submit a pull request with:
   - Clear description of changes
   - Reference to related issues
   - Screenshots for UI changes

## Coding Guidelines

### Tools

When adding a new tool:

1. Create a new file in `src/tools/`
2. Implement the `vscode.LanguageModelTool` interface
3. Add to tool registration in `src/tools/index.ts`
4. Add schema in `package.json` under `languageModelTools`
5. Update README documentation

Example tool structure:
```typescript
import * as vscode from 'vscode';
import { ActionLogger } from '../utils/actionLogger';

interface MyToolInput {
    param: string;
}

export class MyTool implements vscode.LanguageModelTool<MyToolInput> {
    readonly name = 'autonomy_myTool';

    constructor(private actionLogger: ActionLogger) {}

    async invoke(
        options: vscode.LanguageModelToolInvocationOptions<MyToolInput>,
        token: vscode.CancellationToken
    ): Promise<vscode.LanguageModelToolResult> {
        // Implementation
    }
}
```

### Safety

- Always validate inputs
- Use permission manager for destructive actions
- Log all tool invocations
- Handle errors gracefully
- Consider workspace boundaries

## Community

- Be respectful and inclusive
- Help others in issues and discussions
- Share your use cases and feedback

## License

By contributing, you agree that your contributions will be licensed under the MIT License.
