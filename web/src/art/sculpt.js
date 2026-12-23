// A tiny sculptor for pixel art. Shapes are given as vectors and carry a surface
// direction per pixel, so one light can shade all of them: volumes, creases, cast
// shadows and a neon rim. Tones are then snapped to a short palette per material.
// The same model can be painted small (a sprite) or large (a portrait).

import {canvas} from './pixels.js'

const TONES = 7
const LIGHT = [0.42, -0.66, 0.62]
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16 - 0.5)
const OUTLINE = [9, 2, 26]

const parse = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k)

/** A material: seven tones from shadow to highlight. Shadows drift to violet and
 * lights to a warm white, as if lit by a sunset. */
export function material(base, {deep = '#160838', light = '#fff3cf', gloss = 0, rough = 1} = {}) {
  const [b, d, l] = [base, deep, light].map(parse)
  const tones = [mix(b, d, 0.84), mix(b, d, 0.64), mix(b, d, 0.4), mix(b, d, 0.18), b, mix(b, l, 0.32), mix(b, l, 0.68)]
  return {tones, gloss, rough}
}
const flat = color => ({tones: [parse(color)], gloss: 0, rough: 0})
const flats = new Map()
const plain = color => {
  if (typeof color !== 'string') return color
  if (!flats.has(color)) flats.set(color, flat(color))
  return flats.get(color)
}

export class Sculpt {
  constructor(w, h, scale = 1, x = 0, y = 0) {
    Object.assign(this, {w, h, scale, m: [scale, 0, 0, scale, x, y]})
    this.what = new Array(w * h).fill(null)
    this.tone = new Float32Array(w * h)
    this.nx = 0
    this.ny = 0
    this.grain = 0
  }

  /** Runs draw() with the origin moved, turned (degrees) and scaled. */
  at([x, y], turn, size, draw) {
    const before = this.m
    const [a, b, c, d, e, f] = before
    const cos = Math.cos((turn * Math.PI) / 180) * size, sin = Math.sin((turn * Math.PI) / 180) * size
    this.m = [a * cos + c * sin, b * cos + d * sin, c * cos - a * sin, d * cos - b * sin, a * x + c * y + e, b * x + d * y + f]
    this.scale *= size
    draw()
    this.scale /= size
    this.m = before
  }

  to([x, y]) {
    const [a, b, c, d, e, f] = this.m
    return [a * x + c * y + e, b * x + d * y + f]
  }

  // ─── Shapes ─────────────────────────────────────────────────────────────────

