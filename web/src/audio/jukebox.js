// Plays the music and effects, and remembers what the player muted.

import {SONGS, compile} from './songs.js'
import {Synth} from './synth.js'

const AHEAD = 0.25 // seconds scheduled in advance, so a busy page never stutters
const STORE = 'loba.audio'

export class Jukebox {
  constructor() {
    this.settings = {music: true, effects: true, ...load()}
    this.songs = Object.fromEntries(Object.entries(SONGS).map(([name, song]) => [name, compile(song)]))
    this.current = null
  }

  /** Browsers only allow sound after a tap or key; call this from one. */
  unlock() {
    if (!this.synth) {
      const Context = globalThis.AudioContext ?? globalThis.webkitAudioContext
      if (!Context) return
      this.synth = new Synth(new Context())
      setInterval(() => this.schedule(), 60)
    }
    if (this.synth.ctx.state !== 'running') this.synth.ctx.resume()
  }

  /** Switches songs; the new one starts from the top. */
  song(name) {
    if (this.current?.name === name) return
    this.current = {name, step: 0, at: 0}
  }

  schedule() {
    const {ctx} = this.synth
    if (!this.current || !this.settings.music || document.hidden || ctx.state !== 'running') return
    const {bpm, steps, events} = this.songs[this.current.name]
    const length = 60 / bpm / 4
    if (this.current.at < ctx.currentTime) this.current.at = ctx.currentTime + 0.05
    while (this.current.at < ctx.currentTime + AHEAD) {
      for (const event of events[this.current.step]) this.synth.play(event, this.current.at, length)
      this.current.at += length
      this.current.step = (this.current.step + 1) % steps
    }
  }

  effect(name) {
    if (this.synth && this.settings.effects) this.synth.effect(name)
  }

  toggle(kind) {
    this.settings[kind] = !this.settings[kind]
    if (this.synth && kind === 'music') this.synth.music.gain.setTargetAtTime(this.settings.music ? 0.5 : 0, this.synth.ctx.currentTime, 0.05)
    try {
      localStorage.setItem(STORE, JSON.stringify(this.settings))
    } catch {} // private browsing: the choice lasts until the tab closes
    return this.settings[kind]
  }
}

function load() {
  try {
    return JSON.parse(localStorage.getItem(STORE)) ?? {}
  } catch {
    return {}
  }
}
