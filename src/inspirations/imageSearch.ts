/** Recherche d'un objet à partir de sa photo (recherche visuelle), sans serveur. */

/** Zone de l'image, en fractions de sa largeur et de sa hauteur (0 à 1). */
export interface Crop {
  x: number
  y: number
  w: number
  h: number
}

export const FULL_IMAGE: Crop = { x: 0, y: 0, w: 1, h: 1 }

const clamp = (v: number) => Math.min(1, Math.max(0, v))

/** Rectangle tracé entre deux points (dans n'importe quel sens), borné à l'image. */
export function cropFromPoints(ax: number, ay: number, bx: number, by: number): Crop {
  const x1 = clamp(Math.min(ax, bx))
  const y1 = clamp(Math.min(ay, by))
  const x2 = clamp(Math.max(ax, bx))
  const y2 = clamp(Math.max(ay, by))
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 }
}

/** Un tracé trop petit (simple clic) revient à l'image entière. */
export function isUsableCrop(c: Crop): boolean {
  return c.w >= 0.03 && c.h >= 0.03
}

/** Zone en pixels pour une image de cette taille (au moins 1 px). */
export function cropToPixels(c: Crop, width: number, height: number) {
  const sx = Math.round(c.x * width)
  const sy = Math.round(c.y * height)
  return {
    sx,
    sy,
    sw: Math.max(1, Math.min(width - sx, Math.round(c.w * width))),
    sh: Math.max(1, Math.min(height - sy, Math.round(c.h * height))),
  }
}

/** Côté maximal de l'extrait envoyé : assez pour la reconnaissance, léger à partager. */
const MAX_SIDE = 1600

/** Extrait PNG de la zone choisie (le presse-papiers n'accepte que le PNG). */
export async function cropToPng(image: Blob, crop: Crop): Promise<Blob> {
  const bitmap = await createImageBitmap(image)
  const { sx, sy, sw, sh } = cropToPixels(crop, bitmap.width, bitmap.height)
  const scale = Math.min(1, MAX_SIDE / Math.max(sw, sh))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(sw * scale)
  canvas.height = Math.round(sh * scale)
  canvas.getContext('2d')!.drawImage(bitmap, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Extrait impossible'))), 'image/png'),
  )
}

/** Le téléphone sait-il partager une image vers une autre app (Google Lens, Google…) ? */
export function canShareImage(): boolean {
  if (typeof navigator === 'undefined' || !navigator.canShare) return false
  const probe = new File([new Uint8Array(1)], 'objet.png', { type: 'image/png' })
  return navigator.canShare({ files: [probe] })
}

/** Sites de recherche par image où l'on colle l'extrait copié. */
export const VISUAL_ENGINES = [
  { name: 'Google Lens', url: 'https://images.google.com/', hint: "cliquez sur l'appareil photo puis collez (Ctrl+V)" },
  { name: 'Bing', url: 'https://www.bing.com/visualsearch', hint: 'collez (Ctrl+V)' },
] as const
