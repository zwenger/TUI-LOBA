// The backdrop: a sunset over a neon grid and, during a game, a Buenos Aires
// avenue at dusk with its crowd. It is painted on a small canvas and scaled up, so
// it matches the pixel art and stays cheap: only the lights and the people move.

import {COLORS as C, canvas, oval, plot, rect} from './pixels.js'
import {glyphPixels} from './font.js'
import {Sculpt, material} from './sculpt.js'

const PIXEL = 2
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
const SKY = ['#0b0322', '#150634', '#220a48', '#350d5c', '#4f126e', '#6f187c', '#931f84', '#b82a86', '#dc3d82', '#f85a78', '#ff7f6c']
const SUN = ['#fffbd0', '#fff2a0', '#ffe066', '#ffc64f', '#ffa24a', '#ff7f55', '#ff5f6d', '#ff3d8b']

/** Repeatable noise from 0 to 1. */
const dice = (a, b = 0) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453
  return v - Math.floor(v)
}

export class Scene {
  constructor() {
    this.small = canvas(1, 1)
    this.still = matchMedia('(prefers-reduced-motion: reduce)').matches
  }

  /** Draws one frame covering w × h. `ring` is where the crowd stands during a
   * game, as a fraction of the height, or null outside of one. */
  draw(ctx, w, h, time, ring) {
    const lw = Math.ceil(w / PIXEL), lh = Math.ceil(h / PIXEL)
    const y = Math.round(lh * (ring ?? 0.6))
    const key = `${lw} ${lh} ${y} ${ring === null}`
    if (this.key !== key) {
      this.key = key
      this.small = canvas(lw, lh)
      this.signs = []
      this.crowd = null
      this.back = ring === null ? this.paintBeach(lw, lh, y) : this.paintAvenue(lw, lh, y)
    }
    if (this.still) time = 0
    this.small.drawImage(this.back, 0, 0)
    this.stars(lw, y, time)
    if (ring === null) this.grid(lw, lh, y, time)
    else this.street(lw, y, time)
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(this.small.canvas, 0, 0, lw * PIXEL, lh * PIXEL)
    ctx.imageSmoothingEnabled = true
  }

  // ─── Painted once ───────────────────────────────────────────────────────────

  paintSky(w, h, y, r, cy) {
    const ctx = canvas(w, h)
    const cx = Math.round(w / 2)
    plot(ctx, (px, py) => {
      const halo = Math.max(0, 1 - Math.hypot(px - cx, (py - cy) * 1.2) / (r * 2.6)) * 2.4 // the sun warms the air
      const cloud = Math.max(0, Math.sin(px * 0.021 + py * 0.31 + Math.sin(px * 0.05) * 1.3) + Math.sin(py * 0.17 - px * 0.012) - 1.05) * 2.6
      const level = (py / y) ** 1.25 * (SKY.length - 2.4) + halo + cloud + (BAYER[(py % 4) * 4 + (px % 4)] / 16 - 0.5) * 0.9
      return SKY[Math.max(0, Math.min(SKY.length - 1, Math.floor(level)))]
    }, 0, 0, w, y, () => true)
    plot(ctx, (px, py) => SUN[Math.max(0, Math.min(7, Math.floor((py / (2 * r)) * 8.6 + (BAYER[(py % 4) * 4 + (px % 4)] / 16 - 0.5) * 0.8)))], cx - r, cy - r, 2 * r, 2 * r, (px, py) => {
      if ((px - r + 0.5) ** 2 + (py - r + 0.5) ** 2 > r * r || cy - r + py >= y) return false
      const cut = py - r * 0.85
      return cut < 0 || cut % 9 >= 1 + cut / 11
    })
    return ctx
  }

