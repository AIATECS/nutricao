// Outras opções para uma refeição: pratos diferentes com as mesmas calorias, macros, minerais e vitaminas da dieta
import { useState } from 'preact/hooks';
import { Barra, Bt, Folha, Rolo, Vazio } from '../ui/base.jsx';
import { abre, avisar, fechaE, usaDados } from '../ui/nav.js';
import { get, grava, todos } from '../lib/db.js';
import { alvoDe, daDieta, daRefeicao, guardaOpcao, nomesMi, opcoes } from '../dominio/opcoes.js';
import { MICROS, NOMES_MI, refMicros, somaMicros } from '../dominio/micros.js';
import { perfilNumeros } from '../dominio/gasto.js';
import { variante } from '../config.js';
import { chaveItens, dia, nomeOpcao, usaOpcao, voltaPlano } from '../dominio/dias.js';
import { consumida, semQtd, somaItens } from '../dominio/nutri.js';
import { hoje, comArtigo, fmt, grana, hhmm, lista, minutos, relativo } from '../lib/util.js';
import { qtdTxt } from './Alimento.jsx';
import { FolhaTrocaRef } from './Troca.jsx';

const qtd = i => qtdTxt(i).replace(/^(\d+),5(?= )/, (_, n) => (n === '0' ? '' : n) + '½');
const curto = i => `${i.n.toLowerCase()} ${qtd(i).replace(/ \([^)]*\)$/, '')}`;
const nums = v => `${fmt(v.k)} kcal, P ${fmt(v.p)}, C ${fmt(v.c)}, G ${fmt(v.g)}`;
// na lista: os alimentos do prato com as quantidades; o café de sempre e a salada vão resumidos
const resumo = o => { const e = [o.junto, ...o.itens.slice(o.n).filter(i => i.av && !i.sp).map(curto)].filter(Boolean); return o.itens.slice(0, o.n).filter(i => !i.sp).map(curto).join(', ') + (e.length ? `, mais ${lista(e)}` : ''); };
const Linha = ({ o, on }) => <button class="li" style="align-items:flex-start;padding:14px 0" onClick={on}><span class="cr"><span class="ft" style="display:block;line-height:1.3">{o.nome}</span><span class="t2 pq" style="display:block;margin-top:3px">{resumo(o)}</span><span class="t3 mn tab" style="display:block;margin-top:5px">{nums(o.v)}{o.menos.length > 0 && <span style="color:var(--cuida)">, menos {lista(nomesMi(o.menos))}</span>}</span></span>{o.min && <span class="t3 mn" style="white-space:nowrap;padding-top:2px">{o.min} min</span>}</button>;

/* ---------- uma opção, comparada com a dieta ---------- */
const DEC = { fe: 1, zn: 1, f: 1 };
function FolhaOpcao({ o, alvo, comer, onComer, onGuardar }) {
  const conta = alvo.conta.map(c => c[3]), micros = [['f', 'Fibra', 'g'], ...MICROS].filter(([k]) => conta.includes(k) || o.mic[k] >= alvo.ref[k] * .1); const L = ([k, t, u], a, b) => <tr key={k}><td>{t}</td><td>{fmt(a, DEC[k] || 0)} {u}</td><td class="ft" style={o.menos.includes(k) ? 'color:var(--cuida)' : ''}>{fmt(b, DEC[k] || 0)} {u}</td></tr>;
  const dif = o.v.k - alvo.v.k, menos = o.menos.length ? lista(nomesMi(o.menos)) : ''; const frase = o.comp.ok ? menos ? `Calorias e macros fecham. Tem menos ${menos} que a refeição da dieta.` : `Fecha em calorias, macros, minerais e vitaminas${o.mais.length ? `, com mais ${lista(nomesMi(o.mais.slice(0, 3)))}` : ''}.` : `Tem ${fmt(Math.abs(dif))} kcal ${dif > 0 ? 'a mais' : 'a menos'} que a refeição da dieta${menos ? `, e menos ${menos}` : ''}.`;
  return <Folha t={o.nome} alta rodape={<>{onGuardar && !o.guardada && <Bt pri={!onComer} onClick={onGuardar}>Guardar na dieta</Bt>}{onComer && <Bt pri onClick={onComer}>{comer}</Bt>}</>}>
    <div class="pan ap" style="padding:4px 14px">{o.itens.map(i => <div class="li" key={i.id} style="min-height:46px;padding:9px 0"><span class="cr ft">{i.n}</span><span class="t2 pq tab" style="text-align:right">{qtd(i)}</span></div>)}</div>
    {o.modo && <><h3 style="margin:22px 0 4px">Como fazer</h3><p class="t2 pq">{o.modo} Leva uns {o.min} minutos.{o.itens.some(i => /cozid|grelhad|assad/i.test(i.n)) ? ' Os pesos são do alimento já pronto, como na dieta.' : ''}</p></>}
    <h3 style="margin:22px 0 4px">Comparada com a dieta</h3><p class="t2 pq">{frase}</p>
    <table class="tb" style="margin-top:8px"><thead><tr><th /><th>Na dieta</th><th>Esta opção</th></tr></thead><tbody>{[['k', 'Calorias', 'kcal'], ['p', 'Proteína', 'g'], ['c', 'Carboidrato', 'g'], ['g', 'Gordura', 'g']].map(x => L(x, alvo.v[x[0]], o.v[x[0]]))}{micros.map(x => L(x, alvo.mic[x[0]], o.mic[x[0]]))}{L(['na', 'Sódio', 'mg'], alvo.v.na, o.v.na)}</tbody></table>
    <p class="t3 mn" style="margin-top:14px">{o.custo != null ? `Custa cerca de ${grana(o.custo)}. ` : ''}Digo que fecha quando a diferença é de até 6% nas calorias, 12% em proteína e carboidrato, 3 g de gordura e 20% em cada mineral ou vitamina. Valores da TACO, do USDA e de rótulos, sem o sal do preparo.</p></Folha>;
}

