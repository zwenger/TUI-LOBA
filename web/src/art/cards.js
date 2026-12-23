// The deck: the cast of the game on the court cards, and the she-wolf that names
// it on the jokers and card backs.

import {COLORS as C, SUIT_COLORS, canvas, enlarge, glyphs, plot, rect} from './pixels.js'
import {closeUp} from './fighters.js'
import {Sculpt, material} from './sculpt.js'

const CARD_W = 96
const CARD_H = 136
const SCALE = 2
const RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']
const COURT = {11: 'tito', 12: 'roxy', 13: 'rey'}
const WINDOW = {x: 33, y: 10, w: 55, h: 116}
const SKIES = [['#160a4a', '#6a3cf0'], ['#4a0b45', '#ff3d8f'], ['#4a1030', '#ff8a2b'], ['#06303f', '#00b8a0']]

const cache = new Map()

/** Returns a ready-to-draw canvas for a card as the server describes it. */
export function cardImage({rank, suit: index, joker_index: joker}) {
  const key = rank ? `${rank}-${index}` : `joker-${joker % 2}`
  return cached(key, () => (rank ? face(rank, index) : jokerFace(joker % 2)))
}

export const cardBack = () => cached('back', back)

function cached(key, make) {
  if (!cache.has(key)) cache.set(key, enlarge(make(), SCALE))
  return cache.get(key)
}

/** Whether a pixel is inside a card with rounded corners, `inset` pixels in. */
function inCard(x, y, inset = 0) {
  const r = 8 - inset
  const dx = Math.max(0, r - 0.5 - Math.min(x - inset, CARD_W - 1 - inset - x)), dy = Math.max(0, r - 0.5 - Math.min(y - inset, CARD_H - 1 - inset - y))
  return x >= inset && y >= inset && x < CARD_W - inset && y < CARD_H - inset && dx * dx + dy * dy <= r * r
}

function blank(paper, light, edge = C.ink) {
  const ctx = canvas(CARD_W, CARD_H)
  plot(ctx, edge, 0, 0, CARD_W, CARD_H, (x, y) => inCard(x, y))
  plot(ctx, paper, 0, 0, CARD_W, CARD_H, (x, y) => inCard(x, y, 1))
  plot(ctx, light, 0, 0, CARD_W, CARD_H, (x, y) => inCard(x, y, 1) && !inCard(x + 1, y + 1, 2) && x + y < 150)
  return ctx
}

/** Repeats whatever was drawn in the top-left corner, rotated, at the bottom right. */
function mirrorCorner(ctx, w, h) {
  const corner = canvas(w, h)
  corner.drawImage(ctx.canvas, 0, 0, w, h, 0, 0, w, h)
  ctx.save()
  ctx.translate(CARD_W, CARD_H)
  ctx.rotate(Math.PI)
  ctx.drawImage(corner.canvas, 6, 8, w - 6, h - 8, 6, 8, w - 6, h - 8)
  ctx.restore()
}

// ─── Suits ────────────────────────────────────────────────────────────────────

const GEMS = [
  material('#5836e0', {deep: '#170a55', light: '#e3d8ff', gloss: 0.6}), material('#f0216f', {deep: '#4d0640', light: '#ffe0d6', gloss: 0.6}),
  material('#ff7a14', {deep: '#6a1420', light: '#fff2b0', gloss: 0.6}), material('#06a08c', {deep: '#04304a', light: '#d2ffe0', gloss: 0.6})
]
const STEM = [[-1.4, 0], [1.4, 0], [2.4, 7], [5, 10], [-5, 10], [-2.4, 7]]
// Outlines in a box from -10 to 10.
const SUITS = [
  s => { s.slab(GEMS[0], STEM, {bevel: 2}); s.slab(GEMS[0], [[0, -10.4], [2.6, -6.4], [7.4, -2], [9.4, 2.4], [7, 6.2], [2.6, 5.6], [0, 3], [-2.6, 5.6], [-7, 6.2], [-9.4, 2.4], [-7.4, -2], [-2.6, -6.4]], {bevel: 6}) },
  s => s.slab(GEMS[1], [[0, -5], [3, -8.6], [7, -8.6], [9.8, -5], [9, -0.6], [5, 4.8], [0, 10], [-5, 4.8], [-9, -0.6], [-9.8, -5], [-7, -8.6], [-3, -8.6]], {bevel: 6}),
  s => s.slab(GEMS[2], [[0, -10.4], [7.8, 0], [0, 10.4], [-7.8, 0]], {bevel: 6, sharp: true}),
  s => { s.slab(GEMS[3], STEM, {bevel: 2}); for (const at of [[-5, 2], [5, 2], [0, -5.2]]) s.ball(GEMS[3], at, 4.8, 4.8); s.ball(GEMS[3], [0, 0.4], 2.6, 2.6, {edge: false, cast: 0}) }
]

/** Draws a suit centered on (x, y), `size` pixels across. */
function suit(ctx, index, x, y, size) {
  const s = new Sculpt(size + 4, size + 4, size / 21, size / 2 + 2, size / 2 + 2)
  SUITS[index](s)
  ctx.drawImage(s.finish({outline: false, rim: '#ffffff', dither: size > 30 ? 0.5 : 0}), Math.round(x - size / 2 - 2), Math.round(y - size / 2 - 2))
}

