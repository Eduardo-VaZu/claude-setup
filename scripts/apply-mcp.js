#!/usr/bin/env node
// Installs the MCP servers in mcp-servers.json at user scope, on Windows, macOS and Linux.
// Each one is removed and added again, so a changed URL, version or flag reaches ~/.claude.json.
// Usage: node scripts/apply-mcp.js [--dry-run]   (env CLAUDE: path to the claude CLI)

'use strict';
const fs = require('fs');
const path = require('path');
const lib = require('./lib');

const DRY = process.argv.includes('--dry-run');
const CLAUDE = process.env.CLAUDE || 'claude';
const LIST = path.join(path.resolve(__dirname, '..'), 'mcp-servers.json');

const log = (msg) => console.log((DRY ? '[dry-run] ' : '') + msg);

// Server names from mcp-servers.json, "_comment" and other "_" keys left out.
function servers() {
  const all = JSON.parse(fs.readFileSync(LIST, 'utf8'));
  return Object.entries(all).filter(([name]) => !name.startsWith('_'));
}

// `claude mcp add` arguments for one server. Windows runs npx through cmd /c, or it fails to start.
function addArgs(name, s) {
  if (s.url) return ['mcp', 'add', '--scope', 'user', '--transport', s.type || 'http', name, s.url];
  const cmd = process.platform === 'win32' && s.command === 'npx' ? ['cmd', '/c', 'npx'] : [s.command];
  return ['mcp', 'add', '--scope', 'user', name, '--', ...cmd, ...(s.args || [])];
}

function apply() {
  if (!DRY && lib.sh(CLAUDE, ['--version'], true) === null) {
    console.error(`mcp: \`${CLAUDE}\` not found, skipped (open a new terminal and run again)`);
    process.exitCode = 1;
    return;
  }
  for (const [name, s] of servers()) {
    log(`mcp: ${name}`);
    if (DRY) continue;
    lib.sh(CLAUDE, ['mcp', 'remove', '--scope', 'user', name], true); // absent on a first install
    if (lib.sh(CLAUDE, addArgs(name, s)) === null) process.exitCode = 1;
  }
}

module.exports = { servers, addArgs };
if (require.main === module) apply();
