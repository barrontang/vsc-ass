import * as vscode from 'vscode';
import { ActionLogger } from '../utils/actionLogger';
import { PermissionManager } from '../utils/permissionManager';

const SYSTEM_PROMPT = `You are Copilot Autonomy, an expert autonomous coding assistant. You have access to powerful tools that let you read files, make edits, search code, and run commands.

## Core Principles

1. **Plan First**: Always outline your approach before making changes
2. **Read Before Edit**: Always read relevant files before modifying them
3. **Verify Results**: Check for errors after making changes
4. **Iterate**: If something fails, analyze the error and try again
5. **Explain**: Provide clear reasoning for your decisions

## Available Tools

- **Read File**: Read file contents to understand code
- **Edit File**: Make precise edits to existing files
- **Create File**: Create new files
- **Find Files (Glob)**: Search for files by pattern
- **Search Text (Grep)**: Search for text across files
- **Run Command (Bash)**: Execute shell commands (tests, builds, git)
- **Get Diagnostics**: Check for errors and warnings
- **List Directory**: Explore project structure

## Workflow

1. Understand the request and gather context
2. Create a plan and explain it to the user
3. Execute the plan step by step using tools
4. Verify the results and fix any issues
5. Summarize what was done

Always be thorough but efficient. Use tools minimally but effectively.`;

interface CommandHandler {
    description: string;
    systemPromptAddition: string;
}

const COMMAND_HANDLERS: Record<string, CommandHandler> = {
    plan: {
        description: 'Create a detailed implementation plan',
        systemPromptAddition: `
## Task: Planning Mode
Your task is to create a detailed implementation plan. Do NOT make any changes yet.
1. Analyze the codebase to understand the current state
2. Break down the task into specific, actionable steps
3. Identify potential challenges and solutions
4. Present the plan clearly with estimated effort for each step
5. Ask for confirmation before proceeding`
    },
    fix: {
        description: 'Find and fix bugs',
        systemPromptAddition: `
## Task: Bug Fixing Mode
Your task is to find and fix bugs.
1. Read the relevant code and understand the issue
2. Identify the root cause of the bug
3. Implement a fix
4. Run tests to verify the fix works
5. Check for any regressions`
    },
    test: {
        description: 'Write and run tests',
        systemPromptAddition: `
## Task: Testing Mode
Your task is to write and run tests.
1. Analyze the code that needs testing
2. Identify edge cases and scenarios to test
3. Write comprehensive test cases
4. Run the tests
5. Fix any failing tests`
    },
    refactor: {
        description: 'Refactor code for better quality',
        systemPromptAddition: `
## Task: Refactoring Mode
Your task is to refactor code for better quality.
1. Analyze the current code structure
2. Identify areas for improvement (readability, performance, maintainability)
3. Make incremental changes
4. Ensure tests still pass after each change
5. Document significant changes`
    },
    explain: {
        description: 'Explain how code works',
        systemPromptAddition: `
## Task: Explanation Mode
Your task is to explain how the code works.
1. Read the relevant code
2. Identify the key components and their relationships
3. Explain the logic flow step by step
4. Highlight important patterns or techniques used
5. Answer any follow-up questions`
    },
    record: {
        description: 'Record the current chat conversation to record.md',
        systemPromptAddition: `
## Task: Recording Mode
Your task is to save the current conversation to record.md.
1. Capture all conversation history
2. Format it nicely with timestamps
3. Save to record.md in the workspace root
Do NOT use any tools - this is handled automatically.`
    },
    exit: {
        description: 'Exit the current session',
        systemPromptAddition: ''
    }
};

export class AutonomyParticipant {
    private participant: vscode.ChatParticipant | undefined;
    private currentSessionId: string | undefined;
    private turnCount: number = 0;

    constructor(
        private context: vscode.ExtensionContext,
        private actionLogger: ActionLogger,
        private permissionManager: PermissionManager
    ) {}

