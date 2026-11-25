#!/usr/bin/env node
// Creates a new project from the catalog: copies the templates, fills the @@NAME@@ placeholders,
// assembles the project's skills and writes .env.example and .env. Node standard library only.
// It knows no language: everything specific to a stack comes from stacks/<kind>/<name>/.
//
//   node render.mjs [<frontend>] <backend> <name> [--terraform] [--no-ci] [--no-bmad] [--versions <file.json>] [--out <dir>] [--dry-run]
//   node render.mjs catalog                       the stacks, their aliases and tested versions (JSON)
//   node render.mjs check-versions [<alias>...]   tested versus latest version of each package (JSON)
//
// The stacks may also be named with --frontend <alias> --backend <alias>, and the name with --name.

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PLACEHOLDER = /@@([A-Z0-9_]+)@@/g;
const LEFTOVER = /@@[A-Z0-9_]+@@/;
// A template folder named %fact=value% is merged into its parent only when the project has that fact.
const CONDITION = /^%([a-z]+)=([a-z0-9-]+)%$/;
const KINDS = ['backend', 'frontend', 'infrastructure'];

class UsageError extends Error {}

const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const exists = (p) => fs.existsSync(p);

export function loadCatalog(kit = KIT) {
  const stacks = [];
  for (const kind of KINDS) {
    const dir = path.join(kit, 'stacks', kind);
    if (!exists(dir)) continue;
    for (const name of fs.readdirSync(dir).sort()) {
      const file = path.join(dir, name, 'stack.json');
      if (!exists(file)) continue;
      const stack = readJson(file);
      if (stack.kind !== kind || stack.name !== name) throw new Error(`${file}: kind/name must be ${kind}/${name}`);
      stacks.push({ ...stack, root: path.join(dir, name) });
    }
  }
  for (const [i, s] of stacks.entries()) {
    s.roots = [s.root];
    if (!s.extends) continue;
    const parent = stacks.find((o) => o.kind === s.kind && o.name === s.extends);
    if (!parent || parent.extends) throw new Error(`${s.name}: extends "${s.extends}", which is not a ${s.kind} without extends`);
    stacks[i] = inherit(parent, s);
  }
  const seen = new Map();
  for (const s of stacks) {
    for (const alias of [s.name, ...s.aliases]) {
      const other = seen.get(alias);
      if (other && other !== s) throw new Error(`alias "${alias}" belongs to both ${other.kind}/${other.name} and ${s.kind}/${s.name}`);
      seen.set(alias, s);
    }
  }
  return { stacks, kit: readJson(path.join(kit, 'core', 'kit.json')), byAlias: seen };
}

// A stack with "extends" is its parent plus its own additions: its stack.json fields are added
// to the parent's, its template files and compose services go on top, its skill parts after.
function inherit(p, s) {
  const union = (a = [], b = []) => [...new Set([...a, ...b])];
  return {
    ...p, ...s,
    roots: [p.root, s.root],
    versions: { ...p.versions, ...s.versions },
    targets: { ...p.targets, ...s.targets },
    env: [...p.env, ...(s.env || [])],
    gitignore: union(p.gitignore, s.gitignore),
    rules: [...p.rules, ...(s.rules || [])],
    migrationTriggers: union(p.migrationTriggers, s.migrationTriggers),
    generated: union(p.generated, s.generated),
    exports: { ...p.exports, ...s.exports },
  };
}

function listing(catalog) {
  return KINDS.filter((k) => k !== 'infrastructure')
    .map((k) => `  ${k}: ${catalog.stacks.filter((s) => s.kind === k).map((s) => `${s.name} (${s.aliases.join(', ')})`).join('; ')}`)
    .join('\n');
}

