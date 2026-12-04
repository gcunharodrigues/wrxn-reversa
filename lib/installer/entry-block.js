import { readFileSync } from 'fs';
import { hashContent } from './manifest.js';
import { renderPolicyBlock } from './policy.js';
import { getPackageInfo } from '../utils/package-info.js';
import { SOURCE_LANGUAGE, localizedPath } from './locale.js';

const BEGIN = '<!-- reversa:begin';
const END_MARKER = '<!-- reversa:end -->';
// Última frase da política: fecha todo bloco gravado antes das marcas (até 1.3.7).
const LEGACY_END = 'alterações nesse arquivo são ato exclusivo do usuário.';

const count = (text, needle) => text.split(needle).length - 1;
const normalize = text => text.replace(/\r\n/g, '\n');
// Índice logo depois de uma quebra de linha em `at`, se houver.
const skipNewline = (text, at) => text.startsWith('\r\n', at) ? at + 2 : text[at] === '\n' ? at + 1 : at;

export const cardHash = card => hashContent(normalize(card));

// Cartão de roteamento renderizado para um destino (ver ENGINES.entry).
const COMPACT = {
  pt: 'Ao compactar, preserve: skill Reversa ativo, etapa atual, último checkpoint gravado e o próximo passo combinado com o usuário.',
  en: 'When compacting, preserve: the active Reversa skill, the current step, the last recorded checkpoint, and the next step agreed with the user.',
};
const COMPACT_WORKER = {
  pt: 'Ao compactar, preserve: o brief de delegação em execução (ID, checkout, escopo e ações), as ações já feitas e o próximo passo.',
  en: 'When compacting, preserve: the delegation brief in progress (ID, checkout, scope, and actions), the actions already done, and the next step.',
};

// A satellite gets the worker card in place of the routing card.
export function renderCard(target, { outputFolder, forwardFolder, role, lang = SOURCE_LANGUAGE } = {}) {
  const worker = role === 'satellite';
  let card = readFileSync(localizedPath('templates', worker ? 'engines/worker-card.md' : 'engines/card.md', lang), 'utf8')
    .replace('{{REVERSA_POLICY}}', renderPolicyBlock({ outputFolder, forwardFolder, role, lang }));
  if (!card.endsWith('\n')) card += '\n';
  if (target.compact) {
    const compact = worker ? COMPACT_WORKER : COMPACT;
    card += `\n## Compact Instructions\n\n${compact[lang] ?? compact[SOURCE_LANGUAGE]}\n`;
  }
  if (target.frontmatter === 'alwaysApply') card = `---\nalwaysApply: true\n---\n\n${card}`;
  return card;
}

export function renderBlock(card) {
  return `${BEGIN} v=${getPackageInfo().version} sha256=${cardHash(card)} -->\n${card}${END_MARKER}\n`;
}

// { status: 'none' } | { status: 'invalid' } | { status: 'ok', start, end, inner, edited }
export function findBlock(text) {
  const begins = count(text, BEGIN);
  const ends = count(text, END_MARKER);
  if (begins === 0 && ends === 0) return { status: 'none' };
  const start = text.indexOf(BEGIN);
  const endMarker = text.indexOf(END_MARKER);
  if (begins !== 1 || ends !== 1 || endMarker < start) return { status: 'invalid' };
  const lineEnd = text.indexOf('\n', start);
  if (lineEnd < 0 || lineEnd > endMarker) return { status: 'invalid' };
  const inner = text.slice(lineEnd + 1, endMarker);
  const sha = /sha256=([0-9a-f]{64})/.exec(text.slice(start, lineEnd))?.[1];
  return {
    status: 'ok',
    start,
    end: skipNewline(text, endMarker + END_MARKER.length),
    inner,
    edited: sha !== cardHash(inner),
  };
}

// Bloco gravado sem marcas pelas versões antigas: do título até a última frase da política.
export function findLegacyBlock(text) {
  let start = -1;
  if (text.startsWith('# Reversa\n') || text.startsWith('# Reversa\r\n')) {
    start = 0;
  } else {
    for (const needle of ['\n\n---\n\n# Reversa', '\r\n\r\n---\r\n\r\n# Reversa', '\n\n## Política de edição do legado (Reversa)']) {
      const n = count(text, needle);
      if (n > 1) return null;
      if (n === 1) {
        start = text.indexOf(needle);
        break;
      }
    }
  }
  if (start < 0) return null;
  const endAt = text.indexOf(LEGACY_END, start);
  if (endAt < 0) return null;
  return { start, end: skipNewline(text, endAt + LEGACY_END.length) };
}

export function upsertBlock(text, block, range) {
  if (range) return text.slice(0, range.start) + block + text.slice(range.end);
  if (text === '') return block;
  return text + (text.endsWith('\n') ? '\n' : '\n\n') + block;
}

export function removeRange(text, { start, end }) {
  let before = text.slice(0, start);
  const after = text.slice(end);
  if (after === '' && before.endsWith('\n\n')) before = before.slice(0, -1);
  return before + after;
}
