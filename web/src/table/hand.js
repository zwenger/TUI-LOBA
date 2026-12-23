// The player's own hand. The server keeps cards in its own order (and moves them
// when it refuses a play), so the hand is matched by card, never by position.

export const cardKey = card => (card.rank ? `${card.rank}-${card.suit}` : `joker-${card.joker_index}`)

const SORTS = {
  suit: card => (card.rank ? card.suit * 100 + card.rank : 1000),
  rank: card => (card.rank ? card.rank * 10 + card.suit : 1000)
}

export class Hand {
  entries = [] // {uid, card, index}: index is the card's position on the server
  #nextUid = 1
  #sort = null

  /** Adopts the server's hand and returns the entries that are new. */
  sync(cards) {
    const free = new Map()
    cards.forEach((card, index) => {
      const key = cardKey(card)
      free.set(key, [...(free.get(key) ?? []), index])
    })
    this.entries = this.entries.filter(entry => {
      const index = free.get(cardKey(entry.card))?.shift()
      entry.index = index
      return index !== undefined
    })
    const added = [...free.values()].flat().sort((a, b) => a - b)
      .map(index => ({uid: this.#nextUid++, card: cards[index], index}))
    this.entries.push(...added)
    if (this.#sort && added.length) this.sort(this.#sort)
    return added
  }

  /** Sorts by 'suit' or 'rank' and keeps new cards sorted until a manual move. */
  sort(mode) {
    this.#sort = mode
    this.entries.sort((a, b) => SORTS[mode](a.card) - SORTS[mode](b.card))
  }

  get sorting() {
    return this.#sort
  }

  move(uid, position) {
    const from = this.entries.findIndex(e => e.uid === uid)
    if (from < 0 || from === position) return
    this.#sort = null
    const [entry] = this.entries.splice(from, 1)
    this.entries.splice(position, 0, entry)
  }

  clear() {
    this.entries = []
  }
}

/** What the player means to put down; the engine decides whether it is valid. */
export function meldTypeOf(cards) {
  const ranks = new Set(cards.filter(c => c.rank).map(c => c.rank))
  return ranks.size === 1 ? 'pierna' : 'escalera'
}
