// Gasto energético do dia, sem contar o mesmo esforço duas vezes
import { todos, get, cfg } from '../lib/db.js';
import { sessoesDia, treino, habito } from './treino.js';
import { mifflin, katch, idadeDe } from './calculos.js';
import { num, somaDe, hoje, soma, lim, difDias } from '../lib/util.js';
import { medicoes } from './corpo.js';

export const TIPOS = { esteira: ['Esteira', 100], corrida: ['Corrida', 160], bike: ['Bicicleta', 0], eliptico: ['Elíptico', 0], escada: ['Escada', 60], remo: ['Remo', 0], rua: ['Corrida na rua', 160], caminhada: ['Caminhada', 105], hiit: ['HIIT', 60], corda: ['Pular corda', 110], danca: ['Dança', 80], natacao: ['Natação', 0], esporte: ['Esporte', 70], outro: ['Outra atividade', 0] };
const MET = { esteira: [2.8, 3.5, 5.0], caminhada: [2.8, 3.5, 5.0], corrida: [6.0, 8.3, 10.5], rua: [6.0, 8.3, 10.5], bike: [4.0, 6.8, 8.8], eliptico: [4.0, 5.0, 7.0], escada: [4.0, 6.8, 9.0], remo: [3.5, 7.0, 8.5], hiit: [5.0, 7.0, 9.0], corda: [8.0, 10.0, 11.8], danca: [3.0, 5.0, 7.3], natacao: [4.8, 5.8, 8.3], esporte: [4.0, 6.0, 8.0], outro: [3.0, 5.0, 7.0] };
export const metDe = (tipo, int) => (MET[tipo] || MET.outro)[{ leve: 0, moderado: 1, intenso: 2 }[int] ?? 1];

export function perfilNumeros(ate = hoje()) {
  const p = cfg('perfil'), meds = medicoes().filter(m => m.iso <= ate); const comPeso = [...meds].reverse().find(m => m.peso); const comGord = [...meds].reverse().find(m => m.pg != null && m.peso);
  const peso = comPeso ? comPeso.peso : num(p.peso) || null; const recente = comGord && comGord.iso >= soma(ate, -120) ? comGord : null;
  return { peso, pesoEm: comPeso ? comPeso.iso : null, altura: num(p.altura) || null, idade: idadeDe(p), sexo: p.sexo, mlg: recente ? (recente.mlg || recente.peso * (1 - recente.pg / 100)) : null, pg: recente ? recente.pg : null, mg: recente ? recente.mg || recente.peso * recente.pg / 100 : null, tmbEquip: recente ? recente.tmb : null, equip: recente ? recente.equipNome : null, bioEm: recente ? recente.iso : null };
}
export function tmbAtual(n = perfilNumeros()) { const f = cfg('prefs').formula || 'mifflin'; const v = f === 'katch' ? katch(n.mlg) : f === 'equip' ? n.tmbEquip : null; return v || mifflin(n) || katch(n.mlg) || null; }

const sobrepoe = (a, b) => a.ini && b.ini && a.ini < b.fim && b.ini < a.fim;
/* Junta o cardio de três fontes (app de treino, este app, relógio) sem repetir.
   Mesmo horário, ou mesmo dia com tipo parecido e duração próxima = a mesma sessão; o relógio entra com calorias e batimentos. */
