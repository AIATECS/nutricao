// Outras opções para uma refeição da dieta: pratos diferentes, com as quantidades calculadas para dar
// as mesmas calorias, os mesmos macros e os minerais e vitaminas que aquela refeição garante.
import { alimento, evitado, favorito, medidas, precoG, prefs } from './alimentos.js';
import { copiaItens, novoItem, somaItens } from './nutri.js';
import { compara } from './troca.js';
import { MICROS, NOMES_MI, microsCem, refMicros, somaMicros } from './micros.js';
import { ALI, PRATOS } from './pratos.js';
import { grava, todos } from '../lib/db.js';
import { clone, lim, lista, minutos, semAc, uid } from '../lib/util.js';

/* ---------- que tipo de refeição é ---------- */
const LEITE = f => f.gt === 'lacteo' && f.d && /^Leite (?!achocolatado|ferment)/.test(f.n), CAFE = f => /^(Café|Chá)/.test(f.n);
export function tipoRef({ nome = '', hora = '', itens = [] }) {
  const n = semAc(nome), h = minutos(hora || '12:00'); if (/pre.?treino/.test(n)) return ['pre']; if (/pos.?treino/.test(n)) return ['vit', 'lanche', 'jantar']; if (/vitamina|shake|noturn/.test(n)) return ['vit'];
  if (/almoco/.test(n)) return ['almoco', 'jantar']; if (/jantar|janta/.test(n)) return ['jantar', 'almoco']; if (/lanche|colacao|cafe da tarde/.test(n)) return ['lanche']; if (/cafe|desjejum/.test(n)) return ['cafe']; if (/ceia/.test(n)) return itens.some(i => (alimento(i.ref) || {}).gt === 'whey') ? ['vit'] : ['lanche', 'vit'];
  return h < 630 ? ['cafe'] : h < 870 && h > 660 ? ['almoco'] : h > 1110 && h < 1290 ? ['jantar', 'almoco'] : ['lanche', 'vit'];
}

/* ---------- alimentos da casa ---------- */
// quem já usa outro leite, outro whey ou outro requeijão na dieta continua com o dele
const CASA = { leite: LEITE, whey: f => f.gt === 'whey', requeijao: f => /^Requeijão/.test(f.n), bisnaguinha: f => /^Bisnaguinha/.test(f.n), pao: f => /^Pão de forma/.test(f.n) };
function daCasa() { const o = {}; todos('planos').forEach(p => (p.refeicoes || []).forEach(r => (r.itens || []).forEach(i => { const f = i.ref && alimento(i.ref); if (f) Object.entries(CASA).forEach(([k, t]) => { if (!o[k] && t(f)) o[k] = i.ref; }); }))); return o; }
function ingrediente(a, casa) {
  const [r0, un, nome, curto, min, max] = ALI[a], ref = casa[a] && medidas(casa[a]).some(m => m.n === un) ? casa[a] : r0, f = alimento(ref); if (!f || evitado(ref)) return null;
  const m = medidas(ref).find(x => x.n === un); return m ? { a, ref, un, g: m.g, nome: ref === r0 ? nome : f.n, curto: curto || nome.toLowerCase(), min, max, f, mi: microsCem(ref) } : null;
}

