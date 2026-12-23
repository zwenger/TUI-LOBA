// The deck. Every card has a strip on the left with its rank and suit, large enough
// to read when only that part shows, and a framed picture: the pips, a character of
// the game seen both ways up, or the she-wolf that gives the game its name.

import {fighterFace} from './fighters.js'
import {blocks, drawFigure, picture} from './images.js'
import {COLORS as C, SUIT_COLORS, canvas, glyphs, plot, rect} from './pixels.js'

export const CARD_W = 72
export const CARD_H = 102
const ZOOM = 3 // the cards are drawn at many sizes; enlarging them first keeps their edges
const RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '', 'J', 'Q', 'K']
const COURT = {11: 'tito', 12: 'roxy', 13: 'rey'}
const PAPER = '#fffaf0'
const FRAME = {x: 23, y: 5, w: 45, h: 90}
// Per suit: the frame's paper and its texture, then the light and dark of the court's backdrop.
const TINTS = [['#eeebff', '#e2dcfb', '#a89aff', '#5a45d8'], ['#fff0f0', '#ffdfe2', '#ff9ab0', '#dc2a5c'], ['#fff4df', '#ffe7c0', '#ffd27a', '#f0801e'], ['#e8f8ee', '#d3efdf', '#8ee8c4', '#149070']]
// The suits image, one column per suit: large, for the frame, for the strip.
const COLUMN = 38
const LARGE = [0, 38], PIP = [38, 16], SMALL = [54, 14]

const cache = new Map()

/** Returns a ready-to-draw canvas for a card as the server describes it. */
export function cardImage({rank, suit, joker_index: joker}) {
  return cached(rank ? `${rank}-${suit}` : `joker-${joker % 2}`, () => (rank ? face(rank, suit) : jokerFace(joker % 2)))
}

export const cardBack = () => cached('back', back)

function cached(key, make) {
  if (!cache.has(key)) cache.set(key, blocks(make().canvas, ZOOM))
  return cache.get(key)
}

/** Whether a pixel is inside a card with rounded corners, `inset` pixels in. */
function inCard(x, y, inset = 0, w = CARD_W, h = CARD_H, r = 6) {
  const reach = r - inset
  const dx = Math.max(0, reach - 0.5 - Math.min(x - inset, w - 1 - inset - x)), dy = Math.max(0, reach - 0.5 - Math.min(y - inset, h - 1 - inset - y))
  return x >= inset && y >= inset && x < w - inset && y < h - inset && dx * dx + dy * dy <= reach * reach
}

/** A card with a dark outline and, along the bottom, the thickness of the board. */
function blank(paper, side) {
  const ctx = canvas(CARD_W, CARD_H)
  plot(ctx, C.night, 0, 0, CARD_W, CARD_H, (x, y) => inCard(x, y))
  plot(ctx, side, 0, 0, CARD_W, CARD_H, (x, y) => inCard(x, y, 1))
  plot(ctx, paper, 0, 0, CARD_W, CARD_H - 3, (x, y) => inCard(x, y, 1, CARD_W, CARD_H - 3))
  return ctx
}

function stamp(ctx, suit, [y, size], cx, cy, turned = false) {
  ctx.save()
  ctx.translate(cx, cy)
  if (turned) ctx.scale(1, -1)
  ctx.drawImage(picture('suits'), suit * COLUMN, y, size, size, -size / 2, -size / 2, size, size)
  ctx.restore()
}

/** Rank and suit, 15 pixels wide, at the top of the strip and upside down at its foot. */
function index(ctx, rank, suit) {
  const corner = canvas(18, 40), color = SUIT_COLORS[suit]
  if (rank === 10) { // both digits in the width of one
    rect(corner, color, 1, 0, 4, 21)
    rect(corner, color, 0, 2, 1, 3)
    plot(corner, color, 7, 0, 9, 21, (x, y) => (x < 3 || x > 5 || y < 3 || y > 17) && !((x === 0 || x === 8) && (y === 0 || y === 20)))
  } else glyphs(corner, RANKS[rank], 1, 0, color, 3)
  stamp(corner, suit, SMALL, 8, 31)
  ctx.drawImage(corner.canvas, 4, 6)
  ctx.save()
  ctx.translate(22, CARD_H - 9)
  ctx.rotate(Math.PI)
  ctx.globalAlpha = 0.9
  ctx.drawImage(corner.canvas, 0, 0)
  ctx.restore()
}

