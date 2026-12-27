// Leva um botão de sugestão ("ir") à tela ou folha certa
import { abre, ir } from '../ui/nav.js';
import { hoje } from '../lib/util.js';
import { Registrar } from './Registrar.jsx';
import { FolhaCompletar } from './Completar.jsx';
import { FolhaBio } from './Corpo.jsx';
import { FolhaBem } from './Rotina.jsx';
import { FolhaTroca } from './Troca.jsx';
import { FolhaOpcoes } from './Opcoes.jsx';
import { FolhaAlimento } from './Alimento.jsx';
import { FolhaLivre } from './Livre.jsx';
import { auto, novaRef, nomePorHora } from '../dominio/dias.js';
import { falar, conferir } from './Fala.jsx';
import { hhmm } from '../lib/util.js';
import { Escolher } from './Escolher.jsx';
import { avisar, fechaE } from '../ui/nav.js';

export const livre = (d = hoje()) => abre(FolhaLivre, { onOk: l => { if (auto()) return conferir(l, d); novaRef(d, nomePorHora(hhmm()), hhmm(), l, { livre: true }); avisar('Refeição livre registrada. Na próxima, siga normal.'); } });
export function levar(p, d = hoje()) {
  const [a, b, c] = String(p).split(':');
  const m = { falar: () => falar(d), opcoes: () => abre(FolhaOpcoes, { d, id: b }), registrar: () => abre(Registrar, { d }), novabio: () => abre(FolhaBio, {}), completar: () => abre(FolhaCompletar, { d }), bem: () => abre(FolhaBem, { d }), livre: () => livre(d), alimento: () => abre(FolhaAlimento, { id: b }), relatorio: () => ir('evolucao', { aba: 'relatorio' }), cenarios: () => ir('evolucao', { aba: 'corpo', sub: 'cenarios' }), calc: () => ir('calculadoras', { foco: b }), plano: () => ir('plano', { aba: 'dieta' }), troca: () => b ? abre(FolhaTroca, { refe: b, g: +c || 100 }) : abre(Escolher, { t: 'O que você quer trocar?', botao: 'Ver trocas', onPronto: l => fechaE(1, () => abre(FolhaTroca, { refe: l[0].ref, g: l[0].g, v: l[0].v, n: l[0].n })) }) };
  return m[a] ? m[a]() : ir(a);
}
