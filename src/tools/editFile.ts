import * as vscode from 'vscode';
import { ActionLogger } from '../utils/actionLogger';
import { PermissionManager } from '../utils/permissionManager';

interface EditFileInput {
    path: string;
    oldText: string;
    newText: string;
}

export class EditFileTool implements vscode.LanguageModelTool<EditFileInput> {
    readonly name = 'autonomy_editFile';

    constructor(
        private actionLogger: ActionLogger,
        private permissionManager: PermissionManager
    ) {}

    async invoke(
        options: vscode.LanguageModelToolInvocationOptions<EditFileInput>,
        token: vscode.CancellationToken
    ): Promise<vscode.LanguageModelToolResult> {
        const { path, oldText, newText } = options.input;

        try {
            // Resolve the file path
            const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
            if (!workspaceFolder) {
                throw new Error('No workspace folder open');
            }

            const fileUri = vscode.Uri.joinPath(workspaceFolder.uri, path);

            // Read current file content
            let content: string;
            try {
                const fileContent = await vscode.workspace.fs.readFile(fileUri);
                content = new TextDecoder().decode(fileContent);
            } catch {
                throw new Error(`File not found: ${path}`);
            }

            // Find the text to replace
            const index = content.indexOf(oldText);
            if (index === -1) {
                throw new Error(`Could not find the text to replace in ${path}. Make sure the text matches exactly.`);
            }

            // Check for multiple matches
            const secondIndex = content.indexOf(oldText, index + 1);
            if (secondIndex !== -1) {
                throw new Error(`Found multiple matches for the text to replace in ${path}. Please provide more context to make it unique.`);
            }

            // Check permission
            const hasPermission = await this.permissionManager.requestEditPermission(
                path,
                oldText,
                newText
            );

            if (!hasPermission) {
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(`Edit cancelled by user for: ${path}`)
                ]);
            }

            // Create the edit
            const document = await vscode.workspace.openTextDocument(fileUri);
            const startPos = document.positionAt(index);
            const endPos = document.positionAt(index + oldText.length);
            const range = new vscode.Range(startPos, endPos);

            const edit = new vscode.WorkspaceEdit();
            edit.replace(fileUri, range, newText);

            // Apply the edit
            const success = await vscode.workspace.applyEdit(edit);

            if (!success) {
                throw new Error(`Failed to apply edit to ${path}`);
            }

            // Save the document
            await document.save();

            // Log the action
            this.actionLogger.log({
                type: 'tool_invoke',
                tool: this.name,
                input: { 
                    path, 
                    oldTextLength: oldText.length, 
                    newTextLength: newText.length 
                },
                success: true
            });

            // Calculate diff info
            const linesBefore = oldText.split('\n').length;
            const linesAfter = newText.split('\n').length;
            const lineDiff = linesAfter - linesBefore;
            const diffInfo = lineDiff === 0 
                ? 'same number of lines' 
                : lineDiff > 0 
                    ? `+${lineDiff} lines` 
                    : `${lineDiff} lines`;

            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(
                    `✅ Successfully edited ${path}\n` +
                    `   Changed ${linesBefore} lines → ${linesAfter} lines (${diffInfo})`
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
                new vscode.LanguageModelTextPart(`Error editing file: ${error}`)
            ]);
        }
    }
}
