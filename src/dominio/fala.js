// Entende o que a pessoa conta falando: "no jantar comi duas fatias de pizza", "não tomei a vitamina", "troquei o arroz por batata".
// Roda inteiro no aparelho, por regras. Devolve as mudanças para a pessoa conferir; nada vale antes de ela confirmar.
import { hoje, soma, diaSem, hhmm, minutos, deMin, semAc, uid, cap, clone } from '../lib/util.js';
import { get, todos, grava } from '../lib/db.js';
import { alimento, todosAlimentos, medidas, medidaPadrao, nutrientes, ehCru } from './alimentos.js';
import { COMUNS, APELIDOS, COSTUMA, valorComum } from './comuns.js';
import { dia, marca, mudaRef, mudaDia, novaRef, bebe, tipoDia } from './dias.js';
import { foraDoPlano, acerta } from './conta.js';
import { ajustaItem, copiaItens, itemLivre, semQtd, somaItens } from './nutri.js';

/* ---------- palavras ---------- */
const FORA = { paes: 'pao', paozinho: 'pao', paezinhos: 'pao', cafezinho: 'cafe', cafezinhos: 'cafe', batatinha: 'batata', batatinhas: 'batata', cervejinha: 'cerveja', cervejinhas: 'cerveja', franguinho: 'frango', arrozinho: 'arroz', feijaozinho: 'feijao', suquinho: 'suco', chopes: 'chope', churros: 'churros', bis: 'bis', gas: 'gas', nos: 'nos', tres: 'tres', dois: 'dois', seis: 'seis', mais: 'mais', depois: 'depois', nuggets: 'nugget' };
export function raiz(w) {
  if (FORA[w]) return FORA[w]; let r = w;
  if (w.length > 3 && /s$/.test(w)) r = /[oa]es$/.test(w) ? w.slice(0, -3) + 'ao' : /[aeou]is$/.test(w) ? w.slice(0, -2) + 'l' : /ns$/.test(w) ? w.slice(0, -2) + 'm' : /[rz]es$/.test(w) ? w.slice(0, -2) : w.slice(0, -1);
  return /[aiu]da$/.test(r) && r.length > 5 ? r.slice(0, -1) + 'o' : r;
}
const LIGA = new Set(['de', 'da', 'do', 'das', 'dos', 'd', 'com', 'e', 'a', 'o', 'as', 'os', 'ao', 'aos', 'em', 'no', 'na', 'sem', 'la']);
const NUMS = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, quinze: 15, vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90, cem: 100, cento: 100, duzentos: 200, duzentas: 200, trezentos: 300, trezentas: 300, quatrocentos: 400, quatrocentas: 400, quinhentos: 500, quinhentas: 500, meia: .5, meio: .5, metade: .5 };
// medida falada: [nome mostrado, gramas ou ml quando o alimento não tem essa medida, é volume]
const UNID = { fatia: ['fatia', 30], rodela: ['fatia', 15], pedaco: ['pedaço', 80], pedacinho: ['pedaço pequeno', 40], copo: ['copo', 200, 1], copinho: ['copo pequeno', 100, 1], xicara: ['xícara', 200, 1], concha: ['concha', 120], escumadeira: ['escumadeira', 85], pegador: ['pegador', 110], prato: ['prato', 350], pratinho: ['prato pequeno', 200], unidade: ['unidade', 0], lata: ['lata', 350, 1], latinha: ['lata', 350, 1], garrafa: ['garrafa', 600, 1], garrafinha: ['garrafa pequena', 500, 1], taca: ['taça', 150, 1], dose: ['dose', 50, 1], scoop: ['dose', 30], medidor: ['dose', 30], bola: ['bola', 60], punhado: ['punhado', 30], pote: ['pote', 170], potinho: ['pote pequeno', 100], barra: ['barra', 40], barrinha: ['barra', 22], quadradinho: ['quadradinho', 5], tablete: ['barra', 90], porcao: ['porção', 100], pacote: ['pacote', 80], pacotinho: ['pacote pequeno', 45], saquinho: ['pacote pequeno', 45], caixinha: ['caixinha', 200, 1], tigela: ['tigela', 300], cumbuca: ['tigela', 250], espeto: ['espeto', 100], file: ['filé', 100], bife: ['bife', 100], posta: ['posta', 120], gomo: ['gomo', 60], cacho: ['cacho', 150], folha: ['folha', 10], ramo: ['ramo', 60], colherada: ['colher de sopa', 15], peca: ['peça', 25], gole: ['gole', 30, 1] };
const COLHER = { sopa: ['colher de sopa', 15], cha: ['colher de chá', 5], sobremesa: ['colher de sobremesa', 10], cafe: ['colher de café', 2] };
// sem medida nenhuma: uma porção comum do tipo de alimento
const PORCAO = { fruta: 100, verdura: 50, prot: 100, queijo: 20, pao: 50, doce: 30, bebida: 200, lacteo: 200, acomp: 100, legum: 86, prato: 250, salgado: 80, noz: 25, gordura: 10, tempero: 10, embutido: 30, matinal: 30, whey: 30 };
const TAMANHO = new Set(['cheio', 'cheia', 'raso', 'rasa', 'grande', 'pequeno', 'pequena', 'medio', 'media', 'generoso', 'generosa', 'bem', 'inteiro', 'inteira'].flatMap(x => [x, x + 's']));
const COMO = new Set(['grelhado', 'assado', 'frito', 'cozido', 'refogado', 'mexido', 'light', 'integral', 'desnatado', 'semidesnatado', 'zero', 'diet', 'quente', 'gelado', 'caseiro', 'caseira', 'natural', 'fresco', 'fresca', 'puro', 'pura', 'preto', 'preta', 'branco', 'branca', 'ralado', 'picado', 'desfiado', 'moido', 'recheado', 'temperado', 'simples', 'congelado', 'empanado', 'milanesa', 'vegano', 'vegana', 'cremoso', 'cremosa', 'especial', 'misto', 'mista', 'completo', 'completa', 'artesanal']);
const NAO = new Set(['nao', 'nem', 'sem', 'menos', 'exceto', 'pulei', 'pulamos', 'esqueci', 'esquecemos', 'deixei', 'deixamos', 'faltou', 'tirei', 'cortei', 'faltei']);
const VERBO = new Set('comi comemos comer comeu comendo como tomei tomamos tomar tomou tomando bebi bebemos beber bebeu bebendo belisquei beliscamos beliscar experimentei provei pedi pedimos pedir fiz fizemos usei usamos coloquei colocamos colocar botei passei pus teve tinha tive tivemos acrescentei acrescentamos adicionei incluí inclui aumentei diminui reduzi troquei trocamos trocar substitui substituimos repeti repetimos exagerei exageramos devorei ataquei preparei comprei compramos ganhei dividi dividimos rolou pediu pediram fez fizeram colocou usou trouxe trouxeram peguei pegamos levei levamos assei assamos esquentei cozinhei cozinhamos preparou mudou mudei mudamos substituir fiquei ficamos ficou'.split(' '));
const VAZIA = new Set('eu nos gente hoje agora ja aqui la ali dai ai entao tipo assim ne bom olha oi ola depois antes que quando porque pq pra para pro por foi era sao foram e acho acabei acabou acabamos resolvi resolvemos decidi consegui conseguimos deu quis queria estava tava estou to fui fomos vou vamos ia iria dia vez vezes lugar inves mesmo mesma coisa coisas opcao alternativa so somente apenas tambem ate bem muito muita muitos muitas pouco pouca pouquinho quase resto tudo todo toda todos inteiro inteira normal normalmente igual sempre plano dieta cardapio refeicao comida hora horas manha tarde noite cedo casa trabalho minha meu nossa nosso dele dela ele ela rodrigo juliana ju mor amor extra alem mais uns umas uma um aquele aquela esse essa este esta isso nada lado sobremesa almoco jantar lanche ser ter vai tem ou se me mal ruim doente fome jejum aniversario festa natal reveillon churras agua devo posso pode qual como cade gostoso gostosa delicioso deliciosa'.split(' '));
const LOCAL = '(?:restaurante|shopping|festa|aniversario|churrascaria|pizzaria|padaria|lanchonete|hamburgueria|bar|boteco|hotel|trabalho|escritorio|servico|mcdonalds|mac donalds|mc donalds|mc|burger king|bk|outback|habibs|subway|praia|clube|rua|cinema|aeroporto|estrada|viagem|rodizio|quilo|kilo|buffet|ifood|delivery|loja|academia|faculdade|escola)';

