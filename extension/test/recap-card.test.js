import { describe, expect, it } from 'vitest';
import {
  RECAP_BRAND_FOOTER,
  RECAP_CARD_HEIGHT,
  RECAP_CARD_WIDTH,
  buildLinkedInPostText,
  buildRecapSvg,
  buildShareOnXUrl,
  normalizeRecapData,
} from '../src/core/recap-card.js';

describe('Sprint Recap Card generator', () => {
  it('normalizes defaults and parses newline-delimited milestones', () => {
    const data = normalizeRecapData({
      title: 'Deep Work Sprint',
      durationMinutes: 25,
      client: 'claude',
      milestones: '- Shipped auth middleware\n• Wrote 12 unit tests\n✓ Created handoff prompt\n- Ignored 4th item',
      dateLabel: 'Dec 25, 2026',
    });

    expect(data.headline).toBe('25m Deep Work Sprint');
    expect(data.clientLabel).toBe('Claude');
    expect(data.milestones).toEqual([
      'Shipped auth middleware',
      'Wrote 12 unit tests',
      'Created handoff prompt',
    ]);
    expect(data.footer).toBe(RECAP_BRAND_FOOTER);
  });

  it('generates a valid 1200x630 SVG with 4-phase bar, milestones, and escaped XML', () => {
    const svg = buildRecapSvg({
      title: 'Auth & Security <Sprint>',
      durationMinutes: 45,
      client: 'chatgpt',
      milestones: ['Locked OAuth2 & PKCE', 'Zero drift at 00:00'],
      dateLabel: 'Dec 25, 2026',
    });

    expect(svg).toContain(`width="${RECAP_CARD_WIDTH}"`);
    expect(svg).toContain(`height="${RECAP_CARD_HEIGHT}"`);
    expect(svg).toContain('Auth &amp; Security &lt;Sprint&gt;');
    expect(svg).toContain('45m SPRINT');
    expect(svg).toContain('15% Roadmap');
    expect(svg).toContain('70% Focus');
    expect(svg).toContain('90% Wrap-up');
    expect(svg).toContain('100% Hard Stop');
    expect(svg).toContain('Locked OAuth2 &amp; PKCE');
    expect(svg).toContain(RECAP_BRAND_FOOTER);
  });

  it('builds Share on X intent URL and LinkedIn post copy', () => {
    const xUrl = buildShareOnXUrl({
      title: 'Launch Outline',
      durationMinutes: 15,
      client: 'gemini',
      milestones: ['Finalized launch hook'],
    });
    expect(xUrl).toMatch(/^https:\/\/twitter\.com\/intent\/tweet\?text=/);
    const decoded = decodeURIComponent(xUrl.split('text=')[1]);
    expect(decoded).toContain('15m "Launch Outline"');
    expect(decoded).toContain('Gemini');
    expect(decoded).toContain('https://prataykarali.github.io/timebox/');

    const liText = buildLinkedInPostText({
      title: 'Launch Outline',
      durationMinutes: 15,
      client: 'gemini',
      milestones: ['Finalized launch hook'],
    });
    expect(liText).toContain('15-minute "Launch Outline" sprint in Gemini');
    expect(liText).toContain('✅ Finalized launch hook');
    expect(liText).toContain('https://prataykarali.github.io/timebox/');
  });
});
