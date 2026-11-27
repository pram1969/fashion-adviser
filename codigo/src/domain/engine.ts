import { evaluate } from './adequacy'
import { PRO_OCCASIONS, type Item, type Profile } from './types'
import { advise, isCold, isCool, isHot, isWindy, type DayWeather } from './weather'

export type Style = 'Clássica' | 'Moderna' | 'Descontraída'
export const STYLES: Style[] = ['Clássica', 'Moderna', 'Descontraída']

// 5 = formal, 1 = casual (mesma ordem que FORMALITY)
export const LEVELS: Record<string, number> = { 'Formal': 5, 'Business casual': 4, 'Smart casual': 3, 'Casual elegante': 2, 'Casual': 1 }

export const DEFAULT_LEVEL: Record<string, string> = {
  'Angariação de imóveis': 'Business casual', 'Reunião com proprietários': 'Business casual', 'Reunião com compradores': 'Business casual',
  'Visitas a apartamentos': 'Smart casual', 'Visitas a moradias': 'Smart casual', 'Apresentação de empreendimentos': 'Business casual',
  'Reuniões profissionais': 'Business casual', 'Assinaturas de CPCV': 'Business casual', 'Escrituras': 'Formal', 'Eventos e networking': 'Business casual',
  'Casual diário': 'Casual', 'Almoços e jantares': 'Casual elegante', 'Eventos sociais': 'Smart casual', 'Fins de semana': 'Casual',
  'Férias': 'Casual', 'Ocasiões especiais': 'Business casual',
}

const CATEGORY_LEVEL: Record<string, number> = {
  'Camisas': 3.5, 'Polos': 2.5, 'T-shirts': 1, 'Camisolas': 2.5, 'Blazers': 4, 'Casacos': 3, 'Fatos': 5,
  'Calças clássicas': 4, 'Chinos': 3, 'Jeans': 2, 'Sapatos': 4, 'Sapatilhas': 1.5, 'Botas': 2.5,
}

type Slot = 'top' | 'knit' | 'jacket' | 'coat' | 'suit' | 'bottom' | 'shoes' | 'belt' | 'watch' | 'extra'
const SLOT: Record<string, Slot> = {
  'Camisas': 'top', 'Polos': 'top', 'T-shirts': 'top', 'Camisolas': 'knit', 'Blazers': 'jacket', 'Casacos': 'coat', 'Fatos': 'suit',
  'Calças clássicas': 'bottom', 'Chinos': 'bottom', 'Jeans': 'bottom', 'Sapatos': 'shoes', 'Sapatilhas': 'shoes', 'Botas': 'shoes',
  'Cintos': 'belt', 'Relógios': 'watch', 'Acessórios': 'extra',
}

const NEUTRALS = ['Preto', 'Antracite', 'Cinzento', 'Branco', 'Bege', 'Castanho', 'Camel', 'Azul-marinho', 'Azul-claro', 'Caqui']

export const levelOf = (i: Item) => LEVELS[i.formality] ?? CATEGORY_LEVEL[i.category] ?? 3
export const levelName = (n: number) => Object.keys(LEVELS).find((k) => LEVELS[k] === Math.round(n)) ?? 'Smart casual'

export const seasonOf = (date: Date) => ['Inverno', 'Inverno', 'Primavera', 'Primavera', 'Primavera', 'Verão', 'Verão', 'Verão', 'Outono', 'Outono', 'Outono', 'Inverno'][date.getMonth()]

export interface Context {
  occasion: string
  level: string
  season: string
  /** Peças que o utilizador autorizou como exceção para esta ocasião. */
  exceptions: string[]
  /** Dias desde a última utilização, por peça. */
  daysSinceWorn: Record<string, number>
  profile?: Pick<Profile, 'likedColors' | 'avoidColors'>
  /** Peça que tem de entrar em todas as propostas. */
  anchor?: string
  weather?: DayWeather
}

interface Candidate { item: Item; slot: Slot; weak: boolean; warning?: string }

export interface Excluded { item: Item; reason: string; canAuthorize: boolean }