  paintAvenue(w, h, y) {
    const r = Math.round(Math.min(w * 0.26, y * 0.62))
    const ctx = this.paintSky(w, h, y, r, y - Math.round(r * 0.72))
    const middle = w / 2
    // Far away: hazy towers.
    for (let i = 0, x = -6; x < w; i++) {
      const width = 9 + Math.floor(dice(i, 1) * 12), tall = y * (0.2 + dice(i, 2) * 0.24)
      if (Math.abs(x + width / 2 - middle) > w * 0.07) tower(ctx, x, y - tall, width, tall, i)
      x += width - 1
    }
    obelisk(ctx, Math.round(middle), y, Math.round(y * 0.8))
    // The avenue: buildings grow as they come closer, on both sides.
    for (const side of [-1, 1]) {
      const blocks = []
      let at = Math.max(14, w * 0.06), width = 20
      while (at < middle + 4) {
        blocks.push([at, width])
        at += width - 1
        width = Math.round(width * 1.22 + 3)
      }
      blocks.forEach(([from, size], i) => {
        const near = i / Math.max(1, blocks.length - 1)
        const tall = Math.round(y * (0.42 + near * 0.5 + (dice(i, side) - 0.5) * 0.2))
        facade(ctx, Math.round(side > 0 ? middle + from : middle - from - size), y - tall, size, tall, side, near, i + (side > 0 ? 10 : 0))
      })
    }
    haze(ctx, w, y)
    this.placeSigns(w, y)
    wetStreet(ctx, w, h, y)
    this.crowd = crowd()
    return ctx.canvas
  }

  placeSigns(w, y) {
    const list = w > 260
      ? [['CINE', 0.167, C.pink], ['TANGO', 0.333, C.cyan], ['BAR', 0.667, C.yellow], ['PIZZA', 0.833, C.orange]]
      : [['CINE', 0.333, C.pink], ['BAR', 0.667, C.yellow]]
    const size = y > 140 ? 2 : 1
    this.signs = list.map(([label, x, color]) => {
      const on = sign(label, color, size, true)
      return {x: Math.round(w * x), y: Math.max(16, Math.round(y - 20 - on.height)), on, off: sign(label, color, size, false)}
    }).filter(s => s.y + s.on.height < y - 8) // on short screens the crowd would cover them
  }

  paintBeach(w, h, y) {
    const r = Math.round(Math.min(w * 0.3, h * 0.24))
    const ctx = this.paintSky(w, h, y, r, y - Math.round(r * 0.5))
    this.hills(ctx, w, y)
    palm(ctx, Math.round(w * 0.06), y + 9, Math.round(h * 0.46), 1)
    palm(ctx, Math.round(w * 0.94), y + 12, Math.round(h * 0.54), -1)
    if (w > 380) palm(ctx, Math.round(w * 0.17), y + 5, Math.round(h * 0.28), 1)
    return ctx.canvas
  }

  hills(ctx, w, y) {
    const height = (x, a, b) => {
      const far = Math.abs(x / w - 0.5) * 2 // low in the middle, so the sun shows
      const ridge = Math.abs(((x * a) % 46) - 23) * 0.9 + Math.abs(((x * b + 13) % 27) - 13) * 0.6
      return Math.round((ridge + 9) * far ** 0.9)
    }
    for (const [a, b, face, lit, k] of [[0.7, 0.9, '#5a1a7c', '#8a2a94', 1.35], [1, 1.3, '#240c4e', '#c43a9a', 1]])
      for (let x = 0; x < w; x++) {
        const tall = Math.max(1, Math.round(height(x + (k > 1 ? 61 : 0), a, b) * k)), next = Math.round(height(x + 2 + (k > 1 ? 61 : 0), a, b) * k)
        rect(ctx, face, x, y - tall, 1, tall)
        const slope = (next > tall) === x < w / 2 // the side that looks at the sun
        for (let j = 0; j < tall; j++) if (!slope && (j < 2 || (x + j) % (2 + Math.floor(j / 5)) === 0)) rect(ctx, lit, x, y - tall + j)
      }
  }

  // ─── Painted every frame ────────────────────────────────────────────────────

  stars(w, y, time) {
    for (let i = 0; i < 60; i++) {
      const x = Math.floor(dice(i, 4) * w), at = Math.floor(dice(i, 5) ** 1.6 * y * 0.42)
      const twinkle = this.still ? 0 : Math.sin(time * 1.6 + i * 2.1)
      if (this.crowd && Math.abs(x / w - 0.5) > 0.13) continue // buildings hide the rest of the sky
      if (twinkle > -0.4) rect(this.small, twinkle > 0.7 ? C.white : i % 3 ? '#9d86e8' : C.rose, x, at)
    }
  }

