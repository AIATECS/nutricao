import { get, todos, muda } from '../lib/db.js';
import { hoje, soma, diaSem, num, fmt } from '../lib/util.js';
import { mudaDia } from './dias.js';

export const FREQ = { dia: 'Todos os dias', treino: 'Só em dias de treino', semana: 'Dias escolhidos' };
// a dose pode ser em gramas ou no medidor do pote, quando a pessoa conta assim
export const unTxt = (s, n) => s.un === 'dose' ? (n >= 2 ? 'doses' : 'dose') : 'g';
export const doseTxt = (s, n = num(s.dose)) => `${fmt(n, 1)} ${unTxt(s, n)}`;
export const vezesDia = s => Math.max(1, (s.horas || []).length);
// média por dia em gramas (ou na unidade do suplemento)
export function doseDia(s) { const d = num(s.dose) * vezesDia(s); return s.freq === 'semana' ? d * (s.dias || []).length / 7 : s.freq === 'treino' ? d * 4 / 7 : d; }
export const custoDose = s => s.preco && s.embalagem && s.dose ? s.preco / s.embalagem * s.dose : null;
export const protDose = s => s.prot100 && s.un !== 'dose' ? s.dose * s.prot100 / 100 : null;      // gramas de proteína na dose (≠ gramas de pó)
export const custoGProt = s => s.preco && s.embalagem && s.prot100 ? s.preco / (s.embalagem * s.prot100 / 100) : null;
export function termina(s) { const d = doseDia(s); return s.resta > 0 && d ? soma(hoje(), Math.floor(s.resta / d)) : null; }
export function deHoje(d, tipo) { return todos('supl').filter(s => s.ativo !== false && (s.freq === 'treino' ? tipo === 'treino' : s.freq === 'semana' ? (s.dias || []).includes(diaSem(d)) : true)); }
export function toma(d, s, i, feito) {
  const ch = s.id + '_' + i; mudaDia(d, a => { a.supl = { ...(a.supl || {}) }; a.suplNao = { ...(a.suplNao || {}) }; if (feito) { a.supl[ch] = Date.now(); delete a.suplNao[ch]; } else { delete a.supl[ch]; a.suplNao[ch] = true; } });
  if (s.resta != null) muda('supl', s.id, x => { x.resta = Math.max(0, num(x.resta) + (feito ? -1 : 1) * num(x.dose)); });
}
export const tomado = (d, s, i) => !!((get('dias', d) || {}).supl || {})[s.id + '_' + i];
