// Plays the music and effects, and remembers the volumes the player chose.

import {SONGS, compile} from './songs.js'
import {Synth} from './synth.js'

const AHEAD = 0.25 // seconds scheduled in advance, so a busy page never stutters
const STORE = 'loba.audio'
const USUAL = {music: 0.15, effects: 0.7} // out of 1, the loudest

export class Jukebox {
  constructor() {
    this.levels = load()
    this.songs = Object.fromEntries(Object.entries(SONGS).map(([name, song]) => [name, compile(song)]))
    this.current = null
  }

  /** Browsers only allow sound after a tap or key; call this from one. */
  unlock() {
    if (!this.synth) {
      const Context = globalThis.AudioContext ?? globalThis.webkitAudioContext
      if (!Context) return
      this.synth = new Synth(new Context())
      for (const [kind, level] of Object.entries(this.levels)) this.synth.volume(kind, level)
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
    if (!this.current || !this.levels.music || document.hidden || ctx.state !== 'running') return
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
    if (this.synth && this.levels.effects) this.synth.effect(name)
  }

  /** kind: 'music' or 'effects'; level: from 0 (silent) to 1. */
  volume(kind, level) {
    this.levels[kind] = level
    this.synth?.volume(kind, level)
    try {
      localStorage.setItem(STORE, JSON.stringify(this.levels))
    } catch {} // private browsing: the choice lasts until the tab closes
  }
}

function load() {
  let saved
  try {
    saved = JSON.parse(localStorage.getItem(STORE))
  } catch {}
  // Earlier versions saved only whether each one was on.
  const level = kind => {
    const value = saved?.[kind]
    return value === false ? 0 : Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : USUAL[kind]
  }
  return {music: level('music'), effects: level('effects')}
}
