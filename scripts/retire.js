#!/usr/bin/env node
// Removes what retired.json lists from this machine, so a re-install leaves no stale pieces:
// retired plugins (then their leftover dependencies), marketplaces nothing in plugins.txt
// still uses, copied files, and env keys in settings.json (backup first).
// Usage: node scripts/retire.js [--dry-run]   (env CLAUDE: path to the claude CLI)

'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const lib = require('./lib');
const { read } = lib;

const DRY = process.argv.includes('--dry-run');
const REPO = path.resolve(__dirname, '..');
const DEST = process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');
const CLAUDE = process.env.CLAUDE || 'claude';
const RETIRED = JSON.parse(read(path.join(REPO, 'retired.json')));
const log = lib.logger(DRY);

const sh = (args, quiet) => lib.sh(CLAUDE, args, quiet);

function act(label, args) {
  log(label);
  if (!DRY) sh(args);
}

function plugins() {
  const installed = JSON.parse(sh(['plugin', 'list', '--json'], true) || 'null');
  if (!installed) { log(`retired plugins: \`${CLAUDE}\` not found, skipped`); return; }
  const gone = installed.filter((p) => p.scope === 'user' && RETIRED.plugins.includes(p.id));
  for (const p of gone) act(`retired plugin: uninstall ${p.id}`, ['plugin', 'uninstall', p.id]);
  if (gone.length) act('retired plugin: prune leftover dependencies', ['plugin', 'prune']);

  const used = new Set(read(path.join(REPO, 'plugins.txt')).split('\n')
    .map((l) => l.trim()).filter((l) => l && !l.startsWith('#'))
    .map((l) => (l.split(/\s+/)[1] || '').split('@')[1]));
  const markets = JSON.parse(sh(['plugin', 'marketplace', 'list', '--json'], true) || '[]');
  for (const m of markets) {
    if (RETIRED.marketplaces.includes(m.name) && !used.has(m.name)) act(`retired marketplace: remove ${m.name}`, ['plugin', 'marketplace', 'remove', m.name]);
  }
}

function files() {
  for (const rel of RETIRED.files) {
    const p = path.join(DEST, rel);
    if (!fs.existsSync(p)) continue;
    if (!DRY) fs.unlinkSync(p);
    log(`retired file: ${rel} removed`);
  }
}

function env() {
  const dest = path.join(DEST, 'settings.json');
  if (!fs.existsSync(dest)) return;
  let s;
  try { s = JSON.parse(read(dest) || '{}'); } catch { return; } // apply-config already reported it
  const keys = RETIRED.env.filter((k) => s.env && k in s.env);
  const rules = ['allow', 'deny'].flatMap((kind) => ((s.permissions || {})[kind] || []).filter((r) => (RETIRED.permissions || []).includes(r)).map((r) => [kind, r]));
  if (!keys.length && !rules.length) return;
  for (const k of keys) delete s.env[k];
  for (const [kind, r] of rules) s.permissions[kind] = s.permissions[kind].filter((x) => x !== r);
  if (!DRY) {
    lib.backup(dest);
    fs.writeFileSync(dest, JSON.stringify(s, null, 2) + '\n', 'utf8');
  }
  if (keys.length) log(`retired env: ${keys.join(', ')} removed from settings.json`);
  if (rules.length) log(`retired permissions: ${rules.map(([, r]) => r).join(', ')} removed from settings.json`);
}

plugins();
files();
env();
