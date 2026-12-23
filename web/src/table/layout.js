// Where everything goes on the table. Pure geometry in "table units": the view
// scales them to the screen, so the same numbers work on a phone and a monitor.

const RATIO = 68 / 48

export function viewport(cssWidth, cssHeight) {
  const portrait = cssHeight > cssWidth
  const [w, h] = portrait ? [720, 1180] : [1240, 700]
  const scale = Math.min(cssWidth / w, cssHeight / h)
  return {portrait, scale, w: cssWidth / scale, h: cssHeight / scale}
}

const READABLE = 58 // the width below which the cards on the table are hard to read
const HEADROOM = 20 // above every character, for the arrow that marks the turn
const PEEK = 0.62 // on a crowded table only this much of each card shows: its rank and suit
const STEP = 0.44 // between the cards of a meld, in card widths
const GAP = 0.28 // between melds, in card widths

const box = (x, y, width, height = width * RATIO) => ({x, y, w: width, h: height})

/** A player's place on stage: the character on top of their bar. */
function stand(x, y, width, tall, barH) {
  const wide = (tall * 176) / 172
  return {bar: box(x, y + tall, width, barH), figure: box(x + (width - wide) / 2, y + tall * 0.03, wide, tall)}
}

/**
 * view: from viewport(), plus top and bottom margins taken by the page's bars.
 * counts: {players, hand, melds: [cards in each meld]}
 * As the table fills up the cards show only their top, then the characters step
 * back. The first arrangement with readable cards wins, or else the most readable.
 */
export function layout(view, counts) {
  let best
  for (const [figures, show] of [[1, 1], [1, PEEK], [0.8, PEEK], [0.6, PEEK], [0.4, PEEK], [0, PEEK]]) {
    const places = arrange(view, counts, figures, show)
    const width = places.melds[0]?.card ?? Infinity
    if (width >= READABLE) return places
    if (!best || width > best.melds[0].card) best = places
  }
  return best
}

function arrange({portrait, w, h, top = 0, bottom = 0}, {players, hand, melds}, figures, show) {
  // Own hand along the bottom: one row, or two on a phone held upright.
  const handW = portrait ? 116 : 96
  const handH = handW * RATIO
  const gap = 8
  const rows = portrait && hand > 5 ? [Math.ceil(hand / 2), Math.floor(hand / 2)] : [hand]
  const handTop = h - bottom - rows.length * handH - (rows.length - 1) * gap - 12
  const cards = rows.flatMap((n, i) => {
    const fits = Math.min(handW + gap, (w - 24 - handW) / Math.max(1, n - 1))
    const x = (w - fits * (n - 1) - handW) / 2
    return Array.from({length: n}, (_, j) => box(x + j * fits, handTop + i * (handH + gap), handW))
  })

  // The stage: every player stands on their own bar, in rows. The characters take
  // whatever height the piles and melds can spare.
  const barH = portrait ? 70 : 58, pileW = portrait ? 72 + 28 * figures : 88, pileH = pileW * RATIO
  const bottomLine = handTop - 54 // room for the status line
  const lines = Math.ceil(players / (portrait ? 3 : 6))
  const perRow = Math.ceil(players / lines)
  const table = pileH + 26 + (portrait ? 170 : 0)
  const most = Math.min(portrait ? 210 : 176, (bottomLine - top - table) / lines - barH - HEADROOM - 4)
  const tall = Math.max(46, most * figures)
  const stands = []
  for (let i = 0; i < players; i += perRow) {
    const n = Math.min(perRow, players - i)
    const width = Math.min(portrait ? 300 : 260, (w - 20 - (n - 1) * 10) / n)
    const x = (w - n * width - (n - 1) * 10) / 2
    const y = top + HEADROOM + (i / perRow) * (tall + barH + HEADROOM)
    for (let j = 0; j < n; j++) stands.push(stand(x + j * (width + 10), y, width, tall, barH))
  }

  const tableTop = stands.at(-1).bar.y + barH + 26
  const pileY = portrait ? tableTop : (tableTop + bottomLine - pileH) / 2
  const pileX = portrait ? w / 2 - pileW - 9 : 20
  const stock = box(pileX, pileY, pileW)
  const discard = box(pileX + pileW + 18, pileY, pileW)
  const area = portrait
    ? {x: 14, y: pileY + pileH + 12, w: w - 28}
    : {x: discard.x + pileW + 26, y: tableTop - 16, w: w - discard.x - pileW - 46}
  area.h = Math.max(60, bottomLine - area.y)

  return {stands, stock, discard, hand: cards, area, melds: flow(melds, area, portrait ? 92 : 78, show), show, status: {x: w / 2, y: handTop - 30}}
}

