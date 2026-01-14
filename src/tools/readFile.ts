import * as vscode from 'vscode';
import { ActionLogger } from '../utils/actionLogger';

interface ReadFileInput {
    path: string;
    startLine?: number;
    endLine?: number;
}

export class ReadFileTool implements vscode.LanguageModelTool<ReadFileInput> {
    readonly name = 'autonomy_readFile';

    constructor(private actionLogger: ActionLogger) {}

    async invoke(
        options: vscode.LanguageModelToolInvocationOptions<ReadFileInput>,
        token: vscode.CancellationToken
    ): Promise<vscode.LanguageModelToolResult> {
        const { path, startLine, endLine } = options.input;

        try {
            // Resolve the file path
            const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
            if (!workspaceFolder) {
                throw new Error('No workspace folder open');
            }

            const fileUri = vscode.Uri.joinPath(workspaceFolder.uri, path);

            // Check if file exists
            try {
                await vscode.workspace.fs.stat(fileUri);
            } catch {
                throw new Error(`File not found: ${path}`);
            }

            // Read file content
            const content = await vscode.workspace.fs.readFile(fileUri);
            const text = new TextDecoder().decode(content);
            const lines = text.split('\n');

            // Apply line range if specified
            let resultLines = lines;
            let lineInfo = '';
            
            if (startLine !== undefined || endLine !== undefined) {
                const start = Math.max(0, (startLine ?? 1) - 1);
                const end = endLine ?? lines.length;
                resultLines = lines.slice(start, end);
                lineInfo = ` (lines ${start + 1}-${Math.min(end, lines.length)})`;
            }

            // Add line numbers
            const startIdx = (startLine ?? 1) - 1;
            const numberedLines = resultLines.map((line, i) => 
                `${startIdx + i + 1}: ${line}`
            );

            const result = `File: ${path}${lineInfo}\n${'─'.repeat(40)}\n${numberedLines.join('\n')}`;

            // Log the action
            this.actionLogger.log({
                type: 'tool_invoke',
                tool: this.name,
                input: { path, startLine, endLine },
                success: true
            });

            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(result)
            ]);

        } catch (error) {
            this.actionLogger.log({
                type: 'tool_error',
                tool: this.name,
                input: { path, startLine, endLine },
                error: String(error)
            });

            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(`Error reading file: ${error}`)
            ]);
        }
    }
}
