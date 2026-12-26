import { describe, expect, it } from 'vitest';
import {
  buildDeepLink,
  detectClientFromUrl,
  getClientDisplayName,
  normalizeClient,
} from '../src/core/deeplink.js';
import {
  buildAutoSendHardStopPrompt,
  buildCheckinPrompt,
  buildWrapUpPrompt,
} from '../src/core/prompts.js';

describe('deeplink & client detection', () => {
  it('detects ChatGPT, Claude, and Gemini URLs', () => {
    expect(detectClientFromUrl('https://chatgpt.com/c/abc')).toBe('chatgpt');
    expect(detectClientFromUrl('https://chat.openai.com/c/legacy')).toBe('chatgpt');
    expect(detectClientFromUrl('https://claude.ai/chat/123')).toBe('claude');
    expect(detectClientFromUrl('https://gemini.google.com/app')).toBe('gemini');
    expect(detectClientFromUrl('https://example.com')).toBeNull();
    expect(detectClientFromUrl('not-a-url')).toBeNull();
  });

  it('normalizes client names and falls back cleanly', () => {
    expect(normalizeClient('CLAUDE')).toBe('claude');
    expect(normalizeClient('unknown', 'gemini')).toBe('gemini');
    expect(getClientDisplayName('chatgpt')).toBe('ChatGPT');
    expect(getClientDisplayName('claude')).toBe('Claude');
    expect(getClientDisplayName('gemini')).toBe('Gemini');
  });

  it('builds properly encoded 1-tap deep links', () => {
    const prompt = 'Resume "Auth Flow" & ship';
    expect(buildDeepLink('chatgpt', prompt)).toBe(
      `https://chatgpt.com/?q=${encodeURIComponent(prompt)}`,
    );
    expect(buildDeepLink('claude', prompt)).toBe(
      `https://claude.ai/new?q=${encodeURIComponent(prompt)}`,
    );
    expect(buildDeepLink('gemini', prompt)).toBe(
      `https://gemini.google.com/app?q=${encodeURIComponent(prompt)}`,
    );
  });
});

describe('prompt builders', () => {
  it('builds a Hard-Stop Wrap-Up prompt with Done/Open/Next and Continue in New Chat', () => {
    const prompt = buildWrapUpPrompt({
      topic: 'SaaS Auth',
      durationMinutes: 25,
      remainingMinutes: 0,
      nextDurationMinutes: 15,
    });
    expect(prompt).toContain('[Timebox: 0m left | 100% — Hard Stop]');
    expect(prompt).toContain('on "SaaS Auth"');
    expect(prompt).toContain('**Done:**');
    expect(prompt).toContain('**Open:**');
    expect(prompt).toContain('**Next:**');
    expect(prompt).toContain('Continue in New Chat');
    expect(prompt).toContain('15-minute Timebox');
  });

  it('builds an early wrap-up header when time remains', () => {
    const prompt = buildWrapUpPrompt({
      durationMinutes: 45,
      remainingMinutes: 6,
    });
    expect(prompt).toContain('[Timebox: 6m left — Early Wrap-Up]');
  });

  it('builds the 100% Hard Stop auto-send prompt with consistent clock prefix', () => {
    const prompt25 = buildAutoSendHardStopPrompt({
      durationMinutes: 25,
      elapsedMs: 25 * 60 * 1000 + 4000,
      totalMs: 25 * 60 * 1000,
    });
    expect(prompt25).toBe(
      '[Clock: 25:00/25:00 | 100% — HARD STOP] Time is up! Please stop immediately, give the 3-bullet Done / Open / Next recap, and provide the Continue in New Chat prompt.',
    );

    const prompt60 = buildAutoSendHardStopPrompt({ durationMinutes: 60 });
    expect(prompt60).toBe(
      '[Clock: 1:00:00/1:00:00 | 100% — HARD STOP] Time is up! Please stop immediately, give the 3-bullet Done / Open / Next recap, and provide the Continue in New Chat prompt.',
    );
  });

  it('builds check-in prompts with custom override or topic context', () => {
    expect(buildCheckinPrompt({ message: 'Review PR', prompt: 'Custom prompt' })).toBe(
      'Custom prompt',
    );
    expect(buildCheckinPrompt({ message: 'Review PR', topic: 'Auth' })).toContain(
      'Timebox check-in (Auth): Review PR.',
    );
    expect(buildCheckinPrompt({ message: 'Review Auth PR', topic: 'Auth' })).toBe(
      'Timebox check-in: Review Auth PR. Help me pick this up right now with a focused timebox.',
    );
  });
});
