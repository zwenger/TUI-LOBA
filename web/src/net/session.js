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

/**
 * Creates a room and plays in it.
 * on: {event(type, payload), closed()}
 */
export function hostRoom({code, name, avatar, connect, createRoom, on}) {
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

  // The first player to join owns the room, so take the seat before letting
  // anyone else in.
  room.open(ME)
  room.receive(ME, JSON.stringify({type: 'join', name, avatar}))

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
 * Joins someone else's room.
 * on: {event(type, payload), closed(), found(), lost(), missing(reason)}
 */
export function joinRoom({code, name, avatar, connect, on, findHostMs = FIND_HOST_MS}) {
  let host = null // set once: nobody else can take over the room later
  let online = false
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
      if (message?.k === 'host' && (host === null || host === peer)) {
        clearTimeout(timer)
        host = peer
        online = true
        on.found()
        transport.send(host, {k: 'open'})
        send({type: 'join', name, avatar})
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
      online = false
      return transport.leave()
    }
  }
}

function dispatch(on, line) {
  const {type, payload} = JSON.parse(line)
  on.event(type, payload)
}
