// The worker's return, `REVERSA-RETORNO` v1 or v2 (R46, R47).
// It is untrusted input: the shape is checked, and callers use only the fields this parser returns (R42).
import { hex, object, parts, refuse, singleLine } from './safe-fs.mjs';

export const ACTION_STATUS = new Set(['done', 'red', 'unexpected-green', 'blocked-policy', 'failed']);
const FINISHED = new Set(['done', 'red', 'unexpected-green']);
const HEADER = /^REVERSA-RETORNO v([12])\s*\n/;
const COMMIT = /^[0-9a-f]{40}(?:[0-9a-f]{24})?$/;

function decode(input) {
  if (typeof input !== 'string') return { data: input, version: object(input) && ('commit' in input || 'acoes' in input) ? 2 : 1 };
  const header = HEADER.exec(input);
  if (!header) refuse('invalid_request', { field: 'result' });
  try { return { data: JSON.parse(input.slice(header[0].length)), version: Number(header[1]) }; }
  catch { return refuse('invalid_request', { field: 'result' }); }
}

const text = (x, limit) => typeof x === 'string' && x.length <= limit;
const notes = x => Array.isArray(x) && x.length <= 100 && x.every(note => text(note, 2000) && note.trim());
const question = (q, version) => object(q) && text(q.pergunta, 2000) && q.pergunta.trim() && Array.isArray(q.opcoes)
  && q.opcoes.length <= 20 && q.opcoes.every(o => text(o, 500)) && text(q.onde_parou, 2000) && (version === 1 || q.recomendada === undefined
    || (Number.isSafeInteger(q.recomendada) && q.recomendada >= 0 && q.recomendada < q.opcoes.length));

export function parseReturn(input) {
  const { data, version } = decode(input);
  const require = (valid, field) => { if (!valid) refuse('invalid_request', { field: `result.${field}` }); };
  if (!object(data)) refuse('invalid_request', { field: 'result' });
  require(singleLine(data.id, 80), 'id');
  require(['concluido', 'parcial', 'bloqueado'].includes(data.status), 'status');
  require(Array.isArray(data.arquivos_escritos), 'arquivos_escritos');
  require(object(data.checkpoint_proposto), 'checkpoint_proposto');
  require(version === 2 ? notes(data.lacunas) : Array.isArray(data.lacunas), 'lacunas');
  require(version === 2 ? notes(data.avisos) : Array.isArray(data.avisos), 'avisos');
  require(Array.isArray(data.perguntas_pendentes) && data.perguntas_pendentes.length <= 50
    && data.perguntas_pendentes.every(q => question(q, version))
    && (data.status !== 'concluido' || !data.perguntas_pendentes.length), 'perguntas_pendentes');
  const files = new Map();
  for (const entry of data.arquivos_escritos) {
    require(object(entry) && parts(entry.path) && hex(entry.sha256) && !files.has(entry.path), 'arquivos_escritos');
    files.set(entry.path, entry.sha256);
  }
  let commit = null;
  let actions = [];
  if (version === 2) {
    require(typeof data.commit === 'string' && COMMIT.test(data.commit), 'commit');
    require(Array.isArray(data.acoes) && data.acoes.length <= 500
      && data.acoes.every(a => object(a) && singleLine(a.id, 80) && ACTION_STATUS.has(a.status))
      && new Set(data.acoes.map(a => a.id)).size === data.acoes.length
      && (data.status !== 'concluido' || data.acoes.every(a => FINISHED.has(a.status))), 'acoes');
    commit = data.commit;
    actions = data.acoes.map(({ id, status }) => ({ id, status }));
  }
  const questions = data.perguntas_pendentes.map(({ pergunta, opcoes, onde_parou, recomendada }) =>
    ({ pergunta, opcoes, onde_parou, ...(recomendada === undefined ? {} : { recomendada }) }));
  return { version, id: data.id, status: data.status, commit, actions, files, questions,
    gaps: version === 2 ? data.lacunas : [], workerWarnings: version === 2 ? data.avisos : [] };
}
