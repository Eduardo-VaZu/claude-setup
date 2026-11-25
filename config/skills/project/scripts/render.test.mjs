#!/usr/bin/env node
// Self-check of the kit, no Docker: renders every combination of the catalog into a temporary
// folder and checks what the plan promises. Usage: node render.test.mjs (exits 1 on a failure).
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { loadCatalog, parseArgs, render, write } from './render.mjs';

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const catalog = loadCatalog();
const of = (kind) => catalog.stacks.filter((s) => s.kind === kind);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'project-kit-'));
process.on('exit', () => fs.rmSync(tmp, { recursive: true, force: true }));

function files(dir, rel = '') {
  const out = [];
  for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...files(dir, r));
    else out.push(r);
  }
  return out;
}

function emptyDirs(dir) {
  const out = [];
  const walk = (d) => {
    const entries = fs.readdirSync(d, { withFileTypes: true });
    if (!entries.length) out.push(d);
    for (const e of entries) if (e.isDirectory()) walk(path.join(d, e.name));
  };
  walk(dir);
  return out;
}

// Key names only: .env holds a generated password, and this test never prints a value.
const envKeys = (file) => fs.readFileSync(file, 'utf8').split('\n').filter((l) => /^[A-Z0-9_]+=/.test(l)).map((l) => l.split('=')[0]).sort();

test('the catalog: two stacks per kind, aliases unique, commands safe for cmd and sh', () => {
  assert.ok(of('backend').length >= 2 && of('frontend').length >= 2, 'two backends and two frontends');
  assert.equal(of('infrastructure').length, 1, 'one infrastructure stack');
  const coreSkills = fs.readdirSync(path.join(KIT, 'core', 'skills'));
  for (const s of catalog.stacks) {
    for (const field of ['kind', 'name', 'title', 'aliases', 'service', 'targets', 'versions', 'env', 'gitignore', 'migrationTriggers', 'generated', 'rules']) {
      assert.ok(field in s, `${s.name}: stack.json has ${field}`);
    }
    if (s.kind === 'frontend') assert.match(s.hosting, /^(static|server)$/, `${s.name}: hosting`);
    if (s.kind !== 'infrastructure') {
      for (const field of ['port', 'hostPort', 'packages', 'tests']) assert.ok(field in s, `${s.name}: stack.json has ${field}`);
    }
    const commands = [...Object.values(s.targets).map((t) => t.run), ...(s.packages ? [s.packages.lock, s.packages.add] : [])];
    for (const c of commands) {
      // A recipe wraps the command in "...", and make would eat a bare $.
      assert.ok(!c.includes('"'), `${s.name}: no double quote in ${c}`);
      assert.ok(!/\$(?!\((name|pkg|bucket)\))/.test(c), `${s.name}: no $ but make variables in ${c}`);
    }
    for (const [key, v] of Object.entries(s.versions)) {
      assert.match(v.version, /^\d+(\.\d+){0,2}$/, `${s.name}: ${key} pinned to a version`);
      assert.ok(v.registry, `${s.name}: ${key} has a registry`);
    }
    for (const part of fs.existsSync(path.join(s.root, 'skills')) ? fs.readdirSync(path.join(s.root, 'skills')) : []) {
      assert.ok(coreSkills.includes(part), `${s.name}/skills/${part} completes a core skill`);
    }
    assert.ok(!fs.existsSync(path.join(s.root, 'SKILL.md')), `${s.name}: no SKILL.md in the kit`);
  }
});

test('arguments: any order, aliases, and one question for what is missing', () => {
  const a = parseArgs(['python', 'react', 'demo', '--terraform'], catalog);
  const b = parseArgs(['--frontend', 'react-vite', '--backend', 'fastapi', '--name', 'demo', '--terraform'], catalog);
  assert.equal(a.picked.frontend.name, 'react-vite');
  assert.equal(a.picked.backend.name, b.picked.backend.name);
  assert.equal(a.picked.infrastructure.name, 'aws-ecs');
  assert.throws(() => parseArgs(['react'], catalog), /missing: backend, name/);
  assert.throws(() => parseArgs(['react', 'rails', 'demo'], catalog), /missing: backend|unknown stack/);
  assert.throws(() => parseArgs(['react', 'next', 'python', 'demo'], catalog), /two frontends/);
  assert.throws(() => parseArgs(['react', 'python', '../demo'], catalog), /valid folder name/);
  assert.equal(parseArgs(['python', 'demo'], catalog).picked.frontend, undefined, 'the frontend is optional');
  assert.throws(() => parseArgs(['python', 'demo', '--terraform'], catalog), /--terraform needs a frontend/);
  assert.equal(parseArgs(['react', 'python', 'demo'], catalog).bmad, true, 'BMAD by default');
  assert.equal(parseArgs(['react', 'python', 'demo', '--no-bmad'], catalog).bmad, false, '--no-bmad turns it off');
});

