// The start-up splash screen: the Kherve lab robot in kTeX's writing room
// (public/splash.jpg, 1280 x 720, drawn at half size so it stays sharp on a
// 2x screen), with a dark strip beneath for the step main.tsx reports, a
// progress bar in the robot's cyan, and the live version. Every Kherve app
// has the same robot and the same strip. It is the "splash" window of
// tauri.conf.json, shown while the main window loads hidden; main.tsx shows
// the main window and closes this one when ready.
import { useEffect, useState } from 'react'
import { SHORT_NAME, VERSION } from '../version'
import { N_, t, useLanguage } from '../i18n'

export const SPLASH_HASH = '#splash'
export const SPLASH_STEP_EVENT = 'splash-step'
// The least time the splash stays up, from the start of the main page.
const MIN_SHOW_MS = 1800

const WIDTH = 640
const PICTURE_H = 360 // the 16:9 picture
const HEIGHT = PICTURE_H + 44 // and the strip beneath it
const EYE = '#6ff3ff' // the robot's eyes
// The steps main() reports, in order; the bar advances through them.
// English: the steps are ids too (splashStep, the Ready check); t() where drawn.
export const STEPS = [N_('Loading the editor'), N_('Building the window'), N_('Opening the document'), N_('Ready')] as const

export function Splash() {
  useLanguage()
  const [step, setStep] = useState<string>(STEPS[0])
  useEffect(() => {
    let off: (() => void) | undefined
    void import('@tauri-apps/api/event').then(({ listen }) =>
      listen<string>(SPLASH_STEP_EVENT, e => setStep(e.payload))).then(f => { off = f })
    // Should the main window never say it is ready, show it anyway: a
    // hidden window would look like an app that did not start.
    const timer = window.setTimeout(() => {
      void import('@tauri-apps/api/webviewWindow').then(async ({ WebviewWindow, getCurrentWebviewWindow }) => {
        await (await WebviewWindow.getByLabel('main'))?.show()
        await getCurrentWebviewWindow().close()
      })
    }, 20000)
    return () => { off?.(); clearTimeout(timer) }
  }, [])
  const i = STEPS.indexOf(step as typeof STEPS[number])
  const fraction = i >= 0 ? i / (STEPS.length - 1) : 0
  const font = "-apple-system, 'Segoe UI', system-ui, sans-serif"
  const bar = 260
  return (
    <svg width={WIDTH} height={HEIGHT} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} style={{ display: 'block' }}
      role='img' aria-label={t('{0} {1} is starting', SHORT_NAME, VERSION)}>
      <defs>
        <clipPath id='splash-clip'><rect width={WIDTH} height={HEIGHT} rx={14} /></clipPath>
      </defs>
      <g clipPath='url(#splash-clip)'>
        <rect width={WIDTH} height={PICTURE_H} fill='#0c2f66' />
        <image href={`${import.meta.env.BASE_URL}splash.jpg`} x={0} y={0} width={WIDTH} height={PICTURE_H}
          preserveAspectRatio='xMidYMid slice' />
        <rect y={PICTURE_H} width={WIDTH} height={HEIGHT - PICTURE_H} fill='#0a0f1a' />
        <text x={20} y={PICTURE_H + 14} dominantBaseline='central' fontFamily={font} fontSize='12px'
          fill='rgba(255,255,255,0.84)'>{t(step)}{step === STEPS[STEPS.length - 1] ? '' : '…'}</text>
        <rect x={20} y={PICTURE_H + 28} width={bar} height={4} rx={2} fill='rgba(255,255,255,0.14)' />
        {fraction > 0 && <rect x={20} y={PICTURE_H + 28} width={bar * fraction} height={4} rx={2} fill={EYE} />}
        <text x={WIDTH - 20} y={PICTURE_H + 14} textAnchor='end' dominantBaseline='central' fontFamily={font}
          fontSize='12px' fill='rgba(255,255,255,0.59)'>{SHORT_NAME} v{VERSION}</text>
        <text x={WIDTH - 20} y={PICTURE_H + 30} textAnchor='end' dominantBaseline='central' fontFamily={font}
          fontSize='10.5px' fill='rgba(255,255,255,0.36)'>© 2026 Gwilherm Kerherve · GPL-3.0</text>
      </g>
    </svg>
  )
}

// From the main window: the next start-up step, then (at "Ready") the main
// window shown and the splash closed.
export async function splashStep(step: typeof STEPS[number]): Promise<void> {
  const { isTauri } = await import('../platform')
  if (!isTauri()) return
  const { emit } = await import('@tauri-apps/api/event')
  await emit(SPLASH_STEP_EVENT, step).catch(() => {})
  if (step !== 'Ready') return
  const { WebviewWindow, getCurrentWebviewWindow } = await import('@tauri-apps/api/webviewWindow')
  const me = getCurrentWebviewWindow()
  if (me.label !== 'main') return
  // The web app starts in well under a second, where Qt took several: hold
  // the picture long enough to be seen.
  const shown = performance.now()
  if (shown < MIN_SHOW_MS) await new Promise(r => setTimeout(r, MIN_SHOW_MS - shown))
  await me.show().catch(() => {})
  await me.setFocus().catch(() => {})
  await (await WebviewWindow.getByLabel('splash'))?.close().catch(() => {})
}
