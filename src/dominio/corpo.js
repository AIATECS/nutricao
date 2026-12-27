// Composição corporal: históricos separados por equipamento, tendência com margem de ruído e contexto das oscilações
import { iso, hoje, soma, difDias, mediaDe, reta, fmt, fmtF, sinal, segunda, grupoPor, ordena, lim, media, hhmm, minutos } from '../lib/util.js';
import { todos, cfg, get } from '../lib/db.js';
import { treino, sessoesEm } from './treino.js';
import { imc } from './calculos.js';
import { totalDia, aguaDia, temRegistro } from './nutri.js';
import { faseEm } from './ciclo.js';

export const EQUIP = { samsung: 'Samsung Galaxy Watch', inbody: 'InBody', balanca: 'Balança', treino: 'App de treino (sem equipamento)', outro: 'Outro equipamento' };
export const equipNome = m => m.equip === 'outro' && m.equipOutro ? m.equipOutro : EQUIP[m.equip] || m.equip;
// "ruido": variação que pode acontecer sem mudança real (escolha conservadora do app)
export const METRICAS = [
  { k: 'peso', n: 'Peso', u: 'kg', c: 1, ruido: 0.8 }, { k: 'smm', n: 'Músculo esquelético', u: 'kg', c: 1, ruido: 0.6, bom: 1 }, { k: 'mg', n: 'Massa gorda', u: 'kg', c: 1, ruido: 0.9, bom: -1 },
  { k: 'pg', n: 'Gordura corporal', u: '%', c: 1, ruido: 1.5, bom: -1 }, { k: 'mlg', n: 'Massa livre de gordura', u: 'kg', c: 1, ruido: 0.9, bom: 1 }, { k: 'agua', n: 'Água corporal', u: 'kg', c: 1, ruido: 0.7 },
  { k: 'tmb', n: 'Taxa metabólica basal', u: 'kcal', c: 0, ruido: 25 }, { k: 'visc', n: 'Gordura visceral', u: '', c: 0, ruido: 1, bom: -1 }, { k: 'imc', n: 'IMC', u: '', c: 1, ruido: 0.4 }];
export const metrica = k => METRICAS.find(m => m.k === k);

function completa(b) {
  const o = { ...b, iso: iso(b.ts) }; if (o.semHora == null) { const d = new Date(b.ts); o.semHora = d.getHours() === 12 && !d.getMinutes() && !d.getSeconds() && !d.getMilliseconds(); } const alt = cfg('perfil').altura; o.equipNome = equipNome(o); const calc = [];
  if (o.mg == null && o.peso && o.pg != null) { o.mg = o.peso * o.pg / 100; calc.push('mg'); } if (o.pg == null && o.peso && o.mg != null) { o.pg = o.mg / o.peso * 100; calc.push('pg'); }
  if (o.mlg == null && o.peso && o.mg != null) { o.mlg = o.peso - o.mg; calc.push('mlg'); } if (o.imc == null && o.peso && alt) { o.imc = imc(o.peso, alt); calc.push('imc'); }
  o.calc = calc; return o;
}
// todas as medições (deste app + app de treino), sem repetir a mesma leitura
export function medicoes(equip) {
  const eqT = cfg('prefs').equipTreino || 'treino'; const l = [...todos('bio'), ...((treino() || {}).bio || []).map(b => ({ ...b, equip: eqT }))].map(completa); const m = new Map();
  const cheio = x => METRICAS.filter(y => x[y.k] != null).length;
  l.forEach(x => { const ch = [x.equip, x.iso, x.peso ? x.peso.toFixed(1) : '', x.pg != null ? x.pg.toFixed(1) : ''].join('|'); const a = m.get(ch); if (!a || cheio(x) > cheio(a)) m.set(ch, x); });
  return ordena([...m.values()].filter(x => !equip || x.equip === equip), x => x.ts);
}
export const equipamentos = () => { const g = grupoPor(medicoes(), m => m.equip); return Object.keys(g).map(k => ({ id: k, nome: g[k][g[k].length - 1].equipNome, n: g[k].length, ult: g[k][g[k].length - 1] })).sort((a, b) => b.n - a.n); };
export const serie = (l, k) => l.filter(m => m[k] != null).map(m => ({ iso: m.iso, ts: m.ts, v: m[k], id: m.id }));