export function parseArgs(argv, catalog) {
  const opts = { terraform: false, ci: true, bmad: true, dryRun: false, out: process.cwd(), versions: null, picked: {} };
  const positional = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const value = () => {
      if (i + 1 >= argv.length) throw new UsageError(`${a} needs a value`);
      return argv[++i];
    };
    if (a === '--terraform') opts.terraform = true;
    else if (a === '--no-ci') opts.ci = false;
    else if (a === '--no-bmad') opts.bmad = false;
    else if (a === '--dry-run') opts.dryRun = true;
    else if (a === '--out') opts.out = path.resolve(value());
    else if (a === '--versions') opts.versions = path.resolve(value());
    else if (a === '--name') opts.name = value();
    else if (a === '--frontend' || a === '--backend') positional.push({ alias: value(), kind: a.slice(2) });
    else if (a.startsWith('--')) throw new UsageError(`unknown option ${a}`);
    else positional.push({ alias: a });
  }
  for (const p of positional) {
    const stack = catalog.byAlias.get(p.alias.toLowerCase());
    if (!stack || stack.kind === 'infrastructure') {
      if (p.kind || opts.name !== undefined) throw new UsageError(`unknown stack "${p.alias}". Available:\n${listing(catalog)}`);
      opts.name = p.alias;
      continue;
    }
    if (p.kind && stack.kind !== p.kind) throw new UsageError(`"${p.alias}" is a ${stack.kind}, not a ${p.kind}`);
    if (opts.picked[stack.kind]) throw new UsageError(`two ${stack.kind}s given: ${opts.picked[stack.kind].name} and ${stack.name}`);
    opts.picked[stack.kind] = stack;
  }
  // The frontend is optional: a project may be a backend alone (a bot, a scraper).
  const missing = ['backend'].filter((k) => !opts.picked[k]);
  if (opts.name === undefined) missing.push('name');
  if (missing.length) throw new UsageError(`missing: ${missing.join(', ')}. Available:\n${listing(catalog)}`);
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(opts.name)) throw new UsageError(`"${opts.name}" is not a valid folder name (letters, digits, . _ -)`);
  if (opts.terraform) {
    // The infrastructure hosts the frontend the way its stack says (static or server).
    if (!opts.picked.frontend) throw new UsageError('--terraform needs a frontend');
    const infra = catalog.stacks.filter((s) => s.kind === 'infrastructure');
    if (infra.length !== 1) throw new UsageError('--terraform needs exactly one infrastructure stack in the catalog');
    opts.picked.infrastructure = infra[0];
  }
  return opts;
}

// --- values ---------------------------------------------------------------------------------

const upper = (s) => s.replace(/^@/, '').replace(/[^A-Za-z0-9]+/g, '_').toUpperCase();

// @@V_<KEY>@@ for each pinned version; a stack sees the kit's and its own, so two stacks may pin
// the same package differently (each folder has its own manifest).
function versionValues(label, versions, overrides) {
  const out = {};
  for (const [key, entry] of Object.entries(versions || {})) {
    out[`V_${upper(key)}`] = (overrides[label] && overrides[label][key]) || entry.version;
  }
  return out;
}

export function projectFacts(opts) {
  const slug = opts.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'app';
  return {
    name: opts.name,
    slug,
    db: slug.replace(/-/g, '_'),
    hosting: opts.picked.frontend ? opts.picked.frontend.hosting : 'none',
    terraform: String(opts.terraform),
    ci: String(opts.ci),
  };
}

function selected(opts) {
  return KINDS.map((k) => opts.picked[k]).filter(Boolean);
}

// --- generated blocks -----------------------------------------------------------------------

