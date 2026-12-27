# Arquitetura

## 1. O que já existia
Os dois apps de musculação são páginas únicas (HTML, CSS e JavaScript puro), instaláveis, publicadas no GitHub Pages em `/meu-treino/` e `/meu-treino/rodrigo/`. Guardam tudo no `localStorage` do aparelho (`meutreino.v2` e `meutreino.rodrigo.v1`): fichas, sessões com séries, cargas e repetições, cardio, protocolos e bioimpedância. Não há servidor nem conta.

## 2. Como os sistemas se ligam
- Este app fica no mesmo endereço (`aiatecs.github.io`). Por isso o navegador deixa ler o `localStorage` do treino direto, no próprio celular, sem recadastro e sem servidor.
- A leitura é **somente leitura**. Nada é gravado, renomeado ou apagado no app de treino.
- Repositório separado de propósito: o modo offline dos apps de treino cobre tudo o que está em `/meu-treino/` e guardaria estas páginas no lugar das deles.
- Os apps de treino apagam os caches do endereço quando se atualizam. Por isso os arquivos offline daqui ficam em IndexedDB, não no Cache Storage.
- Em outro aparelho (computador), o backup do app de treino pode ser importado como cópia.

## 2.1 Primeiro acesso
Cada pessoa digita uma senha de 12 letras e números, uma vez por aparelho. O app baixa o pacote cifrado dela (`dados.bin`), abre no próprio aparelho e grava perfil, avaliações, dieta, receitas e uma cópia das fichas e do histórico de treino. A cópia do treino só aparece se este navegador não tiver o app de treino; quando tem, vale a leitura ao vivo. Nada que a pessoa já tenha registrado é substituído.

## 3. Banco de dados
IndexedDB, um banco por pessoa: `nutricao-juliana` e `nutricao-rodrigo`. Uma loja de documentos (`docs`, chave `coleção|id`, com data de alteração) e uma de arquivos (`blobs`, fotos).

| Coleção | Guarda |
|---|---|
| `cfg` | perfil, metas com histórico, objetivos de corpo, preferências, favoritos, preços, estoque, lembretes |
| `alimentos` | cadastros próprios, códigos de barras e rótulos |
| `receitas`, `lotes` | ingredientes, rendimento, preparo guardado e validade |
| `planos` | dieta por tipo de dia: treino, descanso, fim de semana, ocasião especial |
| `dias` | refeições do dia, situação de cada uma, água, suplementos tomados |
| `bio`, `medidas`, `fotos` | avaliações por equipamento, fita métrica, evolução |
| `cardio`, `saude` | cardio manual e o que veio do relógio |
| `bem`, `ciclo` | bem-estar e ciclo menstrual (opcional) |
| `supl`, `chat` | suplementos e conversa com o assistente |

Ao juntar dois aparelhos, o registro mais recente vale, e as refeições do mesmo dia são unidas uma a uma. Apagar deixa uma marca, para o item não voltar.

## 3.1 O plano conta sozinho
Ninguém precisa marcar refeição. Cada uma entra na conta na hora dela, e a pessoa só avisa o que saiu diferente (`src/dominio/conta.js`).

- A refeição contada pelo plano fica com a marca `auto`. Qualquer mudança da pessoa tira a marca e passa a valer.
- Hoje acompanha o plano atual; dia que já passou é fechado e não muda quando a dieta muda.
- O pré-treino entra nos dias de treino da pessoa. Se o app de treino deste aparelho está em uso e o dia passou sem treino, o dia vira descanso e o pré-treino sai.
- Suplemento ligado à refeição entra junto e dá baixa no estoque.
- Até 7 dias com o app fechado são contados pelo plano. Mais do que isso, o app pergunta antes.
- Um dia pode ficar fora da conta (viagem, festa): não entra nas médias.
- Médias, relatório e PDF dizem quantos dias foram contados pelo plano. A manutenção calculada com alimentação suposta fica com confiança baixa e não entra nas metas.
- Dá para desligar em Mais e voltar a marcar uma por uma.

## 3.2 Contar pela fala
"No jantar comi duas fatias de pizza", "não tomei a vitamina", "troquei o arroz por batata" (`src/dominio/fala.js` e `comuns.js`).

- O reconhecimento de voz é o do navegador (Web Speech, no Chrome e no navegador da Samsung), que usa a internet. O app recebe só o texto. Sem ele, a pessoa escreve ou usa o microfone do teclado.
- Entender o texto é feito no aparelho, por regras, sem IA: refeição, dia, alimento, quantidade, troca, retirada, algo a mais, água, dia sem treino.
- Nada vale antes de a pessoa conferir e salvar. Quantidade que ela não disse aparece como "confira", e comida que não está no banco entra pelo tamanho.

## 3.3 Outras opções para uma refeição
Pratos diferentes com as mesmas calorias, macros, minerais e vitaminas da refeição do plano (`src/dominio/opcoes.js`, `pratos.js` e `micros.js`).

