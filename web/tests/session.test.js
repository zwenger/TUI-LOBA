import test from 'node:test'
import assert from 'node:assert/strict'
import {connect} from '../src/net/transport-local.js'
import {newCode} from '../src/net/code.js'
import {joinRoom} from '../src/net/session.js'
import {Player} from './helpers.js'

const players = (...names) => lobby => names.every(n => lobby.players.includes(n)) && lobby.players.length === names.length

async function table(t, ...names) {
  const code = newCode()
  const [host, ...guests] = names.map(n => new Player(n))
  t.after(() => [host, ...guests].forEach(p => p.session?.leave()))
  await host.host(code)
  for (const guest of guests) {
    guest.join(code, {settleMs: 0})
    await guest.until('lobby')
  }
  return {code, host, guests}
}

test('players join a room by code and the host starts the game', async t => {
  const {host, guests: [beto, caro]} = await table(t, 'ana', 'beto', 'caro')
  const lobby = await host.until('lobby', players('ana', 'beto', 'caro'))
  assert.equal(lobby.host_id, 'p1')

  host.session.send({type: 'start'})
  for (const player of [host, beto, caro]) {
    const state = await player.until('state')
    assert.equal(state.hand.length, 9)
    assert.equal(state.players.find(p => p.is_self).name, player.name)
  }
})

test('rooms with different codes do not mix', async t => {
  await table(t, 'ana')
  const lost = new Player('beto').join(newCode(), {findHostMs: 50})
  t.after(() => lost.session.leave())
  assert.equal(await lost.until('missing'), 'not-found')
})

test('a repeated name is refused and the room stays open', async t => {
  const {code, host} = await table(t, 'ana')
  const twin = new Player('Ana').join(code)
  t.after(() => twin.session.leave())
  assert.match((await twin.until('error')).message, /ya está en uso/)
  await twin.until('closed')

  const beto = new Player('beto').join(code)
  t.after(() => beto.session.leave())
  await host.until('lobby', players('ana', 'beto'))
})

test('a player who drops out can take their seat back', async t => {
  const {code, host, guests: [beto]} = await table(t, 'ana', 'beto')
  host.session.send({type: 'start'})
  const {hand} = await beto.until('state')
  beto.session.leave()
  await host.until('state', s => !s.players[1].connected)

  const again = new Player('beto').join(code)
  t.after(() => again.session.leave())
  const {seats} = await again.until('seats')
  assert.deepEqual(seats.map(s => s.name), ['beto'])
  again.session.send({type: 'claim_seat', seat_id: seats[0].id})
  assert.equal((await again.until('state')).hand.length, hand.length)
})

test('guests learn that the host left', async t => {
  const {host, guests: [beto]} = await table(t, 'ana', 'beto')
  host.session.leave()
  await beto.until('lost')
})

test('nobody can take a settled guest away from the host', async t => {
  const {code, host, guests: [beto]} = await table(t, 'ana', 'beto')
  await new Promise(resolve => setTimeout(resolve, 50)) // let beto settle
  const intruder = connect(code, {
    peerJoined(peer) {
      intruder.send(peer, {k: 'host'})
      intruder.send(peer, {k: 'line', line: '{"type":"message","payload":{"text":"fake"}}'})
      intruder.send(peer, {k: 'shut'})
    },
    peerLeft() {},
    message() {}
  })
  t.after(() => intruder.leave())
  await new Promise(resolve => setTimeout(resolve, 100))

  host.session.send({type: 'chat', text: 'hola'})
  assert.equal((await beto.until('message')).text, '[ana] hola')
  assert.ok(!beto.log.some(e => e.type === 'closed'))
})

/** A guest whose network is played by the test: say(peer, message) delivers to it. */
function scripted(t, options) {
  const guest = new Player('beto')
  const sent = []
  let handlers
  const connect = (code, given) => {
    handlers = given
    return {send: (peer, message) => sent.push({peer, ...message}), leave() {}}
  }
  guest.session = joinRoom({code: 'K7Q2M', name: 'beto', connect, on: guest.on, ...options})
  t.after(() => guest.session.leave())
  return {guest, sent, say: (peer, message) => handlers.message(peer, message)}
}
const line = text => ({k: 'line', line: JSON.stringify({type: 'message', payload: {text}})})

test('a newcomer who finds two hosts trusts neither', async t => {
  const {guest, sent, say} = scripted(t)
  say('impostor', {k: 'host'})
  say('host', {k: 'host'})
  assert.equal(await guest.until('missing'), 'two-hosts')

  const before = sent.length
  guest.session.send({type: 'chat', text: 'secreto'})
  for (const peer of ['impostor', 'host']) say(peer, line('fake'))
  assert.equal(sent.length, before)
  assert.ok(!guest.log.some(e => e.type === 'message'))
})

test('a guest who is already settled ignores a second host', async t => {
  const {guest, say} = scripted(t, {settleMs: 5})
  say('host', {k: 'host'})
  await new Promise(resolve => setTimeout(resolve, 30))
  say('impostor', {k: 'host'})
  say('impostor', line('fake'))
  say('host', {k: 'host'}) // the real one may greet again after a reconnection
  say('host', line('hola'))
  assert.equal((await guest.until('message')).text, 'hola')
  assert.ok(!guest.log.some(e => e.type === 'missing'))
})

test('malformed messages do not break the room', async t => {
  const {code, host, guests: [beto]} = await table(t, 'ana', 'beto')
  const noisy = connect(code, {
    peerJoined(peer) {
      for (const junk of [null, 7, {k: 'line'}, {k: 'line', line: 'x'}, {k: 'open'}, {k: 'line', line: '{"type":'}]) noisy.send(peer, junk)
    },
    peerLeft() {},
    message() {}
  })
  t.after(() => noisy.leave())
  await new Promise(resolve => setTimeout(resolve, 100))
  host.session.send({type: 'chat', text: 'sigo'})
  assert.equal((await beto.until('message')).text, '[ana] sigo')
})

test('a computer opens the room to watch, starts the game and never sees a hand', async t => {
  const code = newCode()
  const tv = new Player('tv'), ana = new Player('ana'), beto = new Player('beto')
  t.after(() => [tv, ana, beto].forEach(p => p.session?.leave()))
  await tv.host(code, {name: undefined, spectate: true})
  for (const p of [ana, beto]) {
    p.join(code, {settleMs: 0})
    await p.until('lobby')
  }
  await tv.until('lobby', players('ana', 'beto'))
  tv.session.send({type: 'start'})
  assert.equal((await ana.until('state')).hand.length, 9)
  const seen = await tv.until('state')
  assert.ok(!seen.hand?.length)
  assert.deepEqual(seen.players.map(p => [p.name, p.card_count, p.is_self]), [['ana', 9, false], ['beto', 9, false]])
})

test('a spectator can join late and come back after losing the connection', async t => {
  const {code, host} = await table(t, 'ana', 'beto')
  host.session.send({type: 'start'})
  await host.until('state')
  for (const visit of [1, 2]) {
    const tv = new Player(`tv ${visit}`).join(code, {name: undefined, spectate: true, settleMs: 0})
    assert.equal((await tv.until('state')).players.length, 2)
    await tv.session.leave()
  }
})
