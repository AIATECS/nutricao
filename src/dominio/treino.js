// Ponte com os apps de musculação. SÓ LEITURA: nada aqui escreve nos dados do treino.
// Os apps ficam no mesmo endereço (aiatecs.github.io), por isso o navegador deixa ler direto do aparelho.
import { iso, soma, segunda, difDias, num, mediaDe, mediana, somaDe, hoje, diaSem, semAc, DIA, hhmm, minutos } from '../lib/util.js';
import { cfg, setCfg } from '../lib/db.js';

const MAPA = [
  [/abdomin|abdomen|prancha|dead bug|russian|roda abd|elevacao de joelhos|core/, ['Abdômen']],
  [/panturrilha/, ['Panturrilha']],
  [/pelvica|hip thrust|ponte|extensao de quadril|coice|gluteo/, ['Glúteos', 'Posterior']],
  [/terra sumo/, ['Glúteos', 'Posterior']], [/levantamento terra|\bterra\b/, ['Posterior', 'Costas']],
  [/rdl|romanian|stiff|good morning/, ['Posterior', 'Glúteos']],
  [/bulgaro|afundo|passada|avanco|step/, ['Quadríceps', 'Glúteos']],
  [/leg press|leg 45|hack|agachamento|squat/, ['Quadríceps', 'Glúteos']],
  [/adutora|aducao/, ['Adutores']], [/abdutora|abducao/, ['Glúteos']],
  [/extensora|perna estendida/, ['Quadríceps']], [/flexora|nordica/, ['Posterior']],
  [/triceps|diamante|esfinge/, ['Tríceps']], [/inversa|martelo/, ['Bíceps', 'Antebraço']], [/rosca/, ['Bíceps']],
  [/crucifixo inverso|crucifixo invertido|anjo invertido|face pull/, ['Ombros', 'Costas']],
  [/pike|desenvolvimento|arnold/, ['Ombros', 'Tríceps']], [/elevacao lateral|elevacao frontal|elevacao y/, ['Ombros']],
  [/supino|flexao/, ['Peito', 'Tríceps']], [/crucifixo|crossover|peck|voador/, ['Peito']],
  [/puxad|pulldown|remada|barra fixa|australiana|pullover/, ['Costas', 'Bíceps']]
];
const POR_GRUPO = { dorsal: 'Costas', costas: 'Costas', deltoide: 'Ombros', ombros: 'Ombros', ombro: 'Ombros', peitoral: 'Peito', peito: 'Peito', isquiotibiais: 'Posterior', 'posterior de coxa': 'Posterior', quadriceps: 'Quadríceps', gluteos: 'Glúteos', panturrilha: 'Panturrilha', triceps: 'Tríceps', biceps: 'Bíceps', abdome: 'Abdômen', abdomen: 'Abdômen', mmii: 'Pernas', adutores: 'Adutores', antebraco: 'Antebraço' };
export function gruposDe(nome, grupo) { const n = semAc(nome); for (const [re, g] of MAPA) if (re.test(n)) return g; const k = POR_GRUPO[semAc(grupo).split('/')[0].trim()]; return [k || 'Outros']; }

const FATOR = { total: 1, halter: 2, perna: 2, braco: 2 };
export const e1rm = (w, r) => w > 0 && r > 0 ? w * (1 + Math.min(r, 15) / 30) : 0;
const chave = n => String(n || '').trim().toLowerCase();

