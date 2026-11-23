#!/usr/bin/env node
// Undoes what claude-setup put in the Claude config dir, on Windows, macOS and Linux:
//   - every user-scope plugin and every marketplace (`claude plugin ...`)
//   - RTK's hook (`rtk init -g --uninstall`)
//   - from settings.json: our hooks, status line, env keys and permission rules (backup first)
//   - from CLAUDE.md: the managed block (file removed if nothing else is left)
//   - the files config/ copied (hooks, styles, skills, agents, commands)
//   - caveman's and ponytail's state (.caveman-*, .ponytail-active, ponytail-modes, ~/.config/ponytail)
//   - the MCP servers mcp-servers.json lists (`claude mcp remove --scope user`)
// Keeps your data (backups/, logs/, sessions) and the binaries (claude, rtk, fnm, node).
// Usage: node scripts/uninstall.js [--dry-run] [--yes]   (asks before removing anything unless --yes)   (env CLAUDE / RTK: paths to the claude and rtk CLIs)

'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const lib = require('./lib');

const DRY = process.argv.includes('--dry-run');
const YES = process.argv.includes('--yes');
const REPO = path.resolve(__dirname, '..');
const SRC = path.join(REPO, 'config');
const DEST = process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');
const CLAUDE = process.env.CLAUDE || 'claude';
const RTK = process.env.RTK || 'rtk';
const BLOCK_START = '<!-- claude-setup:start -->';
const BLOCK_END = '<!-- claude-setup:end -->';
// Files claude-setup shipped before and no longer copies, so config/ cannot list them.
const RETIRED_FILES = JSON.parse(fs.readFileSync(path.join(REPO, 'retired.json'), 'utf8')).files;

const log = (msg) => console.log((DRY ? '[dry-run] ' : '') + msg);
const read = (p) => fs.readFileSync(p, 'utf8').replace(/^﻿/, '');
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const claudeDir = DEST.split(path.sep).join('/');

const sh = (cmd, args, { quiet } = {}) => lib.sh(cmd, args, quiet);

function act(label, cmd, args) {
  log(label);
  if (!DRY) sh(cmd, args);
}

function removePlugins() {
  const plugins = JSON.parse(sh(CLAUDE, ['plugin', 'list', '--json'], { quiet: true }) || 'null');
  if (!plugins) { console.error(`plugins: \`${CLAUDE}\` not found, skipped (pass CLAUDE=/path/to/claude)`); return; }
  // Project-scope plugins belong to their projects: leave them.
  for (const p of plugins.filter((p) => p.scope === 'user')) act(`plugin: uninstall ${p.id}`, CLAUDE, ['plugin', 'uninstall', p.id]);
  act('plugin: prune leftover dependencies', CLAUDE, ['plugin', 'prune']);
  const markets = JSON.parse(sh(CLAUDE, ['plugin', 'marketplace', 'list', '--json'], { quiet: true }) || '[]');
  for (const m of markets) act(`marketplace: remove ${m.name}`, CLAUDE, ['plugin', 'marketplace', 'remove', m.name]);
}

// Only ours: MCP servers you added yourself stay.
function removeMcp() {
  const installed = sh(CLAUDE, ['mcp', 'list'], { quiet: true });
  if (installed === null) { console.error(`mcp: \`${CLAUDE}\` not found, skipped (pass CLAUDE=/path/to/claude)`); return; }
  for (const [name] of require('./apply-mcp').servers()) {
    if (installed.includes(`${name}:`)) act(`mcp: remove ${name}`, CLAUDE, ['mcp', 'remove', '--scope', 'user', name]);
  }
}

// State the token-reducer plugins leave behind; uninstalling them does not remove it.
function removePluginState() {
  const xdg = process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config');
  const targets = fs.readdirSync(DEST)
    .filter((f) => f.startsWith('.caveman') || f === '.ponytail-active' || f === 'ponytail-modes')
    .map((f) => path.join(DEST, f));
  targets.push(path.join(xdg, 'ponytail'));
  for (const t of targets.filter((t) => fs.existsSync(t))) {
    if (!DRY) fs.rmSync(t, { recursive: true, force: true });
    log(`plugin state: ${t} removed`);
  }
}

function removeRtk() {
  if (sh(RTK, ['--version'], { quiet: true }) === null) { log('rtk: not installed, skipped'); return; }
  act('rtk: remove its hook (rtk init -g --uninstall)', RTK, ['init', '-g', '--uninstall']);
}

const backup = (p) => lib.backup(p, DRY);

