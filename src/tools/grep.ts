import * as vscode from 'vscode';
import { ActionLogger } from '../utils/actionLogger';

interface GrepInput {
    query: string;
    isRegex?: boolean;
    include?: string;
    maxResults?: number;
}

interface SearchMatch {
    file: string;
    line: number;
    column: number;
    text: string;
}

export class GrepTool implements vscode.LanguageModelTool<GrepInput> {
    readonly name = 'autonomy_grep';

    constructor(private actionLogger: ActionLogger) {}

    async invoke(
        options: vscode.LanguageModelToolInvocationOptions<GrepInput>,
        token: vscode.CancellationToken
    ): Promise<vscode.LanguageModelToolResult> {
        const { query, isRegex = false, include, maxResults = 50 } = options.input;

        try {
            const matches: SearchMatch[] = [];

            // Use glob to find files first, then search within them
            const includePattern = include || '**/*';
            const excludePattern = '**/node_modules/**';
            
            const files = await vscode.workspace.findFiles(
                includePattern,
                excludePattern,
                1000,
                token
            );

            // Search in each file
            const searchPattern = isRegex ? new RegExp(query, 'gi') : null;

            for (const fileUri of files) {
                if (matches.length >= maxResults || token.isCancellationRequested) {
                    break;
                }

                try {
                    const content = await vscode.workspace.fs.readFile(fileUri);
                    const text = new TextDecoder().decode(content);
                    const lines = text.split('\n');
                    const relativePath = vscode.workspace.asRelativePath(fileUri);

                    for (let i = 0; i < lines.length && matches.length < maxResults; i++) {
                        const line = lines[i];
                        let found = false;

                        if (searchPattern) {
                            found = searchPattern.test(line);
                            searchPattern.lastIndex = 0; // Reset regex
                        } else {
                            found = line.toLowerCase().includes(query.toLowerCase());
                        }

                        if (found) {
                            matches.push({
                                file: relativePath,
                                line: i + 1,
                                column: 1,
                                text: line.trim().substring(0, 200)
                            });
                        }
                    }
                } catch {
                    // Skip files that can't be read
                }
            }

            if (matches.length === 0) {
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(`No matches found for: ${query}`)
                ]);
            }

            // Group results by file
            const groupedResults = new Map<string, SearchMatch[]>();
            for (const match of matches) {
                const existing = groupedResults.get(match.file) || [];
                existing.push(match);
                groupedResults.set(match.file, existing);
            }

            // Format results
            let result = `Found ${matches.length} match(es) for "${query}":\n\n`;

            for (const [file, fileMatches] of groupedResults) {
                result += `📄 ${file}\n`;
                for (const match of fileMatches) {
                    result += `   L${match.line}: ${match.text}\n`;
                }
                result += '\n';
            }

            // Log the action
            this.actionLogger.log({
                type: 'tool_invoke',
                tool: this.name,
                input: { query, isRegex, include },
                success: true,
                resultCount: matches.length
            });

            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(result)
            ]);

        } catch (error) {
            this.actionLogger.log({
                type: 'tool_error',
                tool: this.name,
                input: { query },
                error: String(error)
            });

            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(`Error searching text: ${error}`)
            ]);
        }
    }
}