  street(w, y, time) {
    const ctx = this.small
    for (const [i, s] of this.signs.entries()) {
      const on = this.still || Math.sin(time * 2.1 + i * 2.4) > -0.95 || Math.floor(time * 14) % 2
      const image = on ? s.on : s.off
      ctx.drawImage(image, s.x - Math.round(image.width / 2), s.y)
    }
    // Two rows of people cheering, the front one larger and darker.
    for (const [row, gap] of [[0, 13], [1, 17]])
      for (let i = 0, x = -6 - row * 5; x < w + 8; i++, x += gap + Math.floor(dice(i, row) * 5)) {
        const person = this.crowd[row][Math.floor(dice(i, row + 7) * this.crowd[row].length)]
        const hop = Math.round(Math.abs(Math.sin(time * (2.2 + dice(i, 3)) + i * 1.7)) * 2.4)
        ctx.drawImage(person, x - person.width / 2, y - 17 + row * 7 - hop)
      }
    rect(ctx, '#12062e', 0, y + 13, w, 5) // the barrier
    rect(ctx, C.pink, 0, y + 13, w, 1)
    rect(ctx, '#7a1a6a', 0, y + 14, w, 1)
    // Strings of light bulbs.
    const colors = ['#ffe45e', '#ff5fa8', '#4fe9ff', '#ffb347']
    for (let x = 4, i = 0; x < w; x += 9, i++) {
      const span = w > 260 ? w / 4 : w / 2
      const sag = Math.sin(((x % span) / span) * Math.PI) * 9
      const at = Math.round(21 + sag)
      rect(ctx, '#1a0a3a', x - 4, at - 1, 9, 1)
      const lit = this.still || Math.floor(time * 2 + i) % 4
      rect(ctx, lit ? colors[i % 4] : '#6a3a7a', x, at, 2, 3)
      if (lit) rect(ctx, C.white, x, at, 1, 1)
    }
  }

  grid(w, h, y0, time) {
    const ctx = this.small
    const depth = h - y0
    const floor = ctx.createLinearGradient(0, y0, 0, h)
    floor.addColorStop(0, '#4a0f6a')
    floor.addColorStop(0.35, '#1c0840')
    floor.addColorStop(1, '#0b0322')
    ctx.fillStyle = floor
    ctx.fillRect(0, y0, w, depth)
    for (let j = 1; j < depth * 0.6; j += 2) { // the sun on the floor
      const width = Math.round(w * 0.2 * (1 - j / depth) * (0.8 + 0.2 * Math.sin(j * 1.7 + time * 2)))
      ctx.fillStyle = `rgba(255, 110, 130, ${0.34 * (1 - j / (depth * 0.6))})`
      ctx.fillRect(Math.round(w / 2 - width), y0 + j, width * 2, 1)
    }
    ctx.strokeStyle = '#c42fc0'
    ctx.lineWidth = 1
    ctx.beginPath()
    for (let i = -30; i <= 30; i++) {
      ctx.moveTo(w / 2 + i * 7, y0)
      ctx.lineTo(w / 2 + i * w * 0.15, h)
    }
    ctx.stroke()
    for (let i = 0; i < 16; i++) {
      const k = (i + ((time * 0.5) % 1)) / 16
      rect(ctx, '#e23fc4', 0, y0 + Math.round(depth * k ** 2.6), w, 1)
    }
    rect(ctx, '#ffd0f0', 0, y0, w, 1)
    rect(ctx, C.pink, 0, y0 + 1, w, 1)
  }
}

// ─── Buildings ────────────────────────────────────────────────────────────────

function tower(ctx, x, y, w, h, seed) {
  x = Math.round(x)
  y = Math.round(y)
  h = Math.ceil(h)
  rect(ctx, seed % 2 ? '#7a2382' : '#6a1d7a', x, y, w, h)
  rect(ctx, '#c4457f', x, y, w, 1)
  for (let j = y + 3; j < y + h - 2; j += 3) for (let i = x + 2; i < x + w - 1; i += 3) if (dice(i, j) > 0.6) rect(ctx, '#ff9a6a', i, j)
  if (seed % 3 === 0) rect(ctx, '#6a1d7a', x + (w >> 1), y - 7, 1, 7)
}

