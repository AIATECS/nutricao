// Armazenamento local (IndexedDB). Tudo fica no aparelho.
// Não usa localStorage para dados: ele é dividido com os apps de treino e tem limite pequeno.
import { uid, semAc } from './util.js';

export const COLECOES = ['cfg', 'alimentos', 'receitas', 'lotes', 'planos', 'dias', 'bio', 'medidas', 'fotos', 'cardio', 'saude', 'bem', 'ciclo', 'supl', 'compras', 'chat'];
const mem = Object.fromEntries(COLECOES.map(c => [c, new Map()]));
const ouvintes = new Set();
let idb = null, canal = null;
export const estado = { pronto: false, persistente: true, versao: 0, erro: '' };

const avisa = () => { estado.versao++; ouvintes.forEach(f => f(estado.versao)); };
export const assina = f => { ouvintes.add(f); return () => ouvintes.delete(f); };

const pedido = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
function conecta(nome) {
  return new Promise((ok, no) => {
    const r = indexedDB.open(nome, 1);
    r.onupgradeneeded = () => {
      const d = r.result;
      if (!d.objectStoreNames.contains('docs')) d.createObjectStore('docs', { keyPath: 'key' });
      if (!d.objectStoreNames.contains('blobs')) d.createObjectStore('blobs', { keyPath: 'id' });
    };
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(new Error('banco bloqueado'));
  });
}
const loja = (n, modo = 'readonly') => idb.transaction(n, modo).objectStore(n);

export async function abrir(nome) {
  COLECOES.forEach(c => mem[c].clear());
  try {
    idb = await conecta(nome);
    idb.onversionchange = () => idb.close();
    for (const r of await pedido(loja('docs').getAll())) if (mem[r.col]) mem[r.col].set(r.id, r);
    if (typeof BroadcastChannel !== 'undefined') {
      canal = new BroadcastChannel(nome);
      canal.onmessage = async e => {
        const { col, id } = e.data || {}; if (!mem[col]) return;
        const r = await pedido(loja('docs').get(col + '|' + id)); if (r) { mem[col].set(id, r); avisa(); }
      };
    }
  } catch (e) { idb = null; estado.persistente = false; estado.erro = String(e && e.message || e); }
  estado.pronto = true; avisa(); return estado;
}
export function fecha() { try { canal && canal.close(); idb && idb.close(); } catch { /* nada */ } idb = null; canal = null; }

export const get = (col, id) => { const r = mem[col].get(id); return r && !r.del ? r : null; };
export const todos = col => [...mem[col].values()].filter(r => !r.del);
const filaErro = e => { estado.erro = 'Não consegui salvar: ' + (e && e.message || e); avisa(); };
function persiste(r) {
  if (!idb) return Promise.resolve();
  return pedido(loja('docs', 'readwrite').put(r)).then(() => { canal && canal.postMessage({ col: r.col, id: r.id }); }).catch(filaErro);
}
export function grava(col, obj, { silencioso } = {}) {
  const r = { ...obj, id: obj.id || uid(), col, upd: Date.now() }; r.key = col + '|' + r.id; delete r.del;
  mem[col].set(r.id, r); if (!silencioso) avisa();
  r.salvo = undefined; delete r.salvo; persiste(r); return r;
}
export function muda(col, id, f) { const a = get(col, id) || { id }; const n = { ...a }; f(n); return grava(col, n); }
export function apaga(col, id) {
  const a = mem[col].get(id); if (!a) return null;
  const t = { key: col + '|' + id, col, id, upd: Date.now(), del: true }; mem[col].set(id, t); avisa(); persiste(t); return a;
}
export function restaura(r) { if (r) grava(r.col, r); }

/* ---------- configurações (documento único) ---------- */
export const cfg = (id, padrao = {}) => { const r = get('cfg', id); return r ? { ...padrao, ...r } : { ...padrao, id }; };
export const setCfg = (id, parcial) => grava('cfg', { ...(get('cfg', id) || {}), ...parcial, id });

