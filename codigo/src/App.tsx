import { useEffect, useState } from 'react'
import { Boundary } from './boundary'
import { Icon, type IconName } from './icons'
import { isoDate } from './domain/week'
import { Consultant } from './consultant'
import { Perfil } from './profile'
import { Compras } from './shopping'
import { Looks, Ocasioes } from './looks'
import { Hoje, Week } from './today'
import { Wardrobe } from './wardrobe'

const SECTIONS: { id: string; label: string; icon: IconName; Screen: (props: { params: string[] }) => React.JSX.Element }[] = [
  { id: 'hoje', label: 'Hoje', icon: 'sun', Screen: Hoje },
  { id: 'ocasioes', label: 'Ocasiões', icon: 'calendar', Screen: Ocasioes },
  { id: 'guarda-roupa', label: 'Guarda-roupa', icon: 'hanger', Screen: Wardrobe },
  { id: 'looks', label: 'Looks', icon: 'layers', Screen: Looks },
  { id: 'perfil', label: 'Perfil', icon: 'user', Screen: Perfil },
]

const currentPath = () => location.hash.replace('#/', '')

export function App() {
  const [path, setPath] = useState(currentPath)
  const [day, setDay] = useState(() => isoDate(new Date()))

  // no Android a aplicação fica em memória de um dia para o outro: ao regressar, atualiza a data
  useEffect(() => {
    const check = () => document.visibilityState === 'visible' && setDay(isoDate(new Date()))
    document.addEventListener('visibilitychange', check)
    return () => document.removeEventListener('visibilitychange', check)
  }, [])

  useEffect(() => {
    const onChange = () => {
      setPath(currentPath())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])

  const [first, ...params] = path.split('/')
  // o consultor não tem lugar na barra: abre-se a partir de Hoje
  const consultant = first === 'consultor'
  const week = first === 'semana'
  const shop = first === 'compras'
  const active = SECTIONS.some((s) => s.id === first) ? first : shop ? 'guarda-roupa' : 'hoje'
  const section = SECTIONS.find((s) => s.id === active)!

  const title = consultant ? 'Consultor' : week ? 'Semana' : shop ? 'Compras' : section.label

  useEffect(() => {
    document.title = `${title} · Fashion Adviser`
  }, [title])

  return (
    <div className="mx-auto min-h-dvh max-w-md pb-28">
      <header className="bg-anthracite px-5 pb-6 pt-[calc(env(safe-area-inset-top)+1.25rem)] text-white">
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-gold">Fashion Adviser</p>
        <h1 className="mt-2 text-3xl font-light">{title}</h1>
      </header>

      <main key={day} className="space-y-4 px-4 pt-4">
        <Boundary key={first}>
          {consultant ? <Consultant /> : week ? <Week /> : shop ? <Compras /> : <section.Screen params={params} />}
        </Boundary>
      </main>

      <nav
        aria-label="Menu principal"
        className="fixed inset-x-0 bottom-0 border-t border-sand bg-white pb-[env(safe-area-inset-bottom)]"
      >
        <ul className="mx-auto grid max-w-md grid-cols-5">
          {SECTIONS.map((s) => (
            <li key={s.id}>
              <a
                href={`#/${s.id}`}
                aria-current={s.id === active ? 'page' : undefined}
                className={`flex min-h-16 flex-col items-center justify-center gap-1 border-t-2 text-[0.68rem] ${
                  s.id === active ? 'border-gold font-semibold text-anthracite' : 'border-transparent text-stone'
                }`}
              >
                <Icon name={s.icon} />
                {s.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
