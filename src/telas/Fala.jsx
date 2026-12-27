// Contar em voz alta o que saiu diferente do plano. A fala vira texto, o app entende e a pessoa confere antes de valer.
import { useState, useEffect, useRef } from 'preact/hooks';
import { I, Bt, Ic, Pil, Seg, Folha } from '../ui/base.jsx';
import { abre, fechaE, avisar, usaDados } from '../ui/nav.js';
import { entende, aplica, comoMudanca, mudaModo, mudaRefeicao, itemTam, TAMS } from '../dominio/fala.js';
import { dia } from '../dominio/dias.js';
import { somaItens } from '../dominio/item.js';
import { hoje, fmt, lista, relativo, cap } from '../lib/util.js';
import { FolhaQtd, qtdTxt } from './Alimento.jsx';
import { Escolher } from './Escolher.jsx';
import { FolhaOpcoes } from './Opcoes.jsx';

const SR = typeof window === 'undefined' ? null : window.SpeechRecognition || window.webkitSpeechRecognition || null;
export const temVoz = !!SR;
const ERROS = { 'not-allowed': 'O microfone está bloqueado para este app. Libere nas permissões do navegador, ou use o microfone do teclado no campo abaixo.', 'no-speech': 'Não ouvi nada. Toque no microfone e fale de novo.', network: 'A fala precisa de internet. Sem ela, escreva no campo abaixo.', 'audio-capture': 'Não encontrei o microfone deste aparelho.' };
// uma frase por vez: é o que funciona igual no Chrome e no navegador da Samsung
function ouve({ parcial, fim, erro }) {
  const s = new SR(); let txt = '', falha = null; s.lang = 'pt-BR'; s.interimResults = true; s.maxAlternatives = 1;
  // em alguns celulares cada resultado repete o anterior inteiro: nesse caso vale o último
  s.onresult = e => { let t = ''; for (const r of e.results) { const x = r[0].transcript.trim(); t = x.toLowerCase().startsWith(t.toLowerCase()) ? x : `${t} ${x}`; } txt = t; parcial(t); };
  s.onerror = e => { falha = e.error; }; s.onend = () => { if (falha && falha !== 'aborted' && !txt) erro(ERROS[falha] || ERROS[falha === 'service-not-allowed' ? 'not-allowed' : 'no-speech']); fim(txt); }; s.start(); return () => { try { s.stop(); } catch { /* já parou */ } };
}