function cleanSettings() {
  const dest = path.join(DEST, 'settings.json');
  if (!fs.existsSync(dest)) return;
  let current;
  try { current = JSON.parse(read(dest) || '{}'); } catch (e) {
    console.error(`settings.json: not plain JSON (${e.message}). Left untouched.`);
    process.exitCode = 1;
    return;
  }
  const wanted = JSON.parse(read(path.join(SRC, 'settings.json')));
  const before = JSON.stringify(current);
  const ours = (cmd) => String(cmd || '').includes(`${claudeDir}/hooks/`);

  if (isObj(current.hooks)) {
    for (const event of Object.keys(current.hooks)) {
      if (!Array.isArray(current.hooks[event])) continue;
      current.hooks[event] = current.hooks[event].filter((g) => !(isObj(g) && Array.isArray(g.hooks) && g.hooks.some((h) => ours(h && h.command))));
      if (current.hooks[event].length === 0) delete current.hooks[event];
    }
    if (Object.keys(current.hooks).length === 0) delete current.hooks;
  }
  if (isObj(current.statusLine) && ours(current.statusLine.command)) delete current.statusLine;
  if (isObj(current.env)) {
    for (const k of Object.keys(wanted.env || {})) delete current.env[k];
    if (Object.keys(current.env).length === 0) delete current.env;
  }
  if (isObj(current.permissions)) {
    for (const kind of ['allow', 'deny']) {
      const rules = new Set((wanted.permissions || {})[kind] || []);
      if (!Array.isArray(current.permissions[kind])) continue;
      current.permissions[kind] = current.permissions[kind].filter((r) => !rules.has(r));
      if (current.permissions[kind].length === 0) delete current.permissions[kind];
    }
    if (Object.keys(current.permissions).length === 0) delete current.permissions;
  }
  if (JSON.stringify(current.attribution) === JSON.stringify(wanted.attribution)) delete current.attribution;
  if (current.$schema === wanted.$schema && Object.keys(current).length === 1) delete current.$schema;

  if (JSON.stringify(current) === before) { log('settings.json: nothing of ours left'); return; }
  backup(dest);
  if (!DRY) fs.writeFileSync(dest, JSON.stringify(current, null, 2) + '\n', 'utf8');
  log(`settings.json: our hooks, status line, env and permissions removed from ${dest}`);
}

function cleanClaudeMd() {
  const dest = path.join(DEST, 'CLAUDE.md');
  if (!fs.existsSync(dest)) return;
  const current = read(dest);
  const start = current.indexOf(BLOCK_START);
  const end = current.indexOf(BLOCK_END);
  if (start === -1 || end < start) { log('CLAUDE.md: no managed block'); return; }
  const next = (current.slice(0, start) + current.slice(end + BLOCK_END.length)).trim();
  backup(dest);
  if (!DRY) {
    if (next) fs.writeFileSync(dest, next + '\n', 'utf8');
    else fs.unlinkSync(dest);
  }
  log(next ? 'CLAUDE.md: managed block removed, your lines kept' : 'CLAUDE.md: removed (only the managed block was in it)');
}

function removeCopiedFiles() {
  const rels = [...RETIRED_FILES];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const abs = path.join(dir, e.name);
      if (e.isDirectory()) walk(abs);
      else if (e.name !== '.gitkeep') rels.push(path.relative(SRC, abs));
    }
  };
  for (const d of ['hooks', 'output-styles', 'skills', 'agents', 'commands']) if (fs.existsSync(path.join(SRC, d))) walk(path.join(SRC, d));
  for (const rel of rels) {
    const to = path.join(DEST, rel);
    if (!fs.existsSync(to)) continue;
    if (!DRY) fs.unlinkSync(to);
    log(`${rel.split(path.sep).join('/')}: removed`);
  }
  // skills/project/ is ours whole: files an older checkout copied go with it.
  const project = path.join(DEST, 'skills', 'project');
  if (fs.existsSync(project)) {
    if (!DRY) fs.rmSync(project, { recursive: true, force: true });
    log('skills/project/: removed');
  }
  if (DRY) return;
  // Empty folders go bottom-up, so a tree the files above left empty goes whole.
  const removeEmpty = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) if (e.isDirectory()) removeEmpty(path.join(dir, e.name));
    if (fs.readdirSync(dir).length === 0) fs.rmdirSync(dir);
  };
  for (const d of ['hooks', 'output-styles', 'skills', 'agents', 'commands']) {
    const abs = path.join(DEST, d);
    if (fs.existsSync(abs)) removeEmpty(abs);
  }
}

function confirmed() {
  if (DRY || YES) return true;
  if (!process.stdin.isTTY) {
    console.error('uninstall: no terminal to ask in. Run `make uninstall-dry` to see the plan, then pass --yes.');
    return false;
  }
  process.stdout.write(`This removes EVERY user-scope plugin and marketplace, our MCP servers, RTK's hook and claude-setup's config from ${DEST}.\n`
    + 'Run `make uninstall-dry` first to see the list. Type yes to go on: ');
  const buf = Buffer.alloc(256);
  let n = 0;
  try { n = fs.readSync(0, buf, 0, buf.length, null); } catch { /* closed stdin: treat as no */ }
  return buf.toString('utf8', 0, n).trim().toLowerCase() === 'yes';
}

if (!confirmed()) {
  console.log('uninstall: cancelled, nothing changed.');
  process.exit(DRY || YES || process.stdin.isTTY ? 0 : 1);
}
log(`Claude config dir: ${DEST}`);
removePlugins();
removeMcp();
removePluginState();
removeRtk();
cleanSettings();
cleanClaudeMd();
removeCopiedFiles();
log('Kept: backups/, logs/, your sessions, the .bak-* copies, and the claude, rtk, fnm and node binaries.');
