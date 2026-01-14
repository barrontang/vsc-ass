import * as vscode from 'vscode';

export interface ActionLogEntry {
    timestamp: string;
    type: string;
    sessionId?: string;
    tool?: string;
    input?: unknown;
    error?: string;
    success?: boolean;
    resultCount?: number;
    resultLength?: number;
    turnCount?: number;
    status?: string;
    prompt?: string;
    command?: string;
    kind?: vscode.ChatResultFeedbackKind;
}

export class ActionLogger {
    private logs: ActionLogEntry[] = [];
    private outputChannel: vscode.OutputChannel;
    private maxLogs: number = 1000;

    constructor(private context: vscode.ExtensionContext) {
        this.outputChannel = vscode.window.createOutputChannel('Copilot Autonomy');
        
        // Load persisted logs
        const savedLogs = context.workspaceState.get<ActionLogEntry[]>('actionLogs');
        if (savedLogs) {
            this.logs = savedLogs;
        }
    }

    /**
     * Log an action
     */
    log(entry: Omit<ActionLogEntry, 'timestamp'>): void {
        const fullEntry: ActionLogEntry = {
            ...entry,
            timestamp: new Date().toISOString()
        };

        // Add to in-memory logs
        this.logs.push(fullEntry);

        // Trim if too many logs
        if (this.logs.length > this.maxLogs) {
            this.logs = this.logs.slice(-this.maxLogs);
        }

        // Persist to workspace state
        this.context.workspaceState.update('actionLogs', this.logs);

        // Write to output channel
        this.outputChannel.appendLine(this.formatLogEntry(fullEntry));
    }

    /**
     * Get all logs
     */
    getLogs(): ActionLogEntry[] {
        return [...this.logs];
    }

    /**
     * Get logs for a specific session
     */
    getSessionLogs(sessionId: string): ActionLogEntry[] {
        return this.logs.filter(log => log.sessionId === sessionId);
    }

    /**
     * Clear all logs
     */
    clear(): void {
        this.logs = [];
        this.context.workspaceState.update('actionLogs', []);
        this.outputChannel.clear();
    }

    /**
     * Show the log in the output channel
     */
    showLog(): void {
        this.outputChannel.show();
    }

    /**
     * Format a log entry for display
     */
    private formatLogEntry(entry: ActionLogEntry): string {
        const time = new Date(entry.timestamp).toLocaleTimeString();
        const parts: string[] = [`[${time}] ${entry.type.toUpperCase()}`];

        if (entry.sessionId) {
            parts.push(`session=${entry.sessionId.slice(-6)}`);
        }

        if (entry.tool) {
            parts.push(`tool=${entry.tool}`);
        }

        if (entry.success !== undefined) {
            parts.push(entry.success ? '✓' : '✗');
        }

        if (entry.resultCount !== undefined) {
            parts.push(`count=${entry.resultCount}`);
        }

        if (entry.turnCount !== undefined) {
            parts.push(`turns=${entry.turnCount}`);
        }

        if (entry.error) {
            parts.push(`error="${entry.error}"`);
        }

        if (entry.input) {
            const inputStr = JSON.stringify(entry.input);
            if (inputStr.length > 100) {
                parts.push(`input=${inputStr.slice(0, 100)}...`);
            } else {
                parts.push(`input=${inputStr}`);
            }
        }

        return parts.join(' | ');
    }

    /**
     * Export logs as JSON
     */
    async exportLogs(): Promise<void> {
        const content = JSON.stringify(this.logs, null, 2);
        
        const uri = await vscode.window.showSaveDialog({
            defaultUri: vscode.Uri.file('autonomy-logs.json'),
            filters: {
                'JSON': ['json']
            }
        });

        if (uri) {
            await vscode.workspace.fs.writeFile(
                uri,
                new TextEncoder().encode(content)
            );
            vscode.window.showInformationMessage(`Logs exported to ${uri.fsPath}`);
        }
    }

    /**
     * Get statistics about the logs
     */
    getStatistics(): {
        totalSessions: number;
        totalToolCalls: number;
        errorCount: number;
        toolUsage: Record<string, number>;
    } {
        const sessions = new Set<string>();
        let toolCalls = 0;
        let errors = 0;
        const toolUsage: Record<string, number> = {};

        for (const log of this.logs) {
            if (log.sessionId) {
                sessions.add(log.sessionId);
            }

            if (log.type === 'tool_call' || log.type === 'tool_invoke') {
                toolCalls++;
                if (log.tool) {
                    toolUsage[log.tool] = (toolUsage[log.tool] || 0) + 1;
                }
            }

            if (log.type === 'tool_error' || log.type === 'session_error') {
                errors++;
            }
        }

        return {
            totalSessions: sessions.size,
            totalToolCalls: toolCalls,
            errorCount: errors,
            toolUsage
        };
    }
}