// Make targets come from each stack's "targets": a key declared by one stack is that target;
// a key declared by several becomes <key>-<dir> per stack plus <key> running them all.
function makeBlocks(stacks) {
  const byKey = new Map();
  for (const s of stacks) {
    for (const [key, t] of Object.entries(s.targets || {})) {
      if (!byKey.has(key)) byKey.set(key, []);
      byKey.get(key).push({ s, t });
    }
  }
  const lines = [];
  const help = [];
  const phony = [];
  const recipe = ({ s, t }, key) => {
    // A target that needs a value (make migration-generate name=AddFoo) stops early without it.
    if (t.requires) lines.push(`\t$(if $(${t.requires}),,$(error usage: make ${key} ${t.requires}=<value>))`);
    const deps = t.deps ? '' : ' --no-deps';
    lines.push(`\t$(RUN)${deps} --entrypoint sh ${s.service} -c "${t.run}"`);
  };
  for (const [key, list] of byKey) {
    if (list.length === 1) {
      const { t } = list[0];
      phony.push(key);
      help.push([key, t.help]);
      lines.push(`${key}:`);
      recipe(list[0], key);
      lines.push('');
      continue;
    }
    const subs = list.map(({ s }) => `${key}-${s.dir}`);
    phony.push(key, ...subs);
    help.push([key, `${list[0].t.help} (${list.map(({ s }) => s.dir).join(' + ')})`]);
    lines.push(`${key}: ${subs.join(' ')}`, '');
    list.forEach((item, i) => {
      lines.push(`${subs[i]}:`);
      recipe(item, subs[i]);
      lines.push('');
    });
  }
  for (const s of stacks) {
    if (s.kind === 'infrastructure') continue;
    for (const [verb, cmd] of [['lock', s.packages.lock], ['add', s.packages.add]]) {
      const target = `${verb}-${s.dir}`;
      phony.push(target);
      help.push([target, verb === 'lock' ? `write ${s.dir}'s lockfile from its manifest` : `add a dependency to ${s.dir}: make ${target} pkg=<name>`]);
      lines.push(`${target}:`);
      if (verb === 'add') lines.push('\t$(if $(pkg),,$(error usage: make add-' + s.dir + ' pkg=<name>))');
      lines.push(`\t$(RUN) --no-deps --build --entrypoint sh ${s.service}-tools -c "${cmd}"`);
      if (verb === 'add') lines.push(`\tdocker compose build ${s.service}`);
      lines.push('');
    }
  }
  const lockAll = stacks.filter((s) => s.kind !== 'infrastructure').map((s) => `lock-${s.dir}`);
  phony.push('lock');
  help.push(['lock', 'write every lockfile (a new project starts here)']);
  lines.push(`lock: ${lockAll.join(' ')}`, '');
  const width = 26; // the column of the fixed lines in core/templates/Makefile
  return {
    MAKE_TARGETS: lines.join('\n').trimEnd(),
    MAKE_PHONY: phony.join(' '),
    MAKE_HELP: help.map(([k, h]) => `\t$(info   make ${k.padEnd(width)}${h})`).join('\n'),
    SHELL_TARGETS: stacks.filter((s) => s.kind !== 'infrastructure')
      .map((s) => `sh-${s.dir}:\n\t$(RUN) --no-deps --entrypoint sh ${s.service}`).join('\n\n'),
    SHELL_PHONY: stacks.filter((s) => s.kind !== 'infrastructure').map((s) => `sh-${s.dir}`).join(' '),
  };
}

function ciJobs(stacks) {
  // One job per folder, each running the same make targets a developer runs.
  const checks = ['lint', 'typecheck', 'test-unit', 'test-int', 'migration-check', 'infra-validate'];
  return stacks.map((s) => {
    const keys = Object.keys(s.targets || {}).filter((k) => checks.includes(k));
    const multi = (k) => stacks.filter((o) => o.targets && o.targets[k]).length > 1;
    const steps = keys.map((k) => `      - run: make ${multi(k) ? `${k}-${s.dir}` : k}`);
    return [
      `  ${s.dir}:`,
      '    runs-on: ubuntu-latest',
      '    timeout-minutes: 30',
      '    steps:',
      '      - uses: actions/checkout@v@@V_ACTIONS_CHECKOUT@@',
      '      - run: cp .env.example .env',
      ...steps,
    ].join('\n');
  }).join('\n\n');
}

function envEntries(kit, stacks) {
  const entries = [...kit.env];
  for (const s of stacks) entries.push(...(s.env || []));
  const keys = new Set();
  for (const e of entries) {
    if (keys.has(e.key)) throw new Error(`env key ${e.key} declared twice`);
    keys.add(e.key);
  }
  return entries;
}

function envFile(entries, values, secret) {
  return entries.map((e) => {
    const value = e.secret && secret ? crypto.randomBytes(24).toString('hex') : fill(String(e.example), values, `env ${e.key}`);
    return `# ${e.comment}\n${e.key}=${value}`;
  }).join('\n\n') + '\n';
}

