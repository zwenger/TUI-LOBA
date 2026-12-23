// Turns what happened at the table into an arcade show for any number of players.
// It only decides what to show: each cue says what to play and how many seconds
// later.
//
// Cues: {at, type, ...}
//   intro                           presents everyone at the start of a game
//   announce {text, tone, small}    big letters over the table
//   move {player, pose, flash}      a character shows off, with sparks if flash
//   combo {player, count}           several plays in one turn
//   hurt {player, points} · ko {player} · win {player}
//   sound {name}

/** Players lose when their points go over this. It doubles as their health. */
export const LIMIT = 101

/** Health from 0 to 1. Negative totals ("de mano" bonuses) cannot overfill it. */
export const healthOf = points => Math.max(0, Math.min(1, 1 - points / (LIMIT + 1)))
export const isOut = points => points > LIMIT

const FEW_CARDS = 2

export class Announcer {
  #combo = 0

  read(before, after, changes) {
    const cues = []
    const cue = (at, type, data = {}) => cues.push({at, type, ...data})
    const nameOf = id => after.players.find(p => p.id === id)?.name.toUpperCase() ?? ''
    // With a full table, say who did it unless it was me.
    const credit = (id, text) => (after.players.find(p => p.id === id)?.is_self ? `¡${text}!` : `¡${text} DE ${nameOf(id)}!`)
    let start = 0

    for (const change of changes) {
      const {player} = change
      switch (change.kind) {
        case 'deal':
          this.#combo = 0
          if (!before) {
            cue(0, 'intro')
            cue(0, 'sound', {name: 'intro'})
            start = 2.7
          }
          cue(start, 'announce', {text: `RONDA ${after.round}`, tone: 'ice'})
          cue(start, 'sound', {name: 'deal'})
          cue(start, 'sound', {name: 'round'})
          cue(start + 1.1, 'announce', {text: '¡A LAS CARTAS!', tone: 'fire'})
          cue(start + 1.1, 'sound', {name: 'go'})
          start += 2.1
          break
        case 'draw':
          this.#combo = 0
          cue(0, 'sound', {name: 'draw'})
          if (change.from === 'discard') cue(0, 'announce', {text: change.player === after.players.find(p => p.is_self)?.id ? '¡DEL POZO!' : `¡${nameOf(player)} TOMA DEL POZO!`, tone: 'ice', small: true})
          break
        case 'meld':
        case 'layoff': {
          this.#combo++
          const type = change.kind === 'layoff' ? 'layoff' : after.melds[change.meld].type
          const [pose, text] = {pierna: ['kick', 'PIERNA'], escalera: ['rise', 'ESCALERA'], layoff: ['punch', 'AGREGADO']}[type]
          cue(0, 'move', {player, pose, flash: true})
          cue(0.12, 'sound', {name: pose})
          if (this.#combo > 1) {
            cue(0.12, 'combo', {player, count: this.#combo})
            cue(0.2, 'sound', {name: 'combo'})
          }
          cue(0.1, 'announce', {text: credit(player, text), tone: 'fire', small: true})
          break
        }
        case 'discard': {
          cue(0, 'move', {player, pose: 'power', flash: false})
          cue(0, 'sound', {name: 'discard'})
          const count = list => list?.players.find(p => p.id === player)?.card_count ?? Infinity
          const left = after.players.find(p => p.id === player)
          if (left && !left.is_self && left.card_count && left.card_count <= FEW_CARDS && count(before) > left.card_count) {
            cue(0.3, 'announce', {text: `¡OJO! ${nameOf(player)}: ${left.card_count}`, tone: 'fire', small: true})
          }
          break
        }
        case 'turn':
          if (!change.mine) break
          cue(start + 0.35, 'announce', {text: '¡TU TURNO!', tone: 'gold', small: true})
          cue(start + 0.35, 'sound', {name: 'turn'})
          break
        case 'round_end':
        case 'game_over':
          this.#finish(after, change.kind === 'game_over', cue, nameOf)
      }
    }
    return cues
  }

  #finish(after, final, cue, nameOf) {
    const reveal = after.round_reveal ?? []
    const winner = reveal.find(r => r.is_winner)
    if (!winner) return
    cue(0.4, 'announce', {text: `¡CORTÓ ${nameOf(winner.player_id)}!`, tone: 'gold'})
    cue(0.4, 'move', {player: winner.player_id, pose: 'power', flash: true})
    cue(0.5, 'sound', {name: 'super'})
    if (winner.went_out_in_one_play) cue(0.8, 'announce', {text: '¡DE MANO! −10', tone: 'fire', small: true})
    let knockout = false
    for (const {player_id: player, round_score: points, total_score: total} of reveal) {
      if (player === winner.player_id) continue
      cue(0.9, 'hurt', {player, points})
      if (isOut(total)) {
        knockout = true
        cue(1.2, 'ko', {player})
      }
    }
    cue(1.3, 'win', {player: winner.player_id})
    if (knockout) {
      cue(1.6, 'announce', {text: 'K.O.', tone: 'fire'})
      cue(1.6, 'sound', {name: 'ko'})
    }
    if (final) {
      const me = after.players.find(p => p.is_self)
      cue(2.8, 'win', {player: after.winner_id})
      cue(2.8, 'announce', {text: `GANA ${nameOf(after.winner_id)}`, tone: 'gold'})
      cue(2.8, 'sound', {name: !me || me.id === after.winner_id ? 'win' : 'lose'}) // whoever watches celebrates too
    }
  }
}

/** Seconds until the last cue has been seen; menus wait for it. */
export const lengthOf = cues => Math.max(0, ...cues.map(c => c.at + (c.type === 'announce' ? 1 : 0)))
