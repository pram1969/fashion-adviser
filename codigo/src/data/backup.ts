import { emptyShopping, PRIORITIES, type Priority, type Shopping } from '../domain/shopping'
import { emptyItem, emptyProfile, RATINGS, type Exceptions, type Item, type Journal, type Photo, type Profile } from '../domain/types'
import { allData, getJournal, getValue, restore, setValue } from './db'

const toDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(r.result as string)
    r.onerror = () => reject(r.error)
    r.readAsDataURL(blob)
  })

function fromDataUrl(url: unknown): Blob {
  const m = typeof url === 'string' && /^data:(image\/(?:jpeg|png|webp));base64,(.*)$/.exec(url)
  if (!m) throw new Error('A cópia contém uma fotografia inválida.')
  return new Blob([Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0))], { type: m[1] })
}

export async function exportBackup() {
  const { items, photos, profile, journal } = await allData()
  const data = {
    app: 'fashion-adviser', version: 1, exportedAt: new Date().toISOString(), items, profile, ...journal, place: await getValue('place', null),
    shopping: await getValue('shopping', null),
    photos: await Promise.all(photos.map(async (p) => ({ id: p.id, full: await toDataUrl(p.full), thumb: await toDataUrl(p.thumb) }))),
  }
  const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `fashion-adviser-copia-${new Date().toISOString().slice(0, 10)}.json`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
  return items.length
}

// Garante que cada campo tem o tipo esperado, para uma cópia alterada não estragar a aplicação.
function clean<T extends object>(base: T, raw: any): T {
  const out: any = { ...base }
  for (const [key, def] of Object.entries(base)) {
    const v = raw?.[key]
    if (Array.isArray(def)) { if (Array.isArray(v)) out[key] = v.filter((x) => typeof x === 'string') }
    else if (def && typeof def === 'object') { if (v && typeof v === 'object') out[key] = v }
    else if (typeof v === typeof def) out[key] = v
  }
  return out
}

const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])

/** Cópias antigas não têm favoritos nem histórico: mantém-se o que já existe. */
function mergeJournal(current: Journal, data: any): Journal {
  const merge = <T extends { id: string; pieces: string[] }>(old: T[], raw: unknown, base: T): T[] => {
    const map = new Map(old.map((x) => [x.id, x]))
    for (const r of Array.isArray(raw) ? raw : []) {
      const entry = clean(base, r)
      if (entry.id && entry.pieces.length) map.set(entry.id, entry)
    }
    return [...map.values()]
  }
  const exceptions: Exceptions = { ...current.exceptions }
  for (const [occasion, ids] of Object.entries(data.exceptions ?? {}))
    exceptions[occasion] = [...new Set([...(exceptions[occasion] ?? []), ...strings(ids)])]
  const plan = { ...current.plan }
  for (const [date, raw] of Object.entries<any>(data.plan ?? {})) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || typeof raw?.occasion !== 'string') continue
    plan[date] = { occasion: raw.occasion, note: typeof raw.note === 'string' ? raw.note : '', pieces: raw.pieces ? strings(raw.pieces) : undefined }
  }
  return {
    plan,
    favorites: merge(current.favorites, data.favorites, { id: '', occasion: '', style: '', formality: '', pieces: [] as string[] }),
    history: merge(current.history, data.history, { id: '', date: '', occasion: '', pieces: [] as string[] }),
    exceptions,
  }
}

function mergeShopping(current: Shopping, raw: any): Shopping {
  const priority = (v: unknown): v is Priority => PRIORITIES.includes(v as Priority)
  const byId = <T extends { id: string; name: string; price: number }>(old: T[], list: unknown, valid: (x: T) => boolean) => {
    const map = new Map(old.map((x) => [x.id, x]))
    for (const x of Array.isArray(list) ? list : [])
      if (typeof x?.id === 'string' && typeof x.name === 'string' && Number.isFinite(x.price) && valid(x)) map.set(x.id, x)
    return [...map.values()]
  }
  const priorities = { ...current.priorities }
  for (const [id, v] of Object.entries(raw.priorities ?? {})) if (priority(v)) priorities[id] = v
  return {
    monthly: typeof raw.monthly === 'string' ? raw.monthly : current.monthly,
    perPiece: typeof raw.perPiece === 'string' ? raw.perPiece : current.perPiece,
    priorities,
    dismissed: [...new Set([...current.dismissed, ...strings(raw.dismissed)])],
    bought: byId(current.bought, raw.bought, (x) => typeof x.date === 'string'),
    wishes: byId(current.wishes, raw.wishes, (x) => priority(x.priority)),
  }
}

/** Junta a cópia aos dados atuais; peças com o mesmo identificador são substituídas. */
export async function importBackup(file: File) {
  let data: any
  try {
    data = JSON.parse(await file.text())
  } catch {
    throw new Error('O ficheiro não é uma cópia de segurança válida.')
  }
  if (data?.app !== 'fashion-adviser' || data.version !== 1 || !Array.isArray(data.items) || !Array.isArray(data.photos))
    throw new Error('O ficheiro não é uma cópia de segurança do Fashion Adviser.')

  const items: Item[] = data.items.map((raw: any) => {
    const item = clean(emptyItem(), raw)
    if (!item.id) throw new Error('A cópia contém uma peça incompleta.')
    if (!(item.rating in RATINGS)) item.rating = 'porDecidir'
    return item
  })
  const photos: Photo[] = data.photos.map((p: any) => ({ id: String(p.id), full: fromDataUrl(p.full), thumb: fromDataUrl(p.thumb) }))
  const profile: Profile | null = data.profile ? clean(emptyProfile(), data.profile) : null
  await restore(items, photos, profile, mergeJournal(await getJournal(), data))
  if (data.shopping) await setValue('shopping', mergeShopping({ ...emptyShopping(), ...(await getValue('shopping', {})) }, data.shopping))
  const place = data.place
  if (typeof place?.name === 'string' && Number.isFinite(place.lat) && Number.isFinite(place.lon))
    await setValue('place', { name: place.name, lat: place.lat, lon: place.lon })
  return items.length
}
