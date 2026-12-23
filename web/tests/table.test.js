import test from 'node:test'
import assert from 'node:assert/strict'
import {Hand, meldTypeOf} from '../src/table/hand.js'
import {changesBetween} from '../src/table/changes.js'
import {layout, viewport} from '../src/table/layout.js'

const card = (rank, suit) => ({rank, suit, joker_index: 0})
const joker = {rank: 0, suit: 4, joker_index: 1}
const show = hand => hand.entries.map(e => `${e.card.rank}/${e.card.suit}@${e.index}`).join(' ')

test('the hand keeps its own order and follows server positions', () => {
  const hand = new Hand()
  hand.sync([card(5, 0), card(9, 1), card(2, 2)])
  hand.move(hand.entries[2].uid, 0)
  assert.equal(show(hand), '2/2@2 5/0@0 9/1@1')

  // The server moved the 5 to the end and dealt a king.
  const added = hand.sync([card(9, 1), card(2, 2), card(5, 0), card(13, 3)])
  assert.equal(show(hand), '2/2@1 5/0@2 9/1@0 13/3@3')
  assert.deepEqual(added.map(e => e.card.rank), [13])
})

test('identical cards from both decks keep separate positions', () => {
  const hand = new Hand()
  hand.sync([card(7, 1), card(7, 1), card(3, 0)])
  assert.deepEqual(hand.entries.map(e => e.index), [0, 1, 2])
  hand.sync([card(3, 0), card(7, 1)])
  assert.equal(show(hand), '7/1@1 3/0@0')
})

test('sorting sticks for new cards until a card is moved by hand', () => {
  const hand = new Hand()
  hand.sync([card(9, 1), joker, card(2, 1), card(5, 0)])
  hand.sort('suit')
  assert.equal(show(hand), '5/0@3 2/1@2 9/1@0 0/4@1')
  hand.sort('rank')
  hand.sync([card(9, 1), joker, card(2, 1), card(5, 0), card(3, 3)])
  assert.deepEqual(hand.entries.map(e => e.card.rank), [2, 3, 5, 9, 0])
  hand.move(hand.entries[0].uid, 4)
  assert.equal(hand.sorting, null)
})

test('meld type follows the ranks chosen', () => {
  assert.equal(meldTypeOf([card(7, 0), card(7, 1), card(7, 2)]), 'pierna')
  assert.equal(meldTypeOf([card(5, 0), joker, card(7, 0)]), 'escalera')
})

const players = (active, counts) => counts.map((card_count, i) => ({id: `p${i + 1}`, card_count, is_self: i === 0, is_active: `p${i + 1}` === active}))
const snap = (phase, active, counts, extra = {}) => ({phase, round: 1, active_id: active, players: players(active, counts), stock_count: 50, melds: [], ...extra})
const kinds = list => list.map(c => c.kind + (c.from ? `:${c.from}` : ''))
const meld = n => ({cards: Array(n).fill(card(7, 0))})

test('changes: a whole turn, step by step', () => {
  const start = snap('draw', 'p1', [9, 9])
  assert.deepEqual(changesBetween(null, start), [{kind: 'deal'}, {kind: 'turn', player: 'p1', mine: true}])
  const drew = snap('meld', 'p1', [10, 9], {stock_count: 49})
  assert.deepEqual(kinds(changesBetween(start, drew)), ['draw:stock'])
  assert.deepEqual(kinds(changesBetween(start, snap('meld', 'p1', [10, 9]))), ['draw:discard'])
  const down = snap('meld', 'p1', [7, 9], {stock_count: 49, melds: [meld(3)]})
  assert.deepEqual(changesBetween(drew, down), [{kind: 'meld', player: 'p1', meld: 0}])
  const added = snap('meld', 'p1', [6, 9], {stock_count: 49, melds: [meld(4)]})
  assert.deepEqual(changesBetween(down, added), [{kind: 'layoff', player: 'p1', meld: 0}])
  const next = snap('draw', 'p2', [5, 9], {stock_count: 49, melds: [meld(4)]})
  assert.deepEqual(changesBetween(added, next), [{kind: 'discard', player: 'p1'}, {kind: 'turn', player: 'p2', mine: false}])
})

