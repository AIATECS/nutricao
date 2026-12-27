import { Rolo, Tit } from '../ui/base.jsx';
import { troca } from '../ui/nav.js';
import { Corpo } from './Corpo.jsx';
import { TreinoAba } from './TreinoAba.jsx';
import { CardioAba } from './Cardio.jsx';
import { RotinaAba } from './Rotina.jsx';
import { RelatorioAba } from './Relatorio.jsx';
const ABAS = [['corpo', 'Corpo'], ['treino', 'Treino'], ['cardio', 'Cardio'], ['rotina', 'Bem-estar'], ['relatorio', 'Relatório']];
export function Evolucao({ aba = 'corpo', sub }) { return <div class="app"><Tit t="Evolução" /><div style="margin-bottom:20px"><Rolo ops={ABAS} val={aba} on={k => troca({ aba: k, sub: undefined })} /></div>{aba === 'corpo' ? <Corpo sub={sub} /> : aba === 'treino' ? <TreinoAba /> : aba === 'cardio' ? <CardioAba /> : aba === 'rotina' ? <RotinaAba /> : <RelatorioAba />}</div>; }
