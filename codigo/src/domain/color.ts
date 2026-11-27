/** Nome (da lista COLORS) de um píxel. */
export function colorName(r: number, g: number, b: number): string {
  const max = Math.max(r, g, b) / 255, min = Math.min(r, g, b) / 255
  const l = (max + min) / 2, d = max - min
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1))
  let h = 0
  if (d) {
    const [x, y, z] = [r / 255, g / 255, b / 255]
    h = max === x ? ((y - z) / d + 6) % 6 : max === y ? (z - x) / d + 2 : (x - y) / d + 4
    h *= 60
  }
  if (l < 0.13) return 'Preto'
  if (l > 0.86 && d < 0.12) return 'Branco'
  if (d < 0.07 || s < 0.1) return l < 0.34 ? 'Antracite' : l < 0.8 ? 'Cinzento' : 'Branco'
  if (h >= 200 && h < 255) return l < 0.28 ? 'Azul-marinho' : l > 0.65 ? 'Azul-claro' : 'Azul'
  if (h >= 15 && h < 50) {
    if (l < 0.36) return 'Castanho'
    if (l > 0.62 && s < 0.65) return 'Bege'
    return s > 0.75 && l > 0.45 ? 'Laranja' : 'Camel'
  }
  if (h >= 50 && h < 70) return l > 0.65 && s < 0.5 ? 'Bege' : l < 0.45 ? 'Caqui' : 'Amarelo'
  if (h >= 70 && h < 170) return h < 100 && s < 0.45 ? 'Caqui' : 'Verde'
  if (h >= 170 && h < 200) return l > 0.6 ? 'Azul-claro' : 'Azul'
  if (h >= 255 && h < 320) return 'Roxo'
  if (l > 0.65) return 'Rosa'
  return l < 0.32 ? 'Bordô' : 'Vermelho'
}

/**
 * Cor predominante da peça numa imagem RGBA. Ignora o fundo (estimado pela moldura)
 * e olha para o centro. É uma sugestão: a luz da fotografia altera o resultado.
 */
export function dominantColor(data: Uint8ClampedArray, width: number, height: number): string {
  const at = (x: number, y: number) => { const i = (y * width + x) * 4; return [data[i], data[i + 1], data[i + 2]] }
  const edge: number[][] = []
  for (let x = 0; x < width; x += 2) edge.push(at(x, 0), at(x, height - 1))
  for (let y = 0; y < height; y += 2) edge.push(at(0, y), at(width - 1, y))
  const background = [0, 1, 2].map((c) => edge.map((p) => p[c]).sort((a, b) => a - b)[edge.length >> 1])

  const count = (skipBackground: boolean) => {
    const votes: Record<string, number> = {}
    let total = 0
    for (let y = Math.floor(height * 0.2); y < height * 0.8; y++)
      for (let x = Math.floor(width * 0.2); x < width * 0.8; x++) {
        const p = at(x, y)
        if (skipBackground && Math.hypot(p[0] - background[0], p[1] - background[1], p[2] - background[2]) < 32) continue
        const name = colorName(p[0], p[1], p[2])
        votes[name] = (votes[name] ?? 0) + 1
        total++
      }
    return { votes, total }
  }
  let { votes, total } = count(true)
  // se quase tudo se confunde com o fundo, a peça enche a fotografia
  if (total < width * height * 0.36 * 0.12) ({ votes, total } = count(false))
  const [name, n] = Object.entries(votes).sort((a, b) => b[1] - a[1])[0]
  return n / total < 0.34 ? 'Multicor' : name
}
