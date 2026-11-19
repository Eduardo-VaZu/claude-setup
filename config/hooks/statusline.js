#!/usr/bin/env node
// Claude Code status line: model · folder (git branch) · context used.
// Reads the JSON Claude Code sends on stdin. Never throws: a broken status
// line must not get in the way, so every lookup is optional.

'use strict';
const fs = require('fs');
const path = require('path');

const DIM = '\x1b[2m', RESET = '\x1b[0m';
const GREEN = '\x1b[32m', YELLOW = '\x1b[33m', RED = '\x1b[31m';

function readStdin() {
  try { return JSON.parse(fs.readFileSync(0, 'utf8') || '{}'); } catch { return {}; }
}

function gitBranch(dir) {
  let cur = dir;
  for (let i = 0; i < 25 && cur; i++) {
    const head = path.join(cur, '.git', 'HEAD');
    try {
      const text = fs.readFileSync(head, 'utf8').trim();
      const m = /^ref: refs\/heads\/(.+)$/.exec(text);
      return m ? m[1] : text.slice(0, 7);
    } catch { /* keep walking up */ }
    const parent = path.dirname(cur);
    if (parent === cur) break;
    cur = parent;
  }
  return null;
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

const k = (n) => (n >= 1000 ? `${Math.round(n / 1000)}k` : String(n));

const input = readStdin();
const model = (input.model && (input.model.display_name || input.model.id)) || 'Claude';
const modelId = (input.model && input.model.id) || '';
const dir = (input.workspace && input.workspace.current_dir) || input.cwd || process.cwd();
const parts = [model];

const branch = gitBranch(dir);
parts.push(path.basename(dir) + (branch ? ` (${branch})` : ''));

const used = contextTokens(input.transcript_path);
if (used !== null) {
  const limit = /\[1m\]/i.test(modelId) ? 1000000 : 200000;
  const pct = Math.round((used / limit) * 100);
  const color = pct >= 80 ? RED : pct >= 50 ? YELLOW : GREEN;
  parts.push(`${color}ctx ${k(used)}/${k(limit)} ${pct}%${RESET}`);
}

process.stdout.write(parts.join(`${DIM} · ${RESET}`));
