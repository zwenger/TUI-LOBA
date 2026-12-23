// Transport between tabs of the same browser. It needs no network, which makes
// it handy for development and tests: open the game with ?net=local.

export function connect(code, handlers, Channel = BroadcastChannel) {
  const id = crypto.randomUUID()
  const channel = new Channel(`loba-${code}`)
  const peers = new Set()
  const post = (to, kind, data) => channel.postMessage({from: id, to, kind, data})

  const meet = peer => {
    if (peers.has(peer)) return
    peers.add(peer)
    handlers.peerJoined(peer)
  }

  channel.onmessage = ({data: {from, to, kind, data}}) => {
    if (to && to !== id) return
    if (kind === 'hello') {
      post(from, 'welcome')
      meet(from)
    } else if (kind === 'welcome') {
      meet(from)
    } else if (kind === 'bye') {
      if (peers.delete(from)) handlers.peerLeft(from)
    } else {
      handlers.message(from, data)
    }
  }

  let left = false
  const leave = () => {
    if (left) return
    left = true
    post(null, 'bye')
    channel.close()
  }
  globalThis.addEventListener?.('pagehide', leave, {once: true})
  post(null, 'hello')

  return {send: (peer, message) => left || post(peer, 'message', message), leave}
}