/* ---------- a conta ---------- */
const MAC = ['k', 'p', 'c', 'g', 'f', 'na'], NV = MAC.length + MICROS.length, FOLGA = 0.8;
const vetor = (x, g) => { const v = new Float64Array(NV); MAC.forEach((m, i) => { v[i] = (x.f[m] || 0) * g / 100; }); MICROS.forEach((_, i) => { v[MAC.length + i] = ((x.mi && x.mi.v[i]) || 0) * g / 100; }); return v; };
// até onde vale como equivalente: 6% nas calorias, 12% na proteína e no carboidrato, 3 g de gordura
const TOL = { k: [.06, 15], p: [.12, 3], c: [.12, 4], g: [.2, 3] };
function quantidades(s, x, esc) {
  const uni = x.un !== 'g' && x.un !== 'ml', emG = uni && s.ate > 12; let passo = s.passo || (uni ? 1 : x.un === 'ml' ? 50 : 10), de = s.de, ate = s.ate;
  if (emG) { passo = .5; de = Math.max(.5, Math.ceil(s.de / x.g / passo) * passo); ate = Math.max(de, Math.floor(s.ate / x.g / passo) * passo); }
  if (x.min && de > 0) { de = Math.max(de, x.min); passo = 10; } if (x.max) ate = Math.max(de, Math.min(ate, x.max));
  // refeição maior ou menor que a típica daquele tipo: os limites acompanham
  if (esc > 1) ate = Math.ceil(ate * esc / passo) * passo; else if (esc < 1 && de > 0) de = Math.max(passo, Math.floor(de * esc / passo) * passo);
  const l = s.op && de > 0 ? [0] : []; for (let q = de; q <= ate + 1e-9; q += passo) l.push(Math.round(q * 100) / 100); return l;
}
// tenta todas as combinações de quantidades e de alternativas. Devolve a melhor de cada variação do prato (com kiwi, com mamão...)
function resolve(prato, { alvo, casa, esc, extra }) {
  const slots = [];
  for (const s of prato.i) {
    const xs = s.a.map(a => ingrediente(a, casa)).filter(Boolean); if (!xs.length) { if (s.op) continue; return []; } const ops = [], meio = (s.de + s.ate) / 2, larg = s.ate - s.de || 1;
    xs.forEach((x, k) => quantidades(s, x, esc).forEach(q => { const g = x.un === 'g' || x.un === 'ml' || s.ate <= 12 ? q : q * x.g; ops.push({ x, k, q, v: vetor(x, q * x.g), pena: (q % 1 && x.un !== 'g' && x.un !== 'ml' ? .1 : 0) + (s.op ? (q > 0 ? .06 : 0) : .1 * ((g - meio) / larg) ** 2) }); })); slots.push({ s, ops, varia: xs.length > 1 });
  }
  const n = slots.length, kMin = new Float64Array(n + 1), kMax = new Float64Array(n + 1); for (let i = n - 1; i >= 0; i--) { const ks = slots[i].ops.map(o => o.v[0]); kMin[i] = kMin[i + 1] + Math.min(...ks); kMax[i] = kMax[i + 1] + Math.max(...ks); }
  const M = ['k', 'p', 'c', 'g'], T = M.map(m => Math.max(TOL[m][1], alvo.v[m] * TOL[m][0])), A = M.map(m => alvo.v[m]), P = [3, 1.6, 1, 1], teto = Math.max(500, alvo.v.na + 250), soma = Array.from({ length: n + 1 }, () => new Float64Array(NV)), usa = new Array(n), bons = new Map(); extra.forEach((x, i) => { soma[0][i] = x; });
  const vai = (i, pena, chave) => {
    const t = soma[i]; if (t[0] + kMin[i] > A[0] + T[0] || t[0] + kMax[i] < A[0] - T[0]) return;
    if (i === n) {
      let e = pena, menos = 0; for (let m = 0; m < 4; m++) { const d = (t[m] - A[m]) / T[m]; if (d > 1 || d < -1) return; e += d * d * P[m]; }
      for (const [k, x, peso] of alvo.conta) { const r = t[k] / x; if (r < 1) e += (1 - r) * .4 * peso; if (r < FOLGA) { menos++; e += .8 + (FOLGA - r) * 3; } } if (t[5] > teto) e += (t[5] - teto) / 150;
      const b = bons.get(chave); if (!b || e < b.e) bons.set(chave, { e, menos, ops: usa.slice() }); return;
    }
    const p = soma[i + 1], v = slots[i].varia; for (const o of slots[i].ops) { for (let j = 0; j < NV; j++) p[j] = t[j] + o.v[j]; usa[i] = o; vai(i + 1, pena + o.pena, v ? chave * 9 + o.k + 1 : chave); }
  };
  vai(0, 0, 0); return [...bons.values()].map(b => ({ ...b, slots }));
}
// variações do prato que fecham bem, de preferência com algo que não está na refeição da dieta
function variacoes(l, tem) {
  const m = Math.min(...l.map(b => b.menos)), x = l.filter(b => b.menos === m), e = Math.min(...x.map(b => b.e)), y = x.filter(b => b.e <= e + 1.1), troca = b => b.ops.filter((p, k) => p.q > 0 && b.slots[k].varia).map(p => p.x.ref), z = y.filter(b => !troca(b).some(r => tem.has(r)));
  return { menos: m, l: (z.length ? z : y).map(b => ({ ...b, troca: troca(b) })) };
}
// a fruta e o queijo se revezam de um prato para o outro. O sorteio do dia é por ingrediente, então os dois apps chegam à mesma escolha quando ela serve para ambos
function escolhe(l, dia, usados) { const nota = b => b.troca.reduce((a, r) => a + (usados[r] || 0), 0) * 1e5 + sorteio(dia + b.troca.join()) / (b.troca.some(favorito) ? 2 : 1), b = l.slice().sort((x, y) => nota(x) - nota(y))[0]; b.troca.forEach(r => { usados[r] = (usados[r] || 0) + 1; }); return b; }

