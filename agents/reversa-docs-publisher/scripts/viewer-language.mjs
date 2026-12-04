#!/usr/bin/env node
import { readFileSync } from 'node:fs';

const [template, stateFile = '.reversa/state.json'] = process.argv.slice(2);
if (!template) {
  console.error('Usage: node viewer-language.mjs <viewer.html> [state.json]');
  process.exit(2);
}

let language;
try {
  language = JSON.parse(readFileSync(stateFile, 'utf8')).doc_language;
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
const locale = typeof language === 'string'
  ? language.normalize('NFD').replace(/\p{Diacritic}/gu, '').trim().toLowerCase()
  : '';
const [lang, home, navigation, theme] = /^(pt(?:[-_]|$)|portugu)/.test(locale)
  ? ['pt-BR', 'Início', 'Seções da documentação', 'Tema']
  : /^(es(?:[-_]|$)|espan|spanish)/.test(locale)
    ? ['es', 'Inicio', 'Secciones de la documentación', 'Tema']
    : ['en', 'Home', 'Documentation sections', 'Theme'];
const replacements = { DOC_LANG: lang, LABEL_HOME: home, LABEL_NAV: navigation, LABEL_THEME: theme };
const text = readFileSync(template, 'utf8');
process.stdout.write(text.replace(/<!-- (DOC_LANG|LABEL_HOME|LABEL_NAV|LABEL_THEME) -->/g, (_, marker) => replacements[marker]));
