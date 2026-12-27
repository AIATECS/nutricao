// Interpreta o texto lido de uma foto. O resultado é sempre um rascunho: a pessoa confere antes de salvar.
import { semAc, num } from '../lib/util.js';

// erros comuns do leitor: "(g)" vira "(9)", e o zero sozinho vira a letra O
const corrige = t => t.replace(/\(\s*[9gq]\s*\)/gi, '(g)').replace(/(^|\s)[oO](?=\s|$)/gm, '$10').replace(/[|]/g, ' ').replace(/(\d)\s*[,.]\s*(\d)/g, '$1,$2').replace(/(\d)[oO](?=\D|$)/g, '$10').replace(/\b[oO],(\d)/g, '0,$1').replace(/(\d),(\d{3})(?=\s*(kcal|kj|mg))/gi, '$1$2');
const numeros = s => (s.match(/\d+(?:,\d+)?/g) || []).map(num);

export function leRotulo(bruto) {
  const linhas = corrige(bruto).split(/\n+/).map(l => l.trim()).filter(Boolean), sem = linhas.map(semAc); const o = { achou: [], porcao: null, unidades: null, coluna100: false };
  const lp = sem.find(l => /porc/.test(l) && /\d+(,\d+)?\s*(g|ml)/.test(l) && !/porcoes por/.test(l)); if (lp) { const m = lp.match(/(\d+(?:,\d+)?)\s*(g|ml)\b/); if (m) { o.porcao = num(m[1]); o.un = m[2]; } const u = lp.match(/\(([^)]+)\)/); if (u) o.medida = u[1]; }
  const cab = sem.find(l => /\b100\s*(g|ml)\b/.test(l)); o.coluna100 = !!cab;
  if (cab && !o.porcao) { const m = cab.replace(/\b100\s*(g|ml)\b/, '').match(/(\d+(?:,\d+)?)\s*(g|ml)/); if (m) o.porcao = num(m[1]); }
  const CAMPOS = [['k', /valor energ|energetic|calorias|\bkcal\b/], ['c', /carboidrat/], ['p', /protein/], ['g', /gorduras? tota|lipid/], ['f', /fibra/], ['na', /sodio/]]; const v = {};
  CAMPOS.forEach(([k, re]) => {
    const i = sem.findIndex(l => re.test(l) && (k !== 'k' || numeros(l).length)); if (i < 0) return; let l = linhas[i]; if (k === 'k') { const m = [...l.matchAll(/(\d+(?:,\d+)?)\s*kcal/gi)].map(x => num(x[1])); if (m.length) { v[k] = m; return; } l = l.replace(/\(?\s*kcal\s*\)?/i, '').replace(/=?\s*\d+(?:,\d+)?\s*kj/gi, ''); }
    let ns = numeros(l.replace(/\(\s*(g|mg|kcal)\s*\)/gi, '').replace(/\d+(?:,\d+)?\s*%/g, '')); if (!ns.length && linhas[i + 1] && !CAMPOS.some(([, r]) => r.test(sem[i + 1]))) ns = numeros(linhas[i + 1].replace(/\d+\s*%/g, '')); if (ns.length) v[k] = ns;
  });
  const val = {}; for (const [k, ns] of Object.entries(v)) { if (o.coluna100) val[k] = ns[0]; else if (o.porcao) val[k] = ns[0] * 100 / o.porcao; else val[k] = ns[0]; o.achou.push(k); }
  o.por100 = Object.fromEntries(Object.entries(val).map(([k, x]) => [k, Math.round(x * 100) / 100])); o.base = o.coluna100 ? '100' : o.porcao ? 'porcao' : 'desconhecida'; return o;
}
const BIO = [['peso', /\bpeso\b(?! ideal| alvo)/, [25, 250]], ['smm', /musculo esquel\w*|massa muscular esquel\w*|skeletal muscle\w*|\bsmm\b|\bmme\b/, [8, 70]], ['mg', /massa (?:de )?gord\w*|gordura corporal \(kg\)|fat mass|massa gorda|body fat mass/, [2, 120]], ['pg', /(?:percentual|porcentagem|%) (?:de )?gord\w*|gordura corporal|body fat(?! mass)|\bpgc\b/, [3, 65]], ['agua', /agua corporal(?: total)?|total body water|body water|\bact\b/, [10, 90]], ['mlg', /massa (?:livre de gordura|magra)|fat free mass|\bmlg\b/, [15, 120]], ['imc', /\bimc\b|\bbmi\b/, [10, 60]], ['tmb', /\btmb\b|\bbmr\b|taxa metab\w*(?: basal)?|metabolismo basal|basal metab\w*/, [600, 3500]], ['visc', /gordura visceral|visceral fat|nivel de gordura visceral/, [1, 30]]];
export function leBio(bruto) {
  const t = semAc(corrige(bruto)).replace(/\s+/g, ' '); const o = { achou: [] };
  for (const [k, re, [a, b]] of BIO) { const g = new RegExp(re.source, 'g'); let m; while ((m = g.exec(t))) { const dep = t.slice(m.index + m[0].length, m.index + m[0].length + 48); const cands = [...dep.matchAll(/(\d{1,4}(?:,\d+)?)\s*(kg|%|kcal|l\b)?/g)].map(x => ({ v: num(x[1]), u: x[2] || '' })).filter(x => x.v >= a && x.v <= b && (k !== 'pg' || x.u !== 'kg') && (!['mg', 'smm', 'peso', 'agua', 'mlg'].includes(k) || x.u !== '%') && (k !== 'tmb' || x.v % 1 === 0)); if (cands.length) { o[k] = cands[0].v; o.achou.push(k); break; } } }
  const dt = t.match(/(\d{1,2})\s*(?:\/|de )\s*(\d{1,2}|jan\w*|fev\w*|mar\w*|abr\w*|mai\w*|jun\w*|jul\w*|ago\w*|set\w*|out\w*|nov\w*|dez\w*)(?:\s*(?:\/|de )\s*(\d{2,4}))?/); if (dt) { const M = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']; const me = /^\d/.test(dt[2]) ? +dt[2] : M.indexOf(dt[2].slice(0, 3)) + 1; const an = dt[3] ? (+dt[3] < 100 ? 2000 + +dt[3] : +dt[3]) : new Date().getFullYear(); if (me >= 1 && me <= 12 && +dt[1] <= 31) o.data = `${an}-${('0' + me).slice(-2)}-${('0' + dt[1]).slice(-2)}`; } const h = t.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/); if (h) o.hora = ('0' + h[1]).slice(-2) + ':' + h[2];
  if (/inbody/.test(t)) o.equip = 'inbody'; else if (/samsung|galaxy|composicao corporal/.test(t)) o.equip = 'samsung'; return o;
}
/* ---------- motor (carregado só quando usado; roda no aparelho) ---------- */
let motor = null;
export async function lerImagem(arquivo, aoAndar) {
  const base = new URL('../core/', document.baseURI).href; if (!globalThis.Tesseract) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = base + 'ocr/tesseract.min.js'; s.onload = ok; s.onerror = () => no(new Error('Não consegui carregar o leitor de imagens. Conecte à internet na primeira vez.')); document.head.append(s); });
  if (!motor) motor = await globalThis.Tesseract.createWorker('por', 1, { workerPath: base + 'ocr/worker.min.js', corePath: base + 'ocr/tesseract-core-simd-lstm.wasm.js', langPath: base + 'ocr', gzip: true, workerBlobURL: false, logger: m => aoAndar && m.status === 'recognizing text' && aoAndar(m.progress) });
  const cv = await prepara(arquivo); const { data } = await motor.recognize(cv); return data.text;
}
// amplia e aumenta o contraste; tela escura (print do Samsung Health) é invertida
async function prepara(arq) {
  const im = await createImageBitmap(arq); const esc = Math.min(3, Math.max(1, 1700 / im.width)) * (im.width > 2600 ? 2600 / im.width : 1); const cv = document.createElement('canvas'); cv.width = im.width * esc; cv.height = im.height * esc; const c = cv.getContext('2d', { willReadFrequently: true }); c.drawImage(im, 0, 0, cv.width, cv.height); const d = c.getImageData(0, 0, cv.width, cv.height), p = d.data; let s = 0; for (let i = 0; i < p.length; i += 40) s += p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11; const esc0 = s / (p.length / 40) < 110; for (let i = 0; i < p.length; i += 4) { let y = p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11; if (esc0) y = 255 - y; y = Math.max(0, Math.min(255, (y - 128) * 1.35 + 138)); p[i] = p[i + 1] = p[i + 2] = y; } c.putImageData(d, 0, 0); return cv;
}
