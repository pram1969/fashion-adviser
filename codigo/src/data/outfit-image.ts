import { getPhoto } from './db'
import type { Item } from '../domain/types'

/** Compõe uma imagem do conjunto: só fotografias das peças e o nome de cada uma. */
export async function outfitImage(title: string, pieces: Item[]): Promise<File> {
  const W = 1080, cell = 500, gap = 27, top = 150, row = cell + 70
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = top + Math.ceil(pieces.length / 2) * row + 20
  const g = canvas.getContext('2d')!
  g.fillStyle = '#f7f5f1'
  g.fillRect(0, 0, W, canvas.height)
  g.fillStyle = '#26272b'
  g.fillRect(0, 0, W, 120)
  g.fillStyle = '#fff'
  g.font = '40px sans-serif'
  g.fillText(title, gap, 74, W - 2 * gap)
  for (const [n, item] of pieces.entries()) {
    const x = gap + (n % 2) * (cell + gap), y = top + Math.floor(n / 2) * row
    const photo = await getPhoto(item.id)
    g.fillStyle = '#e9e6df'
    g.fillRect(x, y, cell, cell)
    if (photo) {
      const img = await createImageBitmap(photo.full)
      const side = Math.min(img.width, img.height)
      g.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, x, y, cell, cell)
      img.close()
    }
    g.fillStyle = '#26272b'
    g.font = '30px sans-serif'
    g.fillText(`${item.category} · ${item.color}`, x, y + cell + 42, cell)
  }
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('imagem'))), 'image/jpeg', 0.9))
  return new File([blob], 'conjunto.jpg', { type: 'image/jpeg' })
}

/** Partilha pelo menu do telemóvel ou, se não for possível, descarrega a imagem. */
export async function shareFile(file: File): Promise<string> {
  if (navigator.share && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return 'Imagem partilhada.'
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'Partilha cancelada.'
    }
  }
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = file.name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
  return 'Imagem guardada em Transferências.'
}
