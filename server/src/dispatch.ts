import { collectKnownSecrets, redactSecrets, resolveProviderApiKey } from './security.js';
import { AIProvider, Env, TimeboxError } from './types.js';

export type FetchLike = typeof fetch;

export const DEFAULT_DISPATCH_TIMEOUT_MS = 20000;
export const DEFAULT_MAX_TOKENS = 1024;
export const HARD_MAX_TOKENS_CAP = 4096;

export interface ProviderDispatchRequest {
  provider: AIProvider;
  model: string;
  prompt: string;
  systemPrompt?: string;
  maxTokens: number;
  keyRef: string;
  timeoutMs?: number;
}

export interface ProviderDispatchResponse {
  provider: AIProvider;
  model: string;
  summary: string;
  providerResponseId?: string;
}

function truncateSummary(text: string, maxLen = 1200): string {
  const cleaned = text.trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen - 3)}...`;
}

function extractOpenAIText(payload: Record<string, unknown>): { text: string; id?: string } {
  const id = typeof payload.id === 'string' ? payload.id : undefined;
  if (typeof payload.output_text === 'string' && payload.output_text.trim()) {
    return { text: payload.output_text.trim(), id };
  }
  if (Array.isArray(payload.output)) {
    const parts: string[] = [];
    for (const item of payload.output) {
      if (!item || typeof item !== 'object') continue;
      const content = (item as Record<string, unknown>).content;
      if (!Array.isArray(content)) continue;
      for (const block of content) {
        if (!block || typeof block !== 'object') continue;
        const text = (block as Record<string, unknown>).text;
        if (typeof text === 'string' && text.trim()) {
          parts.push(text.trim());
        }
      }
    }
    if (parts.length > 0) {
      return { text: parts.join('\n'), id };
    }
  }
  return { text: 'OpenAI dispatch completed with empty text output.', id };
}

function extractClaudeText(payload: Record<string, unknown>): { text: string; id?: string } {
  const id = typeof payload.id === 'string' ? payload.id : undefined;
  if (Array.isArray(payload.content)) {
    const parts: string[] = [];
    for (const block of payload.content) {
      if (!block || typeof block !== 'object') continue;
      const rec = block as Record<string, unknown>;
      if (rec.type === 'text' && typeof rec.text === 'string' && rec.text.trim()) {
        parts.push(rec.text.trim());
      }
    }
    if (parts.length > 0) {
      return { text: parts.join('\n'), id };
    }
  }
  return { text: 'Claude dispatch completed with empty text output.', id };
}

function extractGeminiText(payload: Record<string, unknown>): { text: string; id?: string } {
  const id = typeof payload.responseId === 'string' ? payload.responseId : undefined;
  if (Array.isArray(payload.candidates)) {
    const parts: string[] = [];
    for (const candidate of payload.candidates) {
      if (!candidate || typeof candidate !== 'object') continue;
      const content = (candidate as Record<string, unknown>).content;
      if (!content || typeof content !== 'object') continue;
      const contentParts = (content as Record<string, unknown>).parts;
      if (!Array.isArray(contentParts)) continue;
      for (const part of contentParts) {
        if (!part || typeof part !== 'object') continue;
        const text = (part as Record<string, unknown>).text;
        if (typeof text === 'string' && text.trim()) {
          parts.push(text.trim());
        }
      }
    }
    if (parts.length > 0) {
      return { text: parts.join('\n'), id };
    }
  }
  return { text: 'Gemini dispatch completed with empty text output.', id };
}

async function fetchWithTimeout(
  fetchImpl: FetchLike,
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchImpl(url, {
      ...init,
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new TimeboxError(`Provider API request timed out after ${timeoutMs}ms.`, 504, 'DISPATCH_TIMEOUT');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Executes a Level 3 server-side AI API dispatch against OpenAI Responses API,
 * Anthropic Claude Messages API, or Google Gemini GenerateContent API.
 * Uses only server-side secrets resolved from Env; never leaks keys in errors or outputs.
 */
export async function executeProviderDispatch(
  env: Env,
  req: ProviderDispatchRequest,
  fetchImpl: FetchLike = fetch,
): Promise<ProviderDispatchResponse> {
  const apiKey = resolveProviderApiKey(env, req.provider, req.keyRef);
  if (!apiKey) {
    throw new TimeboxError(
      `Server-side secret "${req.keyRef}" is not configured for provider "${req.provider}". Set it via \`npx wrangler secret put ${req.keyRef}\`.`,
      503,
      'PROVIDER_KEY_MISSING',
    );
  }

  const knownSecrets = [...collectKnownSecrets(env), apiKey];
  const timeoutMs = req.timeoutMs ?? DEFAULT_DISPATCH_TIMEOUT_MS;
  const maxTokens = Math.max(1, Math.min(HARD_MAX_TOKENS_CAP, Math.floor(req.maxTokens)));
  const systemPrompt =
    req.systemPrompt?.trim() ||
    'You are receiving a Timebox Relay continuation dispatch. Respond concisely with the requested deliverable or next-step recap.';

  try {
    switch (req.provider) {
      case 'openai': {
        const response = await fetchWithTimeout(
          fetchImpl,
          'https://api.openai.com/v1/responses',
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${apiKey}`,
            },
            body: JSON.stringify({
              model: req.model,
              instructions: systemPrompt,
              input: req.prompt,
              max_output_tokens: maxTokens,
            }),
          },
          timeoutMs,
        );

        if (!response.ok) {
          const body = redactSecrets(await response.text(), knownSecrets);
          throw new TimeboxError(
            `OpenAI Responses API error (${response.status}): ${truncateSummary(body, 300)}`,
            502,
            'PROVIDER_API_ERROR',
          );
        }

        const payload = (await response.json()) as Record<string, unknown>;
        const extracted = extractOpenAIText(payload);
        return {
          provider: 'openai',
          model: req.model,
          summary: truncateSummary(redactSecrets(extracted.text, knownSecrets)),
          ...(extracted.id ? { providerResponseId: extracted.id } : {}),
        };
      }

      case 'claude': {
        const response = await fetchWithTimeout(
          fetchImpl,
          'https://api.anthropic.com/v1/messages',
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-api-key': apiKey,
              'anthropic-version': '2023-06-01',
            },
            body: JSON.stringify({
              model: req.model,
              max_tokens: maxTokens,
              system: systemPrompt,
              messages: [{ role: 'user', content: req.prompt }],
            }),
          },
          timeoutMs,
        );

        if (!response.ok) {
          const body = redactSecrets(await response.text(), knownSecrets);
          throw new TimeboxError(
            `Anthropic Claude Messages API error (${response.status}): ${truncateSummary(body, 300)}`,
            502,
            'PROVIDER_API_ERROR',
          );
        }

        const payload = (await response.json()) as Record<string, unknown>;
        const extracted = extractClaudeText(payload);
        return {
          provider: 'claude',
          model: req.model,
          summary: truncateSummary(redactSecrets(extracted.text, knownSecrets)),
          ...(extracted.id ? { providerResponseId: extracted.id } : {}),
        };
      }

      case 'gemini': {
        const encodedModel = encodeURIComponent(req.model);
        const response = await fetchWithTimeout(
          fetchImpl,
          `https://generativelanguage.googleapis.com/v1beta/models/${encodedModel}:generateContent`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': apiKey,
            },
            body: JSON.stringify({
              systemInstruction: {
                parts: [{ text: systemPrompt }],
              },
              contents: [
                {
                  role: 'user',
                  parts: [{ text: req.prompt }],
                },
              ],
              generationConfig: {
                maxOutputTokens: maxTokens,
              },
            }),
          },
          timeoutMs,
        );

        if (!response.ok) {
          const body = redactSecrets(await response.text(), knownSecrets);
          throw new TimeboxError(
            `Google Gemini API error (${response.status}): ${truncateSummary(body, 300)}`,
            502,
            'PROVIDER_API_ERROR',
          );
        }

        const payload = (await response.json()) as Record<string, unknown>;
        const extracted = extractGeminiText(payload);
        return {
          provider: 'gemini',
          model: req.model,
          summary: truncateSummary(redactSecrets(extracted.text, knownSecrets)),
          ...(extracted.id ? { providerResponseId: extracted.id } : {}),
        };
      }
    }
  } catch (err) {
    if (err instanceof TimeboxError) {
      throw new TimeboxError(redactSecrets(err.message, knownSecrets), err.statusCode, err.code, err.runtimeState);
    }
    const rawMsg = err instanceof Error ? err.message : String(err);
    throw new TimeboxError(
      `Provider dispatch failed: ${redactSecrets(rawMsg, knownSecrets)}`,
      502,
      'PROVIDER_DISPATCH_FAILED',
    );
  }
}
