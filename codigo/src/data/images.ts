import { dominantColor } from '../domain/color'
import type { Photo } from '../domain/types'

function draw(source: ImageBitmap, max: number): Promise<Blob> {
  const scale = Math.min(1, max / Math.max(source.width, source.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(source.width * scale)
  canvas.height = Math.round(source.height * scale)
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height)
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Falha ao processar a imagem.'))), 'image/jpeg', 0.82),
  )
}

/** Reduz a fotografia no próprio telemóvel antes de a guardar. */
export async function processPhoto(file: Blob): Promise<Omit<Photo, 'id'>> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  try {
    return { full: await draw(bitmap, 1280), thumb: await draw(bitmap, 360) }
  } finally {
    bitmap.close()
  }
}

/** Sugestão de cor, calculada no telemóvel a partir da miniatura. */
export async function suggestColor(photo: Blob): Promise<string> {
  const bitmap = await createImageBitmap(photo, { resizeWidth: 80, resizeHeight: 80 })
  try {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 80
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!
    ctx.drawImage(bitmap, 0, 0)
    return dominantColor(ctx.getImageData(0, 0, 80, 80).data, 80, 80)
  } finally {
    bitmap.close()
  }
}
