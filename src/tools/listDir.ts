import * as vscode from 'vscode';
import { ActionLogger } from '../utils/actionLogger';

interface ListDirInput {
    path: string;
}

interface DirEntry {
    name: string;
    type: 'file' | 'directory';
    size?: number;
}

export class ListDirTool implements vscode.LanguageModelTool<ListDirInput> {
    readonly name = 'autonomy_listDir';

    constructor(private actionLogger: ActionLogger) {}

    async invoke(
        options: vscode.LanguageModelToolInvocationOptions<ListDirInput>,
        token: vscode.CancellationToken
    ): Promise<vscode.LanguageModelToolResult> {
        const { path } = options.input;

        try {
            // Resolve the directory path
            const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
            if (!workspaceFolder) {
                throw new Error('No workspace folder open');
            }

            const dirUri = path === '.' 
                ? workspaceFolder.uri 
                : vscode.Uri.joinPath(workspaceFolder.uri, path);

            // Read directory contents
            let entries: [string, vscode.FileType][];
            try {
                entries = await vscode.workspace.fs.readDirectory(dirUri);
            } catch {
                throw new Error(`Directory not found: ${path}`);
            }

            if (entries.length === 0) {
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(`Directory is empty: ${path}`)
                ]);
            }

            // Process entries
            const dirEntries: DirEntry[] = [];
            
            for (const [name, type] of entries) {
                // Skip hidden files and common ignore patterns
                if (name.startsWith('.') || name === 'node_modules' || name === '__pycache__') {
                    continue;
                }

                const entryType = type === vscode.FileType.Directory ? 'directory' : 'file';
                
                // Get file size for files
                let size: number | undefined;
                if (type === vscode.FileType.File) {
                    try {
                        const stat = await vscode.workspace.fs.stat(
                            vscode.Uri.joinPath(dirUri, name)
                        );
                        size = stat.size;
                    } catch {
                        // Ignore size errors
                    }
                }

                dirEntries.push({ name, type: entryType, size });
            }

            // Sort: directories first, then files, alphabetically
            dirEntries.sort((a, b) => {
                if (a.type !== b.type) {
                    return a.type === 'directory' ? -1 : 1;
                }
                return a.name.localeCompare(b.name);
            });

            // Format the output
            const formatSize = (bytes: number): string => {
                if (bytes < 1024) return `${bytes} B`;
                if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
                return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
            };

            let result = `📁 ${path === '.' ? 'Workspace Root' : path}\n${'─'.repeat(40)}\n`;

            for (const entry of dirEntries) {
                if (entry.type === 'directory') {
                    result += `  📂 ${entry.name}/\n`;
                } else {
                    const sizeStr = entry.size !== undefined ? ` (${formatSize(entry.size)})` : '';
                    result += `  📄 ${entry.name}${sizeStr}\n`;
                }
            }

            result += `\nTotal: ${dirEntries.filter(e => e.type === 'directory').length} directories, ` +
                      `${dirEntries.filter(e => e.type === 'file').length} files`;

            // Log the action
            this.actionLogger.log({
                type: 'tool_invoke',
                tool: this.name,
                input: { path },
                success: true,
                resultCount: dirEntries.length
            });

            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(result)
            ]);

        } catch (error) {
            this.actionLogger.log({
                type: 'tool_error',
                tool: this.name,
                input: { path },
                error: String(error)
            });

            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(`Error listing directory: ${error}`)
            ]);
        }
    }
}
