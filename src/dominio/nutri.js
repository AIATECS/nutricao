// Contas de itens, refeições e dias
import { uid, hhmm, minutos, lim } from '../lib/util.js';
import { alimento, nutrientes, medidas, medidaPadrao } from './alimentos.js';

export const ZERO = () => ({ k: 0, p: 0, c: 0, g: 0, f: 0, na: 0 });
export const mais = (a, b) => { const o = {}; for (const x of ['k', 'p', 'c', 'g', 'f', 'na']) o[x] = (a[x] || 0) + (b[x] || 0); return o; };
export const vezes = (a, n) => { const o = {}; for (const x of ['k', 'p', 'c', 'g', 'f', 'na']) o[x] = (a[x] || 0) * n; return o; };

// item: { id, ref, n, q, u, g, v:{por 100 g}, est, frac }
export function novoItem(ref, q, u) {
  const f = alimento(ref); if (!f) return null; const m = medidas(ref).find(x => x.n === u) || (u ? { n: 'g', g: 1 } : medidaPadrao(ref));
  const qt = q != null ? q : (m.n === 'g' || m.n === 'ml' ? 100 : 1);
  return { id: uid(), ref, n: f.n, q: qt, u: m.n, g: qt * m.g, v: nutrientes(f), ...(f.est ? { est: true } : {}) };
}
export function ajustaItem(it, q, u) { const m = medidas(it.ref).find(x => x.n === u) || (u === it.u && it.q ? { n: it.u, g: it.g / it.q } : { n: 'g', g: 1 }); return { ...it, q, u: m.n, g: q * m.g }; }
// "à vontade" (av) não pede quantidade nem conta caloria; fx guarda a faixa escrita na dieta, como "60 a 80 g"
export const semQtd = i => !(i.g > 0) && !i.av;
export const itemLivre = (n, v, est = true) => ({ id: uid(), ref: null, n, q: 1, u: 'porção', g: 100, v: { ...ZERO(), ...v }, est });
export const totalItem = it => vezes(it.v || ZERO(), (it.g || 0) / 100 * (it.frac == null ? 1 : it.frac));
export const somaItens = l => (l || []).reduce((a, i) => mais(a, totalItem(i)), ZERO());
export const temEstimado = l => (l || []).some(i => i.est);
export const copiaItens = l => (l || []).map(i => ({ ...i, id: uid() }));

export const STATUS = { pend: 'A fazer', ok: 'Realizada', parc: 'Parcial', subst: 'Substituída', nao: 'Não realizada' };
export const consumida = r => r.st === 'ok' || r.st === 'parc' || r.st === 'subst';
export const totalRef = r => consumida(r) ? somaItens(r.itens) : ZERO();
export const planoRef = r => somaItens(r.plano || (r.st === 'pend' ? r.itens : []));
export function totalDia(d) { return ((d && d.refs) || []).reduce((a, r) => mais(a, totalRef(r)), ZERO()); }
export function planejadoDia(d) { return ((d && d.refs) || []).filter(r => r.dePlano).reduce((a, r) => mais(a, planoRef(r)), ZERO()); }
export function pendenteDia(d) { return ((d && d.refs) || []).filter(r => r.st === 'pend').reduce((a, r) => mais(a, somaItens(r.itens)), ZERO()); }
export const aguaDia = d => ((d && d.agua) || []).reduce((a, x) => a + x.ml, 0);
export const temRegistro = d => !!d && ((d.refs || []).some(consumida));
export const ordenaRefs = l => l.slice().sort((a, b) => minutos(a.hora) - minutos(b.hora));
export function proximaRef(d, agora = hhmm()) { const p = ordenaRefs((d.refs || []).filter(r => r.st === 'pend')); return p.find(r => minutos(r.hora) >= minutos(agora) - 90) || p[p.length - 1] || null; }

// adesão ao plano: só conta refeição planejada cujo horário já passou. Troca equivalente vale 100%.
export function adesaoDia(d, { ate = null } = {}) {
  const l = ((d && d.refs) || []).filter(r => r.dePlano && (r.st !== 'pend' || (ate != null && minutos(r.hora) + 60 < ate)));
  if (!l.length) return null;
  let s = 0;
  for (const r of l) {
    const pl = somaItens(r.plano || r.itens), co = totalRef(r);
    if (r.st === 'ok') s += 1;
    else if (r.st === 'parc') s += pl.k ? lim(co.k / pl.k, 0, 1) : 0.5;
    else if (r.st === 'subst') { const d1 = pl.k ? Math.abs(co.k - pl.k) / pl.k : 0, d2 = Math.abs(co.p - pl.p); s += d1 <= 0.15 && d2 <= 8 ? 1 : 0.75; }
  }
  return s / l.length;
}
// quanto da meta foi cumprido, de 0 a 1. Passar da meta de proteína ou fibra não tira ponto.
export function cumprimento(t, m) {
  const faixa = (v, a, tol) => !a ? null : Math.abs(v - a) <= a * tol ? 1 : lim(1 - (Math.abs(v - a) - a * tol) / a, 0, 1);
  const min = (v, a) => !a ? null : lim(v / a, 0, 1);
  return { k: faixa(t.k, m.k, 0.1), p: min(t.p, m.p), c: faixa(t.c, m.c, 0.15), g: faixa(t.g, m.g, 0.15), f: min(t.f, m.f) };
}
