#!/usr/bin/env node
// Configurable Claude Code status line.
// Settings live in statusline.config.json next to this file (see the README):
//   style:    "icons" (emoji labels) or "minimal" (plain text)
//   segments: which pieces to show, in order:
//             model, folder, git, outputStyle, context, duration, cost, lines
// Reads the JSON Claude Code sends on stdin. Never throws: a broken status
// line must not get in the way, so every lookup is optional.

'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const C = { dim: '\x1b[2m', reset: '\x1b[0m', green: '\x1b[32m', yellow: '\x1b[33m', red: '\x1b[31m', cyan: '\x1b[36m', magenta: '\x1b[35m' };
const paint = (color, text) => `${C[color]}${text}${C.reset}`;

const DEFAULTS = {
  style: 'icons',
  segments: ['model', 'folder', 'git', 'context'],
  context: { showBar: true, showTokens: true, barWidth: 10, warnAt: 50, dangerAt: 80 },
  git: { showDirty: true },
};

const STYLES = {
  icons:   { sep: ' │ ', model: '🤖 ', folder: '📁 ', git: '⎇ ', outputStyle: '🎨 ', context: '🧠 ', duration: '⏱ ', cost: '💲', lines: '✏️ ' },
  minimal: { sep: ' · ', model: '', folder: '', git: '', outputStyle: 'style:', context: 'ctx ', duration: '', cost: '$', lines: '' },
};

function loadConfig() {
  try {
    const raw = fs.readFileSync(path.join(__dirname, 'statusline.config.json'), 'utf8').replace(/^﻿/, '');
    const user = JSON.parse(raw);
    return {
      ...DEFAULTS,
      ...user,
      context: { ...DEFAULTS.context, ...(user.context || {}) },
      git: { ...DEFAULTS.git, ...(user.git || {}) },
    };
  } catch { return DEFAULTS; }
}

function readStdin() {
  try { return JSON.parse(fs.readFileSync(0, 'utf8') || '{}'); } catch { return {}; }
}

function git(dir, args) {
  try {
    return execFileSync('git', args, {
      cwd: dir, encoding: 'utf8', timeout: 800, windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch { return null; } // not a repo, git missing or slow
}

// Asks git, so a worktree (where .git is a file) shows its own branch, not the main checkout's.
function gitInfo(dir, showDirty) {
  const branch = git(dir, ['symbolic-ref', '--short', '-q', 'HEAD']) || git(dir, ['rev-parse', '--short', 'HEAD']);
  if (!branch) return null;
  const status = showDirty ? git(dir, ['status', '--porcelain', '--untracked-files=no']) : '';
  return { branch, dirty: Boolean(status) };
}

// Context in use = the prompt size of the latest assistant turn in the transcript.
function contextTokens(transcript) {
  if (!transcript) return null;
  try {
    const size = fs.statSync(transcript).size;
    const len = Math.min(size, 512 * 1024);
    const fd = fs.openSync(transcript, 'r');
    const buf = Buffer.alloc(len);
    fs.readSync(fd, buf, 0, len, size - len);
    fs.closeSync(fd);
    const lines = buf.toString('utf8').split('\n');
    for (let i = lines.length - 1; i >= 0; i--) {
      if (!lines[i].includes('"usage"')) continue;
      let entry;
      try { entry = JSON.parse(lines[i]); } catch { continue; }
      const u = entry && entry.message && entry.message.usage;
      if (!u || entry.isSidechain) continue;
      return (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0);
    }
  } catch { /* no transcript yet */ }
  return null;
}

const k = (n) => (n >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : n >= 1000 ? `${Math.round(n / 1000)}k` : String(n));

function duration(ms) {
  const mins = Math.floor(ms / 60000);
  if (mins < 1) return `${Math.max(1, Math.round(ms / 1000))}s`;
  if (mins < 60) return `${mins}m`;
  return `${Math.floor(mins / 60)}h${String(mins % 60).padStart(2, '0')}m`;
}

const cfg = loadConfig();
const S = STYLES[cfg.style] || STYLES.icons;
const input = readStdin();
const dir = (input.workspace && input.workspace.current_dir) || input.cwd || process.cwd();
const cost = input.cost || {};

const render = {
  model() {
    const m = input.model && (input.model.display_name || input.model.id);
    return m ? paint('cyan', S.model + m) : null;
  },
  folder() {
    return S.folder + path.basename(dir);
  },
  git() {
    const g = gitInfo(dir, cfg.git.showDirty);
    if (!g) return null;
    return paint('magenta', S.git + g.branch + (g.dirty ? '*' : ''));
  },
  outputStyle() {
    const name = input.output_style && input.output_style.name;
    return name && name.toLowerCase() !== 'default' ? S.outputStyle + name : null;
  },
  context() {
    // Claude Code sends the live total (0 before the first reply and after /compact); only an older
    // version without it makes us read the transcript.
    const sent = input.context_window && input.context_window.total_input_tokens;
    const used = typeof sent === 'number' ? sent || null : contextTokens(input.transcript_path);
    if (used === null) return null;
    const modelId = (input.model && input.model.id) || '';
    // Use the window Claude Code reports when it sends one; else 1M for "[1m]"
    // models or any session already past 200k, and 200k otherwise.
    const reported = input.context_window && (input.context_window.context_window_size || input.context_window.size);
    const limit = Number(reported) > 0 ? Number(reported)
      : (/\[1m\]/i.test(modelId) || used > 200000) ? 1000000 : 200000;
    const pct = Math.min(100, Math.round((used / limit) * 100));
    const color = pct >= cfg.context.dangerAt ? 'red' : pct >= cfg.context.warnAt ? 'yellow' : 'green';
    const parts = [];
    if (cfg.context.showBar) {
      const w = Math.max(1, cfg.context.barWidth | 0);
      const filled = Math.round((pct / 100) * w);
      parts.push('▓'.repeat(filled) + '░'.repeat(w - filled));
    }
    if (cfg.context.showTokens) parts.push(`${k(used)}/${k(limit)}`);
    parts.push(`${pct}%`);
    return S.context + paint(color, parts.join(' '));
  },
  duration() {
    return cost.total_duration_ms ? S.duration + duration(cost.total_duration_ms) : null;
  },
  cost() {
    return typeof cost.total_cost_usd === 'number' ? S.cost + cost.total_cost_usd.toFixed(2) : null;
  },
  lines() {
    const add = cost.total_lines_added || 0, del = cost.total_lines_removed || 0;
    if (!add && !del) return null;
    return S.lines + paint('green', `+${add}`) + ' ' + paint('red', `-${del}`);
  },
};

const out = [];
for (const name of cfg.segments) {
  if (!render[name]) continue;
  try {
    const text = render[name]();
    if (text) out.push(text);
  } catch { /* one bad segment never hides the rest */ }
}
process.stdout.write(out.join(paint('dim', S.sep)));
