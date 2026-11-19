// Shared helpers for the claude-setup hooks. Plain Node, no dependencies, any OS.
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');

const claudeDir = () => process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');

// "0" turns a feature off; anything else (or unset) keeps the default.
const enabled = (name) => process.env[name] !== '0';

function readStdin() {
  try { return JSON.parse(fs.readFileSync(0, 'utf8') || '{}'); } catch { return {}; }
}

function readJsonl(file) {
  const out = [];
  let text;
  try { text = fs.readFileSync(file, 'utf8'); } catch { return out; }
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    try { out.push(JSON.parse(line)); } catch { /* partial line */ }
  }
  return out;
}

// Text of a message's content, whether it is a string or a list of blocks.
function textOf(content) {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content.filter((b) => b && b.type === 'text' && b.text).map((b) => b.text).join('\n');
}

// A prompt the person typed: not a tool result, not a subagent, not a slash-command wrapper.
// What the person typed, without the blocks the app adds around it
// (<system-reminder>…</system-reminder> and similar tagged sections).
function promptText(entry) {
  const raw = textOf(entry && entry.message && entry.message.content);
  return raw.replace(/<([a-z][\w-]*)[^>]*>[\s\S]*?<\/\1>/gi, '').trim();
}

function isUserPrompt(entry) {
  if (!entry || entry.type !== 'user' || entry.isSidechain || entry.isMeta) return false;
  const content = entry.message && entry.message.content;
  if (Array.isArray(content) && content.some((b) => b && b.type === 'tool_result')) return false;
  const text = promptText(entry);
  return text.length > 0 && !text.startsWith('<');
}

function assistantText(entry) {
  if (!entry || entry.type !== 'assistant' || entry.isSidechain) return '';
  return textOf(entry.message && entry.message.content).trim();
}

function toolUses(entry) {
  const content = entry && entry.type === 'assistant' && !entry.isSidechain && entry.message && entry.message.content;
  return Array.isArray(content) ? content.filter((b) => b && b.type === 'tool_use') : [];
}

const pad = (n) => String(n).padStart(2, '0');
const localDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const localTime = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const safeName = (s) => String(s || 'session').replace(/[^\w.-]+/g, '-').slice(0, 60);

module.exports = { claudeDir, enabled, readStdin, readJsonl, textOf, promptText, isUserPrompt, assistantText, toolUses, pad, localDate, localTime, safeName };
