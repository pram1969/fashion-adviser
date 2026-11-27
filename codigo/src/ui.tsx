import { useEffect, useState, type ReactNode } from 'react'

export function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-sand bg-white p-5">
      <h2 className="mb-2 text-base font-semibold">{title}</h2>
      <div className="space-y-3 text-sm leading-relaxed text-stone">{children}</div>
    </section>
  )
}

export function Soon({ phase, children }: { phase: number; children: ReactNode }) {
  return (
    <section className="rounded-2xl bg-beige p-5">
      <p className="text-xs font-semibold uppercase tracking-widest">Chega na fase {phase}</p>
      <p className="mt-2 text-sm leading-relaxed">{children}</p>
    </section>
  )
}

export const primary = 'flex min-h-12 w-full items-center justify-center rounded-xl bg-anthracite px-4 text-center font-semibold text-white disabled:opacity-50'
export const secondary = 'flex min-h-12 w-full cursor-pointer items-center justify-center rounded-xl border border-anthracite bg-white px-4 text-center font-semibold text-anthracite'
const control = 'mt-1 min-h-12 w-full rounded-xl border border-sand bg-white px-3 text-base text-anthracite'

export function Text({ label, value, onChange, numeric, area }: { label: string; value: string; onChange: (v: string) => void; numeric?: boolean; area?: boolean }) {
  return (
    <label className="block text-sm font-medium text-anthracite">
      {label}
      {area ? (
        <textarea aria-label={label} className={`${control} py-2`} rows={3} value={value} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input aria-label={label} className={control} inputMode={numeric ? 'decimal' : undefined} value={value} onChange={(e) => onChange(e.target.value)} />
      )}
    </label>
  )
}

export function Select({ label, value, options, onChange, empty }: { label: string; value: string; options: readonly string[] | Record<string, string>; onChange: (v: string) => void; empty?: string }) {
  const entries = Array.isArray(options) ? options.map((o) => [o, o]) : Object.entries(options)
  return (
    <label className="block text-sm font-medium text-anthracite">
      {label}
      <select aria-label={label} className={control} value={value} onChange={(e) => onChange(e.target.value)}>
        {empty !== undefined && <option value="">{empty}</option>}
        {entries.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
      </select>
    </label>
  )
}

export function Chips({ label, options, selected, onChange }: { label: string; options: readonly string[]; selected: string[]; onChange: (v: string[]) => void }) {
  return (
    <fieldset>
      <legend className="text-sm font-medium text-anthracite">{label}</legend>
      <div className="mt-1 flex flex-wrap gap-2">
        {options.map((o) => {
          const on = selected.includes(o)
          return (
            <button key={o} type="button" aria-pressed={on} onClick={() => onChange(on ? selected.filter((s) => s !== o) : [...selected, o])}
              className={`min-h-11 rounded-full border px-3 text-sm ${on ? 'border-anthracite bg-anthracite text-white' : 'border-sand bg-white text-anthracite'}`}>
              {o}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}

export function BlobImage({ blob, alt, className }: { blob?: Blob; alt: string; className: string }) {
  const [url, setUrl] = useState('')
  useEffect(() => {
    if (!blob) return setUrl('')
    const u = URL.createObjectURL(blob)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [blob])
  return url ? <img src={url} alt={alt} className={className} /> : <div className={`${className} bg-mist`} />
}

export function PhotoPicker({ onPick }: { onPick: (file: File) => void }) {
  const input = (capture: boolean, label: string) => (
    <label className={secondary}>
      {label}
      <input type="file" accept="image/*" className="sr-only" {...(capture ? { capture: 'environment' as const } : {})}
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) onPick(file)
        }} />
    </label>
  )
  return <div className="grid grid-cols-2 gap-2">{input(true, 'Câmara')}{input(false, 'Galeria')}</div>
}
