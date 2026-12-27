import { semAc, num, arred } from '../lib/util.js';
import { get, todos, cfg, setCfg, grava } from '../lib/db.js';
import { porCem } from './receitas.js';

const BASE = new Map(); let LISTA = [];
export function carregaBase(lista) {
  BASE.clear(); LISTA = lista.map(f => ({ ...f, _t: ' ' + semAc([f.n, f.m, f.x, f.s === 'TACO' ? f.o : ''].filter(Boolean).join(' ')).replace(/[^a-z0-9%]+/g, ' ') + ' ', _n: semAc(f.n) }));
  LISTA.forEach(f => BASE.set(f.i, f));
}
export const GRUPOS = { prot: 'Carnes, peixes e ovos', whey: 'Suplementos proteicos', lacteo: 'Leites e iogurtes', queijo: 'Queijos e requeijão', acomp: 'Arroz, massas e tubérculos', acomp_cru: 'Grãos e farinhas (crus)', pao: 'Pães e similares', matinal: 'Cereais matinais', legum: 'Feijões e leguminosas', fruta: 'Frutas', verdura: 'Verduras e legumes', gordura: 'Óleos e gorduras', noz: 'Castanhas e sementes', embutido: 'Frios e embutidos', prato: 'Pratos prontos', salgado: 'Salgados e frituras', doce: 'Doces', bebida: 'Bebidas', tempero: 'Temperos e molhos', outro: 'Outros' };
export const SETORES = [['horti', 'Hortifrúti'], ['carnes', 'Carnes'], ['latic', 'Laticínios e ovos'], ['merc', 'Mercearia'], ['cong', 'Congelados'], ['supl', 'Suplementos'], ['outros', 'Outros']];
export const NUT = ['k', 'p', 'c', 'g', 'f', 'na'];

export const prefs = () => cfg('alim', { fav: {}, preco: {}, medidas: {}, casa: {}, evita: {}, emb: {}, uso: {} });
const setP = (campo, id, v) => { const p = prefs(); const o = { ...p[campo] }; if (v == null) delete o[id]; else o[id] = v; return setCfg('alim', { ...p, [campo]: o }); };
export const favorito = id => !!prefs().fav[id];
export const alternaFav = id => setP('fav', id, favorito(id) ? null : 1);
export const evitado = id => !!prefs().evita[id];
export const alternaEvita = id => setP('evita', id, evitado(id) ? null : 1);
export const setPreco = (id, v, g) => setP('preco', id, v ? { v: num(v), g: num(g) } : null);          // R$ v por g gramas
// alimento pronto usa o preço do cru, corrigido pelo rendimento
export const precoG = id => { const p = prefs().preco[id]; if (p && p.g) return p.v / p.g; const f = BASE.get(id); if (!f || !f.cr) return null; const c = prefs().preco[f.cr[0]]; return c && c.g ? c.v / c.g * f.cr[1] : null; };
// onde preço e estoque são guardados: no alimento como se compra
export const comoCompra = id => { const f = BASE.get(id); return f && f.cr && BASE.get(f.cr[0]) ? f.cr[0] : id; };
export const setMedidas = (id, l) => setP('medidas', id, l && l.length ? l : null);
export const setCasa = (id, g) => setP('casa', id, g ? num(g) : null);
export const setEmb = (id, e) => setP('emb', id, e);
// guarda também a última quantidade usada, para o próximo registro ser um toque só
export function registraUso(l) { const p = prefs(); const uso = { ...p.uso }; let n = 0; l.filter(Boolean).forEach(x => { const it = typeof x === 'string' ? { ref: x } : x; if (!it.ref) return; n++; const a = uso[it.ref] || {}; uso[it.ref] = { n: (a.n || 0) + 1, t: Date.now(), ...(it.g > 0 ? { q: it.q, u: it.u } : a.q ? { q: a.q, u: a.u } : {}) }; }); if (n) setCfg('alim', { ...p, uso }); }
export const ultimaQtd = id => { const u = prefs().uso[id]; return u && u.q > 0 && medidas(id).some(m => m.n === u.u) ? { q: u.q, u: u.u } : null; };

// alimento da base, cadastrado pela pessoa ("c_") ou receita ("r_")
export function alimento(id) {
  if (!id) return null;
  if (id.startsWith('r_')) { const r = get('receitas', id.slice(2)); return r ? receitaComoAlimento(r) : null; }
  if (id.startsWith('c_')) { const c = get('alimentos', id); return c ? { ...c, i: c.id, s: c.s || 'Cadastro próprio' } : null; }
  return BASE.get(id) || null;
}
export function receitaComoAlimento(r) {
  const v = porCem(r); const u = []; if (r.porcoes && v.peso) u.push(['porção', arred(v.peso / r.porcoes, 1)]);
  return { i: 'r_' + r.id, n: r.nome, s: 'Receita', ct: 'preparo', gt: 'prato', st: 'outros', pr: 1, u, ...v.cem, receita: true, est: v.est };
}
// cru que precisa ir ao fogo (salada, fruta e castanha não contam)
export const ehCru = f => /\bcru(a|s|as)?\b/i.test(f.n || '') && !['verdura', 'fruta', 'noz'].includes(f.gt);
export const nutrientes = f => ({ k: f.k || 0, p: f.p || 0, c: f.c || 0, g: f.g || 0, f: f.f || 0, na: f.na || 0 });

