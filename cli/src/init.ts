import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline/promises';

export type SupportedClient = 'claude-desktop' | 'cursor' | 'windsurf' | 'vscode';

export interface ClientDefinition {
  id: SupportedClient;
  label: string;
  rootKey: 'mcpServers' | 'servers';
  getDefaultPath: (platform: NodeJS.Platform, homeDir: string, cwd: string, appData?: string) => string;
  getDetectionDir: (platform: NodeJS.Platform, homeDir: string, cwd: string, appData?: string) => string;
}

export const SUPPORTED_CLIENTS: ClientDefinition[] = [
  {
    id: 'claude-desktop',
    label: 'Claude Desktop',
    rootKey: 'mcpServers',
    getDefaultPath: (platform, homeDir, _cwd, appData) => {
      if (platform === 'darwin') {
        return path.join(homeDir, 'Library', 'Application Support', 'Claude', 'claude_desktop_config.json');
      }
      if (platform === 'win32') {
        const base = appData || path.join(homeDir, 'AppData', 'Roaming');
        return path.join(base, 'Claude', 'claude_desktop_config.json');
      }
      return path.join(homeDir, '.config', 'Claude', 'claude_desktop_config.json');
    },
    getDetectionDir: (platform, homeDir, _cwd, appData) => {
      if (platform === 'darwin') {
        return path.join(homeDir, 'Library', 'Application Support', 'Claude');
      }
      if (platform === 'win32') {
        const base = appData || path.join(homeDir, 'AppData', 'Roaming');
        return path.join(base, 'Claude');
      }
      return path.join(homeDir, '.config', 'Claude');
    },
  },
  {
    id: 'cursor',
    label: 'Cursor',
    rootKey: 'mcpServers',
    getDefaultPath: (_platform, homeDir) => path.join(homeDir, '.cursor', 'mcp.json'),
    getDetectionDir: (_platform, homeDir) => path.join(homeDir, '.cursor'),
  },
  {
    id: 'windsurf',
    label: 'Windsurf',
    rootKey: 'mcpServers',
    getDefaultPath: (_platform, homeDir) => path.join(homeDir, '.codeium', 'windsurf', 'mcp_config.json'),
    getDetectionDir: (_platform, homeDir) => path.join(homeDir, '.codeium', 'windsurf'),
  },
  {
    id: 'vscode',
    label: 'VS Code',
    rootKey: 'servers',
    getDefaultPath: (_platform, _homeDir, cwd) => path.join(cwd, '.vscode', 'mcp.json'),
    getDetectionDir: (platform, homeDir, cwd, appData) => {
      const workspaceVscode = path.join(cwd, '.vscode');
      if (fs.existsSync(workspaceVscode)) return workspaceVscode;
      if (platform === 'darwin') {
        return path.join(homeDir, 'Library', 'Application Support', 'Code');
      }
      if (platform === 'win32') {
        const base = appData || path.join(homeDir, 'AppData', 'Roaming');
        return path.join(base, 'Code');
      }
      return path.join(homeDir, '.config', 'Code');
    },
  },
];

const CLIENT_ALIASES: Record<string, SupportedClient> = {
  'claude-desktop': 'claude-desktop',
  claude: 'claude-desktop',
  cursor: 'cursor',
  windsurf: 'windsurf',
  vscode: 'vscode',
  'vs-code': 'vscode',
  code: 'vscode',
};

export function normalizeClientName(input: string): SupportedClient | null {
  const normalized = input.trim().toLowerCase();
  return CLIENT_ALIASES[normalized] ?? null;
}

export function getClientDefinition(client: SupportedClient): ClientDefinition {
  const def = SUPPORTED_CLIENTS.find((c) => c.id === client);
  if (!def) {
    throw new Error(`Unsupported client "${client}".`);
  }
  return def;
}

export function buildClientConfig(client: SupportedClient): Record<string, unknown> {
  if (client === 'vscode') {
    return {
      servers: {
        timebox: {
          type: 'stdio',
          command: 'npx',
          args: ['-y', 'timebox-mcp'],
        },
      },
    };
  }

  return {
    mcpServers: {
      timebox: {
        command: 'npx',
        args: ['-y', 'timebox-mcp'],
      },
    },
  };
}

