// Cada pessoa tem o seu app: mesmo código, dados separados.
// Nada pessoal fica aqui: idade, peso, metas e histórico só existem no aparelho.
const MUSCULOS = ['Glúteos', 'Posterior', 'Quadríceps', 'Adutores', 'Panturrilha', 'Peito', 'Costas', 'Ombros', 'Bíceps', 'Tríceps', 'Abdômen'];
export const VARIANTES = {
  juliana: {
    id: 'juliana', nome: 'Juliana', artigo: 'a', sexo: 'F', ciclo: true,
    banco: 'nutricao-juliana',
    treino: { chave: 'meutreino.v2', url: '../../meu-treino/', nome: 'Meu Treino' },
    musculos: MUSCULOS
  },
  rodrigo: {
    id: 'rodrigo', nome: 'Rodrigo', artigo: 'o', sexo: 'M', ciclo: false,
    banco: 'nutricao-rodrigo',
    treino: { chave: 'meutreino.rodrigo.v1', url: '../../meu-treino/rodrigo/', nome: 'Treino do Rodrigo' },
    musculos: MUSCULOS
  }
};
export const VERSAO = '1.1.0';
export function variante() {
  const v = (typeof document !== 'undefined' && document.documentElement.dataset.pessoa) || (typeof globalThis !== 'undefined' && globalThis.__PESSOA__) || 'juliana';
  return VARIANTES[v] || VARIANTES.juliana;
}
