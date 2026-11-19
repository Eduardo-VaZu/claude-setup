#!/usr/bin/env node
// SessionEnd hook: append one row per session to ~/.claude/logs/<YYYY-MM>.md
//   | Date | Time | Folder | Duration | Turns | Edits | Topic |
// Sessions with no prompt are skipped. Nothing leaves the machine.
// Env: SESSION_LOG=0 disables it, SESSION_LOG_TOPIC=0 leaves the topic out.

'use strict';
const fs = require('fs');
const path = require('path');
const L = require('./lib');

const EDIT_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit']);
const HEADER = '| Date | Time | Folder | Duration | Turns | Edits | Topic |\n|---|---|---|---|---|---|---|\n';

const cell = (s) => String(s).replace(/\|/g, '/').replace(/\s+/g, ' ').trim();

function duration(ms) {
  const mins = Math.round(ms / 60000);
  if (mins < 1) return '<1 min';
  if (mins < 60) return `${mins} min`;
  return `${Math.floor(mins / 60)} h ${L.pad(mins % 60)} min`;
}

try {
  const input = L.readStdin();
  if (L.enabled('SESSION_LOG') && input.transcript_path) {
    const entries = L.readJsonl(input.transcript_path);
    const prompts = entries.filter(L.isUserPrompt);
    if (prompts.length) {
      const times = entries.map((e) => Date.parse(e.timestamp)).filter((t) => !Number.isNaN(t));
      const start = new Date(times.length ? times.reduce((a, b) => Math.min(a, b)) : Date.now());
      const end = times.length ? times.reduce((a, b) => Math.max(a, b)) : Date.now();
      const edits = entries.reduce((n, e) => n + L.toolUses(e).filter((t) => EDIT_TOOLS.has(t.name)).length, 0);
      let topic = '';
      if (L.enabled('SESSION_LOG_TOPIC')) {
        topic = cell(L.promptText(prompts[0]));
        if (topic.length > 60) topic = topic.slice(0, 57) + '...';
      }
      const row = [
        L.localDate(start), L.localTime(start), cell(path.basename(input.cwd || process.cwd())),
        duration(end - start.getTime()), prompts.length, edits, topic,
      ];
      const dir = path.join(L.claudeDir(), 'logs');
      fs.mkdirSync(dir, { recursive: true });
      const file = path.join(dir, `${L.localDate(start).slice(0, 7)}.md`);
      // A resumed session ends again with the whole transcript: replace its row, keyed by session id.
      const tag = input.session_id ? ` <!-- ${L.safeName(input.session_id)} -->` : '';
      const line = `| ${row.join(' | ')} |${tag}`;
      const lines = (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : HEADER).split('\n');
      const at = tag ? lines.findIndex((l) => l.endsWith(tag)) : -1;
      if (at === -1) lines.splice(lines.length - 1, 0, line); // before the trailing empty line
      else lines[at] = line;
      fs.writeFileSync(file, lines.join('\n'), 'utf8');
    }
  }
} catch { /* logging must never get in the way of closing a session */ }
process.exit(0);
