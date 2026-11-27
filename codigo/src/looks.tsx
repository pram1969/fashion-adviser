import { useEffect, useState } from 'react'
import { DEFAULT_LEVEL, propose, screen, seasonOf, type Context, type Look } from './domain/engine'
import { FORMALITY, PERSONAL_OCCASIONS, PRO_OCCASIONS, SEASONS, type Item, type Journal, type Photo, type Profile, type Favorite } from './domain/types'
import { getJournal, getPhoto, getProfile, listItems, saveJournal } from './data/db'
import { addDays, isoDate } from './domain/week'
import { outfitImage, shareFile } from './data/outfit-image'
import { BlobImage, Card, primary, secondary, Select } from './ui'

const ALL = [...PRO_OCCASIONS, ...PERSONAL_OCCASIONS]

const today = () => isoDate(new Date())
const showDate = (iso: string) => iso.split('-').reverse().join('/')
const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x))
const url = (occasion: string, level: string, season: string) => `#/looks/${ALL.indexOf(occasion)}/${FORMALITY.indexOf(level)}/${SEASONS.indexOf(season)}`

export function Ocasioes() {
  const [occasion, setOccasion] = useState('')
  const [level, setLevel] = useState('')
  const [season, setSeason] = useState(() => seasonOf(new Date()))

  const group = (title: string, list: string[]) => (
    <Card title={title}>
      <div className="flex flex-wrap gap-2">
        {list.map((o) => (
          <button key={o} type="button" aria-pressed={occasion === o} onClick={() => { setOccasion(o); setLevel(DEFAULT_LEVEL[o]) }}
            className={`min-h-11 rounded-full border px-3 text-sm ${occasion === o ? 'border-anthracite bg-anthracite text-white' : 'border-sand bg-white text-anthracite'}`}>
            {o}
          </button>
        ))}
      </div>
    </Card>
  )

  return (
    <>
      {group('Contexto profissional', PRO_OCCASIONS)}
      {group('Contexto pessoal', PERSONAL_OCCASIONS)}
      {occasion ? (
        <div className="sticky bottom-20 space-y-3 rounded-2xl border border-gold bg-white p-4 shadow-lg">
          <p className="text-sm font-semibold">{occasion}</p>
          <div className="grid grid-cols-2 gap-2">
            <Select label="Formalidade" value={level} options={FORMALITY} onChange={setLevel} />
            <Select label="Estação" value={season} options={SEASONS} onChange={setSeason} />
          </div>
          <button type="button" className={primary} onClick={() => { location.hash = url(occasion, level, season) }}>Ver propostas</button>
        </div>
      ) : (
        <p className="text-center text-sm text-stone">Escolha uma ocasião para ver propostas.</p>
      )}
    </>
  )
}

export interface Data { items: Item[]; thumbs: Record<string, Blob>; journal: Journal; profile: Profile }

export function useData() {
  const [data, setData] = useState<Data>()
  const [error, setError] = useState('')

  useEffect(() => {
    (async () => {
      const items = await listItems()
      const photos = await Promise.all(items.map((i) => getPhoto(i.id)))
      setData({
        items,
        thumbs: Object.fromEntries(photos.filter((p): p is Photo => !!p).map((p) => [p.id, p.thumb])),
        journal: await getJournal(),
        profile: await getProfile(),
      })
    })().catch(() => setError('Não foi possível ler os dados.'))
  }, [])

  const update = async (change: Partial<Journal>) => {
    try {
      await saveJournal(change)
      setData((d) => ({ ...d!, journal: { ...d!.journal, ...change } }))
      setError('')
    } catch {
      setError('Não foi possível guardar.')
    }
  }

  return { data, error, update }
}

export type Update = ReturnType<typeof useData>['update']

