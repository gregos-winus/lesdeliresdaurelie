import { useEffect, useState } from 'react'
import { getPhoto } from './store'

/** Miniature d'une photo enregistrée ; un clic l'ouvre en grand dans un nouvel onglet. */
export default function PhotoThumb({ fileId, caption }: { fileId: string; caption?: string }) {
  const [url, setUrl] = useState<string | undefined>()
  useEffect(() => {
    let objectUrl: string | undefined
    let cancelled = false
    void getPhoto(fileId).then((blob) => {
      if (cancelled || !blob) return
      objectUrl = URL.createObjectURL(blob)
      setUrl(objectUrl)
    })
    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [fileId])
  return (
    <figure className="obs-photo">
      {url ? (
        <a href={url} target="_blank" rel="noreferrer">
          <img src={url} alt={caption ?? 'Photo'} />
        </a>
      ) : (
        <div className="thumb-placeholder">📷</div>
      )}
      {caption && <figcaption className="muted">{caption}</figcaption>}
    </figure>
  )
}
