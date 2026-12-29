import { describe, expect, it } from 'vitest';
import {
  RESUME_CARD_HEADER,
  RESUME_TOKEN_PREFIX,
  createLocalResumeToken,
  formatResumeCardPrompt,
  isResumeToken,
  normalizeResumeCard,
  parseResumeCardPrompt,
} from '../src/protocol.js';

describe('Free AI Self-Restart ResumeCard helpers', () => {
  it('validates tb_res_ tokens and generates deterministic/local tokens', () => {
    expect(isResumeToken('tb_res_abc123')).toBe(true);
    expect(isResumeToken('tb_res_local_auth_deadbeef')).toBe(true);
    expect(isResumeToken('tb_res_short')).toBe(false);
    expect(isResumeToken('invalid_token_123456')).toBe(false);
    expect(isResumeToken('')).toBe(false);
    expect(isResumeToken(null)).toBe(false);

    const seededA = createLocalResumeToken('Ship OAuth2|Write unit tests');
    const seededB = createLocalResumeToken('Ship OAuth2|Write unit tests');
    expect(seededA).toBe(seededB);
    expect(seededA.startsWith(RESUME_TOKEN_PREFIX)).toBe(true);
    expect(isResumeToken(seededA)).toBe(true);

    const randomToken = createLocalResumeToken();
    expect(isResumeToken(randomToken)).toBe(true);
  });

  it('normalizes array and multiline fields into a compact single-line ResumeCard', () => {
    const card = normalizeResumeCard({
      goal: '  Ship   self-restart\nautomation  ',
      done: ['Added SKILL.md', 'Added core helpers'],
      remaining: ['Wire extension button', 'Run CI checks'],
      next_action: 'Wire fresh-chat button in sidepanel.js',
      profile: 'Developer',
      duration_minutes: 25,
      honest_completion: 'partial_verified',
    });

    expect(card.goal).toBe('Ship self-restart automation');
    expect(card.done).toBe('Added SKILL.md; Added core helpers');
    expect(card.remaining).toBe('Wire extension button; Run CI checks');
    expect(card.next_action).toBe('Wire fresh-chat button in sidepanel.js');
    expect(isResumeToken(card.resume_token)).toBe(true);
    expect(card.profile).toBe('developer');
    expect(card.duration_minutes).toBe(25);
    expect(card.honest_completion).toBe('partial_verified');
  });

  it('formats and round-trip parses a [Timebox Resume] handoff prompt', () => {
    const prompt = formatResumeCardPrompt({
      goal: 'Fix OAuth2 PKCE callback',
      done: 'Implemented token exchange and unit tests',
      remaining: 'Verify refresh rotation edge case',
      next_action: 'Add refresh token expiry test in auth.test.ts',
      resume_token: 'tb_res_local_pkce_9911aa22',
      profile: 'developer',
      duration_minutes: 15,
      honest_completion: 'partial_verified',
    });

    expect(prompt).toContain(RESUME_CARD_HEADER);
    expect(prompt).toContain('goal: Fix OAuth2 PKCE callback');
    expect(prompt).toContain('done: Implemented token exchange and unit tests');
    expect(prompt).toContain('remaining: Verify refresh rotation edge case');
    expect(prompt).toContain('next_action: Add refresh token expiry test in auth.test.ts');
    expect(prompt).toContain('resume_token: tb_res_local_pkce_9911aa22');
    expect(prompt).toContain('Start a fresh 15-minute Timebox sprint');

    const parsed = parseResumeCardPrompt(prompt);
    expect(parsed).not.toBeNull();
    expect(parsed).toEqual({
      goal: 'Fix OAuth2 PKCE callback',
      done: 'Implemented token exchange and unit tests',
      remaining: 'Verify refresh rotation edge case',
      next_action: 'Add refresh token expiry test in auth.test.ts',
      resume_token: 'tb_res_local_pkce_9911aa22',
      profile: 'developer',
      duration_minutes: 15,
      honest_completion: 'partial_verified',
    });
  });

  it('returns null when parsing unrelated or empty text', () => {
    expect(parseResumeCardPrompt('')).toBeNull();
    expect(parseResumeCardPrompt('Hello world, no resume fields here.')).toBeNull();
  });
});
