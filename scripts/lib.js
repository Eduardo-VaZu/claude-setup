// Helpers shared by apply-config.js, retire.js and uninstall.js.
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
// Windows: through the shell, so npm's claude.cmd / rtk.cmd shims are found too.
// shortcut: args are joined unquoted on Windows, fine for plugin ids and flags only.
function sh(cmd, args, quiet) {
  const win = process.platform === 'win32';
  try {
    return execFileSync(win ? `"${cmd}"` : cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], shell: win, windowsHide: true });
  } catch (e) {
    if (!quiet) console.error(`  ${path.basename(cmd)} ${args.join(' ')} failed: ${(e.stderr || e.message || '').trim().split('\n').pop()}`);
    return null;
  }
}

module.exports = { backup, sh, KEEP_BACKUPS };
