// Substituição nutricional: acha a quantidade do outro alimento que mais se aproxima e diz quando não fecha
import { alimento, todosAlimentos, nutrientes, medidas, precoG, prefs, favorito, evitado, ehCru } from './alimentos.js';
import { vezes, mais } from './nutri.js';
import { lim, arred, fmt } from '../lib/util.js';

const KCAL = { p: 4, c: 4, g: 9 };
const FAMILIA = { prot: ['prot', 'whey', 'queijo', 'lacteo', 'embutido'], whey: ['whey', 'lacteo', 'prot', 'queijo'], lacteo: ['lacteo', 'whey', 'queijo'], queijo: ['queijo', 'lacteo', 'prot'], acomp: ['acomp', 'pao', 'legum', 'acomp_cru'], acomp_cru: ['acomp_cru', 'acomp', 'pao', 'matinal'], pao: ['pao', 'matinal', 'acomp'], matinal: ['matinal', 'pao'], legum: ['legum', 'acomp'], fruta: ['fruta'], verdura: ['verdura'], gordura: ['gordura', 'noz'], noz: ['noz', 'gordura'], embutido: ['embutido', 'prot', 'queijo'], doce: ['doce', 'fruta'], bebida: ['bebida', 'fruta'], prato: ['prato'], salgado: ['salgado', 'prato', 'pao'], tempero: ['tempero'], outro: null };

// macro que define o papel do alimento: é ele que a troca precisa preservar primeiro
export function macroAncora(v) { const e = { p: 4 * v.p, c: 4 * v.c, g: 9 * v.g }, t = e.p + e.c + e.g || 1; if (e.p / t >= 0.38) return 'p'; if (e.g / t >= 0.6) return 'g'; if (e.c / t >= 0.4) return 'c'; return Object.keys(e).sort((a, b) => e[b] - e[a])[0]; }

// quantidade ótima por mínimos quadrados em kcal, com peso maior no macro-âncora e na caloria total
export function quantidade(alvo, por100) {
  const anc = macroAncora(alvo); let n = 0, d = 0;
  for (const m of ['p', 'c', 'g']) { const w = m === anc ? 2.2 : 1, b = por100[m] * KCAL[m] / 100 * w, a = alvo[m] * KCAL[m] * w; n += a * b; d += b * b; }
  const bk = (por100.k || 0) / 100 * 1.2, ak = alvo.k * 1.2; n += ak * bk; d += bk * bk;
  return d ? n / d : 0;
}
// tolerâncias da equivalência completa
const TOL = { k: [0.1, 25], p: [0.15, 3], c: [0.15, 6], g: [0.2, 3] };
export function compara(alvo, obt) {
  const o = { ok: true, dif: {}, fora: [] };
  for (const m of ['k', 'p', 'c', 'g']) { const d = obt[m] - alvo[m]; o.dif[m] = d; const t = Math.max(TOL[m][1], Math.abs(alvo[m]) * TOL[m][0]); if (Math.abs(d) > t) { o.ok = false; o.fora.push(m); } }
  // nota de 0 a 100: distância total em kcal dos macros sobre a energia do original
  const e = Math.abs(o.dif.p) * 4 + Math.abs(o.dif.c) * 4 + Math.abs(o.dif.g) * 9; o.nota = Math.round(lim(100 - 100 * e / Math.max(40, alvo.k) * 0.8, 0, 100));
  return o;
}
const NOMES = { k: 'calorias', p: 'proteína', c: 'carboidrato', g: 'gordura' };
export function explica(c) { if (c.ok) return 'Equivalência completa em calorias e nos três macros.'; return 'Não fecha por completo: ' + c.fora.map(m => (c.dif[m] > 0 ? 'sobra ' : 'falta ') + fmt(Math.abs(c.dif[m]), m === 'k' ? 0 : 1) + (m === 'k' ? ' kcal' : ' g de ' + NOMES[m])).join(', ') + '.'; }

