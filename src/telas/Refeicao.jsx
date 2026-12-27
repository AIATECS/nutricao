// Detalhe de uma refeição do dia: status, itens, troca, duplicar
import { useState } from 'preact/hooks';
import { I, Bt, Ic, Folha, Macros4, Pil, Campo, Seg } from '../ui/base.jsx';
import { abre, fecha, fechaE, avisar, usaDados } from '../ui/nav.js';
import { auto, dia, marca, mudaRef, apagaRef, duplicaRef } from '../dominio/dias.js';
import { falar } from './Fala.jsx';
import { get, grava } from '../lib/db.js';
import { somaItens, copiaItens, vezes } from '../dominio/item.js';
import { STATUS, temEstimado, semQtd } from '../dominio/nutri.js';
import { hoje, soma, fmt, longa, relativo, sinal } from '../lib/util.js';
import { FolhaQtd, qtdTxt } from './Alimento.jsx';
import { FolhaTroca, FolhaTrocaRef } from './Troca.jsx';
import { Registrar } from './Registrar.jsx';

export function FolhaRef({ d, id }) {
  usaDados(); const a = dia(d), r = a.refs.find(x => x.id === id); const [ed, setEd] = useState(false); if (!r) return <Folha t="Refeição"><p class="t2">Esta refeição não está mais no dia.</p></Folha>;
  const pl = r.plano && r.plano.length ? somaItens(r.plano) : null, v = somaItens(r.itens), planoM = r.dePlano && a.plano ? (a.plano.refeicoes || []).find(m => m.id === r.dePlano) : null; const parc = r.st === 'parc', au = !!auto() && d <= hoje() && d >= auto().desde && !a.livre; const fr = parc && r.itens.length ? r.itens[0].frac ?? 1 : 1;
  const st = s => { const vazio = !r.itens.length && s !== 'nao'; if (vazio) return abre(Registrar, { d, ref: id }); if (s === 'subst') return abre(FolhaTrocaRef, { nome: r.nome, itens: r.plano && r.plano.length ? r.plano : r.itens, alts: planoM && planoM.alts, onEscolhe: it => { marca(d, id, 'subst', it); avisar('Refeição substituída'); } }); if (s === 'parc') { mudaRef(d, id, x => { x.st = 'parc'; x.itens = x.itens.map(i => ({ ...i, frac: 0.5 })); }); return; } marca(d, id, s, s === 'ok' && !(r.plano && r.plano.length) ? r.itens.map(i => ({ ...i, frac: undefined })) : undefined); if (s === 'nao') avisar('Tudo bem. Siga normalmente na próxima.'); };
  const muda = (i, n) => mudaRef(d, id, x => { x.itens = x.itens.map(y => y.id === i.id ? { ...n, id: i.id, frac: y.frac } : y); x.mexida = true; if (x.st === 'ok' && x.plano && x.plano.length) x.st = 'subst'; }); const tira = i => mudaRef(d, id, x => { x.itens = x.itens.filter(y => y.id !== i.id); x.mexida = true; });
  const troca = i => abre(FolhaTroca, { refe: i.ref, g: i.g, v: i.v, n: i.n, onEscolhe: l => mudaRef(d, id, x => { const k = x.itens.findIndex(y => y.id === i.id); x.itens.splice(k < 0 ? x.itens.length : k, k < 0 ? 0 : 1, ...l); x.mexida = true; if (x.st === 'ok') x.st = 'subst'; }) });
  return <Folha t={r.nome} alta acao={<Ic n="edita" rot="Editar nome e horário" sem onClick={() => setEd(!ed)} />} rodape={au ? <><Bt i="mic" onClick={() => falar(d, id)}>Falar o que mudou</Bt><Bt pri onClick={fecha}>Pronto</Bt></> : r.st === 'pend' ? <><Bt onClick={() => abre(Registrar, { d, ref: id })}>Ajustar</Bt><Bt pri disabled={!r.itens.length} onClick={() => { if (r.itens.some(semQtd)) return abre(Registrar, { d, ref: id }); marca(d, id, 'ok'); fechaE(1, () => avisar(`Registrado: ${r.nome}`, { t: 'Desfazer', f: () => marca(d, id, 'pend') })); }}>Comi</Bt></> : <Bt pri onClick={fecha}>Pronto</Bt>}>
    <p class="t2 pq" style="margin-top:-4px">{r.hora}, {d === hoje() ? 'hoje' : longa(d)}{r.auto ? ', contada pelo plano' : au && r.st === 'pend' ? ', entra sozinha no horário' : r.dePlano ? ', do plano' : ''}{r.copiada ? `, copiada de ${relativo(r.copiada)}` : ''}</p>
    {ed && <div class="gr2" style="margin-top:14px"><Campo rot="Nome" val={r.nome} on={x => mudaRef(d, id, y => { y.nome = x; y.mexida = true; })} /><Campo rot="Horário" tipo="time" val={r.hora} on={x => mudaRef(d, id, y => { y.hora = x; y.mexida = true; })} /></div>}
    <div style="margin:16px 0"><Seg pq rot="Situação" val={r.st} on={k => r.st === k && !r.auto ? marca(d, id, 'pend') : st(k)} ops={[['ok', 'Realizada'], ['parc', 'Parcial'], ['subst', 'Substituída'], ['nao', 'Não feita']]} /></div>
    {parc && <div class="av" style="margin-bottom:14px"><span class="rot">Quanto comeu do total?</span><div class="fx qb g8">{[0.25, 0.5, 0.75].map(x => <Pil key={x} on={Math.abs(fr - x) < 0.01} onClick={() => mudaRef(d, id, y => { y.itens = y.itens.map(i => ({ ...i, frac: x })); })}>{fmt(x * 100)}%</Pil>)}</div></div>}
    {r.st === 'nao' ? <p class="t2 pq">Marcada como não realizada. Não precisa compensar na próxima.</p> : <>
      <div class="pan ap" style="padding:4px 14px">{r.itens.map(i => { const x = vezes(i.v, i.g / 100 * (i.frac ?? 1)); return <div class="li" key={i.id} style="padding:4px 0"><button class="cr" style="padding:8px 0" onClick={() => abre(FolhaQtd, { item: i, botao: 'Salvar', onOk: n => muda(i, n), onApagar: () => tira(i), onTrocar: i.ref ? () => fechaE(1, () => troca(i)) : null })}><span class="ft um" style="display:block">{i.n}</span><span class="mn" style={semQtd(i) ? 'color:var(--cuida)' : 'color:var(--tinta2)'}>{qtdTxt(i)}{i.est ? ', estimado' : ''}</span></button>{!i.av && <span class="pq tab" style="text-align:right">{fmt(x.k)}<br /><span class="t3 mn">P {fmt(x.p)}</span></span>}{i.ref && <Ic n="troca" rot={`Trocar ${i.n}`} pe sem onClick={() => troca(i)} />}</div>; })}{!r.itens.length && <p class="t2 pq" style="padding:12px 0">Sem alimentos ainda.</p>}<button class="li" onClick={() => abre(Registrar, { d, ref: id })}><I n="mais" /><span class="ft">Adicionar alimento</span></button></div>
      <div class="fx en" style="margin:22px 0 12px"><h3>Total</h3><span class="tab ft">{temEstimado(r.itens) ? '≈ ' : ''}{fmt(v.k)} kcal</span></div><Macros4 v={v} />
      {pl && r.st !== 'pend' && Math.abs(v.k - pl.k) > 8 && <p class="t2 pq" style="margin-top:14px">Comparado ao plano: {sinal(v.k - pl.k, 0)} kcal e {sinal(v.p - pl.p, 0)} g de proteína.</p>}</>}
    <div class="fx qb g8" style="margin-top:24px">{(r.st === 'pend' || r.auto) && r.itens.length > 0 && <Bt mi i="troca" onClick={() => st('subst')}>Trocar refeição</Bt>}<Bt mi i="copia" onClick={() => { duplicaRef(d, id); avisar('Refeição duplicada neste dia'); }}>Duplicar</Bt><Bt mi onClick={() => { duplicaRef(d, id, soma(d, 1)); avisar(`Copiada para ${relativo(soma(d, 1))}`); }}>Copiar para {d === hoje() ? 'amanhã' : 'o dia seguinte'}</Bt><Bt mi per i="lixo" onClick={() => { const g = get('dias', d); fechaE(1, () => { apagaRef(d, id); avisar('Refeição apagada', { t: 'Desfazer', f: () => grava('dias', g || { id: d, refs: [], agua: [] }) }); }); }}>Apagar</Bt></div>
  </Folha>;
}
void STATUS; void copiaItens;
