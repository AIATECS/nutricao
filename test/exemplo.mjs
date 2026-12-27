// Histórico de treino inventado, no mesmo formato do app de musculação. Nenhum dado de pessoa real.
const DIA = 864e5;
export function exemploTreino(fim = Date.now()) {
  const P = [['Treino A', [['Agachamento livre', 'Quadríceps', 40], ['Cadeira extensora', 'Quadríceps', 30], ['Elevação Pélvica', 'Glúteos', 60]]], ['Treino B', [['Supino reto', 'Peitoral', 20], ['Remada baixa', 'Dorsal', 30], ['Elevação lateral com halter', 'Deltoide', 6]]], ['Treino C', [['Stiff', 'Posterior de coxa', 35], ['Mesa flexora', 'Posterior de coxa', 25], ['Panturrilha sentada', 'Panturrilha', 40]]]];
  const plans = P.map(([name, ex], i) => ({ id: 'p' + i, name, exercises: ex.map(([n, grupo]) => ({ name: n, grupo, tipos: ['SB', 'F', 'F', 'F'], reps: '8–12' })) })); const sessions = []; let k = 0;
  for (let d = 118; d >= 3; d--) { if (d <= 60 && d >= 47) continue; if (![1, 3, 5].includes(d % 7)) continue; const i = k++ % 3, ini = fim - d * DIA, prog = 1 + (118 - d) / 118 * 0.14 - (d < 47 && d > 36 ? 0.06 : 0); const dt = new Date(ini); dt.setHours(18, 30, 0, 0); sessions.push({ id: 's' + d, planId: 'p' + i, planName: P[i][0], date: dt.getTime(), started: dt.getTime(), duration: (46 + d % 9) * 6e4, items: P[i][1].map(([n, grupo, w]) => ({ name: n, grupo, reps: '8–12', rir: 2, sets: [{ tipo: 'SB', w: w * .5, r: 12 }, ...[10, 10, 9].map(r => ({ tipo: 'F', w: Math.round(w * prog * 2) / 2, r }))] })) }); }
  return { version: 2, plans, sessions, active: null, cardio: [], modos: {} };
}
