/** Ligação que cria no calendário um lembrete diário; o calendário é que notifica. */
export function reminderUrl(time: string, date: string, appUrl: string, zone: string) {
  const [h, m] = time.split(':').map(Number)
  const day = date.replace(/-/g, '')
  const stamp = (mins: number) => `${day}T${String(Math.floor(mins / 60) % 24).padStart(2, '0')}${String(mins % 60).padStart(2, '0')}00`
  const start = Math.min(h * 60 + m, 23 * 60 + 44)
  const params = new URLSearchParams({
    action: 'TEMPLATE', text: 'Fashion Adviser: o que vestir hoje', dates: `${stamp(start)}/${stamp(start + 15)}`,
    recur: 'RRULE:FREQ=DAILY', ctz: zone, details: `Abra a aplicação: ${appUrl}`,
  })
  return `https://calendar.google.com/calendar/render?${params}`
}
