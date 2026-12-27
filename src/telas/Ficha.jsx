// As fichas do app de musculação, com a última carga de cada exercício. Só leitura.
import { I, Folha } from '../ui/base.jsx';
import { abre } from '../ui/nav.js';
import { variante } from '../config.js';
import { treino, proximo, ultimaCarga } from '../dominio/treino.js';
import { plural, relativo, fmt, somaDe, cap, lista } from '../lib/util.js';

const grupos = p => [...new Set(p.ex.map(e => e.grupos[0]))].slice(0, 4).join(', ');
const ultima = (t, p) => [...t.sessoes].reverse().find(s => s.planId === p.id || s.nome === p.nome);
export function FolhaFicha({ id }) {
  const t = treino(), v = variante(), p = t && t.planos.find(x => x.id === id); if (!p) return null; const u = ultima(t, p);
  return <Folha t={p.nome} alta rodape={<a class="bt pri lar" href={new URL(v.treino.url, document.baseURI).href}>Abrir no app de treino</a>}><p class="t2 pq" style="margin-bottom:8px">{plural(p.ex.length, 'exercício')}, {plural(somaDe(p.ex.map(e => e.series)), 'série')} de trabalho. {u ? `Última vez: ${relativo(u.iso)}.` : 'Ainda sem registro.'}</p>
    {p.ex.map((e, i) => { const c = ultimaCarga(t, e.nome); return <div class="li" key={i} style="align-items:flex-start"><span class="cr"><span class="ft" style="display:block">{e.nome}</span><span class="t2 mn">{e.grupos.join(', ')}</span></span><span class="tab" style="text-align:right;white-space:nowrap"><span class="ft">{e.series} × {e.reps || '–'}</span>{c && <span class="t2 mn" style="display:block">última: {c.w ? `${fmt(c.w, 1)} kg × ${c.r}` : `${c.r} rep.`}</span>}</span></div>; })}</Folha>;
}
export function Fichas() {
  const t = treino(); if (!t || !t.planos.length) return null; const px = proximo(t);
  return <div class="pan fl">{t.planos.map(p => { const u = ultima(t, p); return <button class="li" key={p.id} onClick={() => abre(FolhaFicha, { id: p.id })}><span class="cr"><span class="ft" style="display:block">{p.nome}</span><span class="t2 mn">{grupos(p)}{u ? `. ${cap(relativo(u.iso))}` : ''}</span></span>{px && px.plano.id === p.id && <span class="sel">próximo</span>}<I n="vai" style="opacity:.5;width:17px" /></button>; })}</div>;
}
void lista;