  /** A rounded tube through [x, y, radius] points: limbs, locks of hair, straps.
   * `strands` streaks it lengthwise, like combed hair. */
  tube(what, points, options = {}) {
    const p = curve(points.map(([x, y, r]) => [...this.to([x, y]), Math.max(r * this.scale, 0.45)]), false, points.length > 2 ? 4 : 1)
    const test = (x, y) => {
      let best = Infinity
      for (let i = 1; i < p.length; i++) {
        const [x0, y0, r0] = p[i - 1], [x1, y1, r1] = p[i]
        const dx = x1 - x0, dy = y1 - y0
        const k = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy || 1)))
        const r = r0 + (r1 - r0) * k, ox = (x - x0 - dx * k) / r, oy = (y - y0 - dy * k) / r
        const d = ox * ox + oy * oy
        if (d < best) {
          best = d
          this.nx = ox
          this.ny = oy
          if (options.strands) this.grain = Math.sin(((ox * dy - oy * dx) / Math.hypot(dx, dy)) * options.strands) * 0.13
        }
      }
      return best <= 1
    }
    this.add(what, bounds(p), test, options)
  }

  /** An ellipsoid. */
  ball(what, [cx, cy], rx, ry = rx, options = {}) {
    const [x0, y0] = this.to([cx, cy])
    const turn = Math.atan2(this.m[1], this.m[0]) + ((options.turn ?? 0) * Math.PI) / 180
    const cos = Math.cos(turn), sin = Math.sin(turn), a = rx * this.scale, b = ry * this.scale, r = Math.max(a, b)
    this.add(what, [x0 - r, y0 - r, x0 + r, y0 + r], (x, y) => {
      const u = ((x - x0) * cos + (y - y0) * sin) / a, v = ((y - y0) * cos - (x - x0) * sin) / b
      this.nx = u * cos - v * sin
      this.ny = u * sin + v * cos
      return u * u + v * v <= 1
    }, options)
  }

  /** A closed outline puffed up from its border. `bevel` is how far the curve reaches in. */
  slab(what, points, options = {}) {
    const p = curve(points.map(q => this.to(q)), true, options.sharp ? 1 : 5)
    const bevel = (options.bevel ?? 5) * this.scale
    this.add(what, bounds(p), (x, y) => {
      let inside = false, best = Infinity, bx = 0, by = 0
      for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
        const [xi, yi] = p[i], [xj, yj] = p[j]
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
        const dx = xj - xi, dy = yj - yi
        const k = Math.max(0, Math.min(1, ((x - xi) * dx + (y - yi) * dy) / (dx * dx + dy * dy || 1)))
        const ox = xi + dx * k - x, oy = yi + dy * k - y, d = ox * ox + oy * oy
        if (d < best) { best = d; bx = ox; by = oy }
      }
      if (!inside) return false
      const d = Math.sqrt(best) || 1, k = Math.max(0, 1 - d / bevel)
      this.nx = (bx / d) * k
      this.ny = (by / d) * k
      return true
    }, options)
  }

  /** Flat strokes and dots for eyes, seams and prints. */
  line(color, points, width = 0.5, options = {}) {
    this.tube(color, points.map(([x, y]) => [x, y, width]), {edge: false, cast: 0, ...options})
  }

  /** Darkens (or lights, if negative) what is already there along a line: folds and muscles. */
  crease(points, width = 1, amount = 0.2) {
    const p = curve(points.map(([x, y]) => [...this.to([x, y]), Math.max(width * this.scale, 0.6)]), false, 4)
    this.each(bounds(p), (x, y, at) => {
      if (!this.what[at]) return
      let near = 1
      for (let i = 1; i < p.length; i++) {
        const [x0, y0, r] = p[i - 1], [x1, y1] = p[i], dx = x1 - x0, dy = y1 - y0
        const k = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy || 1)))
        near = Math.min(near, Math.hypot(x - x0 - dx * k, y - y0 - dy * k) / r)
      }
      this.tone[at] -= amount * (1 - near)
    })
  }

  // ─── Pixels ─────────────────────────────────────────────────────────────────

  each([x0, y0, x1, y1], visit) {
    const left = Math.max(0, Math.floor(x0)), right = Math.min(this.w - 1, Math.ceil(x1))
    const bottom = Math.min(this.h - 1, Math.ceil(y1))
    for (let y = Math.max(0, Math.floor(y0)); y <= bottom; y++) for (let x = left; x <= right; x++) visit(x + 0.5, y + 0.5, y * this.w + x)
  }

  add(what, box, test, {edge = true, cast = 0.2, lift = 0, only} = {}) {
    what = plain(what)
    this.grain = 0
    const {w} = this
    const mine = new Map()
    this.each(box, (x, y, at) => {
      if ((only && !(this.what[at] && [only].flat().includes(this.what[at]))) || !test(x, y)) return
      const {nx, ny} = this, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny))
      const lit = Math.max(0, nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2])
      mine.set(at, 0.07 + lit ** 1.35 * 0.8 * what.rough + (1 - what.rough) * 0.4 + what.gloss * lit ** 16 + lift + this.grain)
    })
    if (edge) // a contour in the color of whatever lies underneath
      for (const at of mine.keys())
        for (const next of [at - 1, at + 1, at - w, at + w]) if (!mine.has(next) && this.what[next]) this.tone[next] = Math.min(this.tone[next], 0.02)
    if (cast) {
      const reach = Math.max(1, Math.round(this.scale * 1.6))
      for (const at of mine.keys())
        for (let i = 1; i <= reach; i++) {
          const under = at + i * w - Math.round(i / 2)
          if (!mine.has(under) && this.what[under]) this.tone[under] -= cast / reach / 1.2
        }
    }
    for (const [at, tone] of mine) {
      this.what[at] = what
      this.tone[at] = tone
    }
  }

  /** Paints the result. `rim` is the color of the light coming from behind. */
  finish({rim = '#4fe9ff', outline = true, dither = 0.4} = {}) {
    const {w, h, what} = this
    const ctx = canvas(w, h)
    const image = ctx.createImageData(w, h)
    const glow = parse(rim)
    const thick = Math.max(1, Math.round(this.scale * 0.9))
    const filled = (x, y) => x >= 0 && y >= 0 && x < w && y < h && what[y * w + x] !== null
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const at = y * w + x, here = what[at]
        let color = null
        if (here) {
          const {tones} = here
          const level = this.tone[at] * TONES + BAYER[(y % 4) * 4 + (x % 4)] * dither
          color = tones[tones.length === 1 ? 0 : Math.max(0, Math.min(TONES - 1, Math.floor(level)))]
          if (tones.length > 1 && x > thick) {
            let depth = 0
            while (depth < thick && filled(x - depth - 1, y)) depth++
            if (depth < thick) color = mix(color, glow, 0.62)
          }
        } else if (outline && (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1))) color = OUTLINE
        if (color) image.data.set([...color, 255], at * 4)
      }
    ctx.putImageData(image, 0, 0)
    return ctx.canvas
  }
}

function bounds(points) {
  let box = [Infinity, Infinity, -Infinity, -Infinity]
  for (const [x, y, r = 0] of points) box = [Math.min(box[0], x - r), Math.min(box[1], y - r), Math.max(box[2], x + r), Math.max(box[3], y + r)]
  return box
}

/** Catmull-Rom through the points, in any number of dimensions. */
function curve(points, closed, steps) {
  if (steps === 1) return points
  const n = points.length
  const get = i => (closed ? points[(i + n) % n] : points[Math.max(0, Math.min(n - 1, i))])
  const out = []
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b, c, d] = [get(i - 1), get(i), get(i + 1), get(i + 2)]
    for (let s = 0; s < steps; s++) {
      const t = s / steps
      out.push(b.map((v, k) => 0.5 * (2 * v + (c[k] - a[k]) * t + (2 * a[k] - 5 * v + 4 * c[k] - d[k]) * t * t + (3 * v - a[k] - 3 * c[k] + d[k]) * t ** 3)))
    }
  }
  if (!closed) out.push(points[n - 1])
  return out
}
