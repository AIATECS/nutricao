// Comidas do dia a dia que as pessoas contam de um jeito só ("pizza", "hambúrguer", "bolo").
// Cada uma aponta para um alimento da base ou é montada com ingredientes dela (TACO e USDA). São porções médias: entram sempre como estimativa.
import { alimento, nutrientes } from './alimentos.js';
import { todos } from '../lib/db.js';

const BEBE = new Set(['Cerveja', 'Vinho', 'Espumante', 'Destilado', 'Caipirinha', 'Drink', 'Refrigerante', 'Refrigerante zero', 'Energético', 'Suco de laranja', 'Suco de caixinha', 'Vitamina de fruta', 'Cappuccino', 'Café com leite']);
const DOCE = new Set(['Açaí', 'Sorvete', 'Bolo', 'Bolo simples', 'Panetone', 'Chocotone', 'Rabanada', 'Chocolate', 'Bombom', 'Brigadeiro', 'Pudim', 'Creme de avelã', 'Croissant', 'Rosquinha', 'Cookie', 'Biscoito recheado', 'Barra de cereal', 'Milk-shake', 'Gelatina', 'Bala']);
const BELISCO = new Set(['Salgadinho de festa', 'Biscoito de água e sal', 'Salgadinho de pacote', 'Castanhas', 'Batata palha', 'Pipoca', 'Farofa', 'Empadinha', 'Pão na chapa']);
// [nome, sinônimos, medida, gramas, origem, aparece na lista "Fora do plano"]
// origem: 'ref' da base, [[ref, gramas], ...] ou { k, p, c, g, f, na } por 100 g, com a fonte no comentário
export const COMUNS = [
  ['Pizza de muçarela', 'pizza;pizza de queijo;pizza marguerita;pizza quatro queijos', 'fatia', 107, 'u21299', 1],
  ['Pizza de calabresa', 'pizza calabresa;pizza de pepperoni;pizza portuguesa', 'fatia', 111, 'u21302', 1],
  ['Hambúrguer com pão', 'hamburguer;burger;burguer;hamburger;x burguer;x burger;cheeseburguer;big mac;whopper;sanduiche de hamburguer;lanche do mc;lanche do mcdonalds;smash', 'unidade', 170, [['u18350', 60], ['t417', 80], ['t463', 20], ['t524', 10]], 1],
  ['X-salada', 'x salada;xis salada;x tudo;xis tudo;x bacon;xis bacon;x egg;xis egg;x frango;xis frango;xis;cheese salada', 'unidade', 160, 'u21091'],
  ['Batata frita', 'batata frita;fritas;batatinha frita;batata do mc', 'porção pequena', 100, 't93', 1],
  ['Batata palha', 'batata palha', 'colher de sopa', 8, 't90'],
  ['Prato de restaurante', 'prato feito;pf;marmita;marmitex;quentinha;comida caseira;self service;arroz e feijao com carne', 'prato', 420, [['t3', 150], ['t561', 80], ['t377', 120], ['t161', 60], ['t260', 8]], 1],
  ['Picanha', 'churrasco;picanha;carne de churrasco;espetinho;espetinho de carne;espeto de carne', 'porção', 100, 't381', 1],
  ['Lasanha', 'lasanha', 'pedaço', 250, 'u36041', 1],
  ['Estrogonofe de frango', 'estrogonofe;strogonoff;strogonofe;estrogonoff;estrogonofe de frango;strogonoff de frango', 'concha', 120, 't538', 1],
  ['Estrogonofe de carne', 'estrogonofe de carne;strogonoff de carne', 'concha', 120, 't537'],
  ['Feijoada', 'feijoada', 'concha', 150, 't540', 1],
  ['Pastel', 'pastel;pastel de carne;pastel de queijo;pastel de feira', 'unidade', 80, 't56', 1],
  ['Coxinha', 'coxinha;risole;bolinha de queijo;enroladinho;salgado;salgado frito;bolinho de bacalhau;croquete', 'unidade', 50, 't386', 1],
  ['Cachorro-quente', 'cachorro quente;hot dog;dogao;dog', 'unidade', 98, 'u21118', 1],
  ['Açaí', 'acai;acai na tigela;tigela de acai', 'tigela', 300, 't167', 1],
  ['Sorvete', 'sorvete;casquinha;sundae;gelato', 'bola', 60, 'u19095', 1],
  ['Bolo', 'bolo;torta doce;bolo de chocolate;bolo de aniversario;bolo recheado;torta de limao;torta holandesa;torta de morango;brownie', 'fatia', 80, 't16', 1],
  ['Bolo simples', 'bolo de cenoura;bolo de fuba;bolo de laranja;bolo de milho;bolo simples;bolo de banana;bolo de limao', 'fatia', 70, 't18'],
  ['Panetone', 'panetone;panettone', 'fatia', 80, { k: 342, p: 6.4, c: 51, g: 12.5, f: 2, na: 150 }, 1], // rótulo Bauducco, porção de 80 g
  ['Chocotone', 'chocotone;panetone de chocolate', 'fatia', 80, { k: 415, p: 6, c: 47.5, g: 21.2, f: 2, na: 150 }], // rótulo Bauducco
  ['Rabanada', 'rabanada', 'unidade', 80, [['t53', 30], ['u01077', 30], ['t488', 10], ['t272', 5], ['t494', 5]]],
  ['Chocolate', 'chocolate;chocolate ao leite;barra de chocolate;tablete de chocolate', 'porção', 25, 't495', 1],
  ['Bombom', 'bombom;trufa;chocolatinho;kit kat;bis;sonho de valsa;ouro branco;ferrero rocher', 'unidade', 21, 't495'],
  ['Brigadeiro', 'brigadeiro;beijinho;docinho;docinho de festa;cajuzinho', 'unidade', 21, [['t453', 17], ['u19165', 1], ['t261', 1], ['t495', 2]]],
  ['Pudim', 'pudim;pudim de leite;pudim de leite condensado;flan;mousse;musse', 'fatia', 120, [['t453', 48], ['u01077', 48], ['t488', 24]]],
  ['Creme de avelã', 'nutella;creme de avela', 'colher de sopa', 20, { k: 539, p: 6.3, c: 57.5, g: 30.9, f: 0, na: 43 }], // rótulo Nutella
  ['Croissant', 'croissant', 'unidade', 60, { k: 406, p: 8.2, c: 45.8, g: 21, f: 2.6, na: 384 }], // USDA
  ['Rosquinha', 'donut;donuts;sonho;churros;rosquinha', 'unidade', 60, { k: 403, p: 6.4, c: 44.3, g: 22.8, f: 1.2, na: 342 }], // USDA, rosquinha glaceada
  ['Cookie', 'cookie;cookies', 'unidade', 30, { k: 488, p: 5.1, c: 65, g: 24, f: 2.3, na: 320 }], // USDA, com gotas de chocolate
  ['Biscoito recheado', 'biscoito recheado;bolacha recheada;oreo;negresco;trakinas', 'unidade', 12, 't9'],
  ['Biscoito de água e sal', 'bolacha;bolacha de agua e sal;cream cracker;biscoito de agua e sal;biscoito salgado;bolacha salgada;club social', 'unidade', 6, 't13'],
  ['Barra de cereal', 'barra de cereal;barrinha de cereal;barrinha', 'barra', 22, { k: 390, p: 5, c: 72, g: 9, f: 5, na: 150 }], // média de rótulos
  ['Salgadinho de festa', 'salgadinho de festa;salgado de festa;salgadinho frito', 'unidade', 25, 't386'],
  ['Salgadinho de pacote', 'salgadinho;salgadinho de pacote;chips;doritos;ruffles;cheetos;batata chips;batata de saquinho', 'pacote pequeno', 45, 't90'],
  ['Pipoca', 'pipoca;pipoca de cinema;pipoca de microondas;pipoca doce', 'saco pequeno', 60, 't61'],
  ['Misto-quente', 'misto quente;misto;sanduiche de presunto e queijo;tostex;bauru;queijo quente', 'unidade', 115, [['t52', 50], ['t439', 30], ['t463', 30], ['t261', 5]]],
  ['Sanduíche natural', 'sanduiche natural;sanduiche;lanche natural;sanduba;sanduiche de frango;subway;wrap de frango', 'unidade', 140, [['t52', 50], ['t410', 50], ['t78', 10], ['t161', 20], ['t524', 10]]],
  ['Pão na chapa', 'pao na chapa;pao com manteiga', 'unidade', 58, [['t53', 50], ['t261', 8]]],
  ['Esfiha', 'esfiha;esfirra;sfiha;esfiha de carne;esfiha aberta;esfiha de queijo', 'unidade', 70, [['t53', 40], ['t326', 30]]],
  ['Torta salgada', 'torta;torta de frango;torta salgada;empadao;quiche', 'pedaço', 100, 't389'],
  ['Empadinha', 'empada;empadinha', 'unidade', 55, 't389'],
  ['Crepioca', 'crepioca', 'unidade', 72, [['t488', 50], ['t146', 20], ['t272', 2]]],
  ['Tapioca', 'tapioca;tapioca com manteiga;tapioca de queijo;tapioca com queijo;beiju', 'unidade', 80, 't551'],
  ['Panqueca de carne', 'panqueca;panqueca de carne;panqueca de frango', 'unidade', 130, [['u01077', 30], ['t488', 15], ['t35', 20], ['t326', 45], ['t159', 20]]],
  ['Risoto', 'risoto;risotto', 'prato', 250, [['t3', 200], ['t464', 15], ['t261', 10], ['t159', 25]]],
  ['Parmegiana', 'parmegiana;bife a parmegiana;frango a parmegiana;file a parmegiana;parmigiana', 'filé', 240, [['t401', 150], ['t463', 40], ['t159', 50]]],
  ['Macarrão instantâneo', 'miojo;lamen;cup noodles;macarrao instantaneo', 'pacote', 85, { k: 440, p: 9, c: 60, g: 18, f: 2.5, na: 1700 }], // média de rótulos, seco
  ['Sopa', 'sopa;sopa de legumes;sopa de carne;canja;caldo;caldo verde;sopa de mandioca', 'prato', 300, [['t91', 70], ['t110', 40], ['t326', 35], ['t260', 5]]],
  ['Sushi', 'sushi;uramaki;hossomaki;niguiri;hot roll;comida japonesa;japones', 'peça', 28, [['t3', 18], ['t316', 10]]],
  ['Sashimi', 'sashimi', 'fatia', 15, 't316'],
  ['Temaki', 'temaki', 'unidade', 190, [['t3', 90], ['t316', 80], ['u01017', 20]]],
  ['Yakisoba', 'yakisoba;comida chinesa', 'prato', 350, 't556'],
  ['Peru assado', 'peru;chester;ave de natal;peru assado', 'fatia', 60, 't425'],
  ['Tender', 'tender;presunto assado', 'fatia', 50, 't438'],
  ['Pernil assado', 'pernil;pernil assado;porco assado;leitao;carne de porco', 'fatia', 80, 't435'],
  ['Lombo assado', 'lombo;lombo assado', 'fatia', 80, 't432'],
  ['Salpicão', 'salpicao;maionese de batata;salada de maionese;salada de batata', 'colher de sopa', 40, 't545'],
  ['Farofa', 'farofa', 'colher de sopa', 15, 't131'],
  ['Cerveja', 'cerveja;chopp;chope;breja;cervejinha', 'lata', 350, 'u14003', 1],
  ['Vinho', 'vinho;vinho tinto;vinho branco', 'taça', 150, 'u14096', 1],
  ['Espumante', 'espumante;champanhe;champagne;prosecco;frisante', 'taça', 150, 'u14106'],
  ['Destilado', 'destilado;whisky;uisque;vodka;vodca;gin;rum;tequila;cachaca;pinga;licor', 'dose', 50, 'u14037', 1],
  ['Caipirinha', 'caipirinha;caipiroska;caipivodka;batida', 'copo', 200, [['u14037', 60], ['t494', 20], ['t220', 40]]],
  ['Drink', 'drink;gin tonica;gim tonica;coquetel;aperol;spritz;mojito;moscow mule', 'copo', 200, [['u14037', 50], ['t483', 150]]],
  ['Refrigerante', 'refrigerante;coca;coca cola;refri;guarana;fanta;sprite;pepsi;soda', 'lata', 350, 't480', 1],
  ['Refrigerante zero', 'refrigerante zero;coca zero;coca cola zero;refri zero;guarana zero;refrigerante diet;coca diet;coca light;pepsi zero;agua tonica zero', 'lata', 350, { k: 0, p: 0, c: 0, g: 0, f: 0, na: 10 }],
  ['Energético', 'energetico;red bull;monster', 'lata', 250, { k: 45, p: 0, c: 11, g: 0, f: 0, na: 40 }], // rótulo Red Bull
  ['Suco de laranja', 'suco;suco natural;suco de laranja;suco de fruta;suco de abacaxi;suco de melancia;suco de manga', 'copo', 200, 't217'],
  ['Suco de caixinha', 'suco de caixinha;suco de caixa;del valle;nectar', 'copo', 200, { k: 45, p: 0, c: 11, g: 0, f: 0, na: 10 }], // média de rótulos
  ['Milk-shake', 'milk shake;milkshake;ovomaltine;shake de sorvete', 'copo', 300, [['u19095', 150], ['u01077', 150]]],
  ['Vitamina de fruta', 'vitamina de banana;vitamina de abacate;vitamina de mamao;vitamina de morango;vitamina de fruta;smoothie', 'copo', 265, [['leite', 200], ['t182', 65]]],
  ['Cappuccino', 'cappuccino;capuccino;capucino', 'xícara', 170, [['leite', 150], ['t512', 20]]],
  ['Café com leite', 'cafe com leite;media;pingado;latte', 'xícara', 200, [['leite', 150], ['t471', 50]]],
  ['Gelatina', 'gelatina', 'potinho', 110, { k: 62, p: 1.5, c: 14, g: 0, f: 0, na: 75 }], // USDA, pronta
  ['Bala', 'bala;chiclete;pirulito;balinha', 'unidade', 5, 't494'],
  ['Castanhas', 'castanhas;mix de castanhas;mix de nuts;nuts;nozes', 'punhado', 25, [['t588', 12], ['t589', 7], ['t597', 6]]]
].map(([n, a, un, g, de, tela]) => ({ n, a: a.split(';'), un, g, de, tela: !!tela, gt: BEBE.has(n) ? 'bebida' : DOCE.has(n) ? 'doce' : BELISCO.has(n) ? 'salgado' : 'prato' }));

