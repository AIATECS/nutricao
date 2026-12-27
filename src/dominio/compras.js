// Lista de compras a partir do plano: soma o período, converte pronto → cru, desconta o que há em casa e fecha em embalagens
import { alimento, prefs, SETORES, precoG } from './alimentos.js';
import { planoDoDia, tipoDia } from './dias.js';
import { get, todos } from '../lib/db.js';
import { hoje, soma, fmt, fmtF, grana } from '../lib/util.js';
import { pesoPronto } from './receitas.js';
import { doseDia } from './suplementos.js';

const ALTERNATIVO = { horti: 100, carnes: 100, latic: 100, merc: 100, cong: 100, supl: 1, outros: 100 };
export function necessidades(de, dias) {
  const m = new Map(), semPlano = []; const poe = (ref, g, nome) => { if (!(g > 0)) return; const f = alimento(ref); if (!f) { const k = 'x_' + nome; const a = m.get(k) || { id: k, n: nome, g: 0, st: 'outros', solto: true }; a.g += g; m.set(k, a); return; } if (f.receita) { const r = get('receitas', ref.slice(2)), pp = pesoPronto(r); (r.itens || []).forEach(i => poe(i.ref, i.g * g / pp, i.n)); return; } const a = m.get(f.i) || { id: f.i, n: f.n, g: 0, st: f.st || 'outros', f }; a.g += g; m.set(f.i, a); };
  for (let i = 0; i < dias; i++) { const d = soma(de, i), p = planoDoDia(d); if (!p) { semPlano.push(d); continue; } p.refeicoes.forEach(r => (r.itens || []).forEach(x => poe(x.ref, x.g, x.n))); }
  return { itens: [...m.values()], semPlano };
}
const plur = (n, q) => q === 1 ? n : n.replace(/^(\S+)/, w => /l$/.test(w) ? w.replace(/l$/, 'is') : /ão$/.test(w) ? w.replace(/ão$/, 'ões') : /[rz]$/.test(w) ? w + 'es' : w + 's');
// quantidade de mercado: embalagem fechada, unidades ou peso arredondado para cima
export function comercial(f, g) {
  const p = prefs(), e = p.emb[f.i] || f.e; const un = (f.u || []).find(x => /^unidade/.test(x[0]));
  if (e) { const n = Math.ceil(g / e[1] - 0.02); return { q: Math.max(1, n), un: plur(e[0], Math.max(1, n)), g: Math.max(1, n) * e[1] }; }
  if (f.gt === 'fruta' && un && un[1] >= 30) { const comest = un[1], n = Math.ceil(g / (f.fc || 1) / comest - 0.05); return { q: Math.max(1, n), un: n === 1 ? 'unidade' : 'unidades', g: Math.max(1, n) * comest * (f.fc || 1), peso: true }; }
  const passo = ALTERNATIVO[f.st] || 100, r = Math.ceil(g / passo - 0.05) * passo; return { q: r >= 1000 ? r / 1000 : r, un: r >= 1000 ? 'kg' : 'g', g: r, solto: true };
}
export function lista(de = hoje(), dias = 7) {
  const { itens, semPlano } = necessidades(de, dias), p = prefs(), m = new Map();
  for (const x of itens) {
    if (x.solto) { m.set(x.id, { id: x.id, n: x.n, st: 'outros', usar: x.g, precisa: x.g, casa: 0, com: { q: Math.ceil(x.g), un: 'g', g: x.g } }); continue; }
    const cru = x.f.cr ? alimento(x.f.cr[0]) : null, f = cru || x.f; const g = (cru ? x.g * x.f.cr[1] : x.g) * (cru ? 1 : x.f.fc || 1); const a = m.get(f.i) || { id: f.i, f, n: f.n, st: f.st || 'outros', usar: 0, precisa: 0, conv: false }; a.usar += x.g; a.precisa += g; if (cru || x.f.fc) a.conv = true; m.set(f.i, a);
  }
  todos('supl').filter(s => s.naLista !== false && s.ativo !== false).forEach(s => { const g = doseDia(s) * dias, r = (s.resta || 0); if (g > r && s.embalagem) { const n = Math.ceil((g - r) / s.embalagem); m.set('s_' + s.id, { id: 's_' + s.id, n: s.nome + (s.marca ? ' ' + s.marca : ''), st: 'supl', usar: g, precisa: g, casa: r, com: { q: n, un: n === 1 ? 'embalagem' : 'embalagens', g: n * s.embalagem }, preco: s.preco ? s.preco * n : null }); } });
  const out = [...m.values()].map(a => { if (!a.f) return a; const casa = p.casa[a.id] || 0, falta = Math.max(0, a.precisa - casa), com = falta > 0 ? comercial(a.f, falta) : null, pg = precoG(a.id); return { ...a, casa, falta, com, preco: com && pg != null ? pg * com.g : null }; });
  const compra = out.filter(a => a.com); const setores = SETORES.map(([id, nome]) => ({ id, nome, itens: compra.filter(a => a.st === id).sort((a, b) => a.n.localeCompare(b.n)) })).filter(s => s.itens.length); const comPreco = compra.filter(a => a.preco != null);
  return { de, dias, setores, total: comPreco.reduce((s, a) => s + a.preco, 0), semPreco: compra.length - comPreco.length, n: compra.length, emCasa: out.filter(a => !a.com), semPlano };
}
export const qtd = c => fmt(c.q, c.un === 'kg' ? 2 : 0) + ' ' + c.un;
export function texto(l, { feitos = {}, extras = [], precos = true } = {}) {
  let t = `*Lista de compras* (${l.dias} dias)\n`; for (const s of l.setores) { t += `\n*${s.nome}*\n`; s.itens.forEach(a => { t += `${feitos[a.id] ? '✅' : '▫️'} ${a.n}: ${qtd(a.com)}${precos && a.preco != null ? ' (' + grana(a.preco) + ')' : ''}\n`; }); }
  if (extras.length) { t += '\n*Outros*\n'; extras.forEach(e => { t += `${e.ok ? '✅' : '▫️'} ${e.n}\n`; }); } if (precos && l.total) t += `\nTotal estimado: ${grana(l.total)}${l.semPreco ? ` (sem ${l.semPreco} ${l.semPreco === 1 ? 'item' : 'itens'} sem preço)` : ''}`; return t.trim();
}
export { fmtF, tipoDia };
