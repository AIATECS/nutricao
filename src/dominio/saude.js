// Entrada de dados do Samsung Health / Galaxy Watch.
// 1) Ponte: app Android que lê o Health Connect e devolve os dados criptografados para este app.
// 2) Arquivos: CSV do "Baixar dados pessoais" do Samsung Health.
import { get, grava, cfg, setCfg, todos } from '../lib/db.js';
import { iso, num, hoje, soma, arred } from '../lib/util.js';
import { deB64u, b64u, chaveNova, abreCaixa } from '../lib/cripto.js';

export const PACOTE = 'com.aiatecs.nutricao.ponte';
/* ---------- ponte ---------- */
export async function linkPonte({ dias = 30, pessoa }) {
  const { chave, txt } = await chaveNova(); void chave; setCfg('ponte', { ...cfg('ponte'), k: txt, pedidoEm: Date.now() });
  const volta = location.origin + location.pathname; const nav = /SamsungBrowser/i.test(navigator.userAgent) ? 'samsung' : 'chrome'; const ultima = cfg('ponte').ultima; const d = ultima ? Math.min(30, Math.max(3, Math.ceil((Date.now() - ultima) / 864e5) + 2)) : dias;
  const q = `v=1&pessoa=${encodeURIComponent(pessoa)}&dias=${d}&k=${txt}&nav=${nav}&volta=${encodeURIComponent(volta)}`;
  return `intent://sincronizar?${q}#Intent;scheme=nutricaoponte;package=${PACOTE};S.browser_fallback_url=${encodeURIComponent(volta + '#semponte')};end`;
}
export async function recebePonte(cod) {
  const p = cfg('ponte'); if (!p.k) throw new Error('Não há um pedido de sincronização aberto neste aparelho.'); let txt;
  try { txt = await abreCaixa(deB64u(cod), deB64u(p.k)); } catch { throw new Error('Os dados não correspondem ao último pedido. Toque em Sincronizar de novo.'); }
  const o = JSON.parse(txt); const r = importaPonte(o); setCfg('ponte', { ...cfg('ponte'), k: null, ultima: Date.now(), resumo: r, erros: o.erros || [], permissoes: o.perm || [] }); return r;
}
export function importaPonte(o) {
  const cont = { dias: 0, exerc: 0, sono: 0, corpo: 0 }; const dias = {}; const D = d => (dias[d] = dias[d] || {});
  Object.entries(o.dias || {}).forEach(([d, v]) => { Object.assign(D(d), Object.fromEntries(Object.entries(v).filter(([, x]) => x != null && x !== 0))); });
  (o.exerc || []).forEach(e => { if (!e.ini || !(e.min >= 1)) return; const d = D(iso(e.ini)); (d.exerc = d.exerc || []).push({ ini: e.ini, min: arred(e.min, 1), tipo: e.tipo || 'outro', titulo: e.titulo || '', kcal: e.kcal ? Math.round(e.kcal) : null, fc: e.fc ? Math.round(e.fc) : null, fcmax: e.fcmax ? Math.round(e.fcmax) : null, km: e.km ? arred(e.km, 2) : null }); cont.exerc++; });
  (o.sono || []).forEach(s => { if (!(s.min > 30)) return; const d = D(iso(s.fim)); if (d.sonoMin && d.sonoMin >= s.min) { d.cochilo = (d.cochilo || 0) + s.min; return; } if (d.sonoMin) d.cochilo = (d.cochilo || 0) + d.sonoMin; Object.assign(d, { sonoMin: Math.round(s.min), sonoIni: s.ini, sonoFim: s.fim, fases: s.fases || null, sonoNota: s.nota || null }); cont.sono++; });
  Object.entries(dias).forEach(([d, v]) => { const a = get('saude', d) || {}; const n = { ...a, ...v, id: d, src: o.src || 'ponte', em: Date.now() }; if (a.exerc && v.exerc) n.exerc = juntaExerc(a.exerc, v.exerc); else if (a.exerc && !v.exerc) n.exerc = a.exerc; grava('saude', n, { silencioso: true }); cont.dias++; });
  (o.corpo || []).forEach(c => { if (!(c.peso > 20)) return; const id = 'sh_' + c.ts; const a = get('bio', id); const sam = !c.app || /samsung|shealth/i.test(c.app); const equip = c.equip || (sam ? (c.pg != null ? 'samsung' : 'balanca') : 'outro'); if (!a) cont.corpo++; grava('bio', { ...(a || {}), id, ts: c.ts, equip, ...(equip === 'outro' ? { equipOutro: c.app } : {}), peso: arred(c.peso, 1), pg: c.pg ?? (a && a.pg) ?? null, smm: c.smm ?? (a && a.smm) ?? null, mg: c.mg ?? (a && a.mg) ?? null, agua: c.agua ?? (a && a.agua) ?? null, tmb: c.tmb ? Math.round(c.tmb) : (a && a.tmb) ?? null, mlg: c.mlg ?? (a && a.mlg) ?? null, visc: c.visc ?? (a && a.visc) ?? null, fonte: o.src || 'ponte' }, { silencioso: true }); });
  setCfg('saudeEm', { em: Date.now(), src: o.src || 'ponte' }); return cont;
}
function juntaExerc(a, b) { const m = new Map(); [...a, ...b].forEach(e => m.set(Math.round(e.ini / 6e4), e)); return [...m.values()].sort((x, y) => x.ini - y.ini); }

