// The backdrop, a Buenos Aires avenue at dusk, and the logo.

import {picture} from './images.js'
import {canvas, plot} from './pixels.js'

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
const HORIZON = 505 / 720 // where the street starts in the image
const BAND = 5 // rows of the wet street that ripple together

export class Scene {
  constructor() {
    this.still = matchMedia('(prefers-reduced-motion: reduce)').matches
  }

  /** Draws one frame covering w × h. `ring` is where the characters stand during a
   * game, as a fraction of the height, or null outside of one. */
  draw(ctx, w, h, time, ring) {
    const image = picture('avenue')
    const horizon = h * (ring === null ? 0.66 : Math.max(ring, 0.5))
    const scale = Math.max(w / image.width, horizon / (image.height * HORIZON))
    const wide = image.width * scale, left = (w - wide) / 2
    const top = horizon - image.height * HORIZON * scale
    ctx.fillStyle = '#0c041e'
    ctx.fillRect(0, 0, w, h)
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(image, left, top, wide, image.height * scale)
    if (!this.still) this.ripple(ctx, image, left, top, scale, time, h)

    const shade = ctx.createLinearGradient(0, h * (ring ?? 0), 0, Math.min(h, top + image.height * scale))
    const [near, middle] = ring === null ? [0.3, 0.45] : [0.12, 0.62] // calmer behind the cards
    shade.addColorStop(0, `rgba(12, 4, 30, ${near})`)
    shade.addColorStop(0.45, `rgba(12, 4, 30, ${middle})`)
    shade.addColorStop(1, '#0c041e')
    ctx.fillStyle = shade
    ctx.fillRect(0, h * (ring ?? 0), w, h)
  }

  /** The reflections on the street sway, more the closer they are. */
  ripple(ctx, image, left, top, scale, time, h) {
    const street = Math.round(image.height * HORIZON) + 18
    for (let y = street, i = 0; y < image.height && top + y * scale < h; y += BAND, i++) {
      const sway = Math.sin(time * 1.7 + i * 0.8) * (0.6 + i * 0.09) * scale
      ctx.drawImage(image, 0, y, image.width, BAND, left + sway, top + y * scale, image.width * scale, BAND * scale + 0.5)
    }
  }
}

// ─── Logo ─────────────────────────────────────────────────────────────────────

// Letter outlines on a 48 × 56 box; the second and third are holes.
const LETTERS = {
  L: [[[0, 0], [16, 0], [16, 41], [42, 41], [46, 45], [42, 56], [0, 56]]],
  O: [[[10, 0], [38, 0], [48, 10], [48, 46], [38, 56], [10, 56], [0, 46], [0, 10]], [[19, 13], [29, 13], [33, 17], [33, 39], [29, 43], [19, 43], [15, 39], [15, 17]]],
  B: [[[0, 0], [36, 0], [46, 9], [46, 21], [39, 27], [48, 35], [48, 46], [38, 56], [0, 56]], [[15, 12], [28, 12], [32, 15], [32, 19], [28, 22], [15, 22]], [[15, 33], [29, 33], [33, 36], [33, 41], [29, 44], [15, 44]]],
  A: [[[12, 0], [36, 0], [48, 12], [48, 56], [33, 56], [33, 41], [15, 41], [15, 56], [0, 56], [0, 12]], [[20, 13], [28, 13], [33, 18], [33, 29], [15, 29], [15, 18]]]
}
const CHROME = ['#1a2f9a', '#2a5bd7', '#4f8dff', '#8fd0ff', '#d8f6ff', '#ffffff', '#3a1266', '#6a1f86', '#a82a92', '#e2408f', '#ff6a7f', '#ff9a5e', '#ffc85e', '#fff0a0']

/** The game's logo: beveled chrome with a claw mark across it. */
export function logo() {
  const w = 238, h = 86, ox = 10, oy = 8
  const stencil = canvas(w, h)
  stencil.fillStyle = '#fff'
  ;[...'LOBA'].forEach((letter, i) => {
    stencil.beginPath()
    for (const loop of LETTERS[letter]) {
      loop.forEach(([x, y], k) => stencil[k ? 'lineTo' : 'moveTo'](ox + x + i * 52 - (letter === 'O' ? 3 : 0) + (56 - y) * 0.24, oy + y))
      stencil.closePath()
    }
    stencil.fill('evenodd')
  })
  const {data} = stencil.getImageData(0, 0, w, h)
  // Three claws, thick in the middle and sharp at the ends.
  const clawed = (x, y) => [0, 1, 2].some(i => {
    const t = (y - oy + 3) / 62, line = 193 + i * 9 - t * 38
    return t > 0 && t < 1 && Math.abs(x - line) < Math.sin(t * Math.PI) * 1.05
  })
  const body = (x, y) => x >= 0 && y >= 0 && x < w && y < h && data[(y * w + x) * 4 + 3] > 127
  const lit = (x, y) => body(x, y) && !clawed(x, y)
  const near = (x, y, r) => {
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r + 1 && body(x + i, y + j)) return true
    return false
  }
  const ctx = canvas(w, h)
  for (let d = 9; d > 0; d--) plot(ctx, d > 7 ? '#12042e' : d % 2 ? '#4a1290' : '#3a0c78', 0, 0, w, h, (x, y) => near(x - Math.round(d * 0.7), y - d, 3)) // depth
  plot(ctx, (_, y) => (y < 38 ? '#ff5fae' : '#ff2e88'), 0, 0, w, h, (x, y) => near(x, y, 4))
  plot(ctx, '#12042e', 0, 0, w, h, (x, y) => near(x, y, 2))
  plot(ctx, (x, y) => {
    const level = Math.max(0, Math.min(CHROME.length - 1, Math.floor(((y - oy) / 56) * CHROME.length + (BAYER[(y % 4) * 4 + (x % 4)] / 16 - 0.5) * (Math.abs(y - oy - 24) < 3 ? 0 : 0.9))))
    if (!lit(x - 1, y - 1) || !lit(x, y - 2)) return y - oy < 26 ? '#ffffff' : '#fff0c0'
    if (!lit(x + 1, y + 1) || !lit(x, y + 2)) return y - oy < 26 ? '#16246e' : '#7a1a5e'
    return CHROME[level]
  }, 0, 0, w, h, lit)
  for (const [x, y, r] of [[27, 11, 9], [172, 13, 6], [128, 58, 5]])
    plot(ctx, (px, py) => (Math.abs(px - r) + Math.abs(py - r) < r / 2 ? '#ffffff' : '#bfeaff'), x - r, y - r, r * 2 + 1, r * 2 + 1, (px, py) => Math.abs(px - r) * Math.abs(py - r) < r / 3)
  return ctx.canvas
}
