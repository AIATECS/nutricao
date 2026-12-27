// Quantidade, cadastro manual, código de barras e foto do rótulo
import { useState, useEffect, useRef } from 'preact/hooks';
import { I, Bt, Ic, Pil, Campo, CampoN, Escolha, Passo, Folha, Macros4, Arquivo, Barra } from '../ui/base.jsx';
import { abre, fecha, fechaE, avisar, usaDados } from '../ui/nav.js';
import { alimento, medidas, medidaPadrao, ultimaQtd, nutrientes, favorito, alternaFav, alternaEvita, evitado, salvaAlimento, confereEnergia, GRUPOS, SETORES, setMedidas, prefs, setPreco, porCodigo, setEmb, setCasa, comoCompra } from '../dominio/alimentos.js';
import { novoItem, vezes, uid0 } from '../dominio/item.js';
import { apaga } from '../lib/db.js';
import { fmt, fmtF, num, arred, plural, medPl } from '../lib/util.js';
import { lerImagem, leRotulo } from '../dominio/ocr.js';
import { temCamera, abreLeitor, leCodigoDeFoto, buscaOFF } from '../dominio/codigo.js';

export const qtdTxt = i => !(i.g > 0) ? 'quantidade a definir' : i.u === 'g' || i.u === 'ml' ? `${fmt(i.q, 1)} ${i.u}` : `${fmt(i.q, 2)} ${medPl(i.u, i.q)}${i.u === 'porção' && !i.ref ? '' : /\d+ ?(g|ml)\)?$/.test(i.u) ? '' : ` (${fmt(i.g)} g)`}`;
export const fonteTxt = f => f.receita ? 'Receita de vocês' : f.s === 'Rótulo' ? `Rótulo${f.m ? ', ' + f.m : ''}` : f.s === 'Cadastro próprio' ? `Cadastrado aqui${f.m ? ', ' + f.m : ''}` : f.s + (f.m ? ', ' + f.m : '');

/* ---------- quanto comeu ---------- */
export function FolhaQtd({ refe, item, onOk, onApagar, onTrocar, botao = 'Adicionar' }) {
  usaDados(); const f = alimento(refe || (item && item.ref)); const ms = f ? medidas(f.i) : []; const u0 = item && item.g > 0 ? { q: item.q, u: item.u } : f ? ultimaQtd(f.i) : null; const pad = f ? medidaPadrao(f.i) : { n: 'g', g: 1 };
  const [u, setU] = useState(u0 ? u0.u : pad.n); const [q, setQ] = useState(u0 ? u0.q : pad.n === 'g' || pad.n === 'ml' ? 100 : 1); const [novaM, setNovaM] = useState(null);
  if (!f) { // item sem cadastro (refeição estimada): só muda a proporção
    const it = item; const [k, setK] = useState(arred(it.v.k * it.g / 100)); return <Folha t={it.n} rodape={<>{onApagar && <Bt per onClick={() => fechaE(1, onApagar)}>Remover</Bt>}<Bt pri onClick={() => { const r = it.v.k ? k / (it.v.k * it.g / 100) : 1; fechaE(1, () => onOk({ ...it, g: it.g * r })); }}>Salvar</Bt></>}><p class="t2 pq" style="margin-bottom:14px">Valor estimado. Ajuste as calorias e os macros acompanham na mesma proporção.</p><Passo val={k} on={setK} passo={25} rot="Calorias" /></Folha>;
  }
  const m = ms.find(x => x.n === u) || ms[0], g = q * m.g, v = vezes(nutrientes(f), g / 100), un = m.n === 'g' || m.n === 'ml'; const muda = n => { const a = ms.find(x => x.n === n); const gr = q * m.g; setU(n); const ng = n === 'g' || n === 'ml'; setQ(ng ? Math.max(5, Math.round(gr / a.g / 5) * 5) : Math.max(0.5, Math.round(gr / a.g * 2) / 2)); };
  const pronto = () => { const it = novoItem(f.i, q, m.n); fechaE(1, () => onOk(item ? { ...it, id: item.id } : it)); };
  return <Folha t={f.n} acao={<Ic n="estrela" rot={favorito(f.i) ? 'Tirar dos favoritos' : 'Favoritar'} sem onClick={() => alternaFav(f.i)} style={favorito(f.i) ? 'color:var(--ac)' : ''} />} rodape={<>{onApagar && <Bt per onClick={() => fechaE(1, onApagar)}>Remover</Bt>}<Bt pri disabled={!(g > 0)} onClick={pronto}>{botao}</Bt></>}>
    <div class="t3 mn" style="margin-top:-4px">{fonteTxt(f)}{f.est ? ', valores estimados' : ''}</div>
    <div class="fx en" style="margin:16px 0 14px"><Passo val={q} on={setQ} passo={un ? 10 : m.g >= 25 ? 0.5 : 1} /><div style="text-align:right"><div class="nu" style="font-size:34px">{fmt(v.k)}</div><div class="t2 mn" style="margin-top:3px">kcal{un ? '' : `, ${fmt(g)} g`}</div></div></div>
    <div class="fx qb g8">{ms.map(x => <Pil key={x.n} on={x.n === m.n} onClick={() => muda(x.n)}>{x.n}</Pil>)}<Pil i="mais" onClick={() => setNovaM({ n: '', g: null })}>Medida</Pil></div>
    {novaM && <div class="av" style="margin-top:12px"><div class="gr2"><Campo rot="Nome da medida" val={novaM.n} on={n => setNovaM({ ...novaM, n })} placeholder="minha colher" /><CampoN rot="Equivale a" suf="g" val={novaM.g} on={x => setNovaM({ ...novaM, g: x })} /></div><Bt pe class="" style="margin-top:10px" disabled={!novaM.n || !novaM.g} onClick={() => { setMedidas(f.i, [...(prefs().medidas[f.i] || []), [novaM.n.trim(), novaM.g]]); setU(novaM.n.trim()); setQ(1); setNovaM(null); }}>Guardar medida</Bt></div>}
    <div style="margin:22px 0 6px"><Macros4 v={v} /></div>
    <div class="fx qb g8" style="margin-top:18px">{onTrocar && <Bt pe i="troca" onClick={() => onTrocar({ ...novoItem(f.i, q, m.n), id: item && item.id })}>Trocar por outro</Bt>}<Bt pe i="info" onClick={() => abre(FolhaAlimento, { id: f.i })}>Ver detalhes</Bt></div>
  </Folha>;
}