/** The framed picture; `paint` draws on a canvas the size of the opening. */
function framed(ctx, color, paint) {
  const {x, y, w, h} = FRAME
  const art = canvas(w, h)
  paint(art, w, h)
  plot(ctx, color, x - 1, y - 1, w + 2, h + 2, (px, py) => inCard(px, py, 0, w + 2, h + 2, 4))
  art.globalCompositeOperation = 'destination-in'
  const mask = canvas(w, h)
  plot(mask, '#000', 0, 0, w, h, (px, py) => inCard(px, py, 0, w, h, 3))
  art.drawImage(mask.canvas, 0, 0)
  ctx.drawImage(art.canvas, x, y)
}

/** Rays from the middle, in two colors. */
const rays = (w, h, one, two, count = 9) => (x, y) => (Math.floor(((Math.atan2(y - h / 2 + 0.5, x - w / 2 + 0.5) + Math.PI) / Math.PI) * count) % 2 ? one : two)

// Where the pips go, as the traditional deck has them: column (-1 to 1) and height (0 to 1).
const ROWS = {2: [[0, 0], [0, 1]], 3: [[0, 0], [0, 0.5], [0, 1]]}
const sides = (...heights) => heights.flatMap(y => [[-1, y], [1, y]])
Object.assign(ROWS, {
  4: sides(0, 1), 5: [...sides(0, 1), [0, 0.5]], 6: sides(0, 0.5, 1), 7: [...sides(0, 0.5, 1), [0, 0.25]],
  8: [...sides(0, 0.5, 1), [0, 0.25], [0, 0.75]], 9: [...sides(0, 1 / 3, 2 / 3, 1), [0, 0.5]], 10: [...sides(0, 1 / 3, 2 / 3, 1), [0, 1 / 6], [0, 5 / 6]]
})

function face(rank, suit) {
  const ctx = blank(PAPER, '#cbb9d6')
  const [light, texture, high, low] = TINTS[suit]
  framed(ctx, SUIT_COLORS[suit], (art, w, h) => {
    if (rank > 10) return court(art, w, h, COURT[rank], rays(w, h, high, low))
    if (rank === 1) {
      plot(art, rays(w, h, light, texture, 12), 0, 0, w, h, () => true)
      stamp(art, suit, LARGE, w / 2, h / 2)
      return
    }
    plot(art, (x, y) => ((x + y) % 6 === 0 && (x - y + 600) % 6 === 0 ? texture : light), 0, 0, w, h, () => true)
    for (const [column, height] of ROWS[rank]) stamp(art, suit, PIP, Math.round(w / 2 + column * 13.5), Math.round(13 + height * (h - 26)), height > 0.5)
  })
  index(ctx, rank, suit)
  return ctx
}

/** The character twice, head to head, parted by a slanted band. */
function court(art, w, h, id, backdrop) {
  const half = canvas(w, h)
  plot(half, backdrop, 0, 0, w, h, () => true)
  half.drawImage(fighterFace(id), Math.round((w - 46) / 2), 4)
  const edge = x => Math.round(h / 2 + (w / 2 - x) * 0.22)
  const cut = canvas(w, h)
  plot(cut, '#000', 0, 0, w, h, (x, y) => y < edge(x))
  half.globalCompositeOperation = 'destination-in'
  half.drawImage(cut.canvas, 0, 0)
  art.drawImage(half.canvas, 0, 0)
  art.save()
  art.translate(w, h)
  art.rotate(Math.PI)
  art.drawImage(half.canvas, 0, 0)
  art.restore()
  for (let x = 0; x < w; x++) {
    rect(art, C.night, x, edge(x) - 2, 1, 4)
    rect(art, C.yellow, x, edge(x) - 1, 1, 2)
  }
}

