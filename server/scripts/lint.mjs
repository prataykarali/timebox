#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverRoot = path.resolve(__dirname, '..');
const targetDirs = [path.join(serverRoot, 'src'), path.join(serverRoot, 'test')];

const errors = [];

function collectFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(full));
    } else if (entry.isFile() && /\.(ts|mjs|js)$/.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

for (const dir of targetDirs) {
  if (!fs.existsSync(dir)) continue;
  for (const file of collectFiles(dir)) {
    const rel = path.relative(serverRoot, file);
    const content = fs.readFileSync(file, 'utf8');
    const lines = content.split('\n');

    if (content.length > 0 && !content.endsWith('\n')) {
      errors.push(`${rel}: missing trailing newline at EOF`);
    }

    lines.forEach((line, idx) => {
      const lineNo = idx + 1;
      if (/\t/.test(line)) {
        errors.push(`${rel}:${lineNo}: tab indentation found (use spaces)`);
      }
      if (/[ \t]+$/.test(line)) {
        errors.push(`${rel}:${lineNo}: trailing whitespace`);
      }
      if (/\bdebugger\b/.test(line)) {
        errors.push(`${rel}:${lineNo}: unexpected debugger statement`);
      }
      if (rel.startsWith('src/') && /\bconsole\.log\s*\(/.test(line)) {
        errors.push(`${rel}:${lineNo}: unexpected console.log in production source`);
      }
      if (rel.startsWith('src/') && /(?::\s*any\b|\bas\s+any\b)/.test(line)) {
        errors.push(`${rel}:${lineNo}: avoid explicit 'any' type in production source`);
      }
    });
  }
}

if (errors.length > 0) {
  console.error(`Lint failed with ${errors.length} issue(s):`);
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log('Lint passed: all server source and test files are clean.');
