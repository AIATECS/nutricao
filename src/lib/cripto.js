// Criptografia do navegador (AES-GCM). Usada no backup com senha e na conversa com a ponte.
const te = new TextEncoder(), td = new TextDecoder();
export const b64u = b => { const u = new Uint8Array(b); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
export const deB64u = t => { const s = atob(String(t).replace(/-/g, '+').replace(/_/g, '/')); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
async function fluxo(b, C, tipo) { const s = new Blob([b]).stream().pipeThrough(new C(tipo)); return new Uint8Array(await new Response(s).arrayBuffer()); }
export const comprime = b => fluxo(b, CompressionStream, 'gzip');
export const expande = b => fluxo(b, DecompressionStream, 'gzip');
export async function chaveNova() { const raw = crypto.getRandomValues(new Uint8Array(32)); return { chave: raw, txt: b64u(raw) }; }
const aes = (raw, usos) => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, usos);
// caixa = 12 bytes de iv + texto cifrado de um gzip
export async function fechaCaixa(texto, raw) { const iv = crypto.getRandomValues(new Uint8Array(12)); const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aes(raw, ['encrypt']), await comprime(te.encode(texto)))); const o = new Uint8Array(12 + c.length); o.set(iv); o.set(c, 12); return o; }
export async function abreCaixa(b, raw) { const p = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, await aes(raw, ['decrypt']), b.slice(12)); return td.decode(await expande(new Uint8Array(p))); }
export async function chaveDeSenha(senha, sal, iter = 310000) { const k = await crypto.subtle.importKey('raw', te.encode(senha.normalize('NFC')), 'PBKDF2', false, ['deriveBits']); return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: iter }, k, 256)); }
