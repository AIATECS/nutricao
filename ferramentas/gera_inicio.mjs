// Gera o link particular de primeiro acesso a partir de um arquivo que fica FORA deste repositório.
// uso: node ferramentas/gera_inicio.mjs dados.json https://endereco/nutricao/
import { readFileSync } from 'node:fs'; import { empacota, desempacota } from '../src/dominio/envio.js';
const o = JSON.parse(readFileSync(process.argv[2], 'utf8')), c = await empacota(o); const volta = await desempacota(c); if (JSON.stringify(volta) !== JSON.stringify(o)) throw new Error('não confere'); console.log(`${process.argv[3]}${o.p}/#inicio=${c}`);
