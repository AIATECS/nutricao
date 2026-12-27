// Primeiro acesso. O que a pessoa já acompanha entra com a senha dela (ou pelo link particular, depois do "#"),
// é gravado só neste aparelho e nunca substitui algo que ela já tenha mudado aqui.
import { get, grava, cfg, setCfg, todos, apaga } from '../lib/db.js';
import { desempacota } from './envio.js';
import { alimento } from './alimentos.js';
import { ZERO, novoItem, semQtd } from './nutri.js';
import { incompletos } from './receitas.js';
import { uid, iso, semAc } from '../lib/util.js';
import { treino, habito, importaCopia, atualiza } from './treino.js';
import { recalculaReceita } from './dias.js';
import { abreCaixa, chaveDeSenha, b64u, deB64u } from '../lib/cripto.js';
import { variante } from '../config.js';

const preenche = (id, novo) => { const a = cfg(id), o = {}; let n = 0; Object.entries(novo).forEach(([k, v]) => { if (a[k] == null || a[k] === '' || (Array.isArray(a[k]) && !a[k].length)) { o[k] = v; n++; } }); if (n) setCfg(id, o); return n; };
// ingrediente sem quantidade: [id do alimento] ou [null, nome, ignora calorias]
const vazio = ([ref, nome, zero]) => { const f = ref && alimento(ref); return f ? { id: uid(), ref, n: nome || f.n, q: 0, u: (f.u && f.u[0] && f.u[0][0]) || 'g', g: 0, v: { k: f.k, p: f.p, c: f.c, g: f.g, f: f.f || 0, na: f.na || 0 } } : { id: uid(), ref: null, n: nome, q: 0, u: 'g', g: 0, v: ZERO(), ...(zero ? { zero: true } : {}) }; };
// senha de 12 letras e números, em três grupos; o texto comprido do link também serve
export const limpaSenha = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const codLongo = s => { const m = String(s || '').match(/#inicio=([\w-]+)/); return m ? m[1] : String(s || '').trim().length > 60 ? String(s).replace(/\s+/g, '') : null; };
export const formataSenha = s => codLongo(s) ? s : limpaSenha(s).slice(0, 12).replace(/(.{4})(?=.)/g, '$1-');
export const ITER = 1000000;
/* global __PACOTES__ */
const PACOTES = typeof __PACOTES__ === 'undefined' ? {} : __PACOTES__;
const pacote = async p => { const r = await fetch(`../${p}/dados.bin`, { cache: 'no-store' }); if (!r.ok) throw new Error('sem pacote'); return new Uint8Array(await r.arrayBuffer()); };
const destranca = async (b, s) => { const k = await chaveDeSenha(s, b.slice(0, 16), ITER), o = JSON.parse(await abreCaixa(b.slice(16), k)); chaveLida = { p: o.p, k: b64u(k), sal: b64u(b.slice(0, 16)) }; return o; };
let chaveLida = null;
// a chave fica neste aparelho para a próxima atualização não pedir a senha de novo; não entra no backup
const guardaChave = () => { if (chaveLida && chaveLida.p === variante().id) setCfg('pacote', { k: chaveLida.k, sal: chaveLida.sal }); chaveLida = null; };
export const jaTemDieta = () => (cfg('inicio').versao || 1) > 1;
export const novidade = () => { const i = cfg('inicio'); return !!i.link && (i.versao || 1) < (PACOTES[variante().id] || 1); };
export async function atualizaPacote() { const c = cfg('pacote'); if (!c.k) return null; try { const b = await pacote(variante().id); if (b64u(b.slice(0, 16)) !== c.sal) return null; const o = JSON.parse(await abreCaixa(b.slice(16), deB64u(c.k))); if ((o.versao || 1) <= (cfg('inicio').versao || 1)) return null; const r = aplicaInicio(o); return { ...r, nota: o.nota || '' }; } catch { return null; } }
export async function leSenha(texto) {
  const l = codLongo(texto); if (l) { try { return await leInicio(l); } catch { throw new Error('O código chegou incompleto. Copie de novo, do começo ao fim.'); } }
  const s = limpaSenha(texto), eu = variante().id, outro = eu === 'juliana' ? 'rodrigo' : 'juliana'; if (s.length !== 12) throw new Error('A senha tem 12 letras e números.');
  let b; try { b = await pacote(eu); } catch { throw new Error('Preciso de internet para buscar seus dados. É só nesta vez.'); }
  try { return await destranca(b, s); } catch { /* pode ser a senha da outra pessoa */ }
  try { return await destranca(await pacote(outro), s); } catch { throw new Error('Senha errada. Confira letra por letra e tente de novo.'); }
}
export async function trazDados(texto) { const o = await leSenha(texto); if (o.p !== variante().id) throw new Error(`Esta senha é do app ${o.p === 'juliana' ? 'da Juliana' : 'do Rodrigo'}.`); const r = aplicaInicio(o); guardaChave(); return r; }
// item da dieta: { r: alimento, q, u, n: nome escrito por ela, fx: faixa, av: à vontade, v: valor estimado por 100 g }
export function montaItem(x) {
  if (typeof x === 'string') return x.startsWith('r_') ? { id: uid(), ref: 'r_ini_' + x.slice(2), n: (get('receitas', 'ini_' + x.slice(2)) || {}).nome, q: 0, u: 'g', g: 0, v: ZERO() } : vazio([x]);
  const ref = x.r && x.r.startsWith('r_') ? 'r_ini_' + x.r.slice(2) : x.r || null, f = ref && alimento(ref); const it = f && x.q > 0 ? novoItem(ref, x.q, x.u) : { ...vazio([ref, x.n]), u: x.u || 'g' }; if (!f && x.q > 0) { it.q = x.q; it.g = x.q; }
  if (x.n) it.n = x.n; if (x.fx) it.fx = x.fx; if (x.av) it.av = true; if (x.sp) it.sp = x.sp; const rec = ref && ref.startsWith('r_') ? get('receitas', ref.slice(2)) : null; if (x.v && !(rec && rec.itens.length && !incompletos(rec).length)) { it.v = { ...ZERO(), ...x.v }; it.est = true; } return it;
}
// rascunho em que ninguém mexeu: pode dar lugar à dieta de verdade
const intocado = p => !!p.rascunho && !(p.refeicoes || []).some(m => (m.itens || []).some(i => i.g > 0));
const montaRef = m => ({ nome: m.n, hora: m.h, itens: m.i.map(montaItem), alts: (m.a || []).map(a => ({ id: uid(), nome: a.n, itens: a.i.map(montaItem) })) });
const marcaI = l => (l || []).map(i => [i.ref, i.n, i.q || 0, i.u, i.fx || 0, i.av ? 1 : 0]);
const marcaRef = m => JSON.stringify([m.nome, m.hora, marcaI(m.itens), (m.alts || []).map(a => marcaI(a.itens))]);
// Atualização de uma dieta que já está no aparelho. Compara três versões de cada refeição: como chegou da última vez (base), como está aqui e como vem agora.
// O que a pessoa não mexeu acompanha a versão nova; o que ela mudou, criou ou apagou continua do jeito dela.
const idI = i => i.ref || semAc(i.n), chI = i => JSON.stringify([i.ref, i.n, i.q || 0, i.u, i.fx || 0, i.av ? 1 : 0]);
const leMarca = s => { const [nome, hora, itens, alts] = JSON.parse(s); return { nome, hora, itens: itens.map(([ref, n, q, u, fx, av]) => ({ ref, n, q, u, fx, av })), alts }; };
function juntaRef(m, base, novo) {
  const bi = new Map(base.itens.map(i => [idI(i), i])), ni = new Map(novo.itens.map((i, k) => [idI(i), { ...i, k }])), out = [];
  (m.itens || []).forEach(i => { const id = idI(i), b = bi.get(id), n = ni.get(id); if (b && chI(i) === chI(b)) { if (n) out.push({ ...n, id: i.id }); } else if (n && n.g > 0 && semQtd(i)) out.push({ ...n, id: i.id }); else out.push({ ...i, k: n ? n.k : 99 }); });
  const tem = new Set(out.map(idI)); ni.forEach((n, id) => { if (!tem.has(id) && !bi.has(id)) out.push(n); }); out.sort((a, b) => a.k - b.k);
  return { ...m, nome: m.nome === base.nome ? novo.nome : m.nome, hora: m.hora === base.hora ? novo.hora : m.hora, itens: out.map(({ k, ...i }) => i), alts: JSON.stringify((m.alts || []).map(a => marcaI(a.itens))) === JSON.stringify(base.alts) ? novo.alts : m.alts, pk: marcaRef(novo) };
}
function juntaDieta(at, p, ants, r) {
  const novas = p.refs.map(m => ({ k: semAc(m.n), de: m.de ? semAc(m.de) : null, novo: montaRef(m) })), velhas = new Map(); ants.forEach(ant => ant && ant.refs.forEach(m => { const k = semAc(m.n); if (!velhas.has(k)) velhas.set(k, marcaRef(montaRef(m))); })); const usadas = new Set(), out = [];
  (at.refeicoes || []).forEach(m => { const k = semAc(m.nome), n = novas.find(x => x.k === k || x.de === k), b = m.pk || velhas.get(k);
    if (n && b) { usadas.add(n); const x = juntaRef(m, leMarca(b), n.novo); if (marcaRef(x) !== x.pk) r.mantidas = (r.mantidas || 0) + 1; out.push(x); } else if (n) { usadas.add(n); out.push(m); } else if (!(b && marcaRef(m) === b)) out.push(m); });
  novas.filter(n => !usadas.has(n) && !velhas.has(n.k) && !velhas.has(n.de)).forEach(n => out.push({ ...n.novo, id: uid(), pk: marcaRef(n.novo) })); out.sort((a, b) => a.hora < b.hora ? -1 : a.hora > b.hora ? 1 : 0); grava('planos', { ...at, refeicoes: out }); r.planos++;
}
function aplicaDieta(o, r) {
  const ex = todos('planos'), daqui = cfg('inicio').versao || 1, tipos = new Set(o.planos.map(p => p.tipo)); if (o.versao <= daqui) return; ex.filter(p => !tipos.has(p.tipo) && String(p.id).startsWith('ini_') && intocado(p)).forEach(p => apaga('planos', p.id));
  o.planos.forEach((p, i) => { const at = ex.find(x => x.tipo === p.tipo), ids = {}; if (at && daqui > 1) return juntaDieta(at, p, (o.anteriores || []).map(v => v.find(x => x.tipo === p.tipo)), r); ((at && at.refeicoes) || []).forEach(m => { ids[semAc(m.nome)] = m.id; });
    if (at && !intocado(at)) { grava('planos', { ...at, id: uid(), tipo: 'especial', nome: `${at.nome} (anterior)`, ordem: 50 + i }); r.guardado = (r.guardado || 0) + 1; }
    grava('planos', { id: at ? at.id : 'ini_' + p.tipo, tipo: p.tipo, nome: p.nome, ordem: i, rascunho: false, refeicoes: p.refs.map(m => { const n = montaRef(m); return { ...n, id: ids[semAc(m.n)] || uid(), pk: marcaRef(n) }; }) }); r.planos++; });
}
export async function leInicio(cod) { const o = await desempacota(cod); if (!o || o.v !== 1 || !o.p) throw new Error('Este link não é de um primeiro acesso.'); return o; }
export function aplicaInicio(o) {
  if (o.p !== variante().id) throw new Error('Este link é do app da outra pessoa.'); const r = { perfil: 0, bio: 0, fav: 0, receitas: 0, planos: 0 };
  if (o.perfil) r.perfil = preenche('perfil', o.perfil); if (o.metas) preenche('metas', o.metas); if (o.objetivos) preenche('objetivos', o.objetivos); if (o.prefs) preenche('prefs', o.prefs);
  (o.bio || []).forEach(b => { const id = 'ini_' + b.ts; if (get('bio', id)) return; grava('bio', { id, fonte: 'inicio', ...b }, { silencioso: true }); r.bio++; });
  if (o.fav) { const a = cfg('alim', { fav: {} }); const fav = { ...a.fav }; o.fav.forEach(i => { if (alimento(i) && !fav[i]) { fav[i] = 1; r.fav++; } }); setCfg('alim', { fav }); }
  (o.receitas || []).forEach(x => { const id = 'ini_' + x.id; const a = get('receitas', id); if (a && !(o.versao > 1 && a.rascunho && !(a.itens || []).some(i => i.g > 0))) return; grava('receitas', { id, nome: x.nome, itens: x.itens.map(y => Array.isArray(y) ? vazio(y) : montaItem(y)), porcoes: x.porcoes || null, pesoPronto: null, validade: x.validade || 3, modo: x.modo || '', rascunho: !x.completa }, { silencioso: true }); r.receitas++; });
  (o.semSupl || []).forEach(x => { const s = get('supl', 'ini_' + x); if (s && !s.marca && s.preco == null && s.resta == null) apaga('supl', 'ini_' + x); }); (o.supl || []).forEach(x => { const id = 'ini_' + x.id; if (!get('supl', id) && !todos('supl').some(y => semAc(y.nome) === semAc(x.nome))) grava('supl', { marca: '', freq: 'treino', dias: [1, 2, 3, 4, 5], prot100: null, preco: null, embalagem: null, resta: null, ativo: true, ...x, id }); });
  if (o.versao > 1 && o.planos) aplicaDieta(o, r); else if (!todos('planos').length) (o.planos || []).forEach((p, i) => { grava('planos', { id: 'ini_' + p.tipo, tipo: p.tipo, nome: p.nome, ordem: i, rascunho: true, refeicoes: p.refs.map(([nome, hora, itens]) => ({ id: uid(), nome, hora, alts: [], itens: (itens || []).map(ref => ref.startsWith('r_') ? { id: uid(), ref: 'r_ini_' + ref.slice(2), n: (o.receitas.find(x => x.id === ref.slice(2)) || {}).nome, q: 0, u: 'g', g: 0, v: ZERO() } : vazio([ref])) })) }, { silencioso: true }); r.planos++; });
  (o.receitas || []).forEach(x => recalculaReceita('ini_' + x.id));
  // treino do dia em que o pacote foi feito: só aparece se este navegador não tiver o app de treino
  if (o.treino) { try { importaCopia(JSON.stringify(o.treino)); r.treino = 1; } catch { /* segue sem ele */ } } atualiza(variante().treino.chave);
  aprendeDias(); setCfg('inicio', { ...cfg('inicio'), link: Date.now(), resumo: r, versao: Math.max(o.versao || 1, cfg('inicio').versao || 1) }); return r;
}
// dias de treino habituais, tirados do próprio app de musculação
export function aprendeDias() { const pr = cfg('prefs'); if (pr.diasTreino && pr.diasTreino.length) return; const h = habito(treino(), 12); if (!h) return; const n = cfg('metas').treinosSem || 4; const d = h.dias.map((q, i) => [q, i]).filter(x => x[0] > 0).sort((a, b) => b[0] - a[0]).slice(0, n).map(x => x[1]).sort(); if (d.length >= 2) setCfg('prefs', { diasTreino: d }); }
// sem link: aproveita o que já existe no app de treino (peso e altura saem da bioimpedância)
export function doTreino() { const t = treino(), b = t && t.bio.length ? t.bio.slice().sort((a, c) => c.ts - a.ts)[0] : null; if (!b) return {}; return { peso: b.peso, altura: b.peso && b.imc ? Math.round(Math.sqrt(b.peso / b.imc) * 100) : null, em: iso(b.ts) }; }
export const pronto = () => !!cfg('inicio').feito;
export const conclui = () => setCfg('inicio', { ...cfg('inicio'), feito: Date.now() });
