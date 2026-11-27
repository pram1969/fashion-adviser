import { PRO_OCCASIONS } from './types'

export const isoDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const parseDate = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d, 12) }
export const addDays = (iso: string, n: number) => { const d = parseDate(iso); d.setDate(d.getDate() + n); return isoDate(d) }
export const daysBetween = (from: string, to: string) => Math.round((parseDate(to).getTime() - parseDate(from).getTime()) / 864e5)
/** Segunda a domingo da semana que contém a data. */
export const weekOf = (iso: string) => {
  const monday = addDays(iso, -((parseDate(iso).getDay() + 6) % 7))
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i))
}
export const defaultOccasion = (iso: string) => ([0, 6].includes(parseDate(iso).getDay()) ? 'Fins de semana' : PRO_OCCASIONS[6])
export const longDate = (iso: string) => new Intl.DateTimeFormat('pt-PT', { weekday: 'long', day: 'numeric', month: 'long' }).format(parseDate(iso))