export function detectInstalledClients(
  platform: NodeJS.Platform = process.platform,
  homeDir: string = os.homedir(),
  cwd: string = process.cwd(),
  appData: string | undefined = process.env.APPDATA,
): SupportedClient[] {
  const detected: SupportedClient[] = [];
  for (const client of SUPPORTED_CLIENTS) {
    const dir = client.getDetectionDir(platform, homeDir, cwd, appData);
    if (fs.existsSync(dir)) {
      detected.push(client.id);
    }
  }
  return detected;
}

export function resolveClientConfigPath(
  client: SupportedClient,
  overridePath?: string,
  platform: NodeJS.Platform = process.platform,
  homeDir: string = os.homedir(),
  cwd: string = process.cwd(),
  appData: string | undefined = process.env.APPDATA,
): string {
  if (overridePath?.trim()) {
    return path.resolve(overridePath.trim());
  }
  return getClientDefinition(client).getDefaultPath(platform, homeDir, cwd, appData);
}

export interface WriteConfigResult {
  filePath: string;
  config: Record<string, unknown>;
  created: boolean;
}

/**
 * Merges the Timebox STDIO MCP entry into an existing client config file (preserving
 * all other servers and top-level keys) or creates a new config file if absent.
 */
export function writeClientConfig(client: SupportedClient, targetPath: string): WriteConfigResult {
  const def = getClientDefinition(client);
  const snippet = buildClientConfig(client);
  const snippetServers = snippet[def.rootKey] as Record<string, unknown>;

  let existing: Record<string, unknown> = {};
  let created = true;

  if (fs.existsSync(targetPath)) {
    created = false;
    const raw = fs.readFileSync(targetPath, 'utf8').trim();
    if (raw) {
      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        throw new Error(`Existing config at "${targetPath}" is not valid JSON: ${message}`);
      }
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error(`Existing config at "${targetPath}" must be a JSON object.`);
      }
      existing = parsed as Record<string, unknown>;
    }
  }

  const currentServers =
    existing[def.rootKey] && typeof existing[def.rootKey] === 'object' && !Array.isArray(existing[def.rootKey])
      ? (existing[def.rootKey] as Record<string, unknown>)
      : {};

  const merged: Record<string, unknown> = {
    ...existing,
    [def.rootKey]: {
      ...currentServers,
      timebox: snippetServers.timebox,
    },
  };

  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  fs.writeFileSync(targetPath, `${JSON.stringify(merged, null, 2)}\n`, 'utf8');

  return {
    filePath: targetPath,
    config: merged,
    created,
  };
}

export interface ParsedInitArgs {
  client?: string;
  write: boolean;
  print: boolean;
  configPath?: string;
  help: boolean;
}

export function parseInitArgs(argv: string[]): ParsedInitArgs {
  const parsed: ParsedInitArgs = {
    write: false,
    print: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      parsed.help = true;
    } else if (arg === '--write' || arg === '-w') {
      parsed.write = true;
    } else if (arg === '--print' || arg === '-p') {
      parsed.print = true;
    } else if (arg === '--client' || arg === '-c') {
      parsed.client = argv[i + 1];
      i += 1;
    } else if (arg?.startsWith('--client=')) {
      parsed.client = arg.slice('--client='.length);
    } else if (arg === '--path') {
      parsed.configPath = argv[i + 1];
      i += 1;
    } else if (arg?.startsWith('--path=')) {
      parsed.configPath = arg.slice('--path='.length);
    } else if (arg && !arg.startsWith('-') && !parsed.client) {
      parsed.client = arg;
    }
  }

  return parsed;
}

export function getInitHelpText(): string {
  return [
    'Usage: npx timebox-mcp init [options]',
    '',
    'Options:',
    '  -c, --client <name>   Target client: claude-desktop, cursor, windsurf, vscode',
    '  -p, --print           Print the MCP config JSON to stdout without writing',
    '  -w, --write           Write/merge the MCP config into the client config file',
    '      --path <file>     Override the target config file path',
    '  -h, --help            Show this help message',
    '',
    'Examples:',
    '  npx timebox-mcp init',
    '  npx timebox-mcp init --client claude-desktop --write',
    '  npx timebox-mcp init --client cursor --print',
    '  npx timebox-mcp init --client vscode --write',
  ].join('\n');
}

