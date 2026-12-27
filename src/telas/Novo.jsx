// O botão "+": a refeição vem primeiro, o resto fica a um toque
import { I, Folha } from '../ui/base.jsx';
import { fechaE, abre, avisar } from '../ui/nav.js';
import { hoje, hhmm, minutos, relativo, fmt } from '../lib/util.js';
import { Registrar } from './Registrar.jsx';
import { FolhaAgua } from './Folhas.jsx';
import { FolhaBio } from './Corpo.jsx';
import { FolhaCardio } from './Cardio.jsx';
import { FolhaBem } from './Rotina.jsx';
import { livre } from './destinos.jsx';
import { auto, bebe, dia, desfazAgua } from '../dominio/dias.js';
import { FolhaFala, temVoz } from './Fala.jsx';
import { ir } from '../ui/nav.js';
export function FolhaNovo({ d = hoje() }) {
  const vai = (C, p) => fechaE(1, () => abre(C, p)); const pend = dia(d).refs.filter(r => r.st === 'pend').sort((a, b) => Math.abs(minutos(a.hora) - minutos(hhmm())) - Math.abs(minutos(b.hora) - minutos(hhmm()))).slice(0, 2);
  const G = ({ i, t, on }) => <button class="pan ap col" style="align-items:flex-start;gap:14px;min-height:92px" onClick={on}><I n={i} style="color:var(--ac);width:24px;height:24px" /><span class="ft pq">{t}</span></button>;
  const au = !!auto() && d <= hoje(), gr = 'min-height:60px;justify-content:flex-start;font-size:16.5px;padding:0 22px'; return <Folha t={d === hoje() ? 'Registrar' : `Registrar ${relativo(d)}`}>{d <= hoje() && <button class={`bt lar ${au ? 'pri' : ''}`} style={gr} onClick={() => vai(FolhaFala, { d, ja: temVoz })}><I n="mic" />Falar o que comi</button>}<button class={`bt lar ${au ? '' : 'pri'}`} style={gr + (d <= hoje() ? ';margin-top:10px' : '')} onClick={() => vai(Registrar, { d })}><I n="busca" />{au ? 'Buscar um alimento' : 'Refeição'}</button>{!au && pend.length > 0 && <div class="fx qb g8" style="margin-top:10px">{pend.map(r => <button class="pil" key={r.id} onClick={() => vai(Registrar, { d, ref: r.id })}>{r.nome}, {r.hora}</button>)}</div>}
    <div class="gr3" style="margin-top:14px"><G i="agua" t={`${fmt(250)} ml de água`} on={() => fechaE(1, () => { bebe(d, 250); avisar('+250 ml de água', { t: 'Desfazer', f: () => desfazAgua(d) }); })} /><G i="balanca" t="Peso ou bio" on={() => vai(FolhaBio, {})} /><G i="coracao" t="Cardio" on={() => vai(FolhaCardio, {})} /><G i="lua" t="Como estou" on={() => vai(FolhaBem, { d })} /><G i="fogo" t="Fora do plano" on={() => fechaE(1, () => livre(d))} /><G i="relogio" t="Relógio" on={() => ir('integracoes')} /></div></Folha>;
}
void FolhaAgua;