function hooksConfig(stacks, facts) {
  const folders = {};
  for (const s of stacks) {
    const multi = (k) => stacks.filter((o) => o.targets && o.targets[k]).length > 1;
    const target = (k) => (s.targets && s.targets[k] ? (multi(k) ? `${k}-${s.dir}` : k) : null);
    folders[s.dir] = {
      title: s.title,
      service: s.service,
      checks: ['lint', 'typecheck', 'test-unit', 'infra-validate'].map(target).filter(Boolean),
      tests: s.tests || null,
      migrationTriggers: s.migrationTriggers || [],
      generated: s.generated || [],
      install: s.packages ? { pattern: s.packages.hostPattern, target: `add-${s.dir}` } : null,
    };
  }
  return JSON.stringify({ project: facts.name, folders }, null, 2) + '\n';
}

function claudeBlocks(stacks) {
  const stackLines = stacks.map((s) => `- \`${s.dir}/\`: ${s.title}`).join('\n');
  const rules = stacks.flatMap((s) => (s.rules || []).map((r) => `- **${s.title}:** ${r}`)).join('\n');
  return { CLAUDE_STACKS: stackLines, CLAUDE_RULES: rules };
}

function settingsDeny(stacks) {
  const rules = [];
  for (const s of stacks) {
    for (const g of s.generated || []) rules.push(`"Edit(./${s.dir}/${g})"`, `"Write(./${s.dir}/${g})"`);
  }
  return rules.map((r) => `,\n      ${r}`).join('');
}

function gitignore(kit, stacks) {
  const out = [...kit.gitignore];
  for (const s of stacks) for (const g of s.gitignore || []) if (!out.includes(g)) out.push(g);
  return out.join('\n');
}

function composeServices(stacks, values) {
  return stacks.flatMap((s) => s.roots
    .map((root) => path.join(root, 'compose.yml'))
    .filter(exists)
    .map((file) => fill(fs.readFileSync(file, 'utf8'), { ...values, ...stackValues(s) }, `${s.name}: ${file}`).trimEnd())).join('\n\n');
}

// The lines of the core templates that name the frontend, empty in a backend-only project.
function frontendBlocks(stacks) {
  const fe = stacks.find((s) => s.kind === 'frontend');
  const apps = stacks.filter((s) => s.kind !== 'infrastructure');
  return {
    ADD_TARGETS: apps.map((s) => `add-${s.dir}`).join(', '),
    FRONTEND_URL: fe ? `- Frontend: http://localhost:${fe.hostPort}\n` : '',
    FRONTEND_SKILL: fe ? '\n- `frontend-structure`: components, API calls, data hooks, routes, UI primitives.' : '',
    STRUCTURE_SKILLS: fe ? '`backend-structure`, `frontend-structure`' : '`backend-structure`',
    CONTRACT_RULE: fe ? '\n- **Contracts are mirrored by hand** between backend and frontend, in the same commit.' : '',
    FRONTEND_TREE: fe ? '\n            └─ frontend   healthcheck GET / (the dev server answers)' : '',
  };
}

// The BMad Method, always its latest release: no pin, by choice. Only bmm (bundled in the npm
// package) is installed, so no module is cloned from git at another version.
const BMAD_SERVICE = `  # For make bmad: Node with the whole project mounted, to run the BMad Method installer.
  bmad:
    image: node:lts-slim
    profiles: [tools]
    working_dir: /work
    volumes:
      - .:/work`;

function bmadBlocks(enabled) {
  if (!enabled) return { BMAD_TARGET: '', BMAD_HELP: '', BMAD_PHONY: '', BMAD_SKILL: '' };
  return {
    BMAD_TARGET: [
      '',
      '# lang: the language BMAD talks to you in. doc_lang: the language of what it writes into the project.',
      '# make bmad lang=Spanish chats in Spanish and keeps the project in English.',
      'lang ?= English',
      'doc_lang ?= English',
      'bmad:',
      '\t$(RUN) --no-deps bmad npx --yes bmad-method@latest install --directory . --modules bmm --tools claude-code --user-name "$(or $(USER),$(USERNAME),dev)" --communication-language "$(lang)" --document-output-language "$(doc_lang)" --yes',
    ].join('\n'),
    BMAD_HELP: `\n\t$(info   make ${'bmad'.padEnd(26)}install the latest BMad Method: make bmad lang=Spanish [doc_lang=English])`,
    BMAD_PHONY: ' bmad',
    BMAD_SKILL: '\n- BMad Method (`_bmad/`, its skills in `.claude/skills/`): PRD, architecture and stories. Its agents put code where the structure skills above say and work the way `ub-mode` says. `make bmad` installs its latest version.',
  };
}