/* ---------- ficha do alimento ---------- */
export function FolhaAlimento({ id }) {
  usaDados(); const f = alimento(id); if (!f) return <Folha t="Alimento"><p class="t2">Este alimento foi apagado.</p></Folha>; const p = prefs(), cid = comoCompra(id), fc = alimento(cid) || f, pr = p.preco[cid] || {}, emb = p.emb[cid] || fc.e; const [preco, setP] = useState(pr.v || null), [pg, setPg] = useState(pr.g || (emb && emb[1]) || null), [casa, setC] = useState(p.casa[cid] || null); const L = [['Energia', f.k, 'kcal', 0], ['Proteína', f.p, 'g', 1], ['Carboidrato', f.c, 'g', 1], ['Gordura', f.g, 'g', 1], ['Fibra', f.f, 'g', 1], ['Sódio', f.na, 'mg', 0]]; const meu = id.startsWith('c_');
  return <Folha t={f.n} alta acao={<Ic n="estrela" rot="Favorito" sem onClick={() => alternaFav(id)} style={favorito(id) ? 'color:var(--ac)' : ''} />} rodape={<><Bt per={!evitado(id)} onClick={() => { alternaEvita(id); avisar(evitado(id) ? 'Não vou sugerir este alimento' : 'Volta a aparecer nas sugestões'); }}>{evitado(id) ? 'Voltar a sugerir' : 'Não sugerir'}</Bt>{meu ? <Bt pri onClick={() => abre(FormAlimento, { f: { ...f, id } })}>Editar</Bt> : !f.receita && <Bt pri onClick={() => abre(FormAlimento, { f: { ...f, id: undefined, i: undefined, n: f.n, s: 'Cadastro próprio', fonte: 'copiado de ' + f.s } })}>Criar versão minha</Bt>}</>}>
    <p class="t2 pq">{fonteTxt(f)}{f.o && f.o !== f.n ? `. No original: ${f.o}` : ''}</p>
    <table class="tb" style="margin-top:14px"><thead><tr><th>Por 100 g</th><th /></tr></thead><tbody>{L.map(([n, v, u, c]) => <tr key={n}><td>{n}</td><td class="ft">{v == null ? 'não informado' : `${fmt(v, c)} ${u}`}</td></tr>)}</tbody></table>
    {medidas(id).length > 1 && <p class="t2 pq" style="margin-top:12px">Medidas: {medidas(id).filter(m => m.n !== 'g').map(m => `${m.n} = ${fmt(m.g, 1)} g`).join('; ')}.</p>}
    {f.d ? <p class="t3 mn" style="margin-top:6px">1 ml pesa {fmtF(f.d, 2)} g.</p> : null}
    {!f.receita && <><h3 style="margin:22px 0 10px">Preço e estoque{cid !== id ? ` de ${fc.n.toLowerCase()}` : ''}</h3><div class="gr2"><CampoN rot="Preço da embalagem" suf="R$" val={preco} on={setP} /><CampoN rot="Quantidade nela" suf="g" val={pg} on={setPg} /><CampoN rot="Tenho em casa" suf="g" val={casa} on={setC} /><div class="t2 pq" style="align-self:end;padding-bottom:12px">{preco && pg ? `${fmtF(preco / pg * 100, 2)} R$ por 100 g` : ''}</div></div><Bt pe style="margin-top:12px" onClick={() => { setPreco(cid, preco, pg); setCasa(cid, casa); if (pg && emb && pg !== emb[1]) setEmb(cid, [emb[0], pg]); else if (pg && !emb) setEmb(cid, ['pacote', pg]); avisar('Preço e estoque salvos'); }}>Salvar preço e estoque</Bt></>}
    {meu && <Bt per pe style="margin-top:22px" onClick={() => { apaga('alimentos', id); fechaE(1, () => avisar('Alimento apagado. O que já foi registrado não muda.')); }}>Apagar alimento</Bt>}
  </Folha>;
}

