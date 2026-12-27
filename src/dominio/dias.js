// O dia: junta o plano alimentar, o que foi registrado e a meta que vale para aquele tipo de dia
import { get, todos, grava, cfg, setCfg } from '../lib/db.js';
import { uid, hoje, soma, diaSem, clone, hhmm, minutos, ordena, semAc } from '../lib/util.js';
import { copiaItens, somaItens, ordenaRefs, consumida, ZERO, vezes, semQtd } from './nutri.js';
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
  const t = treino(); if (sessoesDia(t, d).length || ((get('saude', d) || {}).exerc || []).some(e => e.tipo === 'musculacao' && e.min >= 15)) return 'treino';
  const dt = cfg('prefs').diasTreino; if (!dt || !dt.includes(w)) return 'descanso';
  // dia de costume que já passou sem treino: só dá para saber quando o app de treino deste aparelho está em uso
  return d < hoje() && t && t.origem === 'app' && t.sessoes.some(s => s.iso < d && s.iso >= soma(d, -14)) ? 'descanso' : 'treino';
}
export function planoDoDia(d) { const r = get('dias', d); if (r && r.planoId) { const p = get('planos', r.planoId); if (p) return p; } const t = tipoDia(d); return planoTipo(t) || planoTipo('treino') || planoTipo('descanso') || planos().find(p => (p.refeicoes || []).length) || null; }
// os itens guardam o id do plano: assim dá para mudar um alimento de uma refeição que ainda não foi gravada no dia
const refDePlano = m => ({ id: uid(), dePlano: m.id, nome: m.nome, hora: m.hora, st: 'pend', itens: (m.itens || []).map(i => ({ ...i })), plano: clone(m.itens || []), upd: Date.now() });

/* O plano conta sozinho: cada refeição entra na hora dela, sem ninguém marcar, e a pessoa só avisa o que saiu diferente.
   auto na refeição = contada pelo plano, sem confirmação. Qualquer mudança da pessoa tira essa marca e passa a valer. */
export const auto = () => { const a = cfg('prefs').auto; return a && a.on ? a : null; };
const passou = (d, r) => { const a = auto(), h = hoje(); return !!a && d >= a.desde && (d < h || (d === h && minutos(r.hora) <= minutos(hhmm()))) && (r.itens || []).length > 0 && !r.itens.some(semQtd); };
const conta = (d, base, r) => !base.livre && r.st === 'pend' && passou(d, r) ? { ...r, st: 'ok', auto: true, feita: r.hora, upd: r.mexida ? r.upd : 1 } : r;
// refeições do dia: o que a pessoa registrou ou mudou fica; o resto acompanha o plano
export function monta(d, base, p) {
  const volta = x => { if (!x.auto) return x; const { auto: _, ...r } = x; return { ...r, st: 'pend' }; };
  const minhas = base.refs.filter(x => !x.dePlano || x.mexida || (x.st !== 'pend' && !x.auto)).map(x => conta(d, base, volta(x))); if (base.livre) return ordenaRefs(minhas);
  const ms = p.refeicoes || [], ids = new Set(ms.map(m => m.id)), tem = new Set(minhas.map(x => x.dePlano)), nomes = new Set(minhas.filter(x => x.dePlano && !ids.has(x.dePlano)).map(x => semAc(x.nome))), fora = new Set(base.semPlano || []);
  return ordenaRefs([...minhas, ...ms.filter(m => !tem.has(m.id) && !nomes.has(semAc(m.nome)) && !fora.has(m.id)).map(m => { const a = base.refs.find(x => x.dePlano === m.id); return conta(d, base, { ...refDePlano(m), id: a ? a.id : 'pl_' + d + '_' + m.id }); })]);
}
export function dia(d) {
  const r = get('dias', d), p = planoDoDia(d); const base = r ? { ...r, refs: r.refs || [], agua: r.agua || [] } : { id: d, refs: [], agua: [], virtual: true };
  if (d < hoje() || !p) return { ...base, refs: ordenaRefs(base.refs), plano: p && base.refs.some(x => x.dePlano) ? p : null };
  return { ...base, refs: monta(d, base, p), plano: p };
}
export function mudaDia(d, f) { const a = clone(dia(d)); delete a.virtual; delete a.plano; f(a); a.refs = ordenaRefs(a.refs); return grava('dias', { ...a, id: d }); }
// suplemento que faz parte da refeição (sp): marcar a refeição já marca o suplemento, e desfazer desmarca
export function suplDaRef(a, r) { (r.itens || []).filter(i => i.sp).forEach(i => { const s = get('supl', i.sp), ch = i.sp + '_0', feito = ['ok', 'parc', 'subst'].includes(r.st), tem = !!(a.supl || {})[ch]; if (!s || feito === tem || (feito && (a.suplNao || {})[ch])) return; a.supl = { ...(a.supl || {}) }; if (feito) a.supl[ch] = Date.now(); else delete a.supl[ch]; if (s.resta != null) grava('supl', { ...s, resta: Math.max(0, (+s.resta || 0) + (feito ? -1 : 1) * (+s.dose || 0)) }); }); }
export function mudaRef(d, id, f) { return mudaDia(d, a => { const r = a.refs.find(x => x.id === id); if (!r) return; delete r.auto; f(r, a); r.upd = r.auto ? 1 : Date.now(); if (d < hoje()) Object.assign(r, conta(d, a, r)); suplDaRef(a, r); }); }

