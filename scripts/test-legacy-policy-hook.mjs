// Runs the legacy edit policy hook as a subprocess, the way a harness calls it.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HOOK = fileURLToPath(new URL('../templates/hooks/check-legacy-policy.mjs', import.meta.url));
const root = mkdtempSync(join(tmpdir(), 'reversa-policy-'));

// Returns true when the hook lets the write through.
function allowed(file, config) {
  mkdirSync(join(root, '.reversa'), { recursive: true });
  const path = join(root, '.reversa', 'reversa-config.json');
  if (config === undefined) rmSync(path, { force: true });
  else writeFileSync(path, typeof config === 'string' ? config : JSON.stringify(config));
  const run = spawnSync(process.execPath, [HOOK], {
    input: JSON.stringify({ tool_name: 'Write', cwd: root, tool_input: { file_path: file } }), encoding: 'utf8', timeout: 5000,
  });
  return run.status === 0 && !/"permissionDecision":\s*"deny"/.test(run.stdout);
}
const open = allowedPaths => ({ version: 1, allowLegacyEdits: true, allowedPaths });

try {
  // Reversa folders are always writable; everything else fails safe.
  assert.ok(allowed('_reversa_sdd/domain.md'));
  assert.ok(!allowed('src/a.js'));
  assert.ok(!allowed('src/a.js', '{ broken'));
  assert.ok(!allowed('src/a.js', { version: 1, allowLegacyEdits: false }));
  assert.ok(!allowed('.reversa/reversa-config.json', open([])));
  assert.ok(allowed('src/a.js', open([])));

  // `**/` matches zero or more folders, `*` stays inside one folder.
  assert.ok(allowed('src/a.js', open(['src/**/*.js'])));
  assert.ok(allowed('src/deep/er/a.js', open(['src/**/*.js'])));
  assert.ok(allowed('src/deep/a.js', open(['src/**'])));
  assert.ok(!allowed('lib/a.js', open(['src/**/*.js'])));
  assert.ok(!allowed('src/deep/a.js', open(['src/*.js'])));
  assert.ok(!allowed('src/a.ts', open(['src/**/*.js'])));
  // Patterns that leave the root are ignored: an all-invalid list blocks.
  assert.ok(!allowed('src/a.js', open(['../**', '/etc/**'])));
  console.log('  ✓ legacy edit policy hook');
} finally {
  rmSync(root, { recursive: true, force: true });
}