function launchConfig(stacks) {
  const configurations = stacks.filter((s) => s.kind !== 'infrastructure').map((s) => ({
    name: s.dir,
    runtimeExecutable: 'docker',
    runtimeArgs: ['compose', 'up', s.service],
    port: `@@${s.kind.toUpperCase()}_HOST_PORT@@`,
  }));
  return JSON.stringify({ version: '0.0.1', configurations }, null, 2).replace(/"(@@[A-Z_]+@@)"/g, '$1') + '\n';
}

// --- filling --------------------------------------------------------------------------------

function fill(text, values, where) {
  return text.replace(PLACEHOLDER, (m, key) => {
    if (!(key in values)) throw new Error(`${where}: unknown placeholder ${m}`);
    return values[key];
  });
}

function stackValues(s) {
  return { PORT: String(s.port ?? ''), SERVICE: s.service, DIR: s.dir, ...s.versionValues };
}

// Walks a template tree: yields [relative output path, absolute source] with dot-<x> → .<x>
// and %fact=value% folders merged into their parent when the fact matches (skipped otherwise).
function* walk(dir, facts, rel = '') {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    // Bytecode a host Python run leaves in a template is never part of a project.
    if (entry.name === '__pycache__') continue;
    const abs = path.join(dir, entry.name);
    const cond = entry.name.match(CONDITION);
    if (cond) {
      if (!(cond[1] in facts)) throw new Error(`${abs}: unknown fact "${cond[1]}"`);
      if (entry.isDirectory() && facts[cond[1]] === cond[2]) yield* walk(abs, facts, rel);
      continue;
    }
    const name = entry.name.startsWith('dot-') ? `.${entry.name.slice(4)}` : entry.name;
    const out = rel ? `${rel}/${name}` : name;
    if (entry.isDirectory()) yield* walk(abs, facts, out);
    else yield [out, abs];
  }
}

function skillFiles(stacks, allStacks, values, facts) {
  const out = new Map();
  const coreDir = path.join(KIT, 'core', 'skills');
  for (const file of fs.readdirSync(coreDir).filter((f) => f.endsWith('.md')).sort()) {
    const skill = file.slice(0, -3);
    const parts = stacks
      .flatMap((s) => s.roots.map((root) => ({ s, p: path.join(root, 'skills', file) })))
      .filter(({ p }) => exists(p));
    // A skill that some stack completes belongs to that stack (terraform); one no stack completes goes in every project.
    const stackBound = allStacks.some((s) => s.roots.some((root) => exists(path.join(root, 'skills', file))));
    if (stackBound && !parts.length) continue;
    const core = fs.readFileSync(path.join(coreDir, file), 'utf8').trimEnd();
    const body = parts.map(({ s, p }) => fill(fs.readFileSync(p, 'utf8'), { ...values, ...stackValues(s) }, `${s.name}/skills/${file}`).trimEnd());
    const text = [fill(core, values, `core/skills/${file}`), ...body].join('\n\n') + '\n';
    out.set(`.claude/skills/${skill}/SKILL.md`, text);
  }
  return out;
}

