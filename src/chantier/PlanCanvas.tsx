import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import type { LoadedPlan } from './planRender'

export interface CanvasPin {
  id: string
  x: number
  y: number
  label: string
  color: string
  title: string
}

interface Props {
  plan: LoadedPlan
  page: number
  pins: CanvasPin[]
  /** Mode « poser un repère » : un simple appui place le repère. Sinon il faut un appui long. */
  placing: boolean
  /** Repère en attente de confirmation. */
  draft?: { x: number; y: number }
  onPlace(x: number, y: number): void
  onPinClick(id: string): void
}

const LONG_PRESS_MS = 550

/** Plan affiché à la largeur de l'écran (zoomable), avec les repères des observations par-dessus. */
export default function PlanCanvas({ plan, page, pins, placing, draft, onPlace, onPinClick }: Props) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const holderRef = useRef<HTMLDivElement>(null)
  const [zoom, setZoom] = useState(1)
  const [size, setSize] = useState<{ w: number; h: number } | undefined>()
  const [error, setError] = useState<string | undefined>()
  const press = useRef<{ timer: number; x: number; y: number } | undefined>(undefined)

  useEffect(() => {
    const scroll = scrollRef.current
    const holder = holderRef.current
    if (!scroll || !holder) return
    let cancelled = false
    const ratio = window.devicePixelRatio || 1
    const cssWidth = Math.max(200, scroll.clientWidth - 2) * zoom
    plan
      .render(page, Math.min(cssWidth * ratio, 6000))
      .then((canvas) => {
        if (cancelled) return
        const cssHeight = (canvas.height / canvas.width) * cssWidth
        canvas.style.width = `${cssWidth}px`
        canvas.style.height = `${cssHeight}px`
        canvas.className = 'plan-canvas'
        holder.replaceChildren(canvas)
        setSize({ w: cssWidth, h: cssHeight })
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e))
      })
    return () => {
      cancelled = true
    }
  }, [plan, page, zoom])

  const relative = (e: { clientX: number; clientY: number }) => {
    const rect = holderRef.current!.getBoundingClientRect()
    return {
      x: Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height)),
    }
  }

  const cancelPress = () => {
    if (press.current) window.clearTimeout(press.current.timer)
    press.current = undefined
  }

  const onPointerDown = (e: ReactPointerEvent) => {
    if ((e.target as HTMLElement).closest('.pin')) return
    if (placing) {
      const p = relative(e)
      onPlace(p.x, p.y)
      return
    }
    cancelPress()
    const point = { clientX: e.clientX, clientY: e.clientY }
    press.current = {
      x: e.clientX,
      y: e.clientY,
      timer: window.setTimeout(() => {
        press.current = undefined
        const p = relative(point)
        navigator.vibrate?.(30)
        onPlace(p.x, p.y)
      }, LONG_PRESS_MS),
    }
  }

  const onPointerMove = (e: ReactPointerEvent) => {
    if (press.current && Math.hypot(e.clientX - press.current.x, e.clientY - press.current.y) > 10) cancelPress()
  }

  if (error) return <p className="error">Impossible d'afficher ce plan : {error}</p>

  return (
    <div className="plan-view">
      <div className="toolbar">
        <span className="muted">
          {placing ? 'Touchez le plan à l’endroit du problème.' : 'Appui long sur le plan pour ajouter une observation.'}
        </span>
        <span className="spacer" />
        <button onClick={() => setZoom((z) => Math.max(1, z / 1.25))} disabled={zoom <= 1} aria-label="Dézoomer">
          −
        </button>
        <span>{Math.round(zoom * 100)} %</span>
        <button onClick={() => setZoom((z) => Math.min(5, z * 1.25))} aria-label="Zoomer">
          +
        </button>
      </div>
      <div className="plan-scroll" ref={scrollRef}>
        <div
          className={`plan-stage${placing ? ' placing' : ''}`}
          style={size ? { width: size.w, height: size.h } : undefined}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={cancelPress}
          onPointerLeave={cancelPress}
          onPointerCancel={cancelPress}
          onContextMenu={(e) => e.preventDefault()}
        >
          {/* Le canvas du plan est inséré ici directement, hors de React. */}
          <div ref={holderRef} className="plan-holder" />
          {!size && <p className="muted">Chargement du plan…</p>}
          {size &&
            pins.map((p) => (
              <button
                key={p.id}
                className="pin"
                title={p.title}
                aria-label={`${p.label} – ${p.title}`}
                style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%`, background: p.color }}
                onClick={() => onPinClick(p.id)}
              >
                {p.label}
              </button>
            ))}
          {size && draft && (
            <span className="pin draft" style={{ left: `${draft.x * 100}%`, top: `${draft.y * 100}%` }} aria-hidden>
              +
            </span>
          )}
        </div>
      </div>
    </div>
  )
}
