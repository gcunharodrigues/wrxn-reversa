// Runs the legacy edit policy hook as a subprocess, the way a harness calls it.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HOOK = fileURLToPath(new URL('../templates/hooks/check-legacy-policy.mjs', import.meta.url));
const root = mkdtempSync(join(tmpdir(), 'reversa-policy-'));
const outside = mkdtempSync(join(tmpdir(), 'reversa-policy-outside-'));

// Returns true when the hook lets the write through.
// The target is created first unless `fresh` is set: the policy protects files that already exist.
function allowed(file, config, { fresh = false } = {}) {
  mkdirSync(join(root, '.reversa'), { recursive: true });
  const target = join(root, file);
  if (fresh) rmSync(target, { force: true });
  else if (!file.startsWith('.reversa/')) { mkdirSync(dirname(target), { recursive: true }); writeFileSync(target, 'existing\n'); }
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

  // A file that does not exist yet is not legacy: creating it is always allowed.
  assert.ok(allowed('src/new-file.js', undefined, { fresh: true }));
  assert.ok(allowed('src/new-file.js', { version: 1, allowLegacyEdits: false }, { fresh: true }));
  assert.ok(!allowed('src/new-file.js', { version: 1, allowLegacyEdits: false }));

  // A Reversa folder below the root (a reconstruction folder) is writable too.
  assert.ok(allowed('rebuild/_reversa_sdd/reconstruction-plan.md'));
  assert.ok(!allowed('rebuild/src/config.js'));

  // `**/` matches zero or more folders, `*` stays inside one folder.
  assert.ok(allowed('src/a.js', open(['src/**/*.js'])));
  assert.ok(allowed('src/deep/er/a.js', open(['src/**/*.js'])));
  assert.ok(allowed('src/deep/a.js', open(['src/**'])));
  assert.ok(!allowed('lib/a.js', open(['src/**/*.js'])));
  assert.ok(!allowed('src/deep/a.js', open(['src/*.js'])));
  assert.ok(!allowed('src/a.ts', open(['src/**/*.js'])));
  // Patterns that leave the root are ignored: an all-invalid list blocks.
  assert.ok(!allowed('src/a.js', open(['../**', '/etc/**'])));

  // The repository registry of a hub is owner-only, like the policy file.
  assert.ok(!allowed('.reversa/repositories.json', open([])));
  assert.ok(!allowed('.reversa/repositories.json', open([]), { fresh: true }));
  console.log('  ✓ legacy edit policy hook');

  // The policy of the repository where the file lives applies, whatever the session folder is.
  // A satellite keeps its Reversa files only in `.reversa/`.
  const hub = join(root, 'hub');
  const satellite = join(root, 'shop-web');
  const install = (dir, config, state) => {
    mkdirSync(join(dir, '.reversa'), { recursive: true });
    writeFileSync(join(dir, '.reversa', 'reversa-config.json'), JSON.stringify(config));
    if (state) writeFileSync(join(dir, '.reversa', 'state.json'), JSON.stringify(state));
  };
  const write = (cwd, file, { fresh = false } = {}) => {
    if (!fresh) { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, 'existing\n'); }
    const run = spawnSync(process.execPath, [HOOK], {
      input: JSON.stringify({ tool_name: 'Edit', cwd, tool_input: { file_path: file } }), encoding: 'utf8', timeout: 5000,
    });
    return run.status === 0 && !/"permissionDecision":\s*"deny"/.test(run.stdout);
  };
  install(hub, open([]), { role: 'standalone' });
  install(satellite, { version: 1, allowLegacyEdits: false }, { role: 'satellite' });
  assert.ok(write(hub, join(hub, 'src/a.js')));
  assert.ok(!write(hub, join(satellite, 'src/a.js')));
  assert.ok(write(hub, join(satellite, 'src/new.js'), { fresh: true }));
  assert.ok(write(hub, join(satellite, '.reversa/context/notes.md')));
  assert.ok(!write(hub, join(satellite, '_reversa_sdd/domain.md')));
  assert.ok(!write(hub, join(satellite, '_reversa_forward/001/actions.md')));
  assert.ok(!write(hub, join(satellite, '.reversa/reversa-config.json')));
  assert.ok(!write(satellite, join(hub, '.reversa/repositories.json')));
  // A standalone installation keeps its output folders writable.
  assert.ok(write(satellite, join(hub, '_reversa_sdd/domain.md')));
  install(satellite, open(['src/**']), { role: 'satellite' });
  assert.ok(write(hub, join(satellite, 'src/a.js')));
  assert.ok(!write(hub, join(satellite, 'lib/a.js')));
  // A file under no installation and outside the session folder stays outside the policy.
  assert.ok(write(hub, join(outside, 'elsewhere/a.js')));
  console.log('  ✓ legacy edit policy hook: nearest installation and satellite folders');

  // The owner-only files are denied at any depth and in any letter case.
  assert.ok(!write(hub, join(hub, 'src/.reversa/reversa-config.json'), { fresh: true }));
  assert.ok(!write(hub, join(hub, 'a/b/.reversa/repositories.json'), { fresh: true }));
  assert.ok(!write(hub, join(hub, '.Reversa/Reversa-Config.json'), { fresh: true }));
  assert.ok(!write(hub, join(hub, '.REVERSA/repositories.JSON'), { fresh: true }));
  // A `.reversa` folder without `state.json` is not an installation: the satellite's policy still applies below it.
  mkdirSync(join(satellite, 'lib/.reversa'), { recursive: true });
  writeFileSync(join(satellite, 'lib/.reversa/reversa-config.json'), JSON.stringify(open([])));
  assert.ok(!write(hub, join(satellite, 'lib/a.js')));
  // A link is resolved before the policy is chosen: a hub folder that points into the satellite gets the satellite's policy.
  symlinkSync(join(satellite, 'lib'), join(hub, 'linked-lib'), 'dir');
  assert.ok(!write(hub, join(hub, 'linked-lib/a.js')));
  console.log('  ✓ legacy edit policy hook: owner-only files, installation roots, and links');
} finally {
  rmSync(root, { recursive: true, force: true });
  rmSync(outside, { recursive: true, force: true });
}
