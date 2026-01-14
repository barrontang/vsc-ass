import * as vscode from 'vscode';
import { ActionLogger } from '../utils/actionLogger';

interface DiagnosticsInput {
    path?: string;
    severity?: 'error' | 'warning' | 'info' | 'hint';
}

export class DiagnosticsTool implements vscode.LanguageModelTool<DiagnosticsInput> {
    readonly name = 'autonomy_diagnostics';

    constructor(private actionLogger: ActionLogger) {}

    async invoke(
        options: vscode.LanguageModelToolInvocationOptions<DiagnosticsInput>,
        token: vscode.CancellationToken
    ): Promise<vscode.LanguageModelToolResult> {
        const { path, severity } = options.input;

        try {
            // Get all diagnostics
            let diagnostics: [vscode.Uri, vscode.Diagnostic[]][];

            if (path) {
                // Get diagnostics for specific file
                const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
                if (!workspaceFolder) {
                    throw new Error('No workspace folder open');
                }

                const fileUri = vscode.Uri.joinPath(workspaceFolder.uri, path);
                const fileDiagnostics = vscode.languages.getDiagnostics(fileUri);
                diagnostics = [[fileUri, fileDiagnostics]];
            } else {
                // Get all diagnostics
                diagnostics = vscode.languages.getDiagnostics();
            }

            // Filter by severity if specified
            const severityMap: Record<string, vscode.DiagnosticSeverity> = {
                error: vscode.DiagnosticSeverity.Error,
                warning: vscode.DiagnosticSeverity.Warning,
                info: vscode.DiagnosticSeverity.Information,
                hint: vscode.DiagnosticSeverity.Hint
            };

            if (severity) {
                const targetSeverity = severityMap[severity];
                diagnostics = diagnostics.map(([uri, diags]): [vscode.Uri, vscode.Diagnostic[]] => [
                    uri,
                    diags.filter(d => d.severity === targetSeverity)
                ]).filter(([, diags]) => diags.length > 0);
            }

            // Filter out files with no diagnostics
            diagnostics = diagnostics.filter(([, diags]) => diags.length > 0);

            if (diagnostics.length === 0) {
                const filterInfo = severity ? ` with severity "${severity}"` : '';
                const pathInfo = path ? ` in ${path}` : '';
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(`✅ No diagnostics found${filterInfo}${pathInfo}`)
                ]);
            }

            // Format diagnostics
            const severityEmoji: Record<vscode.DiagnosticSeverity, string> = {
                [vscode.DiagnosticSeverity.Error]: '❌',
                [vscode.DiagnosticSeverity.Warning]: '⚠️',
                [vscode.DiagnosticSeverity.Information]: 'ℹ️',
                [vscode.DiagnosticSeverity.Hint]: '💡'
            };

            const severityName: Record<vscode.DiagnosticSeverity, string> = {
                [vscode.DiagnosticSeverity.Error]: 'Error',
                [vscode.DiagnosticSeverity.Warning]: 'Warning',
                [vscode.DiagnosticSeverity.Information]: 'Info',
                [vscode.DiagnosticSeverity.Hint]: 'Hint'
            };

            let totalCount = 0;
            let result = '';

            // Count by severity
            const counts: Record<string, number> = {
                error: 0,
                warning: 0,
                info: 0,
                hint: 0
            };

            for (const [uri, diags] of diagnostics) {
                const relativePath = vscode.workspace.asRelativePath(uri);
                result += `\n📄 ${relativePath}\n`;

                for (const diag of diags) {
                    totalCount++;
                    const emoji = severityEmoji[diag.severity];
                    const name = severityName[diag.severity];
                    const line = diag.range.start.line + 1;
                    const col = diag.range.start.character + 1;
                    
                    result += `   ${emoji} L${line}:${col} [${name}] ${diag.message}`;
                    if (diag.source) {
                        result += ` (${diag.source})`;
                    }
                    result += '\n';

                    // Update counts
                    switch (diag.severity) {
                        case vscode.DiagnosticSeverity.Error: counts.error++; break;
                        case vscode.DiagnosticSeverity.Warning: counts.warning++; break;
                        case vscode.DiagnosticSeverity.Information: counts.info++; break;
                        case vscode.DiagnosticSeverity.Hint: counts.hint++; break;
                    }
                }
            }

            // Build summary
            const summaryParts = [];
            if (counts.error > 0) summaryParts.push(`${counts.error} error(s)`);
            if (counts.warning > 0) summaryParts.push(`${counts.warning} warning(s)`);
            if (counts.info > 0) summaryParts.push(`${counts.info} info`);
            if (counts.hint > 0) summaryParts.push(`${counts.hint} hint(s)`);

            const header = `Found ${totalCount} diagnostic(s): ${summaryParts.join(', ')}`;

            // Log the action
            this.actionLogger.log({
                type: 'tool_invoke',
                tool: this.name,
                input: { path, severity },
                success: true,
                resultCount: totalCount
            });

            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(header + result)
            ]);

        } catch (error) {
            this.actionLogger.log({
                type: 'tool_error',
                tool: this.name,
                input: { path, severity },
                error: String(error)
            });

            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(`Error getting diagnostics: ${error}`)
            ]);
        }
    }
}