/* ---------- arquivos binários (fotos) ---------- */
const memBlob = new Map();
export async function putBlob(id, blob) { memBlob.set(id, blob); if (idb) await pedido(loja('blobs', 'readwrite').put({ id, blob })).catch(filaErro); }
export async function getBlob(id) { if (memBlob.has(id)) return memBlob.get(id); if (!idb) return null; const r = await pedido(loja('blobs').get(id)); if (r) memBlob.set(id, r.blob); return r ? r.blob : null; }
export async function delBlob(id) { memBlob.delete(id); if (idb) await pedido(loja('blobs', 'readwrite').delete(id)).catch(filaErro); }

/* ---------- exportar e mesclar ---------- */
export function exportaDocs() { const o = []; COLECOES.forEach(c => mem[c].forEach(r => { const { key, ...x } = r; void key; o.push(x); })); return o; }
// junta dois registros do mesmo dia sem perder refeição lançada em outro aparelho
export function mesclaDia(a, b) {
  const nv = a.upd >= b.upd ? a : b, vl = nv === a ? b : a; const r = { ...vl, ...nv };
  const une = (x = [], y = []) => { const m = new Map(); [...x, ...y].forEach(i => { const e = m.get(i.id); if (!e || (i.upd || 0) >= (e.upd || 0)) m.set(i.id, i); }); return [...m.values()]; };
  const fora = new Set([...(a.fora || []), ...(b.fora || [])]);
  // cada aparelho conta o plano por conta própria, com ids diferentes: a mesma refeição entra uma vez, e vale a que a pessoa informou
  const rep = new Set(), cruza = (l = [], o = [], velho) => l.forEach(x => { if (!x.auto || o.some(y => y.id === x.id)) return; const y = o.find(z => semAc(z.nome) === semAc(x.nome) && z.st !== 'pend' && !l.some(w => w.id === z.id)); if (y && (!y.auto || velho)) rep.add(x.id); }); cruza(vl.refs, nv.refs, true); cruza(nv.refs, vl.refs, false);
  r.refs = une(vl.refs, nv.refs).filter(x => !fora.has(x.id) && !rep.has(x.id)); r.agua = une(vl.agua, nv.agua).filter(x => !fora.has(x.id));
  if (fora.size) r.fora = [...fora];
  r.supl = { ...(vl.supl || {}), ...(nv.supl || {}) };
  return r;
}
// configurações: campo a campo, valendo o mais recente; o que só existe em um dos lados é mantido
export function mesclaCfg(a, b) {
  const nv = (a.upd || 0) >= (b.upd || 0) ? a : b, vl = nv === a ? b : a, r = { ...vl }; const obj = x => x && typeof x === 'object' && !Array.isArray(x);
  Object.entries(nv).forEach(([k, v]) => { if (v == null || v === '' || (Array.isArray(v) && !v.length && Array.isArray(vl[k]) && vl[k].length)) { if (!(k in r)) r[k] = v; } else r[k] = obj(v) && obj(vl[k]) ? { ...vl[k], ...v } : v; }); return r;
}
export async function mescla(docs) {
  let novos = 0, atual = 0, iguais = 0;
  for (const d of docs) {
    if (!d || !mem[d.col] || !d.id) continue;
    const a = mem[d.col].get(d.id); let r = { ...d, key: d.col + '|' + d.id };
    if (!a) novos++;
    else if (d.col === 'dias' && !a.del && !d.del) { const j = mesclaDia(a, r); r = { ...j, key: r.key, upd: Math.max(a.upd || 0, d.upd || 0) }; if (JSON.stringify(j) === JSON.stringify(a)) { iguais++; continue; } atual++; }
    else if (d.col === 'cfg' && !a.del && !d.del) { const j = mesclaCfg(a, r); r = { ...j, key: r.key, upd: Math.max(a.upd || 0, d.upd || 0) }; if (JSON.stringify(j) === JSON.stringify(a)) { iguais++; continue; } atual++; }
    else if ((d.upd || 0) > (a.upd || 0)) atual++;
    else { iguais++; continue; }
    mem[d.col].set(d.id, r); await persiste(r);
  }
  avisa(); return { novos, atual, iguais };
}
export async function limpaTudo() { COLECOES.forEach(c => mem[c].clear()); memBlob.clear(); if (idb) { await pedido(loja('docs', 'readwrite').clear()); await pedido(loja('blobs', 'readwrite').clear()); } avisa(); }
