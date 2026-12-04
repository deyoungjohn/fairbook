#!/usr/bin/env node
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const SELF_PATH = 'scripts/secret-scan.mjs';

const FORBIDDEN_FILES = [/^\.env$/, /^\.env\.(?!example$).+/i];

const SECRET_RULES = [
  {
    name: 'Real CoinGecko API key (CG-...)',
    regex: /\bCG-[A-Za-z0-9]{16,}\b/,
  },
  {
    name: 'Hardcoded Helius API key in URL',
    regex: /api-key=[A-Za-z0-9-]{16,}/i,
  },
  {
    name: 'Private key PEM header',
    regex: /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/,
  },
  {
    name: 'Hardcoded Solana 64-byte keypair array',
    regex: /\[\s*(?:\d{1,3}\s*,\s*){63}\d{1,3}\s*\]/,
  },
  {
    name: 'Client-exposed CoinGecko or Helius env var',
    regex: /\bNEXT_PUBLIC_(?:COINGECKO|HELIUS)/,
  },
];

function getTrackedFiles() {
  const output = execSync('git ls-files', { encoding: 'utf8' });
  return output
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

const trackedFiles = getTrackedFiles();
const findings = [];

for (const relPath of trackedFiles) {
  const baseName = path.basename(relPath);
  if (FORBIDDEN_FILES.some((re) => re.test(baseName))) {
    findings.push({ file: relPath, line: 0, rule: 'Tracked .env secret file' });
    continue;
  }

  if (relPath === SELF_PATH || relPath === 'package-lock.json') {
    continue;
  }

  if (!fs.existsSync(relPath)) {
    continue;
  }

  const stat = fs.statSync(relPath);
  if (!stat.isFile() || stat.size > 2 * 1024 * 1024) {
    continue;
  }

  const content = fs.readFileSync(relPath, 'utf8');
  const lines = content.split(/\r?\n/);

  for (let idx = 0; idx < lines.length; idx++) {
    const line = lines[idx];
    for (const rule of SECRET_RULES) {
      if (rule.regex.test(line)) {
        findings.push({
          file: relPath,
          line: idx + 1,
          rule: rule.name,
        });
      }
    }
  }
}

if (findings.length > 0) {
  console.error('SECRET SCAN FAILED:');
  for (const f of findings) {
    console.error(`  - ${f.file}${f.line > 0 ? `:${f.line}` : ''} [${f.rule}]`);
  }
  process.exit(1);
}

console.log(`OK: zero secrets detected across ${trackedFiles.length} tracked files.`);
