import { useEffect, useMemo, useState } from 'react'
import { DEFAULT_LEVEL } from './domain/engine'
import { planDays, type DayPlan } from './domain/planner'
import { PERSONAL_OCCASIONS, PRO_OCCASIONS, type PlanEntry } from './domain/types'
import { advise, type DayWeather, type Place } from './domain/weather'
import { addDays, isoDate, longDate, weekOf } from './domain/week'
import { getValue, setValue } from './data/db'
import { Actions, Collage, useData, type Data, type Update } from './looks'
import { loadWeather, searchPlaces, type Weather } from './services/weather'
import { Card, primary, secondary, Select, Text } from './ui'

const ALL = [...PRO_OCCASIONS, ...PERSONAL_OCCASIONS]
const degrees = (n: number) => `${Math.round(n)} °C`

function useWeather() {
  const [weather, setWeather] = useState<Weather>()
  const refresh = (force = false) => loadWeather(force).then(setWeather).catch(() => {})
  useEffect(() => {
    refresh()
    const online = () => refresh(true)
    const resume = () => document.visibilityState === 'visible' && refresh()
    window.addEventListener('online', online)
    document.addEventListener('visibilitychange', resume)
    return () => {
      window.removeEventListener('online', online)
      document.removeEventListener('visibilitychange', resume)
    }
  }, [])
  return { weather, refresh }
}

const summary = (w: DayWeather) =>
  w.manual ? `${degrees(w.max)}, ${w.rain ? 'com chuva' : 'sem chuva'} (indicado por si)` : `${degrees(w.min)} a ${degrees(w.max)}${w.rain ? ' · chuva' : ''}`

