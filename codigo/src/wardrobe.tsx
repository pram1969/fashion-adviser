import { useEffect, useState } from 'react'
import { evaluate, type Verdict } from './domain/adequacy'
import { AVAILABILITY, CATEGORIES, COLORS, CONDITION, emptyItem, FORMALITY, OCCASION_RATINGS, PATTERNS, PERSONAL_OCCASIONS, PRO_OCCASIONS, RATINGS, REASONS, SEASONS, type Item, type OccasionRating, type Photo, type Rating } from './domain/types'
import { deleteItem, getItem, getJournal, getPhoto, listItems, saveItem } from './data/db'
import { processPhoto, suggestColor } from './data/images'
import { BlobImage, Card, Chips, PhotoPicker, primary, secondary, Select, Text } from './ui'

const go = (path: string) => { location.hash = `#/guarda-roupa${path}` }
// Substitui a entrada do histórico, para o botão «voltar» não regressar a um formulário já guardado.
const replace = (path: string) => location.replace(`#/guarda-roupa${path}`)

export function Wardrobe({ params }: { params: string[] }) {
  const [id, action] = params
  if (id === 'nova') return <ItemForm />
  if (id && action === 'editar') return <ItemForm key={id} id={id} />
  if (id) return <ItemDetail key={id} id={id} />
  return <ItemList />
}

// Os filtros mantêm-se ao voltar de uma peça.
let lastFilter = { category: '', availability: '' }

