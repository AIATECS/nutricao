// Primeiro acesso. O que a pessoa já acompanha chega dentro do link particular dela (depois do "#"),
// é gravado só neste aparelho e nunca substitui algo que ela já tenha mudado aqui.
import { get, grava, cfg, setCfg, todos } from '../lib/db.js';
import { desempacota } from './envio.js';
import { alimento } from './alimentos.js';
import { ZERO } from './nutri.js';
import { uid, iso } from '../lib/util.js';
import { treino, habito } from './treino.js';
import { variante } from '../config.js';

const preenche = (id, novo) => { const a = cfg(id), o = {}; let n = 0; Object.entries(novo).forEach(([k, v]) => { if (a[k] == null || a[k] === '' || (Array.isArray(a[k]) && !a[k].length)) { o[k] = v; n++; } }); if (n) setCfg(id, o); return n; };
// ingrediente sem quantidade: [id do alimento] ou [null, nome, ignora calorias]
const semQtd = ([ref, nome, zero]) => { const f = ref && alimento(ref); return f ? { id: uid(), ref, n: nome || f.n, q: 0, u: (f.u && f.u[0] && f.u[0][0]) || 'g', g: 0, v: { k: f.k, p: f.p, c: f.c, g: f.g, f: f.f || 0, na: f.na || 0 } } : { id: uid(), ref: null, n: nome, q: 0, u: 'g', g: 0, v: ZERO(), ...(zero ? { zero: true } : {}) }; };
export async function leInicio(cod) { const o = await desempacota(cod); if (!o || o.v !== 1 || !o.p) throw new Error('Este link não é de um primeiro acesso.'); return o; }
export function aplicaInicio(o) {
  if (o.p !== variante().id) throw new Error('Este link é do app da outra pessoa.'); const r = { perfil: 0, bio: 0, fav: 0, receitas: 0, planos: 0 };
  if (o.perfil) r.perfil = preenche('perfil', o.perfil); if (o.metas) preenche('metas', o.metas); if (o.objetivos) preenche('objetivos', o.objetivos); if (o.prefs) preenche('prefs', o.prefs);
  (o.bio || []).forEach(b => { const id = 'ini_' + b.ts; if (get('bio', id)) return; grava('bio', { id, fonte: 'inicio', ...b }, { silencioso: true }); r.bio++; });
  if (o.fav) { const a = cfg('alim', { fav: {} }); const fav = { ...a.fav }; o.fav.forEach(i => { if (alimento(i) && !fav[i]) { fav[i] = 1; r.fav++; } }); setCfg('alim', { fav }); }
  (o.receitas || []).forEach(x => { const id = 'ini_' + x.id; if (get('receitas', id)) return; grava('receitas', { id, nome: x.nome, itens: x.itens.map(semQtd), porcoes: x.porcoes || null, pesoPronto: null, validade: x.validade || 3, modo: x.modo || '', rascunho: true }, { silencioso: true }); r.receitas++; });
  if (!todos('planos').length) (o.planos || []).forEach((p, i) => { grava('planos', { id: 'ini_' + p.tipo, tipo: p.tipo, nome: p.nome, ordem: i, rascunho: true, refeicoes: p.refs.map(([nome, hora, itens]) => ({ id: uid(), nome, hora, alts: [], itens: (itens || []).map(ref => ref.startsWith('r_') ? { id: uid(), ref: 'r_ini_' + ref.slice(2), n: (o.receitas.find(x => x.id === ref.slice(2)) || {}).nome, q: 0, u: 'g', g: 0, v: ZERO() } : semQtd([ref])) })) }, { silencioso: true }); r.planos++; });
  aprendeDias(); setCfg('inicio', { ...cfg('inicio'), link: Date.now(), resumo: r }); return r;
}
// dias de treino habituais, tirados do próprio app de musculação
export function aprendeDias() { const pr = cfg('prefs'); if (pr.diasTreino && pr.diasTreino.length) return; const h = habito(treino(), 12); if (!h) return; const n = cfg('metas').treinosSem || 4; const d = h.dias.map((q, i) => [q, i]).filter(x => x[0] > 0).sort((a, b) => b[0] - a[0]).slice(0, n).map(x => x[1]).sort(); if (d.length >= 2) setCfg('prefs', { diasTreino: d }); }
// sem link: aproveita o que já existe no app de treino (peso e altura saem da bioimpedância)
export function doTreino() { const t = treino(), b = t && t.bio.length ? t.bio.slice().sort((a, c) => c.ts - a.ts)[0] : null; if (!b) return {}; return { peso: b.peso, altura: b.peso && b.imc ? Math.round(Math.sqrt(b.peso / b.imc) * 100) : null, em: iso(b.ts) }; }
export const pronto = () => !!cfg('inicio').feito;
export const conclui = () => setCfg('inicio', { ...cfg('inicio'), feito: Date.now() });
