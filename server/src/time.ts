import { computePacingPhase } from './protocol.js';
import { TimeResult, TimeboxError } from './types.js';

export { computePacingPhase };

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