/** Aplica disponibilidade e adequação antes de qualquer consideração de cor ou estilo. */
export function screen(items: Item[], ctx: Context): { allowed: Candidate[]; excluded: Excluded[] } {
  const professional = PRO_OCCASIONS.includes(ctx.occasion)
  const allowed: Candidate[] = []
  const excluded: Excluded[] = []
  for (const item of items) {
    const slot = SLOT[item.category]
    if (!slot) continue
    if (item.availability !== 'Disponível') { excluded.push({ item, reason: item.availability, canAuthorize: false }); continue }
    const verdict = evaluate(item, ctx.occasion)
    const blocked = verdict === 'inadequada' ? 'Inadequada para esta ocasião' : verdict === 'porDecidir' && professional ? 'Por classificar para trabalho' : ''
    if (blocked) {
      if (ctx.exceptions.includes(item.id)) allowed.push({ item, slot, weak: false, warning: 'Exceção autorizada por si' })
      else excluded.push({ item, reason: blocked, canAuthorize: true })
      continue
    }
    const excepted = ctx.exceptions.includes(item.id)
    allowed.push({
      item, slot,
      weak: verdict === 'pouco' && !excepted,
      warning: verdict === 'pouco' ? (excepted ? 'Exceção autorizada por si' : 'Pouco adequada, usada por falta de alternativa') : verdict === 'porDecidir' ? 'Ainda por classificar' : undefined,
    })
  }
  return { allowed, excluded }
}

export interface Look {
  style: Style
  items: Item[]
  formality: string
  reasons: string[]
  warnings: string[]
  score: number
}

function itemScore(i: Item, ctx: Context): number {
  let s = -Math.abs(levelOf(i) - LEVELS[ctx.level]) * 4
  if (i.seasons.length && !i.seasons.includes(ctx.season)) s -= 5
  const days = ctx.daysSinceWorn[i.id]
  if (days !== undefined && days < 7) s -= (7 - days) * (SLOT[i.category] === 'top' ? 1.4 : 0.6)
  const w = ctx.weather
  if (w) {
    const slot = SLOT[i.category]
    if (w.rain && slot === 'shoes') s += i.waterproof ? 8 : i.category === 'Sapatilhas' ? -4 : -1
    if (w.rain && slot === 'coat') s += i.waterproof ? 8 : 0
    if (isHot(w)) {
      if (/linho|algod/i.test(i.material)) s += 2
      if (/l[ãa]\b|caxemira|fazenda/i.test(i.material)) s -= 4
      if (slot === 'top' && ['Branco', 'Azul-claro', 'Bege', 'Rosa', 'Amarelo'].includes(i.color)) s += 1.5
      if (slot === 'shoes' && i.category === 'Botas') s -= 4
    }
  }
  if (ctx.profile?.avoidColors.includes(i.color)) s -= 3
  if (ctx.profile?.likedColors.includes(i.color)) s += 1
  if (i.liked) s += 0.5
  if (i.condition === 'Danificada') s -= 6
  if (i.condition === 'Com uso visível') s -= 1
  return s
}

const accentsOf = (items: Item[]) => [...new Set(items.map((i) => i.color).filter((c) => !NEUTRALS.includes(c)))]

function colorScore(items: Item[]): number {
  const clothes = items.filter((i) => !['Relógios', 'Acessórios'].includes(i.category))
  const accents = accentsOf(clothes.filter((i) => !(i.category === 'Jeans' && i.color === 'Azul')))
  let s = accents.length <= 1 ? 4 : accents.length === 2 ? 0 : -8
  const patterned = clothes.filter((i) => i.pattern && !['Liso', 'Texturado'].includes(i.pattern)).length
  if (patterned > 1) s -= 6
  const top = clothes.find((i) => SLOT[i.category] === 'top')
  const bottom = clothes.find((i) => SLOT[i.category] === 'bottom')
  if (top && bottom) {
    if (top.color !== bottom.color) s += 2
    else if (!NEUTRALS.includes(top.color)) s -= 5
  }
  const shoes = clothes.find((i) => SLOT[i.category] === 'shoes')
  const belt = clothes.find((i) => i.category === 'Cintos')
  if (shoes && belt) s += shoes.color === belt.color ? 3 : -3
  const has = (c: string) => clothes.some((i) => i.color === c)
  if (has('Preto') && has('Castanho')) s -= 2
  return s
}

function styleScore(style: Style, items: Item[]): number {
  const clothes = items.filter((i) => SLOT[i.category] !== 'watch' && SLOT[i.category] !== 'extra')
  const mean = clothes.reduce((a, i) => a + levelOf(i), 0) / clothes.length
  const plain = clothes.filter((i) => !i.pattern || i.pattern === 'Liso').length / clothes.length
  const has = (...cats: string[]) => clothes.some((i) => cats.includes(i.category))
  if (style === 'Clássica') return mean * 2 + plain * 3 + (has('Camisas') ? 2 : 0) + (has('Sapatos') ? 2 : 0) - (has('Sapatilhas', 'T-shirts') ? 4 : 0) - accentsOf(clothes).length
  if (style === 'Moderna') return (has('Chinos', 'Blazers') ? 3 : 0) + (has('Polos', 'Camisolas', 'Botas') ? 2 : 0) + (accentsOf(clothes).length === 1 ? 3 : 0)
  return -mean * 2 + (has('Jeans', 'Chinos') ? 2 : 0) + (has('Polos', 'T-shirts', 'Sapatilhas') ? 2 : 0) - (has('Fatos') ? 6 : 0)
}

