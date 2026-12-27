// Receitas: totais, peso pronto, valores por grama e por porção, custo e montagem de lanches
import { somaItens, vezes, mais, ZERO, totalItem } from './nutri.js';
import { precoG, alimento } from './alimentos.js';
import { somaDe, lim, soma } from '../lib/util.js';
import { todos } from '../lib/db.js';

export const pesoCru = r => somaDe((r.itens || []).map(i => i.g || 0));
export const pesoPronto = r => r.pesoPronto > 0 ? r.pesoPronto : pesoCru(r);
export function totais(r) { return somaItens(r.itens); }
export function porCem(r) { const t = totais(r), peso = pesoPronto(r); return { cem: peso ? vezes(t, 100 / peso) : ZERO(), peso, est: (r.itens || []).some(i => i.est) || !r.pesoPronto && r.cozinha }; }
export function porPorcao(r) { const n = r.porcoes || 1; return { v: vezes(totais(r), 1 / n), g: pesoPronto(r) / n }; }
export function custo(r) {
  let v = 0, faltam = []; for (const i of r.itens || []) { const p = precoG(i.ref); if (p == null) faltam.push(i.n); else v += p * i.g; }
  return { v, faltam, completo: !faltam.length && (r.itens || []).length > 0 };
}
// quantos gramas da receita atendem uma meta (de calorias ou de proteína)
export function gramasPara(r, alvo, macro = 'k') { const c = porCem(r).cem; return c[macro] ? alvo / c[macro] * 100 : null; }

/* Montar lanche: base (ex.: bisnaguinha) × unidades + recheio por unidade.
   Dado o alvo da refeição, resolve os gramas de recheio em cada unidade.
   - k: fecha as calorias · p: fecha a proteína */
export function recheioPorUnidade({ base, gUnidade, n, recheio, alvo, por = 'k', max = 40 }) {
  const b = vezes(base, gUnidade / 100 * n); const falta = (alvo[por] || 0) - b[por];
  if (!recheio[por]) return { g: 0, impossivel: 'recheio' };
  const g = falta / (recheio[por] / 100) / n;
  const usado = lim(g, 0, max); const total = mais(b, vezes(recheio, usado * n / 100));
  return { g: usado, bruto: g, total, base: b, passou: falta < 0, cortado: g > max };
}
// testa de 1 a 8 unidades e ordena pela combinação que mais se aproxima do alvo completo
export function sugereLanche({ base, gUnidade, recheio, alvo, maxG = 30, minG = 5, maxN = 8 }) {
  const out = [];
  for (let n = 1; n <= maxN; n++) {
    // mínimos quadrados em kcal de cada macro; proteína pesa o dobro
    const w = { p: 4 * 1.41, c: 4, g: 9 }; let a = 0, d = 0; const b = vezes(base, gUnidade * n / 100);
    for (const m of ['p', 'c', 'g']) { const r = recheio[m] * n / 100 * w[m]; a += r * ((alvo[m] || 0) * w[m] - b[m] * w[m]); d += r * r; }
    // e a caloria total entra como restrição forte
    const rk = recheio.k * n / 100; a += rk * 2 * ((alvo.k || 0) - b.k) * 2; d += rk * rk * 4;
    const g = lim(d ? a / d : 0, minG, maxG); const t = mais(b, vezes(recheio, g * n / 100));
    const err = Math.abs(t.k - alvo.k) / Math.max(1, alvo.k) + 1.2 * Math.max(0, (alvo.p || 0) - t.p) / Math.max(1, alvo.p || 1);
    out.push({ n, g, total: t, err, naBorda: g === maxG || g === minG });
  }
  return out.sort((x, y) => x.err - y.err);
}
// lote preparado: o que já foi comido sai dos registros de refeição, a partir do dia do preparo; "outros" é o que a outra pessoa usou
export function lote(l, r) {
  const ref = 'r_' + l.receitaId; let meu = 0; todos('dias').forEach(d => { if (d.id < l.em) return; (d.refs || []).forEach(x => { if (x.st !== 'ok' && x.st !== 'parc' && x.st !== 'subst') return; (x.itens || []).forEach(i => { if (i.ref === ref) meu += (i.g || 0) * (i.frac == null ? 1 : i.frac); }); }); });
  const usado = meu + (l.outros || 0), resta = Math.max(0, l.g - usado); return { meu, usado, resta, porcoes: l.gPorcao ? resta / l.gPorcao : null, vence: soma(l.em, l.validade || 3), cem: r ? porCem(r).cem : null };
}
export const loteAtivo = id => todos('lotes').filter(l => l.receitaId === id && !l.fim).sort((a, b) => a.em < b.em ? 1 : -1)[0] || null;
export const incompletos = r => (r.itens || []).filter(i => !i.av && (!(i.g > 0) || (!i.ref && !i.v.k && !i.zero)));
export const itensSemAlimento = r => (r.itens || []).filter(i => !alimento(i.ref));
export { totalItem };
