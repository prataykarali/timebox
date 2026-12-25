import { AIClient, TimeboxError } from './types.js';

const CLIENT_BASE_URLS: Record<AIClient, string> = {
  chatgpt: 'https://chatgpt.com/?q=',
  claude: 'https://claude.ai/new?q=',
  gemini: 'https://gemini.google.com/app?q=',
};

const VALID_CLIENTS = new Set<string>(['chatgpt', 'claude', 'gemini']);

export function normalizeAIClient(client?: string, fallback: AIClient = 'chatgpt'): AIClient {
  if (!client) return fallback;
  const normalized = client.trim().toLowerCase();
  if (!VALID_CLIENTS.has(normalized)) {
    throw new TimeboxError(
      `Invalid ai_client "${client}". Must be one of: chatgpt, claude, gemini.`,
      400,
      'INVALID_AI_CLIENT',
    );
  }
  return normalized as AIClient;
}

/**
 * Builds a pre-loaded prompt for a scheduled check-in so tapping the deep link
 * drops the user straight back into chat with full context.
 */
export function buildCheckinPrompt(message: string, prompt?: string): string {
  const trimmedPrompt = prompt?.trim();
  if (trimmedPrompt) {
    return trimmedPrompt;
  }
  return `Timebox check-in: ${message.trim()}. Help me pick this up right now with a focused timebox.`;
}

/**
 * Builds a 1-tap deep link for ChatGPT, Claude, or Gemini with the prompt pre-filled.
 */
export function buildDeepLink(client: AIClient, prompt: string): string {
  const baseUrl = CLIENT_BASE_URLS[client];
  return `${baseUrl}${encodeURIComponent(prompt)}`;
}

export function getClientDisplayName(client: AIClient): string {
  switch (client) {
    case 'chatgpt':
      return 'ChatGPT';
    case 'claude':
      return 'Claude';
    case 'gemini':
      return 'Gemini';
  }
}
