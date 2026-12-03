#!/usr/bin/env node
// Installs the plugins listed in plugins.txt, on Windows, macOS and Linux:
// adds (or refreshes) each marketplace, then installs each plugin that is not installed yet.
// Usage: node scripts/apply-plugins.js [--dry-run]   (env CLAUDE: path to the claude CLI)
// Exit code 1 when a marketplace or plugin failed.

'use strict';
const path = require('path');
const lib = require('./lib');

const DRY = process.argv.includes('--dry-run');
const REPO = path.resolve(__dirname, '..');
const CLAUDE = process.env.CLAUDE || 'claude';
const log = lib.logger(DRY);

// [{ source, plugin, market }] from plugins.txt. A "./" source is this repo's own
// marketplace (the plugins/ folder), by absolute path.
function entries(text = lib.read(path.join(REPO, 'plugins.txt'))) {
  return text.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#')).map((l) => {
    const [source, plugin] = l.split(/\s+/);
    return {
      source: source.startsWith('./') ? path.resolve(REPO, source) : source,
      plugin,
      market: plugin.split('@')[1],
    };
  });
}

const json = (args) => JSON.parse(lib.sh(CLAUDE, args, true) || '[]');

function apply() {
  if (!DRY && lib.sh(CLAUDE, ['--version'], true) === null) {
    console.error(`plugins: \`${CLAUDE}\` not found, skipped (open a new terminal and run again)`);
    process.exitCode = 1;
    return;
  }
  const known = new Set(json(['plugin', 'marketplace', 'list', '--json']).map((m) => m.name));
  const installed = new Set(json(['plugin', 'list', '--json']).map((p) => p.id));
  const done = new Set();
  const run = (label, args) => {
    log(label);
    if (!DRY && lib.sh(CLAUDE, args) === null) { process.exitCode = 1; return false; }
    return true;
  };
  for (const { source, plugin, market } of entries()) {
    if (!done.has(market)) {
      done.add(market);
      // A known marketplace is refreshed, so plugins added to it since the last install are found.
      if (known.has(market)) run(`marketplace update ${market}`, ['plugin', 'marketplace', 'update', market]);
      else run(`marketplace add ${source}`, ['plugin', 'marketplace', 'add', source]);
    }
    if (installed.has(plugin)) log(`${plugin}: already installed`);
    else if (run(`plugin install ${plugin}`, ['plugin', 'install', plugin])) log(`${plugin}: ${DRY ? 'would install' : 'installed'}`);
    else log(`${plugin}: FAILED`);
  }
}

module.exports = { entries };
if (require.main === module) apply();