function ItemList() {
  const [items, setItems] = useState<Item[]>()
  const [thumbs, setThumbs] = useState<Record<string, Blob>>({})
  const [filter, setFilter] = useState(lastFilter)
  const [error, setError] = useState('')

  useEffect(() => {
    (async () => {
      const all = await listItems()
      const photos = await Promise.all(all.map((i) => getPhoto(i.id)))
      setThumbs(Object.fromEntries(photos.filter((p): p is Photo => !!p).map((p) => [p.id, p.thumb])))
      setItems(all)
    })().catch(() => setError('Não foi possível ler o guarda-roupa.'))
  }, [])

  useEffect(() => { lastFilter = filter }, [filter])

  if (error) return <p role="alert">{error}</p>
  if (!items) return <p>A carregar…</p>

  const shown = items.filter((i) => (!filter.category || i.category === filter.category) && (!filter.availability || i.availability === filter.availability))

  return (
    <>
      <button type="button" className={primary} onClick={() => go('/nova')}>Adicionar peça</button>
      <a className={secondary} href="#/compras">Lista de compras</a>
      {items.length === 0 ? (
        <Card title="Ainda não há peças">
          <p>Fotografe a primeira peça. Comece pelas que usa mais.</p>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2">
            <Select label="Categoria" value={filter.category} options={CATEGORIES} empty="Todas" onChange={(category) => setFilter({ ...filter, category })} />
            <Select label="Disponibilidade" value={filter.availability} options={AVAILABILITY} empty="Todas" onChange={(availability) => setFilter({ ...filter, availability })} />
          </div>
          <p className="text-sm text-stone">{shown.length} de {items.length} {items.length === 1 ? 'peça' : 'peças'}</p>
          <ul className="grid grid-cols-2 gap-3">
            {shown.map((i) => (
              <li key={i.id}>
                <a href={`#/guarda-roupa/${i.id}`} className="block overflow-hidden rounded-2xl border border-sand bg-white">
                  <BlobImage blob={thumbs[i.id]} alt="" className="aspect-square w-full object-cover" />
                  <div className="p-3">
                    <p className="text-sm font-semibold">{i.category} {i.liked && <span className="text-gold" aria-label="Gosto">♥</span>}</p>
                    <p className="text-xs text-stone">{[i.color, i.brand].filter(Boolean).join(' · ')}</p>
                    <p className="mt-1 text-xs">{RATINGS[i.rating]}</p>
                    {i.availability !== 'Disponível' && <p className="text-xs text-stone">{i.availability}</p>}
                  </div>
                </a>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}

const VERDICTS: Record<Verdict, string> = { adequada: 'Adequada', pouco: 'Pouco adequada', inadequada: 'Inadequada', porDecidir: 'Por decidir' }

function ItemDetail({ id }: { id: string }) {
  const [item, setItem] = useState<Item | null>()
  const [photo, setPhoto] = useState<Photo>()
  const [error, setError] = useState('')
  const [uses, setUses] = useState<string[]>([])

  useEffect(() => {
    getJournal().then((j) => setUses(j.history.filter((w) => w.pieces.includes(id)).map((w) => w.date).sort())).catch(() => {})
    getItem(id).then((i) => setItem(i ?? null)).catch(() => setError('Não foi possível ler a peça.'))
    getPhoto(id).then(setPhoto).catch(() => {})
  }, [id])

  if (error && !item) return <p role="alert">{error}</p>
  if (item === undefined) return <p>A carregar…</p>
  if (item === null) return <><p>Esta peça já não existe.</p><button type="button" className={secondary} onClick={() => go('')}>Voltar ao guarda-roupa</button></>

  const update = async (change: Partial<Item>) => {
    const next = { ...item, ...change, updatedAt: Date.now() }
    try { await saveItem(next); setItem(next); setError('') } catch { setError('Não foi possível guardar.') }
  }

  const remove = async () => {
    if (!confirm('Eliminar esta peça e a respetiva fotografia?')) return
    try { await deleteItem(id); replace('') } catch { setError('Não foi possível eliminar.') }
  }

  const facts = [['Cor', item.color], ['Padrão', item.pattern], ['Marca', item.brand], ['Modelo', item.model], ['Estação', item.seasons.join(', ')], ['Formalidade', item.formality], ['Material', item.material], ['Conservação', item.condition], ['Impermeável', item.waterproof ? 'Sim' : ''], ['Observações', item.notes]].filter(([, v]) => v)

  return (
    <>
      <BlobImage blob={photo?.full} alt={`${item.category} ${item.color}`} className="aspect-square w-full rounded-2xl object-contain bg-white" />
      {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
      <Card title={item.category}>
        <dl className="space-y-1">
          {facts.map(([k, v]) => <div key={k} className="flex gap-2"><dt className="w-28 shrink-0">{k}</dt><dd className="text-anthracite whitespace-pre-line">{v}</dd></div>)}
        </dl>
        <p>{uses.length ? `Usada ${uses.length} ${uses.length === 1 ? 'vez' : 'vezes'}; a última em ${uses.at(-1)!.split('-').reverse().join('/')}.` : 'Ainda sem utilizações registadas.'}</p>
        <label className="flex min-h-11 items-center gap-3 text-anthracite">
          <input type="checkbox" className="size-5 accent-anthracite" checked={item.liked} onChange={(e) => update({ liked: e.target.checked })} />
          Gosto desta peça
        </label>
        <Select label="Disponibilidade" value={item.availability} options={AVAILABILITY} onChange={(availability) => update({ availability })} />
      </Card>

      <Card title="Adequação">
        <p className="text-base font-semibold text-anthracite">{RATINGS[item.rating]}</p>
        {item.reasons.length > 0 && <p>Motivos: {item.reasons.join('; ')}{item.otherReason ? ` (${item.otherReason})` : ''}</p>}
        {[['Trabalho', PRO_OCCASIONS], ['Pessoal', PERSONAL_OCCASIONS]].map(([title, list]) => (
          <details key={title as string} className="rounded-xl bg-mist px-3">
            <summary className="min-h-11 cursor-pointer content-center font-medium text-anthracite">{title} por ocasião</summary>
            <ul className="pb-3">
              {(list as string[]).map((o) => <li key={o} className="flex justify-between gap-3 py-1"><span>{o}</span><span className="shrink-0 font-medium text-anthracite">{VERDICTS[evaluate(item, o)]}</span></li>)}
            </ul>
          </details>
        ))}
      </Card>

      <button type="button" className={primary} onClick={() => go(`/${id}/editar`)}>Editar ou reavaliar</button>
      <button type="button" className={secondary} onClick={() => go('')}>Voltar ao guarda-roupa</button>
      <button type="button" className="min-h-12 w-full font-semibold text-red-800" onClick={remove}>Eliminar peça</button>
    </>
  )
}

function ItemForm({ id }: { id?: string }) {
  const [item, setItem] = useState<Item | undefined>(id ? undefined : emptyItem())
  const [photo, setPhoto] = useState<Omit<Photo, 'id'>>()
  const [newPhoto, setNewPhoto] = useState(false)
  const [suggested, setSuggested] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!id) return
    getItem(id).then((i) => (i ? setItem(i) : replace(''))).catch(() => setError('Não foi possível ler a peça.'))
    getPhoto(id).then((p) => p && setPhoto(p)).catch(() => {})
  }, [id])

  if (!item) return <p>{error || 'A carregar…'}</p>

  const set = <K extends keyof Item>(key: K, value: Item[K]) => setItem((i) => ({ ...i!, [key]: value }))

  const pick = async (file: File) => {
    setBusy(true)
    setError('')
    try {
      const processed = await processPhoto(file)
      setPhoto(processed)
      setNewPhoto(true)
      const color = await suggestColor(processed.thumb).catch(() => '')
      setSuggested(color)
      // só preenche se ainda não houver cor escolhida
      if (color) setItem((i) => (i!.color ? i : { ...i!, color }))
    }
    catch { setError('Não foi possível abrir essa imagem. Experimente outra fotografia.') }
    finally { setBusy(false) }
  }

  const setOccasion = (occasion: string, value: string) => {
    const byOccasion = { ...item.byOccasion }
    if (value) byOccasion[occasion] = value as OccasionRating
    else delete byOccasion[occasion]
    set('byOccasion', byOccasion)
  }

  const save = async () => {
    const missing = [!photo && 'fotografia', !item.category && 'categoria', !item.color && 'cor'].filter(Boolean)
    if (missing.length) return setError(`Falta indicar: ${missing.join(', ')}.`)
    if (item.rating === 'soOcasioes' && !Object.values(item.byOccasion).includes('adequada'))
      return setError('Marque como «Adequada» pelo menos uma ocasião.')
    setBusy(true)
    const now = Date.now()
    const saved = { ...item, id: item.id || crypto.randomUUID(), createdAt: item.createdAt || now, updatedAt: now }
    try {
      await saveItem(saved, newPhoto ? { id: saved.id, full: photo!.full, thumb: photo!.thumb } : undefined)
      navigator.storage?.persist?.()
      if (id) history.back()
      else replace(`/${saved.id}`)
    } catch {
      setError('Não foi possível guardar. Verifique o espaço livre no telemóvel.')
      setBusy(false)
    }
  }

  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save() }}>
      <Card title="Fotografia">
        {photo && <BlobImage blob={photo.full} alt="Fotografia escolhida" className="aspect-square w-full rounded-xl object-contain bg-mist" />}
        <PhotoPicker onPick={pick} />
        {suggested && (
          <p role="status">
            Cor sugerida pela fotografia: <strong className="text-anthracite">{suggested}</strong>. Confirme na ficha.
            {item.color !== suggested && <button type="button" className="ml-2 min-h-11 font-semibold text-anthracite underline" onClick={() => set('color', suggested)}>Usar</button>}
          </p>
        )}
      </Card>

      <Card title="Ficha da peça">
        <Select label="Categoria" value={item.category} options={CATEGORIES} empty="Escolher…" onChange={(v) => set('category', v)} />
        <Select label="Cor" value={item.color} options={COLORS} empty="Escolher…" onChange={(v) => set('color', v)} />
        <Select label="Padrão" value={item.pattern} options={PATTERNS} empty="Não indicado" onChange={(v) => set('pattern', v)} />
        <Text label="Marca" value={item.brand} onChange={(v) => set('brand', v)} />
        <Text label="Modelo" value={item.model} onChange={(v) => set('model', v)} />
        <Chips label="Estação do ano" options={SEASONS} selected={item.seasons} onChange={(v) => set('seasons', v)} />
        <Select label="Formalidade" value={item.formality} options={FORMALITY} empty="Não indicada" onChange={(v) => set('formality', v)} />
        <Text label="Material" value={item.material} onChange={(v) => set('material', v)} />
        <Select label="Estado de conservação" value={item.condition} options={CONDITION} onChange={(v) => set('condition', v)} />
        <Select label="Disponibilidade" value={item.availability} options={AVAILABILITY} onChange={(v) => set('availability', v)} />
        <Text label="Observações" area value={item.notes} onChange={(v) => set('notes', v)} />
        <label className="flex min-h-11 items-center gap-3 text-anthracite">
          <input type="checkbox" className="size-5 accent-anthracite" checked={item.waterproof} onChange={(e) => set('waterproof', e.target.checked)} />
          Impermeável (para dias de chuva)
        </label>
        <label className="flex min-h-11 items-center gap-3 text-anthracite">
          <input type="checkbox" className="size-5 accent-anthracite" checked={item.liked} onChange={(e) => set('liked', e.target.checked)} />
          Gosto desta peça
        </label>
      </Card>

      <Card title="Adequação">
        <p>Gostar de uma peça não a torna adequada. Classifique-a à parte.</p>
        <Select label="Classificação geral" value={item.rating} options={RATINGS} onChange={(v) => set('rating', v as Rating)} />
        {item.rating !== 'adequada' && item.rating !== 'porDecidir' && (
          <>
            <Chips label="Motivo" options={REASONS} selected={item.reasons} onChange={(v) => set('reasons', v)} />
            {item.reasons.includes('Outro motivo') && <Text label="Qual?" value={item.otherReason} onChange={(v) => set('otherReason', v)} />}
          </>
        )}
        {item.rating !== 'inadequada' && (
          <>
            <p>Opcional: classifique ocasiões específicas.</p>
            {[['Trabalho', PRO_OCCASIONS], ['Pessoal', PERSONAL_OCCASIONS]].map(([title, list]) => {
              if (title === 'Trabalho' && item.rating === 'inadequadaPro') return null
              return (
                <details key={title as string} className="rounded-xl bg-mist px-3">
                  <summary className="min-h-11 cursor-pointer content-center font-medium text-anthracite">{title}</summary>
                  <div className="space-y-3 pb-3">
                    {(list as string[]).map((o) => <Select key={o} label={o} value={item.byOccasion[o] ?? ''} options={OCCASION_RATINGS} empty="Segue a classificação geral" onChange={(v) => setOccasion(o, v)} />)}
                  </div>
                </details>
              )
            })}
          </>
        )}
      </Card>

      {error && <p role="alert" className="rounded-xl bg-beige p-3 text-sm font-medium text-red-900">{error}</p>}
      <button type="submit" className={primary} disabled={busy}>{busy ? 'Aguarde…' : 'Guardar peça'}</button>
      <button type="button" className={secondary} onClick={() => history.back()}>Cancelar</button>
    </form>
  )
}
