import {
  existsSync, mkdirSync, writeFileSync,
  readFileSync, cpSync, appendFileSync,
  readdirSync, statSync, chmodSync,
  copyFileSync, unlinkSync,
} from 'fs';
import { join, dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import { askMergeStrategy } from './prompts.js';
import { readJsonSafe } from '../utils/json-safe.js';
import { getPackageInfo } from '../utils/package-info.js';
import { renderPolicyBlock } from './policy.js';
import { hashFile, hashContent, normalizeRel, isUnder } from './manifest.js';
import { isSafeRel, pathState, walkTree, classifyTarget, matchesBaseline, pruneEmpty } from './reconcile.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, '..', '..');
const AGENTS_DIR = join(REPO_ROOT, 'agents');
const TEMPLATES_DIR = join(REPO_ROOT, 'templates');

export class Writer {
  constructor(projectRoot) {
    this.projectRoot = projectRoot;
    this.createdFiles = [];   // dirs + files — used by uninstall via state.json
    this.manifestPaths = [];  // files only — used to build SHA-256 manifest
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
        } else {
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

  // Instala os skills de um agente para uma engine
  async installSkill(agentId, skillsDir) {
    const src = join(AGENTS_DIR, agentId);
    const dest = join(this.projectRoot, skillsDir, agentId);

    if (!existsSync(src)) {
      console.warn(`  Agente não encontrado: ${agentId}`);
      return;
    }

    if (existsSync(dest)) return; // já instalado

    this._mkdir(dirname(dest));
    cpSync(src, dest, { recursive: true });
    this._restoreExecutables(join(dest, 'scripts'));
    this._register(dest);              // directory → uninstall tracking
    this._registerFilesInDir(dest);    // individual files → manifest tracking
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

  // Texto do arquivo de entrada de uma engine, ou null se ela não tem template.
  _renderEntry(engine, { outputFolder, forwardFolder } = {}) {
    if (!engine.entryFile || !engine.entryTemplate) return null;
    const templatePath = join(TEMPLATES_DIR, 'engines', engine.entryTemplate);
    if (!existsSync(templatePath)) return null;
    return readFileSync(templatePath, 'utf8')
      .replace('{{REVERSA_POLICY}}', renderPolicyBlock({ outputFolder, forwardFolder }));
  }

  // Instala o arquivo de entrada de uma engine (CLAUDE.md, AGENTS.md, etc.)
  async installEntryFile(engine, opts = {}) {
    const content = this._renderEntry(engine, opts);
    if (content === null) return;

    const destPath = join(this.projectRoot, engine.entryFile);

    if (!existsSync(destPath)) {
      this._mkdir(dirname(destPath));
      writeFileSync(destPath, content, 'utf8');
      this._register(destPath);
      return;
    }

    // Arquivo já existe — perguntar ao usuário (apenas merge ou skip)
    const strategy = await askMergeStrategy(engine.entryFile);

    if (strategy === 'merge') {
      appendFileSync(destPath, '\n\n---\n\n' + content, 'utf8');
      // Não registra em createdFiles — arquivo pré-existente
    }
    // 'skip' → não faz nada
  }

  // Cria a estrutura interna .reversa/
  createReversaDir(answers, version) {
    const reversaDir = join(this.projectRoot, '.reversa');
    const configDir = join(reversaDir, '_config');

    this._mkdir(reversaDir);
    this._mkdir(configDir);
    this._mkdir(join(reversaDir, 'context'));

    // Estrutura forward (templates de corpo, scripts, hooks, setup)
    this._installForwardAssets(reversaDir, answers, version);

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
    state.answer_mode = answers.answer_mode;
    state.output_folder = answers.output_folder;
    state.engines = answers.engines;
    state.agents = answers.agents;

    const statePath = join(reversaDir, 'state.json');
    this._writeNew(statePath, JSON.stringify(state, null, 2));

    // config.toml — rendered with actual selections
    const configTemplate = readFileSync(join(TEMPLATES_DIR, 'config.toml'), 'utf8');
    const agentsList = answers.agents.map(a => `  "${a}"`).join(',\n');
    const enginesList = answers.engines.map(e => `  "${e}"`).join(',\n');
    const config = configTemplate
      .replace('name = ""', `name = "${answers.project_name}"`)
      .replace('name = ""', `name = "${answers.user_name}"`)
      .replace('chat_language = "pt-br"', `chat_language = "${answers.chat_language}"`)
      .replace('doc_language = "pt-br"', `doc_language = "${answers.doc_language}"`)
      .replace('folder = "_reversa_sdd"', `folder = "${answers.output_folder}"`)
      .replace(
        /\[agents\]\r?\ninstalled = \[[\s\S]*?\]/,
        `[agents]\ninstalled = [\n${agentsList}\n]`
      )
      .replace('installed = []', `installed = [\n${enginesList}\n]`)
      .replace('answer_mode = "chat"', `answer_mode = "${answers.answer_mode}"`);

    this._writeNew(join(reversaDir, 'config.toml'), config);
    this._writeNew(join(reversaDir, 'config.user.toml'),
      readFileSync(join(TEMPLATES_DIR, 'config.user.toml'), 'utf8'));

    // plan.md
    const planTemplate = readFileSync(join(TEMPLATES_DIR, 'plan.md'), 'utf8');
    const plan = planTemplate
      .replace('{{PROJECT}}', answers.project_name)
      .replace('{{DATE}}', new Date().toISOString().split('T')[0]);

    this._writeNew(join(reversaDir, 'plan.md'), plan);

    // version
    this._writeNew(join(reversaDir, 'version'), version);

    // manifest.yaml
    this._writeNew(join(configDir, 'manifest.yaml'),
      `installation:\n  version: ${version}\n  installDate: ${new Date().toISOString()}\n  lastUpdated: ${new Date().toISOString()}\n\nengines:\n${answers.engines.map(e => `  - ${e}`).join('\n')}\n\nagents:\n${answers.agents.map(a => `  - ${a}`).join('\n')}\n`
    );
  }

  // Copia body templates, scripts, hooks.yml e setup.json forward para .reversa/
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
          writeFileSync(destFile, readFileSync(srcFile, 'utf8'), 'utf8');
          this._register(destFile);
        }
      }
    }

    // Scripts sh + ps → .reversa/scripts/{sh,ps}/
    for (const flavor of ['sh', 'ps']) {
      const scriptSrc = join(forwardSrc, 'scripts', flavor);
      const scriptDest = join(reversaDir, 'scripts', flavor);
      if (!existsSync(scriptSrc)) continue;
      this._mkdir(scriptDest);
      for (const file of readdirSync(scriptSrc)) {
        const srcFile = join(scriptSrc, file);
        const destFile = join(scriptDest, file);
        if (statSync(srcFile).isFile() && !existsSync(destFile)) {
          writeFileSync(destFile, readFileSync(srcFile, 'utf8'), 'utf8');
          this._register(destFile);
        }
      }
    }

    // hooks.yml → .reversa/hooks.yml
    const hooksSrc = join(forwardSrc, 'hooks.yml');
    const hooksDest = join(reversaDir, 'hooks.yml');
    if (existsSync(hooksSrc) && !existsSync(hooksDest)) {
      writeFileSync(hooksDest, readFileSync(hooksSrc, 'utf8'), 'utf8');
      this._register(hooksDest);
    }

    // setup.json → .reversa/setup.json (com placeholders)
    const setupSrc = join(forwardSrc, 'setup.json');
    const setupDest = join(reversaDir, 'setup.json');
    if (existsSync(setupSrc) && !existsSync(setupDest)) {
      const rendered = readFileSync(setupSrc, 'utf8')
        .replace('{{VERSION}}', version)
        .replace('{{INSTALLED_AT}}', new Date().toISOString())
        .replace('{{PROJECT_NAME}}', answers.project_name ?? '');
      writeFileSync(setupDest, rendered, 'utf8');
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
      this._writeNew(join(this.projectRoot, '.reversa', 'hooks', file), readFileSync(srcFile, 'utf8'));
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
    return { writes: [], kept: [], removals: [] };
  }

  _planContent(plan, rel, content, index) {
    const decision = classifyTarget(this.projectRoot, rel, index, hashContent(content));
    if (decision.action === 'write') plan.writes.push({ rel, reason: decision.reason, content });
    else if (decision.action === 'keep') plan.kept.push({ rel, reason: decision.reason });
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
      const srcFile = join(src, leaf.rel);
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
        plan.kept.push({ rel, reason: decision.reason });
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

  // Body templates, scripts e hooks.yml em .reversa/. setup.json fica de fora
  // de propósito: carrega dados do projeto (project-name, installed-at).
  planForwardAssets(index) {
    const plan = this._emptyPlan();
    const forwardSrc = join(TEMPLATES_DIR, 'forward');
    if (!existsSync(forwardSrc)) return plan;

    const pairs = [];
    const collect = (srcDir, destRel) => {
      if (!existsSync(srcDir)) return;
      for (const file of readdirSync(srcDir)) {
        const srcFile = join(srcDir, file);
        if (statSync(srcFile).isFile()) pairs.push([srcFile, `${destRel}/${file}`]);
      }
    };
    collect(join(forwardSrc, 'body'), '.reversa/templates');
    for (const flavor of ['sh', 'ps']) {
      collect(join(forwardSrc, 'scripts', flavor), `.reversa/scripts/${flavor}`);
    }
    const hooksSrc = join(forwardSrc, 'hooks.yml');
    if (existsSync(hooksSrc)) pairs.push([hooksSrc, '.reversa/hooks.yml']);

    for (const [srcFile, rel] of pairs) {
      this._planContent(plan, rel, readFileSync(srcFile, 'utf8'), index);
    }
    return plan;
  }

  // Arquivo de entrada de uma engine. Só entra no plano se foi o Reversa que
  // o criou (está no manifest): um arquivo mesclado ou pulado no install não
  // tem registro e não é tocado.
  planEntryFile(engine, opts, index) {
    const plan = this._emptyPlan();
    const content = this._renderEntry(engine, opts);
    if (content === null || !index.has(normalizeRel(engine.entryFile))) return plan;
    this._planContent(plan, engine.entryFile, content, index);
    return plan;
  }

  // Config da política e hooks: criados quando ausentes, nunca sobrescritos.
  planPolicyAssets() {
    const plan = this._emptyPlan();
    const pairs = [];
    const configSrc = join(TEMPLATES_DIR, 'reversa-config.json');
    if (existsSync(configSrc)) pairs.push([configSrc, '.reversa/reversa-config.json']);
    const hooksDir = join(TEMPLATES_DIR, 'hooks');
    if (existsSync(hooksDir)) {
      for (const file of readdirSync(hooksDir)) {
        const srcFile = join(hooksDir, file);
        if (statSync(srcFile).isFile()) pairs.push([srcFile, `.reversa/hooks/${file}`]);
      }
    }
    for (const [srcFile, rel] of pairs) {
      if (pathState(this.projectRoot, rel) === 'missing') {
        plan.writes.push({ rel, reason: 'new', content: readFileSync(srcFile, 'utf8') });
      }
    }
    return plan;
  }

  // Executa as escritas e remoções de um plano e registra o que escreveu.
  applyPlan(plan, index) {
    const removed = [];
    for (const write of plan.writes) {
      const hash = write.reason === 'refresh' ? index.get(write.rel).hash : undefined;
      if (!matchesBaseline(this.projectRoot, write.rel, hash)) {
        console.log(`  Kept ${write.rel} (changed since preview)`);
        continue;
      }
      const dest = join(this.projectRoot, write.rel);
      this._mkdir(dirname(dest));
      if (write.src) {
        copyFileSync(write.src, dest);
        if (write.executable && process.platform !== 'win32') chmodSync(dest, 0o755);
      } else {
        writeFileSync(dest, write.content, 'utf8');
      }
      if (write.ownerDir) {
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
    return removed;
  }

  // Adiciona _reversa_sdd/ e .reversa/config.user.toml ao .gitignore
  updateGitignore(outputFolder) {
    const gitignorePath = join(this.projectRoot, '.gitignore');
    const lines = [
      '',
      '# Reversa',
      '.reversa/config.user.toml',
      `${outputFolder}/`,
    ].join('\n');

    if (existsSync(gitignorePath)) {
      const existing = readFileSync(gitignorePath, 'utf8');
      if (!existing.includes('# Reversa')) {
        appendFileSync(gitignorePath, lines, 'utf8');
      }
    } else {
      writeFileSync(gitignorePath, lines.trimStart(), 'utf8');
      this._register(gitignorePath);
    }
  }

  // Salva a lista de arquivos criados em state.json
  saveCreatedFiles() {
    const statePath = join(this.projectRoot, '.reversa', 'state.json');
    if (!existsSync(statePath)) return;
    const state = readJsonSafe(statePath);
    state.created_files = [...new Set([...(state.created_files ?? []), ...this.createdFiles])];
    writeFileSync(statePath, JSON.stringify(state, null, 2), 'utf8');
  }
}
