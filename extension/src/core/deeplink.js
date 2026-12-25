/**
 * 1-tap AI deep-link builder & host client detector.
 * Mirrors server/src/deeplink.ts for seamless consistency with the Cloudflare Worker.
 */

export const AI_CLIENTS = Object.freeze(['chatgpt', 'claude', 'gemini']);

const CLIENT_BASE_URLS = Object.freeze({
  chatgpt: 'https://chatgpt.com/?q=',
  claude: 'https://claude.ai/new?q=',
  gemini: 'https://gemini.google.com/app?q=',
});

const CLIENT_LABELS = Object.freeze({
  chatgpt: 'ChatGPT',
  claude: 'Claude',
  gemini: 'Gemini',
});

/**
 * Detects which supported AI host the given URL belongs to.
 * @param {string} url
 * @returns {'chatgpt'|'claude'|'gemini'|null}
 */
export function detectClientFromUrl(url) {
  if (!url || typeof url !== 'string') return null;
  try {
    const { hostname } = new URL(url);
    const host = hostname.toLowerCase();
    if (
      host === 'chatgpt.com' ||
      host.endsWith('.chatgpt.com') ||
      host === 'chat.openai.com'
    ) {
      return 'chatgpt';
    }
    if (host === 'claude.ai' || host.endsWith('.claude.ai')) return 'claude';
    if (host === 'gemini.google.com') return 'gemini';
    return null;
  } catch {
    return null;
  }
}

/**
 * Normalizes a client identifier to one of chatgpt | claude | gemini.
 * @param {string} [client]
 * @param {'chatgpt'|'claude'|'gemini'} [fallback='chatgpt']
 * @returns {'chatgpt'|'claude'|'gemini'}
 */
export function normalizeClient(client, fallback = 'chatgpt') {
  if (typeof client === 'string') {
    const normalized = client.trim().toLowerCase();
    if (AI_CLIENTS.includes(normalized)) {
      return normalized;
    }
  }
  return AI_CLIENTS.includes(fallback) ? fallback : 'chatgpt';
}

/**
 * Builds a 1-tap deep link with a pre-filled prompt for ChatGPT, Claude, or Gemini.
 * @param {string} client
 * @param {string} prompt
 * @returns {string}
 */
export function buildDeepLink(client, prompt) {
  const normalized = normalizeClient(client);
  const baseUrl = CLIENT_BASE_URLS[normalized];
  return `${baseUrl}${encodeURIComponent(String(prompt || '').trim())}`;
}

/**
 * Returns the human-readable AI client name.
 * @param {string} client
 * @returns {string}
 */
export function getClientDisplayName(client) {
  return CLIENT_LABELS[normalizeClient(client)];
}
