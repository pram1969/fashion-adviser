import { evaluate } from './adequacy'
import type { Item } from './types'

export const PRIORITIES = ['Essencial', 'Recomendável', 'Opcional'] as const
export type Priority = (typeof PRIORITIES)[number]

export interface Purchase { id: string; name: string; price: number; date: string }
export interface Wish { id: string; name: string; price: number; priority: Priority }
export interface Shopping {
  monthly: string
  perPiece: string
  priorities: Record<string, Priority>
  dismissed: string[]
  bought: Purchase[]
  wishes: Wish[]
}
export const emptyShopping = (): Shopping => ({ monthly: '', perPiece: '', priorities: {}, dismissed: [], bought: [], wishes: [] })

interface Need {
  id: string
  name: string
  categories: string[]
  /** Se indicado, só contam peças destas cores. */
  match?: string[]
  colors: string[]
  want: number
  priority: Priority
  price: [number, number]
  why: string
  waterproof?: boolean
  /** Peça de uso pessoal: não tem de servir para trabalho. */
  casual?: boolean
}

// Um guarda-roupa de base para consultor imobiliário. Os preços são estimativas indicativas.
const NEEDS: Need[] = [
  { id: 'camisa-branca', name: 'Camisa branca', categories: ['Camisas'], match: ['Branco'], colors: ['Branco'], want: 2, priority: 'Essencial', price: [30, 60], why: 'Serve escrituras, CPCV e reuniões; combina com tudo. Duas permitem alternar com a lavagem.' },
  { id: 'camisa-azul', name: 'Camisa azul-clara', categories: ['Camisas'], match: ['Azul-claro'], colors: ['Azul-claro'], want: 1, priority: 'Essencial', price: [30, 60], why: 'Alternativa discreta à branca para o dia a dia profissional.' },
  { id: 'calcas', name: 'Calças clássicas ou chinos escuros', categories: ['Calças clássicas', 'Chinos'], match: ['Azul-marinho', 'Antracite', 'Cinzento', 'Preto'], colors: ['Azul-marinho', 'Antracite', 'Cinzento'], want: 2, priority: 'Essencial', price: [40, 90], why: 'Base dos conjuntos de trabalho.' },
  { id: 'blazer', name: 'Blazer escuro', categories: ['Blazers'], match: ['Azul-marinho', 'Antracite', 'Cinzento', 'Preto'], colors: ['Azul-marinho', 'Antracite'], want: 1, priority: 'Essencial', price: [90, 200], why: 'Sobe de imediato o nível de um conjunto em angariações e reuniões.' },
  { id: 'fato', name: 'Fato', categories: ['Fatos'], match: ['Azul-marinho', 'Antracite', 'Cinzento', 'Preto'], colors: ['Azul-marinho', 'Antracite'], want: 1, priority: 'Essencial', price: [180, 400], why: 'Para escrituras e ocasiões formais.' },
  { id: 'sapatos', name: 'Sapatos', categories: ['Sapatos'], colors: ['Castanho', 'Preto'], want: 2, priority: 'Essencial', price: [70, 160], why: 'Dois pares permitem alternar e duram mais.' },
  { id: 'calcado-chuva', name: 'Calçado impermeável', categories: ['Sapatos', 'Botas'], colors: ['Castanho', 'Preto'], want: 1, priority: 'Essencial', price: [80, 170], waterproof: true, why: 'Visitas a imóveis em dias de chuva.' },
  { id: 'casaco-chuva', name: 'Casaco impermeável', categories: ['Casacos'], colors: ['Azul-marinho', 'Antracite', 'Camel'], want: 1, priority: 'Essencial', price: [80, 200], waterproof: true, why: 'Proteção da chuva sem perder apresentação.' },
  { id: 'chinos-claros', name: 'Chinos claros', categories: ['Chinos'], match: ['Bege', 'Caqui', 'Camel'], colors: ['Bege', 'Caqui'], want: 1, priority: 'Recomendável', price: [30, 70], why: 'Visitas e contextos smart casual.' },
  { id: 'malha', name: 'Camisola de malha', categories: ['Camisolas'], colors: ['Azul-marinho', 'Cinzento', 'Camel'], want: 1, priority: 'Recomendável', price: [30, 80], why: 'Camada para dias frios, sobre camisa.' },
  { id: 'polos', name: 'Polo liso', categories: ['Polos'], colors: ['Azul-marinho', 'Branco', 'Verde'], want: 2, priority: 'Recomendável', price: [20, 50], why: 'Dias quentes e visitas informais.' },
  { id: 'jeans', name: 'Jeans escuros', categories: ['Jeans'], match: ['Azul-marinho', 'Azul', 'Preto', 'Antracite'], colors: ['Azul-marinho', 'Azul'], want: 1, priority: 'Recomendável', price: [40, 90], casual: true, why: 'Fins de semana e contextos casuais elegantes.' },
  { id: 'relogio', name: 'Relógio discreto', categories: ['Relógios'], colors: ['Preto', 'Castanho'], want: 1, priority: 'Opcional', price: [80, 250], why: 'Remate sóbrio num conjunto profissional.' },
  { id: 'sapatilhas', name: 'Sapatilhas lisas', categories: ['Sapatilhas'], colors: ['Branco', 'Azul-marinho'], want: 1, priority: 'Opcional', price: [60, 120], casual: true, why: 'Conforto fora do trabalho.' },
]