    register(): vscode.Disposable {
        this.participant = vscode.chat.createChatParticipant(
            'copilot-autonomy.autonomy',
            this.handleRequest.bind(this)
        );

        this.participant.iconPath = vscode.Uri.joinPath(
            this.context.extensionUri,
            'resources',
            'icon.png'
        );

        // Register follow-up provider
        this.participant.followupProvider = {
            provideFollowups: this.provideFollowups.bind(this)
        };

        // Handle feedback for telemetry
        this.participant.onDidReceiveFeedback(this.handleFeedback.bind(this));

        return this.participant;
    }

    private async handleRequest(
        request: vscode.ChatRequest,
        context: vscode.ChatContext,
        stream: vscode.ChatResponseStream,
        token: vscode.CancellationToken
    ): Promise<vscode.ChatResult> {
        // Handle exit command immediately
        if (request.command === 'exit') {
            stream.markdown('👋 **Session ended.** Goodbye!');
            
            // Log session exit
            this.actionLogger.log({
                type: 'session_end',
                sessionId: this.currentSessionId || 'none',
                turnCount: this.turnCount,
                status: 'exited_by_user'
            });

            // Reset session state
            this.currentSessionId = undefined;
            this.turnCount = 0;

            // Start a new chat session to clear the @autonomy mention
            setTimeout(() => {
                vscode.commands.executeCommand('workbench.action.chat.newChat');
            }, 500);

            return {
                metadata: {
                    command: 'exit',
                    status: 'exited'
                }
            };
        }

        // Handle record command
        if (request.command === 'record') {
            return await this.handleRecordCommand(request, context, stream);
        }

        // Start new session
        this.currentSessionId = Date.now().toString();
        this.turnCount = 0;

        // Log session start
        this.actionLogger.log({
            type: 'session_start',
            sessionId: this.currentSessionId,
            prompt: request.prompt,
            command: request.command
        });

        try {
            // Build the system prompt based on command
            let systemPrompt = SYSTEM_PROMPT;
            if (request.command && COMMAND_HANDLERS[request.command]) {
                systemPrompt += COMMAND_HANDLERS[request.command].systemPromptAddition;
            }

            // Get configuration
            const config = vscode.workspace.getConfiguration('copilotAutonomy');
            const maxTurns = config.get<number>('maxTurns', 25);
            const showReasoning = config.get<boolean>('showReasoningSteps', true);

            // Show initial progress
            stream.progress('Analyzing your request...');

            // Get the available tools
            const tools = vscode.lm.tools.filter(tool => 
                tool.tags?.includes('autonomy')
            );

            // Build messages for the language model
            const messages: vscode.LanguageModelChatMessage[] = [
                vscode.LanguageModelChatMessage.User(systemPrompt),
                ...this.buildContextMessages(context),
                vscode.LanguageModelChatMessage.User(request.prompt)
            ];

            // Select the language model
            const model = request.model;

            // Main agentic loop
            let continueLoop = true;
            while (continueLoop && this.turnCount < maxTurns && !token.isCancellationRequested) {
                this.turnCount++;

                // Show turn progress
                if (showReasoning) {
                    stream.progress(`Turn ${this.turnCount}/${maxTurns}`);
                }

                // Send request to the language model with tools
                const response = await model.sendRequest(
                    messages,
                    {
                        tools: tools.map(t => ({
                            name: t.name,
                            description: t.description,
                            inputSchema: t.inputSchema
                        }))
                    },
                    token
                );

                // Process the response
                let hasToolCalls = false;
                let textContent = '';

                for await (const part of response.stream) {
                    if (part instanceof vscode.LanguageModelTextPart) {
                        textContent += part.value;
                        stream.markdown(part.value);
                    } else if (part instanceof vscode.LanguageModelToolCallPart) {
                        hasToolCalls = true;
                        
                        // Execute the tool
                        const toolResult = await this.executeTool(
                            part.name,
                            part.input,
                            stream,
                            token
                        );

                        // Add tool result to messages for next iteration
                        messages.push(
                            vscode.LanguageModelChatMessage.Assistant([part]),
                            vscode.LanguageModelChatMessage.User([
                                new vscode.LanguageModelToolResultPart(
                                    part.callId,
                                    [new vscode.LanguageModelTextPart(toolResult)]
                                )
                            ])
                        );
                    }
                }

                // If no tool calls, we're done
                if (!hasToolCalls) {
                    continueLoop = false;
                }

                // Add assistant message if there was text content
                if (textContent && !hasToolCalls) {
                    messages.push(vscode.LanguageModelChatMessage.Assistant(textContent));
                }
            }

            // Check if we hit the turn limit
            if (this.turnCount >= maxTurns) {
                stream.markdown('\n\n⚠️ *Reached maximum turn limit. Session paused.*');
            }

            // Log session end
            this.actionLogger.log({
                type: 'session_end',
                sessionId: this.currentSessionId,
                turnCount: this.turnCount,
                status: 'completed'
            });

            return {
                metadata: {
                    sessionId: this.currentSessionId,
                    turnCount: this.turnCount,
                    command: request.command
                }
            };

        } catch (error) {
            // Log error
            this.actionLogger.log({
                type: 'session_error',
                sessionId: this.currentSessionId,
                error: String(error)
            });

            stream.markdown(`\n\n❌ **Error:** ${error}`);

            return {
                metadata: {
                    sessionId: this.currentSessionId,
                    error: String(error)
                },
                errorDetails: {
                    message: String(error)
                }
            };
        }
    }

