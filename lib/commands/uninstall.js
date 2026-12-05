import { constants, copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, unlinkSync, writeFileSync } from 'fs';
import { basename, dirname, join, resolve } from 'path';
import { checkExistingInstallation } from '../installer/validator.js';
import { loadManifest, hashFile, hashContent, indexManifest, isUnder, normalizeRel } from '../installer/manifest.js';
import { isSafeRel, pathState, walkTree, pruneEmpty } from '../installer/reconcile.js';
import { ENGINES } from '../installer/detector.js';
import { findBlock, removeRange } from '../installer/entry-block.js';
import { applyWhenIdle, idlePreview } from '../installer/checkout-guard.js';
import { listAllAgents } from '../installer/prompts.js';
import { CANONICAL_SKILLS_DIR, ownedMirror, skillRoots } from '../installer/skill-layout.js';
import { UNINSTALL_BACKUPS, backupStamp, compressBackup } from '../installer/backup.js';
import { applyRecoveryHooks, planRecoveryHooks, recoveryEngines } from '../installer/recovery-hooks.js';

const STATE = '.reversa/state.json';
const MANIFEST = '.reversa/_config/files-manifest.json';
const BOOKKEEPING = new Set([STATE, '.reversa/version', MANIFEST, '.reversa/_config/manifest.yaml']);
const PROJECT_CONFIG = new Set([
  '.reversa/config.toml', '.reversa/config.user.toml', '.reversa/reversa-config.json', '.reversa/setup.json',
]);
const SKILL_ROOTS = new Set(skillRoots(ENGINES));

