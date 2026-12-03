// The Picture tab, as Word's Picture Format: Change Picture, Reset
// Picture, Corrections (brightness, contrast), Color (saturation,
// recolour), a border, rotate and flip, crop and size. The look is the
// figure's (core PictureLook): crop, rotation, flip and border are drawn
// by LaTeX; brightness, contrast and colour are made in a copy of the
// picture (core/pictureAdjust.ts), the untouched file kept to go back to.
import type { PictureLook } from '../../core/model.ts'
import { hasAdjust, adjustPixels } from '../../core/pictureAdjust.ts'
import { basename, dirname, isAbsolute, join } from '../../core/paths.ts'
import * as C from '../../editor/commands.ts'
import { editor } from '../../editor/controller.ts'
import { toggleFigureCrop } from '../../editor/views.ts'
import { platform } from '../../platform/index.ts'
import { officeDialog } from '../../ui/dialogs/OfficeDialog.tsx'
import { registerActions, type Handler } from '../actions.ts'
import { appStore } from '../store.ts'
import { N_, t } from '../../i18n/index.ts'

const run = (cmd: C.Command): boolean => editor()?.run(cmd) ?? false
const sync = () => editor()?.syncToolbar()
const status = (s: string) => appStore().set({ status: s })

function current(): { look: PictureLook; path: string; width: string } | null {
  const e = editor()
  const f = e && C.currentFigure(e.view.state)
  if (!f) { status(t('Click a picture first.')); return null }
  return { look: { ...(f.node.attrs.look ?? {}) }, path: f.node.attrs.path, width: f.node.attrs.width }
}

function setLook(look: PictureLook, more: Record<string, unknown> = {}): void {
  // Nothing left: no look at all (the figure's JSON as before).
  // (Saturation 0 is a grey picture, not none.)
  const clean = Object.fromEntries(Object.entries(look).filter(([k, v]) => v !== undefined && (v !== 0 || k === 'saturation') && v !== '' && !(Array.isArray(v) && v.every(x => !x))))
  run(C.setFigureAttrs({ look: Object.keys(clean).length ? clean : null, ...more }))
  sync()
}

// The figure's file on disk (a path in the document's folder or its
// figures folder).
async function resolve(p: string): Promise<string | null> {
  if (!p) return null
  const pf = platform()
  if (isAbsolute(p) && await pf.exists(p).catch(() => false)) return p
  const doc = appStore().get().path
  if (doc && await pf.exists(join(dirname(doc), p)).catch(() => false)) return join(dirname(doc), p)
  const { imagesDir } = await import('../../drawing/host.ts')
  const c = join(await imagesDir(), p)
  return (await pf.exists(c).catch(() => false)) ? c : null
}

// ---------------------------------------------------------------- adjust

// Brightness, contrast and colour: the untouched picture adjusted into a
// copy beside it, which the figure then shows.
async function adjust(change: Partial<PictureLook>): Promise<void> {
  const cur = current()
  if (!cur) return
  const look: PictureLook = { ...cur.look, ...change }
  const original = look.original ?? cur.path
  if (!hasAdjust(look)) { delete look.original; setLook(look, { path: original }); return }
  const file = await resolve(original)
  if (!file || /\.(pdf|eps|svg)$/i.test(file)) { status(t('Corrections and Color work on photos and screenshots (PNG, JPEG), not on a PDF or vector picture.')); return }
  const bytes = await platform().readFile(file)
  const mime = /\.jpe?g$/i.test(file) ? 'image/jpeg' : 'image/png'
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: mime }))
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const canvas = document.createElement('canvas')
    canvas.width = img.naturalWidth
    canvas.height = img.naturalHeight
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(img, 0, 0)
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height)
    adjustPixels(data.data, look)
    ctx.putImageData(data, 0, 0)
    const blob = await new Promise<Blob | null>(res => canvas.toBlob(res, 'image/png'))
    if (!blob) throw new Error('no PNG')
    const { savePicture } = await import('../pictures.ts')
    const stem = basename(original).replace(/\.[^.]+$/, '')
    const saved = await savePicture({ bytes: new Uint8Array(await blob.arrayBuffer()), name: `${stem}-adjusted.png`, type: 'image/png' })
    if (!saved) throw new Error('not saved')
    look.original = original
    setLook(look, { path: saved.path })
  } catch {
    status(t('That picture could not be read.'))
  } finally {
    URL.revokeObjectURL(url)
  }
}

