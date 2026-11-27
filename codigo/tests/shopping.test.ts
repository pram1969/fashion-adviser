import { test } from 'node:test'
import assert from 'node:assert/strict'
import { reminderUrl } from '../src/domain/reminder'
import { emptyShopping, shoppingList } from '../src/domain/shopping'
import { emptyItem, type Item } from '../src/domain/types'

const make = (id: string, category: string, color: string, extra: Partial<Item> = {}): Item => ({ ...emptyItem(), id, category, color, rating: 'adequada', ...extra })
const ids = (items: Item[], s = emptyShopping(), avoid: string[] = []) => shoppingList(items, s, avoid, '2026-11').list.map((x) => x.id)

test('peças existentes fecham lacunas; as inadequadas não contam', () => {
  assert.ok(ids([]).includes('camisa-branca'))
  const two = [make('1', 'Camisas', 'Branco'), make('2', 'Camisas', 'Branco')]
  assert.ok(!ids(two).includes('camisa-branca'))
  two[1].rating = 'inadequadaPro'
  assert.ok(ids(two).includes('camisa-branca'))
})
test('cinto acompanha a cor do calçado', () => {
  assert.ok(!ids([]).some((i) => i.startsWith('cinto')))
  assert.ok(ids([make('s', 'Sapatos', 'Preto')]).includes('cinto-Preto'))
})
test('calçado só fecha a lacuna da chuva se for impermeável', () => {
  assert.ok(ids([make('b', 'Botas', 'Castanho')]).includes('calcado-chuva'))
  assert.ok(!ids([make('b', 'Botas', 'Castanho', { waterproof: true })]).includes('calcado-chuva'))
})
test('cores a evitar não são aconselhadas', () => {
  assert.ok(!shoppingList([], emptyShopping(), ['Preto'], '2026-11').list.find((x) => x.id === 'sapatos')!.colors.includes('Preto'))
})
test('orçamento mensal, por peça, prioridade e retiradas', () => {
  const s = { ...emptyShopping(), monthly: '100', perPiece: '50', bought: [{ id: 'a', name: 'x', price: 40, date: '2026-11-02' }], priorities: { relogio: 'Essencial' as const }, dismissed: ['fato'] }
  const r = shoppingList([], s, [], '2026-11')
  assert.equal(r.remaining, 60)
  assert.equal(r.list.find((x) => x.id === 'relogio')!.priority, 'Essencial')
  assert.ok(!r.list.some((x) => x.id === 'fato'))
  assert.ok(r.list.find((x) => x.id === 'blazer')!.overPiece)
  assert.equal(r.list.filter((x) => x.fitsMonth).length, 1)
})
test('lembrete diário no calendário', () => {
  const url = new URL(reminderUrl('07:30', '2026-11-27', 'https://x/', 'Europe/Lisbon'))
  assert.equal(url.searchParams.get('dates'), '20261127T073000/20261127T074500')
  assert.equal(url.searchParams.get('recur'), 'RRULE:FREQ=DAILY')
})
