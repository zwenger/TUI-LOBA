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
  const box = (x, y, width, height = width * RATIO) => ({x, y, w: width, h: height})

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
    const wide = (tall * 176) / 172
    for (let j = 0; j < n; j++) {
      const left = x + j * (width + 10)
      stands.push({bar: box(left, y + tall, width, barH), figure: box(left + (width - wide) / 2, y + tall * 0.03, wide, tall)})
    }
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
    const step = width * 0.44, height = width * RATIO * show, gap = width * 0.28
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

export const contains = (box, x, y, margin = 0) =>
  x >= box.x - margin && x <= box.x + box.w + margin && y >= box.y - margin && y <= box.y + box.h + margin