/* ---------- a lista ---------- */
const ORDEM = { rapida: (a, b) => a.min - b.min, casa: (a, b) => b.casa - a.casa, barata: (a, b) => (a.custo ?? 1e6) - (b.custo ?? 1e6) };
function Lista({ m, d, mudou, onAbre }) {
  const [ord, setO] = useState('dia'), [n, setN] = useState(5); if (m.itens.some(semQtd)) return <Vazio x="Esta refeição tem alimento sem quantidade. Informe os gramas no plano e eu monto as opções." />;
  const alvo = alvoDe(m.itens), l = opcoes(m, { d }), v = ORDEM[ord] ? l.slice().sort(ORDEM[ord]) : l, boas = v.filter(o => !o.menos.length), quase = v.filter(o => o.menos.length === 1), total = boas.length + quase.length, resto = n > boas.length ? quase.slice(0, n - boas.length) : []; const abreO = o => onAbre(o, alvo);
  const fixas = [...(mudou ? daDieta([{ id: 'dieta', nome: 'Como está na dieta', itens: m.itens }], alvo) : []), ...daDieta(m.alts, alvo)], ops = [['dia', 'Variadas'], ['rapida', 'Mais rápidas'], ...(l.some(o => o.casa) ? [['casa', 'Tenho em casa']] : []), ...(l.some(o => o.custo != null) ? [['barata', 'Mais baratas']] : [])];
  return <><p class="t2 pq tab">Na dieta: {nums(alvo.v)}</p>
    {fixas.length > 0 && <div style="margin-top:18px"><h3>Da sua dieta</h3><div>{fixas.map(o => <Linha key={o.id} o={o} on={() => abreO(o)} />)}</div></div>}
    {total ? <div style="margin-top:20px"><h3>Sugestões</h3><p class="t2 pq" style="margin:3px 0 12px">Pratos diferentes, com praticamente as mesmas calorias, macros, minerais e vitaminas.</p>{l.length > 6 && <Rolo ops={ops} val={ord} on={x => { setO(x); setN(5); }} />}<div style="margin-top:4px">{boas.slice(0, n).map(o => <Linha key={o.id} o={o} on={() => abreO(o)} />)}</div>
      {resto.length > 0 && <><h3 style="margin-top:22px">Quase iguais</h3><p class="t2 pq" style="margin-top:3px">Calorias e macros fecham, com um pouco menos de um mineral ou vitamina.</p><div>{resto.map(o => <Linha key={o.id} o={o} on={() => abreO(o)} />)}</div></>}
      {n < total && <Bt lar style="margin-top:12px" onClick={() => setN(n + 5)}>Ver mais opções</Bt>}</div> : <Vazio x="Não achei um prato que feche com esta refeição. Dá para trocar um alimento de cada vez, tocando nele." />}</>;
}
const guarda = (nome, o) => { const antes = todos('planos'); fechaE(1, () => { guardaOpcao(nome, o); avisar(`Guardada nas opções d${comArtigo(nome)}`, { t: 'Desfazer', f: () => antes.forEach(p => grava('planos', p)) }); }); };

