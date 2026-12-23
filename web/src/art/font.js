// The arcade typeface. Letters are 5×7 bitmaps, turned into a real TrueType font
// when the page loads, so canvas text and page text share it and stay readable
// by assistive technology. One pixel is a tenth of the font size.

export const FONT_NAME = 'Loba Arcade'

// Five columns per character; bit 0 is the top row.
const COLUMNS = {
  ' ': '00 00 00 00 00', '!': '00 00 5F 00 00', '"': '00 07 00 07 00', '#': '14 7F 14 7F 14',
  '%': '23 13 08 64 62', '&': '36 49 56 20 50', "'": '00 00 07 00 00', '(': '00 1C 22 41 00',
  ')': '00 41 22 1C 00', '*': '2A 1C 7F 1C 2A', '+': '08 08 3E 08 08', ',': '00 40 30 00 00',
  '-': '08 08 08 08 08', '.': '00 60 60 00 00', '/': '20 10 08 04 02', 0: '3E 51 49 45 3E',
  1: '00 42 7F 40 00', 2: '62 51 49 49 46', 3: '22 41 49 49 36', 4: '18 14 12 7F 10',
  5: '27 45 45 45 39', 6: '3C 4A 49 49 30', 7: '01 71 09 05 03', 8: '36 49 49 49 36',
  9: '06 49 49 29 1E', ':': '00 36 36 00 00', '<': '08 14 22 41 00', '=': '14 14 14 14 14',
  '>': '00 41 22 14 08', '?': '02 01 51 09 06', '@': '3E 41 5D 59 4E', A: '7E 11 11 11 7E',
  B: '7F 49 49 49 36', C: '3E 41 41 41 22', D: '7F 41 41 22 1C', E: '7F 49 49 49 41',
  F: '7F 09 09 09 01', G: '3E 41 49 49 7A', H: '7F 08 08 08 7F', I: '00 41 7F 41 00',
  J: '20 40 41 3F 01', K: '7F 08 14 22 41', L: '7F 40 40 40 40', M: '7F 02 0C 02 7F',
  N: '7F 04 08 10 7F', O: '3E 41 41 41 3E', P: '7F 09 09 09 06', Q: '3E 41 51 21 5E',
  R: '7F 09 19 29 46', S: '46 49 49 49 31', T: '01 01 7F 01 01', U: '3F 40 40 40 3F',
  V: '1F 20 40 20 1F', W: '3F 40 38 40 3F', X: '63 14 08 14 63', Y: '07 08 70 08 07',
  Z: '61 51 49 45 43', _: '40 40 40 40 40', '·': '00 00 18 00 00', '¡': '00 00 7D 00 00',
  '¿': '30 48 45 40 20', '×': '22 14 08 14 22', '←': '08 1C 2A 08 08', '→': '08 08 2A 1C 08',
  '♥': '1C 3E 7C 3E 1C', '♦': '08 1C 3E 1C 08', '♣': '1C 57 7D 57 1C', '♠': '1C 5E 7F 5E 1C',
  '★': '24 1C 0F 1C 24', '♪': '60 70 3F 02 0C', '−': '08 08 08 08 08', '…': '40 00 40 00 40'
}
const ACUTE = [[2, 8], [3, 9]]
const ACCENTED = {
  Á: ['A', ACUTE], É: ['E', ACUTE], Í: ['I', ACUTE], Ó: ['O', ACUTE], Ú: ['U', ACUTE],
  Ü: ['U', [[1, 8], [3, 8]]], Ñ: ['N', [[1, 8], [2, 9], [3, 8]]]
}

/** Lists each character's pixels as [column, height above the baseline]. */
export function glyphPixels(char) {
  const [base, mark] = ACCENTED[char] ?? [char, []]
  const pixels = []
  COLUMNS[base].split(' ').forEach((hex, x) => {
    for (let row = 0; row < 7; row++) if ((parseInt(hex, 16) >> row) & 1) pixels.push([x, 6 - row])
  })
  return [...pixels, ...mark]
}

const UNIT = 100 // font units per pixel; 1000 per em
const BOLD = 35 // extra width, for a heavier arcade stroke
const ADVANCE = 620

class Writer {
  bytes = []
  u8 = v => (this.bytes.push(v & 255), this)
  u16 = (...values) => (values.forEach(v => this.u8(v >> 8).u8(v)), this)
  u32 = (...values) => (values.forEach(v => this.u16(v >>> 16, v & 0xffff)), this)
}

