import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PassThrough } from 'node:stream';
import { afterEach, describe, expect, it } from 'vitest';
import {
  buildClientConfig,
  detectInstalledClients,
  formatClientConfig,
  getClientCliCommand,
  normalizeClientName,
  resolveClientConfigPath,
  runInitCommand,
  writeClientConfig,
} from '../src/init.js';

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'timebox-init-test-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('init config generator', () => {
  it('normalizes client names and aliases', () => {
    expect(normalizeClientName('claude-desktop')).toBe('claude-desktop');
    expect(normalizeClientName('Claude')).toBe('claude-desktop');
    expect(normalizeClientName('cursor')).toBe('cursor');
    expect(normalizeClientName('windsurf')).toBe('windsurf');
    expect(normalizeClientName('vscode')).toBe('vscode');
    expect(normalizeClientName('vs-code')).toBe('vscode');
    expect(normalizeClientName('unknown')).toBeNull();
  });

  it('builds exact npx -y timebox-mcp configs for all 4 clients', () => {
    for (const client of ['claude-desktop', 'cursor', 'windsurf'] as const) {
      expect(buildClientConfig(client)).toEqual({
        mcpServers: {
          timebox: {
            command: 'npx',
            args: ['-y', 'timebox-mcp'],
          },
        },
      });
    }

    expect(buildClientConfig('vscode')).toEqual({
      servers: {
        timebox: {
          type: 'stdio',
          command: 'npx',
          args: ['-y', 'timebox-mcp'],
        },
      },
    });
  });

  it('resolves OS-specific default config paths', () => {
    expect(resolveClientConfigPath('claude-desktop', undefined, 'darwin', '/Users/dev', '/work')).toBe(
      path.join('/Users/dev', 'Library', 'Application Support', 'Claude', 'claude_desktop_config.json'),
    );
    expect(resolveClientConfigPath('cursor', undefined, 'linux', '/home/dev', '/work')).toBe(
      path.join('/home/dev', '.cursor', 'mcp.json'),
    );
    expect(resolveClientConfigPath('windsurf', undefined, 'linux', '/home/dev', '/work')).toBe(
      path.join('/home/dev', '.codeium', 'windsurf', 'mcp_config.json'),
    );
    expect(resolveClientConfigPath('vscode', undefined, 'linux', '/home/dev', '/work')).toBe(
      path.join('/work', '.vscode', 'mcp.json'),
    );
  });

  it('merges into existing client config without overwriting other MCP servers', () => {
    const dir = makeTempDir();
    const configPath = path.join(dir, 'claude_desktop_config.json');
    fs.writeFileSync(
      configPath,
      JSON.stringify(
        {
          theme: 'dark',
          mcpServers: {
            filesystem: { command: 'npx', args: ['-y', '@modelcontextprotocol/server-filesystem'] },
          },
        },
        null,
        2,
      ),
      'utf8',
    );

    const res = writeClientConfig('claude-desktop', configPath);
    expect(res.created).toBe(false);

    const saved = JSON.parse(fs.readFileSync(configPath, 'utf8')) as {
      theme: string;
      mcpServers: Record<string, unknown>;
    };
    expect(saved.theme).toBe('dark');
    expect(saved.mcpServers.filesystem).toBeDefined();
    expect(saved.mcpServers.timebox).toEqual({
      command: 'npx',
      args: ['-y', 'timebox-mcp'],
    });
  });

  it('detects installed client directories', () => {
    const home = makeTempDir();
    const cwd = makeTempDir();
    fs.mkdirSync(path.join(home, '.cursor'), { recursive: true });
    fs.mkdirSync(path.join(cwd, '.vscode'), { recursive: true });

    const detected = detectInstalledClients('linux', home, cwd);
    expect(detected).toContain('cursor');
    expect(detected).toContain('vscode');
    expect(detected).not.toContain('windsurf');
  });

  it('supports non-interactive --client --print and --client --write --path flags', async () => {
    let stdout = '';
    let stderr = '';
    const captureIO = {
      stdout: {
        write: (c: string | Uint8Array) => {
          stdout += String(c);
          return true;
        },
      },
      stderr: {
        write: (c: string | Uint8Array) => {
          stderr += String(c);
          return true;
        },
      },
      stdin: Object.assign(new PassThrough(), { isTTY: false }),
    };

    const printCode = await runInitCommand(['--client', 'vscode', '--print'], captureIO);
    expect(printCode).toBe(0);
    expect(stderr).toBe('');
    expect(JSON.parse(stdout)).toEqual({
      servers: {
        timebox: {
          type: 'stdio',
          command: 'npx',
          args: ['-y', 'timebox-mcp'],
        },
      },
    });

    stdout = '';
    const targetFile = path.join(makeTempDir(), 'mcp.json');
    const writeCode = await runInitCommand(
      ['--client', 'cursor', '--write', '--path', targetFile],
      captureIO,
    );
    expect(writeCode).toBe(0);
    expect(stdout).toContain('Created Cursor MCP config');
    expect(JSON.parse(fs.readFileSync(targetFile, 'utf8'))).toEqual({
      mcpServers: {
        timebox: {
          command: 'npx',
          args: ['-y', 'timebox-mcp'],
        },
      },
    });
  });

  it('returns error code 1 on invalid client or malformed existing config', async () => {
    let stderr = '';
    const io = {
      stdout: { write: () => true },
      stderr: {
        write: (c: string | Uint8Array) => {
          stderr += String(c);
          return true;
        },
      },
      stdin: Object.assign(new PassThrough(), { isTTY: false }),
    };

    const badClient = await runInitCommand(['--client', 'notepad', '--print'], io);
    expect(badClient).toBe(1);
    expect(stderr).toContain('Unknown client');

    stderr = '';
    const brokenFile = path.join(makeTempDir(), 'broken.json');
    fs.writeFileSync(brokenFile, '{invalid', 'utf8');
    const badJson = await runInitCommand(
      ['--client', 'cursor', '--write', '--path', brokenFile],
      io,
    );
    expect(badJson).toBe(1);
    expect(stderr).toContain('not valid JSON');
  });

  it('supports claude-code, gemini-cli, and codex-cli normalization, paths, commands, and TOML writes', async () => {
    expect(normalizeClientName('claude-code')).toBe('claude-code');
    expect(normalizeClientName('claudecode')).toBe('claude-code');
    expect(normalizeClientName('gemini-cli')).toBe('gemini-cli');
    expect(normalizeClientName('gemini')).toBe('gemini-cli');
    expect(normalizeClientName('codex-cli')).toBe('codex-cli');
    expect(normalizeClientName('codex')).toBe('codex-cli');

    expect(getClientCliCommand('claude-code')).toBe('claude mcp add timebox -- npx -y timebox-mcp');
    expect(getClientCliCommand('gemini-cli')).toBe('gemini mcp add timebox npx -y timebox-mcp');
    expect(getClientCliCommand('codex-cli')).toBe('codex mcp add timebox -- npx -y timebox-mcp');

    expect(resolveClientConfigPath('claude-code', undefined, 'linux', '/home/dev', '/work')).toBe(
      path.join('/work', '.mcp.json'),
    );
    expect(resolveClientConfigPath('gemini-cli', undefined, 'linux', '/home/dev', '/work')).toBe(
      path.join('/home/dev', '.gemini', 'settings.json'),
    );
    expect(resolveClientConfigPath('codex-cli', undefined, 'linux', '/home/dev', '/work')).toBe(
      path.join('/home/dev', '.codex', 'config.toml'),
    );

    expect(formatClientConfig('codex-cli')).toContain('[mcp_servers.timebox]');
    expect(formatClientConfig('codex-cli')).toContain('command = "npx"');

    // Merge into existing TOML config without clobbering other settings
    const dir = makeTempDir();
    const tomlPath = path.join(dir, 'config.toml');
    fs.writeFileSync(tomlPath, 'model = "o4-mini"\n\n[mcp_servers.other]\ncommand = "other"\n', 'utf8');

    const res = writeClientConfig('codex-cli', tomlPath);
    expect(res.created).toBe(false);
    const savedToml = fs.readFileSync(tomlPath, 'utf8');
    expect(savedToml).toContain('model = "o4-mini"');
    expect(savedToml).toContain('[mcp_servers.other]');
    expect(savedToml).toContain('[mcp_servers.timebox]');
    expect(savedToml).toContain('args = ["-y", "timebox-mcp"]');

    // Updating again replaces section idempotently rather than duplicating
    writeClientConfig('codex-cli', tomlPath);
    const updatedToml = fs.readFileSync(tomlPath, 'utf8');
    expect(updatedToml.match(/\[mcp_servers\.timebox\]/g)).toHaveLength(1);

    // Non-interactive --print and --write for terminal agents
    let stdout = '';
    let stderr = '';
    const captureIO = {
      stdout: {
        write: (c: string | Uint8Array) => {
          stdout += String(c);
          return true;
        },
      },
      stderr: {
        write: (c: string | Uint8Array) => {
          stderr += String(c);
          return true;
        },
      },
      stdin: Object.assign(new PassThrough(), { isTTY: false }),
    };

    expect(await runInitCommand(['--client', 'codex-cli', '--print'], captureIO)).toBe(0);
    expect(stderr).toBe('');
    expect(stdout).toContain('[mcp_servers.timebox]');
    expect(stdout).toContain('codex mcp add timebox -- npx -y timebox-mcp');

    stdout = '';
    const geminiPath = path.join(makeTempDir(), 'settings.json');
    expect(await runInitCommand(['--client', 'gemini-cli', '--write', '--path', geminiPath], captureIO)).toBe(0);
    expect(stdout).toContain('Created Gemini CLI MCP config');
    expect(stdout).toContain('gemini mcp add timebox npx -y timebox-mcp');
    expect(JSON.parse(fs.readFileSync(geminiPath, 'utf8'))).toEqual({
      mcpServers: {
        timebox: {
          command: 'npx',
          args: ['-y', 'timebox-mcp'],
        },
      },
    });
  });

  it('supports cline (and roo-code alias) and zed normalization, paths, detection, and idempotent JSON merging', async () => {
    expect(normalizeClientName('cline')).toBe('cline');
    expect(normalizeClientName('roo-code')).toBe('cline');
    expect(normalizeClientName('roocode')).toBe('cline');
    expect(normalizeClientName('zed')).toBe('zed');
    expect(normalizeClientName('zed-editor')).toBe('zed');

    expect(buildClientConfig('cline')).toEqual({
      mcpServers: {
        timebox: {
          command: 'npx',
          args: ['-y', 'timebox-mcp'],
        },
      },
    });

    expect(buildClientConfig('zed')).toEqual({
      context_servers: {
        timebox: {
          command: 'npx',
          args: ['-y', 'timebox-mcp'],
        },
      },
    });

    expect(resolveClientConfigPath('cline', undefined, 'darwin', '/Users/dev', '/work')).toBe(
      path.join(
        '/Users/dev',
        'Library',
        'Application Support',
        'Code',
        'User',
        'globalStorage',
        'saoudrizwan.claude-dev',
        'settings',
        'cline_mcp_settings.json',
      ),
    );
    expect(resolveClientConfigPath('cline', undefined, 'linux', '/home/dev', '/work')).toBe(
      path.join(
        '/home/dev',
        '.config',
        'Code',
        'User',
        'globalStorage',
        'saoudrizwan.claude-dev',
        'settings',
        'cline_mcp_settings.json',
      ),
    );
    expect(resolveClientConfigPath('zed', undefined, 'darwin', '/Users/dev', '/work')).toBe(
      path.join('/Users/dev', '.config', 'zed', 'settings.json'),
    );
    expect(resolveClientConfigPath('zed', undefined, 'win32', 'C:\\Users\\dev', 'C:\\work', 'C:\\AppData')).toBe(
      path.join('C:\\AppData', 'Zed', 'settings.json'),
    );

    // Detection of installed cline and zed directories
    const home = makeTempDir();
    const cwd = makeTempDir();
    fs.mkdirSync(path.join(home, '.config', 'Code', 'User', 'globalStorage', 'saoudrizwan.claude-dev'), {
      recursive: true,
    });
    fs.mkdirSync(path.join(home, '.config', 'zed'), { recursive: true });
    const detected = detectInstalledClients('linux', home, cwd);
    expect(detected).toContain('cline');
    expect(detected).toContain('zed');

    // Merge into existing Zed settings.json without overwriting editor keys or other context_servers
    const zedDir = makeTempDir();
    const zedSettingsPath = path.join(zedDir, 'settings.json');
    fs.writeFileSync(
      zedSettingsPath,
      JSON.stringify(
        {
          theme: 'One Dark',
          context_servers: {
            other_server: { command: 'npx', args: ['-y', 'other-mcp'] },
          },
        },
        null,
        2,
      ),
      'utf8',
    );

    const zedRes = writeClientConfig('zed', zedSettingsPath);
    expect(zedRes.created).toBe(false);
    // Re-running writeClientConfig is idempotent
    writeClientConfig('zed', zedSettingsPath);

    const savedZed = JSON.parse(fs.readFileSync(zedSettingsPath, 'utf8')) as {
      theme: string;
      context_servers: Record<string, unknown>;
    };
    expect(savedZed.theme).toBe('One Dark');
    expect(savedZed.context_servers.other_server).toEqual({ command: 'npx', args: ['-y', 'other-mcp'] });
    expect(savedZed.context_servers.timebox).toEqual({ command: 'npx', args: ['-y', 'timebox-mcp'] });

    // Merge into existing Cline mcp_settings.json without overwriting other servers
    const clineDir = makeTempDir();
    const clineSettingsPath = path.join(clineDir, 'cline_mcp_settings.json');
    fs.writeFileSync(
      clineSettingsPath,
      JSON.stringify(
        {
          mcpServers: {
            github: { command: 'npx', args: ['-y', '@modelcontextprotocol/server-github'] },
          },
        },
        null,
        2,
      ),
      'utf8',
    );

    const clineRes = writeClientConfig('cline', clineSettingsPath);
    expect(clineRes.created).toBe(false);
    const savedCline = JSON.parse(fs.readFileSync(clineSettingsPath, 'utf8')) as {
      mcpServers: Record<string, unknown>;
    };
    expect(savedCline.mcpServers.github).toBeDefined();
    expect(savedCline.mcpServers.timebox).toEqual({ command: 'npx', args: ['-y', 'timebox-mcp'] });

    // Non-interactive --print and --write for cline and zed
    let stdout = '';
    let stderr = '';
    const captureIO = {
      stdout: {
        write: (c: string | Uint8Array) => {
          stdout += String(c);
          return true;
        },
      },
      stderr: {
        write: (c: string | Uint8Array) => {
          stderr += String(c);
          return true;
        },
      },
      stdin: Object.assign(new PassThrough(), { isTTY: false }),
    };

    expect(await runInitCommand(['--client', 'zed', '--print'], captureIO)).toBe(0);
    expect(stderr).toBe('');
    expect(JSON.parse(stdout)).toEqual({
      context_servers: {
        timebox: {
          command: 'npx',
          args: ['-y', 'timebox-mcp'],
        },
      },
    });

    stdout = '';
    const clineOutPath = path.join(makeTempDir(), 'cline_mcp_settings.json');
    expect(await runInitCommand(['--client', 'cline', '--write', '--path', clineOutPath], captureIO)).toBe(0);
    expect(stdout).toContain('Created Cline / Roo Code MCP config');
    expect(JSON.parse(fs.readFileSync(clineOutPath, 'utf8'))).toEqual({
      mcpServers: {
        timebox: {
          command: 'npx',
          args: ['-y', 'timebox-mcp'],
        },
      },
    });
  });
});
