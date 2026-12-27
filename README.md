# Nutrição

Dois aplicativos individuais de nutrição esportiva e composição corporal, com o mesmo código e dados totalmente separados. Funcionam no navegador, instalam na tela inicial do Android e abrem sem internet.

- Site: `https://aiatecs.github.io/nutricao/`
- Cada pessoa instala só o seu: `/juliana/` ou `/rodrigo/`

**Nenhum dado pessoal fica neste repositório.** Refeições, metas, avaliações e fotos existem só no aparelho de cada um. A pasta `cifrado` guarda o ponto de partida de cada pessoa, fechado com senha (AES-256, chave derivada com PBKDF2 de 1 milhão de rodadas); sem a senha, não há o que ler.

## Como mexer

```
npm install
npm test          # contas, trocas, receitas, contagem automática, fala, outras opções de refeição, integração com o treino, ponte Java e JavaScript
npm run build     # gera docs/, que é o que o GitHub Pages publica
```

Pastas: `src/dominio` (contas, sem tela), `src/telas` e `src/ui` (interface), `src/lib` (banco local, datas, criptografia), `src/web` (páginas, offline, ícones), `dados` (banco de alimentos), `ponte` (aplicativo Android que lê o Health Connect), `test`.

A ponte tem um teste em emulador (Android 14, 15 e 16) que percorre o site publicado, a permissão do Health Connect e a volta ao app: aba Actions, "Teste da ponte em Android". Os dados são inventados.

O desenho completo está em [ARQUITETURA.md](ARQUITETURA.md).