// ---------------------------------------------------------------- change

async function changePicture(): Promise<void> {
  const cur = current()
  if (!cur) return
  let picked: string | null = null
  try {
    picked = (await platform().openFileDialog({
      title: t('Change Picture'),
      filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'pdf', 'eps', 'svg'] }, { name: 'All', extensions: ['*'] }],
    }))?.[0] ?? null
  } catch { /* cancelled */ }
  if (!picked) return
  const { adoptPicturePath } = await import('../pictures.ts')
  const kept = await adoptPicturePath(picked).catch(() => null)
  // The size, crop, turn and border stay (as Word's Change Picture keeps
  // them); corrections were made for the old picture.
  const look = { ...cur.look }
  for (const k of ['brightness', 'contrast', 'saturation', 'recolor', 'original'] as const) delete look[k]
  setLook(look, { path: kept?.path ?? picked, source: '' })
}

function resetPicture(): void {
  const cur = current()
  if (!cur) return
  setLook({}, cur.look.original ? { path: cur.look.original } : {})
}

// ---------------------------------------------------------------- crop / size

// Crop: with the mouse on the figure itself (editor/views.ts), as Word.
function crop(): void {
  const e = editor()
  const f = e && C.currentFigure(e.view.state)
  if (!e || !f) { status(t('Click a picture first.')); return }
  if (!toggleFigureCrop(e.view, f.pos)) { status(t('Crop works on a figure of one picture.')); return }
  status(t('Crop: drag the black handles; Enter or a click elsewhere crops, Esc leaves it as it was.'))
}

// Picture Corrections Options…: any brightness, contrast and saturation.
async function correctionsDialog(): Promise<void> {
  const cur = current()
  if (!cur) return
  const pc = (v: number | undefined, d: number) => String(Math.round((v ?? d) * 100))
  const r = await officeDialog(t('Picture Corrections'), [
    { key: 'b', label: t('Brightness (%, -100 to +100)'), value: pc(cur.look.brightness, 0), type: 'number' },
    { key: 'c', label: t('Contrast (%, -100 to +100)'), value: pc(cur.look.contrast, 0), type: 'number' },
    { key: 's', label: t('Saturation (%, 0 to 400; 100 as taken)'), value: pc(cur.look.saturation, 1), type: 'number',
      help: t('The picture is adjusted into a copy; Reset Figure goes back to the original.') },
  ])
  if (!r) return
  const v = (k: string, lo: number, hi: number, d: number) => {
    const n = parseFloat(String(r.values[k]).replace(',', '.'))
    return Math.max(lo, Math.min(hi, Number.isFinite(n) ? n : d)) / 100
  }
  const b = v('b', -100, 100, 0), c = v('c', -100, 100, 0), sat = v('s', 0, 400, 100)
  await adjust({ brightness: b || undefined, contrast: c || undefined, saturation: sat === 1 ? undefined : sat })
}

async function sizeDialog(): Promise<void> {
  const cur = current()
  if (!cur) return
  const m = /^([\d.]+)\\textwidth$/.exec(cur.width.trim())
  const cm = /^([\d.]+)cm$/.exec(cur.width.trim())
  const r = await officeDialog(t('Size'), [
    { key: 'share', label: t('Width (% of the text width)'), value: m ? String(Math.round(parseFloat(m[1]) * 100)) : '', type: 'number' },
    { key: 'cm', label: t('or width in cm'), value: cm ? cm[1] : '', type: 'number', help: t('The height follows, keeping the picture\'s proportions.') },
  ])
  if (!r) return
  const cmv = Number(r.values.cm), share = Number(r.values.share)
  const width = cmv > 0 ? `${Math.min(40, cmv)}cm` : share > 0 ? `${Math.round(Math.min(100, share)) / 100}\\textwidth` : null
  if (width) { run(C.setFigureAttrs({ width })); sync() }
}

