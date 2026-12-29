#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SKILL_BUNDLES, packageAllSkills } from './package-skills.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');

const errors = [];
function assert(condition, message) {
  if (!condition) errors.push(message);
}

function readText(relPath) {
  const full = path.join(repoRoot, relPath);
  if (!fs.existsSync(full)) {
    errors.push(`Missing required file: ${relPath}`);
    return '';
  }
  return fs.readFileSync(full, 'utf8');
}

// 1. Validate Core Protocol & Skill Pack
const coreProtocolMd = readText('core/PROTOCOL.md');
const coreProtocolTs = readText('core/protocol.ts');
for (const profilePath of [
  'core/profiles/developer.md',
  'core/profiles/study.md',
  'core/profiles/general-sprint.md',
]) {
  readText(profilePath);
}

if (coreProtocolTs) {
  for (const syncedPath of ['server/src/protocol.ts', 'cli/src/protocol.ts']) {
    const syncedContent = readText(syncedPath);
    if (syncedContent) {
      assert(
        syncedContent === coreProtocolTs,
        `${syncedPath} is out of sync with authoritative core/protocol.ts`,
      );
    }
  }
}

const claudeSkill = readText('skills/claude/SKILL.md');
if (claudeSkill) {
  const fmMatch = claudeSkill.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  assert(Boolean(fmMatch), 'skills/claude/SKILL.md is missing YAML frontmatter (--- ... ---)');
  if (fmMatch) {
    const fm = fmMatch[1];
    assert(/^name:\s*\S+/m.test(fm), 'skills/claude/SKILL.md frontmatter missing "name"');
    assert(/^description:\s*\S+/m.test(fm), 'skills/claude/SKILL.md frontmatter missing "description"');
  }
}

for (const extraSkillPath of [
  'skills/timebox-self-restart/SKILL.md',
  'skills/yt-growth/SKILL.md',
]) {
  const content = readText(extraSkillPath);
  if (content) {
    const fmMatch = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
    assert(Boolean(fmMatch), `${extraSkillPath} is missing YAML frontmatter (--- ... ---)`);
    if (fmMatch) {
      const fm = fmMatch[1];
      assert(/^name:\s*\S+/m.test(fm), `${extraSkillPath} frontmatter missing "name"`);
      assert(/^description:\s*\S+/m.test(fm), `${extraSkillPath} frontmatter missing "description"`);
    }
  }
}

const chatgptSkill = readText('skills/chatgpt/INSTRUCTIONS.md');
if (chatgptSkill) {
  assert(
    chatgptSkill.length <= 8000,
    `skills/chatgpt/INSTRUCTIONS.md exceeds 8,000 chars (${chatgptSkill.length} chars)`,
  );
}

const geminiSkill = readText('skills/gemini/INSTRUCTIONS.md');

const skillFiles = [
  ['core/PROTOCOL.md', coreProtocolMd],
  ['skills/chatgpt/INSTRUCTIONS.md', chatgptSkill],
  ['skills/claude/SKILL.md', claudeSkill],
  ['skills/gemini/INSTRUCTIONS.md', geminiSkill],
];

const phasePatterns = [
  { label: '0-15% Roadmap', regex: /0[–-]15%/ },
  { label: '15-70% Focus', regex: /15[–-]70%/ },
  { label: '70-90% Wrap-up', regex: /70[–-]90%/ },
  { label: '90-100% Finalization', regex: /90[–-]100%/ },
  { label: '100% Hard Expiry', regex: /100%/ },
];

for (const [file, content] of skillFiles) {
  if (!content) continue;
  for (const phase of phasePatterns) {
    assert(phase.regex.test(content), `${file} is missing pacing phase "${phase.label}"`);
  }
  assert(
    content.includes('[Timebox: EXPIRED]'),
    `${file} is missing Post-Expiry & Anti-Forgetting "[Timebox: EXPIRED]" header rule`,
  );
}

// 2. Validate SEO / GEO / AEO Landing Site
const indexHtml = readText('docs/index.html');
if (indexHtml) {
  assert(/<title>[^<]+<\/title>/i.test(indexHtml), 'docs/index.html missing <title>');
  assert(/<meta\s+[^>]*name="description"/i.test(indexHtml), 'docs/index.html missing meta description');
  assert(
    /<link\s+[^>]*rel="canonical"[^>]*href="https:\/\/prataykarali\.github\.io\/timebox\/"/i.test(indexHtml),
    'docs/index.html missing canonical link for https://prataykarali.github.io/timebox/',
  );

  for (const ogProp of [
    'og:title',
    'og:description',
    'og:type',
    'og:url',
    'og:image',
    'og:image:width',
    'og:image:height',
  ]) {
    const re = new RegExp(`<meta\\s+[^>]*property="${ogProp}"`, 'i');
    assert(re.test(indexHtml), `docs/index.html missing OpenGraph tag ${ogProp}`);
  }
  assert(
    /property="og:image:width"[^>]*content="1280"/i.test(indexHtml),
    'docs/index.html og:image:width must be 1280',
  );
  assert(
    /property="og:image:height"[^>]*content="640"/i.test(indexHtml),
    'docs/index.html og:image:height must be 640',
  );
  assert(
    /name="twitter:card"[^>]*content="summary_large_image"/i.test(indexHtml),
    'docs/index.html missing twitter:card summary_large_image',
  );

  const ldMatches = [...indexHtml.matchAll(/<script\s+type="application\/ld\+json">([\s\S]*?)<\/script>/gi)];
  assert(ldMatches.length > 0, 'docs/index.html missing JSON-LD script block');
  let hasSoftwareApp = false;
  let hasFaqPage = false;
  for (const match of ldMatches) {
    try {
      const parsed = JSON.parse(match[1]);
      const items = Array.isArray(parsed['@graph']) ? parsed['@graph'] : [parsed];
      for (const item of items) {
        if (item['@type'] === 'SoftwareApplication') hasSoftwareApp = true;
        if (item['@type'] === 'FAQPage') hasFaqPage = true;
      }
    } catch (err) {
      errors.push(`docs/index.html contains invalid JSON-LD: ${err.message}`);
    }
  }
  assert(hasSoftwareApp, 'docs/index.html JSON-LD missing SoftwareApplication schema');
  assert(hasFaqPage, 'docs/index.html JSON-LD missing FAQPage schema');
}

