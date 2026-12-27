import { useState, useRef, useEffect } from 'preact/hooks';
import { I } from './icones.jsx';
import { fecha } from './nav.js';
import { num, fmt } from '../lib/util.js';

export { I };
export const Bt = ({ pri, pe, mi, lar, per, i, children, class: c = '', ...r }) => <button type="button" class={`bt ${pri ? 'pri' : ''} ${pe ? 'pe' : ''} ${mi ? 'mi' : ''} ${lar ? 'lar' : ''} ${per ? 'per' : ''} ${c}`} {...r}>{i && <I n={i} />}{children}</button>;
export const Ic = ({ n, rot, pe, sem, cl, ...r }) => <button type="button" class={`ic ${pe ? 'pe' : ''} ${sem ? 'nu0' : ''} ${cl ? 'cl' : ''}`} aria-label={rot} title={rot} {...r}><I n={n} /></button>;
export const Pil = ({ on, i, children, ...r }) => <button type="button" class={`pil ${on ? 'on' : ''}`} aria-pressed={!!on} {...r}>{i && <I n={i} />}{children}</button>;
export const Seg = ({ ops, val, on, rot, pq }) => <div class={`seg ${pq ? 'pq' : ''}`} role="group" aria-label={rot}>{ops.map(([k, t]) => <button type="button" key={k} class={val === k ? 'on' : ''} aria-pressed={val === k} onClick={() => on(k)}>{t}</button>)}</div>;
export const Pils = ({ ops, val, on, multi }) => <div class="fx qb g8">{ops.map(o => { const [k, t] = Array.isArray(o) ? o : [o, o]; const at = multi ? (val || []).includes(k) : val === k; return <Pil key={k} on={at} onClick={() => on(multi ? (at ? val.filter(x => x !== k) : [...(val || []), k]) : k)}>{t}</Pil>; })}</div>;
// abas de segundo nível, só texto
export const Txt = ({ ops, val, on }) => <div class="txs" role="tablist">{ops.map(([k, t]) => <button type="button" role="tab" key={k} aria-selected={val === k} class={val === k ? 'on' : ''} onClick={() => on(k)}>{t}</button>)}</div>;
// o item escolhido sempre aparece, mesmo quando a fila passa da tela
export function Rolo({ ops, val, on }) { const r = useRef(); useEffect(() => { const a = r.current && r.current.querySelector('.on'); if (a) { const c = r.current; c.scrollLeft = a.offsetLeft - (c.clientWidth - a.offsetWidth) / 2; } }, [val]); return <div class="pil-l" ref={r} style="position:relative">{ops.map(([k, t]) => <Pil key={k} on={val === k} onClick={() => on(k)}>{t}</Pil>)}</div>; }
export const Liga = ({ rot, dica, val, on }) => <button type="button" class="li" role="switch" aria-checked={!!val} onClick={() => on(!val)}><span class="cr"><span class="ft">{rot}</span>{dica && <span class="t2 pq" style="display:block">{dica}</span>}</span><span class={`int ${val ? 'on' : ''}`} /></button>;
export const Barra = ({ v, max, cor, alt }) => <div class="ba" style={{ '--cor': cor, '--tr': cor ? `color-mix(in srgb, ${cor} 24%, rgba(255,255,255,.06))` : undefined, height: alt ? alt + 'px' : undefined }}><i style={{ width: (max ? Math.min(100, Math.max(0, v / max * 100)) : 0) + '%' }} /></div>;

