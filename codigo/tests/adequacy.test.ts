import { test } from 'node:test'
import assert from 'node:assert/strict'
import { evaluate } from '../src/domain/adequacy'

const pro = 'Escrituras', personal = 'Fins de semana'

test('inadequada para qualquer uso nunca passa', () => {
  const i = { rating: 'inadequada' as const, byOccasion: { [pro]: 'adequada' as const, [personal]: 'adequada' as const } }
  assert.equal(evaluate(i, pro), 'inadequada')
  assert.equal(evaluate(i, personal), 'inadequada')
})
test('inadequada profissionalmente bloqueia o trabalho mesmo com classificação por ocasião', () => {
  const i = { rating: 'inadequadaPro' as const, byOccasion: { [pro]: 'adequada' as const, [personal]: 'adequada' as const } }
  assert.equal(evaluate(i, pro), 'inadequada')
  assert.equal(evaluate(i, personal), 'adequada')
})
test('só certas ocasiões: apenas as marcadas', () => {
  const i = { rating: 'soOcasioes' as const, byOccasion: { [personal]: 'adequada' as const } }
  assert.equal(evaluate(i, personal), 'adequada')
  assert.equal(evaluate(i, pro), 'inadequada')
})
test('classificação da ocasião prevalece sobre a geral', () => {
  assert.equal(evaluate({ rating: 'adequada', byOccasion: { [pro]: 'inadequada' } }, pro), 'inadequada')
  assert.equal(evaluate({ rating: 'pouco', byOccasion: { [pro]: 'adequada' } }, pro), 'adequada')
})
test('depende e sem classificação ficam por decidir', () => {
  assert.equal(evaluate({ rating: 'adequada', byOccasion: { [pro]: 'depende' } }, pro), 'porDecidir')
  assert.equal(evaluate({ rating: 'porDecidir', byOccasion: {} }, pro), 'porDecidir')
})