// tendência por regressão. Só afirma direção quando passa do ruído do aparelho e tem medições suficientes
export function tendencia(l, k, dias = 56, ate = hoje()) {
  const mt = metrica(k), de = soma(ate, -dias), s = serie(l, k).filter(x => x.iso >= de && x.iso <= ate); const n = s.length; const per = n ? difDias(s[0].iso, s[n - 1].iso) : 0; const o = { n, dias: per, dir: 0, conf: 'insuficiente', porSemana: null, total: null };
  if (n < 4 || per < 14) { o.falta = n < 4 ? 'Preciso de pelo menos 4 medições no mesmo equipamento (há ' + n + ').' : 'As medições cobrem só ' + per + ' dias; preciso de 14 ou mais.'; return o; }
  const r = reta(s.map(x => [difDias(s[0].iso, x.iso), x.v])); if (!r) return o; o.porSemana = r.a * 7; o.total = r.a * per; o.ini = r.b; o.fim = r.b + r.a * per; o.ep = r.ep; o.r2 = r.r2;
  const forte = Math.abs(r.a) > 1.7 * (r.ep || 0); if (Math.abs(o.total) >= mt.ruido && forte) { o.dir = Math.sign(r.a); o.conf = n >= 8 && per >= 28 ? 'boa' : 'moderada'; } else { o.dir = 0; o.conf = 'sem direção clara'; }
  return o;
}
export function medias(l, k, por = 'semana') { const g = grupoPor(serie(l, k), x => por === 'semana' ? segunda(x.iso) : x.iso.slice(0, 7)); return Object.keys(g).sort().map(ch => ({ ch, v: mediaDe(g[ch].map(x => x.v)), n: g[ch].length })); }
export function comparaMed(a, b) { return METRICAS.filter(m => a[m.k] != null && b[m.k] != null).map(m => ({ ...m, a: a[m.k], b: b[m.k], d: b[m.k] - a[m.k], dentro: Math.abs(b[m.k] - a[m.k]) < m.ruido })); }

