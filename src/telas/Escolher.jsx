// Busca de alimentos com cesta. Serve para registrar refeição, montar plano e escrever receita.
import { useState, useMemo } from 'preact/hooks';
import { I, Bt, Ic, Rolo, Folha, Vazio } from '../ui/base.jsx';
import { abre, avisar, fecha, usaDados } from '../ui/nav.js';
import { busca, recentes, favoritos, medidaPadrao, ultimaQtd, prefs, alimento } from '../dominio/alimentos.js';
import { novoItem, somaItens, vezes, copiaItens, semQtd } from '../dominio/item.js';
import { FolhaQtd, FolhaCodigo, FolhaRotulo, FormAlimento, qtdTxt, fonteTxt } from './Alimento.jsx';
import { FolhaLivre } from './Livre.jsx';
import { fmt, plural } from '../lib/util.js';

const itemPadrao = id => { const u = ultimaQtd(id); return u ? novoItem(id, u.q, u.u) : novoItem(id); };
export function LinhaAlimento({ f, na, onAbre, onMais }) {
  const u = ultimaQtd(f.i), m = medidaPadrao(f.i), it = itemPadrao(f.i), v = it ? vezes(it.v, it.g / 100) : { k: 0, p: 0 }; void u; void m;
  return <div class="li" style="padding:6px 0"><button class="cr" style="padding:7px 0" onClick={onAbre}><span class="ft um" style="display:block">{f.n}</span><span class="t2 mn um" style="display:block">{it ? qtdTxt(it) : ''}, {fmt(v.k)} kcal, P {fmt(v.p)} g<span class="t3">{f.m ? ', ' + f.m : f.receita ? ', receita' : ''}</span></span></button><Ic n={na ? 'ok' : 'mais'} rot={na ? `${f.n} já está na lista` : `Adicionar ${f.n}`} pe cl={na} onClick={onMais} /></div>;
}
export function Escolher({ t, botao = 'Salvar', itens: ini = [], onPronto, topo, repetir = [], livre, extra, exigeQtd }) {
  usaDados(); const [q, setQ] = useState(''), [ces, setCes] = useState(ini), [aba, setAba] = useState('rec'); const tot = somaItens(ces), semQ = exigeQtd ? ces.filter(semQtd).length : 0; const poe = it => { if (!it) return; setCes(c => [...c, it]); };
  const achados = useMemo(() => q.trim() ? busca(q, { limite: 36 }) : [], [q]); const uso = prefs().uso; const rec = recentes(16), fav = favoritos(); const L = q.trim() ? achados : aba === 'fav' ? fav : aba === 'rct' ? busca('', { limite: 300 }).filter(f => f.receita) : aba === 'meu' ? busca('', { limite: 400 }).filter(f => f.i.startsWith('c_')) : rec.length ? rec : fav.length ? fav : busca('', { limite: 18 });
  const novo = id => { const f = alimento(id); if (f) abre(FolhaQtd, { refe: id, onOk: poe }); }; const tira = id => setCes(c => c.filter(x => x.id !== id));
  return <Folha t={t} alta rodape={<div class="fx" style="width:100%"><div class="cr"><div class="nu" style="font-size:22px">{fmt(tot.k)} <span class="t2" style="font-size:13px;letter-spacing:0;font-stretch:100%;font-weight:450">kcal</span></div><div class="t2 mn tab">P {fmt(tot.p)}, C {fmt(tot.c)}, G {fmt(tot.g)}</div></div><Bt pri disabled={!ces.length || semQ > 0} onClick={() => onPronto(ces)} style="flex:none">{semQ ? 'Defina as quantidades' : botao}</Bt></div>}>
    {topo}
    <div class="bus" style="position:sticky;top:-4px;z-index:2;background:color-mix(in srgb,var(--folha2) 92%,#000)"><I n="busca" style="opacity:.7" /><input type="search" value={q} onInput={e => setQ(e.currentTarget.value)} placeholder="Buscar alimento, marca ou receita" aria-label="Buscar alimento" enterKeyHint="search" />{q ? <Ic n="x" rot="Limpar busca" pe sem onClick={() => setQ('')} /> : <Ic n="cod" rot="Ler código de barras" pe sem onClick={() => abre(FolhaCodigo, { onAchou: novo })} />}</div>
    {ces.length > 0 && <div class="pan ap" style="margin-top:14px;padding:4px 14px">{ces.map(i => <div class="li" key={i.id} style="padding:4px 0;min-height:46px"><button class="cr" style="padding:6px 0" onClick={() => abre(FolhaQtd, { item: i, botao: 'Salvar', onOk: n => setCes(c => c.map(x => x.id === i.id ? { ...n, id: i.id } : x)), onApagar: () => tira(i.id) })}><span class="ft um" style="display:block">{i.n}</span><span class={`mn ${semQtd(i) ? '' : 't2'}`} style={semQtd(i) ? 'color:var(--cuida)' : ''}>{qtdTxt(i)}</span></button><span class="t2 pq tab">{i.est ? '≈ ' : ''}{fmt(vezes(i.v, i.g / 100).k)}</span><Ic n="x" rot={`Remover ${i.n}`} pe sem onClick={() => tira(i.id)} /></div>)}</div>}
    {!q.trim() && <div class="pil-l" style="margin-top:14px"><button class="pil" onClick={() => abre(FolhaCodigo, { onAchou: novo })}><I n="cod" />Código</button><button class="pil" onClick={() => abre(FolhaRotulo, { onSalvo: novo })}><I n="foto" />Foto do rótulo</button>{livre && <button class="pil" onClick={() => abre(FolhaLivre, { onOk: l => l.forEach(poe) })}><I n="prato" />Fora do plano</button>}<button class="pil" onClick={() => abre(FormAlimento, { onSalvo: novo })}><I n="edita" />Digitar</button></div>}
    {!q.trim() && repetir.length > 0 && !ces.length && <div style="margin-top:20px"><h3>Repetir</h3>{repetir.map((r, i) => <div class="li" key={i} style="padding:6px 0"><div class="cr"><span class="ft um" style="display:block">{r.t}</span><span class="t2 mn um" style="display:block">{somaItens(r.itens).k ? `${fmt(somaItens(r.itens).k)} kcal, ` : ''}{r.itens.map(x => x.n.toLowerCase()).join(', ')}</span></div><Bt mi onClick={() => { setCes(copiaItens(r.itens)); avisar(`${plural(r.itens.length, 'item adicionado', 'itens adicionados')}`); }}>Usar</Bt></div>)}</div>}
    {extra}
    {!q.trim() && <div style="margin:18px 0 4px"><Rolo val={aba} on={setAba} ops={[['rec', Object.keys(uso).length ? 'Recentes' : 'Comuns'], ['fav', 'Favoritos'], ['rct', 'Receitas'], ['meu', 'Cadastrados']]} /></div>}
    <div style="margin-top:4px">{L.map(f => <LinhaAlimento key={f.i} f={f} na={ces.some(x => x.ref === f.i)} onAbre={() => abre(FolhaQtd, { refe: f.i, onOk: poe })} onMais={() => poe(itemPadrao(f.i))} />)}</div>
    {!L.length && (q.trim() ? <Vazio x={`Não achei "${q.trim()}". Cadastre uma vez e ele fica na busca.`}><Bt pe i="foto" onClick={() => abre(FolhaRotulo, { nome: q.trim(), onSalvo: novo })}>Foto do rótulo</Bt><Bt pe onClick={() => abre(FormAlimento, { f: { n: q.trim() }, onSalvo: novo })}>Digitar valores</Bt></Vazio> : <p class="t2 pq" style="padding:18px 0">{aba === 'fav' ? 'Toque na estrela de um alimento para ele ficar aqui.' : aba === 'rct' ? 'As receitas que você cadastrar em Plano aparecem aqui.' : 'Os produtos que você cadastrar aparecem aqui.'}</p>)}
  </Folha>;
}
void fecha; void fonteTxt;
