// A tool window (the Thesaurus, Spelling & Grammar): a window of its own
// over the page, not docked beside it. Drag its title bar to move it,
// its corner to size it; it stays where it was left (by its id), kept on
// screen, and the page under it can still be typed in.
import { useEffect, useRef, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { setSetting, setting } from '../platform/settings'
import { t, useLanguage } from '../i18n'
import './ToolWindow.css'

interface Geometry { x: number; y: number; w: number; h: number }

const NOT_A_HANDLE = 'button, input, select, textarea, a'
// The window opened or clicked last is in front.
let front = 900

export function ToolWindow({ id, title, onClose, children, width = 320, height = 460, step = 0 }: {
  id: string
  title: string
  onClose: () => void
  children: ReactNode
  width?: number
  height?: number
  // Where it first opens: each step down and to the left of the last.
  step?: number
}) {
  useLanguage()
  const box = useRef<HTMLDivElement>(null)
  const key = `toolwin/${id}`
  const fit = (g: Geometry): Geometry => {
    const w = Math.min(Math.max(220, g.w), window.innerWidth - 16)
    const h = Math.min(Math.max(180, g.h), window.innerHeight - 16)
    return { w, h, x: Math.min(Math.max(8, g.x), window.innerWidth - w - 8), y: Math.min(Math.max(8, g.y), window.innerHeight - h - 8) }
  }
  const place = (g: Geometry) => {
    const el = box.current
    if (!el) return
    Object.assign(el.style, { left: `${g.x}px`, top: `${g.y}px`, width: `${g.w}px`, height: `${g.h}px` })
  }
  const now = (): Geometry => {
    const r = box.current!.getBoundingClientRect()
    return { x: r.left, y: r.top, w: r.width, h: r.height }
  }
  const save = () => { if (box.current) setSetting(key, now()) }

  useEffect(() => {
    const saved = setting<Geometry | null>(key, null)
    place(fit(saved ?? { x: window.innerWidth - width - 40 - step * 360, y: 120 + step * 40, w: width, h: height }))
    box.current!.style.zIndex = String(++front)
    // Sized by its corner: remembered.
    let timer = 0
    const ro = new ResizeObserver(() => { clearTimeout(timer); timer = window.setTimeout(save, 300) })
    ro.observe(box.current!)
    const onResize = () => place(fit(now()))
    window.addEventListener('resize', onResize)
    return () => { ro.disconnect(); clearTimeout(timer); window.removeEventListener('resize', onResize) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const drag = (e: ReactPointerEvent<HTMLElement>) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest(NOT_A_HANDLE)) return
    e.preventDefault()
    const from = now(), sx = e.clientX, sy = e.clientY
    document.body.style.userSelect = 'none'
    const move = (ev: PointerEvent) => place(fit({ ...from, x: from.x + ev.clientX - sx, y: from.y + ev.clientY - sy }))
    const up = () => {
      document.body.style.userSelect = ''
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      save()
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  return (
    <div ref={box} className='tool-window' role='dialog' aria-label={t(title)}
      onPointerDownCapture={() => { if (box.current && box.current.style.zIndex !== String(front)) box.current.style.zIndex = String(++front) }}
      onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); onClose() } }}>
      <div className='tool-window-title' onPointerDown={drag}>
        <span>{t(title)}</span>
        <button type='button' className='tool-window-close' title={t('Close')} aria-label={t('Close')} onClick={onClose}>✕</button>
      </div>
      <div className='tool-window-body'>{children}</div>
    </div>
  )
}
