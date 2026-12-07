import { useRef } from 'react'

interface Props {
  label: string
  /** The width of the pane being resized, in pixels. */
  value: number
  min: number
  max: number
  /** Which side of the handle the pane is on: dragging away from it makes it narrower. */
  side: 'left' | 'right'
  onChange: (width: number) => void
  /** Double-click restores this width. */
  defaultValue: number
}

const keyStep = 20

/** A vertical bar between two panes that resizes one of them, by dragging or with the arrow keys. */
export default function ResizeHandle({ label, value, min, max, side, onChange, defaultValue }: Props) {
  const drag = useRef<{ startX: number; startWidth: number } | null>(null)
  const clamp = (width: number) => Math.round(Math.min(max, Math.max(min, width)))
  const sign = side === 'left' ? 1 : -1

  return (
    <div
      className="resize-handle"
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={min}
      aria-valuemax={max}
      tabIndex={0}
      title="Drag to resize, double-click to reset"
      onPointerDown={(e) => {
        if (e.button !== 0) return
        e.preventDefault()
        e.currentTarget.setPointerCapture(e.pointerId)
        drag.current = { startX: e.clientX, startWidth: value }
      }}
      onPointerMove={(e) => {
        if (drag.current) onChange(clamp(drag.current.startWidth + sign * (e.clientX - drag.current.startX)))
      }}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
      onDoubleClick={() => onChange(clamp(defaultValue))}
      onKeyDown={(e) => {
        const step = e.key === 'ArrowRight' ? keyStep : e.key === 'ArrowLeft' ? -keyStep : 0
        if (step) onChange(clamp(value + sign * step))
        else if (e.key === 'Home') onChange(min)
        else if (e.key === 'End') onChange(max)
        else return
        e.preventDefault()
      }}
    />
  )
}