const robotsTxt = readText('docs/robots.txt');
if (robotsTxt) {
  assert(
    /Sitemap:\s*https:\/\/prataykarali\.github\.io\/timebox\/sitemap\.xml/i.test(robotsTxt),
    'docs/robots.txt missing Sitemap directive',
  );
}

const sitemapXml = readText('docs/sitemap.xml');
if (sitemapXml) {
  assert(sitemapXml.includes('<urlset'), 'docs/sitemap.xml missing <urlset>');
  assert(
    sitemapXml.includes('https://prataykarali.github.io/timebox/</loc>'),
    'docs/sitemap.xml missing landing page URL',
  );
  assert(
    sitemapXml.includes('https://prataykarali.github.io/timebox/llms.txt</loc>'),
    'docs/sitemap.xml missing llms.txt URL',
  );
  assert(
    sitemapXml.includes('https://prataykarali.github.io/timebox/skills.html</loc>'),
    'docs/sitemap.xml missing skills.html URL',
  );
}

const skillsHtml = readText('docs/skills.html');
if (skillsHtml) {
  assert(/<title>[^<]+<\/title>/i.test(skillsHtml), 'docs/skills.html missing <title>');
  assert(
    /<link\s+[^>]*rel="canonical"[^>]*href="https:\/\/prataykarali\.github\.io\/timebox\/skills\.html"/i.test(skillsHtml),
    'docs/skills.html missing canonical link for https://prataykarali.github.io/timebox/skills.html',
  );
  assert(/property="og:title"/i.test(skillsHtml), 'docs/skills.html missing og:title');
  assert(/name="twitter:card"[^>]*content="summary_large_image"/i.test(skillsHtml), 'docs/skills.html missing twitter:card');
  for (const bundle of SKILL_BUNDLES) {
    assert(
      skillsHtml.includes(`./downloads/${bundle.filename}`),
      `docs/skills.html missing download link for ./downloads/${bundle.filename}`,
    );
  }
  const skillsLd = [...skillsHtml.matchAll(/<script\s+type="application\/ld\+json">([\s\S]*?)<\/script>/gi)];
  assert(skillsLd.length > 0, 'docs/skills.html missing JSON-LD script block');
  for (const match of skillsLd) {
    try {
      JSON.parse(match[1]);
    } catch (err) {
      errors.push(`docs/skills.html contains invalid JSON-LD: ${err.message}`);
    }
  }
}

// 4. Validate deterministic Skill ZIP bundles in docs/downloads/
const { mismatched } = packageAllSkills({ checkOnly: true });
for (const msg of mismatched) {
  errors.push(msg);
}
for (const bundle of SKILL_BUNDLES) {
  const zipPath = path.join(repoRoot, 'docs', 'downloads', bundle.filename);
  if (fs.existsSync(zipPath)) {
    const buf = fs.readFileSync(zipPath);
    const hasZipSig = buf.length >= 22 && buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04;
    assert(hasZipSig, `docs/downloads/${bundle.filename} does not have a valid ZIP signature`);
  }
}

const llmsTxt = readText('docs/llms.txt');
if (llmsTxt) {
  assert(llmsTxt.includes('# Timebox'), 'docs/llms.txt missing # Timebox heading');
  assert(llmsTxt.includes('/mcp') && llmsTxt.includes('/openapi.json'), 'docs/llms.txt missing MCP/OpenAPI details');
}

assert(fs.existsSync(path.join(repoRoot, 'docs/.nojekyll')), 'Missing docs/.nojekyll');

// 3. Validate docs/og-image.png (valid PNG & exact 1280x640)
const ogPath = path.join(repoRoot, 'docs/og-image.png');
if (!fs.existsSync(ogPath)) {
  errors.push('Missing docs/og-image.png');
} else {
  const buf = fs.readFileSync(ogPath);
  const pngSig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const isPng = buf.length >= 24 && buf.subarray(0, 8).equals(pngSig);
  assert(isPng, 'docs/og-image.png does not have a valid PNG signature');
  if (isPng) {
    const width = buf.readUInt32BE(16);
    const height = buf.readUInt32BE(20);
    assert(width === 1280 && height === 640, `docs/og-image.png must be 1280x640, got ${width}x${height}`);
  }
}

if (errors.length > 0) {
  console.error(`Repository validation failed with ${errors.length} error(s):`);
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log('Repository validation passed: skill pack, SEO/GEO/AEO assets, and 1280x640 OG PNG verified.');
