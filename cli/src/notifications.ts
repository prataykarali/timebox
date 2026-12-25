import { execFile } from 'node:child_process';
import { LocalNotificationChannel } from './types.js';

export interface LocalNotificationPayload {
  title: string;
  body: string;
  channel?: LocalNotificationChannel;
  deepLink?: string;
}

export interface NotificationDeliveryResult {
  delivered: boolean;
  channel: LocalNotificationChannel;
  fallbackUsed: boolean;
  error?: string;
}

export type ExecCommandFn = (file: string, args: string[]) => Promise<void>;

export interface NotificationOptions {
  platform?: NodeJS.Platform;
  execCommand?: ExecCommandFn;
  stderr?: Pick<NodeJS.WriteStream, 'write'>;
  enableBell?: boolean;
}

function defaultExecCommand(file: string, args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    execFile(file, args, { timeout: 5000 }, (err) => {
      if (err) {
        reject(err);
        return;
      }
      resolve();
    });
  });
}

function writeTerminalNotification(
  payload: LocalNotificationPayload,
  stderr: Pick<NodeJS.WriteStream, 'write'>,
  enableBell: boolean,
): void {
  const bell = enableBell ? '\x07' : '';
  const lines = [`${bell}[Timebox] ${payload.title}: ${payload.body}`];
  if (payload.deepLink) {
    lines.push(`[Timebox] Continue: ${payload.deepLink}`);
  }
  stderr.write(`${lines.join('\n')}\n`);
}

function buildDesktopCommand(
  platform: NodeJS.Platform,
  title: string,
  body: string,
): { file: string; args: string[] } | null {
  if (platform === 'darwin') {
    return {
      file: 'osascript',
      args: [
        '-e',
        'on run argv',
        '-e',
        'display notification (item 2 of argv) with title (item 1 of argv)',
        '-e',
        'end run',
        '--',
        title,
        body,
      ],
    };
  }

  if (platform === 'linux') {
    return {
      file: 'notify-send',
      args: [title, body],
    };
  }

  if (platform === 'win32') {
    const safeTitle = title.replace(/'/g, "''");
    const safeBody = body.replace(/'/g, "''");
    const script = [
      'Add-Type -AssemblyName System.Windows.Forms;',
      '$n = New-Object System.Windows.Forms.NotifyIcon;',
      '$n.Icon = [System.Drawing.SystemIcons]::Information;',
      '$n.Visible = $true;',
      `$n.ShowBalloonTip(5000, '${safeTitle}', '${safeBody}', [System.Windows.Forms.ToolTipIcon]::Info);`,
    ].join(' ');
    return {
      file: 'powershell.exe',
      args: ['-NoProfile', '-NonInteractive', '-Command', script],
    };
  }

  return null;
}

/**
 * Sends a lightweight local desktop notification when supported, and gracefully
 * degrades to a stderr terminal notification if desktop tools aren't available.
 * Never writes to stdout (stdout is reserved for JSON-RPC 2.0 STDIO framing).
 */
export async function sendLocalNotification(
  payload: LocalNotificationPayload,
  options: NotificationOptions = {},
): Promise<NotificationDeliveryResult> {
  const platform = options.platform ?? process.platform;
  const execCommand = options.execCommand ?? defaultExecCommand;
  const stderr = options.stderr ?? process.stderr;
  const enableBell = options.enableBell ?? process.env.TIMEBOX_NO_BELL !== '1';
  const requestedChannel = payload.channel ?? 'desktop';

  if (requestedChannel === 'terminal') {
    writeTerminalNotification(payload, stderr, enableBell);
    return {
      delivered: true,
      channel: 'terminal',
      fallbackUsed: false,
    };
  }

  const cmd = buildDesktopCommand(platform, payload.title, payload.body);
  if (!cmd) {
    writeTerminalNotification(payload, stderr, enableBell);
    return {
      delivered: true,
      channel: 'terminal',
      fallbackUsed: true,
      error: `Desktop notifications are not supported on platform "${platform}".`,
    };
  }

  try {
    await execCommand(cmd.file, cmd.args);
    return {
      delivered: true,
      channel: 'desktop',
      fallbackUsed: false,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    writeTerminalNotification(payload, stderr, enableBell);
    return {
      delivered: true,
      channel: 'terminal',
      fallbackUsed: true,
      error: message,
    };
  }
}
