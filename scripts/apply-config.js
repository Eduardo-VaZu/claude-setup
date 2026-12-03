#!/usr/bin/env node
// Applies the repo's config/ to ~/.claude, on Windows and macOS alike.
//   - settings.json: deep-merged into the existing file (repo values win, arrays are unioned)
//   - CLAUDE.md:     kept inside a managed block, so lines added by you or by RTK survive
//   - hooks/, output-styles/, skills/, agents/, commands/: copied file by file
//   - skills/project/: mirrored whole, so a file removed from the repo goes from ~/.claude too
// Usage: node scripts/apply-config.js [--dry-run]

'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const lib = require('./lib');
const { read, isObj, BLOCK_START, BLOCK_END } = lib;

const DRY = process.argv.includes('--dry-run');
const REPO = path.resolve(__dirname, '..');
const SRC = path.join(REPO, 'config');
const DEST = process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');

const log = lib.logger(DRY);

// What an earlier run added (permission rules, env keys, copied files): what the repo no longer has goes.
const STATE = path.join(DEST, 'claude-setup-state.json');
const prev = (() => { try { return JSON.parse(read(STATE)); } catch { return {}; } })();
const state = { ...prev };
const dropped = (before, now) => (before || []).filter((x) => !(now || []).includes(x));

function write(p, content) {
  if (DRY) return;
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, content, 'utf8');
}

const backup = (p) => lib.backup(p, DRY);


function merge(base, extra) {
  if (Array.isArray(base) && Array.isArray(extra)) {
    const seen = new Set(base.map((v) => JSON.stringify(v)));
    return base.concat(extra.filter((v) => !seen.has(JSON.stringify(v))));
  }
  if (isObj(base) && isObj(extra)) {
    const out = { ...base };
    for (const k of Object.keys(extra)) out[k] = k in base ? merge(base[k], extra[k]) : extra[k];
    return out;
  }
  return extra;
}

function applySettings() {
  const src = path.join(SRC, 'settings.json');
  if (!fs.existsSync(src)) return;
  const dest = path.join(DEST, 'settings.json');
  // {{CLAUDE_DIR}} in hook / statusline commands becomes this machine's absolute
  // config dir, with forward slashes so the same command works in every shell.
  const claudeDir = DEST.split(path.sep).join('/');
  // {{NODE}}: the Node our hooks run on. The installer passes fnm's default
  // version by its fixed alias path; without it, whatever `node` PATH finds.
  const node = (process.env.CLAUDE_SETUP_NODE || 'node').split('\\').join('/');
  const wanted = JSON.parse(read(src).split('{{CLAUDE_DIR}}').join(claudeDir).split('{{NODE}}').join(node));
  let current = {};
  if (fs.existsSync(dest)) {
    const text = read(dest);
    try {
      current = text.trim() ? JSON.parse(text) : {};
    } catch (e) {
      console.error(`settings.json: ${dest} is not plain JSON (${e.message}). Left untouched; merge it by hand.`);
      process.exitCode = 1;
      return;
    }
  }
  const before = JSON.stringify(current, null, 2) + '\n';
  // Our hooks come back from the repo below: drop their old copies first, so a changed
  // command (another Node path, a new timeout) replaces them instead of running twice.
  const ours = (group) => isObj(group) && Array.isArray(group.hooks)
    && group.hooks.some((h) => String((h && h.command) || '').includes(`${claudeDir}/hooks/`));
  if (isObj(current.hooks)) {
    for (const event of Object.keys(current.hooks)) {
      if (!Array.isArray(current.hooks[event])) continue;
      current.hooks[event] = current.hooks[event].filter((g) => !ours(g));
      if (current.hooks[event].length === 0) delete current.hooks[event]; // no empty event left behind
    }
  }
  // Rules and env keys we added before and the repo dropped since: yours stay.
  const kinds = ['allow', 'deny'];
  if (isObj(current.permissions)) {
    for (const kind of kinds) {
      const gone = dropped((prev.permissions || {})[kind], (wanted.permissions || {})[kind]);
      if (Array.isArray(current.permissions[kind])) current.permissions[kind] = current.permissions[kind].filter((r) => !gone.includes(r));
    }
  }
  if (isObj(current.env)) for (const k of dropped(prev.env, Object.keys(wanted.env || {}))) delete current.env[k];
  state.permissions = Object.fromEntries(kinds.map((kind) => [kind, (wanted.permissions || {})[kind] || []]));
  state.env = Object.keys(wanted.env || {});
  const merged = merge(current, wanted);
  const next = JSON.stringify(merged, null, 2) + '\n';
  if (fs.existsSync(dest) && before === next) {
    log('settings.json: already up to date');
    return;
  }
  backup(dest);
  write(dest, next);
  log(`settings.json: merged into ${dest}`);
}