function WeatherCard({ weather, date, refresh }: { weather?: Weather; date: string; refresh: (force?: boolean) => void }) {
  const [temp, setTemp] = useState('')
  const [rain, setRain] = useState(false)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<(Place & { detail: string })[]>()
  const [message, setMessage] = useState('')

  if (!weather) return <Card title="Meteorologia"><p>A obter a previsão…</p></Card>
  const day = weather.days[date]

  const setManual = async (value?: DayWeather) => {
    const all = await getValue<Record<string, DayWeather>>('manualWeather', {})
    if (value) all[date] = value
    else delete all[date]
    await setValue('manualWeather', all)
    refresh()
  }
  const saveManual = () => {
    const t = Number(temp.replace(',', '.'))
    if (!temp.trim() || !Number.isFinite(t) || t < -30 || t > 50) return setMessage('Indique uma temperatura válida.')
    setMessage('')
    setManual({ min: t, max: t, feelsMin: t, feelsMax: t, rain, manual: true })
  }
  const search = async () => {
    if (query.trim().length < 2) return setMessage('Escreva o nome da localidade.')
    setMessage('A procurar…')
    try {
      const found = await searchPlaces(query.trim())
      setResults(found)
      setMessage(found.length ? '' : 'Não encontrei essa localidade.')
    } catch { setMessage('Sem ligação ao serviço de localidades.') }
  }
  const choose = async (p: Place) => {
    await setValue('place', { name: p.name, lat: p.lat, lon: p.lon })
    setResults(undefined)
    setQuery('')
    refresh(true)
  }

  return (
    <Card title={`Meteorologia · ${weather.place.name}`}>
      {day ? (
        <>
          <p className="text-2xl text-anthracite">{summary(day)}</p>
          {!day.manual && (
            <p>
              Sensação {degrees(day.feelsMin)} a {degrees(day.feelsMax)}
              {day.rainChance !== undefined && ` · chuva ${day.rainChance}%`}
              {day.wind !== undefined && ` · vento ${Math.round(day.wind)} km/h`}
              {day.humidity !== undefined && ` · humidade ${Math.round(day.humidity)}%`}
            </p>
          )}
          <ul className="list-disc pl-5">{advise(day).map((a) => <li key={a}>{a}</li>)}</ul>
        </>
      ) : <p>Sem previsão para hoje. Pode indicá-la abaixo.</p>}
      {weather.failed && <p role="status">Não foi possível atualizar a previsão.</p>}
      {weather.auto && weather.fetchedAt && <p className="text-xs">Atualizada em {new Date(weather.fetchedAt).toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' })}. Dados: <a className="underline" href="https://open-meteo.com/">Open-Meteo.com</a></p>}

      <details className="rounded-xl bg-mist px-3">
        <summary className="min-h-11 cursor-pointer content-center font-medium text-anthracite">Alterar</summary>
        <div className="space-y-3 pb-3">
          <label className="flex min-h-11 items-center gap-3 text-anthracite">
            <input type="checkbox" className="size-5 accent-anthracite" checked={weather.auto} onChange={async (e) => { await setValue('weatherAuto', e.target.checked); refresh(e.target.checked) }} />
            Obter a previsão automaticamente
          </label>
          {weather.auto && <button type="button" className={secondary} onClick={() => refresh(true)}>Atualizar agora</button>}
          <Text label="Localidade" value={query} onChange={setQuery} />
          <button type="button" className={secondary} onClick={search}>Procurar localidade</button>
          {results?.map((r) => <button key={`${r.lat},${r.lon}`} type="button" className={secondary} onClick={() => choose(r)}>{r.name}{r.detail ? ` · ${r.detail}` : ''}</button>)}
          <Text label="Temperatura de hoje (°C), manual" numeric value={temp} onChange={setTemp} />
          <label className="flex min-h-11 items-center gap-3 text-anthracite">
            <input type="checkbox" className="size-5 accent-anthracite" checked={rain} onChange={(e) => setRain(e.target.checked)} />
            Está a chover
          </label>
          <button type="button" className={secondary} onClick={saveManual}>Usar estes valores</button>
          {day?.manual && <button type="button" className={secondary} onClick={() => setManual()}>Voltar à previsão</button>}
          {message && <p role="status" className="font-medium text-anthracite">{message}</p>}
        </div>
      </details>
    </Card>
  )
}

function setPlan(data: Data, update: Update, day: DayPlan, change: Partial<PlanEntry>) {
  return update({ plan: { ...data.journal.plan, [day.date]: { occasion: day.occasion, note: day.note, pieces: data.journal.plan[day.date]?.pieces, ...change } } })
}

function Appointment({ data, update, day }: { data: Data; update: Update; day: DayPlan }) {
  const [note, setNote] = useState(day.note)
  return (
    <div className="space-y-2">
      <Select label="Compromisso" value={day.occasion} options={ALL} onChange={(occasion) => setPlan(data, update, day, { occasion, pieces: undefined })} />
      <div onBlur={() => note !== day.note && setPlan(data, update, day, { note })}>
        <Text label="Nota (opcional)" value={note} onChange={setNote} />
      </div>
    </div>
  )
}

function Outfit({ data, update, day, allowWear }: { data: Data; update: Update; day: DayPlan; allowWear: boolean }) {
  if (!day.pieces.length)
    return (
      <>
        <p className="text-sm">Sem conjunto possível. Falta: {day.missing.join(', ')}.</p>
        {day.unrated > 0 && <p className="rounded-xl bg-beige p-3 text-sm">Há {day.unrated} peça(s) por classificar. Para entrarem nas sugestões de trabalho, abra cada uma no guarda-roupa, toque em «Editar ou reavaliar» e escolha a classificação.</p>}
      </>
    )
  const same = (ids: string[]) => ids.length === day.pieces.length && ids.every((i) => day.pieces.includes(i))
  const index = day.looks.findIndex((l) => same(l.items.map((i) => i.id)))
  const look = day.looks[index]
  const alternative = day.looks.find((_, i) => i !== index)
  const style = look?.style ?? 'Guardado'
  const formality = look?.formality ?? DEFAULT_LEVEL[day.occasion]
  const choose = (ids: string[]) => setPlan(data, update, day, { pieces: ids })
  const warnings = look?.warnings ?? []

  return (
    <div className="space-y-3">
      <p className="text-sm font-semibold">{day.saved ? 'Conjunto escolhido' : 'Sugestão'} · {style}</p>
      <Collage pieces={day.pieces} data={data} />
      {look && <ul className="list-disc pl-5 text-sm text-stone">{look.reasons.map((r) => <li key={r}>{r}</li>)}</ul>}
      {warnings.length > 0 && <ul className="rounded-xl bg-beige p-3 text-sm">{warnings.map((w) => <li key={w}>{w}</li>)}</ul>}
      {allowWear && <Actions pieces={day.pieces} occasion={day.occasion} style={style} formality={formality} data={data} update={update} date={day.date} />}
      {day.saved
        ? <button type="button" className={secondary} onClick={() => setPlan(data, update, day, { pieces: undefined })}>Voltar à sugestão automática</button>
        : <button type="button" className={secondary} onClick={() => choose(day.pieces)}>Fixar este conjunto</button>}
      {alternative && (
        <div className="space-y-2 rounded-xl bg-mist p-3">
          <p className="text-sm font-semibold">Alternativa · {alternative.style}</p>
          <Collage pieces={alternative.items.map((i) => i.id)} data={data} />
          <button type="button" className={secondary} onClick={() => choose(alternative.items.map((i) => i.id))}>Preferir a alternativa</button>
        </div>
      )}
    </div>
  )
}

export function Hoje() {
  const { data, error, update } = useData()
  const { weather, refresh } = useWeather()
  const date = isoDate(new Date())
  const days = useMemo(() => (data && weather ? planDays(weekOf(date).filter((d) => d >= date), data.items, data.journal, data.profile, weather.days) : []), [data, weather, date])

  const header = (
    <>
      <p className="text-lg first-letter:uppercase">{longDate(date)} de {date.slice(0, 4)}</p>
      <WeatherCard weather={weather} date={date} refresh={refresh} />
    </>
  )
  if (!data || !weather) return <>{header}<p>{error || 'A carregar…'}</p></>

  const day = days[0]

  return (
    <>
      {header}
      {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
      <Card title="O seu dia">
        <Appointment key={day.date} data={data} update={update} day={day} />
        <Outfit data={data} update={update} day={day} allowWear />
        {!day.pieces.length && <a className={primary} href="#/guarda-roupa">Ir ao guarda-roupa</a>}
      </Card>
      <a className={secondary} href="#/semana">Planear a semana</a>
      <a className={secondary} href="#/consultor">Abrir consultor</a>
    </>
  )
}

export function Week() {
  const { data, error, update } = useData()
  const { weather } = useWeather()
  const [offset, setOffset] = useState(0)
  const today = isoDate(new Date())
  const dates = weekOf(addDays(today, offset * 7))
  const first = dates[0]
  // as semanas futuras têm em conta o que está previsto para os dias anteriores
  const planned = useMemo(() => {
    if (!data || !weather) return []
    const lead = offset > 0 ? Array.from({ length: offset * 7 }, (_, i) => addDays(today, i)).filter((d) => d < first) : []
    return planDays([...lead, ...weekOf(first).filter((d) => d >= today)], data.items, data.journal, data.profile, weather.days)
  }, [data, weather, offset, today, first])
  if (!data || !weather) return <p>{error || 'A carregar…'}</p>

  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className={secondary} onClick={() => setOffset(offset - 1)}>Semana anterior</button>
        <button type="button" className={secondary} onClick={() => setOffset(offset + 1)}>Semana seguinte</button>
      </div>
      {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
      {dates.map((date) => {
        const day = planned.find((d) => d.date === date)
        const worn = data.journal.history.filter((w) => w.date === date)
        const forecast = weather.days[date]
        return (
          <section key={date} aria-label={longDate(date)} className="space-y-3 rounded-2xl border border-sand bg-white p-4">
            <h2 className="font-semibold first-letter:uppercase">{longDate(date)}{date === today ? ' · hoje' : ''}</h2>
            {day ? (
              <>
                <p className="text-sm text-stone">{forecast ? summary(forecast) : 'Sem previsão: sugestão pela estação.'}</p>
                <details>
                  <summary className="min-h-11 cursor-pointer content-center text-sm font-medium">{day.occasion}{day.note ? ` · ${day.note}` : ''} · ver conjunto</summary>
                  <div className="space-y-3 pt-2">
                    <Appointment data={data} update={update} day={day} />
                    <Outfit data={data} update={update} day={day} allowWear={date === today} />
                  </div>
                </details>
              </>
            ) : worn.length ? (
              worn.map((w) => <div key={w.id} className="space-y-2"><p className="text-sm text-stone">Usado · {w.occasion}</p><Collage pieces={w.pieces} data={data} /></div>)
            ) : <p className="text-sm text-stone">Sem registo.</p>}
          </section>
        )
      })}
      <a className={secondary} href="#/looks">Ver histórico completo</a>
      <a className={secondary} href="#/hoje">Voltar</a>
    </>
  )
}
