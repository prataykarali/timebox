import { Env } from './types.js';

/**
 * Constant-time string comparison to avoid timing leaks when validating API keys.
 */
function timingSafeEqual(a: string, b: string): boolean {
  const encoder = new TextEncoder();
  const bufA = encoder.encode(a);
  const bufB = encoder.encode(b);

  const maxLen = Math.max(bufA.length, bufB.length);
  let diff = bufA.length ^ bufB.length;
  for (let i = 0; i < maxLen; i++) {
    diff |= (bufA[i] ?? 0) ^ (bufB[i] ?? 0);
  }
  return diff === 0;
}

/**
 * Checks optional bearer / X-API-Key authentication.
 * When TIMEBOX_API_KEY is unset or empty, authentication is disabled so local dev works out of the box.
 */
export function isAuthorized(request: Request, env: Env): boolean {
  const expectedKey = env.TIMEBOX_API_KEY?.trim();
  if (!expectedKey) {
    return true;
  }

  const authHeader = request.headers.get('Authorization');
  if (authHeader) {
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (match?.[1] && timingSafeEqual(match[1].trim(), expectedKey)) {
      return true;
    }
  }

  const apiKeyHeader = request.headers.get('X-API-Key');
  if (apiKeyHeader && timingSafeEqual(apiKeyHeader.trim(), expectedKey)) {
    return true;
  }

  return false;
}