function describeReasons(items: Item[], style: Style, ctx: Context): string[] {
  const out: string[] = []
  const accents = accentsOf(items.filter((i) => i.category !== 'Relógios' && i.category !== 'Acessórios'))
  if (accents.length === 0) out.push('Cores neutras, fáceis de conjugar entre si.')
  else if (accents.length === 1) out.push(`Base neutra com um único apontamento de cor (${accents[0].toLowerCase()}).`)
  else out.push(`Junta várias cores (${accents.join(', ').toLowerCase()}). Confirme ao espelho.`)
  const gap = items.reduce((a, i) => Math.max(a, Math.abs(levelOf(i) - LEVELS[ctx.level])), 0)
  out.push(gap <= 1 ? `Peças próximas do nível ${ctx.level.toLowerCase()}.` : `Algumas peças afastam-se do nível ${ctx.level.toLowerCase()}.`)
  const offSeason = items.filter((i) => i.seasons.length && !i.seasons.includes(ctx.season))
  out.push(offSeason.length ? `Inclui peças marcadas para outra estação: ${offSeason.map((i) => i.category.toLowerCase()).join(', ')}.` : `Sem peças de outra estação (${ctx.season.toLowerCase()}).`)
  const shoes = items.find((i) => SLOT[i.category] === 'shoes')
  const belt = items.find((i) => i.category === 'Cintos')
  if (shoes && belt && shoes.color === belt.color) out.push('Cinto e calçado da mesma cor.')
  out.push({ 'Clássica': 'Linha sóbria e tradicional.', 'Moderna': 'Linha atual, menos rígida.', 'Descontraída': 'Linha mais leve dentro do que a ocasião permite.' }[style])
  return out
}

