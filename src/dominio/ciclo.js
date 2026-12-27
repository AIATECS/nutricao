// Ciclo menstrual (opcional). Registra o primeiro dia de cada menstruação e estima a fase.
import { todos, cfg } from '../lib/db.js';
import { difDias, mediana, hoje, lim, soma } from '../lib/util.js';

export const ligado = () => !!cfg('prefs').ciclo;
export const inicios = () => todos('ciclo').map(c => c.id).sort();
export function duracaoCiclo() { const i = inicios(), d = []; for (let j = 1; j < i.length; j++) { const n = difDias(i[j - 1], i[j]); if (n >= 18 && n <= 45) d.push(n); } return { dias: Math.round(mediana(d.slice(-6)) || cfg('prefs').cicloDias || 28), base: d.length }; }
export function faseEm(d = hoje()) {
  if (!ligado()) return null; const i = inicios().filter(x => x <= d), ult = i[i.length - 1]; if (!ult) return null; const { dias, base } = duracaoCiclo(), n = difDias(ult, d) + 1; if (n > dias + 14) return null; const reg = todos('ciclo').find(c => c.id === ult), menst = (reg && reg.duracao) || cfg('prefs').menstDias || 5; const ov = lim(dias - 14, 10, 30);
  const f = n <= menst ? ['menstrual', 'Menstrual', 'Pode haver cólica e menos disposição. Treine conforme o corpo permitir.'] : n < ov - 1 ? ['folicular', 'Folicular', 'Costuma ser a fase de melhor disposição para treinar.'] : n <= ov + 1 ? ['ovulatoria', 'Ovulatória', 'Período estimado da ovulação.'] : ['lutea', 'Lútea', 'É comum ter mais fome e reter líquido. O peso pode subir sem ser gordura.'];
  return { id: f[0], nome: f[1], dica: f[2], dia: n, dias, prox: soma(ult, dias), atrasado: n > dias, estimada: base < 2 };
}
// compara apetite, retenção, peso etc. por fase, com os registros da própria pessoa
export function porFase(bem, medida) { const o = {}; bem.forEach(b => { const f = faseEm(b.id); if (!f || b[medida] == null) return; (o[f.id] = o[f.id] || []).push(b[medida]); }); return o; }
