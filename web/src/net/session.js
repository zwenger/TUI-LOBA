// A session is a player's seat in a room. Hosting and joining look the same to
// the rest of the game: send(command) goes to the server, and event(type,
// payload) comes back. Only here does it matter whose browser runs the server.
//
// Peers exchange {k, line} messages:
//   host → guest   'host'  "I run this room"
//   guest → host   'open'  start (or restart) my connection
//   both ways      'line'  one line of the game protocol
//   host → guest   'shut'  the server ended your connection

const ME = 'me'
const FIND_HOST_MS = 30_000
const SETTLE_MS = 10_000

/**
 * Creates a room and plays in it, or only watches it when spectate is set.
 * on: {event(type, payload), closed()}
 */
export function hostRoom({code, name, avatar, spectate, connect, createRoom, on}) {
  let transport
  let closed = false

  const room = createRoom({
    send(peer, line) {
      if (closed) return
      if (peer === ME) dispatch(on, line)
      else transport.send(peer, {k: 'line', line})
    },
    closed(peer) {
      if (closed) return
      if (peer === ME) on.closed()
      else transport.send(peer, {k: 'shut'})
    }
  })

  // The first to join owns the room, so take the seat before letting
  // anyone else in.
  room.open(ME)
  room.receive(ME, JSON.stringify({type: 'join', name, avatar, spectate}))

  transport = connect(code, {
    peerJoined: peer => transport.send(peer, {k: 'host'}),
    peerLeft: peer => room.close(peer),
    message(peer, message) {
      if (message?.k === 'open') room.open(peer)
      else if (message?.k === 'line' && typeof message.line === 'string') room.receive(peer, message.line)
    },
    failed() {}
  })

  return {
    code,
    isHost: true,
    send: command => room.receive(ME, JSON.stringify(command)),
    leave() {
      closed = true
      return transport.leave()
    }
  }
}

/**
 * Joins someone else's room, to play or, when spectate is set, to watch.
 * on: {event(type, payload), closed(), found(), lost(), missing(reason)}
 *
 * Anyone who knows the code could claim to run the room. If two peers do so while
 * we are arriving, there is no telling which one is lying, so we join neither.
 * Once settled, later claims are ignored: they cannot throw us out.
 */
export function joinRoom({code, name, avatar, spectate, connect, on, findHostMs = FIND_HOST_MS, settleMs = SETTLE_MS}) {
  let host = null // set once: nobody else can take over the room later
  let online = false
  let settling // timer
  let settled = false
  let doubted = false // two peers claimed to be the host
  let reason = 'not-found'

  const timer = setTimeout(() => on.missing(reason), findHostMs)

  const transport = connect(code, {
    peerJoined() {},
    peerLeft(peer) {
      if (peer !== host || !online) return
      online = false
      on.lost()
    },
    message(peer, message) {
      if (doubted) return
      if (message?.k === 'host' && host !== null && host !== peer) {
        if (settled) return
        doubted = true
        online = false
        on.missing('two-hosts')
      } else if (message?.k === 'host') {
        clearTimeout(timer)
        if (host === null) settling = setTimeout(() => (settled = true), settleMs)
        host = peer
        online = true
        on.found()
        transport.send(host, {k: 'open'})
        send({type: 'join', name, avatar, spectate})
      } else if (peer !== host) {
        return
      } else if (message?.k === 'line') {
        dispatch(on, message.line)
      } else if (message?.k === 'shut') {
        on.closed()
      }
    },
    failed(why) {
      reason = why
    }
  })

  function send(command) {
    if (online) transport.send(host, {k: 'line', line: JSON.stringify(command)})
  }

  return {
    code,
    isHost: false,
    send,
    leave() {
      clearTimeout(timer)
      clearTimeout(settling)
      online = false
      return transport.leave()
    }
  }
}

function dispatch(on, line) {
  const {type, payload} = JSON.parse(line)
  on.event(type, payload)
}