export interface InitRunIO {
  stdout?: Pick<NodeJS.WriteStream, 'write'>;
  stderr?: Pick<NodeJS.WriteStream, 'write'>;
  stdin?: NodeJS.ReadableStream & { isTTY?: boolean };
  platform?: NodeJS.Platform;
  homeDir?: string;
  cwd?: string;
  appData?: string;
}

export async function runInitCommand(argv: string[], io: InitRunIO = {}): Promise<number> {
  const stdout = io.stdout ?? process.stdout;
  const stderr = io.stderr ?? process.stderr;
  const stdin = io.stdin ?? process.stdin;
  const platform = io.platform ?? process.platform;
  const homeDir = io.homeDir ?? os.homedir();
  const cwd = io.cwd ?? process.cwd();
  const appData = io.appData ?? process.env.APPDATA;

  const args = parseInitArgs(argv);

  if (args.help) {
    stdout.write(`${getInitHelpText()}\n`);
    return 0;
  }

  if (args.write && args.print) {
    stderr.write('Error: Please specify either --write or --print, not both.\n');
    return 1;
  }

  let selectedClient: SupportedClient | null = null;
  let shouldWrite = args.write;
  let shouldPrint = args.print;

  if (args.client) {
    selectedClient = normalizeClientName(args.client);
    if (!selectedClient) {
      stderr.write(
        `Error: Unknown client "${args.client}". Supported clients: claude-desktop, cursor, windsurf, vscode.\n`,
      );
      return 1;
    }
    if (!shouldWrite && !shouldPrint) {
      shouldPrint = true;
    }
  } else {
    if (!stdin.isTTY) {
      stderr.write(
        'Error: Non-interactive terminal detected. Pass --client <claude-desktop|cursor|windsurf|vscode> with --print or --write.\n',
      );
      return 1;
    }

    const detected = detectInstalledClients(platform, homeDir, cwd, appData);
    const rl = readline.createInterface({
      input: stdin,
      output: stdout as NodeJS.WritableStream,
    });

    try {
      stdout.write('\nTimebox Local MCP Setup (npx -y timebox-mcp)\n');
      stdout.write('Select your AI client:\n');
      SUPPORTED_CLIENTS.forEach((client, idx) => {
        const badge = detected.includes(client.id) ? ' (detected)' : '';
        stdout.write(`  ${idx + 1}. ${client.label}${badge}\n`);
      });

      const defaultIdx = detected.length > 0 ? SUPPORTED_CLIENTS.findIndex((c) => c.id === detected[0]) + 1 : 1;
      const choice = (await rl.question(`\nChoose client [1-${SUPPORTED_CLIENTS.length}] (default ${defaultIdx}): `)).trim();
      const chosenNum = choice ? Number(choice) : defaultIdx;
      const picked =
        Number.isInteger(chosenNum) && chosenNum >= 1 && chosenNum <= SUPPORTED_CLIENTS.length
          ? SUPPORTED_CLIENTS[chosenNum - 1]
          : undefined;

      if (!picked) {
        stderr.write('Error: Invalid selection.\n');
        return 1;
      }
      selectedClient = picked.id;

      if (!shouldWrite && !shouldPrint) {
        const targetPath = resolveClientConfigPath(selectedClient, args.configPath, platform, homeDir, cwd, appData);
        const answer = (
          await rl.question(`Write config to ${targetPath}? [y/N] (N prints JSON only): `)
        )
          .trim()
          .toLowerCase();
        shouldWrite = answer === 'y' || answer === 'yes';
        shouldPrint = !shouldWrite;
      }
    } finally {
      rl.close();
    }
  }

  const targetPath = resolveClientConfigPath(selectedClient, args.configPath, platform, homeDir, cwd, appData);

  if (shouldPrint) {
    const snippet = buildClientConfig(selectedClient);
    stdout.write(`${JSON.stringify(snippet, null, 2)}\n`);
    return 0;
  }

  try {
    const result = writeClientConfig(selectedClient, targetPath);
    const def = getClientDefinition(selectedClient);
    const action = result.created ? 'Created' : 'Updated';
    stdout.write(`${action} ${def.label} MCP config at: ${result.filePath}\n`);
    stdout.write('Restart or reload your client to activate the Timebox MCP tools.\n');
    return 0;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    stderr.write(`Error: ${message}\n`);
    return 1;
  }
}