/** Builds the TrueType file. */
export function buildFont() {
  const chars = [...Object.keys(COLUMNS), ...Object.keys(ACCENTED)]
  const glyphs = [box([]), ...chars.map(c => box(glyphPixels(c)))]
  const map = new Map(chars.map((c, i) => [c.codePointAt(0), i + 1]))
  for (const [code, glyph] of [...map]) {
    const lower = String.fromCodePoint(code).toLowerCase() // lower case looks like capitals
    if (lower.length === 1 && !map.has(lower.codePointAt(0))) map.set(lower.codePointAt(0), glyph)
  }

  const glyf = new Writer(), loca = new Writer(), hmtx = new Writer()
  for (const data of glyphs) {
    loca.u32(glyf.bytes.length)
    for (const b of data.bytes) glyf.u8(b)
    while (glyf.bytes.length % 4) glyf.u8(0)
    hmtx.u16(ADVANCE, data.left)
  }
  loca.u32(glyf.bytes.length)

  const n = glyphs.length
  const points = Math.max(...glyphs.map(g => g.contours * 4)), contours = Math.max(...glyphs.map(g => g.contours))
  const [ascent, descent] = [1000, -200]
  const codes = [...map.keys()]
  const tables = {
    'OS/2': new Writer().u16(4, ADVANCE, 700, 5, 0, 650, 600, 0, 75, 650, 600, 0, 350, 50, 300, 0)
      .u32(0, 0, 0, 0, 0, 0x4c4f4241).u16(0x20, Math.min(...codes), Math.min(0xffff, Math.max(...codes)), ascent, descent, 0, ascent, -descent)
      .u32(1, 0).u16(500, 700, 0, 32, 1),
    cmap: cmap(map),
    glyf,
    head: new Writer().u16(1, 0).u32(0x10000, 0, 0x5f0f3cf5).u16(3, 1000).u32(0, 0, 0, 0).u16(0, descent, ADVANCE, ascent, 1, 8, 2, 1, 0),
    hhea: new Writer().u16(1, 0, ascent, descent, 0, ADVANCE, 0, 0, ADVANCE, 1, 0, 0, 0, 0, 0, 0, 0, n),
    hmtx,
    loca,
    maxp: new Writer().u16(1, 0, n, points, contours, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0),
    name: names({1: FONT_NAME, 2: 'Regular', 3: FONT_NAME, 4: FONT_NAME, 5: 'Version 1.0', 6: 'LobaArcade'}),
    post: new Writer().u32(0x30000, 0).u16(-100, 50).u32(1, 0, 0, 0, 0)
  }
  return assemble(tables)
}

/** One rectangle per horizontal run of pixels. */
function box(pixels) {
  const lit = new Set(pixels.map(String))
  const runs = pixels.filter(([x, y]) => !lit.has(`${x - 1},${y}`)).map(([x, y]) => {
    let end = x + 1
    while (lit.has(`${end},${y}`)) end++
    return [x * UNIT, y * UNIT, end * UNIT + BOLD, (y + 1) * UNIT]
  })
  if (!runs.length) return {bytes: [], left: 0, contours: 0}
  const min = i => Math.min(...runs.map(r => r[i])), max = i => Math.max(...runs.map(r => r[i]))
  const w = new Writer().u16(runs.length, min(0), min(1), max(2), max(3))
  runs.forEach((_, i) => w.u16(i * 4 + 3))
  w.u16(0)
  for (let i = 0; i < runs.length * 4; i++) w.u8(1)
  const corners = runs.flatMap(([x0, y0, x1, y1]) => [[x0, y0], [x0, y1], [x1, y1], [x1, y0]])
  for (const axis of [0, 1]) corners.forEach((c, i) => w.u16(c[axis] - (i ? corners[i - 1][axis] : 0)))
  return {bytes: w.bytes, left: min(0), contours: runs.length}
}

function cmap(map) {
  const codes = [...map.keys()].sort((a, b) => a - b)
  const n = codes.length + 1
  const log = Math.floor(Math.log2(n)), range = 2 ** log * 2
  const w = new Writer().u16(0, 1, 3, 1).u32(12)
  w.u16(4, 16 + n * 8, 0, n * 2, range, log, n * 2 - range)
  w.u16(...codes, 0xffff).u16(0).u16(...codes, 0xffff)
  w.u16(...codes.map(c => map.get(c) - c), 1)
  for (let i = 0; i < n; i++) w.u16(0)
  return w
}

function names(entries) {
  const list = Object.entries(entries)
  const w = new Writer().u16(0, list.length, 6 + list.length * 12)
  let offset = 0
  for (const [id, value] of list) {
    w.u16(3, 1, 0x409, Number(id), value.length * 2, offset)
    offset += value.length * 2
  }
  for (const [, value] of list) for (const c of value) w.u16(c.charCodeAt(0))
  return w
}

function assemble(tables) {
  const list = Object.entries(tables)
  const sum = bytes => {
    let total = 0
    for (let i = 0; i < bytes.length; i += 4)
      total = (total + (((bytes[i] << 24) | ((bytes[i + 1] ?? 0) << 16) | ((bytes[i + 2] ?? 0) << 8) | (bytes[i + 3] ?? 0)) >>> 0)) >>> 0
    return total
  }
  const log = Math.floor(Math.log2(list.length)), range = 2 ** log * 16
  const file = new Writer().u32(0x10000).u16(list.length, range, log, list.length * 16 - range)
  let offset = 12 + list.length * 16, head = 0
  for (const [tag, {bytes}] of list) {
    if (tag === 'head') head = offset
    for (const c of tag) file.u8(c.charCodeAt(0))
    file.u32(sum(bytes), offset, bytes.length)
    offset += Math.ceil(bytes.length / 4) * 4
  }
  for (const [, {bytes}] of list) {
    for (const b of bytes) file.u8(b)
    while (file.bytes.length % 4) file.u8(0)
  }
  const data = new Uint8Array(file.bytes)
  new DataView(data.buffer).setUint32(head + 8, (0xb1b0afba - sum(file.bytes)) >>> 0)
  return data
}

/** Installs the font. If the browser rejects it, text falls back to monospace. */
export async function loadFont() {
  try {
    document.fonts.add(await new FontFace(FONT_NAME, buildFont().buffer).load())
  } catch (error) {
    console.warn('[loba] arcade font not available:', error)
  }
}
