import { test } from 'node:test'
import assert from 'node:assert/strict'
import { evaluate } from '../src/domain/adequacy'
import { DEFAULT_LEVEL, propose, type Context } from '../src/domain/engine'
import { planDays } from '../src/domain/planner'
import { AVAILABILITY, CATEGORIES, COLORS, emptyItem, FORMALITY, OCCASION_RATINGS, PRO_OCCASIONS, PERSONAL_OCCASIONS, RATINGS, SEASONS, type Item, type OccasionRating, type Rating } from '../src/domain/types'

let seed = 1
const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647
const pick = <T>(list: readonly T[]) => list[Math.floor(random() * list.length)]
const ALL = [...PRO_OCCASIONS, ...PERSONAL_OCCASIONS]
const wardrobe = (n: number): Item[] => Array.from({ length: n }, (_, i) => ({
  ...emptyItem(), id: `p${i}`, category: pick(CATEGORIES), color: pick(COLORS),
  formality: random() < 0.3 ? pick(FORMALITY) : '', seasons: random() < 0.2 ? [pick(SEASONS)] : [],
  availability: random() < 0.15 ? pick(AVAILABILITY) : 'Disponível', waterproof: random() < 0.2,
  rating: pick(Object.keys(RATINGS)) as Rating,
  byOccasion: random() < 0.3 ? { [pick(ALL)]: pick(Object.keys(OCCASION_RATINGS)) as OccasionRating } : {},
}))

test('invariantes do motor em 3000 guarda-roupas aleatórios', () => {
  let looksChecked = 0
  for (let n = 0; n < 3000; n++) {
    const items = wardrobe(3 + Math.floor(random() * 30))
    const occasion = pick(ALL)
    const t = Math.floor(random() * 35)
    const ctx: Context = {
      occasion, level: random() < 0.5 ? DEFAULT_LEVEL[occasion] : pick(FORMALITY), season: pick(SEASONS),
      exceptions: [], daysSinceWorn: {}, anchor: random() < 0.2 ? pick(items).id : undefined,
      weather: random() < 0.5 ? { min: t, max: t + 5, feelsMin: t, feelsMax: t + 5, rain: random() < 0.5 } : undefined,
    }
    for (const look of propose(items, ctx).looks) {
      looksChecked++
      const where = `caso ${n} (${occasion})`
      const count = (...c: string[]) => look.items.filter((i) => c.includes(i.category)).length
      assert.equal(new Set(look.items.map((i) => i.id)).size, look.items.length, `peça repetida, ${where}`)
      assert.equal(count('Camisas', 'Polos', 'T-shirts'), 1, `parte de cima, ${where}`)
      assert.equal(count('Sapatos', 'Sapatilhas', 'Botas'), 1, `calçado, ${where}`)
      assert.equal(count('Calças clássicas', 'Chinos', 'Jeans', 'Fatos'), 1, `calças ou fato, ${where}`)
      if (ctx.anchor) assert.ok(look.items.some((i) => i.id === ctx.anchor), `peça escolhida, ${where}`)
      for (const i of look.items) {
        assert.equal(i.availability, 'Disponível', where)
        assert.notEqual(evaluate(i, occasion), 'inadequada', `inadequada, ${where}`)
        if (PRO_OCCASIONS.includes(occasion)) assert.notEqual(evaluate(i, occasion), 'porDecidir', `por classificar, ${where}`)
      }
    }
  }
  assert.ok(looksChecked > 500, `${looksChecked}`)
})

test('semana com 300 peças em tempo aceitável', () => {
  const items = wardrobe(300).map((i) => ({ ...i, rating: 'adequada' as const, byOccasion: {}, availability: 'Disponível' }))
  const dates = Array.from({ length: 7 }, (_, i) => `2026-11-${23 + i}`)
  const start = performance.now()
  planDays(dates, items, { favorites: [], history: [], exceptions: {}, plan: {} }, undefined, {})
  const ms = performance.now() - start
  console.log(`semana com 300 peças: ${Math.round(ms)} ms`)
  assert.ok(ms < 3000)
})
