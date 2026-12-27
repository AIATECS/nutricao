// O dia: junta o plano alimentar, o que foi registrado e a meta que vale para aquele tipo de dia
import { get, todos, grava, cfg, setCfg } from '../lib/db.js';
import { uid, hoje, soma, diaSem, clone, hhmm, minutos, ordena } from '../lib/util.js';
import { copiaItens, somaItens, ordenaRefs, consumida, ZERO, vezes } from './nutri.js';
import { registraUso, alimento, nutrientes } from './alimentos.js';
import { incompletos } from './receitas.js';
import { sessoesDia, treino } from './treino.js';

export const TIPOS_DIA = { treino: 'Dia de treino', descanso: 'Dia de descanso', fds: 'Fim de semana', especial: 'Ocasião especial' };
export const planos = () => ordena(todos('planos'), p => ['treino', 'descanso', 'fds', 'especial'].indexOf(p.tipo) + (p.ordem || 0) / 100);
export const planoTipo = t => planos().find(p => p.tipo === t && (p.refeicoes || []).length);
// quando a receita fica completa, o valor calculado entra no lugar da estimativa em todas as refeições do plano
export function recalculaReceita(id) {
  const r = get('receitas', id), ref = 'r_' + id; if (!r || !(r.itens || []).length || incompletos(r).length) return 0; const f = alimento(ref), v = nutrientes(f); let n = 0;
  const novo = i => { if (i.ref !== ref || JSON.stringify(i.v) === JSON.stringify(v)) return i; n++; const { est, ...x } = i; return { ...x, v, ...(f.est ? { est: true } : {}) }; };
  planos().forEach(p => { const a = n; const rs = (p.refeicoes || []).map(m => ({ ...m, itens: (m.itens || []).map(novo), alts: (m.alts || []).map(q => ({ ...q, itens: (q.itens || []).map(novo) })) })); if (n > a) grava('planos', { ...p, refeicoes: rs }); });
  return n;
}
export function tipoDia(d) {
  const r = get('dias', d); if (r && r.tipo) return r.tipo; const w = diaSem(d); if ((w === 0 || w === 6) && planoTipo('fds')) return 'fds';
  if (sessoesDia(treino(), d).length) return 'treino'; const dt = cfg('prefs').diasTreino; return dt && dt.includes(w) ? 'treino' : 'descanso';
}
export function planoDoDia(d) { const r = get('dias', d); if (r && r.planoId) { const p = get('planos', r.planoId); if (p) return p; } const t = tipoDia(d); return planoTipo(t) || planoTipo('treino') || planoTipo('descanso') || planos().find(p => (p.refeicoes || []).length) || null; }
const refDePlano = m => ({ id: uid(), dePlano: m.id, nome: m.nome, hora: m.hora, st: 'pend', itens: copiaItens(m.itens), plano: clone(m.itens), upd: Date.now() });

export function dia(d) {
  const r = get('dias', d), p = planoDoDia(d); const base = r ? { ...r, refs: r.refs || [], agua: r.agua || [] } : { id: d, refs: [], agua: [], virtual: true };
  if (d < hoje() || !p) return { ...base, refs: ordenaRefs(base.refs), plano: p && base.refs.some(x => x.dePlano) ? p : null };
  // hoje e futuro: o que ainda não foi feito acompanha o plano atual
  const fora = new Set(base.semPlano || []); const feitas = base.refs.filter(x => !x.dePlano || x.st !== 'pend' || x.mexida); const tem = new Set(feitas.map(x => x.dePlano)); const pend = (p.refeicoes || []).filter(m => !tem.has(m.id) && !fora.has(m.id)).map(m => { const a = base.refs.find(x => x.dePlano === m.id); return a ? { ...refDePlano(m), id: a.id } : { ...refDePlano(m), id: 'pl_' + d + '_' + m.id }; });
  return { ...base, refs: ordenaRefs([...feitas, ...pend]), plano: p };
}
export function mudaDia(d, f) { const a = clone(dia(d)); delete a.virtual; delete a.plano; f(a); a.refs = ordenaRefs(a.refs); return grava('dias', { ...a, id: d }); }
// suplemento que faz parte da refeição (sp): marcar a refeição já marca o suplemento, e desfazer desmarca
function suplDaRef(a, r) { (r.itens || []).filter(i => i.sp).forEach(i => { const s = get('supl', i.sp), ch = i.sp + '_0', feito = ['ok', 'parc', 'subst'].includes(r.st), tem = !!(a.supl || {})[ch]; if (!s || feito === tem) return; a.supl = { ...(a.supl || {}) }; if (feito) a.supl[ch] = Date.now(); else delete a.supl[ch]; if (s.resta != null) grava('supl', { ...s, resta: Math.max(0, (+s.resta || 0) + (feito ? -1 : 1) * (+s.dose || 0)) }); }); }
export function mudaRef(d, id, f) { return mudaDia(d, a => { const r = a.refs.find(x => x.id === id); if (r) { f(r, a); r.upd = Date.now(); suplDaRef(a, r); } }); }

