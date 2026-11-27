import { useEffect, useState } from 'react'
import { getProfile, getValue, listItems, setValue } from './data/db'
import { emptyShopping, PRIORITIES, shoppingList, type Priority, type Shopping, type Suggestion } from './domain/shopping'
import type { Item, Profile } from './domain/types'
import { isoDate } from './domain/week'
import { Card, primary, secondary, Select, Text } from './ui'

const euro = (n: number) => `${Math.round(n * 100) / 100} €`.replace('.', ',')
const amount = (v: string) => { const n = Number(v.replace(',', '.')); return v.trim() && Number.isFinite(n) && n >= 0 ? n : undefined }

export function Compras() {
  const [data, setData] = useState<{ items: Item[]; profile: Profile; shopping: Shopping }>()
  const [error, setError] = useState('')

  useEffect(() => {
    (async () => setData({ items: await listItems(), profile: await getProfile(), shopping: { ...emptyShopping(), ...(await getValue('shopping', {})) } }))()
      .catch(() => setError('Não foi possível ler os dados.'))
  }, [])

  if (!data) return <p>{error || 'A carregar…'}</p>
  const { shopping } = data
  const update = async (change: Partial<Shopping>) => {
    const next = { ...shopping, ...change }
    try { await setValue('shopping', next); setData({ ...data, shopping: next }); setError('') }
    catch { setError('Não foi possível guardar.') }
  }
  const month = isoDate(new Date()).slice(0, 7)
  const { list, spent, remaining } = shoppingList(data.items, shopping, data.profile.avoidColors, month)
  const purchases = shopping.bought.filter((b) => b.date.startsWith(month))

  return (
    <>
      {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
      <Budget shopping={shopping} update={update} />
      <p className="text-sm text-stone">
        Gasto este mês: {euro(spent)}{remaining !== undefined && ` · ${remaining >= 0 ? `restam ${euro(remaining)}` : `excedido em ${euro(-remaining)}`}`}
      </p>
      <p className="text-sm text-stone">Lacunas calculadas a partir das peças registadas. Os preços são estimativas indicativas, não consultadas em lojas. A aplicação não faz compras.</p>
      {data.items.length < 5 && <p className="rounded-xl bg-beige p-3 text-sm">Tem poucas peças registadas: a lista só fica fiável depois de registar o guarda-roupa.</p>}
      {list.length === 0 && <Card title="Sem lacunas"><p>O guarda-roupa de base está completo.</p></Card>}
      {list.map((s) => <Entry key={s.id} s={s} shopping={shopping} update={update} />)}
      <NewWish shopping={shopping} update={update} />
      {shopping.dismissed.length > 0 && <button type="button" className={secondary} onClick={() => update({ dismissed: [] })}>Repor {shopping.dismissed.length} sugestão(ões) retirada(s)</button>}
      {purchases.length > 0 && (
        <Card title="Compras deste mês">
          {purchases.map((b) => (
            <div key={b.id} className="flex items-center justify-between gap-3">
              <span>{b.name} · {euro(b.price)}</span>
              <button type="button" className="min-h-11 shrink-0 font-semibold underline" onClick={() => confirm('Anular este registo?') && update({ bought: shopping.bought.filter((x) => x.id !== b.id) })}>Anular</button>
            </div>
          ))}
          <p>Para entrarem nas sugestões de vestuário, adicione-as ao guarda-roupa.</p>
          <a className={secondary} href="#/guarda-roupa/nova">Adicionar ao guarda-roupa</a>
        </Card>
      )}
    </>
  )
}

type Update = (change: Partial<Shopping>) => Promise<void>

function Budget({ shopping, update }: { shopping: Shopping; update: Update }) {
  const [monthly, setMonthly] = useState(shopping.monthly)
  const [perPiece, setPerPiece] = useState(shopping.perPiece)
  const [message, setMessage] = useState('')
  const save = async () => {
    if ([monthly, perPiece].some((v) => v.trim() && amount(v) === undefined)) return setMessage('Indique apenas números.')
    await update({ monthly, perPiece })
    setMessage('Orçamento guardado.')
  }
  return (
    <Card title="Orçamento">
      <div className="grid grid-cols-2 gap-2">
        <Text label="Por mês (€)" numeric value={monthly} onChange={(v) => { setMonthly(v); setMessage('') }} />
        <Text label="Por peça (€)" numeric value={perPiece} onChange={(v) => { setPerPiece(v); setMessage('') }} />
      </div>
      <button type="button" className={secondary} onClick={save}>Guardar orçamento</button>
      {message && <p role="status" className="font-medium text-anthracite">{message}</p>}
    </Card>
  )
}

function Entry({ s, shopping, update }: { s: Suggestion; shopping: Shopping; update: Update }) {
  const [buying, setBuying] = useState(false)
  const [price, setPrice] = useState('')
  const value = amount(price)
  const setPriority = (priority: string) =>
    s.own
      ? update({ wishes: shopping.wishes.map((w) => (w.id === s.id ? { ...w, priority: priority as Priority } : w)) })
      : update({ priorities: { ...shopping.priorities, [s.id]: priority as Priority } })
  const bought = async () => {
    if (value === undefined) return
    await update({
      bought: [...shopping.bought, { id: crypto.randomUUID(), name: s.name, price: value, date: isoDate(new Date()) }],
      wishes: shopping.wishes.filter((w) => w.id !== s.id),
    })
    setBuying(false)
  }
  return (
    <article aria-label={s.name} className="space-y-2 rounded-2xl border border-sand bg-white p-4 text-sm text-stone">
      <h2 className="text-base font-semibold text-anthracite">{s.name}</h2>
      <p>{s.why}{!s.own && ` Tem ${s.have} de ${s.want}.`}</p>
      {s.colors.length > 0 && <p>Cores aconselhadas: {s.colors.join(', ').toLowerCase()}.</p>}
      <p>{s.price ? `Preço estimado: ${s.price[0]} a ${s.price[1]} €` : `Preço previsto: ${euro(s.estimate)}`}</p>
      {!s.own && shopping.bought.some((b) => b.name === s.name) && <p className="rounded-xl bg-beige p-2 text-anthracite">Compra registada. Adicione a peça ao guarda-roupa para atualizar esta sugestão.</p>}
      {s.overPiece && <p className="rounded-xl bg-beige p-2 text-anthracite">Acima do seu limite por peça.</p>}
      {s.fitsMonth && <p className="font-medium text-anthracite">✓ Cabe no orçamento deste mês</p>}
      <Select label="Prioridade" value={s.priority} options={PRIORITIES as unknown as string[]} onChange={setPriority} />
      {buying ? (
        <>
          <Text label="Preço pago (€)" numeric value={price} onChange={setPrice} />
          <button type="button" className={primary} disabled={value === undefined} onClick={bought}>Confirmar compra</button>
          <button type="button" className={secondary} onClick={() => setBuying(false)}>Cancelar</button>
        </>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className={secondary} onClick={() => setBuying(true)}>Já comprei</button>
          <button type="button" className={secondary} onClick={() => (s.own ? update({ wishes: shopping.wishes.filter((w) => w.id !== s.id) }) : update({ dismissed: [...shopping.dismissed, s.id] }))}>Retirar</button>
        </div>
      )}
    </article>
  )
}

function NewWish({ shopping, update }: { shopping: Shopping; update: Update }) {
  const [name, setName] = useState('')
  const [price, setPrice] = useState('')
  const [priority, setPriority] = useState('Recomendável')
  const value = amount(price)
  const add = async () => {
    if (!name.trim() || value === undefined) return
    await update({ wishes: [...shopping.wishes, { id: crypto.randomUUID(), name: name.trim(), price: value, priority: priority as Priority }] })
    setName('')
    setPrice('')
  }
  return (
    <Card title="Acrescentar à lista">
      <Text label="Peça que quer comprar" value={name} onChange={setName} />
      <Text label="Preço previsto (€)" numeric value={price} onChange={setPrice} />
      <Select label="Prioridade da nova peça" value={priority} options={PRIORITIES as unknown as string[]} onChange={setPriority} />
      <button type="button" className={secondary} disabled={!name.trim() || value === undefined} onClick={add}>Acrescentar</button>
    </Card>
  )
}
