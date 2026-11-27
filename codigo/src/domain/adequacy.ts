import { PRO_OCCASIONS, type Item } from './types'

export type Verdict = 'adequada' | 'pouco' | 'inadequada' | 'porDecidir'

/** Adequação de uma peça a uma ocasião. O gosto e a disponibilidade não entram aqui. */
export function evaluate(item: Pick<Item, 'rating' | 'byOccasion'>, occasion: string): Verdict {
  const professional = PRO_OCCASIONS.includes(occasion)
  if (item.rating === 'inadequada') return 'inadequada'
  if (professional && item.rating === 'inadequadaPro') return 'inadequada'

  const specific = item.byOccasion[occasion]
  if (specific === 'depende') return 'porDecidir'
  if (specific) return specific

  switch (item.rating) {
    case 'adequada': return 'adequada'
    case 'pouco': return 'pouco'
    case 'soOcasioes': return 'inadequada'
    case 'inadequadaPro': return 'porDecidir' // ocasião pessoal ainda não classificada
    default: return 'porDecidir'
  }
}