- `pratos.js` guarda só ideias de prato, com os limites de cada ingrediente. As quantidades saem da conta, feita no aparelho para a refeição de cada pessoa.
- Margem: 6% nas calorias (ou 15 kcal), 12% em proteína e carboidrato (ou 3 g e 4 g), 20% em gordura (ou 3 g). Mineral, vitamina ou fibra que a refeição garante (10% ou mais da necessidade do dia) precisa ficar em pelo menos 80%. Quem falha em um só aparece separado, dizendo qual.
- Café, salada à vontade e suplemento da refeição continuam. Leite, whey, requeijão e pão são os que a pessoa já usa. "Não sugerir" tira o alimento, e favorito aparece mais. A ordem muda a cada dia, e os pratos que fecham para os dois vêm primeiro: os dois apps mostram os mesmos, cada um com as suas quantidades.
- "Comer hoje" troca só naquele dia e entra na hora da refeição. "Guardar na dieta" cria uma alternativa em todos os tipos de dia que têm a refeição.
- Os micros ficam no banco de alimentos (campo `mi`, por 100 g) e são lidos pelo alimento, então nada muda no que já foi registrado. Vêm da TACO; o que ela não analisou vem do USDA, e rótulos usam um alimento parecido (marca `me`). A necessidade diária é a DRI das National Academies, por sexo e idade. `dados/micros.py` refaz esses valores.

## 4. Relógio e Samsung Health
Página da web não acessa o Samsung Health. O caminho é relógio → Samsung Health → Health Connect (Android 14 ou mais novo) → **ponte** → este app.

1. O app cria uma chave de uso único e chama a ponte.
2. A ponte lê só o que a pessoa autorizou, comprime, cifra (AES-GCM) e devolve no próprio link de retorno.
3. O app abre, importa e descarta a chave.

A ponte não pede acesso à internet e só devolve dados para `aiatecs.github.io/nutricao/`. O Samsung Health não repassa músculo esquelético nem água ao Health Connect: esses dois entram por print (leitura no aparelho, com conferência) ou pelos arquivos CSV de "Baixar dados pessoais".

O total de passos do Health Connect ignora aplicativos fora da lista de prioridade do celular. A ponte compara com o total do próprio Samsung Health e usa o maior, sem somar os dois.

O mesmo treino ou cardio vindo de duas fontes conta uma vez. Do exercício é descontado o gasto de repouso, e os passos do cardio não são somados de novo.

## 5. Navegação
Hoje · Plano (dieta, receitas, compras, suplementos) · Registrar · Evolução (corpo, treino, cardio, bem-estar, relatório) · Assistente. Perfil, metas, calculadoras, banco de alimentos, integrações, lembretes, backup e privacidade ficam em Mais.

## 6. O que depende de fora
| Recurso | Depende de | Sem isso |
|---|---|---|
| Relógio | ponte instalada e Health Connect ligado | print, CSV ou à mão |
| Código de barras novo | Open Food Facts, pela internet | foto do rótulo ou digitar |
| Falar o que comeu | reconhecimento de voz do navegador, pela internet | escrever ou microfone do teclado |
| Perguntas livres à IA | chave da API da Anthropic, paga à parte | análise do próprio app, ou levar o resumo para a conversa com a Claude |
| Aviso com o app fechado | calendário do celular (arquivo .ics) | notificação só com o app aberto |

A TBCA exige licença paga para entrar em aplicativos. O banco usa TACO 4ª edição, USDA e rótulos; a TBCA fica como consulta para cadastro à mão.

## 7. Agora e depois
**Pronto:** tudo o que está nas telas.

**Próximas etapas:** sincronização automática e cifrada entre celular e computador (precisa de um servidor), mais marcas brasileiras no banco, histórico do relógio acima de 30 dias.

## 8. Regras que o código segue
- Meta alimentar só muda com aprovação da pessoa, e fica no histórico.
- Nunca sugere jejum para compensar, corte grande ou cardio como punição. Déficit limitado a 20% e nunca abaixo do metabolismo basal.
- Variação de poucos dias não vira ganho ou perda. Cada aparelho de bioimpedância tem histórico próprio, sem conversão entre eles.
- O que foi suposto pelo plano nunca aparece como se a pessoa tivesse confirmado.
- Dia registrado pela metade não entra nas médias. Quando falta dado, a tela diz o que falta.

## Fontes e licenças
TACO 4ª edição (NEPA/Unicamp) · USDA FoodData Central (domínio público) · rótulos dos fabricantes · Open Food Facts (ODbL, consultado ao vivo) · DRI das National Academies (necessidade diária de minerais e vitaminas) · Mona Sans (OFL 1.1) · Preact, jsPDF (MIT) · Tesseract.js, ZXing (Apache 2.0).
