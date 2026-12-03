// Helpers shared by apply-config.js, apply-mcp.js, retire.js and uninstall.js.
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const KEEP_BACKUPS = 5;

// Copies p to p.bak-<time>, then keeps only the newest KEEP_BACKUPS copies of it.
function backup(p, dry) {
  if (dry || !fs.existsSync(p)) return;
  const base = `${p}.bak-${new Date().toISOString().replace(/[:.]/g, '-')}`;
  let to = base;
  for (let n = 2; fs.existsSync(to); n++) to = `${base}-${n}`; // two copies in the same millisecond
  fs.copyFileSync(p, to);
  const dir = path.dirname(p);
  const prefix = `${path.basename(p)}.bak-`;
  fs.readdirSync(dir)
    .filter((f) => f.startsWith(prefix))
    .map((f) => ({ f, t: fs.statSync(path.join(dir, f)).mtimeMs }))
    .sort((a, b) => b.t - a.t || (a.f < b.f ? 1 : -1))
    .slice(KEEP_BACKUPS)
    .forEach(({ f }) => fs.unlinkSync(path.join(dir, f)));
}

// Runs a CLI and returns its stdout, or null when it fails or is missing.
// Windows: through cmd.exe with every word quoted, so npm's claude.cmd / rtk.cmd shims are found too.
// shortcut: cmd still expands %VAR% inside quotes; fine for plugin ids and flags, upgrade if args ever come from users.
const winQuote = (a) => (/^[\w@+=:,./\\-]+$/.test(a) ? a : `"${String(a).replace(/"/g, '""')}"`);
function sh(cmd, args, quiet) {
  const win = process.platform === 'win32';
  try {
    const line = [cmd, ...args].map(winQuote).join(' ');
    return execFileSync(win ? process.env.ComSpec || 'cmd.exe' : cmd, win ? ['/d', '/s', '/c', `"${line}"`] : args, {
      encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, windowsVerbatimArguments: win,
    });
  } catch (e) {
    if (!quiet) console.error(`  ${path.basename(cmd)} ${args.join(' ')} failed: ${(e.stderr || e.message || '').trim().split('\n').pop()}`);
    return null;
  }
}

// File text without a leading BOM.
const read = (p) => fs.readFileSync(p, 'utf8').replace(/^﻿/, '');
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
// A logger that tags its lines in a dry run.
const logger = (dry) => (msg) => console.log((dry ? '[dry-run] ' : '') + msg);
// The CLAUDE.md block claude-setup owns.
const BLOCK_START = '<!-- claude-setup:start -->';
const BLOCK_END = '<!-- claude-setup:end -->';

module.exports = { backup, sh, read, isObj, logger, BLOCK_START, BLOCK_END, KEEP_BACKUPS };