test('changes: automatic turns, going out, new rounds and quiet updates', () => {
  const before = snap('draw', 'p2', [9, 9])
  assert.deepEqual(kinds(changesBetween(before, snap('draw', 'p1', [9, 9], {stock_count: 49}))), ['draw:stock', 'discard', 'turn'])
  const last = snap('meld', 'p1', [3, 9])
  assert.deepEqual(kinds(changesBetween(last, snap('round_end', 'p1', [0, 9], {melds: [meld(3)]}))), ['meld', 'round_end'])
  assert.deepEqual(kinds(changesBetween(snap('meld', 'p1', [1, 9]), snap('game_over', 'p1', [0, 9]))), ['discard', 'game_over'])
  assert.deepEqual(kinds(changesBetween(snap('round_end', 'p1', [0, 9]), snap('draw', 'p2', [9, 9], {round: 2}))), ['deal', 'turn'])
  assert.deepEqual(changesBetween(before, before), [])
})

test('layout: nothing overlaps or leaves the screen, on any device', () => {
  const screens = {desktop: [1440, 900], laptop: [1280, 720], wide: [2560, 1080], phone: [390, 844], small: [360, 640], sideways: [844, 390], tablet: [820, 1180]}
  const overlap = (a, b) => a.x < b.x + b.w - 0.01 && b.x < a.x + a.w - 0.01 && a.y < b.y + b.h - 0.01 && b.y < a.y + a.h - 0.01
  for (const [name, [cw, ch]] of Object.entries(screens))
    for (const players of [2, 3, 4, 5, 6])
      for (const melds of [[], [3, 3, 4], Array(9).fill(5), [13, 8, 8, 3, 3, 3, 3, 3, 3, 3]]) {
        const v = viewport(cw, ch)
        const view = {...v, top: 48 / v.scale, bottom: 60 / v.scale}
        const l = layout(view, {players, hand: 10, melds})
        const where = `${name}, ${players} players, ${melds.length} melds`
        const groups = {bars: l.stands.map(s => s.bar), piles: [l.stock, l.discard], melds: l.melds, hand: l.hand}
        for (const [kind, boxes] of Object.entries(groups))
          for (const b of boxes) {
            assert.ok(b.x >= -0.01 && b.x + b.w <= v.w + 0.01, `${kind} leaves the sides: ${where}`)
            assert.ok(b.y >= view.top && b.y + b.h <= v.h - view.bottom + 0.01, `${kind} leaves top or bottom: ${where}`)
          }
        if (melds.length < 4) assert.ok(l.melds.every(m => m.card >= 44), `melds too small to read: ${where}`)
        // Bodies fill the middle of their frame; that part must stay clear.
        groups.figures = l.stands.map(({figure: f}) => ({x: f.x + f.w * 0.28, y: f.y + f.h * 0.1, w: f.w * 0.44, h: f.h * 0.84}))
        for (const {figure} of l.stands) assert.ok(figure.y >= view.top + 18, `no room above the heads: ${where}`)
        assert.equal(l.stands.length, players)
        const entries = Object.entries(groups)
        entries.forEach(([kindA, a], i) => entries.slice(i + 1).forEach(([kindB, b]) =>
          assert.ok(!a.some(p => b.some(q => overlap(p, q))), `${kindA} overlap ${kindB}: ${where}`)))
      }
})

test('layout: a crowded table keeps every meld readable', () => {
  const screens = {desktop: [1440, 900, 50], laptop: [1280, 720, 50], phone: [390, 844, 30], tablet: [820, 1180, 50], sideways: [844, 390, 28]}
  for (const [name, [cw, ch, least]] of Object.entries(screens))
    for (const [players, melds] of [[3, 9], [4, 12], [6, 18]]) {
      const v = viewport(cw, ch)
      const l = layout({...v, top: 40 / v.scale, bottom: 58 / v.scale}, {players, hand: 9, melds: Array(melds).fill(4)})
      const px = l.melds[0].card * v.scale
      assert.ok(px >= least, `${name}, ${players} players, ${melds} melds: cards ${Math.round(px)}px wide, at least ${least} wanted`)
      assert.ok(l.melds.every(m => m.h >= m.card * 0.8), `the rank and suit must show: ${name}`)
    }
})

test('layout: the characters keep their size while the table has room', () => {
  const v = viewport(1280, 720)
  const at = melds => layout({...v, top: 40, bottom: 58}, {players: 4, hand: 9, melds: Array(melds).fill(4)}).stands[0].figure.h
  assert.equal(at(3), at(0))
  assert.ok(at(18) < at(0))
})
