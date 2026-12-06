import { useRef, useState, type PointerEvent } from 'react'
import {
  FULL_IMAGE,
  VISUAL_ENGINES,
  canShareImage,
  cropFromPoints,
  cropToPng,
  isUsableCrop,
  type Crop,
} from './imageSearch'

interface Props {
  /** La photo de l'inspiration, ou rien pour un simple lien. */
  image?: Blob
  /** Adresse locale de cette photo, pour l'afficher. */
  imageUrl?: string
  /** Ajoute une capture à un lien qui n'en a pas. */
  onAttach(file: File): void
}

/** Recherche de l'objet par sa photo : on entoure l'objet, puis on l'envoie à Google Lens ou Bing. */
export default function VisualSearch({ image, imageUrl, onAttach }: Props) {
  const [crop, setCrop] = useState<Crop>(FULL_IMAGE)
  const [drag, setDrag] = useState<{ x: number; y: number } | undefined>()
  const [status, setStatus] = useState<string | undefined>()
  const frame = useRef<HTMLDivElement>(null)
  const capture = useRef<HTMLInputElement>(null)
  const share = canShareImage()

  if (!image) {
    return (
      <div className="visual-search">
        <p className="muted">Pour rechercher l'objet par sa photo, ajoutez une capture d'écran de la publication.</p>
        <button onClick={() => capture.current?.click()}>📷 Ajouter une capture</button>
        <input
          ref={capture}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) onAttach(file)
            e.target.value = ''
          }}
        />
      </div>
    )
  }

  const point = (e: PointerEvent) => {
    const r = frame.current!.getBoundingClientRect()
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }
  }
  const extract = () => cropToPng(image, crop)

  const shareImage = async () => {
    try {
      const file = new File([await extract()], 'objet.png', { type: 'image/png' })
      await navigator.share({ files: [file], title: 'Trouver cet objet' })
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError')) setStatus("Le partage n'a pas fonctionné.")
    }
  }

  const copyAndOpen = (engine: (typeof VISUAL_ENGINES)[number]) => {
    // Copie lancée pendant le clic (exigé par Safari), l'image est préparée en parallèle.
    navigator.clipboard
      .write([new ClipboardItem({ 'image/png': extract() })])
      .then(() => setStatus(`Image copiée. Sur ${engine.name}, ${engine.hint}.`))
      .catch(() => setStatus("Copie impossible : téléchargez l'extrait puis déposez-le sur le site."))
  }

  const download = async () => {
    const url = URL.createObjectURL(await extract())
    const a = document.createElement('a')
    a.href = url
    a.download = 'objet.png'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const shown = drag ? crop : isUsableCrop(crop) ? crop : FULL_IMAGE
  const whole = shown === FULL_IMAGE || (shown.w === 1 && shown.h === 1)

  return (
    <div className="visual-search">
      <p className="muted">Entourez l'objet sur la photo avec le doigt ou la souris, puis lancez la recherche.</p>
      <div
        ref={frame}
        className="crop-frame"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          const p = point(e)
          setDrag(p)
          setCrop(cropFromPoints(p.x, p.y, p.x, p.y))
        }}
        onPointerMove={(e) => {
          if (!drag) return
          const p = point(e)
          setCrop(cropFromPoints(drag.x, drag.y, p.x, p.y))
        }}
        onPointerUp={() => {
          setDrag(undefined)
          setCrop((c) => (isUsableCrop(c) ? c : FULL_IMAGE))
        }}
      >
        {imageUrl && <img src={imageUrl} alt="Photo de l'inspiration" draggable={false} />}
        {!whole && (
          <div
            className="crop-box"
            style={{
              left: `${shown.x * 100}%`,
              top: `${shown.y * 100}%`,
              width: `${shown.w * 100}%`,
              height: `${shown.h * 100}%`,
            }}
          />
        )}
      </div>
      <div className="search-sites">
        {share && (
          <button className="primary" onClick={() => void shareImage()}>
            🔍 Rechercher avec Google Lens
          </button>
        )}
        {VISUAL_ENGINES.map((engine) => (
          <a
            key={engine.name}
            className="chip button"
            href={engine.url}
            target="_blank"
            rel="noreferrer noopener"
            onClick={() => copyAndOpen(engine)}
          >
            {share ? `Copier et ouvrir ${engine.name}` : `${engine.name} ↗`}
          </a>
        ))}
        <button className="chip" onClick={() => void download()}>
          Télécharger l'extrait
        </button>
        {!whole && (
          <button className="chip" onClick={() => setCrop(FULL_IMAGE)}>
            Toute la photo
          </button>
        )}
      </div>
      {share && (
        <p className="muted">
          « Rechercher avec Google Lens » ouvre le partage : choisissez Google Lens ou l'app Google.
        </p>
      )}
      {status && <p className="ref-status">{status}</p>}
    </div>
  )
}
