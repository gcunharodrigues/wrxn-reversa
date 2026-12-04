// `repo add <id> <path>`, `repo remove <id>`, `repo list`: the owner's commands for the hub registry.
import { resolve } from 'path';
import { REGISTRY, RegistryError, addRepository, listRepositories, removeRepository } from '../installer/registry.js';

const USAGE = 'Usage: repo add <id> <path> | repo remove <id> | repo list';

export default async function repo(args = []) {
  const [verb, ...rest] = args;
  const arity = { add: 2, remove: 1, list: 0 }[verb];
  if (arity === undefined || rest.length !== arity) throw new Error(USAGE);
  const { default: chalk } = await import('chalk');
  const hubRoot = resolve(process.cwd());
  console.log(chalk.bold('\n  Reversa: Repositories\n'));
  try {
    if (verb === 'add') {
      const [id, path] = rest;
      const { entry, updated, warnings } = await addRepository(hubRoot, id, path);
      for (const warning of warnings) console.log(chalk.yellow(`  Note: ${warning}`));
      console.log(chalk.hex('#ffa203')(`  ${updated ? 'Updated' : 'Registered'} ${entry.id} → ${entry.path} in ${REGISTRY}.\n`));
    } else if (verb === 'remove') {
      const { entry, cleared } = await removeRepository(hubRoot, rest[0]);
      if (!cleared) console.log(chalk.yellow(`  ${entry.path} was not changed: it does not point to this hub under "${entry.id}".`));
      console.log(chalk.hex('#ffa203')(`  Removed ${entry.id} from ${REGISTRY}.\n`));
    } else {
      const entries = listRepositories(hubRoot);
      if (entries.length === 0) console.log('  No repositories registered. Run repo add <id> <path> to register a satellite.');
      for (const entry of entries) {
        const flag = entry.problems.length > 0 ? chalk.yellow('check') : chalk.green('ok');
        console.log(`  ${entry.id.padEnd(16)} ${entry.path}  ${flag}`);
        for (const problem of entry.problems) console.log(chalk.yellow(`    - ${problem}`));
        for (const warning of entry.warnings) console.log(chalk.gray(`    - ${warning}`));
      }
      console.log('');
    }
  } catch (error) {
    if (!(error instanceof RegistryError)) throw error;
    console.log(chalk.yellow(`  ${error.message}\n`));
    process.exitCode = 1;
  }
}
