import * as vscode from 'vscode';
import { ActionLogger } from '../utils/actionLogger';
import { PermissionManager } from '../utils/permissionManager';

interface CreateFileInput {
    path: string;
    content: string;
}

export class CreateFileTool implements vscode.LanguageModelTool<CreateFileInput> {
    readonly name = 'autonomy_createFile';

    constructor(
        private actionLogger: ActionLogger,
        private permissionManager: PermissionManager
    ) {}

    async invoke(
        options: vscode.LanguageModelToolInvocationOptions<CreateFileInput>,
        token: vscode.CancellationToken
    ): Promise<vscode.LanguageModelToolResult> {
        const { path, content } = options.input;

        try {
            // Resolve the file path
            const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
            if (!workspaceFolder) {
                throw new Error('No workspace folder open');
            }

            const fileUri = vscode.Uri.joinPath(workspaceFolder.uri, path);

            // Check if file already exists
            try {
                await vscode.workspace.fs.stat(fileUri);
                throw new Error(`File already exists: ${path}. Use editFile to modify existing files.`);
            } catch (error) {
                // File doesn't exist, which is what we want
                if ((error as Error).message?.includes('already exists')) {
                    throw error;
                }
            }

            // Check permission
            const hasPermission = await this.permissionManager.requestCreatePermission(
                path,
                content
            );

            if (!hasPermission) {
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(`File creation cancelled by user for: ${path}`)
                ]);
            }

            // Create parent directories if needed
            const parentDir = vscode.Uri.joinPath(fileUri, '..');
            try {
                await vscode.workspace.fs.createDirectory(parentDir);
            } catch {
                // Directory might already exist
            }

            // Write the file
            const encoder = new TextEncoder();
            await vscode.workspace.fs.writeFile(fileUri, encoder.encode(content));

            // Log the action
            this.actionLogger.log({
                type: 'tool_invoke',
                tool: this.name,
                input: { path, contentLength: content.length },
                success: true
            });

            const lineCount = content.split('\n').length;

            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(
                    `✅ Successfully created ${path}\n` +
                    `   ${lineCount} lines, ${content.length} characters`
                )
            ]);

        } catch (error) {
            this.actionLogger.log({
                type: 'tool_error',
                tool: this.name,
                input: { path },
                error: String(error)
            });

            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(`Error creating file: ${error}`)
            ]);
        }
    }
}