const combos = [];
for (const fe of of('frontend')) for (const be of of('backend')) for (const terraform of [false, true]) combos.push({ fe, be, terraform, ci: true, bmad: false });
combos.push({ fe: of('frontend')[0], be: of('backend')[0], terraform: false, ci: false, bmad: false });
combos.push({ fe: of('frontend')[1], be: of('backend')[1], terraform: false, ci: true, bmad: true });
for (const be of of('backend')) combos.push({ fe: null, be, terraform: false, ci: true, bmad: false });

for (const { fe, be, terraform, ci, bmad } of combos) {
  const name = `${fe ? fe.name : 'nofe'}-${be.name}${terraform ? '-tf' : ''}${ci ? '' : '-noci'}${bmad ? '-bmad' : ''}`;
  test(`renders ${name}`, () => {
    const argv = [...(fe ? [fe.aliases[0]] : []), be.aliases[0], name, ...(terraform ? ['--terraform'] : []), ...(ci ? [] : ['--no-ci']), ...(bmad ? [] : ['--no-bmad'])];
    const opts = parseArgs(argv, catalog);
    const root = write(render(opts, catalog), tmp);
    const all = files(root);
    const has = (rel) => all.includes(rel);

    for (const rel of ['Makefile', 'docker-compose.yml', '.env.example', '.env', '.gitignore', '.gitattributes', 'README.md', 'CLAUDE.md',
      '.claude/settings.json', '.claude/launch.json', '.claude/hooks/project.json', 'docker/database/create-test-database.sql',
      'backend/Dockerfile', ...(fe ? ['frontend/Dockerfile'] : [])]) {
      assert.ok(has(rel), `${rel} exists`);
    }
    for (const hook of ['protect-config', 'guard-install', 'guard-commit', 'related-tests', 'migration-reminder']) assert.ok(has(`.claude/hooks/${hook}.mjs`), `${hook} hook`);
    assert.equal(has('.claude/skills/frontend-structure/SKILL.md'), Boolean(fe), 'frontend-structure only with a frontend');
    assert.equal(all.some((f) => f.startsWith('frontend/')), Boolean(fe), 'frontend/ only with a frontend');
    for (const skill of ['backend-structure', 'migrations', 'docker', 'ub-mode']) assert.ok(has(`.claude/skills/${skill}/SKILL.md`), `${skill} skill`);
    assert.ok(has('.claude/skills/ub-mode/LICENSE'), 'ub-mode ships with its MIT license');
    assert.equal(has('.claude/skills/terraform/SKILL.md'), terraform, 'terraform skill only with --terraform');
    assert.equal(all.some((f) => f.startsWith('infrastructure/')), terraform, 'infrastructure/ only with --terraform');
    assert.equal(has('.github/workflows/ci.yml'), ci, 'CI unless --no-ci');

    for (const f of all) {
      const text = fs.readFileSync(path.join(root, f), 'utf8');
      assert.ok(!/@@[A-Z0-9_]+@@/.test(text), `${f}: no placeholder left`);
      assert.ok(!f.split('/').some((p) => p.startsWith('dot-') || p.startsWith('%')), `${f}: kit names translated`);
    }
    assert.deepEqual(emptyDirs(root), [], 'no empty folders');

    // Each folder holds exactly its stack's template: nothing from another stack.
    for (const s of [fe, be, opts.picked.infrastructure].filter(Boolean)) {
      const dir = s.dir || s.kind;
      const inFolder = all.filter((f) => f.startsWith(`${dir}/`)).length;
      const others = catalog.stacks.filter((o) => o.kind === s.kind && o !== s);
      for (const o of others) {
        // A stack that extends another owns its parent's template too.
        const tree = (x) => x.roots.flatMap((root) => files(path.join(root, 'template')));
        const own = new Set(tree(s));
        const foreign = tree(o).filter((f) => !own.has(f) && !f.includes('%'));
        for (const f of foreign) {
          const out = f.split('/').map((p) => (p.startsWith('dot-') ? `.${p.slice(4)}` : p)).join('/');
          assert.ok(!has(`${dir}/${out}`), `${dir}/${out} belongs to ${o.name}, not ${s.name}`);
        }
      }
      assert.ok(inFolder > 0, `${dir}/ has files`);
    }
    for (const f of all.filter((f) => f.startsWith('.claude/skills/') && f.endsWith('/SKILL.md'))) {
      const text = fs.readFileSync(path.join(root, f), 'utf8');
      assert.match(text, /^---\nname: [a-z-]+\ndescription: /, `${f}: frontmatter`);
      for (const o of catalog.stacks.filter((o) => ![fe, be, opts.picked.infrastructure].includes(o) && o.name !== be.extends)) {
        assert.ok(!text.includes(o.title), `${f} mentions no other stack (${o.name})`);
      }
    }

    assert.deepEqual(envKeys(path.join(root, '.env')), envKeys(path.join(root, '.env.example')), '.env and .env.example have the same keys');
    assert.ok(!fs.readFileSync(path.join(root, '.env'), 'utf8').includes('changeme'), '.env has a generated password');
    for (const json of ['.claude/settings.json', '.claude/launch.json', '.claude/hooks/project.json']) JSON.parse(fs.readFileSync(path.join(root, json), 'utf8'));
    for (const json of all.filter((f) => f.endsWith('package.json') || f.endsWith('stack.json'))) JSON.parse(fs.readFileSync(path.join(root, json), 'utf8'));

    const makefile = fs.readFileSync(path.join(root, 'Makefile'), 'utf8');
    for (const target of ['up', 'down', 'clean', 'build', 'logs', 'lint', 'typecheck', 'test', 'test-unit', 'test-int', 'migrate', 'migration-generate', 'migration-check', 'lock', 'add-backend', 'sh-backend', ...(fe ? ['add-frontend', 'sh-frontend'] : [])]) {
      assert.match(makefile, new RegExp(`^${target}:`, 'm'), `make ${target}`);
    }
    if (terraform) for (const target of ['infra-validate', 'infra-plan', 'infra-apply']) assert.match(makefile, new RegExp(`^${target}:`, 'm'), `make ${target}`);
    for (const line of makefile.split('\n').filter((l) => /^ +\S/.test(l))) assert.fail(`Makefile line indented with spaces: ${line}`);
    // Recipes run through docker compose only, so cmd on Windows runs them too.
    for (const line of makefile.split('\n').filter((l) => l.startsWith('\t'))) {
      assert.match(line.trim(), /^(\$\(RUN\)|docker compose |\$\(info|\$\(if |@exit 0)/, `recipe runs in a container: ${line}`);
    }
    const compose = fs.readFileSync(path.join(root, 'docker-compose.yml'), 'utf8');
    const longRunning = ['database', 'pgadmin', 'backend', ...(fe ? ['frontend'] : []), ...(be.name === 'scraper' ? ['worker', 'browser'] : [])];
    assert.equal(compose.includes('\n  frontend:'), Boolean(fe), 'frontend service only with a frontend');
    for (const service of ['database:', 'pgadmin:', 'migrations:', 'backend:', 'backend-tools:', ...(fe ? ['frontend:', 'frontend-tools:'] : [])]) assert.ok(compose.includes(`\n  ${service}`), `compose ${service}`);
    assert.match(compose, /"127\.0\.0\.1:\$\{PGADMIN_PORT:-5050\}:80"/, 'pgAdmin on localhost only');
    // Every long-running service has a healthcheck; the frontend waits for a healthy backend.
    for (const service of longRunning) {
      const block = compose.split(`\n  ${service}:\n`)[1].split(/\n  [a-z-]+:\n/)[0];
      assert.match(block, /\n    healthcheck:\n/, `${service} has a healthcheck`);
    }
    if (fe) assert.match(compose, /\n  frontend:\n[\s\S]*?depends_on:\n      backend:\n        condition: service_healthy/, 'frontend waits for a healthy backend');
    if (!fe) for (const f of ['README.md', 'CLAUDE.md', '.claude/skills/docker/SKILL.md']) assert.ok(!/frontend/i.test(fs.readFileSync(path.join(root, f), 'utf8')), `${f} names no frontend`);
    assert.equal(compose.includes('\n  terraform:'), terraform, 'terraform service only with --terraform');
    assert.equal(compose.includes('\n  bmad:'), bmad, 'bmad service unless --no-bmad');
    assert.equal(/^bmad:/m.test(makefile), bmad, 'make bmad unless --no-bmad');
    if (bmad) assert.match(makefile, /bmad-method@latest install .*--modules bmm --tools claude-code/, 'latest BMAD, bmm only, for Claude Code');
    assert.equal(fs.readFileSync(path.join(root, 'CLAUDE.md'), 'utf8').includes('_bmad/'), bmad, 'CLAUDE.md names BMAD unless --no-bmad');
    assert.equal(fs.readFileSync(path.join(root, '.gitignore'), 'utf8').includes('_bmad/**/config.user.toml'), bmad, 'BMAD personal config ignored unless --no-bmad');
  });
}

test('hooks: block what they should, let the rest through', () => {
  const root = write(render(parseArgs([of('frontend')[0].aliases[0], of('backend')[0].aliases[0], 'hooks'], catalog), catalog), tmp);
  const hook = (name, input) => spawnSync(process.execPath, [path.join(root, '.claude', 'hooks', `${name}.mjs`)], {
    input: JSON.stringify(input), encoding: 'utf8', env: { ...process.env, CLAUDE_PROJECT_DIR: root },
  });
  const bash = (command) => ({ tool_input: { command }, cwd: root });
  assert.equal(hook('protect-config', bash('sed -i s/a/b/ .claude/settings.json')).status, 2, 'edits of settings are blocked');
  assert.equal(hook('protect-config', bash('rm .claude/hooks/lib.mjs')).status, 2, 'removing a hook is blocked');
  assert.equal(hook('protect-config', bash('cat .claude/settings.json')).status, 0, 'a plain read passes');
  assert.equal(hook('protect-config', bash('ls frontend/src/components/Home/hooks')).status, 0, 'a React hooks/ folder is not protected');
  const install = hook('guard-install', bash('cd frontend && pnpm add zod'));
  assert.equal(install.status, 2, 'a host install is blocked');
  assert.match(install.stderr, /make add-frontend/, 'and points at the folder the command names');
  assert.equal(hook('guard-install', bash('docker compose run --rm frontend-tools pnpm add zod')).status, 0, 'an install in a container passes');
  assert.equal(hook('guard-install', bash('npm view zod version')).status, 0, 'a registry read passes');
  const config = JSON.parse(fs.readFileSync(path.join(root, '.claude', 'hooks', 'project.json'), 'utf8'));
  const trigger = config.folders.backend.migrationTriggers[0].replace('**/', '').replace('*', 'foo');
  assert.equal(hook('migration-reminder', { tool_input: { file_path: path.join(root, 'backend', trigger) }, cwd: root }).status, 2, 'a model edit gets the reminder');
  assert.equal(hook('migration-reminder', { tool_input: { file_path: path.join(root, 'README.md') }, cwd: root }).status, 0, 'other edits do not');
  assert.equal(hook('guard-commit', bash('git status')).status, 0, 'only git commit is checked');
});

test('render skips __pycache__ a host Python run leaves in a template', () => {
  const cache = path.join(of('backend')[0].root, 'template', '__pycache__');
  const existed = fs.existsSync(cache);
  fs.mkdirSync(cache, { recursive: true });
  fs.writeFileSync(path.join(cache, 'probe.cpython-314.pyc'), Buffer.from([0x00, 0xff]));
  try {
    const { files: out } = render(parseArgs([of('frontend')[0].aliases[0], of('backend')[0].aliases[0], 'pycache', '--no-bmad'], catalog), catalog);
    assert.ok(![...out.keys()].some((f) => f.includes('__pycache__')), 'no __pycache__ in the project');
  } finally {
    if (existed) fs.rmSync(path.join(cache, 'probe.cpython-314.pyc'));
    else fs.rmSync(cache, { recursive: true, force: true });
  }
});