// arredonda para algo que dá para medir: unidades inteiras/meias quando a medida é "unidade", 5 g nos demais
export function pratico(f, g) {
  const m = medidas(f.i).filter(x => x.n !== 'g' && x.n !== 'ml'); const un = m.find(x => /unidade|fatia|clara|gema|pote|dose|gomo|lata|bife|filé/i.test(x.n));
  if (un && un.g >= 4) { const q = g / un.g; const passo = un.g >= 25 || /ovo/i.test(f.n) ? 0.5 : 1; const r = Math.max(passo, Math.round(q / passo) * passo); if (r <= 12 && Math.abs(r * un.g - g) / g < 0.16) return { q: r, u: un.n, g: arred(r * un.g, 1) }; }
  const r = g < 20 ? Math.max(1, Math.round(g)) : Math.round(g / 5) * 5; return { q: r, u: 'g', g: r };
}
// alimento que completa o que faltou (uma fonte magra de cada macro)
const COMPLEMENTO = { p: ['t486', 't410', 'l_wheyim', 't449'], c: ['t3', 't182', 'l_sevenboys', 't91'], g: ['t260', 't589', 't163'] };
export function complementa(alvo, obt, evita = []) {
  const falta = {}; for (const m of ['p', 'c', 'g']) falta[m] = alvo[m] - obt[m];
  const m = ['p', 'c', 'g'].filter(x => falta[x] > Math.max(TOL[x][1], alvo[x] * TOL[x][0])).sort((a, b) => falta[b] * KCAL[b] - falta[a] * KCAL[a])[0]; if (!m) return null;
  for (const id of COMPLEMENTO[m]) {
    if (evita.includes(id) || evitado(id)) continue; const f = alimento(id); if (!f) continue; const g = falta[m] / f[m] * 100; if (!(g > 0)) continue;
    const pr = pratico(f, g), t = mais(obt, vezes(nutrientes(f), pr.g / 100)), c = compara(alvo, t); if (c.nota > compara(alvo, obt).nota + 4) return { f, ...pr, total: t, comp: c, macro: m };
  }
  return null;
}
export function trocar(ref, g, { ordem = 'parecido', texto = '', limite = 24, v } = {}) {
  const orig = alimento(ref) || (v ? { i: null, n: '', gt: 'outro', ...v } : null); if (!orig) return [];
  const alvo = vezes(v || nutrientes(orig), g / 100), fam = FAMILIA[orig.gt], p = prefs(); const out = [];
  for (const f of todosAlimentos()) {
    if (f.i === orig.i || f.k <= 0) continue; if (!texto && fam && !fam.includes(f.gt)) continue; if (!texto && f.gt === 'acomp_cru' && orig.gt !== 'acomp_cru') continue;
    if (!texto && ehCru(f) && !ehCru(orig)) continue;
    const x = quantidade(alvo, f); if (!(x > 0) || x > 900) continue; const pr = pratico(f, x); const t = vezes(nutrientes(f), pr.g / 100), c = compara(alvo, t);
    const pg = precoG(f.i); const casa = p.casa[f.i] > 0 || (f.cr && p.casa[f.cr[0]] > 0); const mesma = f.gt === orig.gt;
    out.push({ f, ...pr, total: t, comp: c, custo: pg != null ? pg * pr.g : null, casa, fav: favorito(f.i), prat: f.pr || 2, mesma, pontos: c.nota + (mesma ? 24 : 0) + (f.r ? 16 + f.r / 7 : 0) + (favorito(f.i) ? 12 : 0) + (p.uso[f.i] ? 6 : 0) - (evitado(f.i) ? 60 : 0) });
  }
  const chave = { parecido: o => -o.pontos, preco: o => o.custo == null ? 1e6 - o.pontos : o.custo - (o.comp.nota >= 55 ? 0 : -500), pratico: o => o.prat * 100 - o.pontos, casa: o => (o.casa ? 0 : 1000) - o.pontos, gosto: o => (o.fav ? 0 : 1000) - o.pontos }[ordem] || (o => -o.pontos);
  return out.sort((a, b) => chave(a) - chave(b)).slice(0, limite);
}
// refeição inteira: escala outra refeição ou receita (0,5× a 1,8×) para chegar perto do alvo
export function trocarRefeicao(alvo, candidatas) {
  return candidatas.map(c => { const e = lim(quantidade(alvo, vezes(c.total, 1)) / 100, 0.5, 1.8); const esc = arred(e * 20) / 20; const t = vezes(c.total, esc); return { ...c, escala: esc, totalEsc: t, comp: compara(alvo, t) }; }).sort((a, b) => b.comp.nota - a.comp.nota);
}
