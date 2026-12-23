import test from 'node:test'
import assert from 'node:assert/strict'
import {Announcer, healthOf, isOut} from '../src/table/announcer.js'
import {changesBetween} from '../src/table/changes.js'

const player = (id, card_count, active, extra) => ({id, name: id, card_count, is_self: id === 'ana', is_active: active, ...extra})
const snap = (phase, active, [a, b], extra = {}) => ({
  phase, round: 1, stock_count: 40, melds: [], active_id: active,
  players: [player('ana', a, active === 'ana'), player('beto', b, active === 'beto')], ...extra
})
const meld = (type, n = 3) => ({type, cards: Array(n).fill({rank: 7, suit: 0})})

/** Plays snapshots in order and returns the cues of the last step. */
function show(...snaps) {
  const announcer = new Announcer()
  let before = null, cues
  for (const after of snaps) {
    cues = announcer.read(before, after, changesBetween(before, after))
    before = after
  }
  return cues
}
const texts = cues => cues.filter(c => c.type === 'announce').map(c => c.text)

test('health mirrors the 101 point limit', () => {
  assert.equal(healthOf(0), 1)
  assert.equal(healthOf(-20), 1)
  assert.ok(healthOf(101) > 0 && !isOut(101))
  assert.equal(healthOf(102), 0)
  assert.ok(isOut(102))
})

test('a game opens by presenting everyone, a round does not', () => {
  const opening = show(snap('draw', 'ana', [9, 9]))
  assert.equal(opening[0].type, 'intro')
  assert.deepEqual(texts(opening), ['RONDA 1', '¡A LAS CARTAS!', '¡TU TURNO!'])
  const later = show(snap('round_end', 'ana', [0, 4]), snap('draw', 'beto', [9, 9], {round: 2}))
  assert.ok(!later.some(c => c.type === 'intro'))
  assert.deepEqual(texts(later), ['RONDA 2', '¡A LAS CARTAS!'])
})

test('piernas kick, escaleras rise, and plays in one turn add up to a combo', () => {
  const drew = snap('meld', 'ana', [10, 9])
  const one = snap('meld', 'ana', [7, 9], {melds: [meld('pierna')]})
  const two = snap('meld', 'ana', [4, 9], {melds: [meld('pierna'), meld('escalera')]})
  const three = snap('meld', 'ana', [3, 9], {melds: [meld('pierna', 4), meld('escalera')]})
  const pose = cues => cues.find(c => c.type === 'move').pose
  const combo = cues => cues.find(c => c.type === 'combo')?.count
  assert.deepEqual([pose(show(drew, one)), combo(show(drew, one))], ['kick', undefined])
  assert.deepEqual([pose(show(drew, one, two)), combo(show(drew, one, two))], ['rise', 2])
  assert.deepEqual([pose(show(drew, one, two, three)), combo(show(drew, one, two, three))], ['punch', 3])
})

test('plays by others say whose they are', () => {
  const cues = show(snap('meld', 'beto', [9, 10]), snap('meld', 'beto', [9, 7], {melds: [meld('pierna')]}))
  assert.deepEqual(texts(cues), ['¡PIERNA DE BETO!'])
})

test('a combo ends with the turn', () => {
  const mine = snap('meld', 'ana', [7, 9], {melds: [meld('pierna')]})
  const his = snap('meld', 'beto', [6, 10], {melds: [meld('pierna')], stock_count: 39})
  const cues = show(snap('meld', 'ana', [10, 9]), mine, snap('draw', 'beto', [6, 9], {melds: [meld('pierna')]}), his,
    snap('meld', 'beto', [6, 7], {melds: [meld('pierna'), meld('pierna')], stock_count: 39}))
  assert.ok(!cues.some(c => c.type === 'combo'))
})

test('a rival who is about to go out raises the alarm once', () => {
  const cues = show(snap('meld', 'beto', [9, 3]), snap('draw', 'ana', [9, 2]))
  assert.ok(texts(cues).includes('¡OJO! BETO: 2'))
})

const result = (id, round_score, total_score, extra) => ({player_id: id, round_score, total_score, ...extra})

test('the end of a round hurts the losers', () => {
  const cues = show(snap('meld', 'ana', [1, 5]), snap('round_end', 'ana', [0, 5], {
    round_reveal: [result('ana', -10, -10, {is_winner: true, went_out_in_one_play: true}), result('beto', 38, 60)]
  }))
  assert.deepEqual(texts(cues), ['¡CORTÓ ANA!', '¡DE MANO! −10'])
  assert.deepEqual(cues.filter(c => c.type === 'hurt').map(c => [c.player, c.points]), [['beto', 38]])
  assert.ok(!cues.some(c => c.type === 'ko'))
})

test('going over the limit is a K.O. and the lowest total wins', () => {
  const cues = show(snap('meld', 'beto', [5, 1]), snap('game_over', 'beto', [5, 0], {
    winner_id: 'beto', round_reveal: [result('ana', 40, 130), result('beto', 0, 20, {is_winner: true})]
  }))
  assert.deepEqual(texts(cues), ['¡CORTÓ BETO!', 'K.O.', 'GANA BETO'])
  assert.ok(cues.some(c => c.type === 'ko' && c.player === 'ana'))
  assert.equal(cues.findLast(c => c.type === 'sound').name, 'lose')
})

test('whoever watches hears every play with its author and celebrates the winner', () => {
  const outside = s => ({...s, players: s.players.map(p => ({...p, is_self: false}))})
  const drew = outside(snap('meld', 'ana', [10, 9]))
  assert.ok(texts(show(drew, outside(snap('meld', 'ana', [7, 9], {melds: [meld('pierna')]})))).includes('¡PIERNA DE ANA!'))
  const reveal = [{player_id: 'ana', is_winner: true, round_score: 0, total_score: 0}, {player_id: 'beto', round_score: 40, total_score: 120}]
  const end = show(drew, outside(snap('game_over', 'ana', [0, 4], {round_reveal: reveal, winner_id: 'ana'})))
  assert.ok(end.some(c => c.type === 'sound' && c.name === 'win'))
  assert.ok(!end.some(c => c.type === 'sound' && c.name === 'lose'))
})