function obelisk(ctx, x, y, tall) {
  for (let i = 0; i < tall; i++) {
    const half = i < 7 ? i * 0.75 : 5 + i * 0.055
    const left = Math.round(half)
    rect(ctx, (i % 9 === 8 ? '#8a5fb0' : '#a878c8'), x - left, y - tall + i, left, 1)
    rect(ctx, (i % 9 === 8 ? '#54307f' : '#6b4196'), x, y - tall + i, left, 1)
    rect(ctx, '#ffd9b0', x - left, y - tall + i, 1, 1)
  }
  for (const dx of [-2, 2]) rect(ctx, '#1c0b40', x + dx - 1, y - tall + 14, 1, 3)
}

/** One building of the avenue. `side` says which edge looks at the sun; `near` goes from 0 to 1. */
function facade(ctx, x, y, w, h, side, near, seed) {
  const palettes = [['#2a1158', '#3d1a70', '#59288a'], ['#33104f', '#4c1865', '#6d2580'], ['#1e1352', '#2f1f70', '#48348f'], ['#3a1046', '#571b5c', '#7d2a72']]
  const [dark, wall, trim] = palettes[seed % 4]
  const sunEdge = side > 0 ? x : x + w - 1
  rect(ctx, wall, x, y, w, h)
  // Shade falls away from the sun, dithered.
  plot(ctx, dark, x, y, w, h, (px, py) => (side > 0 ? px / w : 1 - px / w) * 1.25 - 0.1 > (BAYER[(py % 4) * 4 + (px % 4)] + 0.5) / 16)
  // Roof: a dome, a water tank or an antenna.
  const kind = seed % 3, cx = Math.round(x + w / 2)
  if (kind === 0) {
    const r = Math.max(4, Math.round(w * 0.26))
    plot(ctx, (px, py) => (px < r * (side > 0 ? 0.6 : 1.4) === side > 0 ? '#e0607a' : px % 3 ? '#7d2a72' : '#571b5c'), cx - r, y - r - 3, r * 2, r + 1, (px, py) => ((px - r + 0.5) / r) ** 2 + ((py - r) / r) ** 2 <= 1)
    rect(ctx, trim, cx - r - 1, y - 3, r * 2 + 2, 3)
    rect(ctx, '#ffb38a', cx, y - r - 9, 1, 7)
  } else if (kind === 1) {
    rect(ctx, dark, cx - 6, y - 5, 1, 5)
    rect(ctx, dark, cx + 5, y - 5, 1, 5)
    rect(ctx, wall, cx - 7, y - 13, 14, 9)
    rect(ctx, trim, cx - 7, y - 13, 14, 1)
    rect(ctx, dark, cx - 7, y - 9, 14, 1)
    rect(ctx, '#ff9a7a', side > 0 ? cx - 7 : cx + 6, y - 13, 1, 9)
  } else {
    rect(ctx, trim, cx, y - 15, 1, 15)
    for (const [dy, half] of [[13, 3], [10, 4], [7, 3]]) rect(ctx, trim, cx - half, y - dy, half * 2 + 1, 1)
  }
  // Floors: a ledge, tall windows with shutters and a few balconies.
  const floor = Math.round(10 + near * 5), pitch = Math.round(8 + near * 4), tall = Math.round(floor * 0.52), wide = Math.round(pitch * 0.46)
  const columns = Math.max(1, Math.floor((w - 4) / pitch)), pad = Math.round((w - columns * pitch + pitch - wide) / 2)
  for (let j = 0, wy = y + 5; wy + floor < y + h; j++, wy += floor) {
    rect(ctx, trim, x, wy + floor - 2, w, 1)
    rect(ctx, '#160836', x, wy + floor - 1, w, 1)
    for (let i = 0; i < columns; i++) {
      const wx = x + pad + i * pitch, luck = dice(seed * 17 + i, j)
      rect(ctx, '#160836', wx - 1, wy, wide + 2, tall + 1)
      if (luck > 0.52) {
        const [glow, core] = [['#ff9a4a', '#ffe08a'], ['#ff6aa0', '#ffc4d8'], ['#3aa8d8', '#a8f4ff'], ['#ffae3d', '#fff0b0']][Math.floor(luck * 97) % 4]
        rect(ctx, glow, wx, wy + 1, wide, tall - 1)
        rect(ctx, core, wx, wy + 1, wide, Math.ceil(tall * 0.4))
        if (luck > 0.9) rect(ctx, '#3a1450', wx + 1, wy + tall - 4, 2, 4) // someone at the window
        rect(ctx, '#160836', wx + (wide >> 1), wy + 1, 1, tall - 1)
      } else {
        rect(ctx, '#2c1a60', wx, wy + 1, wide, tall - 1)
        rect(ctx, '#5a3a94', wx, wy + 1, 1, tall - 2)
        if (luck < 0.2) for (let k = 2; k < tall; k += 2) rect(ctx, '#46287c', wx, wy + k, wide, 1)
      }
      if (dice(seed + i, j + 40) > 0.66) { // balcony
        rect(ctx, '#160836', wx - 2, wy + tall - 2, wide + 4, 4)
        rect(ctx, '#b05a9a', wx - 2, wy + tall - 2, wide + 4, 1)
        for (let k = -1; k < wide + 2; k += 2) rect(ctx, '#7a3a80', wx + k, wy + tall - 1, 1, 2)
      }
    }
  }
  rect(ctx, trim, x - 1, y, w + 2, 2)
  rect(ctx, '#ff8f78', side > 0 ? x - 1 : x + w - 1, y, 2, 1)
  for (let j = y + 2; j < y + h; j++) if (dice(j, seed) > 0.12) rect(ctx, j % floor < 2 ? '#ffc29a' : '#ef6a86', sunEdge, j)
}

