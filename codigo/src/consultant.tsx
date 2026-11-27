import { useEffect, useState } from 'react'
import { checkItem, PAIRS, professionalTips } from './domain/advice'
import { DEFAULT_LEVEL, propose, seasonOf } from './domain/engine'
import { emptyShopping, shoppingList, type Shopping } from './domain/shopping'
import { COLORS, FORMALITY, PERSONAL_OCCASIONS, PRO_OCCASIONS, RATINGS, SEASONS, type Item, type Journal, type Photo } from './domain/types'
import { getJournal, getPhoto, getProfile, getValue, listItems } from './data/db'
import { processPhoto } from './data/images'
import { addDays, isoDate } from './domain/week'
import type { DayWeather } from './domain/weather'
import { loadWeather } from './services/weather'
import { BlobImage, Card, PhotoPicker, primary, secondary, Select, Text } from './ui'

const ALL = [...PRO_OCCASIONS, ...PERSONAL_OCCASIONS]
const name = (i: Item) => [i.category, i.color, i.brand, i.model].filter(Boolean).join(' · ')

const QUESTIONS = {
  amanha: 'O que devo vestir amanhã?',
  combina: 'O que combina com esta peça?',
  adequada: 'Esta peça é adequada para esta ocasião?',
  elegante: 'Como tornar um conjunto mais elegante?',
  jeans: 'Posso usar blazer com jeans?',
  cores: 'Que cores devo combinar?',
  imagem: 'Como melhorar a minha apresentação profissional?',
  comprar: 'Que peças devo comprar?',
}

export function Consultant() {
  const [data, setData] = useState<{ items: Item[]; journal: Journal; shopping: Shopping; avoid: string[] }>()
  const [question, setQuestion] = useState('')
  const [pieceId, setPieceId] = useState('')
  const [occasion, setOccasion] = useState('Reunião com compradores')
  const [color, setColor] = useState('Azul-marinho')
  const [error, setError] = useState('')
  const [tomorrow, setTomorrow] = useState<DayWeather>()

  useEffect(() => {
    loadWeather().then((w) => setTomorrow(w.days[addDays(isoDate(new Date()), 1)])).catch(() => {})
    Promise.all([listItems(), getJournal(), getValue('shopping', {}), getProfile()]).then(([items, journal, shopping, profile]) => setData({ items, journal, shopping: { ...emptyShopping(), ...shopping }, avoid: profile.avoidColors })).catch(() => setError('Não foi possível ler os dados.'))
  }, [])

  if (!data) return <p>{error || 'A carregar…'}</p>

  const piece = data.items.find((i) => i.id === pieceId)
  const pieces = Object.fromEntries(data.items.map((i) => [i.id, name(i)]))

  return (
    <>
      <Card title="Perguntas guiadas">
        <p>Respostas por regras, calculadas no telemóvel com o seu guarda-roupa.</p>
        <Select label="Pergunta" value={question} options={QUESTIONS} empty="Escolher…" onChange={setQuestion} />
        {['combina', 'adequada'].includes(question) && <Select label="Peça" value={pieceId} options={pieces} empty="Escolher…" onChange={setPieceId} />}
        {['amanha', 'combina', 'adequada', 'elegante'].includes(question) && <Select label="Ocasião" value={occasion} options={ALL} onChange={setOccasion} />}
        {question === 'cores' && <Select label="Cor de partida" value={color} options={COLORS} onChange={setColor} />}
      </Card>
      {question && <Answer question={question} tomorrow={tomorrow} data={data} piece={piece} occasion={occasion} color={color} />}
      <AskAssistant items={data.items} />
      <button type="button" className={secondary} onClick={() => { location.hash = '#/hoje' }}>Voltar</button>
    </>
  )
}

