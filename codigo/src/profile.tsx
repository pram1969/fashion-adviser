import { useEffect, useState } from 'react'
import { exportBackup, importBackup } from './data/backup'
import { getPhoto, getProfile, saveProfile } from './data/db'
import { processPhoto } from './data/images'
import { reminderUrl } from './domain/reminder'
import { isoDate } from './domain/week'
import { COLORS, FORMALITY, type Photo, type Profile } from './domain/types'
import { useInstall } from './pwa'
import { BlobImage, Card, Chips, PhotoPicker, primary, secondary, Text } from './ui'

export function Perfil() {
  const [version, setVersion] = useState(0)
  return (
    <>
      <PersonalData key={version} />
      <Backup onRestored={() => setVersion((v) => v + 1)} />
      <Reminder />
      <AppStatus />
    </>
  )
}

function PersonalData() {
  const [profile, setProfile] = useState<Profile>()
  const [photo, setPhoto] = useState<Omit<Photo, 'id'> | null>()
  const [changedPhoto, setChangedPhoto] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    getProfile().then(setProfile).catch(() => setMessage('Não foi possível ler o perfil.'))
    getPhoto('profile').then((p) => setPhoto(p ?? null)).catch(() => {})
  }, [])

  if (!profile) return <p>{message || 'A carregar…'}</p>

  const set = <K extends keyof Profile>(key: K, value: Profile[K]) => { setProfile((p) => ({ ...p!, [key]: value })); setMessage('') }
  const field = (key: 'age' | 'height' | 'weight' | 'topSize' | 'trouserSize' | 'jacketSize' | 'shoeSize' | 'brands' | 'budget', label: string, numeric?: boolean) =>
    <Text label={label} numeric={numeric} value={profile[key]} onChange={(v) => set(key, v)} />

  const pick = async (file: File) => {
    try { setPhoto(await processPhoto(file)); setChangedPhoto(true); setMessage('') }
    catch { setMessage('Não foi possível abrir essa imagem.') }
  }

  const save = async () => {
    try {
      await saveProfile(profile, !changedPhoto ? undefined : photo ? { id: 'profile', full: photo.full, thumb: photo.thumb } : null)
      navigator.storage?.persist?.()
      setMessage('Perfil guardado.')
    } catch { setMessage('Não foi possível guardar o perfil.') }
  }

  return (
    <Card title="Perfil pessoal">
      <div className="grid grid-cols-3 gap-2">{field('age', 'Idade', true)}{field('height', 'Altura (cm)', true)}{field('weight', 'Peso (kg)', true)}</div>
      <div className="grid grid-cols-2 gap-2">{field('topSize', 'Camisa / polo')}{field('trouserSize', 'Calças')}{field('jacketSize', 'Casaco / blazer')}{field('shoeSize', 'Calçado')}</div>
      <Chips label="Cores preferidas" options={COLORS} selected={profile.likedColors} onChange={(v) => set('likedColors', v)} />
      <Chips label="Cores a evitar" options={COLORS} selected={profile.avoidColors} onChange={(v) => set('avoidColors', v)} />
      <Chips label="Estilos preferidos" options={FORMALITY} selected={profile.styles} onChange={(v) => set('styles', v)} />
      {field('brands', 'Marcas preferidas')}
      {field('budget', 'Orçamento disponível (€)', true)}
      <p className="font-medium text-anthracite">Fotografia pessoal (opcional)</p>
      {photo && <BlobImage blob={photo.full} alt="Fotografia pessoal" className="max-h-72 w-full rounded-xl bg-mist object-contain" />}
      <PhotoPicker onPick={pick} />
      {photo && <button type="button" className="min-h-11 w-full font-semibold text-red-800" onClick={() => { setPhoto(null); setChangedPhoto(true) }}>Remover fotografia</button>}
      <button type="button" className={primary} onClick={save}>Guardar perfil</button>
      {message && <p role="status" className="font-medium text-anthracite">{message}</p>}
    </Card>
  )
}

function Backup({ onRestored }: { onRestored: () => void }) {
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  const run = async (work: () => Promise<string>) => {
    setBusy(true)
    setMessage('A processar…')
    try { setMessage(await work()) }
    catch (e) { setMessage(e instanceof Error ? e.message : 'A operação falhou.') }
    finally { setBusy(false) }
  }

  return (
    <Card title="Cópia de segurança">
      <p>Guarde o ficheiro fora do telemóvel de vez em quando. Contém as suas fotografias e dados, sem proteção por palavra-passe.</p>
      <button type="button" className={primary} disabled={busy} onClick={() => run(async () => `Cópia criada com ${await exportBackup()} peça(s). Procure-a em Transferências.`)}>Exportar cópia</button>
      <label className={secondary}>
        Importar cópia
        <input type="file" accept="application/json,.json" className="sr-only" disabled={busy}
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file && confirm('Importar esta cópia? Peças iguais serão substituídas e o perfil atual também.'))
              run(async () => { const n = await importBackup(file); onRestored(); return `Importadas ${n} peça(s).` })
          }} />
      </label>
      {message && <p role="status" className="font-medium text-anthracite">{message}</p>}
    </Card>
  )
}

function Reminder() {
  const [time, setTime] = useState('07:30')
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
  const url = reminderUrl(time || '07:30', isoDate(new Date()), location.origin + location.pathname, zone)
  return (
    <Card title="Lembrete diário (opcional)">
      <p>Sem servidor, a aplicação não consegue notificar quando está fechada. O lembrete fica no Google Calendar, que avisa todos os dias à hora escolhida.</p>
      <label className="block font-medium text-anthracite">
        Hora do lembrete
        <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className="mt-1 min-h-12 w-full rounded-xl border border-sand bg-white px-3 text-base" />
      </label>
      <a className={secondary} href={url} target="_blank" rel="noopener noreferrer">Criar lembrete no calendário</a>
      <p>No ecrã que abre, toque em Guardar. Para o desligar, apague o evento no calendário.</p>
    </Card>
  )
}

function AppStatus() {
  const { installed, install } = useInstall()
  const [offline, setOffline] = useState(false)
  const [persisted, setPersisted] = useState<boolean>()

  useEffect(() => {
    let alive = true
    navigator.serviceWorker?.ready.then(() => alive && setOffline(true))
    navigator.storage?.persisted?.().then((p) => alive && setPersisted(p))
    return () => void (alive = false)
  }, [])

  return (
    <Card title="Aplicação e privacidade">
      {installed ? <p>Instalada no telemóvel.</p> : install ? <button type="button" onClick={install} className={primary}>Instalar Fashion Adviser</button> : <p>No Chrome, abra o menu ⋮ e escolha «Adicionar ao ecrã principal».</p>}
      <p>{offline ? 'Pronta para utilização sem Internet.' : 'Abra uma vez com Internet para funcionar offline.'}</p>
      {persisted !== undefined && <p>{persisted ? 'Armazenamento persistente concedido pelo sistema.' : 'O sistema ainda não garantiu armazenamento persistente. Faça cópias de segurança.'}</p>}
      <p>Não há conta. Peças e fotografias ficam neste telemóvel e só saem se as partilhar (consultor ou imagem de um conjunto) ou exportar. A meteorologia automática envia apenas a localização escolhida ao Open-Meteo. O lembrete diário só cria um evento no seu calendário. Apagar os dados do browser apaga o guarda-roupa.</p>
    </Card>
  )
}
