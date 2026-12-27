// Arquivos compartilhados com o app pelo menu "Compartilhar" do Android (print, foto, CSV, backup)
import { I, Folha } from '../ui/base.jsx';
import { abre, fechaE, avisar, ir } from '../ui/nav.js';
import { grava } from '../lib/db.js';
import { leSamsung, importaPonte } from '../dominio/saude.js';
import { abreReceita } from '../dominio/envio.js';
import { restaura, espia } from '../dominio/backup.js';
import { FolhaBio } from './Corpo.jsx';
import { FolhaRotulo } from './Alimento.jsx';
import { plural } from '../lib/util.js';
import { variante } from '../config.js';

async function pega() { return new Promise(ok => { const r = indexedDB.open('nutri-arquivos-' + variante().id, 1); r.onupgradeneeded = () => r.result.createObjectStore('a'); r.onerror = () => ok([]); r.onsuccess = () => { const t = r.result.transaction('a', 'readwrite'), s = t.objectStore('a'), g = s.get('recebidos'); g.onsuccess = () => { s.delete('recebidos'); ok((g.result || []).map(f => new File([f.b], f.n, { type: f.t }))); }; t.oncomplete = () => r.result.close(); }; }); }
export async function recebidos() {
  const l = await pega(); if (!l.length) return; const im = l.filter(f => /^image\//.test(f.type)), csv = l.filter(f => /\.csv$/i.test(f.name)), js = l.filter(f => /json/i.test(f.type + f.name));
  if (im.length) return abre(FolhaImagem, { f: im[0] }); if (csv.length) { const c = importaPonte(leSamsung(await Promise.all(csv.map(async f => ({ nome: f.name, txt: await f.text() }))))); return avisar(`Samsung Health: ${plural(c.dias, 'dia')}, ${plural(c.corpo, 'avaliação', 'avaliações')}`); }
  if (js.length) { const t = await js[0].text(), r = abreReceita(t); if (r) { const x = grava('receitas', r); return ir('receita', { id: x.id }); } try { const o = espia(t); if (o.cifrado || o.pessoa !== variante().id) return ir('backup'); const z = await restaura(t); avisar(`${plural(z.novos, 'registro novo', 'registros novos')}`); } catch (e) { avisar(e.message); } }
}
function FolhaImagem({ f }) { return <Folha t="O que é esta imagem?"><button class="li" onClick={() => fechaE(1, () => abre(FolhaBio, { arq: f }))}><I n="balanca" /><span class="cr"><span class="ft">Avaliação corporal</span><span class="t2 pq" style="display:block">Print do Samsung Health ou folha da InBody</span></span></button><button class="li" onClick={() => fechaE(1, () => abre(FolhaRotulo, { arq: f }))}><I n="foto" /><span class="cr"><span class="ft">Rótulo de alimento</span><span class="t2 pq" style="display:block">Tabela nutricional para cadastrar</span></span></button></Folha>; }