/* ---------- cadastro (à mão, código ou rótulo) sempre com conferência ---------- */
// "2 unidades" com porção de 30 g vira "unidade" de 15 g
function medidaRotulo(t, porcao) { const m = String(t || '').trim().match(/^(\d+(?:[.,]\d+)?|1\/2|½)\s+([a-zà-ú ]{3,24})$/i); if (!m || !porcao) return null; const q = m[1] === '1/2' || m[1] === '½' ? 0.5 : num(m[1]); return q > 0 ? [q > 1 ? m[2].replace(/s\b/g, '').replace(/õe\b/, 'ão') : m[2], arred(porcao / q, 1)] : null; }
export function FormAlimento({ f = {}, foto, aviso, onSalvo }) {
  const mr = medidaRotulo(f.medida, f.porcao);
  const por0 = f.porcao && f.base === 'porcao' ? f.porcao : 100; const x = k => f[k] == null ? null : arred(f[k] * por0 / 100, 2);
  const [a, setA] = useState({ n: f.n || '', m: f.m || '', gt: f.gt || 'outro', st: f.st || 'merc', por: por0, un: f.un === 'ml' || f.d ? 'ml' : 'g', k: x('k'), p: x('p'), c: x('c'), g: x('g'), f: x('f'), na: x('na'), eg: f.e ? f.e[1] : null, mn: mr ? mr[0] : f.u && f.u[0] ? f.u[0][0] : '', mg: mr ? mr[1] : f.u && f.u[0] ? f.u[0][1] : null }); const s = k => v => setA(o => ({ ...o, [k]: v })); const c100 = k => a[k] == null ? null : a[k] * 100 / (a.por || 100); const chk = confereEnergia({ k: c100('k'), p: c100('p'), c: c100('c'), g: c100('g') }); const url = useUrl(foto); const falta = !a.n.trim() || a.k == null || a.p == null || a.c == null || a.g == null;
  const salvar = () => { const r = salvaAlimento({ id: f.id, n: a.n, m: a.m, gt: a.gt, st: a.st, s: f.s && f.s !== 'Cadastro próprio' && f.cbNovo ? f.s : 'Cadastro próprio', fonte: f.fonte, k: arred(c100('k'), 2), p: arred(c100('p'), 2), c: arred(c100('c'), 2), g: arred(c100('g'), 2), f: arred(c100('f') || 0, 2), na: arred(c100('na') || 0, 1), d: a.un === 'ml' ? f.d || 1.03 : undefined, u: a.mn && a.mg ? [[a.mn, a.mg]] : [], e: a.eg ? ['embalagem', a.eg] : undefined, cb: f.cb }); fechaE(1, () => { avisar('Alimento salvo'); onSalvo && onSalvo(r.id); }); };
  return <Folha t={f.id ? 'Editar alimento' : 'Conferir e salvar'} alta rodape={<Bt pri disabled={falta} onClick={salvar}>{falta ? 'Preencha nome, calorias e macros' : 'Salvar alimento'}</Bt>}><div class="e16">
    {aviso && <div class="av cui">{aviso}</div>}{url && <img src={url} alt="Foto do rótulo para conferência" style="width:100%;border-radius:18px;max-height:46vh;object-fit:contain;background:#0003" />}
    <Campo rot="Nome" val={a.n} on={s('n')} placeholder="Ex.: Iogurte proteico de morango" /><div class="gr2"><Campo rot="Marca" val={a.m} on={s('m')} /><Escolha rot="Grupo" val={a.gt} on={s('gt')} ops={Object.entries(GRUPOS)} dica="Ajuda nas trocas" /></div>
    <div><span class="rot">Os valores abaixo são por</span><div class="fx g8 qb"><CampoN rot="" aria-label="Quantidade de referência" val={a.por} on={s('por')} style="width:110px" /><Pil on={a.un === 'g'} onClick={() => s('un')('g')}>g</Pil><Pil on={a.un === 'ml'} onClick={() => s('un')('ml')}>ml</Pil></div><p class="t3 mn" style="margin-top:6px">Copie do rótulo. Se ele trouxer "por porção", coloque aqui o tamanho da porção.</p></div>
    <div class="gr2"><CampoN rot="Calorias" suf="kcal" val={a.k} on={s('k')} /><CampoN rot="Proteína" suf="g" val={a.p} on={s('p')} /><CampoN rot="Carboidrato" suf="g" val={a.c} on={s('c')} /><CampoN rot="Gordura total" suf="g" val={a.g} on={s('g')} /><CampoN rot="Fibra" suf="g" val={a.f} on={s('f')} /><CampoN rot="Sódio" suf="mg" val={a.na} on={s('na')} /></div>
    {chk && !chk.ok && <div class="av cui"><b>Confira os números.</b> Pelos macros, dariam cerca de {fmt(chk.calculada)} kcal por 100 {a.un}, e o informado dá {fmt(c100('k'))}. Rótulo com muita fibra, álcool ou adoçante pode explicar.</div>}
    <div><span class="rot">Medida caseira, se quiser</span><div class="gr2"><Campo rot="Nome" val={a.mn} on={s('mn')} placeholder="fatia, dose, pote" /><CampoN rot="Pesa" suf="g" val={a.mg} on={s('mg')} /></div></div>
    <div class="gr2"><Escolha rot="Setor no mercado" val={a.st} on={s('st')} ops={SETORES} /><CampoN rot="Embalagem" suf="g" val={a.eg} on={s('eg')} /></div>{f.cb && <p class="t3 mn">Código de barras {f.cb}</p>}
  </div></Folha>;
}
export function useUrl(b) { const [u, s] = useState(null); useEffect(() => { if (!b) { s(null); return; } const x = URL.createObjectURL(b); s(x); return () => URL.revokeObjectURL(x); }, [b]); return u; }

