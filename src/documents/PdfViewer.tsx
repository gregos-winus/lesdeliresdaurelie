import { useEffect, useRef, useState } from 'react'
import { GlobalWorkerOptions, getDocument, type PDFDocumentProxy } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

GlobalWorkerOptions.workerSrc = workerUrl

interface Props {
  blob: Blob
}

export default function PdfViewer({ blob }: Props) {
  const [pdf, setPdf] = useState<PDFDocumentProxy | undefined>()
  const [pageNumber, setPageNumber] = useState(1)
  const [zoom, setZoom] = useState(1)
  const [error, setError] = useState<string | undefined>()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let cancelled = false
    let loadingTask: ReturnType<typeof getDocument> | undefined
    void (async () => {
      try {
        const data = new Uint8Array(await blob.arrayBuffer())
        if (cancelled) return
        loadingTask = getDocument({ data })
        const loaded = await loadingTask.promise
        if (cancelled) return
        setPdf(loaded)
        setPageNumber(1)
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e))
      }
    })()
    return () => {
      cancelled = true
      void loadingTask?.destroy()
    }
  }, [blob])

  useEffect(() => {
    if (!pdf || !canvasRef.current || !containerRef.current) return
    let cancelled = false
    let task: { cancel(): void; promise: Promise<void> } | undefined
    void (async () => {
      const page = await pdf.getPage(pageNumber)
      if (cancelled || !canvasRef.current || !containerRef.current) return
      const base = page.getViewport({ scale: 1 })
      const fitWidth = containerRef.current.clientWidth / base.width
      const viewport = page.getViewport({ scale: fitWidth * zoom })
      const ratio = window.devicePixelRatio || 1
      const canvas = canvasRef.current
      canvas.width = Math.floor(viewport.width * ratio)
      canvas.height = Math.floor(viewport.height * ratio)
      canvas.style.width = `${Math.floor(viewport.width)}px`
      canvas.style.height = `${Math.floor(viewport.height)}px`
      task = page.render({
        canvas,
        viewport,
        transform: ratio !== 1 ? [ratio, 0, 0, ratio, 0, 0] : undefined,
      })
      try {
        await task.promise
      } catch {
        // rendu annulé
      }
    })()
    return () => {
      cancelled = true
      task?.cancel()
    }
  }, [pdf, pageNumber, zoom])

  if (error) return <p className="error">Impossible d'afficher ce PDF : {error}</p>
  if (!pdf) return <p className="muted">Chargement du PDF…</p>

  return (
    <div className="pdf-viewer">
      <div className="toolbar">
        <button onClick={() => setPageNumber((p) => Math.max(1, p - 1))} disabled={pageNumber <= 1}>
          ‹ Page préc.
        </button>
        <span>
          {pageNumber} / {pdf.numPages}
        </span>
        <button
          onClick={() => setPageNumber((p) => Math.min(pdf.numPages, p + 1))}
          disabled={pageNumber >= pdf.numPages}
        >
          Page suiv. ›
        </button>
        <span className="spacer" />
        <button onClick={() => setZoom((z) => Math.max(0.5, z / 1.25))} aria-label="Dézoomer">
          −
        </button>
        <span>{Math.round(zoom * 100)} %</span>
        <button onClick={() => setZoom((z) => Math.min(6, z * 1.25))} aria-label="Zoomer">
          +
        </button>
      </div>
      <div className="pdf-scroll" ref={containerRef}>
        <canvas ref={canvasRef} />
      </div>
    </div>
  )
}