// no dia: escolhe a refeição, usa a opção ou guarda na dieta. comi: a pessoa está contando o que já comeu
export function FolhaOpcoes({ d = hoje(), id, comi }) {
  usaDados(); const a = dia(d), rs = a.refs.filter(r => (r.plano || r.itens || []).length), [sel, setSel] = useState(id || null); const r = rs.find(x => x.id === sel) || (d === hoje() && rs.find(x => minutos(x.hora) >= minutos(hhmm()) - 30)) || rs[d === hoje() ? rs.length - 1 : 0];
  if (!r) return <Folha t="Outras opções"><Vazio x="Monte o plano primeiro: as opções seguem as calorias, os macros e os micros dele." /></Folha>;
  const m = daRefeicao(a, r), foi = comi || consumida(r) || d < hoje(), qual = relativo(d);
  const feito = (f, t) => { const g = get('dias', d); return () => { f(); avisar(t, { t: 'Desfazer', f: () => grava('dias', g || { id: d, refs: [], agua: [] }) }); }; };
  const abreO = (o, alvo) => abre(FolhaOpcao, { o, alvo, comer: o.id === 'dieta' ? 'Voltar para esta' : foi ? 'Foi o que comi' : `Comer ${qual}`, onComer: () => fechaE(2, o.id === 'dieta' ? feito(() => voltaPlano(d, r.id), `${r.nome} como na dieta`) : feito(() => usaOpcao(d, r.id, o, comi), `${r.nome}: ${o.nome}`)), onGuardar: () => guarda(r.nome, o) });
  return <Folha t={id ? `Opções para ${comArtigo(r.nome)}` : 'Outras opções'} alta>{!id && <div style="margin-bottom:14px"><Rolo ops={rs.map(x => [x.id, x.nome])} val={r.id} on={setSel} /></div>}{nomeOpcao(r) && <p class="av" style="margin-bottom:14px">{foi ? 'Anotado' : `Escolhido para ${qual}`}: <b>{nomeOpcao(r)}</b></p>}
    <Lista key={r.id} m={m} d={d} mudou={chaveItens(m.itens) !== chaveItens(r.itens)} onAbre={abreO} /><button class="lk" style="margin-top:16px" onClick={() => abre(FolhaTrocaRef, { nome: r.nome, itens: m.itens, onEscolhe: it => fechaE(1, feito(() => usaOpcao(d, r.id, { nome: null, itens: it }, comi), 'Refeição trocada')) })}>Escolher das minhas refeições e receitas</button></Folha>;
}
// no plano: guarda como alternativa da refeição
export function FolhaOpcoesPlano({ pid, mid }) {
  usaDados(); const p = get('planos', pid), m = p && (p.refeicoes || []).find(x => x.id === mid); if (!m) return <Folha t="Opções"><p class="t2">Refeição apagada.</p></Folha>;
  return <Folha t={`Opções para ${comArtigo(m.nome)}`} alta><Lista m={m} d={hoje()} onAbre={(o, alvo) => abre(FolhaOpcao, { o, alvo, onGuardar: () => guarda(m.nome, o) })} /></Folha>;
}

/* ---------- o que a dieta do dia dá de cada um ---------- */
export function FolhaMicros({ itens, nome }) {
  const m = somaMicros(itens), ref = refMicros(), n = perfilNumeros(), f = somaItens(itens).f, de = k => { const o = {}; itens.forEach(i => { const v = k === 'f' ? somaItens([i]).f : somaMicros([i]).v[k]; if (v > 0) o[i.n.replace(/ \(.*/, '')] = (o[i.n.replace(/ \(.*/, '')] || 0) + v; }); return Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0].toLowerCase()); };
  const l = [['f', 'Fibra', 'g'], ...MICROS].map(([k, t, u]) => { const v = k === 'f' ? f : m.v[k]; return { k, t, u, v, r: ref[k], q: v / ref[k] }; }), baixo = l.filter(x => x.q < .7);
  return <Folha t="Minerais e vitaminas" alta><p class="t2 pq">{nome}: o que os alimentos do plano somam, comparado com a necessidade de um dia inteiro.</p>
    <div style="margin-top:10px">{l.map(x => <div class="li" key={x.k} style="display:block;padding:12px 0"><div class="fx en"><span class="ft">{x.t}</span><span class="tab"><span class="t2 pq">{fmt(x.v, x.v < 20 && x.k !== 'ca' ? 1 : 0)} de {fmt(x.r)} {x.u}</span> <b style="display:inline-block;min-width:48px;text-align:right">{fmt(x.q * 100)}%</b></span></div><div style="margin:8px 0 6px"><Barra v={x.q} max={1} cor={x.q < .7 ? 'var(--cuida)' : 'var(--bom)'} /></div><span class="t3 mn">Vem de {lista(de(x.k))}</span></div>)}</div>
    {baixo.length > 0 && <p class="av" style="margin-top:14px">{baixo.length > 1 ? 'Ficaram' : 'Ficou'} abaixo de 70%: {lista(baixo.map(x => NOMES_MI[x.k]))}. A salada à vontade e os suplementos não entram nesta soma. Se quiser mexer nisso, vale mostrar para quem cuida da dieta de vocês.</p>}
    <p class="t3 mn" style="margin-top:14px">Necessidade diária de {n.sexo === 'M' || (!n.sexo && variante().sexo === 'M') ? 'um homem' : 'uma mulher'}{n.idade ? ` de ${n.idade} anos` : ''}, segundo as National Academies dos Estados Unidos (DRI). Valores dos alimentos: TACO e USDA.{m.sem.length ? ` Sem dados de: ${lista([...new Set(m.sem)].map(x => x.toLowerCase()))}.` : ''}</p></Folha>;
}
