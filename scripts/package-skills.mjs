#!/usr/bin/env node
/**
 * Reproducible, zero-dependency deterministic ZIP packager for Timebox Skill Bundles.
 *
 * Generates three static `.zip` archives in `docs/downloads/`:
 *   1. `timebox-skills.zip`           — Core Timer skills (ChatGPT, Claude, Gemini, Presets) + Self-Restart skill
 *   2. `timebox-yt-growth-skill.zip`  — Free YouTube & Social Growth skill + local OAuth/export templates
 *   3. `timebox-all-skills.zip`       — All-in-one bundle combining every skill & preset
 *
 * Usage:
 *   node scripts/package-skills.mjs          # builds/updates docs/downloads/*.zip
 *   node scripts/package-skills.mjs --check  # exits non-zero if any .zip is missing or out of date
 */

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const downloadsDir = path.join(repoRoot, 'docs', 'downloads');

// Fixed DOS timestamp: 2026-01-01 00:00:00 for 100% deterministic ZIP output
const FIXED_DOS_TIME = 0x0000;
const FIXED_DOS_DATE = ((2026 - 1980) << 9) | (1 << 5) | 1;

// Precomputed standard CRC-32 table
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i += 1) {
  let c = i;
  for (let k = 0; k < 8; k += 1) {
    c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[i] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

/**
 * Builds a deterministic standard ZIP archive buffer from `{ archivePath, data }` entries.
 * @param {Array<{ archivePath: string, data: Buffer }>} entries
 * @returns {Buffer}
 */
export function buildDeterministicZip(entries) {
  const sorted = [...entries].sort((a, b) => a.archivePath.localeCompare(b.archivePath));
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entry of sorted) {
    const nameBuf = Buffer.from(entry.archivePath.replace(/\\/g, '/'), 'utf8');
    const uncompressed = entry.data;
    const compressed = zlib.deflateRawSync(uncompressed, { level: 9 });
    const useDeflate = compressed.length < uncompressed.length;
    const payload = useDeflate ? compressed : uncompressed;
    const method = useDeflate ? 8 : 0;
    const checksum = crc32(uncompressed);

    // Local file header (30 bytes + filename)
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0); // signature
    localHeader.writeUInt16LE(20, 4); // version needed (2.0)
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    localHeader.writeUInt16LE(method, 8);
    localHeader.writeUInt16LE(FIXED_DOS_TIME, 10);
    localHeader.writeUInt16LE(FIXED_DOS_DATE, 12);
    localHeader.writeUInt32LE(checksum, 14);
    localHeader.writeUInt32LE(payload.length, 18);
    localHeader.writeUInt32LE(uncompressed.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28); // extra len

    localParts.push(localHeader, nameBuf, payload);

    // Central directory header (46 bytes + filename)
    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0); // signature
    centralHeader.writeUInt16LE(20, 4); // version made by
    centralHeader.writeUInt16LE(20, 6); // version needed
    centralHeader.writeUInt16LE(0x0800, 8); // UTF-8 flag
    centralHeader.writeUInt16LE(method, 10);
    centralHeader.writeUInt16LE(FIXED_DOS_TIME, 12);
    centralHeader.writeUInt16LE(FIXED_DOS_DATE, 14);
    centralHeader.writeUInt32LE(checksum, 16);
    centralHeader.writeUInt32LE(payload.length, 20);
    centralHeader.writeUInt32LE(uncompressed.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30); // extra len
    centralHeader.writeUInt16LE(0, 32); // comment len
    centralHeader.writeUInt16LE(0, 34); // disk start
    centralHeader.writeUInt16LE(0, 36); // internal attrs
    centralHeader.writeUInt32LE(0, 38); // external attrs
    centralHeader.writeUInt32LE(offset, 42); // relative offset

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + payload.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0); // EOCD signature
  eocd.writeUInt16LE(0, 4); // disk number
  eocd.writeUInt16LE(0, 6); // central dir disk
  eocd.writeUInt16LE(sorted.length, 8);
  eocd.writeUInt16LE(sorted.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20); // comment len

  return Buffer.concat([...localParts, centralDir, eocd]);
}