/* ---------- conferência ---------- */
const deGrama = i => i.u === 'g' || i.u === 'ml';
const anda = (i, n) => { const p = i.u === 'g' ? 10 : 50, q = deGrama(i) ? Math.max(p, i.q + n * p) : n > 0 ? (i.q < 1 ? i.q + .5 : Math.floor(i.q) + 1) : i.q <= 1 ? .5 : Math.ceil(i.q) - 1; return { ...i, q, g: i.g / i.q * q, fx: undefined, duvida: undefined }; };
const noMinimo = i => deGrama(i) ? i.q <= (i.u === 'g' ? 10 : 50) : i.q <= .5;
function Linha({ i, de, on, tira }) {
  const muda = () => i.ref && abre(FolhaQtd, { item: i, botao: 'Salvar', onOk: n => on({ ...n, id: i.id }), onApagar: tira });
  return <div class="li" style="padding:4px 0"><button class="cr" style="padding:7px 0" onClick={muda}>{de && (de.ref || de.n) !== (i.ref || i.n) && <span class="t3 mn um" style="display:block">No lugar de {de.n.toLowerCase()}</span>}<span class="ft um" style="display:block">{i.n}</span><span class="mn" style={i.duvida ? 'color:var(--cuida)' : 'color:var(--tinta2)'}>{qtdTxt(i)}{i.duvida ? ', confira' : de && (de.ref || de.n) === (i.ref || i.n) ? `, eram ${de.u === i.u ? fmt(de.q, 1) : qtdTxt(de)}` : ''}</span></button>{!i.av && i.q > 0 && <><Ic n={noMinimo(i) ? 'lixo' : 'menos'} rot={noMinimo(i) ? `Tirar ${i.n}` : `Menos ${i.n}`} pe onClick={() => noMinimo(i) ? tira() : on(anda(i, -1))} /><Ic n="mais" rot={`Mais ${i.n}`} pe onClick={() => on(anda(i, 1))} /></>}{i.av && <Ic n="x" rot={`Tirar ${i.n}`} pe sem onClick={tira} />}</div>;
}
const troca1 = (l, id, f) => l.flatMap(x => x.id === id ? (f ? [f(x)] : []) : [x]);
function Cartao({ a, on, tira }) {
  const r = a.ref ? dia(a.d).refs.find(x => x.id === a.ref) : null, com = a.tipo === 'comida'; const quando = a.d === hoje() ? '' : `, ${relativo(a.d)}`; const Sai = <Ic n="x" rot="Ignorar esta mudança" pe sem onClick={tira} />;
  if (!com && !['nao', 'parte', 'vazio'].includes(a.tipo)) { const [i, t, x] = { agua: ['agua', `${fmt(a.ml)} ml de água`, 'Soma ao que já foi registrado'], fora: ['plano', 'Dia fora do plano', 'As refeições do plano saem da conta, e o dia não entra nas médias'], dia: ['halter', a.para === 'treino' ? 'Dia de treino' : 'Dia sem treino', a.para === 'treino' ? 'Entra o plano de treino' : 'Entra o plano de descanso, sem o pré-treino'], hora: ['relogio', `${a.nome} às ${a.hora}`, 'Muda só o horário'] }[a.tipo]; return <div class="pan ap fx"><I n={i} style="color:var(--ac)" /><span class="cr"><span class="ft" style="display:block">{t}{quando}</span><span class="t2 pq">{x}</span></span>{Sai}</div>; }
  const itens = [...a.mudas.map(m => m.item).filter(Boolean), ...a.itens], k = somaItens(itens).k + a.desc.reduce((s, x) => s + (x.k || 0), 0); const desc = (id, v) => on({ ...a, desc: troca1(a.desc, id, v && (x => ({ ...x, k: v }))) });
  const acha = x => abre(Escolher, { t: x.nome, botao: 'Usar', onPronto: l => fechaE(1, () => on({ ...a, desc: a.desc.filter(y => y.id !== x.id), ...(a.modo === 'ajuste' ? { mudas: [...a.mudas, ...l.map(i => ({ id: i.id, de: null, item: i }))] } : { itens: [...a.itens, ...l] }) })) });
  return <div class="pan ap"><div class="fx g8"><select class="sel-t cr" style="margin:0;font-weight:600;font-size:16.5px;color:var(--tinta);text-decoration:none" aria-label="Refeição" value={a.ref || ''} onChange={e => on(mudaRefeicao(a, e.currentTarget.value, a.d))}>{!r && a.nome !== 'Extra' && <option value="">{a.nome}</option>}{dia(a.d).refs.map(x => <option key={x.id} value={x.id}>{x.nome}{quando}</option>)}{(r || a.nome === 'Extra') && <option value="">Fora das refeições{quando}</option>}</select>{com && k > 0 && <span class="t2 pq tab">≈ {fmt(k)} kcal</span>}{Sai}</div>
    {com && r && itens.length + a.desc.length > 0 && <div style="margin:10px 0 4px"><Seg pq rot="Como contar" val={a.modo} on={m => a.modo !== m && on(mudaModo(a, m, a.d))} ops={[['troca', 'Comi só isso'], ['ajuste', 'Resto igual'], ['soma', 'Foi a mais']]} /></div>}
    {com && a.mudas.map(m => m.item ? <Linha key={m.id} i={{ ...m.item, duvida: m.duvida }} de={m.de} on={n => on({ ...a, mudas: troca1(a.mudas, m.id, x => ({ ...x, item: n, duvida: undefined })) })} tira={() => on({ ...a, mudas: troca1(a.mudas, m.id) })} /> : <div class="li" key={m.id} style="padding:4px 0"><span class="cr ft um">Sem {m.de.n.toLowerCase()}</span><Ic n="x" rot={`Manter ${m.de.n}`} pe sem onClick={() => on({ ...a, mudas: troca1(a.mudas, m.id) })} /></div>)}
    {com && a.itens.map(i => <Linha key={i.id} i={i} on={n => on({ ...a, itens: troca1(a.itens, i.id, () => n) })} tira={() => on({ ...a, itens: troca1(a.itens, i.id) })} />)}
    {com && a.desc.map(x => <div class="li" key={x.id} style="display:block;padding:10px 0"><div class="fx g8"><span class="cr ft">{x.nome}</span><button class="lk" style="min-height:34px" onClick={() => acha(x)}>Buscar</button><Ic n="x" rot={`Tirar ${x.nome}`} pe sem onClick={() => desc(x.id)} /></div><span class="t2 mn">{FORA.test(x.nome) ? 'Mais ou menos quanto você comeu?' : 'Não achei esta comida. Mais ou menos quanto foi?'}</span><div class="fx qb g6" style="margin-top:8px">{TAMS.map(([t, v]) => <Pil key={t} on={x.k === v} style="min-height:34px;padding:0 12px;font-size:13px" onClick={() => desc(x.id, v)}>{t}, {fmt(v)} kcal</Pil>)}</div></div>)}
    {a.tipo === 'nao' && <p class="t2 pq">Não comi. Esta refeição sai da conta.</p>}
    {a.tipo === 'parte' && <div class="fx qb g6" style="margin-top:8px">{[.25, .5, .75].map(f => <Pil key={f} on={a.frac === f} style="min-height:34px;padding:0 12px;font-size:13px" onClick={() => on({ ...a, frac: f })}>Comi {fmt(f * 100)}%</Pil>)}</div>}
    {a.tipo === 'vazio' && <><p class="t2 pq">O que mudou nesta refeição?</p><div class="fx qb g6" style="margin-top:8px"><Pil onClick={() => on({ ...a, tipo: 'nao' })}>Não comi</Pil><Pil onClick={() => on({ ...a, tipo: 'parte', frac: .5 })}>Comi menos</Pil><Pil onClick={() => abre(Escolher, { t: a.nome, botao: 'Usar', livre: true, onPronto: l => fechaE(1, () => on({ ...a, tipo: 'comida', modo: 'troca', itens: l })) })}>Comi outra coisa</Pil></div></>}
  </div>;
}
// comida que não está na lista entra pelo tamanho que a pessoa escolheu
const pronta = l => l.filter(a => a.tipo !== 'vazio' && a.tipo !== 'certo').map(a => { if (!a.desc || !a.desc.length) return a; const n = a.desc.map(x => itemTam(x.nome, x.k)); return a.modo === 'ajuste' ? { ...a, desc: [], mudas: [...a.mudas, ...n.map(i => ({ id: i.id, de: null, item: i }))] } : { ...a, desc: [], itens: [...a.itens, ...n] }; });
const FORA = / fora$|^Ceia/;
const supoe = a => a.desc ? { ...a, desc: a.desc.map(x => ({ ...x, k: x.k || (FORA.test(x.nome) ? 700 : 350) })) } : { ...a, desc: [], itens: a.itens || [], mudas: a.mudas || [] };

