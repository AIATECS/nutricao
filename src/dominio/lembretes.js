// Lembretes. Um app web não consegue tocar alarme com o navegador fechado sem um servidor.
// Por isso o caminho confiável é o calendário do celular: o arquivo .ics cria eventos que se repetem e avisam sozinhos.
import { cfg, setCfg } from '../lib/db.js';
import { p2, hoje, deIso, hhmm, minutos, deMin, SEM } from '../lib/util.js';
import { auto, planos, dia } from './dias.js';
import { todos } from '../lib/db.js';

export const PADRAO = { refeicoes: { on: false, antes: 0 }, agua: { on: false, de: '08:00', ate: '20:00', cada: 120 }, supl: { on: false }, peso: { on: false, dias: [1, 4], hora: '07:00' }, registro: { on: false, hora: '21:30' } };
export const lembretes = () => ({ ...PADRAO, ...cfg('lembretes') });
export const setLembrete = (k, v) => setCfg('lembretes', { ...lembretes(), [k]: { ...lembretes()[k], ...v } });
const BY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
export function eventos() {
  const l = lembretes(), o = []; const add = (id, t, hora, dias) => o.push({ id, t, hora, dias });
  if (l.refeicoes.on) { const v = new Set(); planos().forEach(p => (p.refeicoes || []).forEach(r => { const k = r.nome + r.hora; if (v.has(k)) return; v.add(k); add('ref' + r.id, r.nome, deMin(Math.max(0, minutos(r.hora) - (l.refeicoes.antes || 0)))); })); }
  if (l.agua.on) for (let m = minutos(l.agua.de); m <= minutos(l.agua.ate); m += Math.max(30, l.agua.cada)) add('agua' + m, 'Água', deMin(m));
  if (l.supl.on) todos('supl').filter(s => s.ativo !== false).forEach(s => (s.horas || []).forEach((h, i) => add('sup' + s.id + i, s.nome, h, s.freq === 'semana' ? s.dias : null)));
  if (l.peso.on) add('peso', 'Pesagem em jejum', l.peso.hora, l.peso.dias); if (l.registro.on) add('reg', auto() ? 'Comeu algo diferente hoje? Conte no app' : 'Fechar o registro do dia', l.registro.hora); return o;
}
const esc = t => String(t).replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');
export function ics(nome) {
  const h = deIso(hoje()), base = `${h.getFullYear()}${p2(h.getMonth() + 1)}${p2(h.getDate())}`; const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Nutricao//PT-BR', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:' + esc('Nutrição · ' + nome)];
  eventos().forEach(e => { const t = e.hora.replace(':', ''), fim = deMin(minutos(e.hora) + 10).replace(':', ''); L.push('BEGIN:VEVENT', `UID:${e.id}-${nome.toLowerCase()}@nutricao`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`, `DTSTART:${base}T${t}00`, `DTEND:${base}T${fim}00`, e.dias && e.dias.length ? `RRULE:FREQ=WEEKLY;BYDAY=${e.dias.map(d => BY[d]).join(',')}` : 'RRULE:FREQ=DAILY', `SUMMARY:${esc(e.t)}`, 'TRANSP:TRANSPARENT', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:PT0M', `DESCRIPTION:${esc(e.t)}`, 'END:VALARM', 'END:VEVENT'); }); L.push('END:VCALENDAR'); return L.join('\r\n');
}
// enquanto o app está aberto (ou em segundo plano recente), avisa também por notificação
let relogio = null; const avisados = new Set();
export function vigia(reg) {
  clearInterval(relogio); relogio = setInterval(() => { if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return; const agora = hhmm(), d = hoje(), w = deIso(d).getDay(); eventos().filter(e => e.hora === agora && (!e.dias || e.dias.includes(w))).forEach(e => { const k = d + e.id; if (avisados.has(k)) return; avisados.add(k); if (e.id.startsWith('ref') && !dia(d).refs.some(r => r.nome === e.t && (r.st === 'pend' || r.auto))) return; try { reg ? reg.showNotification(e.t, { tag: e.id, icon: 'icon-192.png', badge: 'icon-192.png' }) : new Notification(e.t); } catch { /* sem suporte */ } }); }, 20000);
}
export { SEM };
