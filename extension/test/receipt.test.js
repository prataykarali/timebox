import { describe, expect, it } from 'vitest';
import {
  RECEIPT_FOOTER,
  RECEIPT_HEIGHT,
  RECEIPT_WIDTH,
  buildContinueHandoffSnippet,
  buildReceiptMarkdown,
  buildReceiptSvg,
  normalizeReceiptData,
} from '../src/core/receipt.js';

describe('TIMEBOXED Shareable Sprint Receipt (V2.2)', () => {
  it('normalizes structured receipt fields with Honest Completion and Scope Ladder metadata', () => {
    const data = normalizeReceiptData({
      objective: 'Ship OAuth2 PKCE + unit tests',
      profile: 'developer',
      durationMinutes: 25,
      actualElapsedMs: 22 * 60 * 1000 + 30 * 1000,
      completionState: 'verified_complete',
      scopeTier: 'standard',
      definitionOfDone: 'All Vitest tests pass',
      doneSummary: 'Implemented PKCE helper and 12 passing tests',
      nextSummary: 'Open PR and request security review',
      dateLabel: 'Dec 25, 2026',
    });

    expect(data.badge).toBe('TIMEBOXED');
    expect(data.profileLabel).toBe('Developer Mode');
    expect(data.plannedLabel).toBe('25m');
    expect(data.actualElapsedLabel).toBe('22:30');
    expect(data.completionLabel).toBe('Verified Complete');
    expect(data.scopeLabel).toBe('Standard');
    expect(data.percentElapsed).toBe(90);
    expect(data.footer).toBe(RECEIPT_FOOTER);
  });

  it('generates clean, privacy-safe Markdown receipt for Slack/GitHub/X/notes', () => {
    const md = buildReceiptMarkdown({
      objective: 'System Design Interview Drill',
      profile: 'study',
      durationMinutes: 45,
      actualElapsedMs: 45 * 60 * 1000,
      completionState: 'partial_verified',
      scopeTier: 'minimum_viable',
      definitionOfDone: 'Sketch rate limiter & active recall check',
      doneSummary: 'Completed token bucket design and passed 4/5 recall questions',
      nextSummary: 'Review distributed Redis sliding window edge cases',
      dateLabel: 'Dec 25, 2026',
    });

    expect(md).toContain('TIMEBOXED — Sprint Receipt');
    expect(md).toContain('**Objective:** System Design Interview Drill');
    expect(md).toContain('**Task Profile:** Study Mode');
    expect(md).toContain('45m planned · **45:00** elapsed (100%)');
    expect(md).toContain('`Partial (Verified)` (partial_verified)');
    expect(md).toContain('**Scope Ladder Achieved:** Minimum Viable');
    expect(md).toContain('**Done:** Completed token bucket design');
    expect(md).toContain('**Next:** Review distributed Redis sliding window');
  });

  it('generates valid standalone SVG with TIMEBOXED badge, V2.0 phases, and XML escaping', () => {
    const svg = buildReceiptSvg({
      objective: 'Auth & Security <Audit>',
      profile: 'developer',
      durationMinutes: 25,
      actualElapsedMs: 25 * 60 * 1000,
      completionState: 'blocked',
      scopeTier: 'minimum_viable',
      doneSummary: 'Verified JWT & CORS headers',
      nextSummary: 'Unblock staging DB credentials',
      dateLabel: 'Dec 25, 2026',
    });

    expect(svg).toContain(`width="${RECEIPT_WIDTH}"`);
    expect(svg).toContain(`height="${RECEIPT_HEIGHT}"`);
    expect(svg).toContain('TIMEBOXED');
    expect(svg).toContain('Auth &amp; Security &lt;Audit&gt;');
    expect(svg).toContain('Developer Mode');
    expect(svg).toContain('BLOCKED');
    expect(svg).toContain('Minimum Viable');
    expect(svg).toContain('0–15% Roadmap');
    expect(svg).toContain('15–70% Focus');
    expect(svg).toContain('70–90% Wrap-up');
    expect(svg).toContain('90–100% Finalization');
    expect(svg).toContain('Verified JWT &amp; CORS headers');
    expect(svg).toContain('Privacy-Safe · Structured Receipt Only');
  });

  it('builds a ready-to-paste Continue in New Chat handoff snippet', () => {
    const snippet = buildContinueHandoffSnippet({
      objective: 'Release 3 Side Panel',
      profile: 'developer',
      durationMinutes: 25,
      actualElapsedMs: 25 * 60 * 1000,
      completionState: 'stopped_unverified',
      scopeTier: 'standard',
      doneSummary: 'Implemented core timer & reanchor modules',
      nextSummary: 'Run full test suite and verify screenshots',
    });

    expect(snippet).toContain('[Timebox Handoff — Continue in New Chat]');
    expect(snippet).toContain('Objective: Release 3 Side Panel');
    expect(snippet).toContain('Task Profile: Developer Mode');
    expect(snippet).toContain('Scope Ladder: Standard');
    expect(snippet).toContain('0–15% Roadmap, 15–70% Focus, 70–90% Wrap-up, 90–100% Finalization');
  });
});
