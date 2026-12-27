import { useState } from 'preact/hooks';
import { Bt, Ic, Folha, Seg, Vazio } from '../ui/base.jsx';
import { avisar, usaDados } from '../ui/nav.js';
import { completa } from '../dominio/analise.js';
import { novaRef, nomePorHora, apagaRef } from '../dominio/dias.js';
import { novoItem } from '../dominio/item.js';
import { fmt, hoje, hhmm, medPl } from '../lib/util.js';

export function FolhaCompletar({ d = hoje() }) {
  usaDados(); const [m, setM] = useState('p'); const c = completa(d, m, 8), nome = { p: 'proteína', c: 'carboidrato', f: 'fibra' }[m]; const usa = o => { const r = novaRef(d, nomePorHora(hhmm()), hhmm(), [novoItem(o.f.i, o.q, o.u)]); avisar(`${o.f.n} registrado`, { t: 'Desfazer', f: () => apagaRef(d, r.id) }); };
  return <Folha t="Completar o dia"><Seg rot="O que completar" val={m} on={setM} ops={[['p', 'Proteína'], ['c', 'Carboidrato'], ['f', 'Fibra']]} /><p style="margin:18px 0 4px"><span class="nu" style="font-size:32px">{fmt(Math.max(0, c.falta))}</span> <span class="t2">g de {nome} para a meta</span></p><p class="t2 pq">Já contei o que está no plano de hoje. {c.kLivre > 0 ? `Cabem cerca de ${fmt(c.kLivre)} kcal.` : 'As calorias do dia já fecharam; se comer, prefira as opções magras.'}</p>
    <div style="margin-top:10px">{c.op.map(o => <div class="li" key={o.f.i}><div class="cr"><span class="ft um" style="display:block">{o.f.n}</span><span class="t2 mn">{o.u === 'g' ? fmt(o.g) + ' g' : `${fmt(o.q, 1)} ${medPl(o.u, o.q)} (${fmt(o.g)} g)`}, {fmt(o.v.k)} kcal</span></div><span class="ft tab">{fmt(o.v[m])} g</span><Ic n="mais" rot={`Registrar ${o.f.n}`} pe onClick={() => usa(o)} /></div>)}</div>{!c.op.length && <Vazio t={c.falta > 0 ? 'Sem opção que caiba' : 'Meta coberta'} x={c.falta > 0 ? 'Nenhum alimento conhecido fecha esse macro dentro das calorias de hoje.' : `Sua ${nome} de hoje já está garantida.`} />}</Folha>;
}
void Bt;