export default async function uninstall() {
  const { default: chalk } = await import('chalk');
  const { default: inquirer } = await import('inquirer');
  const projectRoot = resolve(process.cwd());
  console.log(chalk.bold('\n  Reversa: Uninstall\n'));

  const existing = pathState(projectRoot, STATE) === 'file' && checkExistingInstallation(projectRoot);
  if (!existing?.installed) {
    console.log(chalk.yellow('  No readable Reversa installation in this directory.'));
    return;
  }
  const preview = idlePreview(projectRoot, chalk);
  if (!preview) return;
  const { state } = existing;
  const recovery = planRecoveryHooks(projectRoot, state, { disable: recoveryEngines });
  for (const warning of recovery.warnings) console.log(chalk.yellow(`  ${warning}`));
  for (const { rel } of recovery.operations) console.log(`  Remove Reversa recovery registration from ${rel}`);
  // The hub keeps its registry entry until the owner removes it there.
  const coordinator = state.coordinator;
  if (state.role === 'satellite' && coordinator?.path) {
    console.log(chalk.yellow(`  This satellite is registered in the hub ${coordinator.path}: run \`repo remove ${coordinator['repository-id']}\` in the hub too.`));
  }
  const index = pathState(projectRoot, MANIFEST) === 'file'
    ? indexManifest(loadManifest(projectRoot))
    : new Map();
  const roots = new Set((state.created_files ?? []).filter(path => typeof path === 'string').map(normalizeRel));
  const output = state.output_folder ?? '_reversa_sdd';
  const outputRel = typeof output === 'string' ? normalizeRel(output).replace(/\/+$/, '') : '';
  const safeOutput = isSafeRel(outputRel) && !isUnder(outputRel, '.reversa') && !isUnder(outputRel, '.git')
    && ![...roots].some(rel => isUnder(rel, outputRel) || isUnder(outputRel, rel));

  const toRemove = new Set();
  const kept = new Set();
  const dirs = new Set();
  const links = state.skill_links ?? {};
  const mirrors = new Set();
  const toUnlink = new Map();
  const bundled = new Set(listAllAgents());
  for (const rel of Object.keys(links)) {
    const dir = normalizeRel(dirname(rel));
    const id = basename(rel);
    if (!isSafeRel(rel) || dir === CANONICAL_SKILLS_DIR || !SKILL_ROOTS.has(dir) || !bundled.has(id)) continue;
    mirrors.add(rel);
    const canonical = `${CANONICAL_SKILLS_DIR}/${id}`;
    const before = ownedMirror(projectRoot, rel, canonical, links);
    if (before) toUnlink.set(rel, { canonical, before });
    else if (pathState(projectRoot, rel) !== 'missing') kept.add(rel);
  }
  // The canonical discovery root can alias a physical directory elsewhere in
  // the checkout. Use the recorded roots and hashes, not today's link target.
  const parentsWithOwnedFiles = new Set();
  for (const rel of index.keys()) {
    for (let dir = normalizeRel(dirname(rel)); isSafeRel(dir); dir = normalizeRel(dirname(dir))) {
      if (roots.has(dir) && bundled.has(basename(dir))) parentsWithOwnedFiles.add(dir);
    }
  }
  // Skill folders that belong to Reversa: a bundled ID, or a folder an earlier bundle installed.
  // Everything inside goes, whatever its version; the optional backup keeps a copy.
  const skillFolders = new Set();
  const unrecorded = [];
  // Folders with an install record: listed in created_files, or holding a manifest entry.
  const recordedFolders = new Set(roots);
  for (const path of index.keys()) {
    const parts = path.split('/');
    for (let depth = 1; depth < parts.length; depth++) recordedFolders.add(parts.slice(0, depth).join('/'));
  }
  for (const root of SKILL_ROOTS) {
    if (!isSafeRel(root) || pathState(projectRoot, root) !== 'dir') continue;
    for (const entry of readdirSync(join(projectRoot, root), { withFileTypes: true })) {
      const rel = `${root}/${entry.name}`;
      if (!entry.isDirectory() || mirrors.has(rel)) continue;
      if (recordedFolders.has(rel)) skillFolders.add(rel);
      else if (bundled.has(entry.name)) unrecorded.push(rel);
    }
  }
  // A folder with a Reversa skill name and no install record can be an old bundle or the user's own skill.
  if (unrecorded.length > 0) {
    console.log(chalk.yellow('  These folders have the name of a Reversa skill but no install record:'));
    for (const rel of unrecorded) console.log(chalk.yellow(`    ${rel}/`));
    const { removeUnrecorded } = await inquirer.prompt([{
      prefix: '',
      type: 'confirm',
      name: 'removeUnrecorded',
      message: '\nRemove these folders too? Answer no if another tool installed them.',
      default: true,
    }]);
    for (const rel of unrecorded) (removeUnrecorded ? skillFolders : kept).add(rel);
  }
  const inSkillFolder = rel => {
    for (let dir = normalizeRel(dirname(rel)); isSafeRel(dir); dir = normalizeRel(dirname(dir))) {
      if (skillFolders.has(dir)) return true;
    }
    return false;
  };
  // Paths that only Reversa writes: removed even when edited or from an older bundle.
  // A shared file such as .gitignore or a legacy instruction file still needs an intact hash.
  const REVERSA_ONLY = /(^|\/)(rules\/(reversa|impeccable)\.md|agents\/impeccable[-_][^/]+)$/;
  const reversaOnly = rel => isUnder(rel, '.reversa') || inSkillFolder(rel) || REVERSA_ONLY.test(rel);
  const isOwned = rel => BOOKKEEPING.has(rel) || (!PROJECT_CONFIG.has(rel) && (inSkillFolder(rel)
    || (index.has(rel) && (reversaOnly(rel) || hashFile(join(projectRoot, rel)) === index.get(rel).hash))));
  const baseline = new Map();
  const classify = (rel, type) => {
    if (type === 'file' && isOwned(rel)) {
      toRemove.add(rel);
      baseline.set(rel, hashFile(join(projectRoot, rel)));
    } else if (type !== 'missing') kept.add(rel);
  };
  const inspect = (rel, walk) => {
    const type = pathState(projectRoot, rel);
    if (type !== 'dir' || !walk) {
      classify(rel, type);
      return;
    }
    for (const leaf of walkTree(join(projectRoot, rel))) {
      const path = `${rel}/${leaf.rel}`;
      if (leaf.rel.includes('\\')) kept.add(path);
      else classify(path, pathState(projectRoot, path));
    }
  };
  inspect('.reversa', true);
  // Blocos com marcas em arquivos compartilhados: sai só o bloco.
  const blocks = [];
  const blockFiles = new Set();
  for (const [rel, record] of Object.entries(state.entry_blocks ?? {})) {
    if (!isSafeRel(rel)) continue;
    blockFiles.add(normalizeRel(rel));
    if (pathState(projectRoot, rel) !== 'file') continue;
    const text = readFileSync(join(projectRoot, rel), 'utf8');
    const found = findBlock(text);
    if (found.status !== 'ok' || found.edited) {
      if (found.status !== 'none') kept.add(rel);
      continue;
    }
    const next = removeRange(text, found);
    blocks.push({ rel, hash: hashContent(text), next: next.trim() === '' && record?.mode === 'created' ? null : next });
  }
  for (const rel of skillFolders) inspect(rel, true);
  for (const rel of roots) {
    if (blockFiles.has(rel) || mirrors.has(rel) || skillFolders.has(rel)) continue;
    if (!isSafeRel(rel) || isUnder(rel, '.git')) kept.add(rel);
    else if (!isUnder(rel, '.reversa')) inspect(rel, (SKILL_ROOTS.has(normalizeRel(dirname(rel))) && !index.has(rel)) || parentsWithOwnedFiles.has(rel));
  }

  for (const { rel, next } of blocks) {
    console.log(next === null ? `  Remove ${rel}` : `  Remove Reversa block from ${rel} (your text stays)`);
  }

  for (const rel of toRemove) console.log(`  Remove ${rel}`);
  for (const rel of toUnlink.keys()) console.log(`  Unlink ${rel}`);
  for (const rel of kept) console.log(chalk.yellow(`  Keep ${rel}`));
  if (safeOutput && pathState(projectRoot, outputRel) === 'dir') {
    console.log(`  ${outputRel}/ (asked separately)`);
  } else if (!safeOutput || pathState(projectRoot, outputRel) !== 'missing') {
    console.log(chalk.yellow(`  Keep ${output} (unsafe or overlapping specs path)`));
  }

  const { confirmed } = await inquirer.prompt([{
    prefix: '',
    type: 'input',
    name: 'confirmed',
    message: '\nType "remove" to confirm uninstallation:',
    validate: value => value === 'remove' || 'Type exactly "remove" to confirm.',
  }]);
  if (confirmed !== 'remove') {
    console.log(chalk.gray('\n  Uninstallation cancelled.\n'));
    return;
  }
  const { backup } = await inquirer.prompt([{
    prefix: '',
    type: 'confirm',
    name: 'backup',
    message: '\nSave a backup copy of the removed files first?',
    default: true,
  }]);
  const backupDir = backup ? `${UNINSTALL_BACKUPS}/${backupStamp()}` : null;
  // Copies one file into the backup. Returns false when no safe copy is possible.
  const saveCopy = rel => {
    if (!backupDir) return true;
    const copyRel = `${backupDir}/${rel}`;
    if (pathState(projectRoot, copyRel) !== 'missing') return false;
    mkdirSync(dirname(join(projectRoot, copyRel)), { recursive: true });
    copyFileSync(join(projectRoot, rel), join(projectRoot, copyRel), constants.COPYFILE_EXCL);
    return true;
  };

  await applyWhenIdle(projectRoot, preview, chalk, async () => {
    // Remove exact registrations first; ambiguous files were reported in the preview.
    applyRecoveryHooks(projectRoot, recovery);
    let removed = recovery.operations.length;
    let errors = 0;
    for (const { rel, hash, next } of blocks) {
      try {
        if (pathState(projectRoot, rel) !== 'file' || hashFile(join(projectRoot, rel)) !== hash) {
          console.log(chalk.yellow(`  Kept ${rel} (changed since preview)`));
          continue;
        }
        if (next === null) unlinkSync(join(projectRoot, rel));
        else writeFileSync(join(projectRoot, rel), next, 'utf8');
        removed++;
      } catch (err) {
        console.error(chalk.red(`  Error updating ${rel}: ${err.message}`));
        errors++;
      }
    }
    for (const [rel, { canonical, before }] of toUnlink) {
      try {
        const current = ownedMirror(projectRoot, rel, canonical, links);
        if (!current || current.type !== before.type) {
          console.log(chalk.yellow(`  Kept ${rel} (changed since preview)`));
          continue;
        }
        unlinkSync(join(projectRoot, rel));
        dirs.add(normalizeRel(dirname(rel)));
        removed++;
      } catch (err) {
        console.error(chalk.red(`  Error unlinking ${rel}: ${err.message}`));
        errors++;
      }
    }
    // Installation records go last, and only when nothing was left behind: a second run can then finish the job.
    let incomplete = false;
    const ordered = [...toRemove].sort((a, b) => BOOKKEEPING.has(a) - BOOKKEEPING.has(b));
    for (const rel of skillFolders) dirs.add(rel);
    for (const rel of ordered) {
      try {
        if (BOOKKEEPING.has(rel) && (incomplete || errors > 0)) {
          console.log(chalk.yellow(`  Kept ${rel} (some files stayed; run uninstall again after resolving them)`));
          continue;
        }
        if (pathState(projectRoot, rel) !== 'file' || hashFile(join(projectRoot, rel)) !== baseline.get(rel)) {
          console.log(chalk.yellow(`  Kept ${rel} (changed since preview)`));
          incomplete = true;
          continue;
        }
        if (!saveCopy(rel)) {
          console.log(chalk.yellow(`  Kept ${rel} (cannot back it up)`));
          incomplete = true;
          continue;
        }
        unlinkSync(join(projectRoot, rel));
        let dir = normalizeRel(dirname(rel));
        while (isUnder(dir, '.reversa') || [...roots, ...skillFolders].some(root => isUnder(dir, root))) {
          if (dirs.has(dir)) break;
          dirs.add(dir);
          dir = normalizeRel(dirname(dir));
        }
        removed++;
      } catch (err) {
        console.error(chalk.red(`  Error removing ${rel}: ${err.message}`));
        errors++;
      }
    }
    for (const rel of [...dirs].sort((a, b) => b.length - a.length)) {
      try {
        if (pathState(projectRoot, rel) === 'dir') pruneEmpty(join(projectRoot, rel));
      } catch (err) {
        console.error(chalk.red(`  Error removing empty directory ${rel}: ${err.message}`));
        errors++;
      }
    }

    if (safeOutput && pathState(projectRoot, outputRel) === 'dir') {
      const { removeOutput } = await inquirer.prompt([{
        prefix: '',
        type: 'confirm',
        name: 'removeOutput',
        message: `\nAlso remove the specifications folder ${outputRel}/?`,
        default: false,
      }]);
      if (removeOutput && pathState(projectRoot, outputRel) === 'dir') {
        try {
          rmSync(join(projectRoot, outputRel), { recursive: true });
          console.log(`  Removed ${outputRel}/`);
        } catch (err) {
          console.error(chalk.red(`  Error removing ${outputRel}/: ${err.message}`));
          errors++;
        }
      } else {
        console.log(`  Kept ${outputRel}/`);
      }
    }

    const archive = compressBackup(projectRoot, backupDir);
    if (archive) console.log(`\n  Backup of the removed files: ${archive} (a new install offers to restore from it)`);
    console.log(`\n  ${removed} installation file(s) removed; ${errors} error(s).\n`);
    if (errors > 0) process.exitCode = 1;
  }, { prune: true });
}
