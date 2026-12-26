/**
 * TIMEBOXED Shareable Sprint Receipt Generator (V2.2)
 * - Copy as Markdown (Slack / GitHub / X / notes)
 * - Standalone SVG & HTML5 Canvas PNG export (zero external dependencies)
 * - Privacy-safe: renders only structured receipt fields, never private chat logs
 */

import {
  HONEST_COMPLETION_STATES,
  SCOPE_LADDER_TIERS,
  TASK_PROFILES,
  formatDurationMs,
  normalizeCompletionState,
  normalizeScopeTier,
  normalizeTaskProfile,
} from './timer.js';

export const RECEIPT_WIDTH = 1080;
export const RECEIPT_HEIGHT = 680;
export const RECEIPT_FOOTER = 'TIMEBOXED • prataykarali.github.io/timebox';

const V2_PHASE_SEGMENTS = Object.freeze([
  { id: 'roadmap', label: '0–15% Roadmap', color: '#38bdf8', weight: 15 },
  { id: 'focus', label: '15–70% Focus', color: '#818cf8', weight: 55 },
  { id: 'wrapup', label: '70–90% Wrap-up', color: '#f59e0b', weight: 20 },
  { id: 'finalization', label: '90–100% Finalization', color: '#f97316', weight: 10 },
]);

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function truncate(str, maxChars) {
  const s = String(str || '').trim();
  if (s.length <= maxChars) return s;
  return `${s.slice(0, Math.max(1, maxChars - 1)).trimEnd()}…`;
}

/**
 * Normalizes sprint state / form fields into a privacy-safe TIMEBOXED Sprint Receipt object.
 * @param {Record<string, any>} [input]
 */
export function normalizeReceiptData(input = {}) {
  const objective =
    String(input.objective || input.topic || '').trim().slice(0, 120) || 'Focused Timebox Sprint';
  const profileId = normalizeTaskProfile(input.profile, 'general_sprint');
  const profileMeta = TASK_PROFILES[profileId];

  const durationNum = Number(input.durationMinutes);
  const durationMinutes =
    Number.isFinite(durationNum) && durationNum >= 1 && durationNum <= 1440
      ? Math.round(durationNum * 100) / 100
      : 25;

  const totalMs = Math.round(durationMinutes * 60 * 1000);
  const rawElapsedMs = Number(input.actualElapsedMs ?? input.elapsedMs);
  const actualElapsedMs =
    Number.isFinite(rawElapsedMs) && rawElapsedMs >= 0 ? rawElapsedMs : totalMs;
  const actualElapsedLabel = formatDurationMs(actualElapsedMs);
  const plannedLabel = `${durationMinutes}m`;

  const completionId = normalizeCompletionState(
    input.completionState,
    actualElapsedMs >= totalMs ? 'stopped_unverified' : 'verified_complete',
  );
  const completionMeta = HONEST_COMPLETION_STATES[completionId];

  const scopeId = normalizeScopeTier(input.scopeTier, 'standard');
  const scopeMeta = SCOPE_LADDER_TIERS[scopeId];

  const definitionOfDone = String(input.definitionOfDone || '').trim().slice(0, 200);
  const doneSummary =
    String(input.doneSummary || '').trim().slice(0, 240) ||
    `Completed ${scopeMeta.label} scope for "${objective}".`;
  const nextSummary =
    String(input.nextSummary || '').trim().slice(0, 240) ||
    'Start a fresh Timebox or continue in a new chat with this handoff.';

  const percentNum = Number(input.percentElapsed);
  const percentElapsed =
    Number.isFinite(percentNum) && percentNum >= 0
      ? Math.min(100, Math.round(percentNum))
      : Math.min(100, Math.round((actualElapsedMs / Math.max(1000, totalMs)) * 100));

  const dateLabel =
    String(input.dateLabel || '').trim() ||
    new Date().toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });

  return {
    badge: 'TIMEBOXED',
    objective,
    profile: profileId,
    profileLabel: profileMeta.label,
    durationMinutes,
    plannedLabel,
    actualElapsedMs,
    actualElapsedLabel,
    completionState: completionId,
    completionLabel: completionMeta.label,
    completionColor: completionMeta.color,
    completionBg: completionMeta.bg,
    scopeTier: scopeId,
    scopeLabel: scopeMeta.label,
    definitionOfDone,
    doneSummary,
    nextSummary,
    percentElapsed,
    dateLabel,
    footer: RECEIPT_FOOTER,
  };
}