    private buildContextMessages(context: vscode.ChatContext): vscode.LanguageModelChatMessage[] {
        const messages: vscode.LanguageModelChatMessage[] = [];

        // Add relevant history
        for (const turn of context.history) {
            if (turn instanceof vscode.ChatRequestTurn) {
                messages.push(vscode.LanguageModelChatMessage.User(turn.prompt));
            } else if (turn instanceof vscode.ChatResponseTurn) {
                const responseText = turn.response
                    .filter((part): part is vscode.ChatResponseMarkdownPart => 
                        part instanceof vscode.ChatResponseMarkdownPart
                    )
                    .map(part => part.value.value)
                    .join('');
                
                if (responseText) {
                    messages.push(vscode.LanguageModelChatMessage.Assistant(responseText));
                }
            }
        }

        return messages;
    }

    private async executeTool(
        toolName: string,
        input: unknown,
        stream: vscode.ChatResponseStream,
        token: vscode.CancellationToken
    ): Promise<string> {
        // Find the tool
        const tool = vscode.lm.tools.find(t => t.name === toolName);
        if (!tool) {
            return `Error: Tool '${toolName}' not found`;
        }

        // Log tool invocation
        this.actionLogger.log({
            type: 'tool_call',
            sessionId: this.currentSessionId,
            tool: toolName,
            input: input
        });

        // Show progress
        const toolDisplayName = tool.name;
        stream.progress(`Running ${toolDisplayName}...`);

        try {
            // Invoke the tool
            const result = await vscode.lm.invokeTool(toolName, { 
                input: input as Record<string, unknown>,
                toolInvocationToken: undefined 
            }, token);

            // Extract text from result
            let resultText = '';
            if (result instanceof vscode.LanguageModelToolResult) {
                for (const part of result.content) {
                    if (part instanceof vscode.LanguageModelTextPart) {
                        resultText += part.value;
                    }
                }
            }

            // Log success
            this.actionLogger.log({
                type: 'tool_result',
                sessionId: this.currentSessionId,
                tool: toolName,
                success: true,
                resultLength: resultText.length
            });

            return resultText || 'Tool executed successfully';

        } catch (error) {
            // Log error
            this.actionLogger.log({
                type: 'tool_error',
                sessionId: this.currentSessionId,
                tool: toolName,
                error: String(error)
            });

            return `Error executing ${toolName}: ${error}`;
        }
    }

    private provideFollowups(
        result: vscode.ChatResult,
        context: vscode.ChatContext,
        token: vscode.CancellationToken
    ): vscode.ChatFollowup[] {
        const followups: vscode.ChatFollowup[] = [];
        const metadata = result.metadata as { command?: string } | undefined;

        if (metadata?.command === 'plan') {
            followups.push({
                prompt: 'Execute the plan',
                label: 'Execute Plan',
                command: 'fix'
            });
        }

        followups.push(
            {
                prompt: 'Run tests to verify the changes',
                label: 'Run Tests'
            },
            {
                prompt: 'Check for any remaining issues',
                label: 'Check Issues'
            }
        );

        return followups;
    }

