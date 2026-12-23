// Art made with an image model, kept in web/assets (see the README there), reduced
// to its real pixels. A character sheet is a grid of small equal cells, one pose in
// each, all of them standing on the same point.

import {canvas} from './pixels.js'

const CAST = ['loba', 'tito', 'roxy', 'rey', 'punki', 'turbo']
const POSES = ['idle', 'breathe', 'punch', 'kick', 'rise', 'hit', 'win', 'ko']
const COLUMNS = 4
const CELL_W = 106
const CELL_H = 110
const FLOOR = 100 // where the feet touch the ground inside a cell
const WAIST = 63 // breathing moves what is above this row
const TALL = 84 // height of a standing character
const FIT = 3

const images = new Map()

const ATTEMPTS = 3

/** Downloads one image, trying again if it fails or takes more than `patience` ms. */
async function load(file, {patience, pause}) {
  const url = new URL(`../../assets/${file}`, import.meta.url).href
  for (let attempt = 1; ; attempt++) {
    const image = new Image()
    image.src = attempt > 1 ? `${url}?${attempt}` : url // a new address, or the browser repeats the failure
    let timer
    const late = new Promise((_, reject) => (timer = setTimeout(reject, patience, new Error('too slow'))))
    try {
      await Promise.race([image.decode(), late])
      return void images.set(file.split('.')[0], image)
    } catch (error) {
      if (attempt === ATTEMPTS) throw new Error(`could not load ${file}`, {cause: error})
      await new Promise(resolve => setTimeout(resolve, pause * attempt))
    } finally {
      clearTimeout(timer)
    }
  }
}

/** Loads every image the game draws. */
export const loadImages = ({patience = 15000, pause = 400} = {}) =>
  Promise.all(['avenue.webp', 'suits.png', ...CAST.flatMap(id => [`${id}.png`, `${id}-face.png`, `${id}-mini.png`])].map(file => load(file, {patience, pause})))

/** A loaded image by name: 'avenue', 'suits', 'tito-face'… */
export const picture = name => images.get(name)

/** Draws a character with the feet at (x, floor), about `tall` units high when standing. */
export function drawPose(ctx, id, pose, x, floor, tall, flip = false) {
  const at = Math.max(0, POSES.indexOf(pose === 'power' ? 'kick' : pose === 'breathe' ? 'idle' : pose))
  const left = (at % COLUMNS) * CELL_W, top = Math.floor(at / COLUMNS) * CELL_H
  const {a: scale, e, f} = ctx.getTransform()
  // Whole steps give even squares. Where they do not fit or fall short, a copy enlarged
  // beforehand is fitted instead, which keeps the edges almost as sharp.
  const exact = (tall * scale) / TALL, whole = Math.floor(exact), even = whole >= exact * 0.88
  const zoom = even ? whole : exact, sheet = even ? images.get(id) : enlarged(id), k = even ? 1 : FIT
  ctx.save()
  // Straight to the screen's own pixels, so every pixel of the art is an even square.
  ctx.setTransform(flip ? -zoom : zoom, 0, 0, zoom, Math.round(x * scale + e), Math.round(floor * scale + f))
  ctx.imageSmoothingEnabled = !even
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(sheet, left * k, (top + WAIST) * k, CELL_W * k, (CELL_H - WAIST) * k, -CELL_W / 2, WAIST - FLOOR, CELL_W, CELL_H - WAIST)
  ctx.drawImage(sheet, left * k, top * k, CELL_W * k, WAIST * k, -CELL_W / 2, -FLOOR + (pose === 'breathe' ? 1 : 0), CELL_W, WAIST)
  ctx.restore()
}

const enlarged = id => {
  if (!images.has(`${id}:large`)) images.set(`${id}:large`, blocks(images.get(id), FIT))
  return images.get(`${id}:large`)
}

/** The first pose of a character, drawn on another canvas in its own pixels. */
export const drawFigure = (ctx, id, x, floor) => ctx.drawImage(images.get(id), 0, 0, CELL_W, CELL_H, x - CELL_W / 2, floor - FLOOR, CELL_W, CELL_H)

/** An image enlarged with hard edges, so it still looks crisp at any size. */
export function blocks(source, zoom) {
  const ctx = canvas(source.width * zoom, source.height * zoom)
  ctx.drawImage(source, 0, 0, ctx.canvas.width, ctx.canvas.height)
  return ctx.canvas
}