export interface Suggestion {
  id: string
  name: string
  colors: string[]
  priority: Priority
  price?: [number, number]
  estimate: number
  why: string
  have: number
  want: number
  own: boolean
  overPiece: boolean
  fitsMonth?: boolean
}

const usable = (i: Item, casual?: boolean) =>
  i.availability !== 'Arquivada' && i.condition !== 'Danificada' && evaluate(i, casual ? 'Casual diário' : 'Reuniões profissionais') !== 'inadequada'

function gaps(items: Item[], avoid: string[]) {
  const needs = [...NEEDS]
  // um cinto por cada cor de calçado formal que o utilizador tem
  for (const color of ['Castanho', 'Preto']) {
    const shoes = items.some((i) => ['Sapatos', 'Botas'].includes(i.category) && i.color === color && usable(i))
    if (shoes) needs.splice(6, 0, { id: `cinto-${color}`, name: `Cinto ${color.toLowerCase()}`, categories: ['Cintos'], match: [color], colors: [color], want: 1, priority: 'Essencial', price: [20, 45], why: `Tem calçado ${color.toLowerCase()}: o cinto deve acompanhar.` })
  }
  return needs.flatMap((n) => {
    const owned = items.filter((i) => n.categories.includes(i.category) && (!n.match || n.match.includes(i.color)) && (!n.waterproof || i.waterproof) && usable(i, n.casual))
    if (owned.length >= n.want) return []
    const preferred = n.colors.filter((c) => !avoid.includes(c))
    const fresh = preferred.filter((c) => !owned.some((i) => i.color === c))
    return [{ ...n, have: owned.length, colors: fresh.length ? fresh : preferred.length ? preferred : n.colors }]
  })
}

const number = (v: string) => { const n = Number(v.replace(',', '.')); return v.trim() && Number.isFinite(n) && n >= 0 ? n : undefined }
export const spentIn = (s: Shopping, month: string) => s.bought.filter((b) => b.date.startsWith(month)).reduce((a, b) => a + b.price, 0)

/** Lista ordenada por prioridade, assinalando o que cabe no orçamento que resta este mês. */
export function shoppingList(items: Item[], shopping: Shopping, avoid: string[], month: string) {
  const perPiece = number(shopping.perPiece), monthly = number(shopping.monthly)
  const list: Suggestion[] = [
    ...gaps(items, avoid).filter((g) => !shopping.dismissed.includes(g.id)).map((g) => ({
      id: g.id, name: g.name, colors: g.colors, priority: shopping.priorities[g.id] ?? g.priority, price: g.price,
      estimate: Math.round((g.price[0] + g.price[1]) / 2), why: g.why, have: g.have, want: g.want, own: false,
      overPiece: perPiece !== undefined && g.price[0] > perPiece,
    })),
    ...shopping.wishes.map((w) => ({ id: w.id, name: w.name, colors: [], priority: w.priority, estimate: w.price, why: 'Acrescentada por si.', have: 0, want: 1, own: true, overPiece: perPiece !== undefined && w.price > perPiece })),
  ].sort((a, b) => PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority))

  const spent = spentIn(shopping, month)
  let left = monthly === undefined ? undefined : monthly - spent
  if (left !== undefined)
    for (const s of list) {
      // com limite por peça, conta-se comprar dentro dele
      const cost = perPiece !== undefined && !s.own ? Math.min(s.estimate, perPiece) : s.estimate
      s.fitsMonth = !s.overPiece && cost <= left
      if (s.fitsMonth) left -= cost
    }
  return { list, spent, remaining: monthly === undefined ? undefined : monthly - spent }
}