export function marca(d, id, st, itens) { return mudaRef(d, id, r => { r.st = st; if (itens) r.itens = itens; if (st === 'ok' && !itens && r.plano) r.itens = copiaItens(r.plano); if (st === 'pend' && r.plano) r.itens = copiaItens(r.plano); if (st !== 'pend') r.feita = hhmm(); if (st === 'ok' || st === 'parc' || st === 'subst') registraUso(r.itens); }); }
// outra opção no lugar da refeição: se ela já passou, vale como o que foi comido; se ainda vem, entra na hora dela
export function usaOpcao(d, id, op, comi) { return mudaRef(d, id, r => { const foi = comi || consumida(r) || d < hoje(); r.itens = copiaItens(op.itens); r.op = { n: op.nome, ch: chaveItens(r.itens) }; r.mexida = true; r.st = foi ? 'subst' : 'pend'; if (foi) r.feita = hhmm(); }); }
export function voltaPlano(d, id) { return mudaRef(d, id, r => { r.st = consumida(r) || d < hoje() ? 'ok' : 'pend'; r.itens = copiaItens(r.plano || r.itens); delete r.op; delete r.mexida; }); }
export const chaveItens = l => (l || []).filter(i => i.g > 0).map(i => (i.ref || semAc(i.n)) + Math.round(i.g)).sort().join('|');
// nome do prato, enquanto ninguém mudar os alimentos dele
export const nomeOpcao = r => r.op && r.op.n && r.op.ch === chaveItens(r.itens) ? r.op.n : null;
export function novaRef(d, nome, hora, itens, extra = {}) { const r = { id: uid(), nome, hora: hora || hhmm(), st: 'ok', itens, upd: Date.now(), ...extra }; mudaDia(d, a => { a.refs.push(r); }); registraUso(itens); return r; }
export function apagaRef(d, id) { return mudaDia(d, a => { const r = a.refs.find(x => x.id === id); a.refs = a.refs.filter(x => x.id !== id); a.fora = [...(a.fora || []), id]; if (r && r.dePlano) a.semPlano = [...(a.semPlano || []), r.dePlano]; }); }
export function bebe(d, ml) { return mudaDia(d, a => { a.agua.push({ id: uid(), t: Date.now(), ml }); }); }
export function desfazAgua(d) { return mudaDia(d, a => { const u = a.agua.pop(); if (u) a.fora = [...(a.fora || []), u.id]; }); }

// repete em outro dia só o que foi realmente comido
export function copiaDia(de, para) { const o = dia(de).refs.filter(consumida); if (!o.length) return 0; mudaDia(para, a => { o.forEach(r => { const alvo = r.dePlano && a.refs.find(x => x.dePlano === r.dePlano && (x.st === 'pend' || x.auto)); if (alvo) { delete alvo.auto; alvo.st = 'pend'; alvo.itens = copiaItens(r.itens); alvo.mexida = true; alvo.upd = Date.now(); } else a.refs.push({ ...clone(r), auto: undefined, id: uid(), itens: copiaItens(r.itens), st: 'pend', mexida: true, dePlano: null, plano: null, copiada: de, upd: Date.now() }); }); }); return o.length; }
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