const REF_K = { cafe: 330, almoco: 317, lanche: 240, pre: 340, jantar: 205, vit: 225 };
const sorteio = t => { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) % 9973; };
// o que a refeição da dieta garante de cada mineral e vitamina. Só entra na comparação o que passa de 10% da necessidade do dia
export function alvoDe(itens) {
  const v = somaItens(itens), m = somaMicros(itens), ref = refMicros(); const mic = { f: v.f, ...m.v }; const conta = ['f', ...MICROS.map(x => x[0])].map((k, i) => [i === 0 ? 4 : MAC.length + i - 1, mic[k], lim(mic[k] / ref[k] / .2, .5, 1.5), k]).filter(([, x, , k]) => x / ref[k] >= .1);
  return { v, mic, ref, conta, sem: m.sem };
}
export function comparaMicros(alvo, itens) {
  const v = somaItens(itens), m = somaMicros(itens), mic = { f: v.f, ...m.v }; const menos = alvo.conta.filter(([, x, , k]) => mic[k] < x * FOLGA).map(c => c[3]);
  const mais = ['f', ...MICROS.map(x => x[0])].filter(k => (mic[k] - alvo.mic[k]) / alvo.ref[k] >= .1 && mic[k] > alvo.mic[k] * 1.25); return { mic, menos, mais, est: m.est, sem: m.sem };
}
export const nomesMi = l => l.map(k => NOMES_MI[k]);