/** Até três propostas, só com peças do guarda-roupa. */
export function propose(items: Item[], ctx: Context): { looks: Look[]; missing: string[]; excluded: Excluded[] } {
  const target = LEVELS[ctx.level]
  const { allowed, excluded } = screen(items, ctx)

  // Peças muito distantes da formalidade pedida ficam de fora.
  const near = allowed.filter((c) => ['belt', 'watch', 'extra', 'coat'].includes(c.slot) || Math.abs(levelOf(c.item) - target) <= 2)
  const anchor = near.find((c) => c.item.id === ctx.anchor)
  if (ctx.anchor && !anchor) return { looks: [], missing: ['essa peça não pode ser usada nesta ocasião e formalidade'], excluded }
  const pool = (slot: Slot, max = 8) => {
    if (anchor?.slot === slot) return [anchor]
    // um fato e umas calças não entram no mesmo conjunto
    if ((anchor?.slot === 'suit' && slot === 'bottom') || (anchor?.slot === 'bottom' && slot === 'suit') || (anchor?.slot === 'jacket' && slot === 'suit')) return []
    const all = near.filter((c) => c.slot === slot)
    const strong = all.filter((c) => !c.weak)
    return (strong.length ? strong : all).sort((a, b) => itemScore(b.item, ctx) - itemScore(a.item, ctx)).slice(0, max)
  }
  let tops = pool('top')
  if (anchor?.slot === 'suit') tops = tops.filter((c) => c.item.category === 'Camisas')
  const bottoms = pool('bottom'), shoes = pool('shoes', 6), suits = pool('suit', 4)

  const missing: string[] = []
  if (!tops.length) missing.push('camisa, polo ou t-shirt')
  if (!bottoms.length && !suits.length) missing.push('calças')
  if (!shoes.length) missing.push('calçado')
  if (missing.length) return { looks: [], missing, excluded }

  // com previsão, é a temperatura do dia que manda; sem ela, a estação
  const w = ctx.weather
  const cold = w ? isCool(w) : ctx.season === 'Inverno' || ctx.season === 'Outono'
  const warm = w ? isHot(w) && !isCool(w) : ctx.season === 'Verão'
  const needsCoat = w ? isCold(w) || w.rain || (isWindy(w) && cold) : ctx.season === 'Inverno'
  // camadas opcionais, exceto quando são a peça escolhida
  const layer = (slot: Slot, max: number, inSeason: boolean): (Candidate | null)[] =>
    anchor?.slot === slot ? [anchor] : inSeason ? [null, ...pool(slot, max)] : [null]
  const jackets = layer('jacket', 3, true)
  const knits = layer('knit', 3, !warm)
  const coats = layer('coat', 2, needsCoat)

  const bases: Candidate[][] = []
  for (const t of tops) for (const s of shoes) {
    for (const b of bottoms) bases.push([t, b, s])
    if (t.item.category === 'Camisas') for (const f of suits) bases.push([t, f, s])
  }

  const combos: Candidate[][] = []
  for (const base of bases) {
    const suit = base.some((c) => c.slot === 'suit')
    for (const j of suit ? (anchor?.slot === 'jacket' ? [] : [null]) : jackets) for (const k of knits) for (const coat of coats) {
      if (j && j !== anchor && base[0].item.category === 'T-shirts' && target > 2) continue
      if (j && k && warm && k !== anchor && j !== anchor) continue
      combos.push([...base, ...[k, j, coat].filter((c): c is Candidate => !!c)])
    }
  }

  const finish = (combo: Candidate[]) => {
    const out = [...combo]
    const main = combo.map((c) => c.item)
    for (const slot of ['belt', 'watch', 'extra'] as Slot[]) {
      const best = pool(slot).map((c) => ({ c, v: itemScore(c.item, ctx) + colorScore([...main, c.item]) })).sort((a, b) => b.v - a.v)[0]
      // um cinto de cor diferente do calçado é pior do que nenhum
      if (best && (best.c === anchor || !(slot === 'belt' && best.c.item.color !== main.find((i) => SLOT[i.category] === 'shoes')?.color))) out.push(best.c)
    }
    return out
  }

  const baseScore = (combo: Candidate[]) => {
    const list = combo.map((c) => c.item)
    const layers = combo.filter((c) => ['jacket', 'knit', 'coat'].includes(c.slot))
    let s = combo.reduce((a, c) => a + itemScore(c.item, ctx) - (c.weak ? 20 : 0), 0) / combo.length * 3 + colorScore(list)
    if (target >= 4 && combo.some((c) => c.slot === 'jacket' || c.slot === 'suit')) s += warm ? 3 : 6
    // à chuva, calçado impermeável pesa mais do que a diferença de estilo
    if (w?.rain && combo.some((c) => c.slot === 'shoes' && c.item.waterproof)) s += 8
    if (cold && layers.length) s += 4
    if (needsCoat && combo.some((c) => c.slot === 'coat')) s += w && isCold(w) ? 8 : 5
    if (w && isCold(w) && layers.length === 2) s += 3
    if (layers.length > 2) s -= 6
    if (warm && layers.length && target < 4) s -= 6
    if (target <= 2 && combo.some((c) => c.slot === 'suit')) s -= 10
    return s
  }

  const scored = combos.map((combo) => ({ combo, base: baseScore(combo) }))
  const looks: Look[] = []
  const used: string[][] = []
  const core = (list: Item[]) => list.filter((i) => ['top', 'bottom', 'suit', 'shoes'].includes(SLOT[i.category])).map((i) => i.id)
  const best = Math.max(...scored.map((s) => s.base))
  const close = scored.filter((s) => s.base >= best - 15)

  for (const style of STYLES) {
    const pick = close
      // cada proposta tem de mudar pelo menos uma peça principal face às anteriores
      .filter(({ combo }) => { if (!used.length) return true; const ids = core(combo.map((c) => c.item)); return used.every((u) => ids.some((id) => !u.includes(id))) })
      .map((s) => ({ ...s, total: s.base + styleScore(style, s.combo.map((c) => c.item)) }))
      .sort((a, b) => b.total - a.total)[0]
    if (!pick) continue
    const combo = finish(pick.combo)
    const list = combo.map((c) => c.item)
    used.push(core(list))
    const worn = list.filter((i) => !['Relógios', 'Acessórios', 'Cintos'].includes(i.category))
    looks.push({
      style, items: list, score: pick.total,
      formality: levelName(worn.reduce((a, i) => a + levelOf(i), 0) / worn.length),
      reasons: [...describeReasons(list, style, ctx), ...(w ? advise(w) : [])],
      warnings: [
        ...combo.filter((c) => c.warning).map((c) => `${c.item.category} (${c.item.color.toLowerCase()}): ${c.warning}`),
        ...(w?.rain && list.some((i) => SLOT[i.category] === 'shoes' && !i.waterproof) ? ['Chuva: o calçado escolhido não está marcado como impermeável.'] : []),
      ],
    })
  }
  return { looks, missing: looks.length ? [] : ['peças com formalidade próxima da pedida'], excluded }
}