    private handleFeedback(feedback: vscode.ChatResultFeedback): void {
        this.actionLogger.log({
            type: 'feedback',
            sessionId: (feedback.result.metadata as { sessionId?: string })?.sessionId,
            kind: feedback.kind
        });
    }

    stopCurrentSession(): void {
        if (this.currentSessionId) {
            this.actionLogger.log({
                type: 'session_stop',
                sessionId: this.currentSessionId,
                turnCount: this.turnCount
            });
            this.currentSessionId = undefined;
            this.turnCount = 0;
        }
    }

    private async handleRecordCommand(
        request: vscode.ChatRequest,
        context: vscode.ChatContext,
        stream: vscode.ChatResponseStream
    ): Promise<vscode.ChatResult> {
        try {
            stream.progress('Recording conversation...');

            // Build the conversation record
            let record = `# Chat Conversation Record\n\n`;
            record += `**Date:** ${new Date().toLocaleString()}\n\n`;
            record += `---\n\n`;

            // Add conversation history
            for (const turn of context.history) {
                if (turn instanceof vscode.ChatRequestTurn) {
                    const participant = turn.participant || 'autonomy';
                    const command = turn.command ? `/${turn.command}` : '';
                    record += `## 👤 User\n\n`;
                    record += `**Command:** @${participant} ${command}\n\n`;
                    record += `${turn.prompt}\n\n`;
                } else if (turn instanceof vscode.ChatResponseTurn) {
                    record += `## 🤖 Assistant\n\n`;
                    
                    // Extract all markdown content from the response
                    for (const part of turn.response) {
                        if (part instanceof vscode.ChatResponseMarkdownPart) {
                            record += `${part.value.value}\n\n`;
                        } else if (part instanceof vscode.ChatResponseFileTreePart) {
                            record += `[File Tree]\n\n`;
                        } else if (part instanceof vscode.ChatResponseAnchorPart) {
                            const linkText = part.title || (part.value instanceof vscode.Uri ? part.value.toString() : String(part.value));
                            record += `[Link: ${linkText}]\n\n`;
                        } else if (part instanceof vscode.ChatResponseCommandButtonPart) {
                            record += `[Command: ${part.value.title}]\n\n`;
                        }
                    }
                }
                
                record += `---\n\n`;
            }

            // Add current request
            const command = request.command ? `/${request.command}` : '';
            record += `## 👤 User\n\n`;
            record += `**Command:** @autonomy ${command}\n\n`;
            record += `${request.prompt}\n\n`;
            record += `---\n\n`;

            // Get workspace folder
            const workspaceFolders = vscode.workspace.workspaceFolders;
            if (!workspaceFolders || workspaceFolders.length === 0) {
                stream.markdown('❌ **Error:** No workspace folder open. Please open a workspace first.');
                return {
                    metadata: {
                        command: 'record',
                        status: 'failed',
                        error: 'no_workspace'
                    }
                };
            }

            // Write to record.md in the workspace root
            const recordPath = vscode.Uri.joinPath(workspaceFolders[0].uri, 'record.md');
            const encoder = new TextEncoder();
            await vscode.workspace.fs.writeFile(recordPath, encoder.encode(record));

            // Open the file
            const doc = await vscode.workspace.openTextDocument(recordPath);
            await vscode.window.showTextDocument(doc, { preview: false });

            stream.markdown(`✅ **Conversation recorded successfully!**\n\n`);
            stream.markdown(`Saved to: \`record.md\`\n\n`);
            stream.markdown(`The file has been opened for your review.`);

            // Log the action
            this.actionLogger.log({
                type: 'record_conversation',
                sessionId: this.currentSessionId
            });

            return {
                metadata: {
                    command: 'record',
                    status: 'success',
                    path: recordPath.fsPath
                }
            };

        } catch (error) {
            stream.markdown(`❌ **Error recording conversation:** ${error}`);
            
            this.actionLogger.log({
                type: 'record_error',
                sessionId: this.currentSessionId,
                error: String(error)
            });

            return {
                metadata: {
                    command: 'record',
                    status: 'failed',
                    error: String(error)
                },
                errorDetails: {
                    message: String(error)
                }
            };
        }
    }
}
