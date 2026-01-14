import * as vscode from 'vscode';
import { AutonomyParticipant } from './participants/autonomyParticipant';
import { registerTools } from './tools';
import { ActionLogger } from './utils/actionLogger';
import { PermissionManager } from './utils/permissionManager';

let autonomyParticipant: AutonomyParticipant | undefined;
let actionLogger: ActionLogger;
let permissionManager: PermissionManager;

export function activate(context: vscode.ExtensionContext) {
    console.log('Copilot Autonomy extension is now active');

    // Initialize core services
    actionLogger = new ActionLogger(context);
    permissionManager = new PermissionManager();

    // Register the chat participant
    autonomyParticipant = new AutonomyParticipant(context, actionLogger, permissionManager);
    context.subscriptions.push(autonomyParticipant.register());

    // Register language model tools
    const toolDisposables = registerTools(context, actionLogger, permissionManager);
    toolDisposables.forEach(d => context.subscriptions.push(d));

    // Register commands
    registerCommands(context);

    // Show welcome message on first activation
    const hasShownWelcome = context.globalState.get('hasShownWelcome');
    if (!hasShownWelcome) {
        showWelcomeMessage();
        context.globalState.update('hasShownWelcome', true);
    }
}

function registerCommands(context: vscode.ExtensionContext) {
    // Start session command
    context.subscriptions.push(
        vscode.commands.registerCommand('copilotAutonomy.startSession', () => {
            vscode.commands.executeCommand('workbench.action.chat.open', {
                query: '@autonomy '
            });
        })
    );

    // Stop session command
    context.subscriptions.push(
        vscode.commands.registerCommand('copilotAutonomy.stopSession', () => {
            if (autonomyParticipant) {
                autonomyParticipant.stopCurrentSession();
                vscode.window.showInformationMessage('Autonomy session stopped');
            }
        })
    );

    // View action log command
    context.subscriptions.push(
        vscode.commands.registerCommand('copilotAutonomy.viewActionLog', () => {
            actionLogger.showLog();
        })
    );

    // Clear action log command
    context.subscriptions.push(
        vscode.commands.registerCommand('copilotAutonomy.clearActionLog', () => {
            actionLogger.clear();
            vscode.window.showInformationMessage('Action log cleared');
        })
    );
}

function showWelcomeMessage() {
    const message = 'Copilot Autonomy is ready! Use @autonomy in chat for autonomous coding assistance.';
    vscode.window.showInformationMessage(message, 'Open Chat', 'Learn More').then(selection => {
        if (selection === 'Open Chat') {
            vscode.commands.executeCommand('workbench.action.chat.open', {
                query: '@autonomy '
            });
        } else if (selection === 'Learn More') {
            vscode.env.openExternal(vscode.Uri.parse('https://github.com/copilot-autonomy/vscode-extension'));
        }
    });
}

export function deactivate() {
    console.log('Copilot Autonomy extension is now deactivated');
}
