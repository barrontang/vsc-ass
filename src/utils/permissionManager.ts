import * as vscode from 'vscode';

export type PermissionMode = 'default' | 'acceptEdits' | 'bypassPermissions';

export class PermissionManager {
    private getPermissionMode(): PermissionMode {
        const config = vscode.workspace.getConfiguration('copilotAutonomy');
        return config.get<PermissionMode>('permissionMode', 'default');
    }

    /**
     * Request permission to edit a file
     */
    async requestEditPermission(
        path: string,
        oldText: string,
        newText: string
    ): Promise<boolean> {
        const mode = this.getPermissionMode();

        // Bypass permissions mode - auto approve
        if (mode === 'bypassPermissions' || mode === 'acceptEdits') {
            return true;
        }

        // Default mode - ask user
        return this.showEditConfirmation(path, oldText, newText);
    }

    /**
     * Request permission to create a file
     */
    async requestCreatePermission(
        path: string,
        content: string
    ): Promise<boolean> {
        const mode = this.getPermissionMode();

        // Bypass permissions mode - auto approve
        if (mode === 'bypassPermissions' || mode === 'acceptEdits') {
            return true;
        }

        // Default mode - ask user
        return this.showCreateConfirmation(path, content);
    }

    /**
     * Request permission to run a bash command
     */
    async requestBashPermission(command: string): Promise<boolean> {
        const mode = this.getPermissionMode();

        // Only bypass mode auto-approves bash commands
        if (mode === 'bypassPermissions') {
            return true;
        }

        // Both default and acceptEdits modes ask for bash confirmation
        return this.showBashConfirmation(command);
    }

    /**
     * Show edit confirmation dialog
     */
    private async showEditConfirmation(
        path: string,
        oldText: string,
        newText: string
    ): Promise<boolean> {
        // Create a simple diff preview
        const oldLines = oldText.split('\n').length;
        const newLines = newText.split('\n').length;
        const lineDiff = newLines - oldLines;
        const diffInfo = lineDiff === 0 
            ? 'same lines' 
            : lineDiff > 0 
                ? `+${lineDiff} lines` 
                : `${lineDiff} lines`;

        const message = `Copilot Autonomy wants to edit:\n\n📄 ${path}\n\nChanges: ${oldLines} → ${newLines} lines (${diffInfo})`;

        const result = await vscode.window.showInformationMessage(
            message,
            { modal: true },
            'Allow',
            'Show Diff',
            'Deny'
        );

        if (result === 'Show Diff') {
            // Show diff in a new editor
            await this.showDiffEditor(path, oldText, newText);
            
            // Ask again after showing diff
            const finalResult = await vscode.window.showInformationMessage(
                'Apply this edit?',
                { modal: true },
                'Allow',
                'Deny'
            );
            
            return finalResult === 'Allow';
        }

        return result === 'Allow';
    }

    /**
     * Show create file confirmation dialog
     */
    private async showCreateConfirmation(
        path: string,
        content: string
    ): Promise<boolean> {
        const lineCount = content.split('\n').length;
        const charCount = content.length;

        const message = `Copilot Autonomy wants to create:\n\n📄 ${path}\n\nSize: ${lineCount} lines, ${charCount} characters`;

        const result = await vscode.window.showInformationMessage(
            message,
            { modal: true },
            'Allow',
            'Preview',
            'Deny'
        );

        if (result === 'Preview') {
            // Show content preview in a new editor
            const doc = await vscode.workspace.openTextDocument({
                content: content,
                language: this.detectLanguage(path)
            });
            await vscode.window.showTextDocument(doc, { preview: true });
            
            // Ask again after preview
            const finalResult = await vscode.window.showInformationMessage(
                `Create file ${path}?`,
                { modal: true },
                'Allow',
                'Deny'
            );
            
            return finalResult === 'Allow';
        }

        return result === 'Allow';
    }

    /**
     * Show bash command confirmation dialog
     */
    private async showBashConfirmation(command: string): Promise<boolean> {
        const message = `Copilot Autonomy wants to run:\n\n$ ${command}\n\n⚠️ Terminal commands can modify your system.`;

        const result = await vscode.window.showWarningMessage(
            message,
            { modal: true },
            'Allow',
            'Deny'
        );

        return result === 'Allow';
    }

    /**
     * Show a diff editor for the changes
     */
    private async showDiffEditor(
        path: string,
        oldText: string,
        newText: string
    ): Promise<void> {
        // Create virtual documents for the diff
        const originalDoc = await vscode.workspace.openTextDocument({
            content: oldText,
            language: this.detectLanguage(path)
        });

        const modifiedDoc = await vscode.workspace.openTextDocument({
            content: newText,
            language: this.detectLanguage(path)
        });

        // Show diff
        await vscode.commands.executeCommand(
            'vscode.diff',
            originalDoc.uri,
            modifiedDoc.uri,
            `${path}: Original ↔ Modified`
        );
    }

    /**
     * Detect language from file extension
     */
    private detectLanguage(path: string): string {
        const ext = path.split('.').pop()?.toLowerCase();
        const languageMap: Record<string, string> = {
            'ts': 'typescript',
            'tsx': 'typescriptreact',
            'js': 'javascript',
            'jsx': 'javascriptreact',
            'py': 'python',
            'rb': 'ruby',
            'go': 'go',
            'rs': 'rust',
            'java': 'java',
            'c': 'c',
            'cpp': 'cpp',
            'h': 'c',
            'hpp': 'cpp',
            'cs': 'csharp',
            'php': 'php',
            'swift': 'swift',
            'kt': 'kotlin',
            'scala': 'scala',
            'html': 'html',
            'css': 'css',
            'scss': 'scss',
            'less': 'less',
            'json': 'json',
            'yaml': 'yaml',
            'yml': 'yaml',
            'xml': 'xml',
            'md': 'markdown',
            'sql': 'sql',
            'sh': 'shellscript',
            'bash': 'shellscript',
            'zsh': 'shellscript',
            'dockerfile': 'dockerfile'
        };

        return languageMap[ext || ''] || 'plaintext';
    }
}