export function marca(d, id, st, itens) { return mudaRef(d, id, r => { r.st = st; if (itens) r.itens = itens; if (st === 'ok' && !itens && r.plano) r.itens = copiaItens(r.plano); if (st === 'pend' && r.plano) r.itens = copiaItens(r.plano); if (st !== 'pend') r.feita = hhmm(); if (st === 'ok' || st === 'parc' || st === 'subst') registraUso(r.itens); }); }
export function novaRef(d, nome, hora, itens, extra = {}) { const r = { id: uid(), nome, hora: hora || hhmm(), st: 'ok', itens, upd: Date.now(), ...extra }; mudaDia(d, a => { a.refs.push(r); }); registraUso(itens); return r; }
export function apagaRef(d, id) { return mudaDia(d, a => { const r = a.refs.find(x => x.id === id); a.refs = a.refs.filter(x => x.id !== id); a.fora = [...(a.fora || []), id]; if (r && r.dePlano) a.semPlano = [...(a.semPlano || []), r.dePlano]; }); }
export function bebe(d, ml) { return mudaDia(d, a => { a.agua.push({ id: uid(), t: Date.now(), ml }); }); }
export function desfazAgua(d) { return mudaDia(d, a => { const u = a.agua.pop(); if (u) a.fora = [...(a.fora || []), u.id]; }); }

// repete em outro dia só o que foi realmente comido
export function copiaDia(de, para) { const o = dia(de).refs.filter(consumida); if (!o.length) return 0; mudaDia(para, a => { o.forEach(r => { const alvo = r.dePlano && a.refs.find(x => x.dePlano === r.dePlano && x.st === 'pend'); if (alvo) { alvo.itens = copiaItens(r.itens); alvo.mexida = true; alvo.upd = Date.now(); } else a.refs.push({ ...clone(r), id: uid(), itens: copiaItens(r.itens), st: 'pend', mexida: true, dePlano: null, plano: null, copiada: de, upd: Date.now() }); }); }); return o.length; }
export function duplicaRef(d, id, para = d, hora) { const r = dia(d).refs.find(x => x.id === id); if (!r) return null; const n = { id: uid(), nome: r.nome, hora: hora || r.hora, st: para > hoje() ? 'pend' : 'ok', itens: copiaItens(r.itens), livre: r.livre, mexida: true, upd: Date.now() }; mudaDia(para, a => { a.refs.push(n); }); return n; }
// transforma o que foi registrado em um dia em plano alimentar
export function planoDeDia(d, tipo, nome) { const l = dia(d).refs.filter(consumida); const ex = planos().find(p => p.tipo === tipo); return grava('planos', { ...(ex || {}), nome: nome || TIPOS_DIA[tipo], tipo, refeicoes: l.map(r => ({ id: uid(), nome: r.nome, hora: r.hora, itens: copiaItens(r.itens) })) }); }

/* ---------- metas ---------- */
export const temMeta = () => !!cfg('metas').k;
export function metaDia(d) { const m = cfg('metas'), t = (m.tipos || {})[tipoDia(d)] || {}; const p = planoDoDia(d); const o = { k: 0, p: 0, c: 0, g: 0, f: 0, agua: 0 }; for (const x of Object.keys(o)) o[x] = t[x] || m[x] || 0; if (!o.k && p) { const s = somaItens(p.refeicoes.flatMap(r => r.itens || [])); if (s.k) return { ...o, k: s.k, p: s.p, c: s.c, g: s.g, f: s.f, doPlano: true }; } return o; }
// toda mudança de meta passa por aqui, com confirmação da pessoa, e fica no histórico
export function aprovaMetas(novas, motivo) { const a = cfg('metas'); const { hist = [], ...ant } = a; const foto = ({ k, p, c, g, f, agua, tipos }) => ({ k, p, c, g, f, agua, tipos }); return setCfg('metas', { ...ant, ...novas, hist: [{ em: Date.now(), motivo, de: ant.k ? foto(ant) : null, para: foto({ ...ant, ...novas }) }, ...hist].slice(0, 40) }); }

export function semanaTipos() { const d = Array.from({ length: 7 }, (_, i) => soma(hoje(), i)); return d.map(x => ({ iso: x, tipo: tipoDia(x), plano: planoDoDia(x) })); }
export const nomePorHora = h => { const m = minutos(h); return m < 10 * 60 ? 'Café da manhã' : m < 11.5 * 60 ? 'Lanche da manhã' : m < 15 * 60 ? 'Almoço' : m < 18.5 * 60 ? 'Lanche da tarde' : m < 21.5 * 60 ? 'Jantar' : 'Ceia'; };
export { ZERO, vezes };
