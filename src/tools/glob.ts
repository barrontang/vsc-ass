import * as vscode from 'vscode';
import { ActionLogger } from '../utils/actionLogger';

interface GlobInput {
    pattern: string;
    maxResults?: number;
}

export class GlobTool implements vscode.LanguageModelTool<GlobInput> {
    readonly name = 'autonomy_glob';

    constructor(private actionLogger: ActionLogger) {}

    async invoke(
        options: vscode.LanguageModelToolInvocationOptions<GlobInput>,
        token: vscode.CancellationToken
    ): Promise<vscode.LanguageModelToolResult> {
        const { pattern, maxResults = 100 } = options.input;

        try {
            // Find files matching the pattern
            const files = await vscode.workspace.findFiles(
                pattern,
                '**/node_modules/**', // Exclude node_modules by default
                maxResults,
                token
            );

            if (files.length === 0) {
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(`No files found matching pattern: ${pattern}`)
                ]);
            }

            // Get relative paths
            const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
            const relativePaths = files.map(file => {
                if (workspaceFolder) {
                    return vscode.workspace.asRelativePath(file);
                }
                return file.fsPath;
            });

            // Sort alphabetically
            relativePaths.sort();

            // Log the action
            this.actionLogger.log({
                type: 'tool_invoke',
                tool: this.name,
                input: { pattern, maxResults },
                success: true,
                resultCount: files.length
            });

            const result = `Found ${files.length} file(s) matching "${pattern}":\n\n` +
                relativePaths.map(p => `  ${p}`).join('\n');

            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(result)
            ]);

        } catch (error) {
            this.actionLogger.log({
                type: 'tool_error',
                tool: this.name,
                input: { pattern },
                error: String(error)
            });

            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(`Error searching files: ${error}`)
            ]);
        }
    }
}