const EXEMPLOS = ['No jantar comi duas fatias de pizza', 'Não tomei a vitamina', 'Troquei o arroz por batata no almoço', 'Quero outras opções para o jantar'], EXREF = ['Comi duas fatias de pizza', 'Troquei o arroz por batata', 'Comi só metade'];
export function FolhaFala({ d = hoje(), refe = null, ja = false, ini = [] }) {
  usaDados(); const [t, setT] = useState(''), [l, setL] = useState(ini), [ouvindo, setO] = useState(false), [erro, setE] = useState(''); const para = useRef(null), vivo = useRef(true), tem = useRef(0); tem.current = l.length; const r = refe ? dia(d).refs.find(x => x.id === refe) : null;
  const le = txt => { const x = String(txt || '').trim(); if (!x) return; const n = entende(x, { d, ref: refe }); if (!n.length) { setT(x); setE(`Não entendi "${cap(x)}". Diga a refeição e a comida, como em "no jantar comi duas fatias de pizza".`); return; } setE(''); setT(''); if (n[0].tipo === 'opcoes') return tem.current ? abre(FolhaOpcoes, { d: n[0].d, id: n[0].ref }) : fechaE(1, () => abre(FolhaOpcoes, { d: n[0].d, id: n[0].ref })); if (n.every(a => a.tipo === 'certo')) { if (!tem.current) fechaE(1, () => avisar('Tudo certo. O plano já está contado.')); return; } setL(o => [...o, ...n.filter(a => a.tipo !== 'certo').map(supoe)]); };
  const ouvir = () => { if (!SR) return; if (ouvindo) { para.current && para.current(); return; } setE(''); setT(''); setO(true); try { para.current = ouve({ parcial: x => vivo.current && setT(x), erro: x => vivo.current && setE(x), fim: x => { para.current = null; if (!vivo.current) return; setO(false); le(x); } }); } catch { setO(false); setE(ERROS['not-allowed']); } };
  useEffect(() => { if (ja) ouvir(); return () => { vivo.current = false; if (para.current) para.current(); }; }, []);
  const p = pronta(l), salva = () => { const x = aplica(p); fechaE(1, () => avisar(`Anotado: ${lista(x.nomes)}`, { t: 'Desfazer', f: x.desfaz })); };
  const Escreve = <form class="bus" style="margin-top:14px" onSubmit={e => { e.preventDefault(); le(t); }}><input value={ouvindo ? '' : t} disabled={ouvindo} onInput={e => { setT(e.currentTarget.value); setE(''); }} placeholder={l.length ? 'Mais alguma coisa?' : 'Ou escreva aqui'} aria-label="Escrever o que mudou" enterKeyHint="done" autoComplete="off" /><button type="submit" class="ic pe cl" aria-label="Entender" disabled={!t.trim() || ouvindo}><I n="vai" /></button></form>;
  if (l.length) return <Folha t="Confira" alta rodape={<>{SR && <Bt i={ouvindo ? 'x' : 'mic'} onClick={ouvir}>{ouvindo ? 'Parar' : 'Falar mais'}</Bt>}<Bt pri disabled={!p.length || ouvindo} onClick={salva}>Salvar</Bt></>}><div class="e12">{l.map(a => <Cartao key={a.id} a={a} on={n => setL(o => troca1(o, a.id, () => n))} tira={() => setL(o => troca1(o, a.id))} />)}</div>{ouvindo && <p class="av" style="margin-top:12px">{t || 'Pode falar…'}</p>}{erro && <p class="pq" role="alert" style="margin-top:12px;color:var(--cuida)">{erro}</p>}{!SR && Escreve}</Folha>;
  return <Folha t={r ? r.nome : 'O que mudou?'} alta>{SR ? <div class="cen" style="padding:26px 0 0"><button type="button" class={`mic ${ouvindo ? 'on' : ''}`} aria-label={ouvindo ? 'Parar de ouvir' : 'Falar'} onClick={ouvir}><I n="mic" /></button><p class="ft" style="margin:24px auto 0;font-size:17px;max-width:30ch;min-height:50px" aria-live="polite">{ouvindo ? t || 'Pode falar…' : 'Toque e conte do seu jeito'}</p></div> : <p class="t2 pq" style="padding-top:6px">Toque no campo e use o microfone do teclado para falar.</p>}
    {erro && <p class="av cui" role="alert" style="margin-top:6px">{erro}</p>}{Escreve}{!ouvindo && <div style="margin-top:26px"><h3>Por exemplo</h3>{(r ? EXREF : EXEMPLOS).map(x => <p class="t2" key={x} style="margin-top:8px">“{x}”</p>)}<p class="t3 mn" style="margin-top:22px">{SR ? 'Quem transforma a voz em texto é o navegador, pela internet. O app não guarda o áudio e nada muda antes de você salvar.' : 'Nada muda antes de você salvar.'}</p></div>}</Folha>;
}
export const falar = (d, refe) => abre(FolhaFala, { d, refe, ja: temVoz });
export const conferir = (itens, d) => abre(FolhaFala, { d, ini: [comoMudanca(itens, d)] });