/** Places melds in rows, shrinking the cards until all of them fit. `show` is how much of each card is seen. */
function flow(sizes, area, maxWidth, show) {
  const label = 20
  for (let width = maxWidth; ; width *= 0.97) {
    const step = width * STEP, height = width * RATIO * show, gap = width * GAP
    const placed = []
    let x = area.x, y = area.y
    for (const n of sizes) {
      const w = width + step * (n - 1)
      if (x > area.x && x + w > area.x + area.w) {
        x = area.x
        y += height + label + 6
      }
      placed.push({x, y: y + label, w, h: height, card: width, step})
      x += w + gap
    }
    if (y + label + height <= area.y + area.h || width < 26) return placed
  }
}

// ─── Seen from outside ────────────────────────────────────────────────────────

const FAR = 92 // the width below which cards are hard to read from across the room
const MAT = {pad: 10, title: 30, line: 8, gap: 12}

/**
 * The table for someone who watches: the piles in the middle of the stage, and all
 * the room below for the melds, each on the mat of the player who owns it.
 * counts: {players, melds: [{size, owner}]}, where owner is a position on stage.
 */
export function watchLayout(view, counts) {
  let best
  for (const [figures, show] of [[1, 1], [0.75, 1], [0.75, PEEK], [0.5, PEEK]]) {
    const places = arrangeWatch(view, counts, figures, show)
    const width = places.melds[0]?.card ?? Infinity
    if (width >= FAR) return places
    if (!best || width > best.melds[0].card) best = places
  }
  return best
}

function arrangeWatch({portrait, w, h, top = 0, bottom = 0}, {players, melds}, figures, show) {
  const pileW = 88, pileH = pileW * RATIO, center = pileW * 2 + 18
  const tall = 176 * figures
  const stands = []
  let floor // where the stage ends
  let pileY
  if (portrait) {
    const perRow = players > 3 ? Math.ceil(players / 2) : players
    const width = Math.min(300, (w - 20 - (perRow - 1) * 10) / perRow)
    const barH = 58 * barScale(width)
    let y = top + HEADROOM
    for (let i = 0; i < players; i += perRow) {
      const n = Math.min(perRow, players - i), x = (w - n * width - (n - 1) * 10) / 2
      for (let j = 0; j < n; j++) stands.push(stand(x + j * (width + 10), y, width, tall, barH))
      y += tall + barH + HEADROOM
    }
    pileY = y + 14
    floor = pileY + pileH
  } else {
    // Half of the players on each side of the piles, all of them facing the middle.
    const side = (w - center) / 2 - 44
    const left = Math.ceil(players / 2)
    const width = Math.min(300, (side - (left - 1) * 8) / left)
    const barH = 58 * barScale(width), y = top + HEADROOM
    for (let i = 0; i < players; i++) {
      const right = i >= left, n = right ? players - left : left, j = right ? i - left : i
      const start = right ? w - 16 - side : 16
      const x = start + (side - n * width - (n - 1) * 8) / 2
      stands.push(stand(x + j * (width + 8), y, width, tall, barH))
    }
    floor = y + tall + barH
    pileY = Math.max(top + 30, (top + 20 + floor - pileH) / 2)
  }

  const stock = box((w - center) / 2, pileY, pileW)
  const discard = box(stock.x + pileW + 18, pileY, pileW)
  const status = {x: w / 2, y: h - bottom - 16, size: 26}
  const area = {x: 14, y: floor + 14, w: w - 28}
  area.h = Math.max(60, status.y - 34 - area.y)
  const {mats, placed} = onMats(melds, area, portrait ? 130 : 150, show)
  return {stands, barScale: barScale(stands[0].bar.w), stock, discard, hand: [], area, mats, melds: placed, show, status}
}

