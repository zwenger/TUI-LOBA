// The instruments. Every sound is made of oscillators and noise, live.

const hz = note => 440 * 2 ** ((note - 69) / 12)

export class Synth {
  constructor(ctx) {
    this.ctx = ctx
    this.out = ctx.createGain() // the busiest song would touch the ceiling
    this.out.gain.value = 0.88
    this.out.connect(ctx.destination)
    this.volumes = {}
    this.music = this.bus('music', 0.5)
    this.effects = this.bus('effects', 0.7)

    // A dotted echo gives the lead and arpeggio their space.
    this.echo = ctx.createDelay(1)
    this.echo.delayTime.value = 0.34
    const feedback = ctx.createGain()
    feedback.gain.value = 0.36
    const soften = ctx.createBiquadFilter()
    soften.type = 'lowpass'
    soften.frequency.value = 2600
    this.echo.connect(soften).connect(feedback).connect(this.echo)
    soften.connect(this.music)

    const length = ctx.sampleRate
    this.noise = ctx.createBuffer(1, length, ctx.sampleRate)
    const data = this.noise.getChannelData(0)
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1
  }

  /** Instruments enter a bus at `level`; the player's volume comes after its compressor, which would undo it. */
  bus(kind, level) {
    const gain = this.ctx.createGain()
    gain.gain.value = level
    const even = this.ctx.createDynamicsCompressor()
    even.threshold.value = -14
    even.ratio.value = 5
    this.volumes[kind] = this.ctx.createGain()
    gain.connect(even).connect(this.volumes[kind]).connect(this.out)
    return gain
  }

  /** kind: 'music' or 'effects'; level: from 0 to 1. */
  volume(kind, level) {
    this.volumes[kind].gain.setTargetAtTime(level, this.ctx.currentTime, 0.03)
  }

