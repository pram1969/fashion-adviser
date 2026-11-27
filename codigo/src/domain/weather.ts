export interface DayWeather {
  min: number; max: number; feelsMin: number; feelsMax: number
  rainChance?: number; rainMm?: number; wind?: number; humidity?: number
  rain: boolean
  manual?: boolean
}
export interface Place { name: string; lat: number; lon: number }
export const GUIMARAES: Place = { name: 'Guimarães', lat: 41.44, lon: -8.29 }

export const isHot = (w: DayWeather) => w.feelsMax >= 24
export const isCool = (w: DayWeather) => w.feelsMin <= 12
export const isCold = (w: DayWeather) => w.feelsMin <= 9
export const isWindy = (w: DayWeather) => (w.wind ?? 0) >= 30

export function advise(w: DayWeather): string[] {
  const out: string[] = []
  if (w.rain) out.push('Chuva: calçado impermeável e um casaco que aguente água.')
  if (isCold(w)) out.push('Frio: vista por camadas.')
  else if (isHot(w)) out.push('Calor: tecidos leves e cores claras.')
  else out.push('Temperatura amena: combinação intermédia.')
  if (isWindy(w)) out.push('Vento: uma camada exterior ajuda.')
  if (isHot(w) && (w.humidity ?? 0) >= 70) out.push('Humidade alta: prefira tecidos que respirem.')
  return out
}
