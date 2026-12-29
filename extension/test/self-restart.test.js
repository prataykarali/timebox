import { describe, expect, it } from 'vitest';
import {
  RESUME_CARD_HEADER,
  buildResumeCard,
  buildSelfRestartDeepLink,
  createLocalResumeToken,
  formatSelfRestartPrompt,
  isResumeToken,
  parseResumeCardPrompt,
} from '../src/core/self-restart.js';

describe('extension $0 self-restart helpers', () => {
  it('builds a normalized resume card with valid tb_res_ token', () => {
    const card = buildResumeCard({
      objective: 'Ship Free AI Self-Restart',
      doneSummary: 'Created SKILL.md and protocol helpers',
      definitionOfDone: 'All tests green',
      nextSummary: 'Wire Fresh Chat button in sidepanel',
      durationMinutes: 25,
      profile: 'developer',
      completionState: 'partial_verified',
    });

    expect(card.goal).toBe('Ship Free AI Self-Restart');
    expect(card.done).toBe('Created SKILL.md and protocol helpers');
    expect(card.remaining).toBe('All tests green');
    expect(card.next_action).toBe('Wire Fresh Chat button in sidepanel');
    expect(card.duration_minutes).toBe(25);
    expect(isResumeToken(card.resume_token)).toBe(true);
  });

  it('formats and round-trip parses a [Timebox Resume] prompt', () => {
    const token = createLocalResumeToken('unit-test-seed');
    const prompt = formatSelfRestartPrompt({
      goal: 'Write YouTube Shorts script',
      done: 'Locked hook and 3-step demo',
      remaining: 'Draft pinned comment and X thread',
      next_action: 'Generate X thread from script',
      resume_token: token,
      duration_minutes: 15,
      profile: 'general_sprint',
      honest_completion: 'partial_verified',
    });

    expect(prompt).toContain(RESUME_CARD_HEADER);
    expect(prompt).toContain(`resume_token: ${token}`);

    const parsed = parseResumeCardPrompt(prompt);
    expect(parsed).not.toBeNull();
    expect(parsed.goal).toBe('Write YouTube Shorts script');
    expect(parsed.resume_token).toBe(token);
    expect(parsed.duration_minutes).toBe(15);
  });

  it('builds 1-click fresh-chat deep links for ChatGPT, Claude, and Gemini', () => {
    const claude = buildSelfRestartDeepLink('claude', {
      goal: 'Refactor parser',
      next_action: 'Add edge-case tests',
      duration_minutes: 25,
    });

    expect(claude.client).toBe('claude');
    expect(claude.url.startsWith('https://claude.ai/new?q=')).toBe(true);
    expect(decodeURIComponent(claude.url.split('?q=')[1])).toContain('[Timebox Resume]');

    const chatgpt = buildSelfRestartDeepLink('chatgpt', { goal: 'Debug CSS' });
    expect(chatgpt.url.startsWith('https://chatgpt.com/?q=')).toBe(true);

    const gemini = buildSelfRestartDeepLink('gemini', { goal: 'Study graphs' });
    expect(gemini.url.startsWith('https://gemini.google.com/app?q=')).toBe(true);
  });
});