export function render(opts, catalog) {
  const stacks = selected(opts);
  const facts = projectFacts(opts);
  const overrides = opts.versions ? readJson(opts.versions) : {};
  for (const s of stacks) {
    s.dir = s.dir || s.kind;
    s.versionValues = versionValues(s.name, s.versions, overrides);
  }
  const values = {
    PROJECT: facts.name,
    PROJECT_SLUG: facts.slug,
    DB_NAME: facts.db,
    ...versionValues('kit', catalog.kit.versions, overrides),
  };
  for (const s of stacks) {
    const K = s.kind.toUpperCase();
    values[`${K}_TITLE`] = s.title;
    values[`${K}_SERVICE`] = s.service;
    values[`${K}_DIR`] = s.dir;
    if (s.port) values[`${K}_PORT`] = String(s.port);
    if (s.hostPort) values[`${K}_HOST_PORT`] = String(s.hostPort);
    // What a stack tells the others (the backend's database URL scheme for the infrastructure).
    for (const [key, value] of Object.entries(s.exports || {})) values[`${K}_${upper(key)}`] = String(value);
  }
  values.FRONTEND_HOSTING = facts.hosting;
  Object.assign(values, makeBlocks(stacks), claudeBlocks(stacks), frontendBlocks(stacks));
  values.MAKE_TARGETS = fill(values.MAKE_TARGETS, values, 'make targets');
  Object.assign(values, bmadBlocks(opts.bmad));
  values.COMPOSE_SERVICES = composeServices(stacks, values) + (opts.bmad ? `\n\n${BMAD_SERVICE}` : '');
  // BMAD's personal overrides (user name, languages) stay local.
  values.GITIGNORE = gitignore(catalog.kit, stacks) + (opts.bmad ? '\n_bmad/**/config.user.toml' : '');
  values.SETTINGS_DENY = settingsDeny(stacks);
  values.CI_JOBS = fill(ciJobs(stacks), values, 'ci jobs');
  values.TERRAFORM_SKILL = opts.terraform ? '- `terraform`: everything in `infrastructure/`, and deploys.' : '- No `terraform` skill: this project has no infrastructure folder.';
  values.TERRAFORM_HELP = opts.terraform ? 'Terraform lives in `infrastructure/`: read the `terraform` skill before touching it.' : 'No infrastructure yet: `/project` adds it with `--terraform` on a new project.';

  const files = new Map();
  const add = (rel, text) => {
    if (files.has(rel)) throw new Error(`${rel} written twice`);
    files.set(rel, text);
  };
  for (const [rel, abs] of walk(path.join(KIT, 'core', 'templates'), facts)) {
    if (!opts.ci && rel.startsWith('.github/')) continue;
    add(rel, fill(fs.readFileSync(abs, 'utf8'), values, `core/templates/${rel}`));
  }
  for (const s of stacks) {
    // A child's file replaces its parent's at the same path.
    const sources = new Map();
    for (const root of s.roots) for (const [rel, abs] of walk(path.join(root, 'template'), facts)) sources.set(rel, abs);
    for (const [rel, abs] of sources) {
      add(`${s.dir}/${rel}`, fill(fs.readFileSync(abs, 'utf8'), { ...values, ...stackValues(s) }, `${s.name}/template/${rel}`));
    }
  }
  for (const [rel, text] of skillFiles(stacks, catalog.stacks, values, facts)) add(rel, text);
  add('.claude/hooks/project.json', hooksConfig(stacks, facts));
  add('.claude/launch.json', fill(launchConfig(stacks), values, 'launch.json'));
  const env = envEntries(catalog.kit, stacks);
  add('.env.example', envFile(env, values, false));
  add('.env', envFile(env, values, true));

  for (const [rel, text] of files) {
    if (LEFTOVER.test(text)) throw new Error(`${rel}: placeholder left unfilled: ${text.match(LEFTOVER)[0]}`);
  }
  return { files, facts, stacks };
}

export function write(result, outDir) {
  const root = path.join(outDir, result.facts.name);
  if (exists(root) && fs.readdirSync(root).length) throw new UsageError(`${root} exists and is not empty`);
  for (const [rel, text] of result.files) {
    const to = path.join(root, ...rel.split('/'));
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.writeFileSync(to, text, 'utf8');
  }
  return root;
}

function tree(files) {
  return [...files.keys()].sort().join('\n');
}

// --- versions -------------------------------------------------------------------------------

const cmp = (a, b) => {
  const pa = a.split(/[.-]/).map(Number);
  const pb = b.split(/[.-]/).map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d) return d;
  }
  return 0;
};

