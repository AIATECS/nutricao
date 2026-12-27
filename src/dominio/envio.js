// Dados que viajam dentro do próprio link, depois do "#". Essa parte não é enviada ao servidor do site.
import { b64u, deB64u, comprime, expande } from '../lib/cripto.js';
const te = new TextEncoder(), td = new TextDecoder();
export const empacota = async o => b64u(await comprime(te.encode(JSON.stringify(o))));
export const desempacota = async t => JSON.parse(td.decode(await expande(deB64u(t))));
const limpa = r => ({ nome: r.nome, itens: (r.itens || []).map(({ id, ref, n, q, u, g, v, est, zero }) => ({ id, ref: ref && ref.startsWith('r_') ? null : ref, n, q, u, g, v, est, zero })), porcoes: r.porcoes, pesoPronto: r.pesoPronto, modo: r.modo, validade: r.validade });
export const linkReceita = async (r, pessoa) => new URL(`../${pessoa}/#receita=${await empacota(limpa(r))}`, location.href).href;
export function abreReceita(txt) { try { const o = JSON.parse(txt); return o.formato === 'nutricao-receita' ? o.receita : null; } catch { return null; } }
export const receitaDoLink = async t => { const r = await desempacota(t); if (!r || !Array.isArray(r.itens) || !r.nome) throw new Error('receita'); return r; };
