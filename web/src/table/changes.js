// Works out what just happened by comparing two snapshots. Animations, sounds
// and announcements are all driven by this list.

/**
 * Kinds: deal, draw {player, from}, meld {player, meld}, layoff {player, meld},
 * discard {player}, turn {player, mine}, round_end, game_over.
 */
export function changesBetween(before, after) {
  const list = []
  const over = after.phase === 'round_end' || after.phase === 'game_over'

  if (!before) {
    const fresh = !after.melds?.length && after.players.every(p => p.card_count === 9)
    if (fresh && after.phase === 'draw') list.push({kind: 'deal'})
  } else if (before.round !== after.round) {
    list.push({kind: 'deal'})
  } else {
    const player = before.active_id
    const melds = [before.melds ?? [], after.melds ?? []]
    const drew = before.phase === 'draw' && (after.phase === 'meld' || after.active_id !== player)
    if (drew) list.push({kind: 'draw', player, from: before.stock_count === after.stock_count ? 'discard' : 'stock'})

    let played = false
    melds[1].forEach((meld, i) => {
      const old = melds[0][i]
      if (old && old.cards.length === meld.cards.length) return
      played = true
      list.push({kind: old ? 'layoff' : 'meld', player, meld: i})
    })
    const wasPlaying = before.phase === 'draw' || before.phase === 'meld'
    if (wasPlaying && (after.active_id !== player || (over && !played))) list.push({kind: 'discard', player})
  }

  if (over && before?.phase !== after.phase) list.push({kind: after.phase})
  if (after.phase === 'draw' && (list.some(c => c.kind === 'deal') || before?.active_id !== after.active_id || before?.phase !== 'draw')) {
    list.push({kind: 'turn', player: after.active_id, mine: after.players.some(p => p.is_self && p.is_active)})
  }
  return list
}
