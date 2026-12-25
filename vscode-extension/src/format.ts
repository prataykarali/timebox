import { SprintSnapshot, StatusBarUrgency } from './types';

export const IDLE_STATUS_BAR_TEXT = '$(clock) Timebox';

/**
 * Formats seconds as MM:SS (or H:MM:SS when >= 1 hour).
 */
export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;

  const ss = String(seconds).padStart(2, '0');
  if (hours > 0) {
    const mm = String(minutes).padStart(2, '0');
    return `${hours}:${mm}:${ss}`;
  }
  const mm = String(minutes).padStart(2, '0');
  return `${mm}:${ss}`;
}

/**
 * Formats overtime seconds as +MM:SS (or +H:MM:SS).
 */
export function formatOvertime(overtimeSeconds: number): string {
  return `+${formatCountdown(overtimeSeconds)}`;
}

/**
 * Formats seconds into a concise human-readable duration (e.g. "25m 00s", "1h 05m", "42s").
 */
export function formatDurationHuman(totalSeconds: number): string {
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
 * Cleanly truncates a sprint title/goal to `maxLength` characters with an ellipsis.
 */
export function truncateText(text: string, maxLength: number): string {
  const normalized = text.replace(/\s+/g, ' ').trim();
  const limit = Math.max(4, Math.floor(maxLength));
  if (normalized.length <= limit) {
    return normalized;
  }
  return `${normalized.slice(0, limit - 1).trimEnd()}…`;
}

/**
 * Renders a compact ASCII progress bar for tooltips and status messages.
 */
export function renderProgressBar(percent: number, width = 16): string {
  const clamped = Math.max(0, Math.min(100, percent));
  const filled = Math.round((clamped / 100) * width);
  const empty = Math.max(0, width - filled);
  return `[${'█'.repeat(filled)}${'░'.repeat(empty)}] ${clamped.toFixed(0)}%`;
}

/**
 * Picks the VS Code Codicon for the current urgency tier.
 */
export function getUrgencyIcon(urgency: StatusBarUrgency): string {
  switch (urgency) {
    case 'hard_stop':
      return '$(flame)';
    case 'urgent':
      return '$(warning)';
    case 'warm':
      return '$(watch)';
    case 'calm':
    default:
      return '$(clock)';
  }
}

/**
 * Formats the primary status bar label.
 * Shows idle button when snapshot is undefined.
 */
export function formatStatusBarText(
  snapshot: SprintSnapshot | undefined,
  maxLabelLength = 28,
): string {
  if (!snapshot) {
    return IDLE_STATUS_BAR_TEXT;
  }

  const icon = getUrgencyIcon(snapshot.urgency);
  const rawLabel = snapshot.session.title || snapshot.session.goal || 'Sprint';
  const label = truncateText(rawLabel, maxLabelLength);

  if (snapshot.isOvertime) {
    const timePart =
      snapshot.overtimeSeconds > 0
        ? `${formatOvertime(snapshot.overtimeSeconds)} Hard Stop`
        : '00:00 Hard Stop';
    return `${icon} ${timePart} • ${label}`;
  }

  return `${icon} ${formatCountdown(snapshot.remainingSeconds)} • ${label}`;
}

/**
 * Formats a Markdown tooltip for the status bar item.
 */
export function formatStatusBarTooltip(snapshot: SprintSnapshot | undefined): string {
  if (!snapshot) {
    return [
      '**Timebox — No Active Sprint**',
      '',
      'Click to start a timed sprint (15m / 25m / 45m / 60m / Custom).',
      'Automatically syncs with `~/.timebox/state.json` (CLI & MCP).',
    ].join('\n');
  }

  const { session } = snapshot;
  const bar = renderProgressBar(snapshot.percentElapsed);
  const timeLine = snapshot.isOvertime
    ? `**00:00 remaining** (overtime ${formatOvertime(snapshot.overtimeSeconds)})`
    : `**${formatCountdown(snapshot.remainingSeconds)} remaining** (${formatDurationHuman(snapshot.elapsedSeconds)} elapsed / ${session.duration_minutes}m budget)`;

  const lines = [
    `**Timebox: ${session.title}**`,
    '',
    ...(session.goal ? [`Goal: ${session.goal}`, ''] : []),
    `Progress: \`${bar}\``,
    `Phase: **${snapshot.phaseLabel}** (${snapshot.phaseBand})`,
    `Time: ${timeLine}`,
    '',
    `_${snapshot.guidance}_`,
    '',
    'Click for check-in & quick actions.',
  ];

  return lines.join('\n');
}

/**
 * Builds a ready-to-copy 3-bullet Hard Stop recap template for the user.
 */
export function formatRecapText(snapshot: SprintSnapshot): string {
  const { session } = snapshot;
  const elapsed = formatDurationHuman(snapshot.elapsedSeconds);
  const lines = [
    `## Timebox Recap: ${session.title}`,
    `- **Budget:** ${session.duration_minutes}m (Elapsed: ${elapsed})`,
    ...(session.goal ? [`- **Goal:** ${session.goal}`] : []),
    `- **Status:** ${snapshot.isOvertime ? 'Hard Stop Reached' : `Wrapped Up at ${snapshot.percentElapsed.toFixed(0)}%`}`,
    '',
    '### 3-Bullet Summary',
    '- **Done:** ',
    '- **Open:** ',
    '- **Next:** ',
  ];
  return lines.join('\n');
}
