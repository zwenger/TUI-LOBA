// Bots play whole games through real sessions and the real engine.
import test from 'node:test'
import assert from 'node:assert/strict'
import {newCode} from '../src/net/code.js'
import {Player} from './helpers.js'

/** Indexes of three cards that form a pierna or an escalera, if any. */
function findMeld(hand) {
  for (let a = 0; a < hand.length; a++)
    for (let b = a + 1; b < hand.length; b++)
      for (let c = b + 1; c < hand.length; c++) {
        const [x, y, z] = [hand[a], hand[b], hand[c]].sort((m, n) => m.rank - n.rank)
        if (!x.rank) continue
        if (x.rank === z.rank && new Set([x.suit, y.suit, z.suit]).size === 3)
          return {type: 'meld', card_indexes: [a, b, c], meld_type: 'pierna'}
        if (x.suit === y.suit && y.suit === z.suit && y.rank === x.rank + 1 && z.rank === y.rank + 1)
          return {type: 'meld', card_indexes: [a, b, c], meld_type: 'escalera'}
      }
}

async function playTurn(player) {
  let {type, payload: state} = await player.act({type: 'draw_stock'})
  assert.equal(type, 'state')

  for (let meld; state.phase === 'meld' && (meld = findMeld(state.hand)); ) {
    const reply = await player.act(meld)
    assert.equal(reply.type, 'state', reply.payload.message)
    state = reply.payload
  }
  if (state.phase !== 'meld') return

  if (state.players.find(p => p.is_self).has_melded) {
    for (let card = state.hand.length - 1; card >= 0 && state.phase === 'meld'; card--)
      for (let meld = 0; meld < state.melds.length; meld++) {
        const reply = await player.act({type: 'lay_off', card_indexes: [card], meld_index: meld})
        if (reply.type === 'state') {
          state = reply.payload
          break
        }
        // A refused card goes to the end of the hand; try the others.
      }
    if (state.phase !== 'meld') return
  }

  // Hands may have been reordered by refused cards, so find a discard by trying.
  for (let card = 0; card < state.hand.length; card++)
    if ((await player.act({type: 'discard', card_index: card})).type === 'state') return
  assert.fail(`${player.name} could not finish the turn`)
}

/** Every player gets every state, so equal counts mean everyone is up to date. */
async function inSync(bots) {
  const counts = () => bots.map(b => b.log.filter(e => e.type === 'state').length)
  for (let tries = 0; new Set(counts()).size > 1; tries++) {
    assert.ok(tries < 5000, `players out of sync: ${counts()}`)
    await new Promise(resolve => setImmediate(resolve))
  }
}

const latest = bot => bot.log.findLast(e => e.type === 'state').payload

/** Plays a game to the end. Returns nothing if a round gets stuck. */
async function playGame(t) {
  const code = newCode()
  const bots = [await new Player('ana').host(code), new Player('beto').join(code), new Player('caro').join(code)]
  t.after(() => bots.forEach(b => b.session.leave()))
  await bots[0].until('lobby', l => l.players.length === 3)
  bots[0].session.send({type: 'start'})
  await Promise.all(bots.map(b => b.until('state')))

  for (let turns = 0; latest(bots[0]).phase !== 'game_over'; ) {
    await inSync(bots)
    const state = latest(bots[0])
    if (state.phase === 'round_end') {
      await bots[0].act({type: 'next_round'})
      turns = 0
      continue
    }
    if (++turns > LONGEST_ROUND) return
    await playTurn(bots.find(b => b.name === state.players.find(p => p.is_active).name))
    await inSync(bots)
  }
  return latest(bots[0])
}

// The rules allow a round without end: everyone down to one card and no meld on the
// table that takes any more. It is rare, so after one of those the bots start over.
const LONGEST_ROUND = 300

test('three bots finish a whole game', {timeout: 60_000}, async t => {
  let end
  for (let games = 0; !end && games < 4; games++) end = await playGame(t)
  assert.ok(end, 'four games in a row got stuck')

  assert.equal(end.phase, 'game_over')
  const totals = end.players.map(p => p.total_score)
  assert.ok(Math.max(...totals) > 101, `scores ${totals}`)
  assert.equal(end.players.find(p => p.id === end.winner_id).total_score, Math.min(...totals))
})
