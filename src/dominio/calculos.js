// Fórmulas. Cada uma devolve o resultado, a conta feita, a fonte e a limitação.
import { fmt, lim, arred } from '../lib/util.js';

export const idadeDe = p => { if (p.nasc) { const n = new Date(p.nasc + 'T12:00'), h = new Date(); let a = h.getFullYear() - n.getFullYear(); if (h.getMonth() < n.getMonth() || (h.getMonth() === n.getMonth() && h.getDate() < n.getDate())) a--; return a; } return p.idade ? p.idade + (p.idadeEm ? new Date().getFullYear() - p.idadeEm : 0) : null; };

/* ---------- taxa metabólica basal ---------- */
export const mifflin = ({ peso, altura, idade, sexo }) => peso && altura && idade ? 10 * peso + 6.25 * altura - 5 * idade + (sexo === 'M' ? 5 : -161) : null;
export const katch = mlg => mlg ? 370 + 21.6 * mlg : null;
export const cunningham = mlg => mlg ? 500 + 22 * mlg : null;
export function tmbs({ peso, altura, idade, sexo, mlg, medida, equip }) {
  const o = [];
  const mf = mifflin({ peso, altura, idade, sexo });
  o.push({ id: 'mifflin', nome: 'Mifflin-St Jeor', v: mf, conta: mf && `10 × ${fmt(peso, 1)} + 6,25 × ${fmt(altura)} − 5 × ${idade} ${sexo === 'M' ? '+ 5' : '− 161'}`, usa: 'peso, altura, idade e sexo', fonte: 'Mifflin e colaboradores, Am J Clin Nutr, 1990', limite: 'Não enxerga a sua massa muscular. Em pessoas treinadas pode ficar um pouco baixa. O erro típico é de cerca de 10%.' });
  const kt = katch(mlg);
  o.push({ id: 'katch', nome: 'Katch-McArdle', v: kt, conta: kt && `370 + 21,6 × ${fmt(mlg, 1)}`, usa: 'massa livre de gordura', fonte: 'Katch e McArdle', limite: 'Só é tão boa quanto a bioimpedância que mediu a massa livre de gordura.' });
  const cn = cunningham(mlg);
  o.push({ id: 'cunningham', nome: 'Cunningham', v: cn, conta: cn && `500 + 22 × ${fmt(mlg, 1)}`, usa: 'massa livre de gordura', fonte: 'Cunningham, Am J Clin Nutr, 1980', limite: 'Costuma dar valores mais altos. É mais usada com atletas.' });
  if (medida) o.push({ id: 'equip', nome: 'Informada pela bioimpedância', v: medida, conta: equip ? `leitura do ${equip}` : 'leitura do aparelho', usa: 'cálculo interno do aparelho', fonte: equip || 'aparelho', limite: 'Também é uma fórmula: o aparelho estima a massa livre de gordura e calcula a partir dela. Não é medição direta do metabolismo.' });
  return o;
}

/* ---------- gasto diário ---------- */
export const FATORES = [[1.2, 'Sentado quase o dia todo'], [1.3, 'Escritório, caminha um pouco'], [1.4, 'Em pé e andando parte do dia'], [1.5, 'Em pé e andando quase o dia todo']];
export const getFator = (tmb, fa) => tmb * fa;
export const META_KG = 7700; // kcal por kg de gordura corporal (aproximação clássica de Wishnofsky, 1958)

// gasto real estimado pelos próprios dados: o que comeu − o que o peso mudou
export function gastoAdaptativo({ mediaKcal, diasRegistrados, diasJanela, kgPorSemana, epKg }) {
  if (mediaKcal == null || kgPorSemana == null) return null;
  const v = mediaKcal - kgPorSemana * META_KG / 7; const margem = epKg != null ? 1.64 * epKg * META_KG / 7 : null;
  const cobertura = diasRegistrados / diasJanela;
  return { v, margem, cobertura, conf: diasJanela >= 21 && cobertura >= 0.8 && margem != null && margem < 250 ? 'boa' : diasJanela >= 14 && cobertura >= 0.65 ? 'média' : 'baixa' };
}

