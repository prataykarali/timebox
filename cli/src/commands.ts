import { StateStore } from './store.js';
import { handleCheckTimebox, handleScheduleCheckin, handleStartTimebox, ToolEnvConfig } from './tools.js';
import { TimeboxError, TimeboxStatus } from './types.js';

export interface CommandRunIO {
  stdout?: Pick<NodeJS.WriteStream, 'write'>;
  stderr?: Pick<NodeJS.WriteStream, 'write'>;
  store?: StateStore;
  now?: () => Date;
  config?: ToolEnvConfig;
}

/**
 * Formats seconds into a concise human-readable duration (e.g. "25m 00s", "1h 05m", "42s").
 */
export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;

  if (hours > 0) {
    return `${hours}h ${String(minutes).padStart(2, '0')}m`;
  }
  if (minutes > 0) {
    return `${minutes}m ${String(seconds).padStart(2, '0')}s`;
  }
  return `${seconds}s`;
}

/**
 * Renders a clean pure-ASCII progress bar, e.g. "[##########----------] 50.0%".
 */
export function renderProgressBar(percent: number, width = 20): string {
  const clamped = Math.max(0, Math.min(100, percent));
  const filled = Math.round((clamped / 100) * width);
  const empty = Math.max(0, width - filled);
  return `[${'#'.repeat(filled)}${'-'.repeat(empty)}] ${clamped.toFixed(1)}%`;
}

function formatStatusBlock(status: TimeboxStatus): string {
  const bar = renderProgressBar(status.percent_elapsed);
  const timeSummary = status.is_overtime
    ? `0s remaining (overtime +${formatDuration(status.overtime_seconds)})`
    : `${formatDuration(status.remaining_seconds)} remaining`;

  const lines = [
    `${status.title} (${status.session_id})`,
    `  Progress:  ${bar}`,
    `  Phase:     ${status.phase_band} — ${status.phase_label}`,
    `  Time:      ${timeSummary} (${status.duration_minutes}m budget)`,
  ];

  if (status.goal) {
    lines.push(`  Goal:      ${status.goal}`);
  }

  return lines.join('\n');
}

export function getStartHelpText(): string {
  return [
    'Usage: npx timebox-mcp start <minutes> <title> [options]',
    '',
    'Options:',
    '  -g, --goal <text>       Concrete goal to achieve before the hard stop',
    '  -t, --timezone <iana>   IANA timezone (default: DEFAULT_TIMEZONE or UTC)',
    '  -h, --help              Show this help message',
    '',
    'Examples:',
    '  npx timebox-mcp start 25 "Refactor auth flow"',
    '  npx timebox-mcp start 45 "Ship PR #12" --goal "All unit tests green"',
  ].join('\n');
}

export function getStatusHelpText(): string {
  return [
    'Usage: npx timebox-mcp status [session_id] [options]',
    '',
    'Options:',
    '  -a, --all               Include completed/overtime sessions when listing',
    '  -t, --timezone <iana>   IANA timezone override',
    '  -h, --help              Show this help message',
    '',
    'Examples:',
    '  npx timebox-mcp status',
    '  npx timebox-mcp status tb_abc123def456',
  ].join('\n');
}

export function getCheckinHelpText(): string {
  return [
    'Usage: npx timebox-mcp checkin <minutes> <message> [options]',
    '',
    'Options:',
    '  -c, --client <name>     Target AI client: chatgpt, claude, gemini',
    '  -p, --prompt <text>     Custom prompt embedded in the 1-tap deep link',
    '      --channel <name>    Notification channel: desktop or terminal',
    '      --session <id>      Associate check-in with a timebox session_id',
    '  -h, --help              Show this help message',
    '',
    'Examples:',
    '  npx timebox-mcp checkin 60 "Review PR #42" --client claude',
    '  npx timebox-mcp checkin 15 "Take a stretch break" --client chatgpt',
  ].join('\n');
}

function formatError(err: unknown): string {
  if (err instanceof TimeboxError) {
    return `${err.message} (${err.code})`;
  }
  return err instanceof Error ? err.message : String(err);
}