const TOK = /(\d+:\d+|\d+(?:\.\d+)?|[\p{L}\d]+)|([,;.!?\n])/gu;
export function palavras(texto) {
  const t = String(texto || '').normalize('NFC').replace(/[’'`´]/g, '').replace(/½|\b1\/2\b/g, ' meia ').replace(/(\d)\s*,\s*(\d)/g, '$1.$2').replace(/(\d)(kg|gramas?|gr|g|ml|litros?|l|h|hs|hrs)\b/gi, '$1 $2')
    .replace(/-/g, ' ').replace(/\b(?:rap|wrap) ?(?:10|dez)\b|\brapidez\b/gi, 'Rap10').replace(/\b(?:u[eê]i|w[ae]y|whei|uai) protein\b/gi, 'whey protein').replace(/\b(?:u[eê]i|whei|wey)\b/gi, 'whey');
  const l = []; for (const m of t.matchAll(TOK)) l.push(m[2] ? { o: m[2], n: '|' } : { o: m[1], n: semAc(m[1]) }); return l;
}
const junta = l => l.map(t => t.n).join(' ');
const RX = {}; const rx = (s, g) => RX[s + (g || '')] || (RX[s + (g || '')] = new RegExp('(?<= )(?:' + s + ')(?= )', g || ''));
// acha o trecho na fala e devolve a posição em palavras
function onde(l, re, de = 0) { const s = ' ' + junta(l.slice(de)) + ' ', m = s.match(rx(re)); if (!m) return null; const i = de + s.slice(0, m.index).split(' ').filter(Boolean).length; return { i, j: i + m[0].split(' ').filter(Boolean).length, m }; }
const corta = (l, re) => { const p = onde(l, re); if (p) l.splice(p.i, p.j - p.i); return p; };
const tem = (l, re) => !!onde(l, re);

/* ---------- alimentos ---------- */
const raizes = t => semAc(t).replace(/[^a-z0-9]+/g, ' ').split(' ').filter(x => x && !LIGA.has(x)).map(raiz);
let IDX = null;
function indice() {
  if (IDX) return IDX; const nomes = new Map(); COMUNS.forEach(c => c.a.forEach(a => nomes.set(raizes(a).join(' '), { c }))); Object.entries(APELIDOS).forEach(([k, ref]) => nomes.set(raizes(k.replace(/_/g, ' ')).join(' '), { ref }));
  const base = todosAlimentos().filter(f => !String(f.i).startsWith('c_')).map(f => ({ f, r: raizes(f.n) })); IDX = { nomes, base }; return IDX;
}
const meus = () => [...todos('receitas').filter(r => (r.itens || []).length).map(r => ({ ref: 'r_' + r.id, r: raizes(r.nome) })), ...todos('alimentos').map(c => ({ ref: c.id, r: raizes(c.n) }))];
const contem = (a, b) => b.every(x => a.includes(x));
// p: raízes faladas. Devolve { c: comida comum } ou { ref }, ou null quando não há segurança
function acha(p) {
  if (!p.length) return null; const { nomes, base } = indice(), k = p.join(' '); const m = meus().find(x => x.r[0] === p[0] && contem(x.r, p)); if (m) return { ref: m.ref }; if (nomes.has(k)) return nomes.get(k);
  let bom = null, pts = 0; for (const { f, r } of base) { if (!contem(r, p) || (p.length < 2 && r[0] !== p[0])) continue; const s = 30 + (r[0] === p[0] ? 20 : 0) + (r.length === p.length ? 12 : 0) - (r.length - p.length) * 2 + (f.r || 0) / 8 + ((f.u || []).length ? 5 : 0) - (ehCru(f) ? 25 : 0) - (/\bem pó\b/i.test(f.n) ? 10 : 0); if (s > pts) { pts = s; bom = f; } } return bom ? { ref: bom.i } : null;
}
// medida falada para um alimento da base: usa a que o alimento já tem; senão, a média da medida
function gramas(ref, un) {
  const f = alimento(ref), ms = medidas(ref); if (!un) { const m = medidaPadrao(ref); return m.n !== 'g' && m.n !== 'ml' ? { u: m.n, g: m.g } : f.gt === 'bebida' ? { u: 'copo', g: 200 * (f.d || 1) } : { u: 'porção', g: PORCAO[f.gt] || 100, chute: true }; }
  if (un.g) return { u: 'g', g: un.g }; if (un.ml) return { u: f.d || f.gt === 'bebida' || f.gt === 'lacteo' ? 'ml' : 'g', g: un.ml * (f.d || 1), mil: un.ml };
  const p = raizes(un.n), m = ms.find(x => { const r = raizes(x.n); return r[0] === p[0] && (p[0] !== 'colher' || r[1] === p[1]); }); if (m) return { u: m.n, g: m.g }; if (un.n === 'unidade') return gramas(ref, null);
  return { u: un.n, g: un.v * (un.vol ? f.d || 1 : 1), chute: true };
}
// como a pessoa costuma comer este alimento, segundo o plano dela
const costume = ref => { for (const p of todos('planos')) for (const m of p.refeicoes || []) for (const l of [m.itens || [], ...(m.alts || []).map(a => a.itens || [])]) { const i = l.find(x => x.ref === ref && x.g > 0); if (i) return i; } return null; };
const fazItem = (o) => ({ id: uid(), ref: null, ...o });
function montaComida(a, { q, un, nome }) {
  let duvida = q == null; const falado = raizes(nome);
  if (a.c) {
    const c = a.c.n === 'Salgadinho de pacote' && q >= 2 && !un ? COMUNS.find(x => x.n === 'Salgadinho de festa') : a.c; let g = c.g, u = c.un, n = q == null ? (un ? 1 : COSTUMA[c.n] || 1) : q;
    if (un && (un.g || un.ml)) { u = un.g ? 'g' : 'ml'; n *= un.g || un.ml; g = 1; } else if (un && un.n !== 'unidade' && raizes(un.n)[0] !== raizes(c.un)[0]) { u = un.n; g = un.n === 'garrafa' && c.un === 'taça' ? 750 : un.v || c.g; }
    if (/^Pizza/.test(c.n) && !un) { const toda = /inteir|toda/.test(nome) || (q > 1 && /pizzas/.test(nome)); n = toda ? 8 * n : q === .5 ? 4 : q == null || q === 1 ? 2 : q; duvida = !toda && q !== .5; }
    return { item: fazItem({ n: raizes(c.n).join(' ') === falado.join(' ') || !falado.length ? c.n : cap(nome), q: n, u, g: n * g, v: valorComum(c), est: true }), duvida, gt: c.gt };
  }
  const f = alimento(a.ref), meu = costume(a.ref), certo = contem(raizes(f.n), falado), nm = meu && contem(raizes(meu.n), falado) ? meu.n : certo || !nome ? f.n : cap(nome), base = { ref: f.i, n: nm, v: nutrientes(f) };
  const ov = f.i === 't484' && nome.match(/de (\S+) ovos?/), no = ov && (NUMS[semAc(ov[1])] || +ov[1]); if (no > 0) return { item: fazItem({ ...base, n: cap(nome), q: q || 1, u: 'unidade', g: 60 * no * (q || 1), est: true }), duvida: false, gt: f.gt };
  if (q == null && f.i === 't78') return { item: fazItem({ ...base, n: 'Salada', q: 0, u: 'g', g: 0, av: true }), duvida: false, gt: f.gt };
  if (q == null && !un && meu) return { item: fazItem({ ...base, q: meu.q, u: meu.u, g: meu.g, ...(f.est || !certo ? { est: true } : {}) }), duvida: true, gt: f.gt };
  const m = gramas(a.ref, un), comum = PORCAO[f.gt] || 100; let n = q == null ? (!un && m.g < comum * .5 ? Math.max(1, Math.round(comum / m.g)) : 1) : q; if (!un && q >= 20 && m.g > 3) { m.u = f.d ? 'ml' : 'g'; m.g = f.d || 1; m.chute = false; }
  const qt = un && (un.g || un.ml) ? (m.u === 'ml' ? n * m.mil : n * m.g) : n;
  return { item: fazItem({ ...base, q: qt, u: m.u, g: n * m.g, ...(f.est || m.chute || !certo ? { est: true } : {}) }), duvida: duvida || (!!m.chute && !un), gt: f.gt };
}

/* ---------- quantidade e lista de comidas ---------- */
function leQtd(l, i) {
  let j = i, q = null, un = null, pouco = false; const n = k => (l[k] || {}).n; if (n(j) === 'um' && /^(pouco|pouquinho|bocado)$/.test(n(j + 1) || '')) return { j: n(j + 2) === 'de' ? j + 3 : j + 2, q: null, un: null, pouco: true };
  if (/^(uns|umas|cerca|quase|aproximadamente)$/.test(n(j) || '')) { pouco = false; j++; if (n(j) === 'de') j++; }
  if (/^\d+(\.\d+)?$/.test(n(j) || '')) q = +l[j++].n; else if (NUMS[n(j)] != null) { q = NUMS[l[j++].n]; while (n(j) === 'e' && NUMS[n(j + 1)] >= 1 && q >= 20 && NUMS[n(j + 1)] < q) { q += NUMS[n(j + 1)]; j += 2; } }
  if (q != null && n(j) === 'duzia') { q *= 12; j++; } if (q != null && n(j) === 'e' && /^mei[ao]$/.test(n(j + 1) || '')) { q += .5; j += 2; }
  if (q === .5 && /^d[eoa]$/.test(n(j) || '')) { j++; if (/^uma?$/.test(n(j) || '')) j++; }
  const k = j; while (TAMANHO.has(n(j))) j++; const r = n(j) && raiz(n(j));
  if (/^(g|gr|grama)$/.test(r || '')) { un = { n: 'g', g: 1 }; j++; } else if (/^(kg|quilo|kilo)$/.test(r || '')) { un = { n: 'g', g: 1000 }; j++; } else if (/^(ml|mililitro)$/.test(r || '')) { un = { n: 'ml', ml: 1 }; j++; } else if (/^(l|litro)$/.test(r || '')) { un = { n: 'ml', ml: 1000 }; j++; }
  else if (r === 'colher' || r === 'colherzinha') { j++; const c = n(j) === 'de' && COLHER[n(j + 1)]; if (c) j += 2; const x = c || COLHER.sopa; un = { n: x[0], v: x[1] }; } else if (r === 'long' && n(j + 1) === 'neck') { un = { n: 'long neck', v: 330, vol: 1 }; j += 2; } else if (r && UNID[r]) { const x = UNID[r]; un = { n: x[0], v: x[1], vol: x[2] }; j++; } else j = k;
  if (un) { while (TAMANHO.has(n(j))) j++; if (q != null && n(j) === 'e' && /^mei[ao]$/.test(n(j + 1) || '')) { q += .5; j += 2; } if (/^d[eoa]s?$/.test(n(j) || '')) j++; } else if (q != null && j > i && n(j) === 'de') j++;
  return { j, q, un, k, pouco };
}
const parou = n => !n || n === '|' || n === 'e' || n === 'mais';
// trecho mais comprido, a partir de i, que é um alimento conhecido
function trecho(l, i, soNome) {
  for (let j = Math.min(l.length, i + 6); j > i; j--) { const t = l.slice(i, j); if (t.some((x, k) => x.n === '|' || (k && (NUMS[x.n] >= 1 || /^\d/.test(x.n)))) || LIGA.has(t[0].n) || LIGA.has(t[t.length - 1].n)) continue; const p = t.filter(x => !LIGA.has(x.n) && !TAMANHO.has(x.n)).map(x => raiz(x.n)); if (!p.length || p.length > 4 || p.some(x => VERBO.has(x))) continue; if (soNome && !indice().nomes.has(p.join(' '))) continue; if (p.length === 1 && VAZIA.has(p[0])) continue; const a = acha(p); if (a) return { a, j, p, nome: t.map(x => x.o).join(' ').toLowerCase() }; } return null;
}
const ehPlano = (it, p) => { const r = raizes(it.n); return contem(r, p) && (r[0] === p[0] || (/^(peito|file|coxa|sobrecoxa|bife|posta)$/.test(r[0]) && r[1] === p[0]) || p.length > 1); };
// itens: alimentos do plano daquela refeição, que têm preferência ("arroz" é o arroz dela)
function comidas(l, plano = [], soltas = true) {
  const out = []; let viu = soltas, i = 0, neg = false, negEm = -1, extra = false; const novo = o => { out.push({ neg, extra, ...o }); extra = false; };
  while (i < l.length) {
    const n = l[i].n;
    if (n === '|') { const v = (l[i + 1] || {}).n; if (neg && (out.some(o => o.em > negEm) || (l[i].m && (VERBO.has(v) || ['so', 'que', 'foi', 'era', '|'].includes(v))))) neg = false; i++; continue; } if (NAO.has(n)) { neg = true; negEm = i; i++; continue; } if (n === 'mas' || n === 'porem') { neg = false; i++; continue; }
    if (neg && (n === 'com' || n === 'so' || VERBO.has(n)) && out.some(o => o.em > negEm)) { neg = false; if (n === 'com') { i++; continue; } } if (VERBO.has(n)) { viu = true; i++; continue; }
    if (n === 'a' && (l[i + 1] || {}).n === 'mais') { if (out.length) out[out.length - 1].extra = true; i += 2; continue; }
    const q = leQtd(l, i), z = q.k != null && q.k < q.j ? trecho(l, q.k, true) : null; let c = z && z.j >= q.j ? z : null, un = c ? null : q.un; const at = c ? q.k : q.j; const fam = at > i || c;
    if (!c && at < l.length) {
      // primeiro o que está no plano, depois a base
      for (let j = Math.min(l.length, at + 4); j > at && !c; j--) { const t = l.slice(at, j); if (t.some(x => x.n === '|' || VERBO.has(x.n)) || LIGA.has(t[0].n) || LIGA.has(t[t.length - 1].n)) continue; const p = t.filter(x => !LIGA.has(x.n)).map(x => raiz(x.n)); if (p.length === 1 && VAZIA.has(p[0])) continue; const it = p.length && plano.find(x => ehPlano(x, p)); if (it) c = { it, j, p, nome: t.map(x => x.o).join(' ').toLowerCase() }; }
      const b = trecho(l, at); if (b && (!c || b.j > c.j)) { const it = plano.find(x => x.ref && b.a.ref === x.ref && b.p.length > 1); c = it ? { ...b, it } : b; }
    }
    if (c) {
      let j = c.j, nome = c.nome, resto = false; const n2 = k => (l[k] || {}).n;
      // "bolo de cenoura", "macarrão ao sugo", "frango grelhado": o complemento faz parte do nome
      while (n2(j) && (COMO.has(raiz(n2(j))) || (/^(de|da|do|ao|a)$/.test(n2(j)) && n2(j + 1) && !parou(n2(j + 1)) && !VAZIA.has(n2(j + 1)) && !VERBO.has(n2(j + 1)) && NUMS[n2(j + 1)] == null && !/^\d/.test(n2(j + 1)) && !NAO.has(n2(j + 1))))) { const p = COMO.has(raiz(n2(j))) ? 1 : 2; nome += ' ' + l.slice(j, j + p).map(x => x.o).join(' ').toLowerCase(); j += p; resto = true; }
      if (n2(j) === 'com' && /^(cobertura|recheio|calda|granulado|gelo|borda|gelado)$/.test(n2(j + 1) || '')) { const p = /^d[eao]$/.test(n2(j + 2) || '') && n2(j + 3) ? 4 : 2; nome += ' ' + l.slice(j, j + p).map(x => x.o).join(' ').toLowerCase(); j += p; resto = true; }
      while (n2(j) && !parou(n2(j)) && !LIGA.has(n2(j)) && !VAZIA.has(n2(j)) && !VERBO.has(n2(j)) && !NAO.has(n2(j)) && !TAMANHO.has(n2(j)) && NUMS[n2(j)] == null && !/^\d/.test(n2(j)) && !UNID[raiz(n2(j))] && !trecho(l, j) && !plano.some(x => ehPlano(x, [raiz(n2(j))]))) { nome += ' ' + l[j].o.toLowerCase(); j++; resto = true; }
      if (resto && c.it && !contem(raizes(c.it.n), raizes(nome))) c.it = null; if (!c.it && !c.a) c.a = acha(c.p); if (resto && !c.it) { const m = acha(raizes(nome)); if (m) c.a = m; }
      // quantidade depois do nome: "pizza, duas fatias"
      let { q: qt } = q; if (n2(j) === 'de') { const d = leQtd(l, j + 1); if (d.q != null && d.un && (d.un.g || d.un.ml)) { qt = (qt || 1) * d.q; un = d.un; j = d.j; } else if (d.q != null && !d.un && n2(d.j) && !parou(n2(d.j))) { nome += ' ' + l.slice(j, d.j + 1).map(x => x.o).join(' ').toLowerCase(); j = d.j + 1; } }
      if (qt == null && !q.pouco) { const y = n2(j) === '|' ? j + 1 : j, d = leQtd(l, y); if (d.q != null && d.un && (d.j >= l.length || parou(n2(d.j)) || !trecho(l, d.j)) && !(d.k != null && trecho(l, d.k, true))) { qt = d.q; un = d.un; j = d.j; } }
      if (c.it || c.a) { novo({ em: i, it: c.it || null, a: c.a || null, p: c.p, nome, q: qt, un, pouco: q.pouco }); i = j; continue; }
    }
    // medida solta, sem alimento: "comi 2 fatias"
    if (fam && at > i && (at >= l.length || parou((l[at] || {}).n)) && out.length && q.q != null && out[out.length - 1].q == null) { Object.assign(out[out.length - 1], { q: q.q, un: q.un }); i = at; continue; }
    const w = l[at] && l[at].n; if (!w || LIGA.has(w) || VAZIA.has(w) || TAMANHO.has(w) || w === '|' || COMO.has(raiz(w)) || /^\d/.test(w)) { if (w === 'mais' && out.length === 0) extra = true; i = Math.max(i + 1, at); continue; }
    // palavra que não conheço: vira uma descrição, para a pessoa dizer o tamanho
    let j = at; while (j < l.length && !parou(l[j].n) && !VERBO.has(l[j].n) && !NAO.has(l[j].n) && NUMS[l[j].n] == null && !(j > at && !LIGA.has(l[j].n) && !LIGA.has(l[j - 1].n) && trecho(l, j))) j++; const t = l.slice(at, j); while (t.length && (LIGA.has(t[t.length - 1].n) || VAZIA.has(t[t.length - 1].n))) t.pop(); const nome = t.map(x => x.o).join(' ').toLowerCase(); if (nome.length > 2 && viu) novo({ em: i, desc: nome, q: q.q, un: q.un }); i = Math.max(j, at + 1);
  }
  return out;
}

/* ---------- refeições ---------- */
const QUAL = { cafe: [/cafe da manha|desjejum/, 330, 600, 'Café da manhã', '07:00'], almoco: [/almoco/, 660, 870, 'Almoço', '12:30'], lanche: [/lanche(?! da manha)|cafe da tarde/, 900, 1080, 'Lanche da tarde', '16:00'], pre: [/pre treino/, 0, 0, 'Pré-treino', '18:00'], pos: [/pos treino/, 0, 0, 'Pós-treino', '20:00'], jantar: [/jantar|janta/, 1110, 1350, 'Jantar', '20:00'], ceia: [/^ceia/, 0, 0, 'Ceia', '22:00'], vit: [/vitamina|noturn|ceia/, 1290, 1439, 'Ceia', '22:00'], manha: [/lanche da manha|colacao/, 570, 690, 'Lanche da manhã', '10:00'] };
const semHifen = t => semAc(t).replace(/[^a-z0-9]+/g, ' ').trim();
function refDe(k, refs) { const q = QUAL[k]; const r = refs.find(x => q[0].test(semHifen(x.nome))); if (r) return r; return q[2] ? refs.find(x => x.dePlano && minutos(x.hora) >= q[1] && minutos(x.hora) <= q[2] && !Object.entries(QUAL).some(([o, y]) => o !== k && y[0].test(semHifen(x.nome)))) || null : null; }
const ART = '(?:(?:n[oa]|d[oa]|ao?|o|a|meu|minha|nosso|nossa|pr[oa]|pel[oa]|ess[ea]|est[ea]|hoje a?|como) )?';
const NEXO = '(?! (?:natural|do mc|do mcdonalds|do burger|de|com)(?= ))', NOITE = [1080, 1439], TARDE = [840, 1110], MANHA = [240, 690];
const MENCAO = [
  ['cafe', ART + 'cafe (?:da|de) manha(?: cedo)?|desjejum|(?:n[oa]|d[oa]|ao|meu|nosso|pro) cafe(?! (?:da tarde|com leite|preto|expresso|gelado)(?= ))'], ['cafe', '(?:de|pela) manha(?: cedo)?|hoje cedo', MANHA],
  ['manha', ART + 'lanche da manha|no meio da manha'], ['lanche', ART + '(?:lanche|cafe) d[ae] tarde|(?:no|o|do|ao|meu|nosso|pelo|pro|pulei|pulamos|esse) lanche' + NEXO + '|(?<=(?:teve|houve|fiz|fizemos) )lanche' + NEXO + '|lanch(?:ei|amos|ar|ando)'], ['lanche', '(?:a|de) tarde', TARDE],
  ['almoco', ART + 'almoc(?:o|ei|amos|ou|ar|ando)'], ['jantar', ART + 'jant(?:ar|a|ei|amos|ou|ando)'], ['jantar', '(?:a|de) noite', NOITE],
  ['pre', ART + 'pre treino|antes (?:do treino|de treinar|da academia|de ir (?:treinar|pra academia|para a academia))'], ['pos', ART + 'pos treino|depois (?:do treino|de treinar|da academia)'],
  ['ceia', ART + 'ceia(?: d[eo] (?:natal|ano novo|reveillon))?'], ['vit', 'antes de dormir|(?:a|da|na|minha|nossa) vitamina(?! (?:de|c|d|b12)(?= ))(?: da noite| de noite| noturna)?|(?:pulei|tomei|tomar) vitamina(?! (?:de|c|d|b12|com)(?= ))|vitamina (?:da noite|noturna)']
];
const NOMEREF = '(cafe da manha|cafe|almoco|almocar|lanche da tarde|lanche|lanchar|jantar|janta|vitamina)', CH = t => /cafe/.test(t) ? 'cafe' : /almo/.test(t) ? 'almoco' : /lanch/.test(t) ? 'lanche' : /jant/.test(t) ? 'jantar' : 'vit';
function acheMencoes(l, refs) {
  const o = [], livre = (i, j) => !o.some(m => i < m.j && j > m.i); const poe = (re, f) => { let de = 0, p; while ((p = onde(l, re, de))) { if (livre(p.i, p.j)) o.push({ i: p.i, j: p.j, ...f(p.m) }); de = p.j; } }; const horaDe = k => { const r = refDe(k, refs); return minutos(r ? r.hora : QUAL[k][4]); };
  poe('(?:a )?(?:mesma coisa|mesma comida|o mesmo|igual)(?: d[oa]| ao?| que (?:comi )?n[oa])? ' + NOMEREF, m => ({ copia: CH(m[1]) }));
  poe('entre (?:o |a )?' + NOMEREF + ' e (?:o |a )?' + NOMEREF, m => ({ extra: true, hora: deMin((horaDe(CH(m[1])) + horaDe(CH(m[2]))) / 2) }));
  poe('(?:logo )?(depois|apos|antes|alem)(?: d[oae])?(?: [oa])? ' + NOMEREF, m => ({ extra: true, hora: m[1] === 'alem' ? null : deMin(Math.max(0, Math.min(1439, horaDe(CH(m[2])) + (m[1] === 'antes' ? -45 : 60)))) }));
  refs.forEach(r => { const n = semHifen(r.nome); if (n.length > 3 && !Object.values(QUAL).some(q => q[0].test(n))) poe(ART + n, () => ({ ref: r })); });
  MENCAO.forEach(([k, re, periodo]) => { if (k !== 'vit' || refs.some(r => QUAL.vit[0].test(semHifen(r.nome)))) poe(re, m => ({ k, periodo, verbo: /(ei|amos|ou|ando)$/.test(m[0]), dito: k === 'ceia' ? m[0].replace(/^(?:n[oa]|d[oa]|a|minha|nossa|ess[ea]) /, '') : null })); });
  return o.sort((a, b) => a.i - b.i);
}

// refeição citada em uma pergunta: "opções para o jantar"
const SOLTA = [['cafe', 'cafe'], ['almoco', 'almoc(?:o|ar)'], ['lanche', 'lanch(?:e|ar)'], ['jantar', 'jantar|janta'], ['pre', 'treino|treinar|academia'], ['vit', 'vitamina|ceia|dormir']];
const citada = (l, refs) => { const m = acheMencoes(l, refs).find(x => x.ref || x.k), k = m ? null : SOLTA.find(([, re]) => tem(l, re)); return m ? m.ref || refDe(m.k, refs) : k ? refDe(k[0], refs) : null; };
export const refCitada = (texto, d = hoje()) => citada(palavras(texto), dia(d).refs);

/* ---------- frases ---------- */
const VOLTA = new Set('nao nem eu nos gente no na o a os as do da ao so ja e hoje tambem pulei pulamos esqueci esquecemos de deixei deixamos tomar comer tomei fiz faltou quando'.split(' '));
// separa a fala em pedaços, cada um com no máximo uma refeição citada
function pedacos(l, ms) {
  const ini = ms.map(m => { let i = m.i; while (i > 0 && VOLTA.has(l[i - 1].n) && !ms.some(x => x !== m && i - 1 < x.j && i - 1 >= x.i)) i--; return i; }); const corte = new Set([0]), gatilho = k => k < l.length && (VERBO.has(l[k].n) || NAO.has(l[k].n) || ini.includes(k) || ms.some(m => m.i === k) || ['depois', 'tambem', 'ai', 'so'].includes(l[k].n));
  l.forEach((t, k) => { if (t.n === '|' || ['mas', 'porem', 'dai', 'entao'].includes(t.n)) corte.add(k); else if (t.n === 'nem' || (t.n === 'e' && gatilho(k + 1))) corte.add(k); });
  // duas refeições no mesmo pedaço: a refeição vem antes ("no almoço comi…") ou depois ("comi… no almoço") da comida
  const b = [...corte].sort((x, y) => x - y); b.forEach((a, q) => { const fim = b[q + 1] == null ? l.length : b[q + 1], d = ms.map((m, k) => ({ m, k })).filter(({ m }) => m.i >= a && m.i < fim); if (d.length < 2) return; const antes = l.slice(a, d[0].m.i).some(t => t.n !== '|' && !VOLTA.has(t.n) && !VERBO.has(t.n) && !VAZIA.has(t.n) && !LIGA.has(t.n)); d.slice(1).forEach((x, y) => corte.add(antes ? d[y].m.j : Math.max(ini[x.k], d[y].m.j))); });
  const c = [...corte].sort((x, y) => x - y); return c.map((a, q) => { const fim = c[q + 1] == null ? l.length : c[q + 1]; return { a, fim, m: ms.find(x => x.i >= a && x.i < fim) || null }; }).filter(p => p.fim > p.a);
}
const conteudo = l => l.some(t => t.n !== '|' && !VOLTA.has(t.n) && !VAZIA.has(t.n) && !LIGA.has(t.n) && !NAO.has(t.n) && !VERBO.has(t.n));

// pedido de sugestão, e não de registro: "me dá outra opção pro jantar", "o que posso comer no almoço?"
const COMEU = '(?:comi|comemos|tomei|tomamos|jantei|jantamos|almocei|almocamos|lanchei|bebi|fiz|fizemos|escolhi|escolhemos|usei|peguei)';
function pedeOpcoes(l, { d = hoje(), ref = null } = {}) {
  if (tem(l, COMEU) || !(tem(l, 'opcao|opcoes|sugestao|sugestoes|sugere|sugira|sugerir|ideias?') || tem(l, '(?:o )?que (?:mais |eu |a gente |mais eu )?(?:posso|podemos|pode|da|daria|da para|da pra) (?:para |pra )?(?:comer|jantar|almocar|lanchar|tomar|fazer)') || (tem(l, '(?:quero|queria|queremos|vamos|vou|da para|da pra) (?:variar|mudar|trocar)') && !tem(l, 'por|pel[oa]s?')))) return null;
  if (tem(l, 'amanha(?! cedo)') && !tem(l, 'de amanha')) d = soma(hoje(), 1); const r = citada(l, dia(d).refs); return [{ id: uid(), d, tipo: 'opcoes', ref: r ? r.id : ref }];
}
const DATA = { hoje: 0, ontem: -1, anteontem: -2 };
// devolve [{ d, tipo, ... }]. "ontem jantei pizza e hoje não almocei": cada parte vale para o seu dia
export function entende(texto, op = {}) {
  const l = palavras(texto), partes = [], ped = pedeOpcoes(l, op); if (ped) return ped; let ini = 0, at = null; l.forEach((t, k) => { const v = DATA[t.n]; if (v === undefined) return; if (at != null && v !== at) { const c = ['e', 'mas'].includes((l[k - 1] || {}).n) ? k - 1 : k; partes.push(l.slice(ini, c)); ini = c; } at = v; }); partes.push(l.slice(ini));
  return partes.flatMap(p => umDia(p, op));
}
function umDia(l, { d = hoje(), ref = null, agora = hhmm() } = {}) {
  const acoes = [];
  // dia citado
  if (corta(l, 'anteontem|antes de ontem')) d = soma(hoje(), -2); else if (corta(l, 'ontem')) d = soma(hoje(), -1); else { const DS = '(domingo|segunda|terca|quarta|quinta|sexta|sabado)', w = onde(l, '(?:n[oa]|ness[ea]|ultim[oa]|n[oa] ultim[oa]) ' + DS + '(?: feira)?(?: passad[oa])?') || onde(l, DS + ' (?:feira|passad[oa])') || (l[0] && /^(domingo|segunda|terca|quarta|quinta|sexta|sabado)$/.test(l[0].n) ? onde(l, DS) : null); if (w) { const x = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'].indexOf(w.m[1]); d = soma(hoje(), -((diaSem(hoje()) - x + 7) % 7 || 7)); l.splice(w.i, w.j - w.i); } }
  const eh = d === hoje(), a = dia(d), refs = a.refs;
  // recados sobre o dia inteiro
  if (corta(l, '(?:hoje )?(?:eu |a gente )?(?:nao (?:segui|seguimos|fiz|fizemos|vou seguir)|sai|saimos|saiu|fugi|fugimos|furei|furamos|larguei|chutei)(?: d[oa]| com)?(?: [oa])?(?: minha| nossa| meu| nosso)? (?:dieta|plano|cardapio|balde)|dia (?:livre|do lixo|de folga da dieta)|(?:comi|comemos) (?:de )?tudo(?: errado)?|(?:comi|comemos) fora o dia (?:todo|inteiro)|passei o dia (?:todo |inteiro )?fora|(?:hoje )?(?:eu |a gente )?nao (?:comi|comemos) (?:nada|direito)(?: hoje| direito)?(?: o dia (?:todo|inteiro))?(?= \\|| $)')) acoes.push({ id: uid(), tipo: 'fora' });
  if (corta(l, '(?:hoje )?(?:eu |a gente )?(?:nao (?:treinei|treinamos|vou treinar|vamos treinar|fui treinar|fomos treinar|deu (?:para|pra) treinar|teve treino|fui (?:na|a|pra|para a) academia|fomos (?:na|a|pra|para a) academia)|faltei (?:n?o|ao) treino|sem treino|descansei do treino)')) acoes.push({ id: uid(), tipo: 'dia', para: 'descanso' }); else if (corta(l, '(?:treinei|treinamos|fui treinar|fomos treinar|fui (?:na|a|pra|para a) academia|fomos (?:na|a|pra|para a) academia)') && tipoDia(d) !== 'treino') acoes.push({ id: uid(), tipo: 'dia', para: 'treino' });
  if (corta(l, '(?:segui|seguimos|comi|comemos|fiz|fizemos|foi|deu|ta|esta) tudo(?: (?:certo|certinho|direitinho|normal|igual|como no plano|do plano|conforme o plano))|segui(?:mos)?(?: [oa])?(?: minha| nossa)? (?:dieta|plano)(?: (?:certinho|direitinho|normal))?|(?:comi|comemos|fiz|fizemos) (?:igual|conforme|como)(?: ao?| no| esta no)? (?:plano|dieta)|(?:nao mudou nada|nada mudou|tudo (?:certo|certinho|normal|igual))')) acoes.push({ id: uid(), tipo: 'certo' });
  for (let w; (w = onde(l, '(\\d+(?:\\.\\d+)?|uma?|dois|duas|tres|quatro|cinco|meio|meia)(?: (e) (?:meio|meia))? (litros?|l|ml|copos?|garrafas?|garrafinhas?|copoes)(?: (?:grandes?|cheios?))?(?: (e) mei[ao])? de agua(?! de coco| tonica)(?: com gas| gelada)?'));) { const n = (NUMS[w.m[1]] ?? +w.m[1]) + (w.m[2] || w.m[4] ? .5 : 0), u = w.m[3]; acoes.push({ id: uid(), tipo: 'agua', ml: Math.round(n * (/^l/.test(u) ? 1000 : u === 'ml' ? 1 : /^copo/.test(u) ? 250 : 500)) }); let i = w.i; while (i > 0 && (VERBO.has(l[i - 1].n) || VAZIA.has(l[i - 1].n))) i--; l.splice(i, w.j - i); }
  // horário falado: "almocei às 2 da tarde"
  let hora = null; const h = onde(l, '(?:as|a|la pelas|por volta das|umas) (\\d{1,2}(?::\\d\\d)?|uma|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|onze)(?: (?:horas?|h|hs|hrs))?(?: e (meia|\\d\\d))?(?: (?:horas?|h))?(?: da (manha|tarde|noite))?(?= \\|| $| e | comi| tomei| jantei)') || onde(l, '(?:as|a|la pelas|por volta das|umas) (\\d{1,2}(?::\\d\\d)?|uma|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|onze)(?: (?:horas?|h|hs|hrs))(?: e (meia|\\d\\d))?(?: da (manha|tarde|noite))?|(?:as|a|la pelas|por volta das|umas) (\\d{1,2}(?::\\d\\d)?|uma|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|onze)(?: e (meia|\\d\\d))? da (manha|tarde|noite)');
  if (h) { const c = h.m[1] || h.m[4], me = h.m[2] || h.m[5], per = h.m[3] || h.m[6]; let [x, y] = String(NUMS[c] ?? c).split(':').map(Number); y = me === 'meia' ? 30 : me ? +me : y || 0; if (x <= 23 && y < 60) { if (x < 12 && (per === 'tarde' || per === 'noite' || (!per && x < 7))) x += 12; hora = deMin(x * 60 + y); l.splice(h.i, h.j - h.i); } }
  const futuro = tem(l, '(?:vou|vamos|pretendo|quero|penso em|to pensando em)') && eh; if (futuro) corta(l, '(?:vou|vamos|pretendo|quero|penso em|to pensando em)');
  const ms = acheMencoes(l, refs), ps = pedacos(l, ms), gs = []; let solto = [];
  let copia = null; ps.forEach(p => { const t = l.slice(p.a, p.fim); if (p.m && p.m.copia) { if (gs.length) gs[gs.length - 1].copia = p.m.copia; else copia = p.m.copia; return; } if (p.m) { const g = { m: p.m, l: [], copia }; copia = null; const so = !conteudo(t.filter((_, k) => p.a + k < p.m.i || p.a + k >= p.m.j)); if (solto.length) { if (so && !t.some(x => NAO.has(x.n))) g.l.push(...solto); else gs.push({ m: null, l: solto }); solto = []; } t.forEach((x, k) => { if (p.a + k === p.m.i) g.l.push({ o: '|', n: '|', m: true }); if (p.a + k < p.m.i || p.a + k >= p.m.j) g.l.push(x); }); gs.push(g); } else if (gs.length && !solto.length) gs[gs.length - 1].l.push({ o: '|', n: '|' }, ...t); else solto.push({ o: '|', n: '|' }, ...t); }); if (solto.length) gs.push({ m: null, l: solto });
  gs.forEach(g => interpreta(g, { refs, ref, agora: hora || agora, hora, eh, futuro }).forEach(x => acoes.push(x)));
  return junta1(acoes).map(a => ({ ...a, d }));
}

// duas frases sobre a mesma refeição viram uma mudança só; "tudo certo" some quando há mudança
function junta1(l) { const o = []; l.forEach(a => { const b = a.tipo === 'comida' && a.ref && o.find(x => x.tipo === 'comida' && x.ref === a.ref && x.modo === a.modo); if (b) { b.itens.push(...a.itens); b.mudas.push(...a.mudas); b.desc.push(...a.desc); } else o.push(a); }); const v = o.filter(a => a.tipo !== 'certo' && a.tipo !== 'vazio'); return v.length ? v : o.slice(0, 1); }
const pesoK = l => somaItens(l).k;
// refeição mais próxima do horário, com preferência para as que já passaram
const perto = (l, h) => l.slice().sort((a, b) => { const f = r => { const d = minutos(h) - minutos(r.hora); return d >= 0 ? d : 400 - d; }; return f(a) - f(b); });
// alternativas que já existem no plano ("com cuscuz")
const alts = r => { const p = (r.dePlano && todos('planos').flatMap(q => q.refeicoes || []).find(m => m.id === r.dePlano)) || null; return (p && p.alts) || []; };
function opcaoInteira(r, P) {
  if (P.some(c => c.desc || c.q != null || c.pouco)) return null; const no = (l, c) => l.some(i => ehPlano(i, c.p)), nova = P.some(c => !no(r.itens, c)); if (!nova) return null;
  // pelos alimentos ou pelo nome do prato guardado: "no café comi crepioca"
  const nome = a => { const n = raizes(a.nome); return P.every(c => contem(n, c.p)) && P.some(c => c.p[0] === n[0]); }; return alts(r).find(a => P.every(c => no(a.itens, c))) || alts(r).find(nome) || null;
}
// papel do alimento no prato. Quem fala "no almoço comi batata" quase sempre trocou o arroz: o resto continua igual
const PAPEL = { prot: 'prot', embutido: 'prot', whey: 'prot', acomp: 'acomp', pao: 'acomp', matinal: 'acomp', legum: 'acomp', fruta: 'fruta', lacteo: 'leite', queijo: 'queijo', verdura: 'verde', bebida: 'bebida' };
const papel = i => { const f = i.ref && alimento(i.ref); return (f && PAPEL[f.gt]) || null; };
const parecido = (itens, i, usados = new Set()) => itens.find(v => !usados.has(v.id) && raizes(v.n)[0] === raizes(i.n)[0]) || itens.find(v => !usados.has(v.id) && papel(v) && papel(v) === papel(i)) || null;
// alimento novo no lugar de outro, sem quantidade dita: a mesma quantidade, em unidades quando ele se conta assim
function noLugar(f, v) { if (f.c.q != null || f.c.pouco || !(v.g > 0) || !f.item.ref) return f; const m = medidaPadrao(f.item.ref); const it = /^(unidade|pote)/.test(m.n) || (/^fatia/.test(m.n) && ['pao', 'queijo', 'embutido'].includes((alimento(f.item.ref) || {}).gt)) ? { q: Math.max(1, Math.round(v.g / m.g)), u: m.n } : { q: v.g, u: 'g' }; it.g = it.u === 'g' ? v.g : it.q * m.g; return { ...f, item: { ...f.item, ...it }, duvida: true }; }
// quantidade nova de um alimento que já está no plano
function ajustaPlano(c) {
  const v = c.it, un = c.un; if (c.pouco) { const { fx, ...x } = ajustaItem(v, v.q / 2, v.u); return { c, de: v, item: { ...x, id: uid() }, duvida: true }; } if (c.q == null) return { c, de: v, item: { ...v, id: uid() }, igual: true };
  let it; if (!un && v.u !== 'g' && v.u !== 'ml') it = ajustaItem(v, c.q, v.u); else if (!un && c.q >= 20) it = { ...v, q: c.q, g: v.u === 'ml' && v.q ? c.q * v.g / v.q : c.q };
  else if (v.ref && !String(v.ref).startsWith('r_')) { const n = montaComida({ ref: v.ref }, { q: c.q, un, nome: '' }).item; it = { ...v, q: n.q, u: n.u, g: n.g }; } else { const g = c.q * (un ? un.g || un.ml || un.v || 30 : 1); it = un && !un.g && !un.ml ? { ...v, q: c.q, u: un.n, g } : { ...v, q: g, u: 'g', g }; }
  const { fx, ...x } = it; return { c, de: v, item: { ...x, id: uid() }, igual: Math.abs(x.g - v.g) < .5 };
}
const faz = c => { if (c.it) return ajustaPlano(c); const o = montaComida(c.a, c); return c.pouco ? { c, ...o, item: { ...o.item, q: o.item.q / 2, g: o.item.g / 2 }, duvida: true } : { c, ...o }; };
const muda = (de, f) => ({ id: uid(), de: de || null, item: f ? f.item : null, duvida: (f && f.duvida) || undefined });

function interpreta(g, x) {
  const { refs, eh } = x, m = g.m, extraM = !!(m && m.extra), todosItens = refs.flatMap(y => y.itens); let l = g.l, r = m ? m.ref || (m.k && refDe(m.k, refs)) || null : refs.find(y => y.id === x.ref) || null;
  const alvo = m && m.k && !r ? QUAL[m.k] : null, hora = x.hora || (m && m.hora) || undefined;
  const da = (o, y = r) => ({ id: uid(), tipo: 'comida', modo: 'troca', itens: [], mudas: [], desc: [], futuro: x.futuro || undefined, hora, ref: y ? y.id : null, nome: y ? y.nome : alvo ? alvo[3] : 'Extra', novo: !y && alvo ? alvo[4] : undefined, ...o }), nomeia = t => [{ id: uid(), nome: cap(t) }];
  if (g.copia) { const de = refDe(g.copia, refs); if (de && de.itens.length && (r || alvo)) return [da({ itens: copiaItens(de.itens) })]; }
  const miolo = l.filter(t => t.n !== '|' && !VAZIA.has(t.n) && !LIGA.has(t.n) && !VERBO.has(t.n)); const meia = miolo.length === 1 && miolo[0].n === 'metade';
  const fora = corta(l, '(?:fora(?: de casa)?|(?:n[oa]s?|num|numa|em um|em uma|la n[oa]|d[oa]|pelo) ' + LOCAL + '(?: d[eoa]s? (?!e )[a-z]+)?|(?:n[oa]|em|d[ea]) casa(?: d[eoa]s?(?: (?:minha|meu|nossa|nosso))? [a-z]+)?|com (?:[oa]s? )?(?:amig[oa]s?|familia|pessoal|colegas))');
  const nada = !!corta(l, 'nada'), nega = l.some(t => NAO.has(t.n)), so = l.some(t => ['so', 'somente', 'apenas'].includes(t.n)), repete = tem(l, 'repeti|repetimos'), mais = extraM || repete || l.some(t => t.n === 'tambem') || tem(l, 'a mais|alem disso|alem do plano|extra|de sobremesa|belisquei|beliscamos|beliscando');

  // trocou um alimento por outro
  const tr = l.findIndex(t => /^(troquei|trocamos|trocar|troque|substitui|substituimos|substituir|mudei|mudamos)$/.test(t.n)), por = tr < 0 ? -1 : l.findIndex((t, k) => k > tr && /^(por|pel[oa]s?|para|pra)$/.test(t.n)), lg = onde(l, '(?:no lugar|em vez|ao inves|inves)(?: (?:d[eoa]s?|d))?(?= )'); let X = null, Y = null, inteira = false;
  if (por > 0) { X = l.slice(tr + 1, por); Y = l.slice(por + 1); } else if (lg) { const a = l.slice(0, lg.i), b = l.slice(lg.j); if (conteudo(a)) { Y = a; X = b; } else { let k = b.findIndex((t, q) => q && (t.n === '|' || VERBO.has(t.n))); if (k < 0) { const z = trecho(b, Math.max(0, b.findIndex(t => !LIGA.has(t.n)))); k = z ? z.j : b.length; } X = b.slice(0, k); Y = b.slice(k); } }
  if (Y && conteudo(Y)) {
    const xs = conteudo(X) ? comidas(X, r ? r.itens : todosItens) : [], casa = i => xs.some(c => (c.it && c.it.id === i.id) || ehPlano(i, c.p || raizes(c.desc || '-'))); if (conteudo(X)) {
      const ys = comidas(Y, r ? r.itens : []).filter(c => !c.neg), fs = ys.filter(c => c.a || c.it).map(faz), desc = ys.filter(c => c.desc).map(c => ({ id: uid(), nome: cap(c.desc) })); if (!r) r = perto(refs.filter(y => y.itens.some(casa)), x.agora)[0] || (fs[0] ? perto(refs.filter(y => y.itens.some(i => raizes(i.n)[0] === raizes(fs[0].item.n)[0])), x.agora)[0] : null) || null;
      let velhos = r ? r.itens.filter(casa) : []; if (r && !velhos.length && fs[0]) { const v = parecido(r.itens, fs[0].item); if (v) velhos = [v]; }
      if (r && velhos.length && (fs.length || desc.length)) { const o = alts(r).flatMap(a => a.itens), f0 = fs[0] && (o.find(i => i.g > 0 && fs[0].c.q == null && ehPlano(i, fs[0].c.p || ['-'])) ? { ...fs[0], item: { ...o.find(i => i.g > 0 && ehPlano(i, fs[0].c.p)), id: uid() } } : noLugar(fs[0], velhos[0])); return [da({ modo: 'ajuste', desc, mudas: [...velhos.map((v, k) => muda(v, k ? null : f0)), ...fs.slice(1).map(f => muda(null, f))] })]; }
    } else inteira = true;
    l = Y;
  }

  let cs = comidas(l, r ? r.itens : todosItens, !!(m || r)), pos = cs.filter(c => !c.neg), neg = cs.filter(c => c.neg && !c.desc);
  // "à noite tomei o whey": dentro daquele período, vale a refeição que tem esses alimentos
  if (m && m.periodo && (pos.length || neg.length)) { const b = refs.filter(y => minutos(y.hora) >= m.periodo[0] && minutos(y.hora) <= m.periodo[1]).find(y => [...pos, ...neg].every(c => y.itens.some(i => ehPlano(i, c.p || ['-'])))); if (b && b !== r) { r = b; cs = comidas(l, r.itens); pos = cs.filter(c => !c.neg); neg = cs.filter(c => c.neg && !c.desc); } }

  if (!pos.length && !neg.length) {
    if (m && !extraM && (nega || nada)) return [da({ tipo: 'nao' })]; if (r && meia) return [da({ tipo: 'parte', frac: .5 })]; if (r && repete) return [da({ modo: 'soma', itens: copiaItens(r.itens) })]; if (m && m.dito) return [da({ desc: nomeia(m.dito) })];
    if (fora && !nega) { if (!r && !alvo && eh) r = ['almoco', 'jantar', 'lanche', 'cafe'].map(k => refDe(k, refs)).filter(Boolean).sort((a, b) => Math.abs(minutos(a.hora) - minutos(x.agora)) - Math.abs(minutos(b.hora) - minutos(x.agora)))[0] || null; return [da({ desc: nomeia(`${r ? r.nome : alvo ? alvo[3] : 'Refeição'} fora`) })]; }
    if (r && m && tem(l, 'normal|normalmente|igual|certinho|certo|direitinho|mais cedo|mais tarde')) return [{ id: uid(), tipo: 'certo' }]; if (r && m && x.hora) return [da({ tipo: 'hora' })]; return m && m.k ? [da({ tipo: 'vazio' })] : [];
  }
  // tirou alguma coisa: "não comi o arroz", "sem salada"
  if (!pos.length) { const quais = y => y.itens.filter(i => neg.some(c => (c.it && c.it.id === i.id) || ehPlano(i, c.p))); if (!r) r = perto(refs.filter(y => quais(y).length), x.agora)[0] || null; const t = r ? quais(r) : []; return t.length ? [da({ modo: 'ajuste', mudas: t.map(v => muda(v)) })] : []; }
  if (!r && !m && neg.length) { r = perto(refs.filter(y => y.itens.some(i => neg.some(c => ehPlano(i, c.p)))), x.agora)[0] || null; if (r) cs = comidas(l, r.itens); }
  // sem refeição citada: só é mudança do plano quando a quantidade é outra; senão é algo a mais
  if (!r && !m) { const h = y => minutos(x.agora) - minutos(y.hora), k = mais || pos.some(c => c.extra || !c.p) ? [] : refs.filter(y => (so || (h(y) > -30 && h(y) < 180)) && pos.every(c => y.itens.some(i => ehPlano(i, c.p))) && (so || pos.some(c => { const i = c.q != null && y.itens.find(z => ehPlano(z, c.p)); return i && Math.abs(c.q - i.q) > .01; }))); r = perto(k, x.agora)[0] || null; cs = comidas(l, r ? r.itens : [], !!r); }

  const P = cs.filter(c => !c.neg), lanchao = P.some(c => c.a && c.a.c && /^(Hamb|X-|Cachorro)/.test(c.a.c.n)), fs = P.filter(c => c.it || c.a).map(c => faz(lanchao && c.a && c.p.join() === 'batata' ? { ...c, a: { c: COMUNS.find(z => z.n === 'Batata frita') }, nome: 'batata frita' } : c)), desc = P.filter(c => c.desc).map(c => ({ id: uid(), nome: cap(c.desc) })), tirados = cs.filter(c => c.neg && c.it).map(c => muda(c.it)); const itens = fs.map(f => ({ ...f.item, duvida: f.duvida })), doPlano = fs.filter(f => f.de), novos = fs.filter(f => !f.de), mudou = doPlano.filter(f => !f.igual), soma_ = mais || P.some(c => c.extra), leve = !desc.length && !doPlano.length && novos.every(f => f.gt === 'bebida' || f.gt === 'doce');
  if (r && !extraM) {
    const op = soma_ ? null : opcaoInteira(r, P); if (op) return [da({ itens: copiaItens(op.itens), opcao: op.nome })]; if (tirados.length) return [da({ modo: 'ajuste', desc, mudas: [...tirados, ...fs.filter(f => !f.igual).map(f => muda(f.de, f))] })]; if (soma_ || (!inteira && !nega && !so && (leve || (!doPlano.length && !desc.length && P.every(c => c.pouco))))) return [da({ modo: 'soma', itens, desc })];
    if (!novos.length && !desc.length && mudou.length === doPlano.length) return [da({ modo: 'ajuste', mudas: mudou.map(f => muda(f.de, f)) })];
    if (novos.length === 1 && !doPlano.length && !desc.length && !so && !nega && !inteira && !(m && m.verbo)) { const v = parecido(r.itens, novos[0].item), f = v && noLugar(novos[0], v); if (v && (raizes(v.n)[0] === raizes(f.item.n)[0] || pesoK([f.item]) < pesoK(r.itens) * .55)) return [da({ modo: 'ajuste', mudas: [muda(v, f)] })]; }
    return [da({ itens, desc })];
  }
  if (alvo) return [da({ itens, desc })];
  const petisco = !desc.length && fs.every(f => !['prato', 'prot', 'acomp', 'legum'].includes(f.gt)); const v = !extraM && !soma_ && !petisco && eh ? perto(refs.filter(y => y.dePlano && y.st !== 'nao' && Math.abs(minutos(y.hora) - minutos(x.agora)) <= 75), x.agora)[0] : null;
  if (v && (desc.length || pesoK(itens) >= pesoK(v.itens) * .5)) return [da({ itens, desc }, v)];
  return [{ ...da({ modo: 'soma', itens, desc }, null), nome: 'Extra', hora: hora || (eh ? x.agora : '20:00') }];
}

// a pessoa corrige o que eu entendi: no lugar de tudo, só uma parte ou a mais
export function mudaModo(a, modo, d) {
  const r = dia(d).refs.find(x => x.id === a.ref); const novos = [...a.mudas.filter(m => m.item).map(m => ({ ...m.item, duvida: m.duvida })), ...a.itens]; if (modo !== 'ajuste') return { ...a, modo, itens: novos, mudas: [], opcao: undefined }; if (!r) return a;
  const usados = new Set(); return { ...a, modo, itens: [], opcao: undefined, mudas: a.mudas.length ? a.mudas : novos.map(i => { const v = parecido(r.itens, i, usados); if (v) usados.add(v.id); return { id: uid(), de: v, item: i, duvida: i.duvida }; }) };
}
// outra refeição para a mesma mudança; sem refeição, vira algo a mais no dia
export function mudaRefeicao(a, ref, d) { const r = ref && dia(d).refs.find(x => x.id === ref); const b = mudaModo(a, 'soma', d); if (!r) return { ...b, ref: null, novo: undefined, nome: 'Extra', hora: a.hora || (d === hoje() ? hhmm() : '20:00') }; return { ...b, ref: r.id, nome: r.nome, novo: undefined, hora: undefined, modo: a.modo === 'soma' && a.ref ? 'soma' : 'troca' }; }

// comida escolhida na lista: vai para a refeição mais próxima do horário, e a pessoa corrige se for outra
export function comoMudanca(itens, d = hoje(), agora = hhmm()) { const r = d === hoje() ? dia(d).refs.filter(y => y.dePlano && y.st !== 'nao' && Math.abs(minutos(y.hora) - minutos(agora)) <= 90).sort((a, b) => Math.abs(minutos(a.hora) - minutos(agora)) - Math.abs(minutos(b.hora) - minutos(agora)))[0] : null; return { id: uid(), d, tipo: 'comida', modo: r ? 'troca' : 'soma', ref: r ? r.id : null, nome: r ? r.nome : 'Extra', hora: r ? undefined : d === hoje() ? agora : '20:00', itens, mudas: [], desc: [] }; }

/* ---------- gravar ---------- */
export const TAMS = [['Pouco', 150], ['Normal', 350], ['Prato cheio', 700], ['Muito', 1100]];
export const itemTam = (nome, k) => { const p = Math.round(k * .16 / 4), g = Math.round(k * .38 / 9); return itemLivre(nome, { k, p, g, c: Math.max(0, Math.round((k - p * 4 - g * 9) / 4)), f: Math.round(k / 1000 * 8) }); };
const limpa = l => l.map(({ duvida, ...i }) => i);
const novaLista = (r, a) => { let l = r.itens.slice(); a.mudas.forEach(m => { const k = m.de ? l.findIndex(i => i.id === m.de.id) : -1; if (k >= 0) l.splice(k, 1, ...(m.item ? [m.item] : [])); else if (m.item) l.push(m.item); }); return limpa([...l, ...a.itens]); };
// aplica o que a pessoa confirmou; devolve como desfazer
export function aplica(acoes) {
  const dias = [...new Set(acoes.map(a => a.d))], antes = dias.map(d => [d, clone(get('dias', d))]), nomes = [], h = hoje();
  // o tipo do dia muda o plano: vem antes das refeições
  acoes.slice().sort((a, b) => (b.tipo === 'dia') - (a.tipo === 'dia')).forEach(a => {
    const d = a.d; if (a.tipo === 'agua') { bebe(d, a.ml); nomes.push('água'); return; } if (a.tipo === 'fora') { foraDoPlano(d, true); nomes.push('dia fora do plano'); return; } if (a.tipo === 'dia') { mudaDia(d, x => { x.tipo = a.para; x.planoId = null; }); if (d < h) acerta(d); nomes.push(a.para === 'treino' ? 'dia de treino' : 'dia de descanso'); return; }
    if (a.tipo === 'certo' || a.tipo === 'vazio') return; const refs = dia(d).refs, r = a.ref ? refs.find(x => x.id === a.ref) || refs.find(x => x.dePlano && x.nome === a.nome) || null : null; nomes.push(a.nome.toLowerCase());
    if (a.tipo === 'nao') { if (r) marca(d, r.id, 'nao'); return; } if (a.tipo === 'hora') { if (r) mudaRef(d, r.id, x => { x.hora = a.hora; x.mexida = true; x.st = d === h && a.hora > hhmm() ? 'pend' : x.st === 'pend' ? 'ok' : x.st; }); return; } if (a.tipo === 'parte') { if (r) mudaRef(d, r.id, x => { x.st = 'parc'; x.itens = x.itens.map(i => ({ ...i, frac: a.frac })); }); return; }
    const lista = r ? a.modo === 'troca' ? limpa(a.itens) : novaLista(r, a) : limpa([...a.mudas.map(m => m.item).filter(Boolean), ...a.itens]); if (!lista.length) { if (r) marca(d, r.id, 'nao'); return; }
    if (!r) { novaRef(d, a.nome, a.hora || a.novo || (d === h ? hhmm() : '20:00'), lista, { livre: true, st: a.futuro && d === h && a.hora > hhmm() ? 'pend' : 'ok', ...(a.futuro ? { mexida: true } : {}) }); return; }
    const semSp = r.itens.filter(i => i.sp && !lista.some(y => y.sp === i.sp)).map(i => i.sp); mudaRef(d, r.id, x => { x.itens = lista; x.mexida = true; x.st = a.futuro && d === h && minutos(r.hora) > minutos(hhmm()) ? 'pend' : 'subst'; x.feita = hhmm(); if (a.hora && a.modo !== 'soma') x.hora = a.hora; }); if (semSp.length) soltaSupl(d, semSp);
  });
  return { nomes: [...new Set(nomes)], desfaz: () => antes.forEach(([d, a]) => grava('dias', a || { id: d, refs: [], agua: [] })) };
}
// "não tomei a creatina": o suplemento da refeição também sai
function soltaSupl(d, sp) { mudaDia(d, a => { a.supl = { ...(a.supl || {}) }; a.suplNao = { ...(a.suplNao || {}) }; sp.forEach(s => { const ch = s + '_0', p = get('supl', s); if (a.supl[ch] && p && p.resta != null) grava('supl', { ...p, resta: (+p.resta || 0) + (+p.dose || 0) }); delete a.supl[ch]; a.suplNao[ch] = true; }); }); }
