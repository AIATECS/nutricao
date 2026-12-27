// Abre um pacote com a senha, para atualizar. O resultado tem dados pessoais: grave FORA deste repositório.
// uso: node ferramentas/abre_inicio.mjs cifrado/pessoa.bin SENHA > /tmp/dados.json
import { readFileSync } from 'node:fs'; import { abreCaixa, chaveDeSenha } from '../src/lib/cripto.js';
const b = new Uint8Array(readFileSync(process.argv[2])), s = process.argv[3].toUpperCase().replace(/[^A-Z0-9]/g, ''); console.log(await abreCaixa(b.slice(16), await chaveDeSenha(s, b.slice(0, 16), 1000000)));
