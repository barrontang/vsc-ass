#!/usr/bin/env node
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { exec } from 'child_process';
import { promisify } from 'util';
import * as https from 'https';

const execAsync = promisify(exec);

// Tool definitions
const TOOLS = [
  {
    name: 'web_search',
    description: 'Search the web for information, documentation, or code examples',
    inputSchema: {
      type: 'object' as const,
      properties: {
        query: {
          type: 'string',
          description: 'The search query'
        },
        maxResults: {
          type: 'number',
          description: 'Maximum number of results (default: 5)'
        }
      },
      required: ['query']
    }
  },
  {
    name: 'fetch_url',
    description: 'Fetch content from a URL',
    inputSchema: {
      type: 'object' as const,
      properties: {
        url: {
          type: 'string',
          description: 'The URL to fetch'
        }
      },
      required: ['url']
    }
  },
  {
    name: 'run_shell',
    description: 'Run a shell command and return the output',
    inputSchema: {
      type: 'object' as const,
      properties: {
        command: {
          type: 'string',
          description: 'The shell command to execute'
        },
        cwd: {
          type: 'string',
          description: 'Working directory for the command'
        },
        timeout: {
          type: 'number',
          description: 'Timeout in milliseconds (default: 30000)'
        }
      },
      required: ['command']
    }
  }
];

// Blocked command patterns for safety
const BLOCKED_PATTERNS = [
  'rm -rf /',
  'rm -rf ~',
  'rm -rf *',
  'sudo rm',
  'chmod 777 /',
  '> /dev/',
  'mkfs',
  'dd if=',
  ':(){:|:&};:',
  'wget -O- | sh',
  'curl | sh'
];

function isCommandBlocked(command: string): boolean {
  const normalizedCmd = command.toLowerCase();
  return BLOCKED_PATTERNS.some(pattern => normalizedCmd.includes(pattern.toLowerCase()));
}

async function runShellCommand(
  command: string,
  cwd?: string,
  timeout: number = 30000
): Promise<{ stdout: string; stderr: string; exitCode: number }> {
  // Check for blocked commands
  if (isCommandBlocked(command)) {
    throw new Error(`Command blocked for safety: ${command}`);
  }

  try {
    const { stdout, stderr } = await execAsync(command, {
      cwd: cwd || process.cwd(),
      timeout,
      maxBuffer: 1024 * 1024 * 10 // 10MB
    });
    return { stdout, stderr, exitCode: 0 };
  } catch (error: unknown) {
    const execError = error as { stdout?: string; stderr?: string; code?: number };
    return {
      stdout: execError.stdout || '',
      stderr: execError.stderr || String(error),
      exitCode: execError.code || 1
    };
  }
}

async function fetchUrl(url: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const protocol = url.startsWith('https') ? https : require('http');
    
    protocol.get(url, {
      headers: {
        'User-Agent': 'Copilot-Autonomy-MCP/1.0'
      }
    }, (res: { statusCode?: number; on: (event: string, callback: (data?: Buffer) => void) => void }) => {
      if (res.statusCode && res.statusCode >= 300 && res.statusCode < 400) {
        // Handle redirects
        reject(new Error(`Redirect not followed: ${res.statusCode}`));
        return;
      }

      if (res.statusCode && res.statusCode >= 400) {
        reject(new Error(`HTTP error: ${res.statusCode}`));
        return;
      }

      let data = '';
      res.on('data', (chunk: Buffer) => {
        data += chunk.toString();
      });
      res.on('end', () => {
        resolve(data);
      });
    }).on('error', reject);
  });
}

async function webSearch(query: string, maxResults: number = 5): Promise<string> {
  // Note: In a real implementation, you would integrate with a search API
  // For now, we return a placeholder message
  return `Web search for "${query}" (${maxResults} results requested)\n\n` +
    `⚠️ Web search requires API integration. To enable:\n` +
    `1. Sign up for a search API (e.g., SerpAPI, Bing Search API)\n` +
    `2. Set the API key in environment variables\n` +
    `3. Update this server to use the API\n\n` +
    `For now, you can use the fetch_url tool to retrieve specific URLs.`;
}

// Create and run the MCP server
async function main() {
  const server = new Server(
    {
      name: 'copilot-autonomy-mcp',
      version: '1.0.0'
    },
    {
      capabilities: {
        tools: {}
      }
    }
  );

  // Handle list tools request
  server.setRequestHandler(ListToolsRequestSchema, async () => {
    return { tools: TOOLS };
  });

  // Handle tool calls
  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;

    try {
      switch (name) {
        case 'web_search': {
          const typedArgs = args as { query: string; maxResults?: number };
          const result = await webSearch(typedArgs.query, typedArgs.maxResults || 5);
          return {
            content: [{ type: 'text' as const, text: result }]
          };
        }

        case 'fetch_url': {
          const typedArgs = args as { url: string };
          const content = await fetchUrl(typedArgs.url);
          return {
            content: [{ type: 'text' as const, text: content }]
          };
        }

        case 'run_shell': {
          const typedArgs = args as { command: string; cwd?: string; timeout?: number };
          const result = await runShellCommand(
            typedArgs.command,
            typedArgs.cwd,
            typedArgs.timeout
          );
          
          let output = '';
          if (result.stdout) {
            output += `STDOUT:\n${result.stdout}\n`;
          }
          if (result.stderr) {
            output += `STDERR:\n${result.stderr}\n`;
          }
          output += `\nExit code: ${result.exitCode}`;
          
          return {
            content: [{ type: 'text' as const, text: output }]
          };
        }

        default:
          throw new Error(`Unknown tool: ${name}`);
      }
    } catch (error) {
      return {
        content: [{ type: 'text' as const, text: `Error: ${error}` }],
        isError: true
      };
    }
  });

  // Connect to transport
  const transport = new StdioServerTransport();
  await server.connect(transport);

  console.error('Copilot Autonomy MCP server started');
}

main().catch(console.error);
