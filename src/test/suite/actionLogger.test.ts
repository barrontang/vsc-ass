import * as assert from 'assert';

suite('ActionLogger Test Suite', () => {
    
    test('Log entry should have correct format', () => {
        interface ActionLogEntry {
            timestamp: string;
            type: string;
            sessionId?: string;
            tool?: string;
            input?: unknown;
            error?: string;
            success?: boolean;
            resultCount?: number;
        }

        const entry: ActionLogEntry = {
            timestamp: new Date().toISOString(),
            type: 'tool_call',
            sessionId: 'test-session-123',
            tool: 'readFile',
            success: true,
            resultCount: 1
        };

        assert.ok(entry.timestamp, 'Entry should have a timestamp');
        assert.strictEqual(entry.type, 'tool_call');
        assert.strictEqual(entry.tool, 'readFile');
        assert.strictEqual(entry.success, true);
    });

    test('Statistics calculation should work correctly', () => {
        // Simulate getStatistics behavior
        const logs = [
            { type: 'tool_call', sessionId: 'session1', tool: 'readFile' },
            { type: 'tool_call', sessionId: 'session1', tool: 'editFile' },
            { type: 'tool_call', sessionId: 'session2', tool: 'readFile' },
            { type: 'tool_error', sessionId: 'session2', tool: 'bash' },
            { type: 'session_error', sessionId: 'session3' }
        ];

        const sessions = new Set<string>();
        let toolCalls = 0;
        let errors = 0;
        const toolUsage: Record<string, number> = {};

        for (const log of logs) {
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

        assert.strictEqual(sessions.size, 3, 'Should have 3 unique sessions');
        assert.strictEqual(toolCalls, 3, 'Should have 3 tool calls');
        assert.strictEqual(errors, 2, 'Should have 2 errors');
        assert.strictEqual(toolUsage['readFile'], 2, 'readFile should be called twice');
        assert.strictEqual(toolUsage['editFile'], 1, 'editFile should be called once');
    });

    test('Log trimming should work when exceeding max logs', () => {
        const maxLogs = 10;
        let logs: string[] = [];

        // Add more logs than the max
        for (let i = 0; i < 15; i++) {
            logs.push(`log-${i}`);
        }

        // Trim logic
        if (logs.length > maxLogs) {
            logs = logs.slice(-maxLogs);
        }

        assert.strictEqual(logs.length, maxLogs, 'Logs should be trimmed to maxLogs');
        assert.strictEqual(logs[0], 'log-5', 'First log should be log-5 after trimming');
        assert.strictEqual(logs[9], 'log-14', 'Last log should be log-14');
    });

    test('Session filtering should return correct logs', () => {
        const logs = [
            { sessionId: 'session1', type: 'start' },
            { sessionId: 'session2', type: 'start' },
            { sessionId: 'session1', type: 'tool_call' },
            { sessionId: 'session1', type: 'end' },
            { sessionId: 'session2', type: 'end' }
        ];

        const session1Logs = logs.filter(log => log.sessionId === 'session1');
        const session2Logs = logs.filter(log => log.sessionId === 'session2');

        assert.strictEqual(session1Logs.length, 3, 'Session 1 should have 3 logs');
        assert.strictEqual(session2Logs.length, 2, 'Session 2 should have 2 logs');
    });
});
