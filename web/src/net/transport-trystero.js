// Transport over WebRTC. Public relays introduce the browsers to each other;
// after that, messages travel directly between them.
//
// Every transport resolves to the same shape:
//   {send(peer, message), leave()}
// and reports through handlers, never before connect() returns:
//   {peerJoined(peer), peerLeft(peer), message(peer, message), failed(reason)}
// where reason is 'blocked' (a network refuses the direct connection) or
// 'relays' (no relay answered).

import {joinRoom} from '../../vendor/trystero.js'

const APP_ID = 'loba-retro-web/v1'

export function connect(code, handlers) {
  const room = joinRoom(
    // The code doubles as password, so relays only see encrypted introductions.
    {appId: APP_ID, password: code, identity: 'none', relayConfig: {warnOnRelayFailure: false}},
    code
  )
  const wire = room.makeAction('loba')
  wire.onMessage((data, {peerId}) => handlers.message(peerId, data))
  room.onPeerJoin(({peerId}) => handlers.peerJoined(peerId))
  room.onPeerLeave(({peerId}) => handlers.peerLeft(peerId))
  room.onError(error => {
    console.warn('[loba] room error:', error.code ?? error)
    if (error.code === 'peer-connect-failed') handlers.failed('blocked')
    if (error.code === 'relay-failed') handlers.failed('relays')
  })
  return {
    send: (peer, message) =>
      wire.send(message, {target: peer}).catch(error => console.warn('[loba] send failed:', error)),
    leave: () => room.leave()
  }
}
