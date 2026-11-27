import { Component, type ReactNode } from 'react'
import { primary, secondary } from './ui'

export class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div role="alert" className="space-y-3">
        <p>Algo correu mal neste ecrã. Os seus dados não foram apagados.</p>
        <button type="button" className={primary} onClick={() => location.reload()}>Tentar novamente</button>
        <a className={secondary} href="#/perfil">Ir ao Perfil e exportar uma cópia</a>
      </div>
    )
  }
}