const barScale = width => Math.max(1, Math.min(1.5, width / 150))

/** Lays the melds on one mat per owner, with the largest cards that fit. */
function onMats(melds, area, maxWidth, show) {
  const groups = [...new Set(melds.map(m => m.owner))].sort((a, b) => a - b).map(owner => {
    const list = melds.flatMap((m, i) => (m.owner === owner ? [i] : []))
    const spans = list.map(i => 1 + STEP * (melds[i].size - 1))
    // The narrowest mat, in card widths, for one line of melds, for two, and so on.
    return {owner, list, spans, widths: spans.map((_, i) => narrowest(spans, i + 1))}
  })
  if (!groups.length) return {mats: [], placed: []}

  const heightOf = (lines, card) => MAT.title + lines * (card * RATIO * show + MAT.line) + MAT.pad - MAT.line
  const widthOf = (group, lines, card) => (group.widths[lines - 1] ?? group.widths.at(-1)) * card + MAT.pad * 2
  /** The mats that share a row, on as few lines as the width allows. */
  const row = (members, card) => {
    const most = Math.max(...members.map(g => g.list.length))
    for (let lines = 1; lines <= most; lines++) {
      const widths = members.map(g => Math.max(150, widthOf(g, lines, card)))
      const total = widths.reduce((a, b) => a + b, MAT.gap * (members.length - 1))
      if (total <= area.w || (lines === most && card < 26)) return {members, widths, total, height: heightOf(lines, card)}
    }
    return null
  }
  /** Every way of splitting the mats into rows, keeping their order; the lowest one wins. */
  const arrangement = card => {
    let best = null
    for (let cuts = 0; cuts < 1 << (groups.length - 1); cuts++) {
      const rows = [[groups[0]]]
      groups.slice(1).forEach((g, i) => (cuts & (1 << i) ? rows.push([g]) : rows.at(-1).push(g)))
      const sized = rows.map(members => row(members, card))
      if (sized.includes(null)) continue
      const height = sized.reduce((sum, r) => sum + r.height, MAT.gap * (rows.length - 1))
      if (!best || height < best.height) best = {rows: sized, height}
    }
    return best
  }
  let card = maxWidth
  let found = arrangement(card)
  while (card >= 26 && !(found?.height <= area.h)) found = arrangement((card *= 0.97))

  const mats = [], placed = []
  let y = area.y + Math.max(0, (area.h - found.height) / 2)
  for (const {members, widths, total, height} of found.rows) {
    let x = area.x + (area.w - total) / 2
    members.forEach((group, i) => {
      mats.push({owner: group.owner, x, y, w: widths[i], h: height})
      const left = x + MAT.pad, right = x + widths[i] - MAT.pad + 0.01
      let mx = left, my = y + MAT.title
      group.list.forEach((meld, k) => {
        const span = group.spans[k] * card
        if (mx > left && mx + span > right) {
          mx = left
          my += card * RATIO * show + MAT.line
        }
        placed[meld] = {x: mx, y: my, w: span, h: card * RATIO * show, card, step: card * STEP}
        mx += span + card * GAP
      })
      x += widths[i] + MAT.gap
    })
    y += height + MAT.gap
  }
  return {mats, placed}
}

/** The smallest width that holds the spans, in order, on that many lines. */
function narrowest(spans, lines) {
  const sums = spans.flatMap((_, i) => spans.slice(i).map((_, n) => spans.slice(i, i + n + 1).reduce((a, b) => a + b + GAP)))
  return sums.sort((a, b) => a - b).find(width => {
    let used = 1, x = 0
    for (const span of spans) {
      if (span > width + 1e-9) return false
      if (x && x + span > width + 1e-9) {
        used++
        x = 0
      }
      x += span + GAP
    }
    return used <= lines
  })
}

export const contains = (box, x, y, margin = 0) =>
  x >= box.x - margin && x <= box.x + box.w + margin && y >= box.y - margin && y <= box.y + box.h + margin
