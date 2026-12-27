export const DIA = 864e5;
export const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export const MESES_L = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const SEM = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
export const SEM3 = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
export const p2 = n => ('0' + n).slice(-2);
export const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);

/* ---------- datas (sempre no fuso do aparelho) ---------- */
export const iso = ms => { const d = ms == null ? new Date() : new Date(ms); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); };
export const hoje = () => iso();
export const deIso = s => { const [a, m, d] = String(s).split('-').map(Number); return new Date(a, m - 1, d, 12, 0, 0, 0); };
export const msIso = s => deIso(s).getTime();
export const soma = (s, n) => { const d = deIso(s); d.setDate(d.getDate() + n); return iso(d.getTime()); };
export const difDias = (a, b) => Math.round((msIso(b) - msIso(a)) / DIA);
export const diaSem = s => deIso(s).getDay();
export const segunda = s => soma(s, -((diaSem(s) + 6) % 7));
export const intervalo = (a, b) => { const o = []; let d = a; while (d <= b) { o.push(d); d = soma(d, 1); } return o; };
export const hhmm = ms => { const d = ms == null ? new Date() : new Date(ms); return p2(d.getHours()) + ':' + p2(d.getMinutes()); };
export const minutos = h => { const [a, b] = String(h || '0:0').split(':').map(Number); return (a || 0) * 60 + (b || 0); };
export const deMin = m => p2(Math.floor(m / 60) % 24) + ':' + p2(Math.round(m) % 60);
export const dataHora = (s, h) => { const d = deIso(s); const [a, b] = String(h || '12:00').split(':').map(Number); d.setHours(a || 0, b || 0, 0, 0); return d.getTime(); };
export const curta = s => { const d = deIso(s); return d.getDate() + '/' + p2(d.getMonth() + 1); };
export const media = s => { const d = deIso(s); return d.getDate() + ' ' + MESES[d.getMonth()]; };
export const longa = s => { const d = deIso(s); return cap(SEM[d.getDay()]) + ', ' + d.getDate() + ' de ' + MESES_L[d.getMonth()]; };
export const comAno = s => { const d = deIso(s); return d.getDate() + ' ' + MESES[d.getMonth()] + ' ' + d.getFullYear(); };
export const relativo = s => { const n = difDias(s, hoje()); return n === 0 ? 'hoje' : n === 1 ? 'ontem' : n === -1 ? 'amanhã' : n > 1 && n < 7 ? 'há ' + n + ' dias' : media(s); };
export const cap = t => t ? t[0].toUpperCase() + t.slice(1) : t;

/* ---------- números em português ---------- */
export const num = v => { if (typeof v === 'number') return isFinite(v) ? v : 0; let t = String(v == null ? '' : v).trim(); if (/,\d*$/.test(t)) t = t.replace(/\./g, '').replace(',', '.'); const n = parseFloat(t); return isNaN(n) ? 0 : n; };
export const temNum = v => v !== '' && v != null && !isNaN(parseFloat(String(v).replace(',', '.')));
export const arred = (v, c = 0) => { const f = 10 ** c; return Math.round((v + Number.EPSILON) * f) / f; };
export const fmt = (v, c = 0) => v == null || !isFinite(v) ? '–' : arred(v, c).toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: c });
export const fmtF = (v, c = 1) => v == null || !isFinite(v) ? '–' : arred(v, c).toLocaleString('pt-BR', { minimumFractionDigits: c, maximumFractionDigits: c });
export const sinal = (v, c = 1) => v == null || !isFinite(v) ? '–' : (arred(v, c) > 0 ? '+' : arred(v, c) < 0 ? '−' : '') + fmt(Math.abs(v), c);
export const grana = v => v == null || !isFinite(v) ? '–' : v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const pct = v => fmt(v * 100) + '%';
export const lim = (v, a, b) => Math.max(a, Math.min(b, v));
export const fmtMin = m => { m = Math.round(m); return m >= 60 ? Math.floor(m / 60) + 'h' + (m % 60 ? p2(m % 60) : '') : m + ' min'; };
export const plural = (n, s, p) => fmt(n) + ' ' + (Math.abs(n) === 1 ? s : p || s + 's');
// "2 unidades médias", "3 colheres de sopa cheias"
const plP = w => /ão$/.test(w) ? w.replace(/ão$/, 'ões') : /[aeiouáéíóú]$/.test(w) ? w + 's' : /[rz]$/.test(w) ? w + 'es' : /l$/.test(w) ? w.replace(/l$/, 'is') : w;
export const medPl = (u, q) => q < 2 || u === 'g' || u === 'ml' ? u : u.split(' ').map((w, i) => !i || /^(médi[ao]|chei[ao]|ras[ao]|pequen[ao]|grande|picad[ao]|ralad[ao])$/.test(w) ? plP(w) : w).join(' ');
// "o jantar", "a vitamina"
export const comArtigo = n => (/^(vitamina|ceia|refei|cola[cç]|sobremesa|merenda|janta\b)/i.test(n) ? 'a ' : 'o ') + n.toLowerCase();
export const lista = (a, e = 'e') => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' ' + e + ' ' + a[a.length - 1];

/* ---------- estatística ---------- */
export const somaDe = a => a.reduce((x, y) => x + (y || 0), 0);
export const mediaDe = a => { const b = a.filter(v => v != null && isFinite(v)); return b.length ? somaDe(b) / b.length : null; };
export const mediana = a => { const b = a.filter(v => v != null && isFinite(v)).sort((x, y) => x - y); if (!b.length) return null; const m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
export const desvio = a => { const m = mediaDe(a); if (m == null || a.length < 2) return null; return Math.sqrt(somaDe(a.map(v => (v - m) ** 2)) / (a.length - 1)); };
// regressão linear simples: pontos [x, y] → {a: inclinação, b: intercepto, r2, ep: erro-padrão da inclinação}
export function reta(pts) {
  const n = pts.length; if (n < 2) return null;
  const mx = mediaDe(pts.map(p => p[0])), my = mediaDe(pts.map(p => p[1]));
  let sxy = 0, sxx = 0, syy = 0;
  for (const [x, y] of pts) { sxy += (x - mx) * (y - my); sxx += (x - mx) ** 2; syy += (y - my) ** 2; }
  if (!sxx) return null;
  const a = sxy / sxx, b = my - a * mx; let sse = 0;
  for (const [x, y] of pts) sse += (y - (a * x + b)) ** 2;
  return { a, b, n, r2: syy ? 1 - sse / syy : 1, ep: n > 2 ? Math.sqrt(sse / (n - 2) / sxx) : null };
}

/* ---------- texto ---------- */
export const semAc = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export const clone = o => typeof structuredClone === 'function' ? structuredClone(o) : JSON.parse(JSON.stringify(o));
export const ordena = (a, f, desc) => a.slice().sort((x, y) => { const p = f(x), q = f(y); return (p < q ? -1 : p > q ? 1 : 0) * (desc ? -1 : 1); });
export const grupoPor = (a, f) => a.reduce((m, x) => { const k = f(x); (m[k] = m[k] || []).push(x); return m; }, {});
