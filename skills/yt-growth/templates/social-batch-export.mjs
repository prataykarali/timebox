#!/usr/bin/env node
/**
 * Free ($0, zero-dependency) Social Growth Batch Exporter.
 * Converts an AI-generated JSON growth pack into ready-to-post Markdown files
 * for YouTube Shorts, X, Reddit, Dev.to, and Discord.
 *
 * Usage:
 *   node social-batch-export.mjs <growth-pack.json> [output-dir]
 */

import fs from 'node:fs';
import path from 'node:path';

function asList(value) {
  if (Array.isArray(value)) {
    return value.map((v) => String(v ?? '').trim()).filter(Boolean);
  }
  const str = String(value ?? '').trim();
  return str ? [str] : [];
}

function buildFiles(pack) {
  const project = String(pack.project || 'My Project').trim();
  const yt = pack.youtube || {};
  const x = pack.x || {};
  const reddit = pack.reddit || {};
  const devto = pack.devto || {};
  const discord = pack.discord || {};

  const ytMd = [
    `# YouTube Shorts Kit — ${project}`,
    '',
    `## SEO Title`,
    String(yt.title || '').trim(),
    '',
    `## Hook Variations`,
    ...asList(yt.hooks).map((h, i) => `${i + 1}. ${h}`),
    '',
    `## Script`,
    String(yt.script || '').trim(),
    '',
    `## Description`,
    String(yt.description || '').trim(),
    '',
    `## Tags`,
    asList(yt.tags).join(', '),
    '',
    `## Pinned Comment`,
    String(yt.pinned_comment || '').trim(),
    '',
  ].join('\n');

  const xMd = [
    `# X (Twitter) Launch & Sniper Replies — ${project}`,
    '',
    `## Single Launch Post`,
    String(x.single_post || '').trim(),
    '',
    `## Mini-Thread`,
    ...asList(x.thread).map((t, i) => `${i + 1}/ ${t}`),
    '',
    `## Sniper Replies (Human-in-the-Loop)`,
    ...asList(x.sniper_replies).map((r, i) => `### Reply ${i + 1}\n${r}\n`),
  ].join('\n');

  const redditMd = [
    `# Reddit Post & Rules-Safe Replies — ${project}`,
    '',
    `## Suggested Subreddits`,
    asList(reddit.subreddits).join(', '),
    '',
    `## Title`,
    String(reddit.title || '').trim(),
    '',
    `## Body`,
    String(reddit.body || '').trim(),
    '',
    `## Rules-Safe Sniper Replies`,
    ...asList(reddit.sniper_replies).map((r, i) => `### Reply ${i + 1}\n${r}\n`),
  ].join('\n');

  const devtoTags = asList(devto.tags)
    .slice(0, 4)
    .map((t) => t.toLowerCase().replace(/[^a-z0-9]/g, ''))
    .filter(Boolean);

  const devtoMd = [
    '---',
    `title: ${JSON.stringify(String(devto.title || project).trim())}`,
    'published: false',
    `description: ${JSON.stringify(String(devto.description || '').trim())}`,
    `tags: ${devtoTags.join(', ')}`,
    '---',
    '',
    String(devto.body || '').trim(),
    '',
  ].join('\n');

  const discordMd = [
    `# Discord Launch & Community Reply — ${project}`,
    '',
    `## Showcase Post`,
    String(discord.showcase || '').trim(),
    '',
    `## Helpful Reply`,
    String(discord.reply || '').trim(),
    '',
  ].join('\n');

  return {
    'youtube-shorts.md': ytMd,
    'x-posts.md': xMd,
    'reddit.md': redditMd,
    'devto.md': devtoMd,
    'discord.md': discordMd,
  };
}

function main() {
  const [inputFile, outDirArg] = process.argv.slice(2);
  if (!inputFile) {
    console.error('Usage: node social-batch-export.mjs <growth-pack.json> [output-dir]');
    process.exit(1);
  }
  const raw = fs.readFileSync(path.resolve(inputFile), 'utf8');
  const pack = JSON.parse(raw);
  const outDir = path.resolve(outDirArg || './growth-out');
  fs.mkdirSync(outDir, { recursive: true });

  const files = buildFiles(pack);
  for (const [name, content] of Object.entries(files)) {
    fs.writeFileSync(path.join(outDir, name), content, 'utf8');
  }
  console.log(`Exported ${Object.keys(files).length} growth files to ${outDir}`);
}

main();