/* ---------- composição ---------- */
export const imc = (peso, altura) => peso && altura ? peso / (altura / 100) ** 2 : null;
export const faixaImc = v => v == null ? '' : v < 18.5 ? 'abaixo de 18,5' : v < 25 ? 'entre 18,5 e 24,9' : v < 30 ? 'entre 25 e 29,9' : '30 ou mais';
export const massaGorda = (peso, pg) => peso && pg != null ? peso * pg / 100 : null;
export const mlg = (peso, pg) => peso && pg != null ? peso * (1 - pg / 100) : null;
export const imlg = (m, altura) => m && altura ? m / (altura / 100) ** 2 : null;

/* ---------- metas sugeridas ---------- */
export const PROT = { min: 1.6, padrao: 1.8, max: 2.2 };
export function protRefeicao(peso, idade) { const f = idade >= 50 ? 0.4 : 0.3; return { g: peso * f, f }; }
export function aguaSugerida(peso, treinou) { return arred((35 * peso + (treinou ? 500 : 0)) / 50) * 50; }
export function fibraSugerida(k) { return Math.round(Math.max(25, 14 * k / 1000)); }

// ajuste em % sobre a manutenção; nunca abaixo da TMB nem além de −20% / +15%
export function sugereMetas({ manutencao, tmb, peso, ajuste = -0.1, protKg = 1.8, gordKg = 0.8 }) {
  const aj = lim(ajuste, -0.2, 0.15); let k = manutencao * (1 + aj); const avisos = [];
  if (aj !== ajuste) avisos.push('Limitei o ajuste entre −20% e +15% da manutenção.');
  if (k < tmb) { k = tmb; avisos.push('Subi a meta até a sua taxa metabólica basal: comer abaixo dela atrapalha treino e recuperação.'); }
  k = arred(k / 10) * 10; const p = Math.round(peso * lim(protKg, 1.2, 2.6)); let g = Math.round(Math.max(peso * lim(gordKg, 0.5, 1.5), k * 0.2 / 9));
  let c = Math.round((k - 4 * p - 9 * g) / 4);
  if (c < 2 * peso) { const g2 = Math.max(Math.round(peso * 0.6), Math.round(k * 0.2 / 9)); if (g2 < g) { g = g2; c = Math.round((k - 4 * p - 9 * g) / 4); } if (c < 2 * peso) avisos.push('O carboidrato ficou baixo para quem treina. Considere um déficit menor.'); }
  return { k, p, c: Math.max(0, c), g, f: fibraSugerida(k), ajuste: aj, avisos };
}
export const kcalDe = m => 4 * (m.p || 0) + 4 * (m.c || 0) + 9 * (m.g || 0);

/* ---------- disponibilidade energética ---------- */
// (energia ingerida − energia líquida do exercício) ÷ massa livre de gordura
export function dispEnergetica(k, exerc, m) { return k && m ? (k - (exerc || 0)) / m : null; }
export const faixaDisp = v => v == null ? null : v < 30 ? 'baixa' : v < 45 ? 'reduzida' : 'adequada';

/* ---------- cenários de composição ---------- */
// ritmos "pé no chão" para pessoa já treinada e sem recursos farmacológicos
export const RITMO = { F: { ganho: [0.05, 0.2] }, M: { ganho: [0.08, 0.3] } }; // kg de massa livre de gordura por mês
export function cenario({ peso, pg, pesoAlvo, pgAlvo, sexo, deficitDia = 0 }) {
  const mg = massaGorda(peso, pg), ml = mlg(peso, pg), mgA = massaGorda(pesoAlvo, pgAlvo), mlA = mlg(pesoAlvo, pgAlvo);
  const dG = mgA - mg, dM = mlA - ml; const r = RITMO[sexo === 'M' ? 'M' : 'F'].ganho; const o = { mg, ml, mgA, mlA, dG, dM, meses: null, limita: '' };
  // perda de gordura: 0,25 a 0,7% do peso por semana, como faixa sustentável
  const perda = dG < 0 ? [(-dG) / (peso * 0.007 * 4.345), (-dG) / (peso * 0.0025 * 4.345)] : [0, 0];
  const ganho = dM > 0.05 ? [dM / r[1], dM / r[0]] : [0, 0];
  o.meses = [Math.max(perda[0], ganho[0]), Math.max(perda[1], ganho[1])]; o.limita = ganho[1] > perda[1] ? 'musculo' : 'gordura';
  o.deficitTotal = dG < 0 ? -dG * META_KG : 0; if (deficitDia > 0 && dG < 0) o.semanasNoDeficit = o.deficitTotal / (deficitDia * 7);
  return o;
}
