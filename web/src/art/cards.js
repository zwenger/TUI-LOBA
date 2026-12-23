// The deck, in the same large pixels as the characters. The court cards are the cast
// of the game; the she-wolf that names it is on the jokers and card backs. The rank
// and suit sit at the top left: on a crowded table nothing else shows.

import {fighterFace} from './fighters.js'
import {blocks, picture} from './images.js'
import {COLORS as C, SUIT_COLORS, canvas, glyphs, plot, rect} from './pixels.js'

const CARD_W = 48
const CARD_H = 68
const ZOOM = 4 // the cards are drawn at many sizes; enlarging them first keeps their edges
const RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']
const COURT = {11: 'tito', 12: 'roxy', 13: 'rey'}
const SKIES = [['#8f7bff', '#4a35c8'], ['#ff8fb0', '#d81a5e'], ['#ffd06a', '#f07a1a'], ['#7fe8c8', '#0a8a78']]
const PIP = 28 // width of each suit in the image: large on top, small below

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
function inCard(x, y, inset = 0) {
  const dx = Math.min(x, CARD_W - 1 - x) - inset, dy = Math.min(y, CARD_H - 1 - y) - inset
  return dx >= 0 && dy >= 0 && dx + dy >= 3 - inset
}

/** A card filled with `color`, which may be a function of the pixel. */
function blank(color) {
  const ctx = canvas(CARD_W, CARD_H)
  plot(ctx, C.night, 0, 0, CARD_W, CARD_H, (x, y) => inCard(x, y))
  plot(ctx, color, 0, 0, CARD_W, CARD_H, (x, y) => inCard(x, y, 1))
  return ctx
}

/** Two flat colors that meet in a checkered band, with a striped sun. */
const dusk = ([high, low], sun, cy, r = 19) => (x, y) => {
  const dy = y - cy
  if ((x - 23.5) ** 2 + dy ** 2 < r * r && !(dy > 2 && dy % 5 === 0)) return sun
  return y < 26 || (y < 34 && (x + y) % 2) ? high : low
}

function corner(ctx, rank, suit) {
  glyphs(ctx, RANKS[rank], rank === 10 ? 3 : 4, 4, SUIT_COLORS[suit], 2)
  ctx.drawImage(picture('suits'), suit * PIP, PIP, 14, 14, 2, 20, 14, 14)
}

function face(rank, suit) {
  if (rank > 10) return court(rank, suit)
  const ctx = blank((x, y) => (x > CARD_W - 4 || y > CARD_H - 4 ? '#d9cbe6' : '#fdf7ff'))
  corner(ctx, rank, suit)
  ctx.drawImage(picture('suits'), suit * PIP, 0, PIP, PIP, 16, 35, PIP, PIP)
  return ctx
}

function court(rank, suit) {
  const ctx = blank(dusk(SKIES[suit], '#fff3b0', 42))
  portrait(ctx, COURT[rank])
  plot(ctx, SUIT_COLORS[suit], 1, 1, 18, 36, (x, y) => inCard(x + 1, y + 1, 1))
  plot(ctx, '#fdf7ff', 1, 1, 17, 35, (x, y) => inCard(x + 1, y + 1, 1))
  corner(ctx, rank, suit)
  return ctx
}

/** The character, resting on the bottom edge of the card. */
function portrait(ctx, id, lift = 0) {
  const image = fighterFace(id)
  ctx.globalCompositeOperation = 'source-atop' // stay inside the rounded corners
  ctx.drawImage(image, 1, CARD_H - 1 - lift - image.height)
  ctx.globalCompositeOperation = 'source-over'
}

const STAR = ['0000001000000', '0000011100000', '0000011100000', '0000111110000', '1111111111111', '0111111111110', '0011111111100', '0001111111000', '0011111111100', '0011110111100', '0111100011110', '0110000000110', '1000000000001']
const WORD = ['1000 0110 1110 0110', '1000 1001 1001 1001', '1000 1001 1110 1111', '1000 1001 1001 1001', '1110 0110 1110 1001']

function jokerFace(variant) {
  const ctx = blank(dusk(variant ? ['#ff9a3c', '#c8194e'] : ['#ff4fa0', '#5a1fb0'], '#fff3b0', 40, 20))
  portrait(ctx, 'loba')
  // A star and the name in the corner, narrow enough to show among other cards.
  plot(ctx, variant ? C.orange : C.cyan, 1, 1, 22, 28, (x, y) => inCard(x + 1, y + 1, 1))
  plot(ctx, C.night, 1, 1, 21, 27, (x, y) => inCard(x + 1, y + 1, 1))
  STAR.forEach((row, j) => [...row].forEach((bit, i) => bit === '1' && rect(ctx, j < 5 ? '#fff6c0' : C.yellow, 5 + i, 4 + j)))
  WORD.forEach((row, j) => [...row.replaceAll(' ', '0')].forEach((bit, i) => bit === '1' && rect(ctx, '#fff6c0', 2 + i, 20 + j)))
  return ctx
}

function back() {
  const ctx = blank((x, y) => ((x + y) % 6 < 3 ? C.pink : '#7a1a9a'))
  rect(ctx, C.cyan, 4, 4, CARD_W - 8, CARD_H - 8)
  const inner = canvas(CARD_W - 10, CARD_H - 10)
  plot(inner, (x, y) => dusk(['#2b1466', '#5a1fa0'], '#ffcf4a', 32, 17)(x + 5, y + 5), 0, 0, CARD_W - 10, CARD_H - 10, () => true)
  inner.drawImage(fighterFace('loba'), -4, CARD_H - 10 - 46)
  ctx.drawImage(inner.canvas, 5, 5)
  return ctx
}