// More Rotation Options…: any angle, clockwise, as Word's Rotation box.
async function rotateDialog(): Promise<void> {
  const cur = current()
  if (!cur) return
  const r = await officeDialog(t('Rotation'), [
    { key: 'deg', label: t('Rotation (degrees, clockwise)'), value: String(cur.look.rotate ?? 0), type: 'number',
      help: t('Any angle: 15, 45, -30... LaTeX turns the picture (adjustbox) and fits the turned picture to its width.') },
  ])
  if (!r) return
  const deg = ((Math.round((Number(r.values.deg) || 0) * 10) / 10) % 360 + 360) % 360
  setLook({ ...cur.look, rotate: deg || undefined })
}

// ---------------------------------------------------------------- actions

const BORDER_COLOURS: [string, string][] = [['000000', N_('Black')], ['808080', N_('Grey')], ['1F6FB5', N_('Blue')], ['2E7D32', N_('Green')], ['C62828', N_('Red')], ['E65100', N_('Orange')]]
export const PIC_BORDER_COLOURS = BORDER_COLOURS
export const PIC_LEVELS = [-0.4, -0.2, 0, 0.2, 0.4]
export const PIC_SATURATION = [0, 0.33, 0.66, 1, 1.5, 2]

const actions: Record<string, Handler> = {
  pic_change: () => changePicture(),
  pic_reset: () => resetPicture(),
  pic_crop: () => crop(),
  pic_corrections_more: () => correctionsDialog(),
  pic_crop_none: () => { const c = current(); if (c) setLook({ ...c.look, crop: undefined }) },
  pic_size: () => sizeDialog(),
  pic_rot_more: () => rotateDialog(),
  pic_rot_r: () => { const c = current(); if (c) setLook({ ...c.look, rotate: ((c.look.rotate ?? 0) + 90) % 360 || undefined }) },
  pic_rot_l: () => { const c = current(); if (c) setLook({ ...c.look, rotate: ((c.look.rotate ?? 0) + 270) % 360 || undefined }) },
  pic_flip_h: () => { const c = current(); if (c) setLook({ ...c.look, flip: c.look.flip === 'h' ? undefined : 'h' }) },
  pic_flip_v: () => { const c = current(); if (c) setLook({ ...c.look, flip: c.look.flip === 'v' ? undefined : 'v' }) },
  pic_recolor_none: () => adjust({ recolor: undefined, saturation: undefined }),
  pic_corrections_reset: () => adjust({ brightness: undefined, contrast: undefined }),
  ...Object.fromEntries([0, 0.75, 1.5, 3].map(w => [`pic_border_${w * 100}`, () => { const c = current(); if (c) setLook({ ...c.look, border: w || undefined, border_color: w ? c.look.border_color ?? '000000' : undefined }) }])),
  ...Object.fromEntries(BORDER_COLOURS.map(([hex]) => [`pic_bcolor_${hex}`, () => { const c = current(); if (c) setLook({ ...c.look, border: c.look.border || 1.5, border_color: hex }) }])),
  ...Object.fromEntries(PIC_LEVELS.map(v => [`pic_bright_${Math.round(v * 100)}`, () => adjust({ brightness: v || undefined })])),
  ...Object.fromEntries(PIC_LEVELS.map(v => [`pic_contrast_${Math.round(v * 100)}`, () => adjust({ contrast: v || undefined })])),
  ...Object.fromEntries(PIC_SATURATION.map(v => [`pic_sat_${Math.round(v * 100)}`, () => adjust({ saturation: v === 1 ? undefined : v })])),
  ...Object.fromEntries((['grayscale', 'sepia', 'washout', 'bw'] as const).map(m => [`pic_recolor_${m}`, () => adjust({ recolor: m })])),
}

registerActions(actions)
