import * as vscode from 'vscode';
import { ActionLogger } from '../utils/actionLogger';
import { PermissionManager } from '../utils/permissionManager';

interface BashInput {
    command: string;
    cwd?: string;
}

export class BashTool implements vscode.LanguageModelTool<BashInput> {
    readonly name = 'autonomy_bash';
    private outputBuffer: string = '';
    private terminal: vscode.Terminal | undefined;

    constructor(
        private actionLogger: ActionLogger,
        private permissionManager: PermissionManager
    ) {}

    async invoke(
        options: vscode.LanguageModelToolInvocationOptions<BashInput>,
        token: vscode.CancellationToken
    ): Promise<vscode.LanguageModelToolResult> {
        const { command, cwd } = options.input;

        try {
            // Check for blocked commands
            const config = vscode.workspace.getConfiguration('copilotAutonomy');
            const blockedCommands = config.get<string[]>('blockedCommands', []);

            for (const blocked of blockedCommands) {
                if (command.includes(blocked)) {
                    return new vscode.LanguageModelToolResult([
                        new vscode.LanguageModelTextPart(
                            `⛔ Command blocked for safety: "${command}"\n` +
                            `   Contains blocked pattern: "${blocked}"`
                        )
                    ]);
                }
            }

            // Request permission
            const hasPermission = await this.permissionManager.requestBashPermission(command);

            if (!hasPermission) {
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(`Command execution cancelled by user: ${command}`)
                ]);
            }

            // Get workspace folder
            const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
            if (!workspaceFolder) {
                throw new Error('No workspace folder open');
            }

            // Determine working directory
            const workingDir = cwd 
                ? vscode.Uri.joinPath(workspaceFolder.uri, cwd).fsPath
                : workspaceFolder.uri.fsPath;

            // Create or reuse terminal
            const terminalName = 'Copilot Autonomy';
            this.terminal = vscode.window.terminals.find(t => t.name === terminalName);
            
            if (!this.terminal) {
                this.terminal = vscode.window.createTerminal({
                    name: terminalName,
                    cwd: workingDir
                });
            }

            // Show the terminal
            this.terminal.show();

            // Execute the command
            // Note: We use a marker to help identify output
            const marker = `__AUTONOMY_CMD_${Date.now()}__`;
            const wrappedCommand = `echo "${marker}_START" && cd "${workingDir}" && ${command}; echo "${marker}_END_$?"`;
            
            this.terminal.sendText(wrappedCommand);

            // Log the action
            this.actionLogger.log({
                type: 'tool_invoke',
                tool: this.name,
                input: { command, cwd },
                success: true
            });

            // Note: VS Code doesn't provide direct terminal output access
            // We inform the user to check the terminal
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(
                    `🖥️ Executed command in terminal:\n` +
                    `   $ ${command}\n\n` +
                    `   Working directory: ${workingDir}\n` +
                    `   Check the terminal output for results.\n\n` +
                    `   💡 Use the diagnostics tool to check for any errors in the codebase.`
                )
            ]);

        } catch (error) {
            this.actionLogger.log({
                type: 'tool_error',
                tool: this.name,
                input: { command },
                error: String(error)
            });

            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(`Error executing command: ${error}`)
            ]);
        }
    }
}
