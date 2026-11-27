import { evaluate } from './adequacy'
import { RATINGS, type Item } from './types'

const VERDICT = { adequada: 'Adequada', pouco: 'Pouco adequada', inadequada: 'Inadequada', porDecidir: 'Por decidir' }

export function checkItem(item: Item, occasion: string): string[] {
  const verdict = evaluate(item, occasion)
  const out = [`${VERDICT[verdict]} para «${occasion}», segundo a sua classificação.`]
  out.push(`Classificação geral: ${RATINGS[item.rating]}.`)
  if (item.reasons.length) out.push(`Motivos registados: ${item.reasons.join('; ')}.`)
  if (verdict === 'porDecidir') out.push('Edite a peça para a classificar. Até lá, não é sugerida para trabalho.')
  if (item.availability !== 'Disponível') out.push(`Neste momento não está disponível: ${item.availability.toLowerCase()}.`)
  if (item.condition === 'Danificada' || item.condition === 'Com uso visível') out.push(`Atenção ao estado: ${item.condition.toLowerCase()}.`)
  if (item.liked && verdict !== 'adequada') out.push('Gostar da peça não a torna adequada a esta ocasião.')
  return out
}

export const PAIRS: Record<string, string[]> = {
  'Preto': ['Branco', 'Cinzento', 'Bege'], 'Antracite': ['Branco', 'Azul-claro', 'Bordô'], 'Cinzento': ['Branco', 'Azul-marinho', 'Preto', 'Bordô'],
  'Branco': ['Azul-marinho', 'Antracite', 'Bege', 'Azul'], 'Bege': ['Azul-marinho', 'Branco', 'Castanho', 'Azul-claro', 'Verde'],
  'Castanho': ['Bege', 'Azul-claro', 'Branco', 'Azul-marinho'], 'Camel': ['Azul-marinho', 'Branco', 'Antracite'],
  'Azul-marinho': ['Branco', 'Azul-claro', 'Bege', 'Cinzento', 'Camel'], 'Azul': ['Branco', 'Bege', 'Cinzento', 'Castanho'],
  'Azul-claro': ['Azul-marinho', 'Bege', 'Antracite', 'Castanho'], 'Verde': ['Bege', 'Branco', 'Azul-marinho'],
  'Caqui': ['Branco', 'Azul-marinho', 'Castanho'], 'Bordô': ['Cinzento', 'Azul-marinho', 'Bege'], 'Vermelho': ['Azul-marinho', 'Cinzento', 'Branco'],
  'Rosa': ['Azul-marinho', 'Cinzento', 'Branco'], 'Amarelo': ['Azul-marinho', 'Cinzento', 'Branco'], 'Laranja': ['Azul-marinho', 'Bege', 'Branco'],
  'Roxo': ['Cinzento', 'Branco', 'Antracite'], 'Multicor': ['Branco', 'Azul-marinho', 'Antracite'],
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

export function professionalTips(items: Item[]): string[] {
  if (!items.length) return ['Registe primeiro as suas peças no guarda-roupa.']
  const out: string[] = []
  const unclassified = items.filter((i) => i.rating === 'porDecidir').length
  if (unclassified) out.push(`Classifique ${count(unclassified, 'peça', 'peças')} ainda por decidir.`)
  const worn = items.filter((i) => i.condition === 'Danificada' || i.condition === 'Com uso visível').length
  if (worn) out.push(`Reveja ${count(worn, 'peça', 'peças')} com sinais de uso ou danos antes de a levar a um cliente.`)
  const fit = items.filter((i) => i.rating === 'adequada' && i.availability === 'Disponível')
  const has = (...c: string[]) => fit.some((i) => c.includes(i.category))
  if (!has('Camisas')) out.push('Falta uma camisa classificada como adequada e disponível.')
  if (!has('Calças clássicas', 'Chinos', 'Fatos')) out.push('Faltam calças adequadas para trabalho.')
  if (!has('Sapatos', 'Botas')) out.push('Falta calçado adequado para trabalho.')
  if (!has('Blazers', 'Fatos')) out.push('Um blazer ou fato dá mais estrutura em reuniões e escrituras.')
  out.push('Antes de sair: roupa engomada, calçado limpo e cinto a condizer com o calçado.')
  return out
}
