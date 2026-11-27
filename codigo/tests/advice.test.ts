import { test } from 'node:test'
import assert from 'node:assert/strict'
import { checkItem, PAIRS } from '../src/domain/advice'
import { colorName, dominantColor } from '../src/domain/color'
import { COLORS, emptyItem } from '../src/domain/types'

test('nomes de cores típicas de roupa', () => {
  const cases: [number, number, number, string][] = [[10, 10, 10, 'Preto'], [245, 245, 242, 'Branco'], [31, 45, 80, 'Azul-marinho'], [169, 196, 224, 'Azul-claro'], [201, 180, 143, 'Bege'], [90, 59, 40, 'Castanho'], [58, 60, 64, 'Antracite'], [150, 150, 150, 'Cinzento'], [47, 90, 69, 'Verde'], [110, 25, 40, 'Bordô']]
  for (const [r, g, b, name] of cases) assert.equal(colorName(r, g, b), name, name)
})

const image = (paint: (x: number, y: number) => number[]) => {
  const d = new Uint8ClampedArray(50 * 50 * 4)
  for (let y = 0; y < 50; y++) for (let x = 0; x < 50; x++) d.set([...paint(x, y), 255], (y * 50 + x) * 4)
  return d
}
test('ignora o fundo e encontra a cor da peça', () => {
  const d = image((x, y) => (x > 15 && x < 35 && y > 12 && y < 40 ? [31, 45, 80] : [235, 232, 226]))
  assert.equal(dominantColor(d, 50, 50), 'Azul-marinho')
})
test('peça a encher a fotografia', () => {
  assert.equal(dominantColor(image(() => [90, 59, 40]), 50, 50), 'Castanho')
})
test('todas as cores têm sugestões válidas', () => {
  for (const c of COLORS) assert.ok(PAIRS[c]?.length && PAIRS[c].every((p) => COLORS.includes(p)), c)
})
test('o consultor respeita a classificação', () => {
  const i = { ...emptyItem(), rating: 'inadequadaPro' as const, liked: true }
  const text = checkItem(i, 'Angariação de imóveis').join(' ')
  assert.match(text, /^Inadequada para/)
  assert.match(text, /Gostar da peça não a torna adequada/)
})
