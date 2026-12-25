import { PacingInfo, TimeResult, TimeboxError } from './types.js';

/**
 * Validates an IANA timezone string and returns current UTC + localized time details.
 */
export function getTime(timezone = 'UTC', now: Date = new Date()): TimeResult {
  const tz = timezone.trim() || 'UTC';

  try {
    // Validate timezone via Intl.DateTimeFormat
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
  } catch {
    throw new TimeboxError(
      `Invalid IANA timezone "${tz}". Examples: "UTC", "America/New_York", "Europe/London", "Asia/Tokyo".`,
      400,
      'INVALID_TIMEZONE',
    );
  }

  const dateFormatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });

  const timeFormatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: tz,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const offsetFormatter = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    timeZoneName: 'shortOffset',
  });

  const offsetPart =
    offsetFormatter.formatToParts(now).find((part) => part.type === 'timeZoneName')?.value ?? 'GMT';
  const normalizedOffset = offsetPart === 'GMT' ? 'UTC+0' : offsetPart.replace(/^GMT/, 'UTC');

  const localDate = dateFormatter.format(now);
  const localTime = timeFormatter.format(now);

  return {
    utc: now.toISOString(),
    unix_seconds: Math.floor(now.getTime() / 1000),
    timezone: tz,
    local_time: localTime,
    local_date: localDate,
    local_datetime: `${localDate} ${localTime} (${tz})`,
    utc_offset: normalizedOffset,
  };
}

/**
 * Computes the 4-phase pacing status for a timebox session:
 * - 0-25%:   Roadmap & goal check
 * - 25-75%:  Focused interactive chunks
 * - 75-95%:  Wrap-up warning (extends through 99.9% until exact 100% hard stop)
 * - 100%:    Hard stop (3-bullet recap + "Continue in New Chat" prompt)
 */
export function computePacingPhase(elapsedMs: number, durationMs: number): PacingInfo {
  const safeElapsed = Math.max(0, elapsedMs);
  const rawPercent = durationMs <= 0 ? 100 : (safeElapsed / durationMs) * 100;
  const isOvertime = safeElapsed >= durationMs;
  const percentElapsed = Math.min(100, Math.round(rawPercent * 10) / 10);

  if (isOvertime || rawPercent >= 100) {
    return {
      phase: 'hard_stop',
      phase_band: '100%',
      phase_label: 'Hard Stop',
      percent_elapsed: 100,
      is_overtime: true,
      guidance:
        'HARD STOP (100% elapsed). Stop yapping immediately. Deliver a crisp 3-bullet recap (Done / Open / Next) and a ready-to-copy "Continue in New Chat" summary prompt.',
      next_action:
        'Output the 3-bullet recap and "Continue in New Chat" prompt, then stop.',
    };
  }

  if (rawPercent >= 75) {
    const isFinalCountdown = rawPercent >= 95;
    return {
      phase: 'wrapup',
      phase_band: '75-95%',
      phase_label: isFinalCountdown ? 'Final Wrap-Up' : 'Wrap-Up Warning',
      percent_elapsed: percentElapsed,
      is_overtime: false,
      guidance: isFinalCountdown
        ? 'Final countdown (>95% elapsed). Finish the current thought immediately and prepare the 3-bullet hard-stop recap.'
        : 'Wrap-up warning (75-95% elapsed). Flag remaining time explicitly, stop opening new threads, and bring the top unfinished item to a clean checkpoint.',
      next_action:
        'Warn the user about remaining time and converge on the single highest-priority open item.',
    };
  }

  if (rawPercent >= 25) {
    return {
      phase: 'focus',
      phase_band: '25-75%',
      phase_label: 'Focused Execution',
      percent_elapsed: percentElapsed,
      is_overtime: false,
      guidance:
        'Focused interactive chunks (25-75% elapsed). Keep responses tight and scannable, drive one concrete step per turn, and park tangents.',
      next_action:
        'Deliver the next focused chunk and end with one clear decision or question.',
    };
  }

  return {
    phase: 'roadmap',
    phase_band: '0-25%',
    phase_label: 'Roadmap & Goal Check',
    percent_elapsed: percentElapsed,
    is_overtime: false,
    guidance:
      'Quick roadmap & goal check (0-25% elapsed). Lock the goal, outline 2-4 concise milestones sized to the budget, and jump straight into Milestone 1.',
    next_action:
      'Confirm the goal/roadmap and start the first concrete step immediately.',
  };
}
