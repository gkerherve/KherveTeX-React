// The Picture tab's Corrections and Color, applied to a picture's pixels
// (RGBA, as a canvas gives them): what LaTeX then prints is the adjusted
// copy, so the page and the PDF show the same. Pure.
import type { PictureLook } from './model.ts'

export const hasAdjust = (look?: PictureLook | null): boolean =>
  !!look && (!!look.brightness || !!look.contrast || (look.saturation !== undefined && look.saturation !== 1) || !!look.recolor)

export function adjustPixels(px: Uint8ClampedArray, look: PictureLook): void {
  const b = (look.brightness ?? 0) * 255, c = 1 + (look.contrast ?? 0), s = look.saturation ?? 1
  for (let i = 0; i < px.length; i += 4) {
    let r = px[i], g = px[i + 1], bl = px[i + 2]
    // Contrast about the middle grey, then brightness.
    r = (r - 128) * c + 128 + b; g = (g - 128) * c + 128 + b; bl = (bl - 128) * c + 128 + b
    // Saturation: towards (0) or away from (2) the pixel's grey.
    const y = 0.299 * r + 0.587 * g + 0.114 * bl
    r = y + (r - y) * s; g = y + (g - y) * s; bl = y + (bl - y) * s
    switch (look.recolor) {
      case 'grayscale': r = g = bl = 0.299 * r + 0.587 * g + 0.114 * bl; break
      case 'sepia': {
        const [R, G, B] = [r, g, bl]
        r = 0.393 * R + 0.769 * G + 0.189 * B; g = 0.349 * R + 0.686 * G + 0.168 * B; bl = 0.272 * R + 0.534 * G + 0.131 * B
        break
      }
      // Word's Washout: pale, as a watermark.
      case 'washout': r = 255 - (255 - r) * 0.3; g = 255 - (255 - g) * 0.3; bl = 255 - (255 - bl) * 0.3; break
      case 'bw': r = g = bl = 0.299 * r + 0.587 * g + 0.114 * bl >= 128 ? 255 : 0; break
    }
    px[i] = r; px[i + 1] = g; px[i + 2] = bl
  }
}
