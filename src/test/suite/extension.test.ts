import * as assert from 'assert';
import * as vscode from 'vscode';

suite('Extension Test Suite', () => {
    vscode.window.showInformationMessage('Start all tests.');

    test('Extension should be present', () => {
        assert.ok(vscode.extensions.getExtension('copilot-autonomy.copilot-autonomy'));
    });

    test('Extension should activate', async () => {
        const extension = vscode.extensions.getExtension('copilot-autonomy.copilot-autonomy');
        if (extension) {
            await extension.activate();
            assert.strictEqual(extension.isActive, true);
        }
    });

    test('Commands should be registered', async () => {
        const commands = await vscode.commands.getCommands(true);
        
        assert.ok(commands.includes('copilotAutonomy.startSession'), 
            'startSession command should be registered');
        assert.ok(commands.includes('copilotAutonomy.stopSession'), 
            'stopSession command should be registered');
        assert.ok(commands.includes('copilotAutonomy.viewActionLog'), 
            'viewActionLog command should be registered');
        assert.ok(commands.includes('copilotAutonomy.clearActionLog'), 
            'clearActionLog command should be registered');
    });
});
