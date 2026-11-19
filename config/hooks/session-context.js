#!/usr/bin/env node
// SessionStart hook: give Claude the date, OS and git state in one short block.
// Whatever this prints becomes context for the session (~40-80 tokens).
// Runs on startup, /clear and after compaction (the summary loses the date).
// Env: SESSION_CONTEXT=0 disables it.

'use strict';
const { execFileSync } = require('child_process');
const L = require('./lib');

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const OS_NAMES = { win32: 'Windows', darwin: 'macOS', linux: 'Linux' };

function git(cwd, args) {
  try {
    return execFileSync('git', args, {
      cwd, encoding: 'utf8', timeout: 1500, windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch { return null; }
}

function ago(seconds) {
  const s = Math.max(0, Math.floor(Date.now() / 1000) - seconds);
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return `${Math.round(s / 86400)} days ago`;
}

function gitLine(cwd) {
  const branch = git(cwd, ['rev-parse', '--abbrev-ref', 'HEAD']);
  if (!branch) return null; // not a repo, or git missing
  const status = git(cwd, ['status', '--porcelain']) || '';
  const changed = status ? status.split('\n').length : 0;
  const parts = [`branch ${branch}`, changed ? `${changed} changed file${changed === 1 ? '' : 's'}` : 'clean'];
  const last = git(cwd, ['log', '-1', '--format=%ct%x09%s']);
  if (last) {
    const [ct, subject] = last.split('\t');
    const short = subject.length > 60 ? subject.slice(0, 57) + '...' : subject;
    parts.push(`last commit "${short}" (${ago(Number(ct))})`);
  }
  return `Git: ${parts.join(' · ')}`;
}

try {
  if (L.enabled('SESSION_CONTEXT')) {
    const input = L.readStdin();
    const cwd = input.cwd || process.cwd();
    const now = new Date();
    const lines = [`Date: ${DAYS[now.getDay()]} ${L.localDate(now)} ${L.localTime(now)} · OS: ${OS_NAMES[process.platform] || process.platform}`];
    const g = gitLine(cwd);
    if (g) lines.push(g);
    process.stdout.write(lines.join('\n') + '\n');
  }
} catch { /* no context is better than a broken start */ }
process.exit(0);
