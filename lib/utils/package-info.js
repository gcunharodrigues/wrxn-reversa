import { fileURLToPath } from 'url';
import { readJsonSafe } from './json-safe.js';

let cached;

// Identity of the running package. This build is published under its own npm
// name, so CLI messages, the registry check and the saved state all read it
// from here instead of hard-coding the upstream name.
export function getPackageInfo() {
  if (!cached) {
    const pkg = readJsonSafe(fileURLToPath(new URL('../../package.json', import.meta.url)));
    cached = {
      name: pkg.name,
      version: pkg.version,
      homepage: pkg.homepage,
      // Installations without `package_name` in state.json came from this package.
      upstreamName: pkg.upstream?.name ?? pkg.name,
    };
  }
  return cached;
}