/** Warm air near the ground separates the buildings from the people. */
function haze(ctx, w, y) {
  const air = ctx.createLinearGradient(0, y * 0.35, 0, y)
  air.addColorStop(0, 'rgba(150, 30, 130, 0)')
  air.addColorStop(1, 'rgba(236, 64, 140, .42)')
  ctx.fillStyle = air
  ctx.fillRect(0, 0, w, y)
}

/** Dark asphalt mirroring the lights, calmer towards the bottom where the cards go. */
function wetStreet(ctx, w, h, y) {
  const depth = h - y
  const mirror = canvas(w, y)
  mirror.drawImage(ctx.canvas, 0, 0, w, y, 0, 0, w, y)
  const ground = ctx.createLinearGradient(0, y, 0, h)
  ground.addColorStop(0, '#2c1052')
  ground.addColorStop(0.5, '#150830')
  ground.addColorStop(1, '#0c041e')
  ctx.fillStyle = ground
  ctx.fillRect(0, y, w, depth)
  for (let j = 0; j < depth; j++) {
    const from = y - 1 - Math.floor((j / depth) ** 0.8 * y * 0.95)
    const drift = Math.round(Math.sin(j * 0.9) * (1 + j * 0.03) + Math.sin(j * 0.37) * 2)
    ctx.globalAlpha = 0.46 * (1 - j / depth) ** 1.3 * (j % 3 ? 1 : 0.6)
    ctx.drawImage(mirror.canvas, 0, Math.max(0, from), w, 1, drift, y + j, w, 1)
  }
  ctx.globalAlpha = 1
  for (let i = 0; i < (w * depth) / 60; i++) { // grain
    const gx = Math.floor(dice(i, 11) * w), gy = y + Math.floor(dice(i, 12) * depth)
    rect(ctx, i % 2 ? 'rgba(190, 150, 255, .10)' : 'rgba(0, 0, 0, .25)', gx, gy, 1 + (i % 2), 1)
  }
  // Lane marks running to the obelisk.
  ctx.fillStyle = 'rgba(255, 226, 170, .12)'
  for (const lane of [-3, -1, 1, 3])
    for (let k = 0.1; k < 1; k += 0.13) {
      const at = z => [w / 2 + lane * (6 + z ** 1.6 * w * 0.17), y + depth * z ** 1.6]
      const [x0, y0] = at(k), [x1, y1] = at(k + 0.07)
      const half = 1 + k * 3
      ctx.beginPath()
      ctx.moveTo(x0 - half, y0)
      ctx.lineTo(x0 + half, y0)
      ctx.lineTo(x1 + half, y1)
      ctx.lineTo(x1 - half, y1)
      ctx.fill()
    }
}

