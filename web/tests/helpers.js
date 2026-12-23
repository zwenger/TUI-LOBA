// Shared test helpers: the real engine, and players that drive real sessions.
import {readFile} from 'node:fs/promises'
import {connect} from '../src/net/transport-local.js'
import {hostRoom, joinRoom} from '../src/net/session.js'

let createRoom
export async function engine() {
  if (createRoom) return createRoom
  await import('../wasm_exec.js')
  const go = new globalThis.Go()
  const {instance} = await WebAssembly.instantiate(
    await readFile(new URL('../loba.wasm', import.meta.url)),
    go.importObject
  )
  go.run(instance)
  return (createRoom = globalThis.lobaCreateRoom)
}

/** Records everything a session reports and lets tests wait for it. */
export class Player {
  constructor(name) {
    this.name = name
    this.log = []
    this.waiting = []
    const note = type => payload => this.record({type, payload})
    this.on = {
      event: (type, payload) => this.record({type, payload}),
      closed: note('closed'),
      found: note('found'),
      lost: note('lost'),
      missing: note('missing')
    }
  }

  record(entry) {
    this.log.push(entry)
    this.waiting = this.waiting.filter(w => !w(entry))
  }

  /** Resolves with the first matching payload, past (after `from`) or future. */
  until(type, test = () => true, from = 0) {
    const matches = e => e.type === type && test(e.payload)
    const past = this.log.slice(from).find(matches)
    if (past) return Promise.resolve(past.payload)
    return new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error(`${this.name}: no ${type}; got ${this.log.map(e => e.type)}`)),
        5000
      )
      this.waiting.push(entry => {
        if (!matches(entry)) return false
        clearTimeout(timer)
        resolve(entry.payload)
        return true
      })
    })
  }

  async host(code, options = {}) {
    this.session = hostRoom({...options, code, name: this.name, connect, createRoom: await engine(), on: this.on})
    await this.until('lobby')
    return this
  }

  join(code, options = {}) {
    this.session = joinRoom({code, name: this.name, connect, on: this.on, ...options})
    return this
  }

  /** Sends a command and resolves with the state or error it causes. */
  act(command) {
    const reply = new Promise(resolve =>
      this.waiting.push(({type, payload}) => {
        if (type !== 'state' && type !== 'error') return false
        resolve({type, payload})
        return true
      })
    )
    this.session.send(command)
    return reply
  }
}
