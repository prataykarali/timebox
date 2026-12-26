import { describe, expect, it } from 'vitest';
import {
  formatCountdown,
  formatDurationHuman,
  formatOvertime,
  formatRecapText,
  formatStatusBarText,
  formatStatusBarTooltip,
  IDLE_STATUS_BAR_TEXT,
  renderProgressBar,
  truncateText,
} from '../src/format';
import { evaluateSession } from '../src/pacing';
import { TimeboxSession } from '../src/types';

function makeSession(overrides: Partial<TimeboxSession> = {}): TimeboxSession {
  return {
    session_id: 'tb_abc123def456',
    title: 'Implement OAuth PKCE Login Flow',
    goal: 'All auth tests passing',
    duration_minutes: 40,
    started_at: '2026-12-25T10:00:00.000Z',
    ends_at: '2026-12-25T10:40:00.000Z',
    timezone: 'UTC',
    ...overrides,
  };
}

describe('formatCountdown & formatOvertime', () => {
  it('formats MM:SS under an hour and H:MM:SS at or above an hour', () => {
    expect(formatCountdown(0)).toBe('00:00');
    expect(formatCountdown(42)).toBe('00:42');
    expect(formatCountdown(1500)).toBe('25:00');
    expect(formatCountdown(3665)).toBe('1:01:05');
  });

  it('formats overtime with leading plus sign', () => {
    expect(formatOvertime(75)).toBe('+01:15');
  });
});

describe('formatDurationHuman', () => {
  it('formats seconds, minutes, and hours cleanly', () => {
    expect(formatDurationHuman(35)).toBe('35s');
    expect(formatDurationHuman(125)).toBe('2m 05s');
    expect(formatDurationHuman(3900)).toBe('1h 05m');
  });
});

describe('truncateText', () => {
  it('leaves short strings intact and cleanly truncates long strings with ellipsis', () => {
    expect(truncateText('Quick Fix', 20)).toBe('Quick Fix');
    expect(truncateText('Implement OAuth PKCE Login Flow', 16)).toBe('Implement OAuth…');
    expect(truncateText('  Extra   spaces  ', 20)).toBe('Extra spaces');
  });
});

describe('formatStatusBarText', () => {
  it('renders idle button when no snapshot is active', () => {
    expect(formatStatusBarText(undefined)).toBe(IDLE_STATUS_BAR_TEXT);
  });

  it('renders appropriate icons and countdown across calm, warm, urgent, and hard_stop', () => {
    const session = makeSession({ title: 'Refactor API' });

    const calm = evaluateSession(session, new Date('2026-12-25T10:10:00.000Z')); // 25% (Focus -> calm)
    expect(formatStatusBarText(calm)).toBe('$(clock) 30:00 • Refactor API');

    const warm = evaluateSession(session, new Date('2026-12-25T10:30:00.000Z')); // 75% (Wrap-Up -> warm)
    expect(formatStatusBarText(warm)).toBe('$(watch) 10:00 • Refactor API');

    const urgent = evaluateSession(session, new Date('2026-12-25T10:38:00.000Z')); // 95% (Finalization -> urgent)
    expect(formatStatusBarText(urgent)).toBe('$(warning) 02:00 • Refactor API');

    const exactStop = evaluateSession(session, new Date('2026-12-25T10:40:00.000Z')); // 100%
    expect(formatStatusBarText(exactStop)).toBe('$(flame) 00:00 Hard Stop • Refactor API');

    const overtime = evaluateSession(session, new Date('2026-12-25T10:41:15.000Z')); // +1:15
    expect(formatStatusBarText(overtime)).toBe('$(flame) +01:15 Hard Stop • Refactor API');
  });
});

describe('formatStatusBarTooltip & formatRecapText', () => {
  it('renders idle and active markdown tooltips', () => {
    const idleTooltip = formatStatusBarTooltip(undefined);
    expect(idleTooltip).toContain('No Active Sprint');
    expect(idleTooltip).toContain('~/.timebox/state.json');

    const snap = evaluateSession(makeSession(), new Date('2026-12-25T10:20:00.000Z'));
    const activeTooltip = formatStatusBarTooltip(snap);
    expect(activeTooltip).toContain('Implement OAuth PKCE Login Flow');
    expect(activeTooltip).toContain('All auth tests passing');
    expect(activeTooltip).toContain('20:00 remaining');
  });

  it('renders a copyable 3-bullet recap template', () => {
    const snap = evaluateSession(makeSession(), new Date('2026-12-25T10:40:00.000Z'));
    const recap = formatRecapText(snap);
    expect(recap).toContain('## Timebox Recap: Implement OAuth PKCE Login Flow');
    expect(recap).toContain('- **Done:**');
    expect(recap).toContain('- **Open:**');
    expect(recap).toContain('- **Next:**');
    expect(recap).toContain('Hard Stop Reached');
  });

  it('renders progress bar within bounds', () => {
    expect(renderProgressBar(50, 10)).toBe('[█████░░░░░] 50%');
    expect(renderProgressBar(150, 10)).toBe('[██████████] 100%');
  });
});
