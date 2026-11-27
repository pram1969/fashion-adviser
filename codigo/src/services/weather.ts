import { getValue, setValue } from '../data/db'
import { GUIMARAES, type DayWeather, type Place } from '../domain/weather'

export interface Forecast { fetchedAt: number; place: Place; days: Record<string, DayWeather> }

const DAILY = ['temperature_2m_max', 'temperature_2m_min', 'apparent_temperature_max', 'apparent_temperature_min', 'precipitation_probability_max', 'precipitation_sum', 'wind_speed_10m_max']
const HUMIDITY = 'relative_humidity_2m_mean'

export function parseForecast(daily: any): Record<string, DayWeather> {
  const days: Record<string, DayWeather> = {}
  daily.time.forEach((date: string, i: number) => {
    const n = (key: string) => (typeof daily[key]?.[i] === 'number' ? (daily[key][i] as number) : undefined)
    const min = n('temperature_2m_min'), max = n('temperature_2m_max')
    if (min === undefined || max === undefined) return
    const rainChance = n('precipitation_probability_max'), rainMm = n('precipitation_sum')
    days[date] = {
      min, max, feelsMin: n('apparent_temperature_min') ?? min, feelsMax: n('apparent_temperature_max') ?? max,
      rainChance, rainMm, wind: n('wind_speed_10m_max'), humidity: n(HUMIDITY),
      rain: (rainMm ?? 0) >= 1 || (rainChance ?? 0) >= 60,
    }
  })
  return days
}

async function download(place: Place): Promise<Forecast> {
  const request = (vars: string[]) =>
    fetch(`https://api.open-meteo.com/v1/forecast?latitude=${place.lat}&longitude=${place.lon}&daily=${vars.join(',')}&timezone=auto&forecast_days=14`, { signal: AbortSignal.timeout(10_000) })
  let res = await request([...DAILY, HUMIDITY])
  if (res.status === 400) res = await request(DAILY)
  if (!res.ok) throw new Error('Serviço indisponível')
  return { fetchedAt: Date.now(), place, days: parseForecast((await res.json()).daily) }
}

export async function searchPlaces(name: string): Promise<(Place & { detail: string })[]> {
  const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=5&language=pt`, { signal: AbortSignal.timeout(10_000) })
  if (!res.ok) throw new Error('Serviço indisponível')
  return ((await res.json()).results ?? []).map((r: any) => ({ name: r.name, lat: r.latitude, lon: r.longitude, detail: [r.admin1, r.country].filter(Boolean).join(', ') }))
}

export interface Weather {
  place: Place
  auto: boolean
  days: Record<string, DayWeather>
  fetchedAt?: number
  failed: boolean
}

/** Previsão guardada, atualizada quando há rede; a introdução manual prevalece no seu dia. */
export async function loadWeather(force = false): Promise<Weather> {
  const place = await getValue<Place>('place', GUIMARAES)
  const auto = await getValue('weatherAuto', true)
  const manual = await getValue<Record<string, DayWeather>>('manualWeather', {})
  let cache = await getValue<Forecast | null>('forecast', null)
  if (cache && (cache.place.lat !== place.lat || cache.place.lon !== place.lon)) cache = null
  let failed = false
  if (auto && (force || !cache || Date.now() - cache.fetchedAt > 3600_000)) {
    try {
      cache = await download(place)
      await setValue('forecast', cache)
    } catch {
      failed = true
    }
  }
  return { place, auto, failed, fetchedAt: cache?.fetchedAt, days: { ...(auto ? cache?.days : {}), ...manual } }
}