const STAR = ['0000001000000', '0000011100000', '0000011100000', '0000111110000', '1111111111111', '0111111111110', '0011111111100', '0001111111000', '0011111111100', '0011110111100', '0111100011110', '0110000000110', '1000000000001']
const LETTERS = ['1000 1000 1000 1000 1110', '0110 1001 1001 1001 0110', '1110 1001 1110 1001 1110', '0110 1001 1111 1001 1001'] // L O B A

function jokerFace(variant) {
  const [light, dark, ink] = variant ? ['#ffb347', '#d8325a', C.orange] : ['#ff5fb0', '#5a2ac0', C.cyan]
  const ctx = blank(PAPER, '#cbb9d6')
  plot(ctx, '#1c0b40', 0, 0, CARD_W, CARD_H - 3, (x, y) => inCard(x, y, 3, CARD_W, CARD_H - 3))
  framed(ctx, ink, (art, w, h) => {
    plot(art, rays(w, h, light, dark, 10), 0, 0, w, h, () => true)
    plot(art, '#fff3b0', 4, 18, 37, 37, (x, y) => (x - 18) ** 2 + (y - 18) ** 2 <= 330 && !(y > 20 && y % 5 === 0))
    drawFigure(art, 'loba', w / 2 + 3, h - 1)
  })
  const mark = (rows, x, y, unit, color) => rows.forEach((row, j) => [...row].forEach((bit, i) => bit === '1' && rect(ctx, color, x + i * unit, y + j * unit, unit, unit)))
  mark(STAR, 5, 6, 1, C.yellow)
  LETTERS.forEach((letter, i) => mark(letter.split(' '), 8, 23 + i * 12, 2, i % 2 ? ink : '#fff6e0'))
  mark([...STAR].reverse(), 5, CARD_H - 23, 1, C.yellow)
  return ctx
}

function back() {
  const ctx = blank(PAPER, '#cbb9d6')
  const w = CARD_W - 10, h = CARD_H - 13
  const art = canvas(w, h)
  plot(art, (x, y) => {
    const u = Math.abs(x - (w - 1) / 2), v = Math.abs(y - (h - 1) / 2) // the same on all four sides
    const d = Math.floor(u + v)
    return d % 8 === 0 ? '#ff5fa8' : d % 8 === 4 ? '#5a1fa0' : u % 8 < 1 && v % 8 < 1 ? C.yellow : '#3a1478'
  }, 0, 0, w, h, () => true)
  const cx = w / 2, cy = h / 2
  const ring = (r, color) => plot(art, color, Math.floor(cx - r), Math.floor(cy - r), r * 2 + 1, r * 2 + 1, (x, y) => (x - r) ** 2 + (y - r) ** 2 <= r * r + r)
  ring(30, C.night)
  ring(29, C.yellow)
  ring(27, C.night)
  const disc = canvas(53, 53)
  plot(disc, rays(53, 53, '#ff4f9c', '#7a1fb0', 10), 0, 0, 53, 53, (x, y) => (x - 26) ** 2 + (y - 26) ** 2 <= 689)
  disc.globalCompositeOperation = 'source-atop'
  disc.drawImage(fighterFace('loba'), 3, 7) // the whole head, down to the shoulders
  art.drawImage(disc.canvas, Math.round(cx - 26), Math.round(cy - 26))
  plot(ctx, C.night, 4, 4, w + 2, h + 2, (x, y) => inCard(x, y, 0, w + 2, h + 2, 4))
  ctx.save()
  ctx.beginPath()
  ctx.rect(5, 5, w, h)
  ctx.clip()
  ctx.drawImage(art.canvas, 5, 5)
  ctx.restore()
  return ctx
}
