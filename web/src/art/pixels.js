// Pixel-art helpers. Everything visible in the game is drawn by code on small
// canvases and scaled up, so there are no image files to load.

export const COLORS = {
  night: '#12062b', indigo: '#2b1466', violet: '#6a2bd9', pink: '#ff2e88', rose: '#ff7ab8',
  orange: '#ff9a3c', yellow: '#ffe45e', cyan: '#2ef2ff', teal: '#00a99d', paper: '#fff4fb',
  shade: '#e3cdf0', ink: '#1c0b40', skin: '#f2b08c', tan: '#c97b5a', white: '#ffffff'
}

/** Suits in engine order: spades, hearts, diamonds, clubs. One color each. */
export const SUIT_COLORS = ['#3a1fa8', '#e8156f', '#e8650a', '#00857a']

export function canvas(w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')
  ctx.imageSmoothingEnabled = false
  return ctx
}

/** Scales pixel art up by a whole factor, keeping hard edges. */
export function enlarge(ctx, factor) {
  const big = canvas(ctx.canvas.width * factor, ctx.canvas.height * factor)
  big.drawImage(ctx.canvas, 0, 0, big.canvas.width, big.canvas.height)
  return big.canvas
}

export function rect(ctx, color, x, y, w = 1, h = 1) {
  ctx.fillStyle = color
  ctx.fillRect(x, y, w, h)
}

/** Fills every pixel of a box where inside(x, y) holds; color may be a function. */
export function plot(ctx, color, x0, y0, w, h, inside) {
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (inside(x, y)) rect(ctx, typeof color === 'function' ? color(x, y) : color, x0 + x, y0 + y)
}

export function oval(ctx, color, cx, cy, rx, ry) {
  const x0 = Math.floor(cx - rx), y0 = Math.floor(cy - ry)
  plot(ctx, color, x0, y0, Math.ceil(rx * 2) + 1, Math.ceil(ry * 2) + 1,
    (x, y) => ((x0 + x + 0.5 - cx) / rx) ** 2 + ((y0 + y + 0.5 - cy) / ry) ** 2 <= 1)
}

const GLYPHS = {
  A: '01110 11011 11011 11111 11011 11011 11011', 2: '11110 00011 00011 01110 11000 11000 11111',
  3: '11110 00011 00011 01110 00011 00011 11110', 4: '11011 11011 11011 11111 00011 00011 00011',
  5: '11111 11000 11000 11110 00011 00011 11110', 6: '01110 11000 11000 11110 11011 11011 01110',
  7: '11111 00011 00011 00110 01100 01100 01100', 8: '01110 11011 11011 01110 11011 11011 01110',
  9: '01110 11011 11011 01111 00011 00011 01110', 0: '01110 11011 11011 11011 11011 11011 01110',
  1: '011 111 011 011 011 011 011', J: '00111 00011 00011 00011 11011 11011 01110',
  Q: '01110 11011 11011 11011 11011 11010 01101', K: '11011 11011 11110 11100 11110 11011 11011'
}

/** Doubles a bitmap rounding its corners (the classic Scale2x rule). */
function double(rows) {
  const at = (x, y) => rows[y]?.[x] ?? 0
  return rows.flatMap((row, y) => {
    const top = [], bottom = []
    row.forEach((p, x) => {
      const [up, right, down, left] = [at(x, y - 1), at(x + 1, y), at(x, y + 1), at(x - 1, y)]
      top.push(left === up && left !== down && up !== right ? up : p, up === right && up !== left && right !== down ? right : p)
      bottom.push(down === left && down !== right && left !== up ? left : p, right === down && right !== up && down !== left ? down : p)
    })
    return [top, bottom]
  })
}

/** Writes card ranks, `size` (1 or an even number) times larger than the bitmaps. */
export function glyphs(ctx, text, x, y, color, size = 1) {
  for (const char of text) {
    let rows = GLYPHS[char].split(' ').map(row => [...row].map(Number))
    if (size > 1) rows = double(rows)
    const unit = Math.max(1, size / 2)
    rows.forEach((row, j) => row.forEach((bit, i) => bit && rect(ctx, color, x + i * unit, y + j * unit, unit, unit)))
    x += rows[0].length * unit + (text.length > 1 ? 2 : size)
  }
}