async function latest(entry, key) {
  const pkg = entry.package || key;
  const get = async (url) => {
    const r = await fetch(url, { headers: { accept: 'application/json' } });
    if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
    return r.json();
  };
  // Stable versions shaped like the pinned one (3.14 → x.y, 1.2.3 → x.y.z): an image tag
  // pinned to a minor is compared with minors only.
  const shape = new RegExp(`^${entry.version.replace(/\d+/g, '\\d+').replace(/\./g, '\\.')}$`);
  const best = (list) => list.filter((v) => shape.test(v)).sort(cmp).at(-1) || null;
  switch (entry.registry) {
    case 'npm': return (await get(`https://registry.npmjs.org/${pkg.replace('/', '%2F')}/latest`)).version;
    case 'pypi': return (await get(`https://pypi.org/pypi/${pkg}/json`)).info.version;
    case 'dockerhub': {
      const repo = pkg.includes('/') ? pkg : `library/${pkg}`;
      const d = await get(`https://hub.docker.com/v2/repositories/${repo}/tags?page_size=100&ordering=last_updated`);
      return best(d.results.map((t) => t.name));
    }
    case 'terraform': return best((await get(`https://registry.terraform.io/v1/providers/${pkg}/versions`)).versions.map((v) => v.version));
    case 'github': return (await get(`https://api.github.com/repos/${pkg}/releases/latest`)).tag_name.replace(/^v/, '');
    case 'nuget': return (await get(`https://api.nuget.org/v3-flatcontainer/${pkg.toLowerCase()}/index.json`)).versions.filter((v) => !v.includes('-')).at(-1);
    default: throw new Error(`${key}: unknown registry "${entry.registry}"`);
  }
}

async function checkVersions(args, catalog) {
  const wanted = args.length ? args.map((a) => catalog.byAlias.get(a.toLowerCase())).filter(Boolean) : catalog.stacks;
  const sources = [{ label: 'kit', versions: catalog.kit.versions }, ...wanted.map((s) => ({ label: s.name, versions: s.versions }))];
  const rows = [];
  for (const { label, versions } of sources) {
    for (const [key, entry] of Object.entries(versions)) {
      let newest = null;
      let error;
      try { newest = await latest(entry, key); } catch (e) { error = e.message; }
      // A pin to a major (26) or a minor (3.15) is compared at that precision.
      if (newest) newest = newest.split('.').slice(0, entry.version.split('.').length).join('.');
      const major = (v) => v.split('.')[0];
      rows.push({
        stack: label, key, tested: entry.version, latest: newest,
        newer: newest ? cmp(newest, entry.version) > 0 : false,
        major: newest ? major(newest) !== major(entry.version) : false,
        ...(entry.hold ? { hold: entry.hold } : {}),
        ...(entry.docs ? { docs: entry.docs } : {}),
        ...(error ? { error } : {}),
      });
    }
  }
  return rows;
}

// --- main -----------------------------------------------------------------------------------

async function main(argv) {
  const catalog = loadCatalog();
  if (argv[0] === 'catalog') {
    const out = catalog.stacks.map(({ root, ...s }) => ({ kind: s.kind, name: s.name, title: s.title, aliases: s.aliases, extends: s.extends, hosting: s.hosting, versions: s.versions }));
    console.log(JSON.stringify({ stacks: out, kit: catalog.kit.versions }, null, 2));
    return;
  }
  if (argv[0] === 'check-versions') {
    console.log(JSON.stringify(await checkVersions(argv.slice(1), catalog), null, 2));
    return;
  }
  const opts = parseArgs(argv, catalog);
  const result = render(opts, catalog);
  if (opts.dryRun) {
    console.log(`${opts.name}/ (${result.stacks.map((s) => `${s.dir}: ${s.name}`).join(', ')})\n${tree(result.files)}`);
    return;
  }
  const root = write(result, opts.out);
  // File names only: .env holds a generated password and is never printed.
  console.log(`created ${root}\n${tree(result.files)}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch((e) => {
    console.error(`render: ${e.message}`);
    process.exit(e instanceof UsageError ? 2 : 1);
  });
}