  /** A gain that rises, holds and falls: the shape of every note. */
  shape(at, {attack = 0.005, hold = 0, release = 0.1, level = 0.2}, out) {
    const gain = this.ctx.createGain()
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.linearRampToValueAtTime(level, at + attack)
    gain.gain.setValueAtTime(level, at + attack + hold)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + attack + hold + release)
    gain.connect(out)
    return {gain, end: at + attack + hold + release + 0.02}
  }

  osc(type, frequency, at, end, out, detune = 0) {
    const osc = this.ctx.createOscillator()
    osc.type = type
    osc.frequency.setValueAtTime(frequency, at)
    osc.detune.value = detune
    osc.connect(out)
    osc.start(at)
    osc.stop(end)
    return osc
  }

  filter(type, frequency, out, q = 1) {
    const filter = this.ctx.createBiquadFilter()
    filter.type = type
    filter.frequency.value = frequency
    filter.Q.value = q
    filter.connect(out)
    return filter
  }

  hiss(at, envelope, type, frequency, out) {
    const {gain, end} = this.shape(at, envelope, out)
    const source = this.ctx.createBufferSource()
    source.buffer = this.noise
    source.loop = true
    source.connect(this.filter(type, frequency, gain))
    source.start(at, Math.random() * 0.5)
    source.stop(end)
  }

  /** Plays one event of a compiled song. `step` is the length of a step in seconds. */
  play(event, at, step) {
    const out = this.music
    const seconds = event.length * step
    switch (event.voice) {
      case 'bass': {
        const {gain, end} = this.shape(at, {hold: seconds * 0.5, release: 0.09, level: 0.3}, out)
        const low = this.filter('lowpass', 200, gain, 7)
        low.frequency.setValueAtTime(event.accent ? 1500 : 950, at)
        low.frequency.exponentialRampToValueAtTime(170, at + 0.16)
        this.osc('sawtooth', hz(event.note), at, end, low)
        this.osc('square', hz(event.note), at, end, low, -8)
        break
      }
      case 'pad': {
        const {gain, end} = this.shape(at, {attack: 0.35, hold: seconds - 0.45, release: 0.5, level: 0.05}, out)
        const low = this.filter('lowpass', 1150, gain)
        for (const note of event.notes) for (const detune of [-11, 10]) this.osc('sawtooth', hz(note), at, end, low, detune)
        break
      }
      case 'arp': {
        const {gain, end} = this.shape(at, {release: 0.16, level: 0.055}, out)
        gain.connect(this.echo)
        this.osc('square', hz(event.note), at, end, this.filter('lowpass', 3200, gain))
        break
      }
      case 'lead': {
        const {gain, end} = this.shape(at, {attack: 0.02, hold: seconds * 0.72, release: 0.2, level: 0.1}, out)
        gain.connect(this.echo)
        const low = this.filter('lowpass', 3000, gain, 2)
        const voices = [this.osc('sawtooth', hz(event.note), at, end, low, 6), this.osc('square', hz(event.note), at, end, low, -6)]
        if (seconds > 0.4) {
          // Vibrato arrives late, like a player leaning on the key.
          const depth = this.ctx.createGain()
          depth.gain.setValueAtTime(0, at + 0.22)
          depth.gain.linearRampToValueAtTime(14, at + 0.45)
          for (const v of voices) depth.connect(v.detune)
          this.osc('sine', 5.4, at, end, depth)
        }
        break
      }
      case 'kick': this.thump(at, 150, 42, 0.26, event.accent ? 0.85 : 0.65, out); break
      case 'tom': this.thump(at, hz(event.note) * 1.5, hz(event.note) * 0.8, 0.22, 0.4, out); break
      case 'snare':
        this.thump(at, 230, 150, 0.1, 0.25, out)
        // The gated reverb of the decade: loud, flat, and cut short.
        this.hiss(at, {hold: event.accent ? 0.15 : 0.06, release: 0.05, level: event.accent ? 0.3 : 0.16}, 'bandpass', 1900, out)
        break
      case 'hat': this.hiss(at, {release: 0.045, level: 0.09}, 'highpass', 8000, out)
    }
  }

  thump(at, from, to, seconds, level, out) {
    const {gain, end} = this.shape(at, {attack: 0.002, release: seconds, level}, out)
    this.osc('sine', from, at, end, gain).frequency.exponentialRampToValueAtTime(to, at + seconds * 0.6)
  }

  blip(note, at, seconds, {type = 'square', level = 0.12, slide = 0} = {}) {
    const {gain, end} = this.shape(at, {hold: seconds * 0.4, release: seconds * 0.6, level}, this.effects)
    const osc = this.osc(type, hz(note), at, end, this.filter('lowpass', 5000, gain))
    if (slide) osc.frequency.exponentialRampToValueAtTime(hz(note + slide), at + seconds)
  }

  /** Plays a named sound effect. */
  effect(name, at = this.ctx.currentTime) {
    const tune = (notes, gap, seconds, options) => notes.forEach((n, i) => this.blip(n, at + i * gap, seconds, options))
    const flick = (frequency, level = 0.3) => this.hiss(at, {attack: 0.012, release: 0.07, level}, 'bandpass', frequency, this.effects)
    const swing = after => this.hiss(at + after, {attack: 0.03, release: 0.05, level: 0.25}, 'bandpass', 3400, this.effects)
    const hit = (after, level) => {
      this.thump(at + after, 210, 48, 0.16, level, this.effects)
      this.hiss(at + after, {attack: 0.001, hold: 0.03, release: 0.05, level: level * 0.6}, 'lowpass', 2400, this.effects)
    }
    const EFFECTS = {
      select: () => this.blip(76, at, 0.05, {level: 0.07}),
      button: () => tune([69, 76], 0.05, 0.07, {level: 0.08}),
      draw: () => { flick(2600); this.blip(64, at + 0.03, 0.08, {type: 'triangle', slide: 7}) },
      discard: () => { flick(1300, 0.4); this.thump(at + 0.05, 160, 70, 0.09, 0.4, this.effects) },
      deal: () => { for (let i = 0; i < 9; i++) this.hiss(at + 0.25 + i * 0.07, {attack: 0.01, release: 0.05, level: 0.22}, 'bandpass', 2000 + i * 120, this.effects) },
      punch: () => { swing(0); hit(0.05, 0.6) },
      kick: () => { swing(0); hit(0.05, 0.85); this.blip(81, at + 0.09, 0.16, {slide: -12, level: 0.09}) },
      rise: () => { swing(0); this.blip(57, at, 0.3, {type: 'sawtooth', slide: 24, level: 0.13}); hit(0.06, 0.7); hit(0.17, 0.8) },
      super: () => { this.blip(45, at, 0.5, {type: 'sawtooth', slide: 36, level: 0.16}); for (let i = 0; i < 5; i++) hit(0.12 + i * 0.09, 0.7) },
      combo: () => tune([76, 81, 88], 0.05, 0.1, {level: 0.09}),
      intro: () => { hit(0, 1); tune([40, 47, 52, 59, 64], 0.09, 0.5, {type: 'sawtooth', level: 0.1}); hit(0.5, 1) },
      go: () => { hit(0, 1); tune([64, 64, 71], 0.08, 0.24, {type: 'sawtooth', level: 0.13}) },
      ko: () => { hit(0, 1); hit(0.14, 1); this.blip(69, at + 0.1, 1.1, {type: 'sawtooth', slide: -36, level: 0.17}); this.hiss(at, {hold: 0.4, release: 0.6, level: 0.3}, 'lowpass', 900, this.effects) },
      turn: () => tune([76, 83, 88], 0.09, 0.2, {type: 'triangle', level: 0.25}),
      error: () => tune([50, 45], 0.1, 0.14, {type: 'sawtooth', level: 0.12}),
      join: () => tune([64, 71, 76], 0.07, 0.12),
      message: () => tune([88, 84], 0.06, 0.07, {type: 'triangle', level: 0.14}),
      win: () => tune([69, 73, 76, 81, 76, 81, 85, 88], 0.11, 0.26, {level: 0.13}),
      lose: () => tune([69, 68, 65, 62, 57], 0.16, 0.3, {type: 'triangle', level: 0.22}),
      round: () => tune([72, 76, 79, 84], 0.12, 0.24)
    }
    EFFECTS[name]()
  }
}