/** A vertical neon sign. */
function sign(label, color, size, on) {
  const pitch = 8 * size + 1, w = 5 * size + 10, h = label.length * pitch + 9
  const ctx = canvas(w + 12, h + 12)
  if (on) {
    ctx.shadowColor = color
    ctx.shadowBlur = 6
  }
  rect(ctx, '#0b0320', 6, 6, w, h)
  ctx.shadowBlur = 0
  const tube = on ? color : '#4a3370'
  for (const [x, y, bw, bh] of [[7, 7, w - 2, 1], [7, 4 + h, w - 2, 1], [7, 7, 1, h - 2], [4 + w, 7, 1, h - 2]]) rect(ctx, tube, x, y, bw, bh)
  ;[...label].forEach((c, i) => {
    for (const [px, py] of glyphPixels(c)) {
      const x = 11 + px * size, y = 11 + i * pitch + (6 - py) * size
      rect(ctx, on ? color : '#38245c', x, y, size, size)
      if (on) rect(ctx, size > 1 ? C.white : '#fff4fb', x, y, size, 1)
    }
  })
  return ctx.canvas
}

/** Back and front rows of spectators, seen against the lights. */
function crowd() {
  return [[0.8, '#7a3a9a', '#a8588f'], [1.05, '#4a2280', '#7a3d86']].map(([size, coat, skin]) =>
    Array.from({length: 9}, (_, i) => {
      const s = new Sculpt(24, 34, size, 12, 14)
      const body = material(coat, {light: '#ff9ac0'}), face = material(skin, {light: '#ffc09a'}), hair = material(['#2a1048', '#4a1a5a', '#1a1040'][i % 3], {light: '#ff8fb8'})
      if (i % 3 === 1) for (const side of i % 2 ? [-1, 1] : [1]) s.tube(face, [[side * 6, 9, 1.8], [side * 8, 1, 1.5], [side * 7, -7, 1.6]])
      s.slab(body, [[-8, 20], [-7.4, 9], [-3, 6], [3, 6], [7.4, 9], [8, 20]], {bevel: 4})
      if (i % 4 === 2) s.ball(hair, [0, 1], 6, 6.4)
      s.ball(face, [0, 0], 4, 4.8)
      s.ball(hair, [0, -2.4], 4.6, 3.4)
      if (i % 4 === 3) for (const x of [-2, 0, 2]) s.tube(hair, [[x, -4, 1.4], [x * 1.6, -10, 0.4]])
      return s.finish({rim: size > 1 ? '#ff5fa8' : '#ff9a8a', dither: 0, outline: false})
    }))
}

/** A palm tree against the light. */
function palm(ctx, x, y, size, lean) {
  const dark = '#0b0320', lit = '#5a1a7a'
  const top = [x + lean * size * 0.18, y - size]
  for (let i = 0; i <= size; i++) {
    const k = i / size
    const at = Math.round(x + (top[0] - x) * k ** 1.7), width = Math.max(2, Math.round(5 - k * 3))
    rect(ctx, dark, at, y - i, width, 1)
    if (i % 4 < 2) rect(ctx, lit, lean > 0 ? at + width - 1 : at, y - i)
  }
  for (const [dx, dy, drop] of [[-1, -0.25, 0.5], [-0.75, -0.55, 0.1], [-0.35, -0.75, 0.15], [0.35, -0.7, 0.15], [0.8, -0.5, 0.1], [1, -0.2, 0.5], [-0.65, 0.1, 0.85], [0.7, 0.12, 0.85]]) {
    const reach = size * 0.36
    for (let k = 0; k <= 1; k += 0.6 / reach) {
      const lx = top[0] + dx * reach * k
      const ly = top[1] + dy * reach * k + (drop + 0.45) * reach * k * k * 0.8
      const leaf = Math.max(2, Math.round(Math.sin(Math.min(1, k * 1.15 + 0.12) * Math.PI) * size * 0.07 * (1 + (Math.round(k * reach) % 3) * 0.35)))
      rect(ctx, dark, Math.round(lx), Math.round(ly), 1, leaf)
      rect(ctx, lit, Math.round(lx), Math.round(ly))
    }
  }
  oval(ctx, dark, top[0], top[1] + 2, 4, 3)
}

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
