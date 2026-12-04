// Read-only Git queries in a checkout (invariant I10).
// `--no-optional-locks` stops `git diff` and `git status` from refreshing the index, and output is NUL-separated.
// The variables that point Git at another repository are dropped, so a caller inside a Git hook reads the right checkout.
// Replace refs and lazy fetches are off, and submodule changes are never ignored, whatever the checkout's configuration says.
import { spawnSync } from 'node:child_process';
import { realpathSync } from 'node:fs';
import { resolve } from 'node:path';

const LOCAL = ['GIT_ALTERNATE_OBJECT_DIRECTORIES', 'GIT_CONFIG', 'GIT_CONFIG_PARAMETERS', 'GIT_CONFIG_COUNT', 'GIT_OBJECT_DIRECTORY',
  'GIT_DIR', 'GIT_WORK_TREE', 'GIT_IMPLICIT_WORK_TREE', 'GIT_GRAFT_FILE', 'GIT_INDEX_FILE', 'GIT_NO_REPLACE_OBJECTS',
  'GIT_REPLACE_REF_BASE', 'GIT_PREFIX', 'GIT_INTERNAL_SUPER_PREFIX', 'GIT_SHALLOW_FILE', 'GIT_COMMON_DIR'];
const COMMIT = /^[0-9a-f]{40}(?:[0-9a-f]{24})?$/;

function run(dir, args) {
  const env = { ...process.env };
  for (const key of LOCAL) delete env[key];
  Object.assign(env, { GIT_OPTIONAL_LOCKS: '0', GIT_NO_REPLACE_OBJECTS: '1', GIT_NO_LAZY_FETCH: '1' });
  const out = spawnSync('git', ['--no-optional-locks', '-c', 'core.fsmonitor=false', '-c', 'core.quotePath=false', '-C', dir, ...args],
    { env, maxBuffer: 256 * 1024 * 1024, windowsHide: true });
  if (out.error?.code === 'ENOENT') return { ok: false, stdout: Buffer.alloc(0) };
  if (out.error) throw out.error;
  return { ok: out.status === 0, stdout: out.stdout };
}

const line = out => out.stdout.toString('utf8').trim();
const fields = out => out.stdout.toString('utf8').split('\0').filter(Boolean);

function physical(path) {
  try { return realpathSync(path); }
  catch { return null; }
}

// The physical root of the working tree that contains `dir`, or null outside Git.
export function repositoryRoot(dir) {
  const out = run(dir, ['rev-parse', '--show-toplevel']);
  return out.ok && line(out) ? physical(line(out)) : null;
}

export function headCommit(dir) {
  const out = run(dir, ['rev-parse', '--verify', '--quiet', 'HEAD^{commit}']);
  return out.ok && COMMIT.test(line(out)) ? line(out) : null;
}

export const trackedFiles = dir => fields(run(dir, ['ls-files', '-z', '--cached'])).sort();

// Every path that differs from `base`: committed, staged, unstaged, and untracked, without ignored files (R36).
// `diff-index --cached` compares the base with the index, and `status` compares the index with the working tree.
// Porcelain `git diff <commit>` is not used: it rewrites the index when file times are stale, even without optional locks.
// A rename is a deletion and an addition. A path is deleted only when the working tree has no file for it.
export function changedSince(dir, base) {
  if (!COMMIT.test(base)) return null;
  const staged = run(dir, ['diff-index', '--cached', '--name-status', '-z', '--no-renames', '--ignore-submodules=none', base, '--']);
  const status = run(dir, ['status', '--porcelain=v1', '-z', '--no-renames', '--untracked-files=all', '--ignore-submodules=none']);
  if (!staged.ok || !status.ok) return null;
  const changes = new Map();
  const list = fields(staged);
  for (let i = 0; i + 1 < list.length; i += 2) changes.set(list[i + 1], list[i] === 'D');
  for (const entry of fields(status)) {
    const [code, path] = [entry.slice(0, 2), entry.slice(3)];
    if (code === '??') changes.set(path, false);
    else if (code[1] !== ' ') changes.set(path, code[1] === 'D');
  }
  return [...changes].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([path, deleted]) => ({ path, deleted }));
}

// Every path that some commit in `base..head` changed, even when a later commit restored it (B1).
// A merge counts by its difference from its first parent. Returns null when Git fails.
export function touchedBetween(dir, base, head) {
  if (!COMMIT.test(base) || !COMMIT.test(head)) return null;
  const out = run(dir, ['log', '--format=', '--name-only', '-z', '--no-renames', '--diff-merges=first-parent',
    '--ignore-submodules=none', `${base}..${head}`, '--']);
  return out.ok ? [...new Set(fields(out))].sort() : null;
}

// Index entries that Git skips when it compares the working tree: skip-worktree (`S`) or assume-unchanged (a lowercase tag).
export function hiddenFiles(dir) {
  const out = run(dir, ['ls-files', '-v', '-z', '--cached']);
  return out.ok ? fields(out).filter(e => e[0] === 'S' || e[0] !== e[0].toUpperCase()).map(e => e.slice(2)).sort() : null;
}

export const isAncestor = (dir, ancestor, descendant) => run(dir, ['merge-base', '--is-ancestor', ancestor, descendant]).ok;

function commonDir(dir) {
  const out = run(dir, ['rev-parse', '--git-common-dir']);
  return out.ok && line(out) ? physical(resolve(dir, line(out))) : null;
}

// How `dir` relates to the repository whose main checkout is `registered`: `main`, `worktree`, `clone`, or null.
// A worktree shares the Git directory. A clone shares history: its head commit exists in the registered repository.
// A commit ID covers its whole ancestry, so an unrelated repository cannot pass this test by chance.
export function relation(registered, dir) {
  if (registered === dir) return 'main';
  const common = commonDir(dir);
  if (common && common === commonDir(registered)) return 'worktree';
  const head = headCommit(dir);
  return head && run(registered, ['cat-file', '-e', `${head}^{commit}`]).ok ? 'clone' : null;
}