// quantas unidades supor quando a pessoa não diz
export const COSTUMA = { 'Biscoito de água e sal': 5, 'Biscoito recheado': 3, 'Batata palha': 3, 'Farofa': 2, 'Sushi': 8, 'Sashimi': 5, 'Esfiha': 2, 'Estrogonofe de frango': 2, 'Estrogonofe de carne': 2, 'Feijoada': 2, 'Salpicão': 2, 'Sorvete': 2, 'Salgadinho de festa': 5 };
// palavras curtas que na base caem no alimento errado
export const APELIDOS = {
  carne: 't377', bife: 't377', 'carne vermelha': 't377', 'carne moida': 't326', 'carne de panela': 't328', 'carne assada': 't328', frango: 't410', peixe: 'u15262', tilapia: 'u15262', camarao: 't284', atum: 'u15121', linguica: 't423', costela: 't347', costelinha: 't430', almondega: 't331', coracao: 't395', 'coracao de frango': 't395',
  ovo: 't488', 'ovo frito': 't490', 'ovo mexido': 'u01132', omelete: 't484', queijo: 't463', 'queijo branco': 't461', 'queijo minas': 't461', 'queijo fresco': 't461', 'queijo coalho': 't461', presunto: 't439', 'peito de peru': 'u05711', manteiga: 't261', margarina: 't263', requeijao: 'l_reqlight', 'cream cheese': 'u01017', maionese: 't524', azeite: 't260',
  pao: 't53', 'pao de forma': 't52', 'pao integral': 't52', 'pao frances': 't53', 'pao de queijo': 't140', 'pao sirio': 'u18041', torrada: 't63', cuscuz: 't533', biscoito: 't8', 'bolacha maisena': 't8', 'biscoito de polvilho': 't99', arroz: 't3', 'arroz branco': 't3', 'arroz a grega': 't3', feijao: 't561', 'feijao preto': 't567', macarrao: 'u20121', massa: 'u20121', espaguete: 'u20121', macarronada: 't542', nhoque: 't136', polenta: 't62', batata: 't91', 'batata doce': 't88', mandioca: 't129', macaxeira: 't129', aipim: 't129', 'pure de batata': 't91', pure: 't91', lentilha: 't577', 'grao de bico': 'u16057', milho: 't45',
  salada: 't78', alface: 't78', verdura: 't546', vegetal: 't546', legume: 't546', tomate: 't161', brocolis: 't100', cenoura: 't110', leite: 'u01077', 'leite desnatado': 'u01085', iogurte: 't448', 'iogurte grego': 'u01293', cafe: 't471', cafezinho: 't471', 'cafe preto': 't471', cha: 't476', 'agua de coco': 't478', 'suco de uva': 't258', isotonico: 't470', gatorade: 't470', achocolatado: 't455', toddynho: 't455', nescau: 't455', chocolate_quente: 't455',
  pera: 't242', uva: 't256', manga: 't229', laranja: 't214', maca: 't222', mamao: 't226', tangerina: 't251', mexerica: 't251', acucar: 't494', 'doce de leite': 't501', geleia: 'u19297', mel: 't507', amendoim: 't558', pacoca: 't579', whey: 'u14066', 'whey protein': 'u14066', rap10: 'l_rap10', wrap: 'l_rap10', tortilha: 'l_rap10', tortilla: 'l_rap10', bisnaga: 'l_sevenboys', bisnaguinha: 'l_sevenboys', kibe: 't442', quibe: 't442', acaraje: 't525', camarao_frito: 't286', granola: 'u08037'
};

// leite da casa: o que está no plano da pessoa
const leite = () => todos('planos').some(p => (p.refeicoes || []).some(m => (m.itens || []).some(i => i.ref === 'u01085'))) ? 'u01085' : 'u01077';
// valores por 100 g de uma comida comum
export function valorComum(c) {
  if (typeof c.de === 'string') { const f = alimento(c.de); return f ? nutrientes(f) : null; }
  if (!Array.isArray(c.de)) return { ...c.de };
  const v = { k: 0, p: 0, c: 0, g: 0, f: 0, na: 0 }; c.de.forEach(([r, g]) => { const f = alimento(r === 'leite' ? leite() : r); if (f) for (const x in v) v[x] += (f[x] || 0) * g / 100; }); for (const x in v) v[x] = v[x] * 100 / c.g; return v;
}
