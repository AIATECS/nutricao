// Minerais e vitaminas. Os valores ficam na base, por 100 g, e são lidos pelo alimento: nada muda no que já foi registrado.
import { alimento } from './alimentos.js';
import { get, cfg } from '../lib/db.js';
import { variante } from '../config.js';
import { totalItem } from './nutri.js';
import { pesoPronto } from './receitas.js';
import { idadeDe } from './calculos.js';

// na ordem do campo mi da base
export const MICROS = [['ca', 'Cálcio', 'mg'], ['fe', 'Ferro', 'mg'], ['mg', 'Magnésio', 'mg'], ['kk', 'Potássio', 'mg'], ['zn', 'Zinco', 'mg'], ['va', 'Vitamina A', 'µg'], ['vc', 'Vitamina C', 'mg']];
export const NOMES_MI = { f: 'fibra', ca: 'cálcio', fe: 'ferro', mg: 'magnésio', kk: 'potássio', zn: 'zinco', va: 'vitamina A', vc: 'vitamina C' };
// quanto um adulto precisa por dia: DRI das National Academies (tabelas de 2019; fibra, 2005)
export function refMicros(sexo, idade) {
  const pf = cfg('perfil'), h = (sexo || pf.sexo || variante().sexo) === 'M', i = idade || idadeDe(pf) || 35;
  return { f: h ? (i > 50 ? 30 : 38) : i > 50 ? 21 : 25, ca: (h ? i > 70 : i > 50) ? 1200 : 1000, fe: h || i > 50 ? 8 : 18, mg: h ? (i > 30 ? 420 : 400) : i > 30 ? 320 : 310, kk: h ? 3400 : 2600, zn: h ? 11 : 8, va: h ? 900 : 700, vc: h ? 90 : 75 };
}
// por 100 g, na ordem de MICROS; null quando não há informação
export function microsCem(ref) {
  const f = alimento(ref); if (!f) return null; if (!f.receita) return f.mi ? { v: f.mi, est: !!f.me } : null;
  const r = get('receitas', ref.slice(2)), peso = r && pesoPronto(r); if (!peso) return null; const v = MICROS.map(() => 0); let est = false;
  for (const i of r.itens || []) { if (!(i.g > 0)) continue; const m = i.ref && microsCem(i.ref); if (!m) { if (totalItem(i).k > 10) return null; continue; } m.v.forEach((x, k) => { v[k] += (x || 0) * i.g / peso; }); est = est || m.est; }
  return { v, est };
}
// soma de uma lista de itens. sem: alimentos que contam calorias mas não têm essa informação
export function somaMicros(itens) {
  const v = {}, sem = []; MICROS.forEach(([k]) => { v[k] = 0; }); let est = false;
  (itens || []).forEach(i => { const g = (i.g || 0) * (i.frac == null ? 1 : i.frac); if (!(g > 0)) return; const m = i.ref && microsCem(i.ref); if (!m) { if (totalItem(i).k > 10) sem.push(i.n); return; } MICROS.forEach(([k], n) => { if (m.v[n] == null) { if (!sem.includes(i.n)) sem.push(i.n); } else v[k] += m.v[n] * g / 100; }); est = est || m.est; });
  return { v, sem, est };
}
