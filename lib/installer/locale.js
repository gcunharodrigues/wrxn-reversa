// Language of the installed skills, routing card, and templates.
// Portuguese is the source tree (agents/, templates/). Every other language is
// an overlay under locales/<lang>/ with the same relative paths: a file in the
// overlay replaces the source file; a file with no overlay is installed as is.
import { existsSync } from 'fs';
import { join, resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

export const SOURCE_LANGUAGE = 'pt';
export const SKILL_LANGUAGES = [
  { id: 'pt', name: 'Português' },
  { id: 'en', name: 'English' },
];
const IDS = new Set(SKILL_LANGUAGES.map(language => language.id));

export const languageName = id => SKILL_LANGUAGES.find(language => language.id === id)?.name ?? id;

// Language given with --lang or --lang=<id>, or undefined.
export function requestedSkillsLanguage(args = []) {
  const at = args.findIndex(arg => arg === '--lang' || arg.startsWith('--lang='));
  if (at < 0) return undefined;
  const value = args[at] === '--lang' ? args[at + 1] : args[at].slice('--lang='.length);
  if (!IDS.has(value)) throw new Error(`Invalid --lang value. Expected one of: ${[...IDS].join(', ')}.`);
  return value;
}

// --lang wins; otherwise the language recorded at install time; otherwise the source language.
export function resolveSkillsLanguage(args = [], state = {}) {
  const flag = requestedSkillsLanguage(args);
  if (Object.hasOwn(state, 'skills_language') && !IDS.has(state.skills_language)) {
    throw new Error(`Invalid skills_language in .reversa/state.json. Expected one of: ${[...IDS].join(', ')}.`);
  }
  return flag ?? state.skills_language ?? SOURCE_LANGUAGE;
}

// Overlay directory of a skill in the given language, or null when there is none.
export function overlayDir(tree, rel, lang = SOURCE_LANGUAGE, root = REPO_ROOT) {
  if (lang === SOURCE_LANGUAGE) return null;
  const dir = join(root, 'locales', lang, tree, rel);
  return existsSync(dir) ? dir : null;
}

// Absolute path of a bundled file in the given language.
// tree: 'agents' | 'templates'. rel: path inside that tree, with forward slashes.
export function localizedPath(tree, rel, lang = SOURCE_LANGUAGE, root = REPO_ROOT) {
  if (lang !== SOURCE_LANGUAGE) {
    const overlay = join(root, 'locales', lang, tree, rel);
    if (existsSync(overlay)) return overlay;
  }
  return join(root, tree, rel);
}
