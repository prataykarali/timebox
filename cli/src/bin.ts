#!/usr/bin/env node
import { getInitHelpText, runInitCommand } from './init.js';
import { SERVER_NAME, SERVER_VERSION, startStdioServer } from './mcp-stdio.js';

function printHelp(): void {
  const text = [
    `${SERVER_NAME} v${SERVER_VERSION} — Zero-config local STDIO MCP server for Timebox`,
    '',
    'Usage:',
    '  npx timebox-mcp                 Start the local STDIO MCP server (default)',
    '  npx timebox-mcp serve           Start the local STDIO MCP server',
    '  npx timebox-mcp init [options]  Configure Claude Desktop, Cursor, Windsurf, or VS Code',
    '  npx timebox-mcp --help          Show this help message',
    '  npx timebox-mcp --version       Show version',
    '',
    'Environment Variables:',
    '  TIMEBOX_STATE_FILE   Override state file path (default: ~/.timebox/state.json)',
    '  DEFAULT_TIMEZONE     Fallback IANA timezone (default: UTC)',
    '  DEFAULT_AI_CLIENT    Default deep-link client: chatgpt, claude, or gemini',
    '  TIMEBOX_NO_BELL=1    Disable terminal bell on fallback notifications',
    '',
    getInitHelpText(),
  ].join('\n');
  process.stdout.write(`${text}\n`);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const command = args[0];

  if (!command || command === 'serve') {
    const server = startStdioServer();
    await server.done;
    return;
  }

  if (command === 'init') {
    const exitCode = await runInitCommand(args.slice(1));
    process.exitCode = exitCode;
    return;
  }

  if (command === '--help' || command === '-h' || command === 'help') {
    printHelp();
    return;
  }

  if (command === '--version' || command === '-v' || command === 'version') {
    process.stdout.write(`${SERVER_VERSION}\n`);
    return;
  }

  process.stderr.write(`Unknown command "${command}". Run "timebox-mcp --help" for usage.\n`);
  process.exitCode = 1;
}

void main();