const minProt = l => (l || []).reduce((a, x) => a + (x.rep ? x.rep * minProt(x.partes) : num(x.min)), 0);
// cardio programado no app de treino para um dia
export function cardioPlanejado(t, d) { if (!t || !t.cardioPlano) return null; const id = t.cardioPlano[diaSem(d)]; return (id && t.protocolos.find(p => p.id === id)) || null; }
export function normaliza(db, origem = 'app') {
  if (!db || !Array.isArray(db.sessions)) return null; const modos = db.modos || {};
  const sessoes = db.sessions.filter(s => s && s.date).map(s => {
    const dia = s.dia || iso(s.date); const itens = (s.items || []).map(i => { const f = FATOR[modos[chave(i.name)]] || 1; const sets = (i.sets || []).filter(x => num(x.r) > 0).map(x => ({ t: x.tipo || 'F', w: num(x.w), r: num(x.r) })); return { nome: String(i.name || '').trim(), grupos: gruposDe(i.name, i.grupo), sets, vol: somaDe(sets.map(x => x.w * x.r)) * f, rir: i.rir == null ? null : num(i.rir) }; }).filter(i => i.sets.length);
    const dur = num(s.duration) > 0 ? num(s.duration) / 6e4 : null;
    return { id: s.id, iso: dia, ini: dur ? s.date : null, fim: dur ? s.date + s.duration : null, nome: s.planName || 'Treino', planId: s.planId, dur: dur && dur >= 10 && dur <= 180 ? dur : null, itens, series: somaDe(itens.map(i => i.sets.filter(x => x.t === 'F').length)), vol: somaDe(itens.map(i => i.vol)), check: s.checkin && s.checkin.respostas || null };
  }).filter(s => s.itens.length).sort((a, b) => a.iso < b.iso ? -1 : a.iso > b.iso ? 1 : (a.ini || 0) - (b.ini || 0));
  const cardio = (db.cardio || []).filter(c => c && c.date && num(c.min) > 0).map(c => {
    // registro feito para um dia passado é gravado pelo app de treino à meia-noite do dia seguinte: volta para o dia certo
    const d = new Date(c.date); const virada = d.getHours() === 0 && d.getMinutes() === 0 && d.getSeconds() === 0 && d.getMilliseconds() === 0;
    return { id: c.id, iso: virada ? iso(c.date - 36e5) : iso(c.date), ini: virada ? null : c.date - num(c.min) * 6e4, tipo: c.tipo || 'outro', min: num(c.min), km: num(c.km) || null, fc: num(c.fc) || null, fcmax: num(c.fcmax) || null, kcal: num(c.kcal) || null, int: c.int || null, nota: c.nota || '', fonte: 'treino' };
  }).sort((a, b) => a.iso < b.iso ? -1 : 1);
  const bio = (db.bio || []).filter(b => b && b.date && (b.peso || b.gord)).map(b => ({ id: 'tr_' + b.id, ts: b.date, peso: num(b.peso) || null, smm: num(b.musc) || null, mg: num(b.mgord) || null, pg: num(b.gord) || null, agua: num(b.agua) || null, imc: num(b.imc) || null, tmb: num(b.tmb) || null, fonte: 'treino' }));
  const planos = (db.plans || []).map(p => ({ id: p.id, nome: p.name, ex: (p.exercises || []).map(e => ({ nome: e.name, grupos: gruposDe(e.name, e.grupo), series: (e.tipos || []).filter(t => t === 'F').length || 3, reps: e.reps })) }));
  return { origem, em: Date.now(), sessoes, cardio, bio, planos, cardioPlano: db.cardioPlano || null, protocolos: (db.protocolos || []).map(p => ({ id: p.id, nome: p.nome, equip: p.equip, int: p.int, min: Math.round(minProt(p.partes)) })), cardioMeta: num(db.cardioMeta) || null, ativo: db.active ? { nome: db.active.planName, desde: db.active.started } : null };
}

let T = null, bruto = null;
export const treino = () => T;
export function leAparelho(chaveLS) { try { return localStorage.getItem(chaveLS); } catch { return null; } }
// lê do app de treino; se não houver neste aparelho, usa a última cópia importada
export function atualiza(chaveLS) {
  const txt = leAparelho(chaveLS); if (txt && txt === bruto) return T;
  if (txt) { try { const n = normaliza(JSON.parse(txt)); if (n && (n.sessoes.length || n.planos.length)) { bruto = txt; T = n; return T; } } catch { /* cai para a cópia */ } }
  const c = cfg('treinoCopia'); T = c.db ? normaliza(c.db, 'copia') : null; if (T) T.em = c.em; return T;
}
export function importaCopia(texto) { const db = JSON.parse(texto); const n = normaliza(db, 'copia'); if (!n) throw new Error('Este arquivo não é um backup do app de treino.'); setCfg('treinoCopia', { db: { sessions: db.sessions, plans: db.plans, cardio: db.cardio, bio: db.bio, modos: db.modos, cardioPlano: db.cardioPlano, protocolos: db.protocolos, cardioMeta: db.cardioMeta }, em: Date.now() }); bruto = null; return n; }
export const defineTreino = t => { T = t; bruto = null; };

