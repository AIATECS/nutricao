import { useState } from 'preact/hooks';
import { fechaE, avisar } from '../ui/nav.js';
import { Escolher } from './Escolher.jsx';
import { hoje, hhmm, relativo, media, semAc, difDias } from '../lib/util.js';
import { todos } from '../lib/db.js';
import { auto, dia, mudaRef, novaRef, nomePorHora, apagaRef } from '../dominio/dias.js';
import { consumida, somaItens, copiaItens, semQtd } from '../dominio/nutri.js';
import { grava } from '../lib/db.js';
import { planos } from '../dominio/dias.js';

export const NOMES = ['Café da manhã', 'Lanche da manhã', 'Almoço', 'Lanche da tarde', 'Pré-treino', 'Pós-treino', 'Jantar', 'Ceia'];
// últimas composições diferentes desta refeição, para repetir com um toque
export function repeticoes(nome, d, n = 3) { const v = new Set(), o = []; const ds = todos('dias').filter(x => x.id < d && difDias(x.id, d) <= 60).sort((a, b) => a.id < b.id ? 1 : -1); for (const x of ds) for (const r of x.refs || []) { if (!consumida(r) || !r.itens.length || semAc(r.nome) !== semAc(nome)) continue; const k = r.itens.map(i => i.n + Math.round(i.g)).sort().join('|'); if (v.has(k)) continue; v.add(k); const rl = relativo(x.id); o.push({ t: `${nome} de ${rl === 'ontem' || rl === 'hoje' ? rl : media(x.id)}`, itens: r.itens, iso: x.id }); if (o.length >= n) return o; } return o; }
// a mesma refeição, ainda sem quantidades, recebe os gramas em todos os planos onde aparece com os mesmos alimentos
export function guardaNoPlano(mid, nome, itens) { const chave = l => l.map(i => i.ref || i.n).sort().join('|'); const orig = planos().flatMap(p => p.refeicoes || []).find(m => m.id === mid); const k = orig ? chave(orig.itens) : null; planos().forEach(p => { let mexeu = false; const rs = (p.refeicoes || []).map(m => { const igual = m.id === mid || (semAc(m.nome) === semAc(nome) && chave(m.itens) === k && m.itens.some(semQtd)); if (!igual) return m; mexeu = true; return { ...m, itens: copiaItens(itens) }; }); if (mexeu) grava('planos', { ...p, refeicoes: rs, rascunho: false }); }); }
export function Registrar({ d = hoje(), ref }) {
  const r0 = ref ? dia(d).refs.find(x => x.id === ref) : null; const [nome, setNome] = useState(r0 ? r0.nome : nomePorHora(hhmm())), [hora, setHora] = useState(r0 ? r0.hora : hhmm()), [mexeu, setMexeu] = useState(!!r0); const fut = d > hoje(); const pend = r0 ? null : dia(d).refs.find(x => x.dePlano && (x.st === 'pend' || x.auto) && semAc(x.nome) === semAc(nome));
  const salvar = itens => { fechaE(1, () => {
    const r = r0 || pend, k = Math.round(somaItens(itens).k), antes = r && { itens: r.itens, st: r.st, mexida: r.mexida, hora: r.hora, auto: r.auto }; let id = r && r.id; const comPlano = r && (r.plano || []).length > 0 && !r.plano.some(semQtd);
    if (r) mudaRef(d, id, x => { x.itens = itens; if (mexeu || !auto()) x.hora = hora; x.mexida = true; x.st = fut ? 'pend' : comPlano ? (igual(itens, x.plano) ? 'ok' : 'subst') : 'ok'; x.feita = hhmm(); }); else id = novaRef(d, nome, hora, itens, { st: fut ? 'pend' : 'ok', mexida: fut || undefined, livre: itens.some(i => i.est && !i.ref) || undefined }).id;
    if (r && r.dePlano && !fut && !comPlano) return avisar(`${nome}, ${k} kcal. Repetir nas próximas?`, { t: 'Salvar no plano', f: () => { guardaNoPlano(r.dePlano, r.nome, itens); mudaRef(d, id, x => { x.plano = copiaItens(itens); x.st = 'ok'; }); avisar(auto() ? 'Plano atualizado. Na próxima, entra sozinha.' : 'Plano atualizado. Na próxima, é só tocar em Comi.'); } });
    avisar(`${fut ? 'Planejado' : 'Registrado'}: ${nome}, ${k} kcal`, { t: 'Desfazer', f: () => { if (r) mudaRef(d, id, x => { Object.assign(x, antes); }); else apagaRef(d, id); } }); }); };
  const nomes = NOMES.includes(nome) ? NOMES : [nome, ...NOMES]; const doPlano = pend && pend.itens.length ? [{ t: `${pend.nome} do plano`, itens: pend.itens }] : [];
  return <Escolher t={r0 ? r0.nome : fut ? 'Planejar refeição' : 'Registrar refeição'} livre exigeQtd={!fut} itens={r0 ? r0.itens : []} repetir={[...doPlano, ...repeticoes(nome, d)]} onPronto={salvar} topo={<div class="fx g8" style="margin-bottom:12px">{r0 ? <span class="t2 pq cr">Horário</span> : <select class="en-t cr" style="min-height:46px;border-radius:99px" aria-label="Refeição" value={nome} onChange={e => setNome(e.currentTarget.value)}>{nomes.map(n => <option key={n}>{n}</option>)}</select>}<input class="en-t" type="time" value={hora} onInput={e => { if (!e.currentTarget.value) return; setHora(e.currentTarget.value); setMexeu(true); }} style="width:132px;min-height:46px;border-radius:99px" aria-label="Horário" /></div>} />;
}
const igual = (a, b) => { const c = l => l.map(i => (i.ref || i.n) + ':' + Math.round(i.g)).sort().join('|'); return c(a) === c(b); };