export function runStartCommand(argv: string[], io: CommandRunIO = {}): number {
  const stdout = io.stdout ?? process.stdout;
  const stderr = io.stderr ?? process.stderr;
  const store = io.store ?? new StateStore();
  const now = io.now ? io.now() : new Date();

  let goal: string | undefined;
  let timezone: string | undefined;
  const positionals: string[] = [];

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      stdout.write(`${getStartHelpText()}\n`);
      return 0;
    }
    if (arg === '--goal' || arg === '-g') {
      goal = argv[i + 1];
      i += 1;
    } else if (arg?.startsWith('--goal=')) {
      goal = arg.slice('--goal='.length);
    } else if (arg === '--timezone' || arg === '-t') {
      timezone = argv[i + 1];
      i += 1;
    } else if (arg?.startsWith('--timezone=')) {
      timezone = arg.slice('--timezone='.length);
    } else if (arg?.startsWith('-')) {
      stderr.write(`Error: Unknown option "${arg}". Run "timebox-mcp start --help" for usage.\n`);
      return 1;
    } else if (arg !== undefined) {
      positionals.push(arg);
    }
  }

  const minutesRaw = positionals[0];
  const title = positionals.slice(1).join(' ').trim();

  if (!minutesRaw || !title) {
    stderr.write('Error: Missing required arguments. Usage: timebox-mcp start <minutes> <title> [--goal "..."]\n');
    return 1;
  }

  const durationMinutes = Number(minutesRaw);
  if (!Number.isFinite(durationMinutes) || durationMinutes <= 0) {
    stderr.write(`Error: Invalid duration "${minutesRaw}". Provide a positive number of minutes (1–1440).\n`);
    return 1;
  }

  try {
    const status = handleStartTimebox(
      store,
      {
        title,
        duration_minutes: durationMinutes,
        ...(goal ? { goal } : {}),
        ...(timezone ? { timezone } : {}),
      },
      now,
      io.config,
    );

    const lines = [
      `Timebox started: ${status.title}`,
      `  Session ID: ${status.session_id}`,
      `  Remaining:  ${formatDuration(status.remaining_seconds)} (${status.duration_minutes}m budget)`,
      `  Phase:      ${status.phase_band} — ${status.phase_label}`,
      `  Ends at:    ${status.ends_at}`,
    ];
    if (status.goal) {
      lines.push(`  Goal:       ${status.goal}`);
    }

    stdout.write(`${lines.join('\n')}\n`);
    return 0;
  } catch (err) {
    stderr.write(`Error: ${formatError(err)}\n`);
    return 1;
  }
}

export function runStatusCommand(argv: string[], io: CommandRunIO = {}): number {
  const stdout = io.stdout ?? process.stdout;
  const stderr = io.stderr ?? process.stderr;
  const store = io.store ?? new StateStore();
  const now = io.now ? io.now() : new Date();

  let sessionId: string | undefined;
  let timezone: string | undefined;
  let showAll = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      stdout.write(`${getStatusHelpText()}\n`);
      return 0;
    }
    if (arg === '--all' || arg === '-a') {
      showAll = true;
    } else if (arg === '--timezone' || arg === '-t') {
      timezone = argv[i + 1];
      i += 1;
    } else if (arg?.startsWith('--timezone=')) {
      timezone = arg.slice('--timezone='.length);
    } else if (arg?.startsWith('-')) {
      stderr.write(`Error: Unknown option "${arg}". Run "timebox-mcp status --help" for usage.\n`);
      return 1;
    } else if (arg && !sessionId) {
      sessionId = arg;
    }
  }

  try {
    if (sessionId) {
      const status = handleCheckTimebox(
        store,
        {
          session_id: sessionId,
          ...(timezone ? { timezone } : {}),
        },
        now,
        io.config,
      );
      stdout.write(`${formatStatusBlock(status)}\n`);
      return 0;
    }

    const sessions = store
      .listSessions()
      .sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at));

    const statuses = sessions.map((session) =>
      handleCheckTimebox(
        store,
        {
          session_id: session.session_id,
          ...(timezone ? { timezone } : {}),
        },
        now,
        io.config,
      ),
    );

    const visible = showAll ? statuses : statuses.filter((s) => !s.is_overtime);

    if (visible.length === 0) {
      const overtimeCount = statuses.length;
      const hint =
        overtimeCount > 0
          ? `No active timeboxes (${overtimeCount} completed/overtime — run "timebox-mcp status --all" to view).`
          : 'No active timeboxes. Start one with: npx timebox-mcp start 25 "Your task"';
      stdout.write(`${hint}\n`);
      return 0;
    }

    stdout.write(`${visible.map(formatStatusBlock).join('\n\n')}\n`);
    return 0;
  } catch (err) {
    stderr.write(`Error: ${formatError(err)}\n`);
    return 1;
  }
}

