#!/usr/bin/env node
/**
 * Anchor v0.29 → v0.30 Cargo.toml version bumper.
 *
 * Walks all Cargo.toml files in the target directory and upgrades
 * anchor-lang, anchor-spl, anchor-client from 0.29.x → 0.30.0.
 *
 * Run via: node scripts/cargo-update.js [targetDir]
 * The codemod workflow engine sets CODEMOD_TARGET_DIR automatically.
 */

const fs = require('fs');
const path = require('path');

const targetDir = process.env.CODEMOD_TARGET_DIR || process.argv[2] || process.cwd();
const ANCHOR_CRATES = ['anchor-lang', 'anchor-spl', 'anchor-client', 'anchor-attribute-account'];
const V29_PATTERN = /"0\.29(?:\.[0-9A-Za-z.+-]+)?"/g;

function findCargoTomls(dir) {
  const results = [];
  try {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory() && !entry.name.startsWith('.') && entry.name !== 'node_modules' && entry.name !== 'target') {
        results.push(...findCargoTomls(fullPath));
      } else if (entry.isFile() && entry.name === 'Cargo.toml') {
        results.push(fullPath);
      }
    }
  } catch (_) {}
  return results;
}

let totalChanged = 0;

for (const filePath of findCargoTomls(targetDir)) {
  let content = fs.readFileSync(filePath, 'utf8');
  let changed = false;

  for (const crate of ANCHOR_CRATES) {
    // Match lines referencing this crate with a 0.29.x version
    // Handles:
    //   anchor-lang = "0.29.0"
    //   anchor-lang = { version = "0.29.0", features = [...] }
    const lineRegex = new RegExp(
      `(^[ \\t]*${crate.replace(/-/g, '[\\-]')}[ \\t]*=[ \\t]*.*)("0\\.29[^"]*")`,
      'gm'
    );
    const newContent = content.replace(lineRegex, (match, prefix, ver) => {
      return prefix + '"0.30.0"';
    });
    if (newContent !== content) {
      content = newContent;
      changed = true;
    }
  }

  if (changed) {
    fs.writeFileSync(filePath, content, 'utf8');
    console.log(`Updated: ${path.relative(targetDir, filePath)}`);
    totalChanged++;
  }
}

console.log(`\nCargo.toml update complete. ${totalChanged} file(s) modified.`);