function face(rank, index) {
  const ctx = blank('#fdf5fb', '#ffffff')
  plot(ctx, '#f1e3f4', 0, 0, CARD_W, CARD_H, (x, y) => inCard(x, y, 1) && !inCard(x - 1, y - 1, 2) && x + y > 110) // paper edge in shade
  glyphs(ctx, RANKS[rank], rank === 10 ? 7 : 8, 10, SUIT_COLORS[index], 4)
  suit(ctx, index, 18, 52, 20)
  if (rank > 10) return portrait(ctx, rank, index)
  if (rank === 1) {
    suit(ctx, index, 52, 86, 62)
    return ctx
  }
  mirrorCorner(ctx, rank === 10 ? 46 : 32, 64)
  suit(ctx, index, 48, 68, 44)
  return ctx
}

// ─── Pictures ─────────────────────────────────────────────────────────────────

/** A dithered sky with a low sun cut by horizontal bars. */
function dusk(w, h, [top, bottom], sun, cx, cy, r) {
  const ctx = canvas(w, h)
  const parse = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
  const [a, b] = [parse(top), parse(bottom)]
  const shade = Array.from({length: 9}, (_, i) => `rgb(${a.map((v, k) => Math.round(v + ((b[k] - v) * i) / 8))})`)
  plot(ctx, (x, y) => shade[Math.min(8, Math.max(0, Math.floor((y / h) * 8 + ((x + y) % 2) * 0.5)))], 0, 0, w, h, () => true)
  plot(ctx, (_, y) => sun[Math.min(sun.length - 1, Math.floor((y / (2 * r)) * sun.length))], cx - r, cy - r, 2 * r, 2 * r,
    (x, y) => (x - r + 0.5) ** 2 + (y - r + 0.5) ** 2 <= r * r && !(y > r && (y - r) % 6 < 1 + (y - r) / 12))
  return ctx
}
const SUNSET = ['#fff6a0', '#ffe066', '#ffbe4a', '#ff8f4a', '#ff5f6d']

function portrait(ctx, rank, index) {
  const {x, y, w, h} = WINDOW
  const art = dusk(w, h, SKIES[index], SUNSET, 27, 40, 25)
  art.drawImage(closeUp(COURT[rank], w, h, 1.5, 25, rank === 13 ? 46 : 41, {rim: '#ffffff', dither: 0.2}), 0, 0)
  rect(ctx, C.ink, x - 2, y - 2, w + 4, h + 4)
  rect(ctx, SUIT_COLORS[index], x - 1, y - 1, w + 2, h + 2)
  ctx.drawImage(art.canvas, x, y)
  return ctx
}

function wolfScene(top, bottom, sun, size, x, y, rim) {
  const w = CARD_W - 14, h = CARD_H - 14
  const art = dusk(w, h, [top, bottom], sun, 41, 52, 36)
  art.drawImage(closeUp('loba', w, h, size, x, y, {rim}), 0, 0)
  return art.canvas
}

function jokerFace(variant) {
  const ctx = blank(variant ? '#5a0f45' : '#1a0b45', variant ? '#8a2a5a' : '#3a2080')
  rect(ctx, variant ? C.orange : C.cyan, 6, 6, CARD_W - 12, CARD_H - 12)
  ctx.drawImage(variant
    ? wolfScene('#7a1030', '#ffb347', ['#ffffff', '#ffe9a0', '#ffd05a'], 1.75, 34, 60, '#fff0a0')
    : wolfScene('#12063a', '#c22a9a', SUNSET, 1.75, 34, 60, '#4fe9ff'), 7, 7)
  // "LOBA" in capitals over a dark ribbon.
  rect(ctx, C.ink, 7, 106, CARD_W - 14, 21)
  rect(ctx, C.pink, 7, 105, CARD_W - 14, 1)
  const word = ['1000 0110 1110 0110', '1000 1001 1001 1001', '1000 1001 1110 1111', '1000 1001 1001 1001', '1110 0110 1110 1001']
  word.forEach((row, j) => [...row.replaceAll(' ', '0')].forEach((bit, i) => bit === '1' && rect(ctx, ['#ffffff', '#fff2a0', '#ffe45e', '#ffc23d', '#ff9a3c'][j], 20 + i * 3, 109 + j * 3, 3, 3)))
  // Corner stars tell it apart when only the edge of the card shows.
  for (const x of [15, 80]) for (const [r, c] of [[5, C.yellow], [2, C.white]]) plot(ctx, c, x - 6, 9, 13, 13, (px, py) => Math.abs(px - 6) * Math.abs(py - 6) < r / 1.6 && Math.abs(px - 6) + Math.abs(py - 6) <= r + 1)
  return ctx
}

function back() {
  const ctx = blank('#2b1466', '#2b1466')
  plot(ctx, (x, y) => ((x + y) % 8 < 2 || (x - y + 800) % 8 < 2 ? '#ff2e88' : '#7a1a9a'), 0, 0, CARD_W, CARD_H, (x, y) => inCard(x, y, 3))
  rect(ctx, C.ink, 10, 10, CARD_W - 20, CARD_H - 20)
  rect(ctx, C.cyan, 11, 11, CARD_W - 22, CARD_H - 22)
  const w = CARD_W - 24, h = CARD_H - 24
  const art = dusk(w, h, ['#0d0430', '#6a1a9a'], SUNSET, 36, 44, 29)
  rect(art, '#0d0430', 0, 76, w, h)
  for (const y of [76, 79, 84, 91, 101]) rect(art, '#a83bff', 0, y, w, 1)
  for (let i = -7; i <= 7; i++) for (let y = 76; y < h; y++) rect(art, '#a83bff', Math.round(w / 2 + i * (5 + (y - 76) * 0.5)), y)
  art.drawImage(closeUp('loba', w, 86, 1.7, 30, 52, {rim: '#4fe9ff'}), 0, 0)
  rect(art, C.cyan, 0, 86, w, 1)
  ctx.drawImage(art.canvas, 12, 12)
  return ctx
}