/* ---------- análises ---------- */
export const sessoesEm = (t, a, b) => t ? t.sessoes.filter(s => s.iso >= a && s.iso <= b) : [];
export const sessoesDia = (t, d) => t ? t.sessoes.filter(s => s.iso === d) : [];
export function proximo(t) { if (!t || !t.planos.length) return null; let m = null, v = '9999'; for (const p of t.planos) { const u = [...t.sessoes].reverse().find(s => s.planId === p.id || s.nome === p.nome); const k = u ? u.iso : ''; if (k < v) { v = k; m = p; } } return m ? { plano: m, ultima: v || null } : null; }
// melhor série de trabalho da última vez que o exercício foi feito
export function ultimaCarga(t, nome) { const n = chave(nome); for (let i = t.sessoes.length - 1; i >= 0; i--) { const it = t.sessoes[i].itens.find(x => chave(x.nome) === n); if (!it) continue; const s = it.sets.filter(x => x.t === 'F'); if (s.length) return { ...s.reduce((a, b) => b.w > a.w || (b.w === a.w && b.r > a.r) ? b : a), iso: t.sessoes[i].iso }; } return null; }
export function habito(t, semanas = 8) {
  if (!t || !t.sessoes.length) return null; const de = soma(hoje(), -semanas * 7); let l = t.sessoes.filter(s => s.iso >= de); if (l.length < 6) l = t.sessoes.slice(-24);
  const n = [0, 0, 0, 0, 0, 0, 0]; new Set(l.map(s => s.iso)).forEach(d => n[diaSem(d)]++); const hs = l.filter(s => s.ini).map(s => minutos(hhmm(s.ini))); const dur = mediana(l.map(s => s.dur));
  const ndias = Math.max(7, difDias(l[0].iso, l[l.length - 1].iso) + 1); return { dias: n, hora: mediana(hs), dur, porSemana: new Set(l.map(s => s.iso)).size / (ndias / 7) };
}
export function volumeGrupos(l) { const g = {}; l.forEach(s => s.itens.forEach(i => { const n = i.sets.filter(x => x.t === 'F').length; i.grupos.forEach((k, j) => { g[k] = (g[k] || 0) + (j ? n * 0.5 : n); }); })); return g; }
export function porSemana(t, n = 12, fim = hoje()) {
  const o = []; let s = segunda(fim); for (let i = 0; i < n; i++, s = soma(s, -7)) { const b = soma(s, 6), l = sessoesEm(t, s, b); o.unshift({ ini: s, fim: b, treinos: new Set(l.map(x => x.iso)).size, sessoes: l.length, series: somaDe(l.map(x => x.series)), vol: somaDe(l.map(x => x.vol)), min: somaDe(l.map(x => x.dur)), grupos: volumeGrupos(l) }); }
  return o;
}
// melhor 1RM estimado de cada exercício por sessão
export function curvas(t) { const m = {}; (t ? t.sessoes : []).forEach(s => s.itens.forEach(i => { const e = Math.max(0, ...i.sets.filter(x => x.t === 'F').map(x => e1rm(x.w, x.r))), w = Math.max(0, ...i.sets.filter(x => x.t === 'F').map(x => x.w)); if (e > 0) (m[chave(i.nome)] = m[chave(i.nome)] || { nome: i.nome, grupos: i.grupos, pts: [] }).pts.push({ iso: s.iso, e, w, r: Math.max(...i.sets.filter(x => x.t === 'F' && x.w === w).map(x => x.r)) }); })); return m; }
/* Índice de força: base 100 na primeira semana. A cada semana, a média da variação dos exercícios refeitos.
   Encadeado, para trocar de exercício não criar degrau falso. */