/* ---------- foto do rótulo ---------- */
export function FolhaRotulo({ onSalvo, cb, nome, arq }) {
  const [p, setP] = useState(null), [erro, setErro] = useState(''); useEffect(() => { if (arq) le(arq); }, []);
  const le = async arq => { setErro(''); setP(0); try { const t = await lerImagem(arq, setP); const r = leRotulo(t); const v = r.por100; const faltou = ['k', 'p', 'c', 'g'].filter(k => v[k] == null); fechaE(1, () => abre(FormAlimento, { f: { n: nome || '', ...v, porcao: r.porcao, un: r.un, medida: r.medida, base: r.coluna100 ? '100' : 'porcao', cb, fonte: 'foto do rótulo' }, foto: arq, aviso: faltou.length === 4 ? 'Não consegui ler os números desta foto. Digite olhando a imagem.' : `Li ${plural(r.achou.length, 'valor', 'valores')} da foto. Confira cada um antes de salvar.`, onSalvo })); } catch (e) { setP(null); setErro(e.message || 'Não consegui ler a imagem.'); } };
  return <Folha t="Foto do rótulo"><p class="t2 pq">Enquadre só a tabela nutricional, com boa luz e sem dobra. A leitura acontece no próprio celular e você confere antes de salvar.</p>{p != null ? <div style="margin:26px 0 10px"><p class="ft" style="margin-bottom:10px">Lendo a tabela…</p><Barra v={p} max={1} cor="var(--ac)" /></div> : <div class="fx g8 qb" style="margin-top:18px"><Arquivo aceita="image/*" captura="environment" on={le} class="bt pri"><I n="foto" />Tirar foto</Arquivo><Arquivo aceita="image/*" on={le}>Escolher imagem</Arquivo></div>}{erro && <div class="av cui" style="margin-top:14px">{erro}</div>}<button class="lk" style="margin-top:10px" onClick={() => fechaE(1, () => abre(FormAlimento, { f: { n: nome || '', cb }, onSalvo }))}>Prefiro digitar</button></Folha>;
}