/**
 * Generates a clean, copy-ready Markdown Sprint Receipt for Slack, GitHub, X, or notes.
 * @param {Record<string, any>} [input]
 * @returns {string}
 */
export function buildReceiptMarkdown(input = {}) {
  const data = normalizeReceiptData(input);
  const lines = [
    `### ⏱ TIMEBOXED — Sprint Receipt`,
    '',
    `- **Objective:** ${data.objective}`,
    `- **Task Profile:** ${data.profileLabel}`,
    `- **Duration:** ${data.plannedLabel} planned · **${data.actualElapsedLabel}** elapsed (${data.percentElapsed}%)`,
    `- **Honest Completion:** \`${data.completionLabel}\` (${data.completionState})`,
    `- **Scope Ladder Achieved:** ${data.scopeLabel}`,
  ];

  if (data.definitionOfDone) {
    lines.push(`- **Definition of Done:** ${data.definitionOfDone}`);
  }

  lines.push(
    `- **Done:** ${data.doneSummary}`,
    `- **Next:** ${data.nextSummary}`,
    '',
    `_${data.dateLabel} · Powered by Timebox (https://prataykarali.github.io/timebox/)_`,
  );

  return lines.join('\n');
}

/**
 * Builds a ready-to-paste "Continue in New Chat" / "Resume" handoff snippet.
 * @param {Record<string, any>} [input]
 * @returns {string}
 */
export function buildContinueHandoffSnippet(input = {}) {
  const data = normalizeReceiptData(input);
  const lines = [
    `[Timebox Handoff — Continue in New Chat]`,
    `Objective: ${data.objective}`,
    `Task Profile: ${data.profileLabel}`,
    `Scope Ladder: ${data.scopeLabel}`,
    `Previous Status: ${data.completionLabel} (${data.actualElapsedLabel} / ${data.plannedLabel})`,
  ];
  if (data.definitionOfDone) {
    lines.push(`Definition of Done: ${data.definitionOfDone}`);
  }
  lines.push(
    `Done so far: ${data.doneSummary}`,
    `Next step: ${data.nextSummary}`,
    `Please start a new ${data.durationMinutes}-minute Timebox using V2.0 pacing (0–15% Roadmap, 15–70% Focus, 70–90% Wrap-up, 90–100% Finalization, 100% Hard Expiry).`,
  );
  return lines.join('\n');
}

/**
 * Generates a crisp standalone 1080x680 SVG TIMEBOXED Sprint Receipt.
 * Privacy-safe: renders only structured receipt fields.
 * @param {Record<string, any>} [input]
 * @returns {string}
 */