function Answer({ question, tomorrow, data, piece, occasion, color }: { question: string; tomorrow?: DayWeather; data: { items: Item[]; journal: Journal; shopping: Shopping; avoid: string[] }; piece?: Item; occasion: string; color: string }) {
  const season = seasonOf(new Date(Date.now() + 864e5))
  const context = (level: string, anchor?: string) => ({ anchor, weather: question === 'amanha' ? tomorrow : undefined, occasion, level, season, exceptions: data.journal.exceptions[occasion] ?? [], daysSinceWorn: {} })
  const list = (lines: string[]) => <ul className="list-disc space-y-1 pl-5">{lines.map((l) => <li key={l}>{l}</li>)}</ul>
  const looks = (items: Item[], level: string, mustHave?: Item) => {
    const result = propose(items, context(level, mustHave?.id))
    const found = result.looks
    if (!found.length)
      return <p>{`Não consigo formar um conjunto. Falta: ${result.missing.join(', ')}.`}</p>
    return found.map((l) => (
      <div key={l.style} className="rounded-xl bg-mist p-3">
        <p className="font-semibold text-anthracite">{l.style} · {l.formality}</p>
        {list(l.items.map(name))}
        {l.warnings.map((w) => <p key={w} className="font-medium text-anthracite">{w}</p>)}
      </div>
    ))
  }
  const level = DEFAULT_LEVEL[occasion]
  const link = (lvl: string) => <a className={secondary} href={`#/looks/${ALL.indexOf(occasion)}/${FORMALITY.indexOf(lvl)}/${SEASONS.indexOf(season)}`}>Ver com fotografias</a>

  let body
  if (question === 'amanha') body = <>{looks(data.items, level)}{link(level)}</>
  else if (question === 'elegante') {
    const higher = FORMALITY[Math.max(0, FORMALITY.indexOf(level) - 1)]
    body = <>{list(['Acrescente um blazer, se o tiver.', 'Troque sapatilhas por sapatos e jeans por chinos ou calças clássicas.', 'Prefira camisa a t-shirt e limite-se a uma cor de destaque.'])}<p>Com as suas peças, um nível acima ({higher.toLowerCase()}):</p>{looks(data.items, higher)}{link(higher)}</>
  } else if (question === 'combina' || question === 'adequada') {
    if (!piece) body = <p>{data.items.length ? 'Escolha a peça.' : 'Ainda não há peças no guarda-roupa.'}</p>
    else if (question === 'adequada') body = list(checkItem(piece, occasion))
    else {
      body = <><p>Cores que costumam resultar com {piece.color.toLowerCase()}: {PAIRS[piece.color]?.join(', ').toLowerCase()}.</p>{looks(data.items, level, piece)}</>
    }
  } else if (question === 'jeans') {
    const have = (c: string) => data.items.filter((i) => i.category === c && i.availability === 'Disponível')
    body = <>
      {list(['Sim, em contextos smart casual ou casual elegante: jeans escuros, lisos e sem rasgões.', 'Evite em escrituras, CPCV e reuniões formais.', 'Um blazer menos estruturado resulta melhor do que o de um fato.'])}
      <p>No seu guarda-roupa: {have('Blazers').length} blazer(s) e {have('Jeans').length} par(es) de jeans disponíveis. A sua classificação de cada peça continua a mandar.</p>
    </>
  } else if (question === 'cores') {
    const mine = data.items.filter((i) => PAIRS[color].includes(i.color) && i.availability === 'Disponível')
    body = <><p>Com {color.toLowerCase()}: {PAIRS[color].join(', ').toLowerCase()}.</p>{mine.length ? <><p>Peças suas nessas cores:</p>{list([...new Set(mine.map(name))])}</> : <p>Não tem peças disponíveis nessas cores.</p>}</>
  } else if (question === 'comprar') {
    const missing = shoppingList(data.items, data.shopping, data.avoid, '').list.slice(0, 5)
    body = <>{missing.length ? list(missing.map((s) => `${s.name} (${s.priority.toLowerCase()}): ${s.why}`)) : <p>O guarda-roupa de base está completo.</p>}<a className={secondary} href="#/compras">Ver lista de compras</a></>
  } else body = list(professionalTips(data.items))

  return <Card title={QUESTIONS[question as keyof typeof QUESTIONS]}>{body}</Card>
}

