import {
  existsSync, mkdirSync, writeFileSync,
  readFileSync, cpSync,
  readdirSync, statSync, chmodSync,
  copyFileSync, unlinkSync, constants,
} from 'fs';
import { join, dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import { askMergeStrategy } from './prompts.js';
import { readJsonSafe } from '../utils/json-safe.js';
import { getPackageInfo } from '../utils/package-info.js';
import { renderCard, renderBlock, cardHash, findBlock, findLegacyBlock, upsertBlock, removeRange } from './entry-block.js';
import { hashFile, hashContent, normalizeRel, isUnder } from './manifest.js';
import { isSafeRel, pathState, walkTree, classifyTarget, matchesBaseline, pruneEmpty } from './reconcile.js';
import { SOURCE_LANGUAGE, localizedPath, overlayDir } from './locale.js';
import { UPDATE_BACKUPS, backupStamp, compressBackup } from './backup.js';
import { SATELLITE, DELEGATIONS_IGNORE, DELEGATIONS_IGNORE_TEXT } from './role.js';
import { renderInstallManifest, renderSetup } from './installation-records.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, '..', '..');
const AGENTS_DIR = join(REPO_ROOT, 'agents');
const TEMPLATES_DIR = join(REPO_ROOT, 'templates');

function placeEntryBlock(file, text, block, range) {
  if (file !== 'AGENTS.md') return upsertBlock(text, block, range);
  return block + (range ? text.slice(0, range.start) + text.slice(range.end) : text);
}

function hasAgentsImport(text) {
  const markdown = text.replace(/^\uFEFF/, '');
  let fence;
  let comment = false;
  for (const line of markdown.split(/\r?\n/)) {
    if (!fence && (comment || line.includes('<!--'))) {
      let next = comment ? 0 : line.indexOf('<!--') + 4;
      for (;;) {
        const end = line.indexOf('-->', next);
        if (end < 0) { comment = true; break; }
        const start = line.indexOf('<!--', end + 3);
        if (start < 0) { comment = false; break; }
        next = start + 4;
      }
      continue;
    }
    const delimiter = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (fence) {
      if (delimiter && delimiter[1][0] === fence[0] && delimiter[1].length >= fence.length && !delimiter[2].trim()) fence = undefined;
    } else if (delimiter) {
      fence = delimiter[1];
    } else if (/^ {0,3}@(?:\.\/)?AGENTS\.md[ \t]*$/.test(line)) return true;
  }
  return false;
}

export class Writer {
  // lang: language of the installed skills, card, and templates (see locale.js).
  // keepEdits: keep bundled skill files that differ from the bundle (--keep-edits).
  // By default such files are replaced and the previous content goes to a backup.
  // backup: copy a file to .reversa/_backup/ before replacing it (the user can decline at the prompt).
  constructor(projectRoot, { lang = SOURCE_LANGUAGE, keepEdits = false, backup = true } = {}) {
    this.projectRoot = projectRoot;
    this.lang = lang;
    this.keepEdits = keepEdits;
    this.backup = backup;
    this.backupDir = null;    // .reversa/_backup/<timestamp>, created on the first replaced file
    this.replaced = 0;        // files replaced after a backup
    this.createdFiles = [];   // dirs + files — used by uninstall via state.json
    this.manifestPaths = [];  // files only — used to build SHA-256 manifest
    this.entryBlocks = {};    // arquivo → { mode, sha256 } dos blocos com marcas
  }

  // Reads a bundled template in the installation language.
  _template(rel) {
    const content = readFileSync(localizedPath('templates', rel, this.lang), 'utf8');
    return rel === 'hooks/reanchor.mjs' ? content.replace('{{REVERSA_VERSION}}', getPackageInfo().version) : content;
  }

  // Normalises an absolute path to project-relative
  _rel(absPath) {
    return absPath
      .replace(this.projectRoot + '\\', '')
      .replace(this.projectRoot + '/', '');
  }

  // Registers a path for uninstall tracking (dirs or files)
  _register(absPath) {
    const rel = this._rel(absPath);
    if (!this.createdFiles.includes(rel)) this.createdFiles.push(rel);
    // If it is a regular file, also track for manifest
    try {
      if (!statSync(absPath).isDirectory()) {
        if (!this.manifestPaths.includes(rel)) this.manifestPaths.push(rel);
      }
    } catch { /* ignore */ }
  }

  // Recursively registers individual files inside a directory for manifest
  _registerFilesInDir(dirPath) {
    try {
      const entries = readdirSync(dirPath, { withFileTypes: true });
      for (const entry of entries) {
        const full = join(dirPath, entry.name);
        if (entry.isDirectory()) {
          this._registerFilesInDir(full);
        } else if (entry.isFile() && pathState(this.projectRoot, this._rel(full)) === 'file') {
          const rel = this._rel(full);
          if (!this.manifestPaths.includes(rel)) this.manifestPaths.push(rel);
        }
      }
    } catch { /* ignore */ }
  }

  // Cria diretório de forma segura
  _mkdir(dir) {
    mkdirSync(dir, { recursive: true });
  }

  // Escreve arquivo apenas se não existir
  _writeNew(filePath, content) {
    if (existsSync(filePath)) return false;
    this._mkdir(dirname(filePath));
    writeFileSync(filePath, content, 'utf8');
    this._register(filePath);
    return true;
  }

  recordSkillRoot(rel) {
    if (!this.createdFiles.includes(rel)) this.createdFiles.push(rel);
  }

  // Preflight every skill before copying any. Do not register user skills.
  // Returns the IDs whose folder already existed; the caller refreshes those.
  installSkills(ids, root) {
    const pending = [];
    const present = [];
    for (const id of ids) {
      const src = join(AGENTS_DIR, id);
      const rel = `${root}/${id}`;
      const type = pathState(this.projectRoot, rel);
      if (!existsSync(join(src, 'SKILL.md'))) throw new Error(`Skill not found in the package: ${id}.`);
      if (type === 'missing') pending.push({ id, src, rel });
      else if (type !== 'dir' || pathState(this.projectRoot, `${rel}/SKILL.md`) !== 'file') {
        throw new Error(`Cannot install ${rel}: existing path is not a usable skill.`);
      } else present.push(id);
    }
    for (const { id, src, rel } of pending) {
      if (pathState(this.projectRoot, rel) !== 'missing') throw new Error(`Cannot install ${rel}: path changed during installation.`);
      const dest = join(this.projectRoot, rel);
      this._mkdir(dirname(dest));
      cpSync(src, dest, { recursive: true, force: false, errorOnExist: true });
      const overlay = overlayDir('agents', id, this.lang);
      if (overlay) cpSync(overlay, dest, { recursive: true, force: true });
      this._restoreExecutables(join(dest, 'scripts'));
      this._register(dest);
      this._registerFilesInDir(dest);
    }
    return present;
  }

  // Brings skill folders that already existed up to the bundle. Returns the applied result.
  refreshSkills(ids, root, index) {
    const plan = this._emptyPlan();
    for (const id of ids) {
      const prefix = `${normalizeRel(root)}/${id}/`;
      const subset = new Map([...index].filter(([rel]) => rel.startsWith(prefix)));
      const part = this.planSkill(id, root, subset);
      for (const key of Object.keys(plan)) plan[key].push(...part[key]);
    }
    return this.applyPlan(plan, index);
  }

  // Pacotes npm publicados a partir do Windows perdem o bit de execução.
  // Launchers sem extensão em scripts/ (ex.: impeccable) precisam dele no
  // macOS/Linux para `<skill>/scripts/<launcher> <verb>` funcionar.
  _restoreExecutables(scriptsDir) {
    if (process.platform === 'win32' || !existsSync(scriptsDir)) return;
    for (const entry of readdirSync(scriptsDir, { withFileTypes: true })) {
      if (!entry.isFile() || entry.name.includes('.')) continue;
      try { chmodSync(join(scriptsDir, entry.name), 0o755); } catch { /* ignore */ }
    }
  }

  // Grava o cartão de roteamento num destino (ver ENGINES.entry).
  // records: state.entry_blocks já gravado (guarda a resposta "Skip").
  async installEntryTarget(target, opts = {}, records = {}) {
    const card = renderCard(target, { ...opts, lang: this.lang });
    const destPath = join(this.projectRoot, target.file);
    const type = pathState(this.projectRoot, target.file);
    if (type !== 'file' && type !== 'missing') {
      console.log(`  Skipped ${target.file} (not a regular file)`);
      return;
    }
    const exists = type === 'file';

    if (target.kind === 'owned') {
      if (!exists) {
        this._mkdir(dirname(destPath));
        writeFileSync(destPath, card, 'utf8');
        this._register(destPath);
      } else if (readFileSync(destPath, 'utf8') !== card) {
        console.log(`  Kept existing ${target.file} (not written by this install)`);
      }
      return;
    }

    const block = renderBlock(card);
    const sha256 = cardHash(card);
    if (!exists) {
      this._mkdir(dirname(destPath));
      writeFileSync(destPath, block, 'utf8');
      this.entryBlocks[target.file] = { mode: 'created', sha256 };
      if (!this.createdFiles.includes(target.file)) this.createdFiles.push(target.file);
      return;
    }

    const text = readFileSync(destPath, 'utf8');
    const found = findBlock(text);
    if (target.file === 'CLAUDE.md' && found.status === 'none' && hasAgentsImport(text)) {
      console.log('  Skipped CLAUDE.md (imports AGENTS.md)');
      this.entryBlocks[target.file] = { mode: 'skipped' };
      return;
    }
    if (found.status === 'ok' && !found.edited) {
      writeFileSync(destPath, placeEntryBlock(target.file, text, block, found), 'utf8');
      this.entryBlocks[target.file] = { mode: records[target.file]?.mode ?? 'merged', sha256 };
      return;
    }
    if (found.status !== 'none') {
      console.log(`  Kept ${target.file}: Reversa block was edited or its markers are damaged`);
      return;
    }
    const legacy = target.file === 'AGENTS.md' ? findLegacyBlock(text) : null;
    if (target.file !== 'AGENTS.md') {
      if (records[target.file]?.mode === 'skipped') return;
      if (await askMergeStrategy(target.file) !== 'merge') {
        this.entryBlocks[target.file] = { mode: 'skipped' };
        return;
      }
    }
    const merged = placeEntryBlock(target.file, text, block, legacy);
    writeFileSync(destPath, merged, 'utf8');
    this.entryBlocks[target.file] = { mode: 'merged', sha256 };
  }

  // Cria a estrutura interna .reversa/
  // A satellite gets the installation record, the policy, and its hooks; the hub files stay out (R2, R3).
  createReversaDir(answers, version) {
    const reversaDir = join(this.projectRoot, '.reversa');
    const configDir = join(reversaDir, '_config');
    const satellite = answers.role === SATELLITE;

    this._mkdir(reversaDir);
    this._mkdir(configDir);
    this._mkdir(join(reversaDir, 'context'));

    // Política de edição do legado: config com default seguro + hook opcional
    this.ensureReversaConfig();
    this.installPolicyHooks();

    // state.json
    const stateTemplate = readFileSync(join(TEMPLATES_DIR, 'state.json'), 'utf8');
    const state = JSON.parse(stateTemplate.replace('{{VERSION}}', version));
    state.package_name = getPackageInfo().name;
    state.project = answers.project_name;
    state.user_name = answers.user_name;
    state.chat_language = answers.chat_language;
    state.doc_language = answers.doc_language;
    state.skills_language = this.lang;
    state.answer_mode = answers.answer_mode;
    state.output_folder = answers.output_folder;
    state.engines = answers.engines;
    state.agents = answers.agents;
    if (satellite) state.role = SATELLITE;

    const statePath = join(reversaDir, 'state.json');
    this._writeNew(statePath, JSON.stringify(state, null, 2));
    if (!satellite) this.writeStandaloneFiles(answers, version);

    // version
    this._writeNew(join(reversaDir, 'version'), version);

    const now = new Date().toISOString();
    this._writeNew(join(reversaDir, '_config', 'manifest.yaml'), renderInstallManifest(state, now, now));
  }

  // Files that only a standalone installation (a hub) has. Writes only the missing ones.
  writeStandaloneFiles(answers, version) {
    const reversaDir = join(this.projectRoot, '.reversa');

    // Forward templates, hooks, and setup.
    this._installForwardAssets(reversaDir, answers, version);

    // Dispatch records of coordinated delegations stay out of Git.
    this._writeNew(join(this.projectRoot, DELEGATIONS_IGNORE), DELEGATIONS_IGNORE_TEXT);

    // config.toml — rendered with actual selections
    const configTemplate = this._template('config.toml');
    const agentsList = answers.agents.map(a => `  "${a}"`).join(',\n');
    const enginesList = answers.engines.map(e => `  "${e}"`).join(',\n');
    // Replacer functions keep `$` in an answer literal; toml() escapes quotes and backslashes.
    const toml = value => String(value ?? '').replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    const config = configTemplate
      .replace('name = ""', () => `name = "${toml(answers.project_name)}"`)
      .replace('name = ""', () => `name = "${toml(answers.user_name)}"`)
      .replace('chat_language = "pt-br"', () => `chat_language = "${toml(answers.chat_language)}"`)
      .replace('doc_language = "pt-br"', () => `doc_language = "${toml(answers.doc_language)}"`)
      .replace('folder = "_reversa_sdd"', () => `folder = "${toml(answers.output_folder)}"`)
      .replace(
        /\[agents\]\r?\ninstalled = \[[\s\S]*?\]/,
        () => `[agents]\ninstalled = [\n${agentsList}\n]`
      )
      .replace('installed = []', () => `installed = [\n${enginesList}\n]`)
      .replace('answer_mode = "chat"', () => `answer_mode = "${toml(answers.answer_mode)}"`);

    this._writeNew(join(reversaDir, 'config.toml'), config);
    this._writeNew(join(reversaDir, 'config.user.toml'), this._template('config.user.toml'));

    // plan.md
    const planTemplate = this._template('plan.md');
    const plan = planTemplate
      .replace('{{PROJECT}}', answers.project_name)
      .replace('{{DATE}}', new Date().toISOString().split('T')[0]);

    this._writeNew(join(reversaDir, 'plan.md'), plan);
  }

  // Copy Forward body templates, hooks.yml, and setup.json to .reversa/.
  // Não sobrescreve arquivos pré-existentes (preserva edits do usuário em refresh)
  _installForwardAssets(reversaDir, answers, version) {
    const forwardSrc = join(TEMPLATES_DIR, 'forward');
    if (!existsSync(forwardSrc)) return;

    // Body templates → .reversa/templates/
    const bodySrc = join(forwardSrc, 'body');
    const bodyDest = join(reversaDir, 'templates');
    if (existsSync(bodySrc)) {
      this._mkdir(bodyDest);
      for (const file of readdirSync(bodySrc)) {
        const srcFile = join(bodySrc, file);
        const destFile = join(bodyDest, file);
        if (statSync(srcFile).isFile() && !existsSync(destFile)) {
          writeFileSync(destFile, this._template(`forward/body/${file}`), 'utf8');
          this._register(destFile);
        }
      }
    }

    // hooks.yml → .reversa/hooks.yml
    const hooksSrc = join(forwardSrc, 'hooks.yml');
    const hooksDest = join(reversaDir, 'hooks.yml');
    if (existsSync(hooksSrc) && !existsSync(hooksDest)) {
      writeFileSync(hooksDest, this._template('forward/hooks.yml'), 'utf8');
      this._register(hooksDest);
    }

    // setup.json → .reversa/setup.json (com placeholders)
    const setupSrc = join(forwardSrc, 'setup.json');
    const setupDest = join(reversaDir, 'setup.json');
    if (existsSync(setupSrc) && !existsSync(setupDest)) {
      const state = { version, project: answers.project_name, skills_language: this.lang };
      const setup = renderSetup(state, new Date().toISOString(), readFileSync(setupSrc, 'utf8'));
      writeFileSync(setupDest, `${JSON.stringify(setup, null, 2)}\n`, 'utf8');
      this._register(setupDest);
    }
  }

  // Cria .reversa/reversa-config.json com o default seguro (allowLegacyEdits: false).
  // Só cria se ausente: o conteúdo pertence ao usuário e jamais é sobrescrito (RF-12).
  // Retorna true se o arquivo foi criado nesta chamada.
  ensureReversaConfig() {
    const src = join(TEMPLATES_DIR, 'reversa-config.json');
    if (!existsSync(src)) return false;
    const dest = join(this.projectRoot, '.reversa', 'reversa-config.json');
    return this._writeNew(dest, readFileSync(src, 'utf8'));
  }

  // Instala os hooks da política (script PreToolUse do Claude Code + README de
  // instalação) em .reversa/hooks/. Enforcement duro opcional: o wiring no
  // .claude/settings.json é passo manual documentado no README.
  installPolicyHooks() {
    const srcDir = join(TEMPLATES_DIR, 'hooks');
    if (!existsSync(srcDir)) return;
    for (const file of readdirSync(srcDir)) {
      const srcFile = join(srcDir, file);
      if (!statSync(srcFile).isFile()) continue;
      this._writeNew(join(this.projectRoot, '.reversa', 'hooks', file), this._template(`hooks/${file}`));
    }
  }

  // ── Refresh (update) ──────────────────────────────────────────────────────
  // O update planeja antes de escrever: cada plan* devolve o que seria feito,
  // arquivo por arquivo, e applyPlan executa. Um arquivo só é substituído ou
  // removido se está ausente ou idêntico ao que foi instalado (hash do
  // manifest); qualquer outro conteúdo é do usuário e fica como está.
  //
  // index: Map de indexManifest(manifest).

  _emptyPlan() {
    return { writes: [], kept: [], removals: [], adopted: [] };
  }

  // A Reversa file that differs from the bundle is replaced unless --keep-edits is set.
  // userConfig: a file the user is meant to edit (hooks.yml); an edited copy always stays.
  _planContent(plan, rel, content, index, { userConfig = false } = {}) {
    const decision = classifyTarget(this.projectRoot, rel, index, hashContent(content));
    if (decision.action === 'write') {
      const baseline = decision.reason === 'refresh' ? index.get(rel).hash : undefined;
      plan.writes.push({ rel, reason: decision.reason, content, baseline });
    }
    else if (decision.action !== 'keep') return;
    else if (userConfig || this.keepEdits || !['untracked', 'modified'].includes(decision.reason)) plan.kept.push({ rel, reason: decision.reason });
    else {
      const current = hashFile(join(this.projectRoot, rel));
      if (current !== hashContent(content)) plan.writes.push({ rel, reason: 'replace', content, baseline: current, backup: true });
    }
  }

  // Skill instalado em <skillsDir>/<agentId>, comparado com o do pacote.
  planSkill(agentId, skillsDir, index) {
    const plan = this._emptyPlan();
    const src = join(AGENTS_DIR, agentId);

    const destRel = `${normalizeRel(skillsDir)}/${agentId}`;
    const destState = pathState(this.projectRoot, destRel);
    if (destState !== 'missing' && destState !== 'dir') {
      // Symlink ou conflito de tipo: não é atravessado.
      plan.kept.push({ rel: destRel, reason: 'conflict' });
      return plan;
    }

    const bundled = new Set();
    const retired = !existsSync(src);
    for (const leaf of retired ? [] : walkTree(src)) {
      if (!leaf.regular) continue;
      const rel = `${destRel}/${leaf.rel}`;
      bundled.add(rel);
      const srcFile = localizedPath('agents', `${agentId}/${leaf.rel}`, this.lang);
      const decision = classifyTarget(this.projectRoot, rel, index, hashFile(srcFile));
      if (decision.action === 'write') {
        plan.writes.push({
          rel,
          reason: decision.reason,
          src: srcFile,
          ownerDir: destRel,
          // Mesmo critério de _restoreExecutables: launchers sem extensão em scripts/.
          executable: /^scripts\/[^/.]+$/.test(leaf.rel),
        });
      } else if (decision.action === 'keep') {
        const replaceable = !this.keepEdits && (decision.reason === 'untracked' || decision.reason === 'modified');
        if (!replaceable) {
          plan.kept.push({ rel, reason: decision.reason });
          continue;
        }
        // A bundled file that differs from the bundle is replaced; the old content is backed up.
        const current = hashFile(join(this.projectRoot, rel));
        if (current === hashFile(srcFile)) plan.adopted.push({ rel, ownerDir: destRel, hash: current });
        else {
          plan.writes.push({
            rel, reason: 'replace', src: srcFile, ownerDir: destRel, baseline: current, backup: true,
            executable: /^scripts\/[^/.]+$/.test(leaf.rel),
          });
        }
      }
    }

    // Arquivos registrados que o pacote não entrega mais.
    for (const [rel, entry] of index) {
      if (bundled.has(rel) || rel === destRel || !isSafeRel(rel)) continue;
      const state = pathState(this.projectRoot, rel);
      if (state === 'missing') continue;
      if (state === 'file' && hashFile(join(this.projectRoot, rel)) === entry.hash) {
        plan.removals.push({ rel, key: entry.key, hash: entry.hash, ownerDir: destRel, retired });
      } else {
        plan.kept.push({ rel, reason: state === 'file' ? 'modified' : 'conflict' });
      }
    }

    return plan;
  }

  // Forward body templates and hooks.yml. Retire unchanged legacy helpers.
  planForwardAssets(index) {
    const plan = this._emptyPlan();
    const forwardSrc = join(TEMPLATES_DIR, 'forward');
    if (!existsSync(forwardSrc)) return plan;

    // [template path inside templates/, project-relative destination]
    const pairs = [];
    const bodySrc = join(forwardSrc, 'body');
    for (const file of existsSync(bodySrc) ? readdirSync(bodySrc) : []) {
      if (statSync(join(bodySrc, file)).isFile()) pairs.push([`forward/body/${file}`, `.reversa/templates/${file}`]);
    }
    for (const [flavor, extension] of [['sh', 'sh'], ['ps', 'ps1']]) {
      const ownerDir = `.reversa/scripts/${flavor}`;
      for (const name of ['bind-to-extraction', 'prepare-roadmap', 'verify-prerequisites']) {
        const rel = `${ownerDir}/${name}.${extension}`;
        const type = pathState(this.projectRoot, rel);
        if (type === 'missing') continue;
        const entry = index.get(rel);
        if (type === 'file' && entry && matchesBaseline(this.projectRoot, rel, entry.hash)) {
          plan.removals.push({ rel, key: entry.key, hash: entry.hash, ownerDir });
        } else {
          plan.kept.push({ rel, reason: type !== 'file' ? 'conflict' : entry ? 'modified' : 'untracked' });
        }
      }
    }
    const hooksSrc = join(forwardSrc, 'hooks.yml');
    if (existsSync(hooksSrc)) pairs.push(['forward/hooks.yml', '.reversa/hooks.yml']);

    for (const [template, rel] of pairs) {
      // hooks.yml holds the project's own hook list: an edited copy is project configuration.
      this._planContent(plan, rel, this._template(template), index, { userConfig: rel === '.reversa/hooks.yml' });
    }
    return plan;
  }

  // Refresh every routing card without changing owner text outside a marked block.
  planEntryTargets(targets, opts, index, records = {}) {
    const plan = this._emptyPlan();
    for (const target of targets) {
      const rel = target.file;
      const writes = plan.writes.length;
      const kept = plan.kept.length;
      const card = renderCard(target, { ...opts, lang: this.lang });
      if (target.kind === 'owned') this._planContent(plan, rel, card, index);
      else this._planBlock(plan, target, card, index, records);
      if (plan.writes[writes]?.rel !== rel && plan.kept.length === kept) {
        plan.kept.push({ rel, reason: 'already current', unchanged: true });
      }
      if (target.legacyFile) this._planLegacy(plan, target.legacyFile, index);
    }
    return plan;
  }

  _planBlock(plan, { file: rel, addOnUpdate }, card, index, records) {
    const block = renderBlock(card);
    const sha256 = cardHash(card);
    const state = pathState(this.projectRoot, rel);
    const dropKey = index.get(rel)?.key;
    if (state === 'missing') {
      if (rel !== 'AGENTS.md' && records[rel]?.mode === 'skipped') {
        plan.kept.push({ rel, reason: 'previously skipped' });
        return;
      }
      const restore = records[rel]?.mode === 'created' || index.has(rel);
      if (restore || addOnUpdate) {
        plan.writes.push({ rel, reason: restore ? 'restore' : 'new', content: block, block: { mode: 'created', sha256 }, dropKey });
      } else plan.kept.push({ rel, reason: 'not installed' });
      return;
    }
    if (state !== 'file') {
      plan.kept.push({ rel, reason: 'conflict' });
      return;
    }
    const text = readFileSync(join(this.projectRoot, rel), 'utf8');
    const baseline = hashContent(text);
    const found = findBlock(text);
    if (rel === 'CLAUDE.md' && found.status === 'none' && hasAgentsImport(text)) {
      plan.kept.push({ rel, reason: 'imports AGENTS.md' });
      this.entryBlocks[rel] = { mode: 'skipped' };
      return;
    }
    if (rel === 'CLAUDE.md' && found.status === 'ok' && pathState(this.projectRoot, 'AGENTS.md') === 'file'
      && findBlock(readFileSync(join(this.projectRoot, 'AGENTS.md'), 'utf8')).status === 'ok') {
      console.log('  CLAUDE.md duplicates the Reversa block in AGENTS.md. To use one copy, replace only the marked block with @AGENTS.md (or remove the block if it already imports AGENTS.md).');
    }
    if (found.status === 'ok' && !found.edited) {
      const record = { mode: records[rel]?.mode === 'created' ? 'created' : 'merged', sha256 };
      const content = placeEntryBlock(rel, text, block, found);
      if (content === text) {
        this.entryBlocks[rel] = record;
        return;
      }
      plan.writes.push({
        rel, reason: 'refresh', content, baseline,
        block: record, dropKey,
      });
    } else if (found.status === 'ok' && !this.keepEdits) {
      // An edited Reversa block is replaced; the backup keeps the whole file as it was.
      plan.writes.push({
        rel, reason: 'replace', content: placeEntryBlock(rel, text, block, found), baseline, backup: true,
        block: { mode: records[rel]?.mode ?? 'merged', sha256 }, dropKey,
      });
    } else if (found.status === 'ok') {
      plan.kept.push({ rel, reason: 'edited block' });
      const proposal = `.reversa/_config/entry-blocks/${rel.replaceAll('/', '__')}.new`;
      const current = pathState(this.projectRoot, proposal) === 'file'
        ? hashFile(join(this.projectRoot, proposal)) : undefined;
      if (current !== hashContent(block)) {
        plan.writes.push({ rel: proposal, reason: 'new', content: block, baseline: current, block: {} });
      }
    } else if (found.status === 'invalid') {
      plan.kept.push({ rel, reason: 'damaged markers' });
    } else {
      const legacy = findLegacyBlock(text);
      if (!legacy && (!addOnUpdate || (rel !== 'AGENTS.md' && records[rel]?.mode === 'skipped'))) {
        plan.kept.push({ rel, reason: 'not installed or previously skipped' });
        return;
      }
      const content = placeEntryBlock(rel, text, block, legacy);
      plan.writes.push({
        rel, reason: legacy ? 'migrate' : 'refresh', content, baseline,
        block: { mode: index.has(rel) && legacy?.start === 0 ? 'created' : 'merged', sha256 }, dropKey,
      });
    }
  }

  // Remove the old Reversa text after moving the card to a different file.
  _planLegacy(plan, rel, index) {
    if (pathState(this.projectRoot, rel) !== 'file') return;
    const text = readFileSync(join(this.projectRoot, rel), 'utf8');
    const found = findBlock(text);
    const range = found.status === 'ok' && !found.edited ? found
      : found.status === 'none' ? findLegacyBlock(text) : null;
    if (!range) return;
    const rest = removeRange(text, range);
    const entry = index.get(rel);
    if (rest.trim() === '' && entry) {
      plan.removals.push({ rel, key: entry.key, hash: hashContent(text), ownerDir: rel, legacy: true });
    } else {
      plan.writes.push({ rel, reason: 'migrate', content: rest, baseline: hashContent(text), block: {}, dropKey: entry?.key });
    }
  }

  // A config da política é do usuário: criada quando ausente, nunca sobrescrita.
  // Os scripts de hook são do Reversa: seguem a regra dos demais arquivos instalados.
  planPolicyAssets(index = new Map()) {
    const plan = this._emptyPlan();
    const pairs = [];
    if (existsSync(join(TEMPLATES_DIR, 'reversa-config.json'))) pairs.push(['reversa-config.json', '.reversa/reversa-config.json']);
    const hooksDir = join(TEMPLATES_DIR, 'hooks');
    if (existsSync(hooksDir)) {
      for (const file of readdirSync(hooksDir)) {
        if (statSync(join(hooksDir, file)).isFile()) pairs.push([`hooks/${file}`, `.reversa/hooks/${file}`]);
      }
    }
    for (const [template, rel] of pairs) {
      if (pathState(this.projectRoot, rel) === 'missing') {
        plan.writes.push({ rel, reason: 'new', content: this._template(template) });
      } else if (rel.startsWith('.reversa/hooks/')) {
        this._planContent(plan, rel, this._template(template), index);
      }
    }
    return plan;
  }

  // Executa as escritas e remoções de um plano e registra o que escreveu.
  applyPlan(plan, index) {
    const written = [];
    const removed = [];
    for (const write of plan.writes) {
      const hash = 'baseline' in write ? write.baseline
        : write.reason === 'refresh' ? index.get(write.rel).hash : undefined;
      if (!matchesBaseline(this.projectRoot, write.rel, hash)) {
        console.log(`  Kept ${write.rel} (changed since preview)`);
        continue;
      }
      const dest = join(this.projectRoot, write.rel);
      this._mkdir(dirname(dest));
      if (write.backup && !this.backup) this.replaced++;
      else if (write.backup) {
        // The backup must land in a plain new path inside the project: no symlink on the way, nothing overwritten.
        const backupDir = this.backupDir ?? `${UPDATE_BACKUPS}/${backupStamp()}`;
        const copyRel = `${backupDir}/${write.rel}`;
        if (pathState(this.projectRoot, copyRel) !== 'missing') {
          console.log(`  Kept ${write.rel} (cannot back it up to ${copyRel})`);
          continue;
        }
        const copy = join(this.projectRoot, copyRel);
        this._mkdir(dirname(copy));
        copyFileSync(dest, copy, constants.COPYFILE_EXCL);
        this.backupDir = backupDir;
        this.replaced++;
      }
      if (write.src) {
        copyFileSync(write.src, dest);
        if (write.executable && process.platform !== 'win32') chmodSync(dest, 0o755);
      } else {
        writeFileSync(dest, write.content, 'utf8');
      }
      written.push(write);
      if (write.block) {
        // Blocos com marcas e textos migrados ficam fora do manifest.
        if (write.block.mode) this.entryBlocks[write.rel] = write.block;
      } else if (write.ownerDir) {
        // Skills: o diretório vai para created_files, os arquivos para o manifest.
        this._register(join(this.projectRoot, write.ownerDir));
        const rel = this._rel(dest);
        if (!this.manifestPaths.includes(rel)) this.manifestPaths.push(rel);
      } else {
        this._register(dest);
      }
    }

    for (const removal of plan.removals) {
      if (!matchesBaseline(this.projectRoot, removal.rel, removal.hash)) {
        console.log(`  Kept ${removal.rel} (changed since preview)`);
        continue;
      }
      unlinkSync(join(this.projectRoot, removal.rel));
      removed.push(removal);
      // Subpastas do skill que ficaram vazias; a pasta do skill permanece.
      let dir = removal.rel.slice(0, removal.rel.lastIndexOf('/'));
      while (isUnder(dir, removal.ownerDir) && (removal.retired || dir !== removal.ownerDir)) {
        if (!pruneEmpty(join(this.projectRoot, dir))) break;
        dir = dir.slice(0, dir.lastIndexOf('/'));
      }
    }
    // Untracked files that already equal the bundle: take ownership without writing.
    const adopted = [];
    for (const item of plan.adopted ?? []) {
      if (!matchesBaseline(this.projectRoot, item.rel, item.hash)) continue;
      this._register(join(this.projectRoot, item.ownerDir));
      if (!this.manifestPaths.includes(item.rel)) this.manifestPaths.push(item.rel);
      adopted.push(item);
    }
    return { written, removed, adopted };
  }

  // Compresses the staged backup of this run into one archive. Returns its path, or null.
  finalizeBackup() {
    this.backupArchive = compressBackup(this.projectRoot, this.backupDir) ?? this.backupArchive ?? null;
    return this.backupArchive;
  }

  planGitignore(outputFolder) {
    const plan = this._emptyPlan();
    const rel = '.gitignore';
    const type = pathState(this.projectRoot, rel);
    if (type !== 'file' && type !== 'missing') {
      plan.kept.push({ rel, reason: 'not a regular file' });
      return plan;
    }
    const before = type === 'file' ? readFileSync(join(this.projectRoot, rel), 'utf8') : '';
    const current = new Set(before.split(/\r?\n/));
    const patterns = ['/.reversa/config.user.toml', '/.reversa/session.lock/',
      '/.reversa/_backup/', '/_reversa_backup/', '/.reversa/context/delegations/*.json'];
    if (outputFolder) patterns.push(`/${outputFolder.replace(/[\\*?[\]]/g, '\\$&')}/`);
    const missing = patterns.filter(pattern => !current.has(pattern) && !current.has(pattern.slice(1)));
    if (missing.length) {
      const eol = before.includes('\r\n') ? '\r\n' : '\n';
      const separator = before.length ? `${before.endsWith('\n') ? '' : eol}${eol}` : '';
      plan.writes.push({ rel, reason: type === 'file' ? 'refresh' : 'new', block: {},
        baseline: type === 'file' ? hashContent(before) : undefined,
        content: `${before}${separator}${['# Reversa local files', ...missing, ''].join(eol)}` });
    }
    return plan;
  }

  // Salva a lista de arquivos criados em state.json
  saveCreatedFiles(fields) {
    const statePath = join(this.projectRoot, '.reversa', 'state.json');
    if (!existsSync(statePath)) return;
    const state = readJsonSafe(statePath);
    Object.assign(state, fields);
    state.created_files = [...new Set([...(state.created_files ?? []), ...this.createdFiles])];
    state.entry_blocks = { ...(state.entry_blocks ?? {}), ...this.entryBlocks };
    writeFileSync(statePath, JSON.stringify(state, null, 2), 'utf8');
  }
}
