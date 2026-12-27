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
- Dia registrado pela metade não entra nas médias. Quando falta dado, a tela diz o que falta.

## Fontes e licenças
TACO 4ª edição (NEPA/Unicamp) · USDA FoodData Central (domínio público) · rótulos dos fabricantes · Open Food Facts (ODbL, consultado ao vivo) · Mona Sans (OFL 1.1) · Preact, jsPDF (MIT) · Tesseract.js, ZXing (Apache 2.0).
