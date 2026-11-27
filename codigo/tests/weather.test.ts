import { test } from 'node:test'
import assert from 'node:assert/strict'
import { propose, type Context } from '../src/domain/engine'
import { planDays } from '../src/domain/planner'
import { emptyItem, type Item, type Journal } from '../src/domain/types'
import type { DayWeather } from '../src/domain/weather'
import { weekOf } from '../src/domain/week'
import { parseForecast } from '../src/services/weather'

const make = (id: string, category: string, color: string, extra: Partial<Item> = {}): Item => ({ ...emptyItem(), id, category, color, rating: 'adequada', ...extra })
const day = (t: number, rain = false): DayWeather => ({ min: t, max: t, feelsMin: t, feelsMax: t, rain })
const ctx = (weather: DayWeather): Context => ({ occasion: 'Reuniões profissionais', level: 'Business casual', season: 'Outono', exceptions: [], daysSinceWorn: {}, weather })
const wardrobe = [make('t', 'Camisas', 'Branco'), make('b', 'Chinos', 'Bege'), make('s', 'Sapatos', 'Castanho'), make('w', 'Botas', 'Castanho', { waterproof: true }), make('c', 'Casacos', 'Azul-marinho', { waterproof: true }), make('k', 'Camisolas', 'Cinzento')]
const first = (w: DayWeather) => propose(wardrobe, ctx(w)).looks[0].items.map((i) => i.id)

test('chuva: calçado impermeável e casaco', () => {
  const ids = first(day(14, true))
  assert.ok(ids.includes('w') && ids.includes('c'), ids.join())
})
test('frio acrescenta camadas; calor retira-as', () => {
  assert.ok(first(day(5)).includes('c'))
  const hot = first(day(29))
  assert.ok(!hot.includes('c') && !hot.includes('k'), hot.join())
})
test('chuva sem calçado impermeável gera aviso', () => {
  const r = propose(wardrobe.filter((i) => i.id !== 'w'), ctx(day(14, true)))
  assert.match(r.looks[0].warnings.join(), /impermeável/)
})
test('semana de segunda a domingo', () => {
  const w = weekOf('2026-11-27')
  assert.equal(w[0], '2026-11-23'); assert.equal(w[6], '2026-11-29')
})
test('a semana alterna as camisas e respeita a escolha guardada', () => {
  const items = [make('t1', 'Camisas', 'Branco'), make('t2', 'Camisas', 'Azul-claro'), make('b', 'Chinos', 'Bege'), make('s', 'Sapatos', 'Castanho')]
  const journal: Journal = { favorites: [], history: [], exceptions: {}, plan: {} }
  const dates = ['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26']
  const tops = planDays(dates, items, journal, undefined, {}).map((d) => d.pieces.find((i) => i[0] === 't'))
  for (let i = 1; i < tops.length; i++) assert.notEqual(tops[i], tops[i - 1], tops.join())
  journal.plan['2026-11-23'] = { occasion: 'Escrituras', note: '', pieces: ['t2', 'b', 's'] }
  const [d] = planDays(dates, items, journal, undefined, {})
  assert.ok(d.saved); assert.deepEqual(d.pieces, ['t2', 'b', 's'])
  items[1].availability = 'A lavar'
  assert.equal(planDays(dates, items, journal, undefined, {})[0].saved, false)
})
test('lê a resposta do serviço e ignora dias sem temperatura', () => {
  const days = parseForecast({ time: ['2026-11-27', '2026-11-28'], temperature_2m_min: [8, null], temperature_2m_max: [15, null], precipitation_sum: [3, 0] })
  assert.deepEqual(Object.keys(days), ['2026-11-27'])
  assert.equal(days['2026-11-27'].rain, true)
})