// medidas disponíveis: grama, mililitro (só com densidade conhecida), caseiras e as cadastradas pela pessoa
export function medidas(id) {
  const f = alimento(id); if (!f) return [{ n: 'g', g: 1 }];
  const m = [{ n: 'g', g: 1 }]; if (f.d) m.push({ n: 'ml', g: f.d });
  (prefs().medidas[id] || []).forEach(([n, g]) => m.push({ n, g: num(g), minha: true }));
  (f.u || []).forEach(([n, q, un]) => { if (!m.some(x => x.n === n)) m.push({ n, g: un === 'ml' ? q * (f.d || 1) : q, ml: un === 'ml' ? q : null }); });
  return m;
}
export function medidaPadrao(id) { const m = medidas(id); return m.find(x => x.minha) || m.find(x => x.n !== 'g' && x.n !== 'ml') || m[0]; }

/* ---------- pesquisa ---------- */
const VAZIAS = new Set(['de', 'da', 'do', 'com', 'e', 'a', 'o', 'em', 'sem']);
export function busca(q, { limite = 40, grupo } = {}) {
  const t = semAc(q).replace(/[^a-z0-9%]+/g, ' ').trim(); const ps = t.split(' ').filter(x => x && !VAZIAS.has(x));
  const p = prefs(), agora = Date.now();
  const cand = [...todos('alimentos').map(c => ({ ...c, i: c.id, s: c.s || 'Cadastro próprio', _t: ' ' + semAc([c.n, c.m].filter(Boolean).join(' ')) + ' ', _n: semAc(c.n), meu: 1 })),
    ...todos('receitas').filter(r => (r.itens || []).length).map(r => { const f = receitaComoAlimento(r); return { ...f, _t: ' ' + semAc(f.n) + ' ', _n: semAc(f.n), meu: 1 }; }), ...LISTA];
  const out = [];
  for (const f of cand) {
    if (grupo && f.gt !== grupo) continue;
    let s = 0;
    if (ps.length) {
      let ok = true;
      for (const w of ps) {
        if (f._t.includes(' ' + w + ' ')) s += 12; else if (f._t.includes(' ' + w)) s += 8; else if (w.length > 3 && f._t.includes(w)) s += 3;
        else if (w.length > 4 && f._t.includes(' ' + w.replace(/(s|es)$/, ''))) s += 6; else { ok = false; break; }
      }
      if (!ok) continue;
      if (f._n.startsWith(t)) s += 10; if (f._n === t) s += 12; s -= Math.min(6, f._n.length / 12);
    }
    const u = p.uso[f.i]; if (u) s += Math.min(10, 3 + u.n) + (agora - u.t < 14 * 864e5 ? 3 : 0);
    if (p.fav[f.i]) s += 8; if (f.meu) s += 5; if (f.r) s += 9 + f.r / 7; if (p.evita[f.i]) s -= 12;
    out.push([s, f]);
  }
  out.sort((a, b) => b[0] - a[0] || a[1]._n.localeCompare(b[1]._n));
  return out.slice(0, limite).map(x => x[1]);
}
export function recentes(n = 12) { const u = prefs().uso; return Object.keys(u).sort((a, b) => u[b].t - u[a].t).map(alimento).filter(Boolean).slice(0, n); }
export function favoritos() { return Object.keys(prefs().fav).map(alimento).filter(Boolean); }
export const porCodigo = cod => { const c = String(cod).replace(/\D/g, ''); const m = todos('alimentos').find(f => f.cb === c); return m ? { ...m, i: m.id } : LISTA.find(f => f.cb === c) || null; };
export const todosAlimentos = () => [...todos('alimentos').map(c => ({ ...c, i: c.id })), ...LISTA];

export function salvaAlimento(f) {
  const id = f.id || 'c_' + Math.random().toString(36).slice(2, 10);
  return grava('alimentos', { id, n: f.n.trim(), m: (f.m || '').trim() || undefined, s: f.s || 'Cadastro próprio', fonte: f.fonte, ct: f.ct || 'outro', gt: f.gt || 'outro', st: f.st || 'merc', pr: f.pr || 1, k: num(f.k), p: num(f.p), c: num(f.c), g: num(f.g), f: num(f.f), na: num(f.na), d: f.d ? num(f.d) : undefined, u: f.u || [], e: f.e, cb: f.cb || undefined });
}
// 4-4-9: o rótulo bate com os macros? (fibra e álcool explicam diferenças pequenas)
export function confereEnergia(f) { const e = 4 * num(f.p) + 4 * num(f.c) + 9 * num(f.g), k = num(f.k); if (!k || !e) return null; const d = (k - e) / Math.max(k, e); return { calculada: Math.round(e), dif: d, ok: Math.abs(d) <= 0.2 || Math.abs(k - e) < 15 }; }
