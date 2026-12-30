#!/usr/bin/env node
/**
 * Zero-dependency Firefox Add-ons (AMO) Manifest V3 packager.
 *
 * Transforms `extension/manifest.json` into a Firefox / Zen Browser / LibreWolf
 * compatible MV3 package without modifying the Chrome/Edge source manifest:
 *   - Adds `browser_specific_settings.gecko` (id, strict_min_version, data_collection_permissions)
 *   - Strips Chrome-only `sidePanel` permission and `side_panel` key
 *   - Adds `sidebar_action` pointing to `src/sidepanel.html`
 *   - Includes `background.scripts` alongside `background.service_worker` (type: module)
 *   - Outputs unpacked files to `extension/dist/firefox/` and deterministic ZIP to `extension/dist/timebox-firefox.zip`
 *
 * Usage:
 *   node scripts/build-firefox.mjs [--zip-out <path>]
 */

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_EXTENSION_DIR = path.resolve(__dirname, '..');

export const FIREFOX_GECKO_SETTINGS = Object.freeze({
  id: 'timebox@prataykarali.github.io',
  strict_min_version: '121.0',
  data_collection_permissions: {
    required: ['none'],
  },
});

const FIXED_DOS_TIME = 0x0000;
const FIXED_DOS_DATE = ((2026 - 1980) << 9) | (1 << 5) | 1;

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

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0x0800, 6);
    localHeader.writeUInt16LE(method, 8);
    localHeader.writeUInt16LE(FIXED_DOS_TIME, 10);
    localHeader.writeUInt16LE(FIXED_DOS_DATE, 12);
    localHeader.writeUInt32LE(checksum, 14);
    localHeader.writeUInt32LE(payload.length, 18);
    localHeader.writeUInt32LE(uncompressed.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, payload);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x0800, 8);
    centralHeader.writeUInt16LE(method, 10);
    centralHeader.writeUInt16LE(FIXED_DOS_TIME, 12);
    centralHeader.writeUInt16LE(FIXED_DOS_DATE, 14);
    centralHeader.writeUInt32LE(checksum, 16);
    centralHeader.writeUInt32LE(payload.length, 20);
    centralHeader.writeUInt32LE(uncompressed.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + payload.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(sorted.length, 8);
  eocd.writeUInt16LE(sorted.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

/**
 * Pure transformation from the Chrome/Edge MV3 manifest to a Firefox MV3 manifest.
 * Does not mutate the input object.
 *
 * @param {Record<string, any>} chromeManifest
 * @returns {Record<string, any>}
 */
export function transformManifestForFirefox(chromeManifest) {
  const firefoxManifest = structuredClone(chromeManifest);

  // 1. Add Firefox AMO Gecko metadata
  firefoxManifest.browser_specific_settings = {
    ...(firefoxManifest.browser_specific_settings || {}),
    gecko: {
      id: FIREFOX_GECKO_SETTINGS.id,
      strict_min_version: FIREFOX_GECKO_SETTINGS.strict_min_version,
      data_collection_permissions: {
        required: [...FIREFOX_GECKO_SETTINGS.data_collection_permissions.required],
      },
      ...(firefoxManifest.browser_specific_settings?.gecko || {}),
    },
  };

  // 2. Strip Chrome-only `sidePanel` permission
  if (Array.isArray(firefoxManifest.permissions)) {
    firefoxManifest.permissions = firefoxManifest.permissions.filter((perm) => perm !== 'sidePanel');
  }

  // 3. Replace Chrome-only `side_panel` with Firefox `sidebar_action`
  const defaultPanel = firefoxManifest.side_panel?.default_path || 'src/sidepanel.html';
  delete firefoxManifest.side_panel;

  const sidebarIcons = firefoxManifest.icons
    ? { ...firefoxManifest.icons }
    : {
        16: 'icons/icon-16.png',
        32: 'icons/icon-32.png',
        48: 'icons/icon-48.png',
        128: 'icons/icon-128.png',
      };

  firefoxManifest.sidebar_action = {
    default_panel: defaultPanel,
    default_title: 'Timebox Control Center',
    default_icon: sidebarIcons,
  };

  // 4. Add `background.scripts` alongside `service_worker` for Firefox MV3 event page support
  const serviceWorker = firefoxManifest.background?.service_worker || 'src/background.js';
  firefoxManifest.background = {
    ...(firefoxManifest.background || {}),
    service_worker: serviceWorker,
    scripts: [serviceWorker],
    type: firefoxManifest.background?.type || 'module',
  };

  return firefoxManifest;
}

function collectDirectoryFiles(baseDir, currentDir = baseDir, acc = []) {
  for (const entry of fs.readdirSync(currentDir, { withFileTypes: true })) {
    if (entry.name === '.DS_Store') continue;
    const fullPath = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      collectDirectoryFiles(baseDir, fullPath, acc);
    } else if (entry.isFile()) {
      acc.push({
        archivePath: path.relative(baseDir, fullPath).replace(/\\/g, '/'),
        data: fs.readFileSync(fullPath),
      });
    }
  }
  return acc;
}

function copyDirRecursive(srcDir, destDir) {
  fs.mkdirSync(destDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    if (entry.name === '.DS_Store') continue;
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

/**
 * Builds `extension/dist/firefox/` and `timebox-firefox.zip`.
 */
export function buildFirefoxExtension(options = {}) {
  const extensionDir = options.extensionDir || DEFAULT_EXTENSION_DIR;
  const outDir = options.outDir || path.join(extensionDir, 'dist', 'firefox');
  const zipPath = options.zipPath || path.join(extensionDir, 'dist', 'timebox-firefox.zip');

  const sourceManifestPath = path.join(extensionDir, 'manifest.json');
  const chromeManifest = JSON.parse(fs.readFileSync(sourceManifestPath, 'utf8'));
  const firefoxManifest = transformManifestForFirefox(chromeManifest);

  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });

  for (const subDir of ['icons', 'src']) {
    const srcPath = path.join(extensionDir, subDir);
    if (!fs.existsSync(srcPath)) {
      throw new Error(`Missing required extension directory: ${srcPath}`);
    }
    copyDirRecursive(srcPath, path.join(outDir, subDir));
  }

  const outManifestPath = path.join(outDir, 'manifest.json');
  fs.writeFileSync(outManifestPath, `${JSON.stringify(firefoxManifest, null, 2)}\n`, 'utf8');

  const entries = collectDirectoryFiles(outDir);
  const zipBuffer = buildDeterministicZip(entries);
  fs.mkdirSync(path.dirname(zipPath), { recursive: true });
  fs.writeFileSync(zipPath, zipBuffer);

  return {
    outDir,
    zipPath,
    manifest: firefoxManifest,
    fileCount: entries.length,
    zipBytes: zipBuffer.length,
  };
}

function parseCliArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--zip-out' && argv[i + 1]) {
      args.zipPath = path.resolve(argv[i + 1]);
      i += 1;
    } else if (argv[i] === '--out-dir' && argv[i + 1]) {
      args.outDir = path.resolve(argv[i + 1]);
      i += 1;
    }
  }
  return args;
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const result = buildFirefoxExtension(parseCliArgs(process.argv.slice(2)));
  console.log(
    `✅ Built Firefox MV3 package (${result.manifest.version}, ${result.fileCount} files, ${result.zipBytes} bytes):`,
  );
  console.log(`   - Unpacked: ${result.outDir}`);
  console.log(`   - Archive:  ${result.zipPath}`);
}
