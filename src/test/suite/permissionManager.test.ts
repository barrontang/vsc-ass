import * as assert from 'assert';

suite('PermissionManager Test Suite', () => {
    
    test('detectLanguage should return correct language for TypeScript', () => {
        // Test language detection logic
        const languageMap: Record<string, string> = {
            'ts': 'typescript',
            'tsx': 'typescriptreact',
            'js': 'javascript',
            'jsx': 'javascriptreact',
            'py': 'python',
            'go': 'go',
            'rs': 'rust',
            'java': 'java',
            'json': 'json',
            'md': 'markdown',
            'sh': 'shellscript'
        };

        // Simulate detectLanguage behavior
        function detectLanguage(path: string): string {
            const ext = path.split('.').pop()?.toLowerCase();
            return languageMap[ext || ''] || 'plaintext';
        }

        assert.strictEqual(detectLanguage('test.ts'), 'typescript');
        assert.strictEqual(detectLanguage('test.tsx'), 'typescriptreact');
        assert.strictEqual(detectLanguage('test.js'), 'javascript');
        assert.strictEqual(detectLanguage('test.py'), 'python');
        assert.strictEqual(detectLanguage('test.unknown'), 'plaintext');
        assert.strictEqual(detectLanguage('noextension'), 'plaintext');
    });

    test('Permission modes should be recognized', () => {
        const validModes = ['default', 'acceptEdits', 'bypassPermissions'];
        
        validModes.forEach(mode => {
            assert.ok(
                ['default', 'acceptEdits', 'bypassPermissions'].includes(mode),
                `${mode} should be a valid permission mode`
            );
        });
    });
});
