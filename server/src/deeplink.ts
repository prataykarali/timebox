import { redactSecrets } from './security.js';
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
    return redactSecrets(trimmedPrompt);
  }
  return redactSecrets(
    `Timebox check-in: ${message.trim()}. Help me pick this up right now with a focused timebox.`,
  );
}

/**
 * Builds a safe Level 2 continuation prompt referencing only an opaque tb_res_<random> token.
 * Never embeds secrets or raw credentials.
 */
export function buildResumePrompt(options: {
  resumeToken: string;
  objective?: string;
  nextAction?: string;
  customPrompt?: string;
}): string {
  const safeToken = options.resumeToken.trim();
  const custom = options.customPrompt?.trim();
  if (custom) {
    const safeCustom = redactSecrets(custom);
    return safeCustom.includes(safeToken)
      ? safeCustom
      : `${safeCustom}\n\nResume token: ${safeToken} (call get_resume_context or resume_timebox with this token).`;
  }

  const objectivePart = options.objective?.trim()
    ? ` on "${redactSecrets(options.objective.trim())}"`
    : '';
  const nextActionPart = options.nextAction?.trim()
    ? ` Next action: ${redactSecrets(options.nextAction.trim())}.`
    : '';

  return `Continue my Timebox session${objectivePart} using resume token ${safeToken}. Call get_resume_context(resume_token="${safeToken}") to restore the approved snapshot.${nextActionPart}`;
}

/**
 * Builds a 1-tap deep link for ChatGPT, Claude, or Gemini with the prompt pre-filled.
 */
export function buildDeepLink(client: AIClient, prompt: string): string {
  const baseUrl = CLIENT_BASE_URLS[client];
  return `${baseUrl}${encodeURIComponent(redactSecrets(prompt))}`;
}

/**
 * Builds a Level 2 resume_link URL for the user's chosen AI client backed by an opaque tb_res_<random> token.
 */
export function buildResumeLink(
  client: AIClient,
  options: {
    resumeToken: string;
    objective?: string;
    nextAction?: string;
    customPrompt?: string;
  },
): string {
  return buildDeepLink(client, buildResumePrompt(options));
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