function collectFiles(relPaths) {
  const results = [];
  const seen = new Set();

  function walk(absPath, relPrefix) {
    const stat = fs.statSync(absPath);
    if (stat.isDirectory()) {
      const children = fs.readdirSync(absPath).sort();
      for (const child of children) {
        if (child.startsWith('.') || child === '__pycache__' || child === 'node_modules') continue;
        walk(path.join(absPath, child), `${relPrefix}/${child}`);
      }
      return;
    }
    if (absPath.endsWith('.pyc')) return;
    const normalized = relPrefix.replace(/^\/+/, '');
    if (seen.has(normalized)) return;
    seen.add(normalized);
    // Normalize CRLF -> LF for text files so ZIPs are identical across OSes
    const raw = fs.readFileSync(absPath);
    const data = Buffer.from(raw.toString('utf8').replace(/\r\n/g, '\n'), 'utf8');
    results.push({ archivePath: normalized, data });
  }

  for (const rel of relPaths) {
    const abs = path.join(repoRoot, rel);
    if (!fs.existsSync(abs)) {
      throw new Error(`Missing source path for skill bundle: ${rel}`);
    }
    const archiveRel = rel.replace(/^skills\//, '');
    walk(abs, archiveRel);
  }
  return results;
}

export const SKILL_BUNDLES = [
  {
    filename: 'timebox-skills.zip',
    sources: [
      'skills/README.md',
      'skills/chatgpt/INSTRUCTIONS.md',
      'skills/claude/SKILL.md',
      'skills/gemini/INSTRUCTIONS.md',
      'skills/timebox-self-restart/SKILL.md',
      'skills/presets',
    ],
  },
  {
    filename: 'timebox-yt-growth-skill.zip',
    sources: [
      'skills/yt-growth',
    ],
  },
  {
    filename: 'timebox-all-skills.zip',
    sources: [
      'skills/README.md',
      'skills/chatgpt/INSTRUCTIONS.md',
      'skills/claude/SKILL.md',
      'skills/gemini/INSTRUCTIONS.md',
      'skills/timebox-self-restart/SKILL.md',
      'skills/yt-growth',
      'skills/presets',
    ],
  },
];

export function packageAllSkills({ checkOnly = false } = {}) {
  if (!checkOnly) {
    fs.mkdirSync(downloadsDir, { recursive: true });
  }

  const mismatched = [];
  const summary = [];

  for (const bundle of SKILL_BUNDLES) {
    const entries = collectFiles(bundle.sources);
    const zipBuffer = buildDeterministicZip(entries);
    const outPath = path.join(downloadsDir, bundle.filename);

    if (checkOnly) {
      if (!fs.existsSync(outPath)) {
        mismatched.push(`Missing bundle: docs/downloads/${bundle.filename}`);
      } else {
        const existing = fs.readFileSync(outPath);
        if (!existing.equals(zipBuffer)) {
          mismatched.push(
            `Out-of-date bundle: docs/downloads/${bundle.filename} (run "node scripts/package-skills.mjs")`,
          );
        }
      }
    } else {
      fs.writeFileSync(outPath, zipBuffer);
    }

    summary.push({
      filename: bundle.filename,
      fileCount: entries.length,
      bytes: zipBuffer.length,
    });
  }

  return { mismatched, summary };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const checkOnly = process.argv.includes('--check');
  const { mismatched, summary } = packageAllSkills({ checkOnly });

  if (checkOnly) {
    if (mismatched.length > 0) {
      console.error('Skill ZIP bundle check failed:');
      for (const msg of mismatched) console.error(`  - ${msg}`);
      process.exit(1);
    }
    console.log(
      `Skill ZIP bundles verified (${summary.map((s) => `${s.filename}: ${s.fileCount} files, ${s.bytes}B`).join(' | ')}).`,
    );
  } else {
    for (const s of summary) {
      console.log(`Built docs/downloads/${s.filename} (${s.fileCount} files, ${s.bytes} bytes)`);
    }
  }
}
