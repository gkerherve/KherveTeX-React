// Drawings (draw.ts shapes) as SVG text: no DOM, so the page view and the
// Word export draw the same.
import type { Drawing } from './draw.ts'

// The shapes as SVG markup, in cm (the viewBox), y down: what the page
// shows of an element, and what the Word export pictures when the PDF's
// own picture is not known. `base` is where the pictures of image shapes
// are served from.
const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
// The fonts LaTeX sets text in (draw.ts text shapes' font): Latin Modern.
const FAMILY: Record<string, string> = { sans: ` font-family="'KTeX LMSans10', 'Latin Modern Sans', sans-serif"`, mono: ` font-family="'Latin Modern Mono', 'Courier New', monospace"` }
// Ids of the masks and arcs, unique on the page.
let uid = 0

// hex mixed with `to` (w = 0: hex, 1: to).
function mixHex(hex: string, w: number, to: string): string {
  const a = parseInt(hex, 16), b = parseInt(to, 16)
  return [16, 8, 0].map(sh => Math.round(((a >> sh) & 255) * (1 - w) + ((b >> sh) & 255) * w).toString(16).padStart(2, '0')).join('').toUpperCase()
}

export function drawingSvgInner(d: Drawing, base = '/'): string {
  const H = d.h
  const Y = (y: number) => H - y
  const c = (h?: string) => (h ? '#' + h.replace('#', '') : 'none')
  const out: string[] = []
  // Gradients of shaded balls, one per colour.
  const defs: string[] = [], balls = new Map<string, string>()
  const pt = (a: number, r: number, x: number, y: number) => [x + r * Math.cos(a * Math.PI / 180), Y(y + r * Math.sin(a * Math.PI / 180))]
  for (const s of d.shapes) {
    switch (s.t) {
      case 'rect':
        out.push(`<rect x="${s.x}" y="${Y(s.y + s.h)}" width="${Math.max(0, s.w)}" height="${Math.max(0, s.h)}" rx="${s.r ?? 0}" fill="${c(s.fill)}" stroke="${c(s.stroke)}" stroke-width="${(s.lw ?? 0) / 28.35}"/>`)
        break
      case 'line':
        out.push(`<polyline points="${s.pts.map(([x, y]) => `${x},${Y(y)}`).join(' ')}" fill="none" stroke="${c(s.stroke)}" stroke-width="${(s.lw ?? 0.6) / 28.35}" stroke-linecap="round" stroke-linejoin="round"${s.dash ? ' stroke-dasharray="0.1 0.07"' : ''}/>`)
        // Its head at the end, as the PDF's (a 2 mm LaTeX arrow tip).
        if (s.arrow && s.pts.length > 1) {
          const [x1, y1] = s.pts[s.pts.length - 2], [x2, y2] = s.pts[s.pts.length - 1]
          const L = Math.hypot(x2 - x1, y2 - y1)
          if (L > 1e-6) {
            const ux = (x2 - x1) / L, uy = (y2 - y1) / L, len = 0.2, half = 0.075
            const bx = x2 - ux * len, by = y2 - uy * len
            out.push(`<polygon points="${x2},${Y(y2)} ${bx - uy * half},${Y(by + ux * half)} ${bx + uy * half},${Y(by - ux * half)}" fill="${c(s.stroke)}"/>`)
          }
        }
        break
      case 'poly':
        out.push(`<polygon points="${s.pts.map(([x, y]) => `${x},${Y(y)}`).join(' ')}" fill="${c(s.fill)}" stroke="${c(s.stroke)}" stroke-width="${(s.lw ?? 0.5) / 28.35}" stroke-linejoin="round"/>`)
        break
      case 'circle':
        if (s.ball && s.fill) {
          // As TikZ's ball shading: a white highlight up and left, the
          // colour, darkening to near black at the rim.
          const h = s.fill.replace('#', '').toUpperCase()
          let id = balls.get(h)
          if (!id) {
            id = `kball${++uid}`
            balls.set(h, id)
            defs.push(`<radialGradient id="${id}" cx="0.5" cy="0.5" r="0.5" fx="0.36" fy="0.3"><stop offset="0" stop-color="#FFFFFF"/><stop offset="0.12" stop-color="#${mixHex(h, 0.75, 'FFFFFF')}"/><stop offset="0.5" stop-color="#${h}"/><stop offset="0.85" stop-color="#${mixHex(h, 0.45, '000000')}"/><stop offset="1" stop-color="#${mixHex(h, 0.7, '000000')}"/></radialGradient>`)
          }
          out.push(`<circle cx="${s.x}" cy="${Y(s.y)}" r="${s.r}" fill="url(#${id})" stroke="${c(s.stroke)}" stroke-width="${(s.lw ?? 0.6) / 28.35}"/>`)
          break
        }
        out.push(`<circle cx="${s.x}" cy="${Y(s.y)}" r="${s.r}" fill="${c(s.fill)}" stroke="${c(s.stroke)}" stroke-width="${(s.lw ?? 0.6) / 28.35}"/>`)
        break
      case 'text': {
        const a = s.anchor ?? 'center'
        const ta = a.includes('west') ? 'start' : a.includes('east') ? 'end' : 'middle'
        const db = a.startsWith('north') ? 'hanging' : a.startsWith('south') ? 'alphabetic' : 'central'
        // 99 is the PDF's \\Large (draw.ts FONT): 17 pt.
        const size = (s.pt ?? Math.min(s.size ?? 10, 17.3)) / 28.35
        const rot = s.rotate ? ` transform="rotate(${-s.rotate} ${s.x} ${Y(s.y)})"` : ''
        const look = `font-size="${size}"${s.bold ? ' font-weight="700"' : ''}${s.italic ? ' font-style="italic"' : ''}${FAMILY[s.font ?? ''] ?? ''}`
        const fx = s.fx ?? {}
        // A colour per letter (a gradient), else the text's colour.
        const inner = fx.colors?.length ? [...s.s].map((ch, i) => `<tspan fill="${c(fx.colors![Math.min(i, fx.colors!.length - 1)])}">${esc(ch)}</tspan>`).join('') : esc(s.s)
        const fill = `fill="${c(s.color ?? '000000')}"`
        if (fx.arc) {
          // Along the top of a circle of radius arc centred at (x, y), as
          // TikZ's text along path with text align=center.
          const id = `kArc${++uid}`, r = fx.arc
          out.push(`<defs><path id="${id}" d="M${s.x - r},${Y(s.y)} A${r},${r} 0 0 1 ${s.x + r},${Y(s.y)}"/></defs>`)
          out.push(`<text ${look} ${fill}><textPath href="#${id}" startOffset="50%" text-anchor="middle">${inner}</textPath></text>`)
          break
        }
        const at = `x="${s.x}" y="${Y(s.y)}" text-anchor="${ta}" dominant-baseline="${db}"`
        if (fx.shadow) out.push(`<text x="${s.x + 0.07}" y="${Y(s.y) + 0.07}" text-anchor="${ta}" dominant-baseline="${db}" ${look} fill="${c(fx.shadow)}"${rot}>${esc(s.s)}</text>`)
        if (fx.outline) out.push(`<text ${at} ${look} fill="none" stroke="${c(fx.outline)}" stroke-width="${(fx.outlineW ?? 2.6) / 28.35}" stroke-linejoin="round"${rot}>${esc(s.s)}</text>`)
        out.push(`<text ${at} ${look} ${fill}${rot}>${inner}</text>`)
        break
      }
      case 'path': {
        const d = s.segs.map(g => (g[0] === 'Z' ? 'Z' : g[0] === 'C' ? `C${g[1]},${Y(g[2])} ${g[3]},${Y(g[4])} ${g[5]},${Y(g[6])}` : `${g[0]}${g[1]},${Y(g[2])}`)).join(' ')
        out.push(`<path d="${d}" fill="${c(s.fill)}" stroke="${c(s.stroke)}" stroke-width="${(s.lw ?? 0.6) / 28.35}" stroke-linejoin="round"${s.dash ? ' stroke-dasharray="0.1 0.07"' : ''}/>`)
        break
      }
      case 'image': {
        const href = `${base}${s.href}`
        const y0 = Y(s.y + s.h)
        const flip = s.flipX || s.flipY
          ? ` transform="translate(${s.flipX ? 2 * s.x + s.w : 0},${s.flipY ? 2 * y0 + s.h : 0}) scale(${s.flipX ? -1 : 1},${s.flipY ? -1 : 1})"` : ''
        const img = `<image href="${esc(href)}" x="${s.x}" y="${y0}" width="${s.w}" height="${s.h}" preserveAspectRatio="none"${flip}/>`
        if (!s.tint) { out.push(img); break }
        // A white picture painted in the tint: the picture is the mask.
        const id = `kTint${++uid}`
        out.push(`<defs><mask id="${id}" maskUnits="userSpaceOnUse" x="${s.x}" y="${y0}" width="${s.w}" height="${s.h}">${img}</mask></defs>`
          + `<rect x="${s.x}" y="${y0}" width="${s.w}" height="${s.h}" fill="${c(s.tint)}" mask="url(#${id})"/>`)
        break
      }
      case 'wedge': {
        const [x0, y0] = pt(s.a0, s.r, s.x, s.y), [x1, y1] = pt(s.a1, s.r, s.x, s.y)
        const large = Math.abs(s.a1 - s.a0) > 180 ? 1 : 0
        const sweep = s.a1 < s.a0 ? 1 : 0
        out.push(Math.abs(s.a1 - s.a0) >= 359.99
          ? `<circle cx="${s.x}" cy="${Y(s.y)}" r="${s.r}" fill="${c(s.fill)}"/>`
          : `<path d="M${s.x},${Y(s.y)} L${x0},${y0} A${s.r},${s.r} 0 ${large} ${sweep} ${x1},${y1} Z" fill="${c(s.fill)}" stroke="#fff" stroke-width="0.03"/>`)
        break
      }
      case 'arc': {
        const span = Math.abs(s.a1 - s.a0)
        if (span >= 359.99) { out.push(`<circle cx="${s.x}" cy="${Y(s.y)}" r="${s.r}" fill="none" stroke="${c(s.stroke)}" stroke-width="${s.lw / 28.35}"/>`); break }
        const [x0, y0] = pt(s.a0, s.r, s.x, s.y), [x1, y1] = pt(s.a1, s.r, s.x, s.y)
        out.push(`<path d="M${x0},${y0} A${s.r},${s.r} 0 ${span > 180 ? 1 : 0} ${s.a1 < s.a0 ? 1 : 0} ${x1},${y1}" fill="none" stroke="${c(s.stroke)}" stroke-width="${s.lw / 28.35}"/>`)
        break
      }
    }
  }
  return (defs.length ? `<defs>${defs.join('')}</defs>` : '') + out.join('')
}

// The whole <svg> element as text, sized in cm.
export function drawingSvgMarkup(d: Drawing, base = '/'): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${d.w}cm" height="${d.h}cm" viewBox="0 0 ${d.w} ${d.h}" font-family="'Latin Modern Roman', 'CMU Serif', Georgia, serif">${drawingSvgInner(d, base)}</svg>`
}
