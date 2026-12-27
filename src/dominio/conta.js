// O plano conta sozinho: fecha os dias que passaram e grava o que já entrou hoje.
// Aqui só se grava o que o plano diz; o que a pessoa registrou, mudou ou apagou nunca é tocado.
import { get, cfg, setCfg, assina } from '../lib/db.js';
import { hoje, soma, intervalo, difDias, hhmm, minutos } from '../lib/util.js';
import { auto, dia, monta, mudaDia, planoDoDia, planos, suplDaRef, tipoDia } from './dias.js';
import { deHoje, toma } from './suplementos.js';

// sem abrir o app por mais tempo do que isso, supor que o plano foi seguido vira chute: aí a pessoa decide
export const LIMITE = 7;
const guardaAuto = o => setCfg('prefs', { auto: { ...(cfg('prefs').auto || {}), ...o } });
const temPlano = () => planos().some(p => (p.refeicoes || []).length);
const ehAuto = r => !!r.auto, marca = l => JSON.stringify(l.filter(r => r.st !== 'pend').map(r => [r.id, r.st, !!r.auto, r.nome, r.hora, r.auto ? (r.itens || []).map(i => [i.ref || i.n, i.g, i.v && i.v.k]) : 0]));
// suplemento ligado à refeição acompanha: entra com ela e sai se ela saiu
function ligados(a, antes) { const ids = new Set(a.refs.map(r => r.id)); antes.filter(r => ehAuto(r) && !ids.has(r.id)).forEach(r => suplDaRef(a, { ...r, st: 'pend' })); a.refs.filter(ehAuto).forEach(r => suplDaRef(a, r)); }
// suplemento com horário próprio
function comHora(d) { const h = hoje(), agora = minutos(hhmm()), a = dia(d), presos = new Set(a.refs.flatMap(r => [...(r.itens || []), ...(r.plano || [])]).map(i => i.sp).filter(Boolean)); let n = 0; if (a.livre) return 0; deHoje(d, tipoDia(d)).filter(s => !presos.has(s.id)).forEach(s => (s.horas || []).forEach((x, i) => { const ch = s.id + '_' + i; if (!x || (a.supl || {})[ch] || (a.suplNao || {})[ch] || (d === h && minutos(x) > agora)) return; toma(d, s, i, true); n++; })); return n; }
function grava(d) {
  const p = planoDoDia(d), g = get('dias', d); if (!p || (g && g.livre && d < hoje())) return 0; const antes = (g && g.refs) || [], refs = monta(d, { ...(g || {}), refs: antes }, p); let n = 0;
  const falta = refs.filter(ehAuto).some(r => r.itens.some(i => i.sp && get('supl', i.sp) && !((g && g.supl) || {})[i.sp + '_0'] && !((g && g.suplNao) || {})[i.sp + '_0']));
  if (marca(refs) !== marca(antes) || falta) { mudaDia(d, a => { a.refs = refs; ligados(a, antes); }); n++; }
  return n + comHora(d);
}
export function ligaAuto(on) { const h = hoje(); if (on) guardaAuto({ on: true, desde: h, visto: h, espera: null, novo: false }); else { const antes = ((get('dias', h) || {}).refs || []).filter(ehAuto); guardaAuto({ on: false, espera: null, novo: false }); if (antes.length) mudaDia(h, a => { antes.forEach(r => suplDaRef(a, { ...r, st: 'pend' })); }); } contaPlano(); }
// a pessoa mudou o tipo de um dia que já passou: as refeições contadas pelo plano acompanham
export const acerta = d => { const a = auto(); if (a && d >= a.desde) grava(d); };
export const entendi = () => guardaAuto({ novo: false });
// dias em que o app ficou fechado por muito tempo
export function decideEspera(sim) { const e = (cfg('prefs').auto || {}).espera; if (!e) return; guardaAuto({ espera: null }); if (sim) intervalo(e.de, e.ate).forEach(grava); }
// dia fora da rotina: o plano não entra e o dia fica fora das médias; o que a pessoa registrou continua
export function foraDoPlano(d, sim) {
  mudaDia(d, a => { const antes = a.refs; if (sim) { a.livre = true; a.completo = false; a.refs = a.refs.filter(r => !r.dePlano || (!r.auto && r.st !== 'pend')); } else { a.livre = null; a.completo = null; } ligados(a, antes); }); if (!sim) grava(d);
}
let rodando = false;
export function contaPlano() {
  if (rodando || !cfg('inicio').feito) return 0; rodando = true;
  try {
    const h = hoje(); if (!cfg('prefs').auto) { if (!temPlano()) return 0; guardaAuto({ on: true, desde: h, visto: h, novo: true }); }
    const a = auto(); if (!a) return 0; let n = 0; const visto = a.visto > a.desde ? a.visto : a.desde;
    if (visto < h) { n += grava(visto); const de = soma(visto, 1), ate = soma(h, -1); let espera = a.espera || null; if (de <= ate) { if (difDias(de, ate) + 1 > LIMITE) espera = { de: espera ? espera.de : de, ate }; else intervalo(de, ate).forEach(d => { n += grava(d); }); } guardaAuto({ visto: h, espera }); }
    return n + grava(h);
  } finally { rodando = false; }
}
// roda ao abrir, ao voltar para o app, a cada minuto e quando o plano ou o tipo do dia mudam
export function ligaRelogio() { let t = null; const logo = () => { clearTimeout(t); t = setTimeout(contaPlano, 60); }; assina(logo); setInterval(() => { if (document.visibilityState === 'visible') contaPlano(); }, 30000); contaPlano(); }