const FAM = { esteira: 'anda', caminhada: 'anda', corrida: 'corre', rua: 'corre' };
export function cardioDia(d) {
  const t = treino(); const base = [...(t ? t.cardio.filter(c => c.iso === d) : []), ...todos('cardio').filter(c => c.iso === d).map(c => ({ ...c, fonte: 'manual' }))].map(c => ({ ...c, fim: c.ini ? c.ini + c.min * 6e4 : null }));
  const rel = ((get('saude', d) || {}).exerc || []).filter(e => e.tipo !== 'musculacao').map(e => ({ ...e, iso: d, fonte: 'relogio', ini: e.ini, fim: e.ini + e.min * 6e4 })); const usados = new Set();
  const o = base.map(c => { const r = rel.find(e => !usados.has(e) && (sobrepoe({ ini: c.ini && c.ini - 9e5, fim: c.fim && c.fim + 9e5 }, e) || (FAM[c.tipo] || c.tipo) === (FAM[e.tipo] || e.tipo) && Math.abs(c.min - e.min) <= Math.max(8, c.min * 0.25))); if (r) usados.add(r); return r ? { ...c, kcal: r.kcal || c.kcal, fc: c.fc || r.fc, fcmax: c.fcmax || r.fcmax, km: c.km || r.km, relogio: true } : c; });
  return [...o, ...rel.filter(e => !usados.has(e) && e.min >= 5)];
}
export function musculacaoDia(d) {
  const t = treino(); const rel = ((get('saude', d) || {}).exerc || []).filter(e => e.tipo === 'musculacao'); const usados = new Set(); const l = sessoesDia(t, d).map(s => { const r = rel.find(e => !usados.has(e) && (!s.ini || s.ini < e.ini + e.min * 6e4 + 18e5 && e.ini < s.fim + 18e5)); if (r) usados.add(r); return { ...s, rel: r || null, minutos: s.dur || (r && r.min) || null }; });
  rel.filter(e => !usados.has(e)).forEach(e => l.push({ id: 'rel' + e.ini, iso: d, nome: 'Musculação (relógio)', itens: [], series: 0, vol: 0, dur: e.min, minutos: e.min, rel: e, soRelogio: true })); return l;
}
// último dia com musculação, no app de treino ou no relógio
export function semTreinoHa() { const t = treino(), a = t && t.sessoes.length ? t.sessoes[t.sessoes.length - 1].iso : '', b = todos('saude').filter(s => (s.exerc || []).some(e => e.tipo === 'musculacao' && e.min >= 15)).map(s => s.id).sort().pop() || ''; const u = a > b ? a : b; return u ? difDias(u, hoje()) : null; }
// calorias líquidas: tira o que o corpo gastaria em repouso no mesmo tempo
export const liquida = (bruta, min, tmb) => Math.max(0, bruta - tmb / 1440 * min);
export function gastoDia(d) {
  const n = perfilNumeros(d), tmb = tmbAtual(n), pr = cfg('prefs'); if (!tmb || !n.peso) return null; const fa = pr.fa || 1.3, s = get('saude', d) || {}; const partes = []; const base = tmb * fa;
  const musc = musculacaoDia(d), card = cardioDia(d); let ex = 0;
  if (pr.fonteGasto === 'relogio' && s.kcalAtivas > 0) { // o relógio já soma treino, cardio e passos: entra sozinho
    const v = tmb * 1.1 + s.kcalAtivas; return { total: v, tmb, base: tmb * 1.1, exerc: s.kcalAtivas, passos: 0, partes: [['Metabolismo basal e digestão', tmb * 1.1], ['Calorias ativas do relógio', s.kcalAtivas]], fonte: 'relogio' };
  }
  musc.forEach(m => { const min = lim(m.minutos || 50, 20, 96); const br = m.rel && m.rel.kcal ? m.rel.kcal : 5 * n.peso * min / 60; const v = liquida(br, min, tmb); ex += v; partes.push([m.nome, v, m.rel && m.rel.kcal ? 'relógio' : m.minutos ? 'estimado pela duração' : 'estimado, sem duração registrada']); });
  card.forEach(c => { const br = c.kcal || metDe(c.tipo, c.int) * n.peso * c.min / 60; const v = liquida(br, c.min, tmb); ex += v; partes.push([(TIPOS[c.tipo] || TIPOS.outro)[0] + ', ' + Math.round(c.min) + ' min', v, c.relogio || c.fonte === 'relogio' ? 'relógio' : c.kcal ? 'informado' : 'estimado']); });
  // passos: os primeiros 4 mil já estão no fator de rotina; os do cardio saem da conta
  let kp = 0; const passos = s.passos || 0; if (passos) { const doCardio = somaDe(card.map(c => (TIPOS[c.tipo] || TIPOS.outro)[1] * c.min)); const extra = Math.max(0, passos - 4000 - doCardio); kp = extra * 0.00038 * n.peso; if (kp > 1) partes.push(['Passos além da rotina', kp, Math.round(extra).toLocaleString('pt-BR') + ' passos']); }
  return { total: base + ex + kp, tmb, base, fa, exerc: ex, passos: kp, partes: [['Metabolismo basal × rotina (' + String(fa).replace('.', ',') + ')', base], ...partes], fonte: 'estimativa' };
}
// manutenção com a rotina que a pessoa declarou (treinos e cardio por semana), para quando os registros recentes são poucos
export function manutencaoRotina() { const n = perfilNumeros(), tmb = tmbAtual(n), m = cfg('metas'); if (!tmb || !n.peso) return null; const h = habito(treino(), 12), dur = lim((h && h.dur) || 50, 35, 80), tr = m.treinosSem ? ((m.treinosMin || m.treinosSem) + m.treinosSem) / 2 : 0, cd = (m.cardioUtil || 0) + (m.cardioFds || 0); const v = tr * liquida(5 * n.peso * dur / 60, dur, tmb) + liquida(5 * n.peso * cd / 60, cd, tmb); return { v: tmb * (cfg('prefs').fa || 1.3) + v / 7, exerc: v / 7, tr, cd }; }
export const exercicioDia = d => { const g = gastoDia(d); return g ? g.exerc : 0; };
// manutenção média das últimas semanas (inclui dias de treino e de descanso)
export function manutencao(dias = 28, ate = soma(hoje(), -1)) { const o = []; for (let i = 0; i < dias; i++) { const g = gastoDia(soma(ate, -i)); if (g) o.push(g.total); } return o.length ? somaDe(o) / o.length : null; }