/** Conversa livre e análise visual: partilha manual com um assistente, só com autorização. */
function AskAssistant({ items }: { items: Item[] }) {
  const [text, setText] = useState('')
  const [photo, setPhoto] = useState<Omit<Photo, 'id'>>()
  const [pieceId, setPieceId] = useState('')
  const [includeList, setIncludeList] = useState(false)
  const [message, setMessage] = useState('')

  const choose = async (id: string) => {
    setPieceId(id)
    setPhoto(id ? await getPhoto(id) : undefined)
  }
  const pick = async (file: File) => {
    try { setPhoto(await processPhoto(file)); setPieceId(''); setMessage('') }
    catch { setMessage('Não foi possível abrir essa imagem.') }
  }

  const compose = () => {
    const piece = items.find((i) => i.id === pieceId)
    const lines = ['És um consultor de imagem masculina. Responde em português de Portugal e justifica.', `Pergunta: ${text.trim()}`]
    if (piece) lines.push(`Peça na fotografia: ${name(piece)}. A minha classificação: ${RATINGS[piece.rating]}.`)
    if (includeList && items.length) lines.push('O meu guarda-roupa (respeita as classificações e não sugiras peças inadequadas):', ...items.map((i) => `- ${name(i)}; ${i.availability}; ${RATINGS[i.rating]}`))
    return lines.join('\n')
  }

  const share = async () => {
    if (!text.trim()) return setMessage('Escreva primeiro a pergunta.')
    const what = [photo && 'a fotografia', 'a pergunta', includeList && 'a lista do guarda-roupa'].filter(Boolean).join(', ')
    if (!confirm(`Vai enviar para fora da aplicação: ${what}. Continuar?`)) return
    const body = compose()
    const files = photo ? [new File([photo.full], 'peca.jpg', { type: 'image/jpeg' })] : []
    try {
      // algumas aplicações ignoram o texto quando recebem uma imagem: fica também copiado
      const copied = await navigator.clipboard?.writeText(body).then(() => true, () => false)
      if (navigator.share && (!files.length || navigator.canShare?.({ files }))) {
        await navigator.share(files.length ? { files, text: body } : { text: body })
        setMessage(copied ? 'Partilhado. O texto também ficou copiado: se não aparecer, cole-o.' : 'Partilhado.')
      } else setMessage(copied ? 'Este telemóvel não permite partilhar daqui. O texto ficou copiado: cole-o no assistente e anexe a fotografia.' : 'Não foi possível partilhar neste dispositivo.')
    } catch (e) {
      setMessage((e as Error).name === 'AbortError' ? 'Partilha cancelada.' : 'Não foi possível partilhar. Cole o texto copiado no assistente.')
    }
  }

  return (
    <Card title="Perguntar a um assistente">
      <p>Para perguntas livres ou análise da fotografia. Abre a partilha do telemóvel; escolha o Claude ou outro assistente. Conta para os limites dele e precisa de Internet.</p>
      <Text label="A sua pergunta" area value={text} onChange={setText} />
      <Select label="Peça do guarda-roupa" value={pieceId} options={Object.fromEntries(items.map((i) => [i.id, name(i)]))} empty="Nenhuma" onChange={choose} />
      <PhotoPicker onPick={pick} />
      {photo && <><BlobImage blob={photo.thumb} alt="Fotografia a partilhar" className="w-32 rounded-lg" /><button type="button" className="min-h-11 font-semibold underline" onClick={() => { setPhoto(undefined); setPieceId('') }}>Retirar fotografia</button></>}
      <label className="flex min-h-11 items-center gap-3 text-anthracite">
        <input type="checkbox" className="size-5 accent-anthracite" checked={includeList} onChange={(e) => setIncludeList(e.target.checked)} />
        Incluir a lista do guarda-roupa
      </label>
      <button type="button" className={primary} onClick={share}>Partilhar</button>
      {message && <p role="status" className="font-medium text-anthracite">{message}</p>}
    </Card>
  )
}
