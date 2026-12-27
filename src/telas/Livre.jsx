// Refeição fora do plano: estimativa rápida, marcada como estimada
import { useState } from 'preact/hooks';
import { Bt, Ic, Pil, Campo, CampoN, Folha } from '../ui/base.jsx';
import { fechaE } from '../ui/nav.js';
import { itemLivre } from '../dominio/item.js';
import { COMUNS, valorComum } from '../dominio/comuns.js';
import { fmt, num, uid } from '../lib/util.js';

const TAM = [['Leve', 400], ['Média', 650], ['Grande', 950], ['Muito grande', 1300]];
export function FolhaLivre({ onOk, nome: n0 = '' }) {
  const [sel, setSel] = useState({}), [nome, setNome] = useState(n0), [tam, setTam] = useState(null), [k, setK] = useState(null), [p, setP] = useState(null); const add = (i, d) => setSel(s => { const q = Math.max(0, (s[i] || 0) + d); const o = { ...s, [i]: q }; if (!q) delete o[i]; return o; });
  const cs = COMUNS.filter(c => c.tela).map(c => ({ ...c, v: valorComum(c) })).filter(c => c.v); const itens = () => { const l = Object.entries(sel).map(([i, q]) => { const c = cs[i]; return { id: uid(), ref: typeof c.de === 'string' ? c.de : null, n: c.n, q, u: c.un, g: c.g * q, v: c.v, est: true }; }); const kc = num(k) || tam; if (kc) { const pr = num(p) || Math.round(kc * 0.18 / 4), g = Math.round(kc * 0.37 / 9), c = Math.max(0, Math.round((kc - pr * 4 - g * 9) / 4)); l.push(itemLivre(nome.trim() || 'Refeição livre', { k: kc, p: pr, c, g, f: Math.round(kc / 1000 * 8) })); } return l; };
  const l = itens(), tot = l.reduce((a, i) => a + i.v.k * i.g / 100, 0);
  return <Folha t="Fora do plano" alta rodape={<Bt pri disabled={!l.length} onClick={() => fechaE(1, () => onOk(l))}>{l.length ? `Adicionar, cerca de ${fmt(tot)} kcal` : 'Escolha uma opção'}</Bt>}>
    <p class="t2 pq">Marque o que comeu. São valores médios e ficam sinalizados como estimativa.</p><div style="margin-top:8px">{cs.map((c, i) => { const t = c.n, kc = c.v.k * c.g / 100, un = c.un; return <div class="li" key={t} style="padding:4px 0"><button class="cr" style="padding:8px 0" onClick={() => add(i, 1)}><span class="ft">{t}</span> <span class="t2 mn">{un}, {fmt(kc)} kcal</span></button>{sel[i] ? <span class="fx g6"><Ic n="menos" rot={`Menos ${t}`} pe onClick={() => add(i, -1)} /><b class="tab" style="min-width:20px;text-align:center">{sel[i]}</b><Ic n="mais" rot={`Mais ${t}`} pe onClick={() => add(i, 1)} /></span> : <Ic n="mais" rot={`Adicionar ${t}`} pe onClick={() => add(i, 1)} />}</div>; })}</div>
    <h3 style="margin:24px 0 10px">Ou estime pelo tamanho</h3><Campo rot="O que foi" val={nome} on={setNome} placeholder="Jantar no japonês" /><div class="fx qb g8" style="margin:12px 0">{TAM.map(([t, v]) => <Pil key={t} on={tam === v && !k} onClick={() => { setTam(tam === v ? null : v); setK(null); }}>{t}, {fmt(v)} kcal</Pil>)}</div><div class="gr2"><CampoN rot="Se souber as calorias" suf="kcal" val={k} on={setK} /><CampoN rot="E a proteína" suf="g" val={p} on={setP} /></div>
  </Folha>;
}
