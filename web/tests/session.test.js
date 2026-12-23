import test from 'node:test'
import assert from 'node:assert/strict'
import {connect} from '../src/net/transport-local.js'
import {newCode} from '../src/net/code.js'
import {Player} from './helpers.js'

const players = (...names) => lobby => names.every(n => lobby.players.includes(n)) && lobby.players.length === names.length

async function table(t, ...names) {
  const code = newCode()
  const [host, ...guests] = names.map(n => new Player(n))
  t.after(() => [host, ...guests].forEach(p => p.session?.leave()))
  await host.host(code)
  for (const guest of guests) {
    guest.join(code)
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

test('nobody can take over a room that already has a host', async t => {
  const {code, host, guests: [beto]} = await table(t, 'ana', 'beto')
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
