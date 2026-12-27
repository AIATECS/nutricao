// Cópia de segurança: um arquivo só, com senha opcional. Ao abrir em outro aparelho, junta em vez de substituir.
import { exportaDocs, mescla, getBlob, putBlob, todos, setCfg, cfg } from '../lib/db.js';
import { b64u, deB64u, fechaCaixa, abreCaixa, chaveDeSenha } from '../lib/cripto.js';
import { hoje } from '../lib/util.js';
import { VERSAO } from '../config.js';

const FORMATO = 'nutricao-backup';
const paraB64 = async b => b64u(await b.arrayBuffer());
export async function gera({ senha, fotos, pessoa }) {
  const docs = exportaDocs().filter(d => !(d.col === 'cfg' && ['ia', 'ponte', 'pacote'].includes(d.id))); const blobs = []; if (fotos) for (const f of todos('fotos')) { const b = await getBlob(f.id); if (b) blobs.push({ id: f.id, tipo: b.type, b64: await paraB64(b) }); }
  const corpo = JSON.stringify({ formato: FORMATO, v: 1, app: VERSAO, pessoa, em: Date.now(), docs, blobs }); let txt = corpo; if (senha) { const sal = crypto.getRandomValues(new Uint8Array(16)), it = 310000, k = await chaveDeSenha(senha, sal, it); txt = JSON.stringify({ formato: FORMATO, cifrado: true, pessoa, em: Date.now(), kdf: 'PBKDF2-SHA256', iter: it, sal: b64u(sal), caixa: b64u(await fechaCaixa(corpo, k)) }); }
  return { nome: `nutricao-${pessoa}-${hoje()}${senha ? '-com-senha' : ''}.json`, txt, n: docs.length, fotos: blobs.length };
}
export function espia(txt) { let o; try { o = JSON.parse(txt); } catch { throw new Error('Este arquivo não é um backup deste app.'); } if (!o || o.formato !== FORMATO) throw new Error(o && Array.isArray(o.sessions) ? 'Este é um backup do app de treino. Importe em Integrações.' : 'Este arquivo não é um backup deste app.'); return o; }
export async function restaura(txt, senha) {
  let o = espia(txt); if (o.cifrado) { if (!senha) throw new Error('Este backup tem senha.'); const k = await chaveDeSenha(senha, deB64u(o.sal), o.iter); let c; try { c = await abreCaixa(deB64u(o.caixa), k); } catch { throw new Error('Senha incorreta.'); } o = JSON.parse(c); }
  const r = await mescla(o.docs || []); for (const b of o.blobs || []) await putBlob(b.id, new Blob([deB64u(b.b64)], { type: b.tipo })); return { ...r, fotos: (o.blobs || []).length, pessoa: o.pessoa, em: o.em };
}
export const marcaBackup = () => setCfg('prefs', { ...cfg('prefs'), ultimoBackup: Date.now() });
/* ---------- receita para mandar ao outro app ---------- */
export const pacoteReceita = r => JSON.stringify({ formato: 'nutricao-receita', v: 1, receita: { nome: r.nome, itens: r.itens, porcoes: r.porcoes, pesoPronto: r.pesoPronto, modo: r.modo, cozinha: r.cozinha, validade: r.validade } });
export function abreReceita(txt) { try { const o = JSON.parse(txt); return o.formato === 'nutricao-receita' ? o.receita : null; } catch { return null; } }
/* ---------- planilha ---------- */
export function csvDias(linhas) { const c = ['data', 'refeicao', 'horario', 'status', 'alimento', 'gramas', 'kcal', 'proteina_g', 'carboidrato_g', 'gordura_g', 'fibra_g', 'estimado']; const q = v => /[;"\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : v; return '\uFEFF' + [c, ...linhas].map(l => l.map(q).join(';')).join('\r\n'); }