export function indiceForca(t) {
  const c = Object.values(curvas(t)); if (!c.length) return []; const datas = t.sessoes.map(s => s.iso); let s = segunda(datas[0]); const fim = segunda(datas[datas.length - 1]); const out = []; let v = 100; const nivel = new Map();
  while (s <= fim) {
    const b = soma(s, 6), r = []; let teve = false;
    for (const x of c) { const l = x.pts.filter(p => p.iso >= s && p.iso <= b); if (!l.length) continue; teve = true; const at = Math.max(...l.map(p => p.e)); if (nivel.has(x.nome)) r.push(at / nivel.get(x.nome)); nivel.set(x.nome, at); }
    if (r.length) { const med = Math.exp(mediaDe(r.map(Math.log))); const peso = r.length / Math.max(r.length, Math.min(8, nivel.size)); v *= 1 + (med - 1) * peso; }
    out.push({ ini: s, v, n: r.length, teve }); s = soma(s, 7);
  }
  return out;
}
// compara dois períodos só nos exercícios feitos nos dois
export function desempenho(t, a1, b1, a2, b2) { const r = []; Object.values(curvas(t)).forEach(c => { const x = c.pts.filter(p => p.iso >= a1 && p.iso <= b1), y = c.pts.filter(p => p.iso >= a2 && p.iso <= b2); if (x.length && y.length) { const m1 = mediaDe(x.map(p => p.e)), m2 = mediaDe(y.map(p => p.e)); r.push({ nome: c.nome, de: m1, para: m2, v: m2 / m1 - 1, wDe: Math.max(...x.map(p => p.w)), wPara: Math.max(...y.map(p => p.w)) }); } }); return { ex: r.sort((p, q) => p.v - q.v), v: r.length ? mediaDe(r.map(x => x.v)) : null, n: r.length }; }
export function recordes(t) { const o = []; Object.values(curvas(t)).forEach(c => { let w = 0, e = 0; c.pts.forEach((p, i) => { if (i && p.w > w) o.push({ nome: c.nome, iso: p.iso, tipo: 'carga', w: p.w, r: p.r, antes: w }); else if (i && p.e > e * 1.005) o.push({ nome: c.nome, iso: p.iso, tipo: 'reps', w: p.w, r: p.r }); w = Math.max(w, p.w); e = Math.max(e, p.e); }); }); return o.sort((a, b) => a.iso < b.iso ? 1 : -1); }
export function pausas(t, min = 10) {
  if (!t || t.sessoes.length < 2) return []; const d = [...new Set(t.sessoes.map(s => s.iso))], ind = indiceForca(t), o = []; const val = s => { const p = ind.filter(x => x.ini <= s && x.teve); return p.length ? p[p.length - 1].v : null; };
  for (let i = 1; i <= d.length; i++) {
    const fim = d[i] || hoje(), n = difDias(d[i - 1], fim); if (n < min) continue; const antes = val(segunda(d[i - 1])); const x = { de: d[i - 1], ate: d[i] || null, dias: n, antes };
    if (d[i]) { const dep = ind.filter(z => z.ini >= segunda(d[i]) && z.teve); x.volta = dep.length ? dep[0].v : null; const rec = dep.find(z => z.v >= antes * 0.98); x.recuperou = rec ? soma(rec.ini, 6) < hoje() ? rec.ini : hoje() : null; x.treinosAte = rec ? t.sessoes.filter(s => s.iso >= d[i] && s.iso <= soma(rec.ini, 6)).length : null; x.agora = ind[ind.length - 1].v; }
    o.push(x);
  }
  return o.reverse();
}
// exercício parado: 5 ou mais treinos nos últimos 70 dias sem passar 1,5% do melhor nível dos dois primeiros
export function estagnados(t, ate = hoje()) { const de = soma(ate, -70); return Object.values(curvas(t)).map(c => { const l = c.pts.filter(p => p.iso >= de && p.iso <= ate); if (l.length < 5) return null; const ini = Math.max(l[0].e, l[1].e), dep = Math.max(...l.slice(2).map(p => p.e)); return dep <= ini * 1.015 ? { nome: c.nome, vezes: l.length, desde: l[0].iso, w: l[l.length - 1].w, v: dep / ini - 1 } : null; }).filter(Boolean).sort((a, b) => a.v - b.v); }
export const diasSemTreino = t => t && t.sessoes.length ? difDias(t.sessoes[t.sessoes.length - 1].iso, hoje()) : null;
export { DIA };
