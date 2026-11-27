import { useEffect, useState } from 'react'

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>
}

// O evento pode chegar antes de o ecrã Perfil ser aberto, por isso é guardado aqui.
let pending: InstallPromptEvent | null = null
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((l) => l())

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  pending = e as InstallPromptEvent
  notify()
})
window.addEventListener('appinstalled', () => {
  pending = null
  notify()
})

export function useInstall() {
  const [, setTick] = useState(0)
  useEffect(() => {
    const l = () => setTick((t) => t + 1)
    listeners.add(l)
    return () => void listeners.delete(l)
  }, [])

  return {
    installed: window.matchMedia('(display-mode: standalone)').matches,
    install: pending
      ? async () => {
          await pending?.prompt()
          pending = null
          notify()
        }
      : null,
  }
}
