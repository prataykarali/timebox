import { AIProvider, Env, TimeboxError } from './types.js';

export const ALLOWED_PROVIDER_KEY_REFS: Record<AIProvider, readonly string[]> = {
  openai: ['OPENAI_API_KEY'],
  claude: ['ANTHROPIC_API_KEY'],
  gemini: ['GEMINI_API_KEY'],
};

export const DEFAULT_PROVIDER_KEY_REF: Record<AIProvider, string> = {
  openai: 'OPENAI_API_KEY',
  claude: 'ANTHROPIC_API_KEY',
  gemini: 'GEMINI_API_KEY',
};

export const DEFAULT_PROVIDER_MODELS: Record<AIProvider, string> = {
  openai: 'gpt-4.1-mini',
  claude: 'claude-sonnet-4-20250514',
  gemini: 'gemini-2.5-flash',
};

const ENV_REF_PATTERN = /^[A-Z][A-Z0-9_]{2,63}$/;

const SECRET_PATTERNS: RegExp[] = [
  /\bsk-(?:proj-|ant-|live-|test-)?[A-Za-z0-9_-]{12,}\b/g,
  /\bAIza[0-9A-Za-z_-]{20,}\b/g,
  /\b(?:Bearer|x-api-key|api[_-]?key)\s*[:=]\s*[^\s"'`,;]+/gi,
  /\bghp_[A-Za-z0-9]{20,}\b/g,
];

/**
 * Checks whether a string looks like a raw API key / credential rather than an opaque reference name.
 */
export function looksLikeRawSecret(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  for (const pattern of SECRET_PATTERNS) {
    pattern.lastIndex = 0;
    if (pattern.test(trimmed)) {
      return true;
    }
  }
  return false;
}

/**
 * Redacts accidental API key / bearer token patterns from strings before storing or returning them.
 */
export function redactSecrets(input: string, knownSecrets: string[] = []): string {
  let output = input;
  for (const secret of knownSecrets) {
    const trimmed = secret.trim();
    if (trimmed.length >= 6) {
      output = output.split(trimmed).join('[REDACTED]');
    }
  }
  for (const pattern of SECRET_PATTERNS) {
    pattern.lastIndex = 0;
    output = output.replace(pattern, '[REDACTED]');
  }
  return output;
}

/**
 * Validates that key_ref is an allowed server-side secret reference name and NEVER a raw API key.
 */
export function validateKeyRef(provider: AIProvider, keyRef?: string): string {
  if (keyRef === undefined || keyRef === null || keyRef === '') {
    return DEFAULT_PROVIDER_KEY_REF[provider];
  }
  const trimmed = keyRef.trim();
  if (looksLikeRawSecret(trimmed)) {
    throw new TimeboxError(
      'Raw API keys are not allowed in key_ref or request payloads. Configure provider secrets server-side (e.g. `wrangler secret put OPENAI_API_KEY`) and pass only the secret reference name.',
      400,
      'RAW_SECRET_NOT_ALLOWED',
    );
  }
  if (!ENV_REF_PATTERN.test(trimmed)) {
    throw new TimeboxError(
      `Invalid key_ref "${trimmed}". Expected an uppercase server secret name (e.g. ${DEFAULT_PROVIDER_KEY_REF[provider]}).`,
      400,
      'INVALID_KEY_REF',
    );
  }
  const allowed = ALLOWED_PROVIDER_KEY_REFS[provider];
  if (!allowed.includes(trimmed)) {
    throw new TimeboxError(
      `Unsupported key_ref "${trimmed}" for provider "${provider}". Allowed server secret references: ${allowed.join(', ')}.`,
      400,
      'INVALID_KEY_REF',
    );
  }
  return trimmed;
}

/**
 * Resolves a provider's API key exclusively from server-side Worker secrets / env bindings.
 */
export function resolveProviderApiKey(env: Env, provider: AIProvider, keyRef?: string): string | undefined {
  const ref = validateKeyRef(provider, keyRef);
  switch (ref) {
    case 'OPENAI_API_KEY':
      return env.OPENAI_API_KEY?.trim() || undefined;
    case 'ANTHROPIC_API_KEY':
      return env.ANTHROPIC_API_KEY?.trim() || undefined;
    case 'GEMINI_API_KEY':
      return env.GEMINI_API_KEY?.trim() || undefined;
    default:
      return undefined;
  }
}

export function collectKnownSecrets(env: Env): string[] {
  return [
    env.TIMEBOX_API_KEY,
    env.TELEGRAM_BOT_TOKEN,
    env.DISCORD_WEBHOOK_URL,
    env.WEBHOOK_AUTH_HEADER,
    env.OPENAI_API_KEY,
    env.ANTHROPIC_API_KEY,
    env.GEMINI_API_KEY,
  ].filter((v): v is string => typeof v === 'string' && v.trim().length > 0);
}
