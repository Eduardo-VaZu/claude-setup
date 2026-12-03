#!/usr/bin/env node
// Self-check for apply-config.js and the session-log hook, on a throwaway config dir.
// Usage: node scripts/test-config.js   (exits 1 on the first failed assert)

'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');

const REPO = path.resolve(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'claude-setup-test-'));
const run = (file, env, input) => execFileSync(process.execPath, [path.join(REPO, file)], {
  env: { ...process.env, CLAUDE_CONFIG_DIR: dir, ...env }, input: input || '', encoding: 'utf8',
});

try {
  // 1. Applying twice with a different Node path keeps one copy of each of our hooks,
  //    and leaves a hook that isn't ours alone.
  const other = { matcher: 'Bash', hooks: [{ type: 'command', command: 'rtk hook claude' }] };
  // A hook of ours the repo no longer ships (SessionStart): it goes, and no empty event stays.
  const old = { hooks: [{ type: 'command', command: `node "${dir.split(path.sep).join('/')}/hooks/session-context.js"` }] };
  fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ hooks: { PreToolUse: [other], SessionStart: [old] } }));
  run('scripts/apply-config.js', { CLAUDE_SETUP_NODE: '/opt/node/bin/node' });
  run('scripts/apply-config.js', { CLAUDE_SETUP_NODE: '' });
  const hooks = JSON.parse(fs.readFileSync(path.join(dir, 'settings.json'), 'utf8')).hooks;
  for (const event of ['UserPromptSubmit', 'Stop', 'Notification', 'PreCompact', 'SessionEnd']) {
    assert.strictEqual(hooks[event].length, 1, `${event}: one hook group`);
    assert.ok(hooks[event][0].hooks[0].command.startsWith('"node"'), `${event}: latest Node path wins`);
  }
  assert.deepStrictEqual(hooks.PreToolUse, [other], 'a hook that is not ours survives');
  assert.ok(!('SessionStart' in hooks), 'an event left with no hooks is dropped');

  // 1a. skills/project/ is mirrored: a file the repo no longer has is deleted on the next apply,
  //     with the folders it leaves empty; the user's own skills stay.
  const proj = path.join(dir, 'skills', 'project');
  assert.ok(fs.existsSync(path.join(proj, 'SKILL.md')), 'the project skill is copied');
  fs.mkdirSync(path.join(proj, 'old', 'deep'), { recursive: true });
  fs.writeFileSync(path.join(proj, 'old', 'deep', 'stale.md'), 'x');
  fs.mkdirSync(path.join(dir, 'skills', 'mine'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'skills', 'mine', 'SKILL.md'), 'x');
  run('scripts/apply-config.js');
  assert.ok(!fs.existsSync(path.join(proj, 'old')), 'a file no longer in the repo goes, with its empty folders');
  assert.ok(fs.existsSync(path.join(proj, 'SKILL.md')), 'the repo files stay');
  fs.rmSync(path.join(dir, 'skills', 'mine'), { recursive: true });

  // 1a2. What an earlier run added and the repo dropped goes (rule, env key, copied file); yours stay.
  const sp0 = path.join(dir, 'settings.json');
  const stateFile = path.join(dir, 'claude-setup-state.json');
  const s0 = JSON.parse(fs.readFileSync(sp0, 'utf8'));
  s0.permissions.allow.push('Bash(old:*)', 'Bash(mine:*)');
  s0.env.OLD_KEY = '1';
  fs.writeFileSync(sp0, JSON.stringify(s0));
  fs.writeFileSync(path.join(dir, 'hooks', 'old-hook.js'), '');
  const st = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
  st.permissions.allow.push('Bash(old:*)');
  st.env.push('OLD_KEY');
  st.files.push('hooks/old-hook.js');
  fs.writeFileSync(stateFile, JSON.stringify(st));
  run('scripts/apply-config.js');
  const s1 = JSON.parse(fs.readFileSync(sp0, 'utf8'));
  assert.ok(!s1.permissions.allow.includes('Bash(old:*)'), 'a rule the repo dropped goes');
  assert.ok(s1.permissions.allow.includes('Bash(mine:*)'), 'your own rule stays');
  assert.ok(!('OLD_KEY' in s1.env), 'an env key the repo dropped goes');
  assert.ok(!fs.existsSync(path.join(dir, 'hooks', 'old-hook.js')), 'a file the repo dropped goes');
  s1.permissions.allow = s1.permissions.allow.filter((r) => r !== 'Bash(mine:*)');
  fs.writeFileSync(sp0, JSON.stringify(s1));

  // 1b. Uninstalling removes only what we added, and keeps the user's own settings and lines.
  const sp = path.join(dir, 'settings.json');
  const mine = JSON.parse(fs.readFileSync(sp, 'utf8'));
  mine.env.MY_VAR = '1';
  mine.permissions.allow.push('Bash(make:*)');
  fs.writeFileSync(sp, JSON.stringify(mine));
  fs.writeFileSync(path.join(dir, 'CLAUDE.md'), `${fs.readFileSync(path.join(dir, 'CLAUDE.md'), 'utf8')}\n# Mine\n`);
  const missing = path.join(dir, 'no-such-cli');
  const uninstall = (...args) => spawnSync(process.execPath, [path.join(REPO, 'scripts/uninstall.js'), ...args], {
    env: { ...process.env, CLAUDE_CONFIG_DIR: dir, CLAUDE: missing, RTK: missing, XDG_CONFIG_HOME: path.join(dir, 'xdg') }, input: '', encoding: 'utf8',
  });
  fs.writeFileSync(path.join(dir, '.caveman-active'), 'full');
  fs.mkdirSync(path.join(dir, 'xdg', 'ponytail', 'band'), { recursive: true });
  const before = fs.readFileSync(sp, 'utf8');
  assert.strictEqual(uninstall().status, 1, 'without a terminal or --yes it refuses');
  assert.strictEqual(fs.readFileSync(sp, 'utf8'), before, 'and changes nothing');
  assert.strictEqual(uninstall('--yes').status, 0, 'with --yes it runs');
  const left = JSON.parse(fs.readFileSync(sp, 'utf8'));
  assert.deepStrictEqual(left.env, { MY_VAR: '1' }, 'only our env keys go');
  assert.deepStrictEqual(left.permissions, { allow: ['Bash(make:*)'] }, 'only our permission rules go');
  assert.deepStrictEqual(left.hooks, { PreToolUse: [other] }, 'only our hooks go');
  assert.ok(!left.statusLine, 'our status line goes');
  assert.ok(!('attribution' in left), 'our attribution setting goes');
  assert.strictEqual(fs.readFileSync(path.join(dir, 'CLAUDE.md'), 'utf8'), '# Mine\n', 'the managed block goes, the user lines stay');
  assert.ok(!fs.existsSync(path.join(dir, 'hooks')), 'copied hooks go');
  assert.ok(!fs.existsSync(path.join(dir, 'skills')), 'the skills tree goes whole, nested folders included');
  assert.ok(!fs.existsSync(stateFile), 'the state file goes');
  assert.ok(!fs.existsSync(path.join(dir, '.caveman-active')) && !fs.existsSync(path.join(dir, 'xdg', 'ponytail')), 'plugin state goes');
  run('scripts/apply-config.js');

  // 1c. retire.js removes the retired env key and file, and leaves the rest.
  const cur = JSON.parse(fs.readFileSync(sp, 'utf8'));
  cur.env.SESSION_CONTEXT = '1';
  cur.permissions.allow.push('Bash(git branch:*)');
  fs.writeFileSync(sp, JSON.stringify(cur));
  fs.writeFileSync(path.join(dir, 'hooks', 'session-context.js'), '');
  run('scripts/retire.js', { CLAUDE: missing });
  assert.ok(!('SESSION_CONTEXT' in JSON.parse(fs.readFileSync(sp, 'utf8')).env), 'retired env key goes');
  assert.ok('MY_VAR' in JSON.parse(fs.readFileSync(sp, 'utf8')).env, 'other env keys stay');
  assert.ok(!JSON.parse(fs.readFileSync(sp, 'utf8')).permissions.allow.includes('Bash(git branch:*)'), 'a retired permission goes');
  assert.ok(!fs.existsSync(path.join(dir, 'hooks', 'session-context.js')), 'retired file goes');

  // 1d. Backups keep only the newest few copies.
  const lib = require('./lib');
  const f = path.join(dir, 'keep.txt');
  fs.writeFileSync(f, 'x');
  for (let i = 0; i < lib.KEEP_BACKUPS + 3; i++) lib.backup(f);
  assert.strictEqual(fs.readdirSync(dir).filter((n) => n.startsWith('keep.txt.bak-')).length, lib.KEEP_BACKUPS, 'old backups pruned');

  // 1d2. Each MCP server in mcp-servers.json turns into a user-scope `claude mcp add`.
  const mcp = require('./apply-mcp');
  for (const [name, s] of mcp.servers()) {
    const args = mcp.addArgs(name, s);
    assert.deepStrictEqual(args.slice(0, 4), ['mcp', 'add', '--scope', 'user'], `${name}: user scope`);
    assert.ok(s.url ? args.at(-1) === s.url : args.includes('--') && args.at(-1) === s.args.at(-1), `${name}: url or command passed`);
  }

  // 1d3. plugins.txt: comments skipped, "./" turned into this repo's absolute path, market read from the id.
  const plugins = require('./apply-plugins').entries('# c\n\nown/repo   a@m1\n./   b@m2 # note\n');
  assert.deepStrictEqual(plugins.map((p) => p.market), ['m1', 'm2'], 'marketplace from the plugin id');
  assert.strictEqual(plugins[1].source, REPO, '"./" is this repo, absolute');
  assert.ok(require('./apply-plugins').entries().length > 0, 'the real plugins.txt parses');

  // 1e. notify.js stays silent in the desktop app: it exits before even stamping the turn.
  const tmp = fs.mkdtempSync(path.join(dir, 'tmp-'));
  const stamp = path.join(tmp, 'claude-notify-n1.txt');
  const notify = (entry) => execFileSync(process.execPath, [path.join(REPO, 'config/hooks/notify.js'), 'start'], {
    env: { ...process.env, TMPDIR: tmp, TMP: tmp, TEMP: tmp, CLAUDE_CODE_ENTRYPOINT: entry }, input: JSON.stringify({ session_id: 'n1' }),
  });
  notify('claude-desktop');
  assert.ok(!fs.existsSync(stamp), 'desktop app: no notification work');
  notify('cli');
  assert.ok(fs.existsSync(stamp), 'terminal: the turn is stamped');

  // 2. The same session ending twice (closed, then resumed and closed) logs one row;
  //    another session adds its own.
  const transcript = path.join(dir, 't.jsonl');
  fs.writeFileSync(transcript, `${JSON.stringify({ type: 'user', timestamp: '2026-01-15T10:00:00Z', message: { content: 'fix the login' } })}\n`);
  const end = (id) => run('config/hooks/session-log.js', {}, JSON.stringify({ session_id: id, transcript_path: transcript, cwd: '/proj' }));
  end('aaa'); end('aaa'); end('bbb');
  const rows = fs.readFileSync(path.join(dir, 'logs', '2026-01.md'), 'utf8').split('\n').filter((l) => l.startsWith('| 2026'));
  assert.strictEqual(rows.length, 2, 'one row per session');
  assert.ok(rows[0].endsWith('<!-- aaa -->') && rows[1].endsWith('<!-- bbb -->'), 'rows keep their order');

  // 3. In a git worktree the status line shows the worktree's branch, not the main checkout's.
  const repo = path.join(dir, 'repo');
  const git = (...args) => execFileSync('git', args, { cwd: repo, stdio: 'ignore' });
  fs.mkdirSync(repo);
  git('init', '-q', '-b', 'main');
  git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '--allow-empty', '-m', 'x');
  git('worktree', 'add', '-q', '-b', 'feature-x', path.join(repo, 'wt'));
  const line = run('config/hooks/statusline.js', {}, JSON.stringify({ cwd: path.join(repo, 'wt') }));
  assert.ok(line.includes('feature-x'), `worktree branch shown: ${line}`);

  // 3b. The context segment reads the total Claude Code sends; nothing is shown right after /compact.
  const ctx = (total) => run('config/hooks/statusline.js', {}, JSON.stringify({ cwd: repo, context_window: { total_input_tokens: total, context_window_size: 200000 } }));
  assert.ok(ctx(50000).includes('50k/200k') && ctx(50000).includes('25%'), 'context from the payload');
  assert.ok(!ctx(0).includes('ctx') && !ctx(0).includes('🧠'), 'no context segment when the total is 0');
  console.log('test-config: all checks passed');
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