export function buildReceiptSvg(input = {}) {
  const data = normalizeReceiptData(input);
  const objectiveText = escapeXml(truncate(data.objective, 52));
  const profileBadge = escapeXml(data.profileLabel);
  const scopeBadge = escapeXml(data.scopeLabel);
  const completionBadge = escapeXml(data.completionLabel.toUpperCase());
  const timeSummary = escapeXml(`${data.actualElapsedLabel} / ${data.plannedLabel} (${data.percentElapsed}%)`);
  const doneText = escapeXml(truncate(data.doneSummary, 84));
  const nextText = escapeXml(truncate(data.nextSummary, 84));
  const dodText = data.definitionOfDone ? escapeXml(truncate(data.definitionOfDone, 84)) : '';

  const barX = 56;
  const barY = 266;
  const barW = 968;
  const barH = 12;
  const gap = 8;
  const usableW = barW - gap * 3;
  let cursorX = barX;
  const segRects = V2_PHASE_SEGMENTS.map((seg) => {
    const w = Math.round((usableW * seg.weight) / 100);
    const rect = `<rect x="${cursorX}" y="${barY}" width="${w}" height="${barH}" rx="6" fill="${seg.color}" />`;
    cursorX += w + gap;
    return rect;
  }).join('\n    ');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${RECEIPT_WIDTH}" height="${RECEIPT_HEIGHT}" viewBox="0 0 ${RECEIPT_WIDTH} ${RECEIPT_HEIGHT}" role="img" aria-label="TIMEBOXED Sprint Receipt: ${objectiveText}">
  <defs>
    <linearGradient id="tbr-bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#070b14" />
      <stop offset="60%" stop-color="#0f172a" />
      <stop offset="100%" stop-color="#131e36" />
    </linearGradient>
    <linearGradient id="tbr-brand" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#38bdf8" />
      <stop offset="100%" stop-color="#818cf8" />
    </linearGradient>
  </defs>

  <rect width="${RECEIPT_WIDTH}" height="${RECEIPT_HEIGHT}" rx="28" fill="url(#tbr-bg)" />
  <rect x="1.5" y="1.5" width="${RECEIPT_WIDTH - 3}" height="${RECEIPT_HEIGHT - 3}" rx="27" fill="none" stroke="rgba(148, 163, 184, 0.28)" stroke-width="2" />

  <!-- Header Row -->
  <g transform="translate(56, 48)">
    <rect x="0" y="0" width="166" height="40" rx="12" fill="url(#tbr-brand)" />
    <text x="83" y="26" text-anchor="middle" fill="#070b14" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="18" font-weight="900" letter-spacing="0.1em">TIMEBOXED</text>

    <rect x="182" y="4" width="168" height="32" rx="16" fill="rgba(56, 189, 248, 0.14)" stroke="rgba(56, 189, 248, 0.4)" stroke-width="1.2" />
    <text x="266" y="25" text-anchor="middle" fill="#7dd3fc" font-family="Inter, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif" font-size="14" font-weight="700">${profileBadge}</text>

    <rect x="708" y="2" width="260" height="36" rx="18" fill="${data.completionBg}" stroke="${data.completionColor}" stroke-width="1.5" />
    <circle cx="728" cy="20" r="5" fill="${data.completionColor}" />
    <text x="844" y="25" text-anchor="middle" fill="${data.completionColor}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="13" font-weight="800" letter-spacing="0.04em">${completionBadge}</text>
  </g>

  <!-- Objective & Meta -->
  <g transform="translate(56, 148)">
    <text x="0" y="0" fill="#94a3b8" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="14" font-weight="700" letter-spacing="0.06em">SPRINT OBJECTIVE · ${escapeXml(data.dateLabel)}</text>
    <text x="0" y="48" fill="#ffffff" font-family="Inter, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif" font-size="38" font-weight="800" letter-spacing="-0.02em">${objectiveText}</text>
  </g>

  <!-- Stats Strip -->
  <g transform="translate(56, 214)">
    <text x="0" y="24" fill="#cbd5e1" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="16" font-weight="700">TIME: <tspan fill="#38bdf8">${timeSummary}</tspan></text>
    <text x="480" y="24" fill="#cbd5e1" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="16" font-weight="700">SCOPE ACHIEVED: <tspan fill="#a5b4fc">${scopeBadge}</tspan></text>
  </g>

  <!-- V2.0 4-Phase Bar -->
  <g>
    ${segRects}
    <text x="56" y="302" fill="#7dd3fc" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="13" font-weight="700">0–15% Roadmap</text>
    <text x="240" y="302" fill="#a5b4fc" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="13" font-weight="700">• 15–70% Focus</text>
    <text x="720" y="302" fill="#fcd34d" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="13" font-weight="700">• 70–90% Wrap-up</text>
    <text x="1024" y="302" text-anchor="end" fill="#fdba74" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="13" font-weight="700">• 90–100% Finalization</text>
  </g>

  <line x1="56" y1="326" x2="1024" y2="326" stroke="rgba(148, 163, 184, 0.18)" stroke-width="1.5" />

  <!-- Structured Summary Cards -->
  <g transform="translate(56, 352)">
    <rect x="0" y="0" width="968" height="76" rx="14" fill="rgba(30, 41, 59, 0.72)" stroke="rgba(52, 211, 153, 0.35)" stroke-width="1.2" />
    <text x="20" y="26" fill="#34d399" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="13" font-weight="800" letter-spacing="0.06em">DONE</text>
    <text x="20" y="54" fill="#f1f5f9" font-family="Inter, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif" font-size="20" font-weight="500">${doneText}</text>

    <rect x="0" y="92" width="968" height="76" rx="14" fill="rgba(30, 41, 59, 0.72)" stroke="rgba(56, 189, 248, 0.35)" stroke-width="1.2" />
    <text x="20" y="118" fill="#38bdf8" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="13" font-weight="800" letter-spacing="0.06em">NEXT</text>
    <text x="20" y="146" fill="#f1f5f9" font-family="Inter, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif" font-size="20" font-weight="500">${nextText}</text>
    ${
      dodText
        ? `<text x="4" y="198" fill="#94a3b8" font-family="Inter, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif" font-size="15" font-weight="500">DoD: ${dodText}</text>`
        : ''
    }
  </g>

  <!-- Footer -->
  <line x1="56" y1="600" x2="1024" y2="600" stroke="rgba(148, 163, 184, 0.18)" stroke-width="1.5" />
  <text x="56" y="640" fill="#94a3b8" font-family="Inter, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif" font-size="16" font-weight="600">${escapeXml(data.footer)}</text>
  <text x="1024" y="640" text-anchor="end" fill="#64748b" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="14" font-weight="600">Privacy-Safe · Structured Receipt Only</text>
</svg>`;
}

/**
 * Draws the 1080x680 TIMEBOXED Sprint Receipt directly onto an HTML5 Canvas 2D context.
 * @param {HTMLCanvasElement} canvas
 * @param {Record<string, any>} [input]
 */
export function renderReceiptToCanvas(canvas, input = {}) {
  const data = normalizeReceiptData(input);
  if (!canvas || typeof canvas.getContext !== 'function') {
    return data;
  }

  canvas.width = RECEIPT_WIDTH;
  canvas.height = RECEIPT_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return data;

  const fontSans = 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  const fontMono = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

  function roundRect(x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  // Background
  const bg = ctx.createLinearGradient(0, 0, RECEIPT_WIDTH, RECEIPT_HEIGHT);
  bg.addColorStop(0, '#070b14');
  bg.addColorStop(0.6, '#0f172a');
  bg.addColorStop(1, '#131e36');
  ctx.fillStyle = bg;
  roundRect(0, 0, RECEIPT_WIDTH, RECEIPT_HEIGHT, 28);
  ctx.fill();

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
  ctx.lineWidth = 2;
  roundRect(1.5, 1.5, RECEIPT_WIDTH - 3, RECEIPT_HEIGHT - 3, 27);
  ctx.stroke();

  // TIMEBOXED badge
  const brandGrad = ctx.createLinearGradient(56, 48, 222, 88);
  brandGrad.addColorStop(0, '#38bdf8');
  brandGrad.addColorStop(1, '#818cf8');
  ctx.fillStyle = brandGrad;
  roundRect(56, 48, 166, 40, 12);
  ctx.fill();
  ctx.fillStyle = '#070b14';
  ctx.font = `900 18px ${fontMono}`;
  ctx.textAlign = 'center';
  ctx.fillText('TIMEBOXED', 139, 74);

  // Profile pill
  ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.4)';
  ctx.lineWidth = 1.2;
  roundRect(238, 52, 168, 32, 16);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#7dd3fc';
  ctx.font = `700 14px ${fontSans}`;
  ctx.fillText(data.profileLabel, 322, 73);

  // Honest Completion pill
  ctx.fillStyle = data.completionBg;
  ctx.strokeStyle = data.completionColor;
  ctx.lineWidth = 1.5;
  roundRect(764, 50, 260, 36, 18);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = data.completionColor;
  ctx.beginPath();
  ctx.arc(784, 68, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = `800 13px ${fontMono}`;
  ctx.fillText(data.completionLabel.toUpperCase(), 900, 73);
  ctx.textAlign = 'left';

  // Objective
  ctx.fillStyle = '#94a3b8';
  ctx.font = `700 14px ${fontMono}`;
  ctx.fillText(`SPRINT OBJECTIVE · ${data.dateLabel}`, 56, 148);
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 38px ${fontSans}`;
  ctx.fillText(truncate(data.objective, 52), 56, 196);

  // Stats strip
  ctx.font = `700 16px ${fontMono}`;
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText('TIME: ', 56, 238);
  ctx.fillStyle = '#38bdf8';
  ctx.fillText(`${data.actualElapsedLabel} / ${data.plannedLabel} (${data.percentElapsed}%)`, 116, 238);

  ctx.fillStyle = '#cbd5e1';
  ctx.fillText('SCOPE ACHIEVED: ', 536, 238);
  ctx.fillStyle = '#a5b4fc';
  ctx.fillText(data.scopeLabel, 696, 238);

  // V2.0 4-Phase Bar
  const barX = 56;
  const barY = 266;
  const barW = 968;
  const barH = 12;
  const gap = 8;
  const usableW = barW - gap * 3;
  let cursorX = barX;
  for (const seg of V2_PHASE_SEGMENTS) {
    const w = Math.round((usableW * seg.weight) / 100);
    ctx.fillStyle = seg.color;
    roundRect(cursorX, barY, w, barH, 6);
    ctx.fill();
    cursorX += w + gap;
  }

  ctx.font = `700 13px ${fontMono}`;
  ctx.fillStyle = '#7dd3fc';
  ctx.fillText('0–15% Roadmap', 56, 302);
  ctx.fillStyle = '#a5b4fc';
  ctx.fillText('• 15–70% Focus', 240, 302);
  ctx.fillStyle = '#fcd34d';
  ctx.fillText('• 70–90% Wrap-up', 720, 302);
  ctx.fillStyle = '#fdba74';
  ctx.textAlign = 'right';
  ctx.fillText('• 90–100% Finalization', 1024, 302);
  ctx.textAlign = 'left';

  // Divider
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(56, 326);
  ctx.lineTo(1024, 326);
  ctx.stroke();

  // Done card
  ctx.fillStyle = 'rgba(30, 41, 59, 0.72)';
  ctx.strokeStyle = 'rgba(52, 211, 153, 0.35)';
  ctx.lineWidth = 1.2;
  roundRect(56, 352, 968, 76, 14);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#34d399';
  ctx.font = `800 13px ${fontMono}`;
  ctx.fillText('DONE', 76, 378);
  ctx.fillStyle = '#f1f5f9';
  ctx.font = `500 20px ${fontSans}`;
  ctx.fillText(truncate(data.doneSummary, 84), 76, 406);

  // Next card
  ctx.fillStyle = 'rgba(30, 41, 59, 0.72)';
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
  ctx.lineWidth = 1.2;
  roundRect(56, 444, 968, 76, 14);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#38bdf8';
  ctx.font = `800 13px ${fontMono}`;
  ctx.fillText('NEXT', 76, 470);
  ctx.fillStyle = '#f1f5f9';
  ctx.font = `500 20px ${fontSans}`;
  ctx.fillText(truncate(data.nextSummary, 84), 76, 498);

  if (data.definitionOfDone) {
    ctx.fillStyle = '#94a3b8';
    ctx.font = `500 15px ${fontSans}`;
    ctx.fillText(`DoD: ${truncate(data.definitionOfDone, 84)}`, 60, 550);
  }

  // Footer
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(56, 600);
  ctx.lineTo(1024, 600);
  ctx.stroke();

  ctx.fillStyle = '#94a3b8';
  ctx.font = `600 16px ${fontSans}`;
  ctx.fillText(data.footer, 56, 640);
  ctx.fillStyle = '#64748b';
  ctx.font = `600 14px ${fontMono}`;
  ctx.textAlign = 'right';
  ctx.fillText('Privacy-Safe · Structured Receipt Only', 1024, 640);
  ctx.textAlign = 'left';

  return data;
}
