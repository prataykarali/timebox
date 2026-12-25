import { describe, expect, it } from 'vitest';
import { buildCheckinPrompt, buildDeepLink, normalizeAIClient } from '../src/deeplink.js';
import { TimeboxError } from '../src/types.js';

describe('deep-link generation', () => {
  it('generates encoded 1-tap deep links for ChatGPT, Claude, and Gemini', () => {
    const prompt = 'Review PR #42 & ship release';
    const encoded = encodeURIComponent(prompt);

    expect(buildDeepLink('chatgpt', prompt)).toBe(`https://chatgpt.com/?q=${encoded}`);
    expect(buildDeepLink('claude', prompt)).toBe(`https://claude.ai/new?q=${encoded}`);
    expect(buildDeepLink('gemini', prompt)).toBe(`https://gemini.google.com/app?q=${encoded}`);
  });

  it('uses custom prompt when provided and builds a default prompt otherwise', () => {
    expect(buildCheckinPrompt('Review PR', 'Start a 15m PR review timebox')).toBe(
      'Start a 15m PR review timebox',
    );
    expect(buildCheckinPrompt('Review PR')).toContain('Review PR');
  });

  it('normalizes valid AI clients and rejects invalid ones', () => {
    expect(normalizeAIClient('ChatGPT')).toBe('chatgpt');
    expect(normalizeAIClient('CLAUDE')).toBe('claude');
    expect(normalizeAIClient('gemini')).toBe('gemini');
    expect(normalizeAIClient(undefined, 'claude')).toBe('claude');
    expect(() => normalizeAIClient('invalid-ai')).toThrow(TimeboxError);
  });
});