/* ---------- a lista ---------- */
const titulo = (p, ops, slots) => p.n.replace(/\{(\+?)(\d)\}/g, (_, com, i) => { const k = slots.findIndex(x => x.s === p.i[i - 1]), n = k >= 0 && ops[k].q > 0 ? ops[k].x.curto : ''; return com && n ? ' com ' + n : n; });
// o texto acompanha o que entrou: ingrediente opcional que o preparo não cita vai em uma frase no fim
function preparo(p, ops, slots) {
  const tem = a => ops.some((o, k) => o.q > 0 && (o.x.a === a || slots[k].s === p.i[a - 1])), t = p.modo.replace(/\{(\w+):([^}]*)\}/g, (_, a, x) => tem(a) ? x : ''); if (/\btudo\b/.test(t)) return t;
  const n = semAc(t), falta = ops.filter((o, k) => o.q > 0 && slots[k].s.op && !p.modo.includes(`{${p.i.indexOf(slots[k].s) + 1}:`) && !n.includes(semAc(o.x.nome).split(' ')[0])).map(o => o.x.nome.toLowerCase()); return falta.length ? `${t} Junte também ${lista(falta)}.` : t;
}
// "1 dose, no suco": o complemento sai quando o prato não tem suco
const semLugar = (i, ops) => { const m = (i.fx || '').match(/,? n[oa] ([^,]+)$/); return m && !ops.some(o => o.q > 0 && semAc(o.x.nome).includes(semAc(m[1]))) ? { ...i, fx: i.fx.slice(0, m.index) } : i; };
// mesmo prato: os mesmos alimentos, em qualquer quantidade
const chaveItens = l => l.filter(i => i.g > 0).map(i => i.ref || semAc(i.n)).sort().join('|');
let guarda = { ch: '', l: null };
export function opcoes({ nome, hora, itens, alts = [] }, { d = '', tipos } = {}) {
  const ts = tipos || tipoRef({ nome, hora, itens }), ev = Object.keys(prefs().evita || {}), fav = Object.keys(prefs().fav || {}), ch = JSON.stringify([ts, d, itens.map(i => [i.ref, i.g]), ev, fav, alts.map(a => chaveItens(a.itens))]); if (guarda.ch === ch) return guarda.l;
  const alvo = alvoDe(itens); if (!(alvo.v.k > 60)) return []; const casa = daCasa(), base = sorteio(d + ts[0]), tem = new Set(itens.filter(i => i.g > 0).map(i => i.ref)), ja = new Set([chaveItens(itens), ...alts.map(a => chaveItens(a.itens))]);
  // continua na refeição o que não faz parte do prato: salada à vontade, suplemento e o café
  const fixos = itens.filter(i => i.av || i.sp), cafe = itens.filter(i => i.g > 0 && i.ref && CAFE(alimento(i.ref) || { n: '' })), leite = cafe.length ? itens.filter(i => i.g > 0 && i.ref && LEITE(alimento(i.ref) || { n: '' })) : [];
  const l = []; PRATOS.forEach((p, k) => {
    const ordem = ts.indexOf(p.q); if (ordem < 0) return; const junto = p.cafe === 'leite' ? [...leite, ...cafe] : p.cafe === 'preto' ? cafe : [], extra = new Float64Array(NV); junto.forEach(i => vetor({ f: alimento(i.ref), mi: microsCem(i.ref) }, i.g).forEach((x, j) => { extra[j] += x; }));
    const r = alvo.v.k / REF_K[p.q], esc = r > 1.25 || (r < .8 && !ordem) ? r : 1, b = resolve(p, { alvo, casa, esc, extra }); if (b.length) l.push({ p, k, ordem, junto, giro: (k * 7919 + base) % 101, ...variacoes(b, tem) });
  });
  // primeiro os pratos que fecham com tudo; dentro de cada grupo, a ordem muda a cada dia para não repetir sempre os mesmos
  l.sort((a, b) => a.ordem - b.ordem || a.menos - b.menos || b.p.dois - a.p.dois || a.giro - b.giro); const usados = {}, sai = [];
  l.forEach(({ p, k, ordem, junto, l: vs }) => {
    const s = escolhe(vs, base + ':' + k, usados), novos = s.ops.filter(x => x.q > 0).map(x => ({ ...novoItem(x.x.ref, x.q, x.x.un), n: x.x.nome })), it = [...novos, ...copiaItens(junto), ...copiaItens(fixos).map(i => semLugar(i, s.ops))]; if (ja.has(chaveItens(it))) return;
    const v = somaItens(it); sai.push({ id: p.q + k, n: novos.length, junto: junto.length ? (junto.length > cafe.length ? 'café com leite' : 'café') : '', nome: titulo(p, s.ops, s.slots), min: p.min, modo: preparo(p, s.ops, s.slots), itens: it, v, comp: compara(alvo.v, v), ...comparaMicros(alvo, it), ordem, custo: custoDe(it), casa: temEmCasa(it) });
  });
  guarda = { ch, l: sai }; return sai;
}
const custoDe = l => { let t = 0; for (const i of l) { if (!(i.g > 0) || !i.ref) continue; const p = precoG(i.ref); if (p == null) return null; t += p * i.g; } return t; };
const temEmCasa = l => { const c = prefs().casa || {}; return l.filter(i => i.g > 0 && i.ref).every(i => { const f = alimento(i.ref); return c[i.ref] > 0 || (f && f.cr && c[f.cr[0]] > 0); }); };

/* ---------- usar ---------- */
// guarda como alternativa da mesma refeição em todos os tipos de dia
export function guardaOpcao(nomeRef, op) { let n = 0; todos('planos').forEach(p => { const rs = (p.refeicoes || []); if (!rs.some(r => semAc(r.nome) === semAc(nomeRef))) return; const c = clone(p); c.refeicoes.forEach(r => { if (semAc(r.nome) !== semAc(nomeRef) || (r.alts || []).some(a => chaveItens(a.itens) === chaveItens(op.itens))) return; r.alts = [...(r.alts || []), { id: uid(), nome: op.nome, itens: copiaItens(op.itens) }]; n++; }); grava('planos', c); }); return n; }
// a refeição como está na dieta, mesmo que hoje já tenha sido trocada
export function daRefeicao(a, r) { const p = a.plano && (a.plano.refeicoes || []).find(x => x.id === r.dePlano); return { nome: r.nome, hora: r.hora, itens: r.plano && r.plano.length ? r.plano : r.itens, alts: (p && p.alts) || [] }; }
// alternativas que já estão na dieta, no mesmo formato das sugestões
export const daDieta = (alts, alvo) => (alts || []).filter(a => (a.itens || []).length).map(a => { const v = somaItens(a.itens); return { id: a.id, nome: a.nome, itens: a.itens, n: a.itens.length, junto: '', v, comp: compara(alvo.v, v), ...comparaMicros(alvo, a.itens), guardada: true }; });