/* O que pode ter mexido na leitura. Só aponta o que os registros mostram; não conclui ganho ou perda. */
export function contexto(m, ant) {
  const o = [], falta = [], v = soma(m.iso, -1); const dias = Array.from({ length: 14 }, (_, i) => get('dias', soma(m.iso, -i - 1))).filter(temRegistro); const d1 = get('dias', v), h = minutos(hhmm(m.ts));
  if (d1 && temRegistro(d1) && dias.length >= 5) {
    const c1 = totalDia(d1), mc = mediaDe(dias.map(d => totalDia(d).c)), mn = mediaDe(dias.map(d => totalDia(d).na));
    if (mc && Math.abs(c1.c - mc) > mc * 0.3) o.push({ t: 'Glicogênio', x: `Na véspera você comeu ${fmt(c1.c)} g de carboidrato, ${c1.c > mc ? 'acima' : 'abaixo'} da sua média de ${fmt(mc)} g. Cada grama de glicogênio carrega cerca de 3 g de água, e o aparelho pode ler isso como massa magra.` });
    if (mn && c1.na > mn * 1.35 && c1.na > 2300) o.push({ t: 'Sódio', x: `A véspera teve cerca de ${fmt(c1.na)} mg de sódio, acima da sua média. Isso favorece reter água por um ou dois dias.` });
  } else falta.push('alimentação da véspera');
  const ag = dias.map(aguaDia).filter(x => x > 0); if (d1 && aguaDia(d1) > 0 && ag.length >= 4) { const ma = mediaDe(ag), a1 = aguaDia(d1); if (a1 < ma * 0.7) o.push({ t: 'Hidratação', x: `Na véspera foram ${fmtF(a1 / 1000)} L de água, contra média de ${fmtF(ma / 1000)} L. Menos água no corpo faz a bioimpedância ler mais gordura.` }); } else falta.push('água da véspera');
  if (ant && ant.agua != null && m.agua != null && Math.abs(m.agua - ant.agua) >= 0.5) o.push({ t: 'Água corporal', x: `A própria leitura mudou ${sinal(m.agua - ant.agua)} kg de água. Boa parte da diferença de massa magra costuma acompanhar essa água.` });
  const t = treino(); if (t) { const s = sessoesEm(t, v, m.iso).filter(x => !x.ini || x.ini < m.ts); if (s.length) { const u = s[s.length - 1]; const hr = u.fim ? Math.round((m.ts - u.fim) / 36e5) : null; if (hr == null || hr <= 36) o.push({ t: 'Treino recente', x: `Houve treino ${hr != null ? 'cerca de ' + Math.max(1, hr) + ' h antes' : u.iso === m.iso ? 'no mesmo dia' : 'na véspera'} (${u.nome}). Músculo treinado retém líquido por um ou dois dias.` }); } }
  if (m.semHora) falta.push('horário da medição'); else if (h > 11 * 60) o.push({ t: 'Horário', x: `Medição às ${hhmm(m.ts)}. Depois de comer e beber, a leitura muda. O mais comparável é de manhã, em jejum e após ir ao banheiro.` }); else if (ant && !ant.semHora && Math.abs(h - minutos(hhmm(ant.ts))) > 180) o.push({ t: 'Horário diferente', x: `A anterior foi às ${hhmm(ant.ts)} e esta às ${hhmm(m.ts)}.` });
  const f = faseEm(m.iso); if (f && (f.id === 'lutea' || f.id === 'menstrual')) o.push({ t: 'Ciclo menstrual', x: `Fase ${f.nome.toLowerCase()} (dia ${f.dia}). É comum reter líquido nesse período; compare com a mesma fase do ciclo anterior.` });
  if (ant && ant.equip !== m.equip) o.push({ t: 'Equipamentos diferentes', x: `${ant.equipNome} e ${m.equipNome} usam métodos próprios. A diferença entre eles não é mudança no corpo.` });
  if (m.jejum === false) o.push({ t: 'Sem jejum', x: 'Você marcou que não estava em jejum nesta medição.' });
  return { itens: o, falta };
}
export function leitura(m, ant) {
  if (!ant) return 'Primeira medição deste equipamento guardada aqui. As próximas vão mostrar a tendência.'; const d = difDias(ant.iso, m.iso), c = comparaMed(ant, m).filter(x => ['peso', 'smm', 'mg', 'pg'].includes(x.k)); const fora = c.filter(x => !x.dentro);
  if (!fora.length) return `Em ${d} ${d === 1 ? 'dia' : 'dias'}, tudo ficou dentro da variação normal do aparelho. Não dá para falar em ganho ou perda.`;
  if (d < 14) return `Mudou em ${d} ${d === 1 ? 'dia' : 'dias'}, tempo curto demais para ser músculo ou gordura de verdade. Leia como oscilação até a tendência confirmar.`;
  return 'Mudou mais que a variação normal do aparelho. Veja a tendência das últimas semanas antes de concluir.';
}
// projeção entre equipamentos é sempre hipótese: diferença média entre leituras próximas dos dois aparelhos
export function hipoteseEntre(a, b, k) { const x = medicoes(a), y = medicoes(b), p = []; x.forEach(m => { const n = y.filter(z => Math.abs(difDias(m.iso, z.iso)) <= 7 && z[k] != null).sort((q, r) => Math.abs(q.ts - m.ts) - Math.abs(r.ts - m.ts))[0]; if (n && m[k] != null) p.push(n[k] - m[k]); }); return p.length ? { dif: mediaDe(p), n: p.length, min: Math.min(...p), max: Math.max(...p) } : null; }

/* ---------- medidas com fita ---------- */
export const FITA = [['cintura', 'Cintura', 'Na parte mais fina, sem encolher a barriga'], ['abdomen', 'Abdômen', 'Na altura do umbigo'], ['quadril', 'Quadril', 'Na parte mais larga do quadril'], ['gluteos', 'Glúteos', 'No ponto mais alto do glúteo, contraído'], ['coxaD', 'Coxa direita', 'No meio da coxa, em pé'], ['coxaE', 'Coxa esquerda', 'No meio da coxa, em pé'], ['bracoD', 'Braço direito', 'Contraído, no ponto mais alto do bíceps'], ['bracoE', 'Braço esquerdo', 'Contraído, no ponto mais alto do bíceps'], ['peitoral', 'Peitoral', 'Na linha dos mamilos, após soltar o ar'], ['ombros', 'Ombros', 'Na parte mais larga'], ['pantD', 'Panturrilha direita', 'No ponto mais grosso'], ['pantE', 'Panturrilha esquerda', 'No ponto mais grosso']];
export const fitas = () => ordena(todos('medidas'), m => m.id);
export function evolucaoFita(k) { const l = fitas().filter(m => m[k] != null).map(m => ({ iso: m.iso, v: m[k] })); return l; }
export const relCQ = m => m && m.cintura && m.quadril ? m.cintura / m.quadril : null;
export { ordena, lim, media };
