// Write scopes of a delegation: globs relative to a checkout root.
// `*` matches inside one segment and `**` matches any number of whole segments (R23).
// Every other character is literal, so `app/[id].tsx` names one file.

export const MAX_GLOBS = 20;
const OUTPUT = /^_reversa_/;
const CONTROL = new Set(['.git', '.reversa', '.gitignore', '.gitattributes', '.gitmodules']);

export function validGlob(glob) {
  if (typeof glob !== 'string' || glob.length === 0 || glob.length > 512 || /[\\:\p{Cc}]/u.test(glob)) return false;
  const segments = glob.split('/');
  // More than three `**` segments could make matching exponential.
  return segments.filter(s => s === '**').length <= 3
    && segments.every(s => s && s !== '.' && s !== '..' && (s === '**' || !s.includes('**')));
}

export function validScope(scope) {
  return Array.isArray(scope) && scope.length > 0 && scope.length <= MAX_GLOBS
    && scope.every(validGlob) && new Set(scope).size === scope.length;
}

const segmentPattern = s => new RegExp(`^${s.split('*').map(x => x.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*')}$`);

function matchSegments(glob, path) {
  if (glob.length === 0) return path.length === 0;
  if (glob[0] === '**') return path.some((_, i) => matchSegments(glob.slice(1), path.slice(i))) || matchSegments(glob.slice(1), []);
  return path.length > 0 && segmentPattern(glob[0]).test(path[0]) && matchSegments(glob.slice(1), path.slice(1));
}

export const matchGlob = (glob, path) => matchSegments(glob.split('/'), path.split('/'));

// `.git`, `.reversa`, and the Git control files `.gitignore`, `.gitattributes`, and `.gitmodules` at any depth,
// every top-level `_reversa_*` folder, and the configured output folders (R24).
// The test is case-folded, so a case-insensitive file system cannot reach a control folder by another spelling.
export function reserved(path, outputs = []) {
  const folded = path.toLowerCase();
  const list = folded.split('/');
  return list.some(s => CONTROL.has(s)) || OUTPUT.test(list[0])
    || outputs.some(o => folded === o.toLowerCase() || folded.startsWith(`${o.toLowerCase()}/`));
}

// Membership is case-sensitive: a path in another spelling is outside the scope, which is the safe side.
export const inScope = (scope, path, outputs = []) => !reserved(path, outputs) && scope.some(glob => matchGlob(glob, path));

export const wholeRepository = scope => scope.some(glob => glob.split('/')[0] === '**');

// Two globs can match one path when their segments agree, case-folded.
// A wildcard segment matches everything below it, so the test never misses an overlap (R26).
function globsOverlap(a, b) {
  for (let i = 0; ; i++) {
    const x = a[i];
    const y = b[i];
    if (x === undefined || y === undefined) return (x ?? y) === undefined || (x ?? y) === '**';
    if (x.includes('*') || y.includes('*')) return true;
    if (x !== y) return false;
  }
}

const folded = glob => glob.toLowerCase().split('/');

export const scopesOverlap = (a, b) => a.some(x => b.some(y => globsOverlap(folded(x), folded(y))));
