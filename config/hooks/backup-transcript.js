#!/usr/bin/env node
// PreCompact hook: back up the full conversation before Claude Code summarizes it.
//   ~/.claude/backups/<date>_<time>_<folder>_<auto|manual>.jsonl  (raw transcript)
//   ~/.claude/backups/<same name>.md                              (readable: prompts and replies)
// Env: BACKUP_KEEP (default 20, 0 disables), BACKUP_MARKDOWN=0 skips the .md.
// Always exits 0 and prints nothing.

'use strict';
const fs = require('fs');
const path = require('path');
const L = require('./lib');

const KEEP = Number(process.env.BACKUP_KEEP || 20);

function markdown(entries, title) {
  const out = [`# ${title}`, ''];
  for (const e of entries) {
    if (L.isUserPrompt(e)) out.push(`**You:** ${L.textOf(e.message.content).trim()}`, '');
    else {
      const text = L.assistantText(e);
      if (text) out.push(`**Claude:** ${text}`, '');
    }
  }
  return out.join('\n');
}

function prune(dir) {
  const raws = fs.readdirSync(dir).filter((f) => f.endsWith('.jsonl')).sort(); // names start with the date
  for (const f of raws.slice(0, Math.max(0, raws.length - KEEP))) {
    for (const p of [f, f.replace(/\.jsonl$/, '.md')]) {
      try { fs.unlinkSync(path.join(dir, p)); } catch { /* already gone */ }
    }
  }
}

try {
  const input = L.readStdin();
  if (KEEP > 0 && input.transcript_path && fs.existsSync(input.transcript_path)) {
    const dir = path.join(L.claudeDir(), 'backups');
    fs.mkdirSync(dir, { recursive: true });
    const now = new Date();
    const folder = L.safeName(path.basename(input.cwd || process.cwd()));
    const trigger = input.trigger === 'manual' ? 'manual' : 'auto';
    const stamp = `${L.localDate(now)}_${L.pad(now.getHours())}${L.pad(now.getMinutes())}${L.pad(now.getSeconds())}`;
    const base = path.join(dir, `${stamp}_${folder}_${trigger}`);

    fs.copyFileSync(input.transcript_path, `${base}.jsonl`);
    if (L.enabled('BACKUP_MARKDOWN')) {
      const title = `${folder} · ${L.localDate(now)} ${L.localTime(now)} (${trigger})`;
      fs.writeFileSync(`${base}.md`, markdown(L.readJsonl(input.transcript_path), title), 'utf8');
    }
    prune(dir);
  }
} catch { /* a failed backup must never block compaction */ }
process.exit(0);
