import { test } from 'node:test'
import assert from 'node:assert/strict'
import { propose, type Context } from '../src/domain/engine'
import { emptyItem, type Item } from '../src/domain/types'

const make = (id: string, category: string, color: string, extra: Partial<Item> = {}): Item => ({ ...emptyItem(), id, category, color, rating: 'adequada', ...extra })
const ctx = (extra: Partial<Context> = {}): Context => ({ occasion: 'Reunião com compradores', level: 'Business casual', season: 'Outono', exceptions: [], daysSinceWorn: {}, ...extra })
const base = [make('t', 'Camisas', 'Branco'), make('b', 'Calças clássicas', 'Azul-marinho'), make('s', 'Sapatos', 'Castanho')]
const ids = (r: ReturnType<typeof propose>) => r.looks.flatMap((l) => l.items.map((i) => i.id))

test('conjunto completo com o mínimo', () => {
  const r = propose(base, ctx())
  assert.equal(r.looks.length, 1)
  assert.deepEqual(ids(r).sort(), ['b', 's', 't'])
})
test('diz o que falta em vez de quebrar regras', () => {
  const r = propose([base[0], base[1], make('x', 'Sapatos', 'Preto', { rating: 'inadequada' })], ctx())
  assert.equal(r.looks.length, 0)
  assert.deepEqual(r.missing, ['calçado'])
})
test('nunca usa inadequadas, indisponíveis ou por classificar no trabalho', () => {
  const bad = [
    make('b1', 'Camisas', 'Azul-claro', { rating: 'inadequada' }),
    make('b2', 'Camisas', 'Azul-claro', { rating: 'inadequadaPro' }),
    make('b3', 'Camisas', 'Azul-claro', { availability: 'A lavar' }),
    make('b4', 'Camisas', 'Azul-claro', { rating: 'porDecidir' }),
    make('b5', 'Camisas', 'Azul-claro', { rating: 'soOcasioes' }),
    make('b6', 'Camisas', 'Azul-claro', { byOccasion: { 'Reunião com compradores': 'depende' } }),
  ]
  for (const season of ['Inverno', 'Primavera', 'Verão', 'Outono'])
    assert.ok(!ids(propose([...base, ...bad], ctx({ season }))).some((i) => i.startsWith('b') && i.length === 2))
})
test('pouco adequada só sem alternativa, com aviso', () => {
  const weak = make('w', 'Camisas', 'Azul-claro', { rating: 'pouco', liked: true })
  assert.ok(!ids(propose([...base, weak], ctx())).includes('w'))
  const r = propose([weak, base[1], base[2]], ctx())
  assert.ok(ids(r).includes('w'))
  assert.match(r.looks[0].warnings[0], /Pouco adequada/)
})
test('exceção autorizada entra assinalada; indisponível não tem exceção', () => {
  const sneakers = make('k', 'Sapatilhas', 'Branco', { rating: 'inadequadaPro', formality: 'Smart casual' })
  const r = propose([base[0], base[1], sneakers], ctx({ exceptions: ['k'] }))
  assert.ok(ids(r).includes('k'))
  assert.match(r.looks[0].warnings.join(), /Exceção/)
  const away = { ...sneakers, availability: 'Em arranjo' }
  assert.equal(propose([base[0], base[1], away], ctx({ exceptions: ['k'] })).looks.length, 0)
})
test('até três propostas distintas e sem repetir o que foi usado ontem', () => {
  const more = [...base, make('t2', 'Camisas', 'Azul-claro'), make('t3', 'Polos', 'Verde'), make('b2', 'Chinos', 'Bege'), make('s2', 'Botas', 'Castanho'), make('j', 'Blazers', 'Azul-marinho')]
  const r = propose(more, ctx({ level: 'Smart casual' }))
  assert.equal(r.looks.length, 3)
  const keys = r.looks.map((l) => l.items.map((i) => i.id).filter((i) => i[0] !== 'j').sort().join())
  assert.equal(new Set(keys).size, 3)
  const two = [...base, make('t2', 'Camisas', 'Branco')]
  assert.ok(propose(two, ctx({ daysSinceWorn: { t: 1 } })).looks[0].items.some((i) => i.id === 't2'))
})
test('cinto só se combinar com o calçado', () => {
  const r = propose([...base, make('c', 'Cintos', 'Preto')], ctx())
  assert.ok(!ids(r).includes('c'))
})
test('a peça escolhida entra em todas as propostas, mesmo havendo outra preferida', () => {
  const wardrobe = [...base, make('ch', 'Chinos', 'Bege'), make('bl', 'Blazers', 'Antracite'), make('ct', 'Cintos', 'Preto')]
  for (const anchor of ['ch', 'bl', 'ct', 't']) {
    const r = propose(wardrobe, ctx({ anchor }))
    assert.ok(r.looks.length > 0, anchor)
    assert.ok(r.looks.every((l) => l.items.some((i) => i.id === anchor)), anchor)
  }
  const blocked = propose([...base, make('x', 'Chinos', 'Bege', { rating: 'inadequada' })], ctx({ anchor: 'x' }))
  assert.equal(blocked.looks.length, 0)
})