export function Looks({ params }: { params: string[] }) {
  const { data, error, update } = useData()
  const occasion = ALL[Number(params[0])]
  const level = FORMALITY[Number(params[1])]
  const season = SEASONS[Number(params[2])]

  if (!data) return <p role={error ? 'alert' : undefined}>{error || 'A carregar…'}</p>

  return (
    <>
      {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
      {params.length && occasion && level && season
        ? <Proposals data={data} update={update} occasion={occasion} level={level} season={season} />
        : <Saved data={data} update={update} />}
    </>
  )
}

export function Collage({ pieces, data }: { pieces: string[]; data: Data }) {
  return (
    <ul className="grid grid-cols-3 gap-1">
      {pieces.map((id) => {
        const item = data.items.find((i) => i.id === id)
        return (
          <li key={id}>
            {item ? (
              <a href={`#/guarda-roupa/${id}`} className="block">
                <BlobImage blob={data.thumbs[id]} alt={`${item.category} ${item.color}`} className="aspect-square w-full rounded-lg bg-mist object-cover" />
                <span className="block text-xs leading-tight text-anthracite">{item.category} · {item.color}{item.brand ? ` · ${item.brand}` : ''}</span>
              </a>
            ) : (
              <span className="text-xs">Peça eliminada</span>
            )}
          </li>
        )
      })}
    </ul>
  )
}

export function Actions({ pieces, occasion, style, formality, data, update, date = today() }: { pieces: string[]; occasion: string; style: string; formality: string; data: Data; update: Update; date?: string }) {
  const { favorites, history } = data.journal
  const favorite = favorites.find((f) => f.occasion === occasion && sameSet(f.pieces, pieces))
  const worn = history.find((w) => w.date === date && sameSet(w.pieces, pieces))
  const [shared, setShared] = useState('')
  const share = async () => {
    setShared('A preparar a imagem…')
    try {
      const items = pieces.map((id) => data.items.find((i) => i.id === id)).filter((i): i is Item => !!i)
      setShared(await shareFile(await outfitImage(occasion, items)))
    } catch { setShared('Não foi possível criar a imagem.') }
  }
  return (
    <div className="grid grid-cols-2 gap-2">
      <button type="button" aria-pressed={!!favorite} className={secondary}
        onClick={() => update({ favorites: favorite ? favorites.filter((f) => f !== favorite) : [...favorites, { id: crypto.randomUUID(), occasion, style, formality, pieces }] })}>
        {favorite ? '♥ Nos favoritos' : '♡ Guardar'}
      </button>
      <button type="button" aria-pressed={!!worn} className={worn ? secondary : primary}
        onClick={() => update({ history: worn ? history.filter((w) => w !== worn) : [...history, { id: crypto.randomUUID(), date, occasion, pieces }] })}>
        {worn ? (date === today() ? '✓ Usado hoje' : '✓ Usado') : date === today() ? 'Usei hoje' : 'Usei neste dia'}
      </button>
      <button type="button" className={`${secondary} col-span-2`} onClick={share}>Partilhar imagem</button>
      {shared && <p role="status" className="col-span-2 text-sm font-medium text-anthracite">{shared}</p>}
    </div>
  )
}

function Proposals({ data, update, occasion, level, season }: { data: Data; update: Update; occasion: string; level: string; season: string }) {
  const { history, exceptions } = data.journal
  const mine = exceptions[occasion] ?? []
  const now = Date.parse(today())
  const daysSinceWorn: Record<string, number> = {}
  // O que foi marcado hoje não altera as propostas de hoje.
  for (const w of history.filter((w) => w.date < today()))
    for (const id of w.pieces) daysSinceWorn[id] = Math.min(daysSinceWorn[id] ?? Infinity, Math.round((now - Date.parse(w.date)) / 864e5))

  const ctx: Context = { occasion, level, season, exceptions: mine, daysSinceWorn, profile: data.profile }
  const { looks, missing, excluded } = propose(data.items, ctx)
  const avoided = screen(data.items, ctx).allowed.filter((c) => c.weak).map((c) => ({ item: c.item, reason: 'Pouco adequada: só entra sem alternativa', canAuthorize: true }))
  const setException = (id: string, on: boolean) => {
    if (on && !confirm(`Autorizar esta peça como exceção para «${occasion}»? Ficará assinalada nas propostas.`)) return
    update({ exceptions: { ...exceptions, [occasion]: on ? [...mine, id] : mine.filter((x) => x !== id) } })
  }
  const name = (i: Item) => [i.category, i.color, i.brand].filter(Boolean).join(' · ')
  const authorized = mine.map((id) => data.items.find((i) => i.id === id)).filter((i): i is Item => !!i)

  return (
    <>
      <Card title={occasion}>
        <p>{level} · {season} · só com peças do seu guarda-roupa.</p>
        <button type="button" className={secondary} onClick={() => { location.hash = '#/ocasioes' }}>Mudar ocasião</button>
      </Card>

      {looks.length === 0 && (
        <Card title="Não é possível formar um conjunto">
          <p>Falta: {missing.join(', ')}.</p>
          {excluded.some((e) => e.reason === 'Por classificar para trabalho') && <p>Há peças por classificar. Abra-as no guarda-roupa e escolha a classificação para entrarem nas propostas de trabalho.</p>}
          <p>Veja abaixo as peças excluídas, ou acrescente peças ao guarda-roupa.</p>
          <button type="button" className={primary} onClick={() => { location.hash = '#/guarda-roupa' }}>Ir ao guarda-roupa</button>
        </Card>
      )}

      {looks.map((look: Look) => {
        const pieces = look.items.map((i) => i.id)
        return (
          <article key={look.style} aria-label={`Proposta ${look.style}`} className="space-y-3 rounded-2xl border border-sand bg-white p-4">
            <h2 className="text-lg font-semibold">{look.style}</h2>
            <p className="text-sm text-stone">Formalidade: {look.formality} · {look.warnings.some((x) => !x.startsWith('Chuva')) ? 'Adequação com reservas' : 'Adequado à ocasião'}</p>
            <Collage pieces={pieces} data={data} />
            <ul className="list-disc pl-5 text-sm text-stone">{look.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
            {look.warnings.length > 0 && <ul className="rounded-xl bg-beige p-3 text-sm">{look.warnings.map((w) => <li key={w}>{w}</li>)}</ul>}
            <Actions pieces={pieces} occasion={occasion} style={look.style} formality={look.formality} data={data} update={update} />
          </article>
        )
      })}

      {looks.length > 0 && looks.length < 3 && <p className="text-sm text-stone">Com as peças disponíveis só há {looks.length === 1 ? 'uma proposta' : 'duas propostas'}.</p>}

      {authorized.length > 0 && (
        <Card title="Exceções autorizadas">
          {authorized.map((i) => <div key={i.id} className="flex items-center justify-between gap-3"><span>{name(i)}</span><button type="button" className="min-h-11 shrink-0 font-semibold text-anthracite underline" onClick={() => setException(i.id, false)}>Retirar</button></div>)}
        </Card>
      )}

      {excluded.length + avoided.length > 0 && (
        <details className="rounded-2xl border border-sand bg-white px-4">
          <summary className="min-h-12 cursor-pointer content-center text-sm font-semibold">Peças excluídas ou evitadas ({excluded.length + avoided.length})</summary>
          <ul className="space-y-2 pb-4 text-sm">
            {[...excluded, ...avoided].map(({ item, reason, canAuthorize }) => (
              <li key={item.id} className="flex items-center justify-between gap-3">
                <a href={`#/guarda-roupa/${item.id}`}><span className="block">{name(item)}</span><span className="text-stone">{reason}</span></a>
                {canAuthorize && <button type="button" className="min-h-11 shrink-0 font-semibold underline" onClick={() => setException(item.id, true)}>Autorizar</button>}
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  )
}

function PlanFavorite({ favorite, data, update }: { favorite: Favorite; data: Data; update: Update }) {
  const [date, setDate] = useState('')
  const [message, setMessage] = useState('')
  const plan = async () => {
    const old = data.journal.plan[date]
    await update({ plan: { ...data.journal.plan, [date]: { occasion: favorite.occasion, note: old?.note ?? '', pieces: favorite.pieces } } })
    setMessage(`Planeado para ${showDate(date)}.`)
  }
  return (
    <details className="rounded-xl bg-mist px-3">
      <summary className="min-h-11 cursor-pointer content-center text-sm font-medium">Planear para um dia</summary>
      <div className="space-y-2 pb-3">
        <input type="date" aria-label="Dia a planear" min={today()} value={date} onChange={(e) => { setDate(e.target.value); setMessage('') }} className="min-h-12 w-full rounded-xl border border-sand bg-white px-3" />
        <button type="button" className={secondary} disabled={!date || date < today()} onClick={plan}>Usar neste dia</button>
        {message && <p role="status" className="text-sm font-medium">{message}</p>}
      </div>
    </details>
  )
}

/** Quantas vezes cada peça foi usada nos últimos 30 dias, para controlar repetições. */
function Usage({ data }: { data: Data }) {
  const since = addDays(today(), -29)
  const count = new Map<string, number>()
  for (const w of data.journal.history.filter((w) => w.date >= since && w.date <= today()))
    for (const id of w.pieces) count.set(id, (count.get(id) ?? 0) + 1)
  const label = (i: Item) => [i.category, i.color, i.brand].filter(Boolean).join(' · ')
  const most = data.items.filter((i) => count.has(i.id)).sort((a, b) => count.get(b.id)! - count.get(a.id)!).slice(0, 5)
  const unused = data.items.filter((i) => !count.has(i.id) && i.availability !== 'Arquivada')
  if (!most.length) return null
  return (
    <details className="rounded-2xl border border-sand bg-white px-4">
      <summary className="min-h-12 cursor-pointer content-center text-sm font-semibold">Utilização nos últimos 30 dias</summary>
      <div className="space-y-2 pb-4 text-sm">
        <p className="font-medium">Mais usadas</p>
        <ul>{most.map((i) => <li key={i.id}><a href={`#/guarda-roupa/${i.id}`}>{label(i)}: {count.get(i.id)} vez(es)</a></li>)}</ul>
        <p className="font-medium">Por usar ({unused.length})</p>
        <ul>{unused.map((i) => <li key={i.id}><a href={`#/guarda-roupa/${i.id}`}>{label(i)}</a></li>)}</ul>
      </div>
    </details>
  )
}

function Saved({ data, update }: { data: Data; update: Update }) {
  const { favorites, history } = data.journal
  const [occasion, setOccasion] = useState('')
  const matching = (x: { occasion: string }) => !occasion || x.occasion === occasion
  const recent = history.filter(matching).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 30)
  const shown = favorites.filter(matching)
  const occasions = [...new Set([...favorites, ...history].map((x) => x.occasion))]
  return (
    <>
      <button type="button" className={primary} onClick={() => { location.hash = '#/ocasioes' }}>Criar conjuntos</button>
      {occasions.length > 1 && <Select label="Filtrar por ocasião" value={occasion} options={occasions} empty="Todas" onChange={setOccasion} />}
      <Usage data={data} />
      <h2 className="text-base font-semibold">Favoritos</h2>
      {shown.length === 0 && <p className="text-sm text-stone">Ainda não guardou conjuntos.</p>}
      {shown.map((f) => {
        // A classificação pode ter mudado desde que o conjunto foi guardado.
        const pieces = f.pieces.map((id) => data.items.find((i) => i.id === id))
        const check = screen(pieces.filter((i): i is Item => !!i), { occasion: f.occasion, level: f.formality, season: seasonOf(new Date()), exceptions: data.journal.exceptions[f.occasion] ?? [], daysSinceWorn: {} })
        const valid = pieces.every(Boolean) && check.excluded.length === 0
        return (
          <article key={f.id} className="space-y-3 rounded-2xl border border-sand bg-white p-4">
            <p className="text-sm font-semibold">{f.occasion} · {f.style}</p>
            <Collage pieces={f.pieces} data={data} />
            {valid ? <><Actions {...f} data={data} update={update} /><PlanFavorite favorite={f} data={data} update={update} /></> : (
              <>
                <p className="rounded-xl bg-beige p-3 text-sm">Já não pode ser usado: há peças eliminadas, indisponíveis ou inadequadas para esta ocasião.</p>
                <button type="button" className={secondary} onClick={() => update({ favorites: favorites.filter((x) => x.id !== f.id) })}>Remover dos favoritos</button>
              </>
            )}
          </article>
        )
      })}
      <h2 className="text-base font-semibold">Histórico</h2>
      {recent.length === 0 && <p className="text-sm text-stone">Marque um conjunto com «Usei hoje» para o ver aqui.</p>}
      {recent.map((w) => (
        <article key={w.id} className="space-y-2 rounded-2xl border border-sand bg-white p-4">
          <p className="text-sm font-semibold">{showDate(w.date)} · {w.occasion}</p>
          <Collage pieces={w.pieces} data={data} />
          <button type="button" className="min-h-11 text-sm font-semibold text-red-800" onClick={() => confirm('Remover este registo?') && update({ history: history.filter((x) => x.id !== w.id) })}>Remover registo</button>
        </article>
      ))}
    </>
  )
}