export function Campo({ rot, suf, dica, val, on, tipo = 'text', area, ...r }) {
  return <label class="ca"><span>{rot}</span>{area ? <textarea class="en-t" value={val ?? ''} onInput={e => on(e.currentTarget.value)} {...r} /> : <span class="suf"><input class="en-t" type={tipo} value={val ?? ''} onInput={e => on(e.currentTarget.value)} {...r} />{suf && <i>{suf}</i>}</span>}{dica && <span class="t3 mn" style="display:block;margin-top:5px">{dica}</span>}</label>;
}
// número com vírgula: guarda o texto enquanto a pessoa digita e devolve número (ou null se vazio)
export function CampoN({ rot, suf, dica, val, on, ...r }) {
  const [t, setT] = useState(val == null || val === '' ? '' : String(val).replace('.', ',')); const foco = useRef(false);
  useEffect(() => { if (!foco.current) setT(val == null || val === '' ? '' : String(val).replace('.', ',')); }, [val]);
  return <Campo rot={rot} suf={suf} dica={dica} val={t} inputMode="decimal" autoComplete="off" onFocus={() => { foco.current = true; }} onBlur={() => { foco.current = false; }} on={v => { const l = v.replace(/[^\d.,-]/g, ''); setT(l); on(l === '' ? null : num(l)); }} {...r} />;
}
export const Escolha = ({ rot, val, on, ops, dica }) => <label class="ca"><span>{rot}</span><select class="en-t" value={val ?? ''} onChange={e => on(e.currentTarget.value)}>{ops.map(o => { const [k, t] = Array.isArray(o) ? o : [o, o]; return <option key={k} value={k}>{t}</option>; })}</select>{dica && <span class="t3 mn" style="display:block;margin-top:5px">{dica}</span>}</label>;
export function Passo({ val, on, passo = 1, min = 0, rot }) {
  const [t, setT] = useState(String(val ?? '').replace('.', ',')); const foco = useRef(false); useEffect(() => { if (!foco.current) setT(String(Math.round((val ?? 0) * 100) / 100).replace('.', ',')); }, [val]);
  const anda = d => { const b = num(t), n = Math.max(min, Math.round((b + d * passo) * 100) / 100); foco.current = false; on(n); };
  return <div class="pas"><button type="button" aria-label="Diminuir" onClick={() => anda(-1)}><I n="menos" /></button><input inputMode="decimal" aria-label={rot || 'Quantidade'} value={t} onFocus={e => { foco.current = true; e.currentTarget.select(); }} onBlur={() => { foco.current = false; }} onInput={e => { const v = e.currentTarget.value.replace(/[^\d.,]/g, ''); setT(v); on(num(v)); }} /><button type="button" aria-label="Aumentar" onClick={() => anda(1)}><I n="mais" /></button></div>;
}
export function Folha({ t, alta, rodape, children, acao, aoFechar }) {
  const ref = useRef(); useEffect(() => { const a = document.activeElement; ref.current && ref.current.focus({ preventScroll: true }); return () => { a && a.isConnected && a.focus && a.focus({ preventScroll: true }); }; }, []);
  return <><div class="veu" onClick={aoFechar || fecha} /><section class={`fo ${alta ? 'alta' : ''}`} role="dialog" aria-modal="true" aria-label={t} tabIndex={-1} ref={ref} style="outline:0"><header><h2>{t}</h2>{acao}<Ic n="x" rot="Fechar" sem onClick={aoFechar || fecha} /></header><div class="co">{children}</div>{rodape && <footer>{rodape}</footer>}</section></>;
}
export const Vazio = ({ t, x, children }) => <div class="cen e8" style="padding:26px 10px">{t && <h2>{t}</h2>}{x && <p class="t2 pq" style="max-width:34ch;margin-left:auto;margin-right:auto">{x}</p>}{children && <div class="fx qb g8" style="justify-content:center;padding-top:8px">{children}</div>}</div>;
export const Sec = ({ t, acao, children, class: c = '' }) => <section class={`sec ${c}`}>{t && <div class="fx en"><h2>{t}</h2>{acao}</div>}{children}</section>;
export const Tit = ({ t, volta, children }) => <header class="cab">{volta && <Ic n="volta" rot="Voltar" onClick={volta} />}<h1 class={volta ? 'um' : ''} style={volta ? 'font-size:22px;padding-left:4px' : ''}>{t}</h1>{children}</header>;
export const Li = ({ t, x, d, i, vai = true, ...r }) => <button type="button" class="li" {...r}>{i && <I n={i} />}<span class="cr"><span class="ft" style="display:block">{t}</span>{x && <span class="t2 pq" style="display:block">{x}</span>}</span>{d && <span class="t2 pq tab" style="text-align:right">{d}</span>}{vai && <I n="vai" style="opacity:.5;width:17px" />}</button>;
export const Dado = ({ rot, v, u, d }) => <div><div class="t2 mn">{rot}</div><div class="nu" style="font-size:25px;margin-top:5px">{v}{u && <span style="font-size:13px;font-weight:450;font-stretch:100%;letter-spacing:0" class="t2"> {u}</span>}</div>{d && <div class="t3 mn" style="margin-top:4px">{d}</div>}</div>;
export const MACROS = [['p', 'Proteína', 'var(--p)'], ['c', 'Carbo', 'var(--c)'], ['g', 'Gordura', 'var(--g)'], ['f', 'Fibra', 'var(--f)']];
export const LinhaMacros = ({ v, est }) => <span class="t2 pq tab">{est ? '≈ ' : ''}{fmt(v.k)} kcal, P {fmt(v.p)} C {fmt(v.c)} G {fmt(v.g)}</span>;
export const Macros4 = ({ v, m }) => <div class="gr4">{MACROS.map(([k, n, cor]) => <div key={k}><div class="t2 mn um">{n}</div><div style="margin:3px 0 7px"><span class="nu" style="font-size:19px;font-weight:400">{fmt(v[k])}</span><span class="t3 mn">{m && m[k] ? '/' + fmt(m[k]) : ''} g</span></div><Barra v={v[k]} max={m && m[k] || v[k] || 1} cor={cor} /></div>)}</div>;
export function Arquivo({ aceita, multi, on, children, captura, class: c = 'bt' }) { const r = useRef(); return <><button type="button" class={c} onClick={() => r.current.click()}>{children}</button><input ref={r} type="file" hidden accept={aceita} multiple={multi} capture={captura} onChange={e => { const l = [...e.currentTarget.files]; e.currentTarget.value = ''; if (l.length) on(multi ? l : l[0]); }} /></>; }
export function Confirma({ t, x, sim = 'Apagar', on, per = true }) { return <Folha t={t} rodape={<><Bt onClick={fecha}>Cancelar</Bt><Bt pri={!per} per={per} onClick={on}>{sim}</Bt></>}><p class="t2">{x}</p></Folha>; }
export async function compartilha({ titulo, texto, arquivo }) {
  try { if (arquivo && navigator.canShare && navigator.canShare({ files: [arquivo] })) { await navigator.share({ files: [arquivo], title: titulo }); return 'compartilhado'; } if (!arquivo && navigator.share) { await navigator.share({ title: titulo, text: texto }); return 'compartilhado'; } } catch (e) { if (e && e.name === 'AbortError') return 'cancelado'; }
  if (arquivo) { baixa(arquivo, arquivo.name); return 'baixado'; } await navigator.clipboard.writeText(texto); return 'copiado';
}
export function baixa(blob, nome) { const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = nome; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); }
