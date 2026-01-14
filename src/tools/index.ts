import * as vscode from 'vscode';
import { ActionLogger } from '../utils/actionLogger';
import { PermissionManager } from '../utils/permissionManager';
import { ReadFileTool } from './readFile';
import { EditFileTool } from './editFile';
import { CreateFileTool } from './createFile';
import { GlobTool } from './glob';
import { GrepTool } from './grep';
import { BashTool } from './bash';
import { DiagnosticsTool } from './diagnostics';
import { ListDirTool } from './listDir';

export function registerTools(
    context: vscode.ExtensionContext,
    actionLogger: ActionLogger,
    permissionManager: PermissionManager
): vscode.Disposable[] {
    const disposables: vscode.Disposable[] = [];

    // Register all tools
    const tools = [
        new ReadFileTool(actionLogger),
        new EditFileTool(actionLogger, permissionManager),
        new CreateFileTool(actionLogger, permissionManager),
        new GlobTool(actionLogger),
        new GrepTool(actionLogger),
        new BashTool(actionLogger, permissionManager),
        new DiagnosticsTool(actionLogger),
        new ListDirTool(actionLogger)
    ];

    for (const tool of tools) {
        disposables.push(
            vscode.lm.registerTool(tool.name, tool as vscode.LanguageModelTool<object>)
        );
    }

    return disposables;
}
