import { DEFAULT_LEVEL, propose, screen, seasonOf, type Context, type Look } from './engine'
import type { Item, Journal, Profile } from './types'
import type { DayWeather } from './weather'
import { daysBetween, defaultOccasion, parseDate } from './week'

export interface DayPlan {
  date: string
  occasion: string
  note: string
  looks: Look[]
  /** Peças escolhidas para o dia: as guardadas pelo utilizador ou a primeira proposta. */
  pieces: string[]
  saved: boolean
  missing: string[]
  /** Peças que ficaram de fora só por não estarem classificadas. */
  unrated: number
}

/** Sugestões para uma sequência de dias, tendo em conta o que já foi usado ou previsto antes. */
export function planDays(dates: string[], items: Item[], journal: Journal, profile: Profile | undefined, weather: Record<string, DayWeather>): DayPlan[] {
  const used: { date: string; pieces: string[] }[] = [...journal.history]
  return dates.map((date) => {
    const entry = journal.plan[date]
    const occasion = entry?.occasion || defaultOccasion(date)
    const daysSinceWorn: Record<string, number> = {}
    for (const w of used.filter((w) => w.date < date))
      for (const id of w.pieces) daysSinceWorn[id] = Math.min(daysSinceWorn[id] ?? Infinity, daysBetween(w.date, date))
    const ctx: Context = {
      occasion, level: DEFAULT_LEVEL[occasion], season: seasonOf(parseDate(date)), exceptions: journal.exceptions[occasion] ?? [],
      daysSinceWorn, profile, weather: weather[date],
    }
    const { looks, missing, excluded } = propose(items, ctx)
    const unrated = excluded.filter((e) => e.reason === 'Por classificar para trabalho').length

    // uma escolha guardada deixa de valer se alguma peça já não puder ser usada
    const chosen = entry?.pieces?.map((id) => items.find((i) => i.id === id))
    const saved = !!chosen?.length && chosen.every(Boolean) && screen(chosen as Item[], ctx).excluded.length === 0
    // entre propostas, a que menos repete o que se vestiu nos dois dias anteriores
    const repeats = (l: Look) => l.items.filter((i) => daysSinceWorn[i.id] <= 2 && !['Sapatos', 'Botas', 'Cintos', 'Relógios', 'Blazers', 'Casacos'].includes(i.category)).length
    const best = [...looks].sort((a, b) => repeats(a) - repeats(b))[0]
    const pieces = saved ? entry!.pieces! : best?.items.map((i) => i.id) ?? []
    if (pieces.length) used.push({ date, pieces })
    return { date, occasion, note: entry?.note ?? '', looks, pieces, saved, missing, unrated }
  })
}