/* ---------- arquivos CSV do Samsung Health ---------- */
export function leCSV(txt) {
  const l = []; let c = '', r = [], q = false; for (let i = 0; i < txt.length; i++) { const x = txt[i]; if (q) { if (x === '"') { if (txt[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += x; } else if (x === '"') q = true; else if (x === ',') { r.push(c); c = ''; } else if (x === '\n' || x === '\r') { if (x === '\r' && txt[i + 1] === '\n') i++; r.push(c); c = ''; if (r.some(v => v !== '')) l.push(r); r = []; } else c += x; } if (c || r.length) { r.push(c); if (r.some(v => v !== '')) l.push(r); } return l;
}
function tabela(txt) { const l = leCSV(txt.replace(/^\uFEFF/, '')); if (!l.length) return null; let nome = '', i = 0; if (/^com\.samsung/i.test(l[0][0]) && !/time/i.test(l[0].join())) { nome = l[0][0]; i = 1; } const cab = l[i].map(h => h.trim()); const pos = {}; cab.forEach((h, j) => { pos[h.split('.').pop()] = j; }); return { nome, linhas: l.slice(i + 1), v: (r, ...ks) => { for (const k of ks) if (pos[k] != null && r[pos[k]] != null && r[pos[k]] !== '') return r[pos[k]]; return null; } }; }
// horários do Samsung: "2026-12-26 11:05:00.000" em UTC, ou milissegundos
export function tempo(v) { if (v == null) return null; if (/^\d{10,}$/.test(v)) return +v; const m = String(v).match(/(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d)(?::(\d\d))?/); return m ? Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)) : null; }
const diaDe = v => { const t = tempo(v); if (t == null) return null; return t % 864e5 === 0 ? new Date(t).toISOString().slice(0, 10) : iso(t); };
const TIPO_SAM = { 1001: 'caminhada', 1002: 'rua', 11007: 'bike', 13001: 'caminhada', 14001: 'natacao', 15001: 'escada', 15002: 'musculacao', 15003: 'bike', 15004: 'remo', 15005: 'esteira', 15006: 'eliptico', 10007: 'hiit', 10002: 'musculacao' };
export function leSamsung(arquivos) {
  const o = { src: 'arquivo', dias: {}, exerc: [], sono: [], corpo: [], lidos: [], ignorados: [] }; const D = d => (o.dias[d] = o.dias[d] || {}); const alt = cfg('perfil').altura;
  for (const { nome, txt } of arquivos) {
    const t = tabela(txt); const n = (nome + ' ' + (t ? t.nome : '')).toLowerCase(); if (!t || !t.linhas.length) { o.ignorados.push(nome); continue; } let q = 0;
    if (/health\.weight/.test(n)) t.linhas.forEach(r => { const p = num(t.v(r, 'weight')), ts = tempo(t.v(r, 'start_time', 'create_time')); if (!(p > 20) || !ts) return; const f = k => { const v = t.v(r, ...[].concat(k)); return v == null || !num(v) ? null : arred(num(v), 2); }; const smm = f('skeletal_muscle_mass') ?? (f('skeletal_muscle') ? (f('skeletal_muscle') > p * 0.65 ? null : f('skeletal_muscle')) : null); o.corpo.push({ ts, peso: p, pg: f('body_fat'), mg: f('body_fat_mass'), smm, mlg: f(['fat_free_mass', 'fat_free']), agua: f('total_body_water'), tmb: f('basal_metabolic_rate'), visc: f('vfa_level') }); q++; });
    else if (/pedometer_day_summary|activity\.day_summary|step_daily_trend/.test(n)) t.linhas.forEach(r => { const src = t.v(r, 'source_type'); if (/step_daily_trend/.test(n) && src != null && src !== '-2') return; const d = diaDe(t.v(r, 'day_time')), s = num(t.v(r, 'step_count', 'count')); if (!d || !s) return; const x = D(d); x.passos = Math.max(x.passos || 0, Math.round(s)); q++; });
    else if (/calories_burned/.test(n)) t.linhas.forEach(r => { const d = diaDe(t.v(r, 'day_time')), a = num(t.v(r, 'active_calorie')); if (!d || !a) return; const x = D(d); x.kcalAtivas = Math.round(Math.max(x.kcalAtivas || 0, a)); q++; });
    else if (/water_intake/.test(n)) t.linhas.forEach(r => { const ts = tempo(t.v(r, 'start_time')), a = num(t.v(r, 'amount')); if (!ts || !a) return; const x = D(iso(ts)); x.aguaSaude = (x.aguaSaude || 0) + a; q++; });
    else if (/shealth\.sleep(\.|$| )|health\.sleep(\.\d|\.csv| |$)/.test(n) && !/stage|combined|snoring|goal|raw/.test(n)) t.linhas.forEach(r => { const a = tempo(t.v(r, 'start_time')), b = tempo(t.v(r, 'end_time')); if (!a || !b) return; o.sono.push({ ini: a, fim: b, min: num(t.v(r, 'sleep_duration')) || (b - a) / 6e4, nota: num(t.v(r, 'sleep_score')) || null }); q++; });
    else if (/shealth\.exercise(\.|$| )/.test(n) && !/weather|recovery|extension|photo|periodization|routine|hr_zone|max_heart/.test(n)) t.linhas.forEach(r => { const a = tempo(t.v(r, 'start_time')), m = num(t.v(r, 'duration')) / 6e4; if (!a || !(m >= 1)) return; o.exerc.push({ ini: a, min: m, tipo: TIPO_SAM[t.v(r, 'exercise_type')] || 'outro', kcal: num(t.v(r, 'calorie', 'total_calorie')) || null, fc: num(t.v(r, 'mean_heart_rate')) || null, fcmax: num(t.v(r, 'max_heart_rate')) || null, km: num(t.v(r, 'distance')) / 1000 || null }); q++; });
    if (q) o.lidos.push([nome, q]); else o.ignorados.push(nome);
  }
  void alt; return o;
}
/* ---------- manual ---------- */
export function setSaude(d, campos) { return grava('saude', { ...(get('saude', d) || {}), ...campos, id: d, em: Date.now() }); }
export const ultimaSinc = () => cfg('ponte').ultima || cfg('saudeEm').em || null;
export const diasComSaude = (n = 30) => todos('saude').filter(s => s.id >= soma(hoje(), -n)).length;
export { b64u };