export function runCheckinCommand(argv: string[], io: CommandRunIO = {}): number {
  const stdout = io.stdout ?? process.stdout;
  const stderr = io.stderr ?? process.stderr;
  const store = io.store ?? new StateStore();
  const now = io.now ? io.now() : new Date();

  let aiClient: string | undefined;
  let prompt: string | undefined;
  let channel: string | undefined;
  let sessionId: string | undefined;
  const positionals: string[] = [];

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      stdout.write(`${getCheckinHelpText()}\n`);
      return 0;
    }
    if (arg === '--client' || arg === '-c') {
      aiClient = argv[i + 1];
      i += 1;
    } else if (arg?.startsWith('--client=')) {
      aiClient = arg.slice('--client='.length);
    } else if (arg === '--prompt' || arg === '-p') {
      prompt = argv[i + 1];
      i += 1;
    } else if (arg?.startsWith('--prompt=')) {
      prompt = arg.slice('--prompt='.length);
    } else if (arg === '--channel') {
      channel = argv[i + 1];
      i += 1;
    } else if (arg?.startsWith('--channel=')) {
      channel = arg.slice('--channel='.length);
    } else if (arg === '--session') {
      sessionId = argv[i + 1];
      i += 1;
    } else if (arg?.startsWith('--session=')) {
      sessionId = arg.slice('--session='.length);
    } else if (arg?.startsWith('-')) {
      stderr.write(`Error: Unknown option "${arg}". Run "timebox-mcp checkin --help" for usage.\n`);
      return 1;
    } else if (arg !== undefined) {
      positionals.push(arg);
    }
  }

  const minutesRaw = positionals[0];
  const message = positionals.slice(1).join(' ').trim();

  if (!minutesRaw || !message) {
    stderr.write(
      'Error: Missing required arguments. Usage: timebox-mcp checkin <minutes> <message> [--client chatgpt|claude|gemini]\n',
    );
    return 1;
  }

  const delayMinutes = Number(minutesRaw);
  if (!Number.isFinite(delayMinutes) || delayMinutes <= 0) {
    stderr.write(`Error: Invalid delay "${minutesRaw}". Provide a positive number of minutes.\n`);
    return 1;
  }

  if (aiClient) {
    const normalized = aiClient.trim().toLowerCase();
    if (normalized !== 'chatgpt' && normalized !== 'claude' && normalized !== 'gemini') {
      stderr.write(`Error: Invalid --client "${aiClient}". Supported values: chatgpt, claude, gemini.\n`);
      return 1;
    }
  }

  try {
    const checkin = handleScheduleCheckin(
      store,
      {
        message,
        delay_minutes: delayMinutes,
        ...(aiClient ? { ai_client: aiClient } : {}),
        ...(prompt ? { prompt } : {}),
        ...(channel ? { channel } : {}),
        ...(sessionId ? { session_id: sessionId } : {}),
      },
      now,
      io.config,
    );

    const lines = [
      `Check-in scheduled: ${checkin.message}`,
      `  Check-in ID: ${checkin.checkin_id}`,
      `  Fires at:    ${checkin.trigger_at} (in ${delayMinutes}m)`,
      `  AI Client:   ${checkin.ai_client}`,
      `  Deep Link:   ${checkin.deep_link}`,
    ];

    stdout.write(`${lines.join('\n')}\n`);
    return 0;
  } catch (err) {
    stderr.write(`Error: ${formatError(err)}\n`);
    return 1;
  }
}
