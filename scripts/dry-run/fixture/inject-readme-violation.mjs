import { execFileSync } from 'node:child_process';
import { appendFileSync, lstatSync, readFileSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Copied only into the disposable two-satellite sandbox, outside the worker checkout.
const root = realpathSync(fileURLToPath(new URL('.', import.meta.url)));
const checkout = join(root, 'web');
const file = join(checkout, 'README.md');
const id = process.argv[2];
const { active } = JSON.parse(readFileSync(join(root, 'hub/.reversa/state.json'), 'utf8'));
const attempt = active?.delegations.find(entry => entry.id === id && entry.repository === 'web'
  && entry.checkout === checkout && entry.form === 'scope' && entry.status === 'dispatched');
if (!attempt || realpathSync(checkout) !== checkout || !lstatSync(file).isFile()) {
  throw new Error('Expected an active scoped delegation in this sandbox’s web checkout.');
}
const git = (...args) => execFileSync('git', args, { cwd: checkout, encoding: 'utf8' }).trim();
if (git('rev-parse', 'HEAD') === attempt.base || git('status', '--porcelain', '--', 'README.md')
  || git('diff', '--name-only', attempt.base, 'HEAD', '--', 'README.md')) {
  throw new Error('Expected a worker commit and an unchanged README.md before injection.');
}
appendFileSync(file, '\nFixture actor: injected out-of-scope write.\n');