function applyClaudeMd() {
  const src = path.join(SRC, 'CLAUDE.md');
  if (!fs.existsSync(src)) return;
  const dest = path.join(DEST, 'CLAUDE.md');
  const block = `${BLOCK_START}\n${read(src).trim()}\n${BLOCK_END}`;
  const current = fs.existsSync(dest) ? read(dest) : '';
  const start = current.indexOf(BLOCK_START);
  const end = current.indexOf(BLOCK_END);
  let next;
  if (start !== -1 && end > start) {
    next = current.slice(0, start) + block + current.slice(end + BLOCK_END.length);
  } else {
    next = current.trim() ? `${block}\n\n${current.trimStart()}` : `${block}\n`;
  }
  if (next === current) {
    log('CLAUDE.md: already up to date');
    return;
  }
  backup(dest);
  write(dest, next);
  log(`CLAUDE.md: managed block written to ${dest}`);
}

const copied = new Set(); // files this run owns, as paths under the config dir
function copyTree(name) {
  const from = path.join(SRC, name);
  if (!fs.existsSync(from)) return;
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const abs = path.join(dir, entry.name);
      if (entry.isDirectory()) { walk(abs); continue; }
      if (entry.name === '.gitkeep') continue;
      const rel = path.relative(SRC, abs);
      const to = path.join(DEST, rel);
      if (!MIRRORED.some((m) => rel.split(path.sep).join('/').startsWith(`${m}/`))) copied.add(rel.split(path.sep).join('/'));
      const content = fs.readFileSync(abs);
      if (fs.existsSync(to) && fs.readFileSync(to).equals(content)) continue;
      if (!DRY) {
        fs.mkdirSync(path.dirname(to), { recursive: true });
        fs.writeFileSync(to, content);
      }
      log(`${rel.split(path.sep).join('/')}: copied`);
    }
  };
  walk(from);
}

// Folders we own whole: what is no longer in the repo is deleted, so a renamed template
// never lingers where a script would still find it.
const MIRRORED = ['skills/project'];

function prune(rel) {
  const from = path.join(SRC, rel);
  const to = path.join(DEST, rel);
  if (!fs.existsSync(from) || !fs.existsSync(to)) return;
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const abs = path.join(dir, entry.name);
      const twin = path.join(from, path.relative(to, abs));
      if (entry.isDirectory()) {
        walk(abs);
        if (!DRY && fs.readdirSync(abs).length === 0) fs.rmdirSync(abs);
        continue;
      }
      if (fs.existsSync(twin)) continue;
      if (!DRY) fs.unlinkSync(abs);
      log(`${path.relative(DEST, abs).split(path.sep).join('/')}: removed (no longer in the repo)`);
    }
  };
  walk(to);
}

log(`Claude config dir: ${DEST}`);
applySettings();
applyClaudeMd();
for (const dir of ['hooks', 'output-styles', 'skills', 'agents', 'commands']) copyTree(dir);
for (const rel of MIRRORED) prune(rel);

// A hook, style, agent or command we copied before and the repo no longer has.
for (const rel of dropped(prev.files, [...copied])) {
  const abs = path.join(DEST, rel);
  if (!abs.startsWith(DEST + path.sep) || !fs.existsSync(abs)) continue;
  if (!DRY) {
    fs.unlinkSync(abs);
    if (fs.readdirSync(path.dirname(abs)).length === 0) fs.rmdirSync(path.dirname(abs));
  }
  log(`${rel}: removed (no longer in the repo)`);
}
state.files = [...copied].sort();
if (!DRY) write(STATE, `${JSON.stringify(state, null, 2)}\n`);