/* ---------- código de barras ---------- */
export function FolhaCodigo({ onAchou }) {
  const v = useRef(), para = useRef(null); const [est, setEst] = useState('abrindo'), [cod, setCod] = useState(''), [erro, setErro] = useState('');
  const resolve = async c => { c = String(c).replace(/\D/g, ''); if (c.length < 8) return setErro('O código tem de 8 a 14 números.'); para.current && para.current(); setErro(''); setCod(c); const f = porCodigo(c); if (f) return fechaE(1, () => onAchou(f.i)); setEst('buscando'); try { const o = await buscaOFF(c); if (o) return fechaE(1, () => abre(FormAlimento, { f: { ...o, cb: c, s: 'Rótulo', cbNovo: true }, aviso: 'Encontrei no Open Food Facts, uma base aberta preenchida por voluntários. Confira com a embalagem.', onSalvo: onAchou })); setEst('naoachou'); } catch { setEst('semrede'); } };
  useEffect(() => { let vivo = true; (async () => { if (!temCamera()) { setEst('semcamera'); return; } try { const p = await abreLeitor(v.current, c => vivo && resolve(c)); if (!vivo) return p(); para.current = p; setEst('lendo'); } catch { setEst('semcamera'); } })(); return () => { vivo = false; para.current && para.current(); }; }, []);
  return <Folha t="Código de barras">{(est === 'abrindo' || est === 'lendo') && <div class="e8"><video ref={v} class="cam" muted playsInline /><p class="t2 pq cen">{est === 'lendo' ? 'Aponte para o código. A leitura é automática.' : 'Abrindo a câmera…'}</p></div>}{est === 'buscando' && <p class="ft cen" style="padding:30px 0">Procurando o produto…</p>}
    {est === 'naoachou' && <div class="av"><b>Produto ainda sem cadastro.</b><p class="t2" style="margin:4px 0 12px">Fotografe a tabela nutricional uma vez e, da próxima, o código já resolve.</p><div class="fx g8 qb"><Bt pri pe i="foto" onClick={() => fechaE(1, () => abre(FolhaRotulo, { cb: cod, onSalvo: onAchou }))}>Fotografar rótulo</Bt><Bt pe onClick={() => fechaE(1, () => abre(FormAlimento, { f: { cb: cod }, onSalvo: onAchou }))}>Digitar</Bt></div></div>}
    {est === 'semrede' && <div class="av cui">Sem internet para procurar este código. Você pode fotografar o rótulo ou digitar os valores agora.<div class="fx g8 qb" style="margin-top:10px"><Bt pe onClick={() => fechaE(1, () => abre(FolhaRotulo, { cb: cod, onSalvo: onAchou }))}>Fotografar rótulo</Bt><Bt pe onClick={() => { setEst('buscando'); resolve(cod); }}>Tentar de novo</Bt></div></div>}
    {est === 'semcamera' && <p class="t2 pq">Não consegui usar a câmera aqui. Libere a permissão no navegador, envie uma foto do código ou digite os números.</p>}
    <div class="fx g8" style="margin-top:16px;align-items:flex-end"><div class="cr"><Campo rot="Ou digite os números" val={cod} on={setCod} inputMode="numeric" /></div><Bt disabled={cod.replace(/\D/g, '').length < 8} onClick={() => resolve(cod)}>Buscar</Bt></div><Arquivo aceita="image/*" class="lk" on={async a => { try { const c = await leCodigoDeFoto(a); c ? resolve(c) : setErro('Não achei um código nesta foto.'); } catch { setErro('Não consegui ler esta foto.'); } }}>Usar uma foto do código</Arquivo>{erro && <p class="pq" style="color:var(--ruim)">{erro}</p>}</Folha>;
}
void uid0; void fecha;
