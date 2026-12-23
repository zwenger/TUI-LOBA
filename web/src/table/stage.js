// The show: every player's character on stage, their poses, the damage at the end
// of a round and the big arcade lettering. It plays the cues written by the
// Announcer and knows nothing about cards.

import {COLORS as C} from '../art/pixels.js'
import {FONT_NAME} from '../art/font.js'
import {FIGHTERS, fighterBust, fighterFor} from '../art/fighters.js'
import {drawPose} from '../art/images.js'

const IN = 0.09, HOLD = 0.34, OUT = 0.2
const STAYS = new Set(['win', 'ko'])
const INTRO = 2.7
const TONES = {
  fire: ['#fff6a8', '#ffb52e', '#ff2e5f'],
  ice: ['#ffffff', '#7df3ff', '#2f6bff'],
  gold: ['#ffffff', '#ffe45e', '#ff9a3c']
}
// One backdrop per player in the introduction.
const PANELS = [['#b3145f', '#d92477'], ['#1b2fa8', '#2a47d1'], ['#00716e', '#00948a'], ['#a34a06', '#cf650f'], ['#5a1fb0', '#7431d6'], ['#8f1030', '#b81d44']]

/** The two colors that identify a player on stage. */
export const colorsOf = i => PANELS[i % PANELS.length]

/** Players as they appear on stage: me first, then the others in turn order. */
function stageOrder(players) {
  const me = Math.max(0, players.findIndex(p => p.is_self))
  return [...players.slice(me), ...players.slice(0, me)]
}

export class Stage {
  /** sound(name) plays an effect. */
  constructor(sound) {
    this.sound = sound
    this.still = matchMedia('(prefers-reduced-motion: reduce)').matches
    this.reset()
  }

  reset() {
    this.players = []
    this.actors = new Map()
    this.pending = []
    this.letters = []
    this.sparks = []
    this.damage = []
    this.combo = null
    this.intro = null
    this.active = null
    this.shake = 0
    this.clock = 0
  }

  /** Adopts the players of a snapshot. */
  seat(players, playing) {
    players.forEach((p, i) => {
      if (!this.actors.has(p.id)) this.actors.set(p.id, {id: p.id, look: fighterFor(p.avatar, i), clip: null})
    })
    this.players = stageOrder(players)
    this.active = playing ? players.find(p => p.is_active)?.id : null
  }

  play(cues) {
    // A new round starts clean, whatever was still on screen.
    if (cues.some(c => c.type === 'announce' && c.text.startsWith('RONDA'))) {
      this.pending = []
      this.letters = []
      for (const actor of this.actors.values()) actor.clip = null
    }
    this.pending.push(...cues.map(c => ({...c, at: this.clock + c.at})))
    this.pending.sort((a, b) => a.at - b.at)
  }

  /** Cuts the introduction short. Returns whether there was one. */
  skip() {
    if (!this.intro) return false
    const left = INTRO - this.intro.time
    this.intro = null
    for (const cue of this.pending) cue.at -= left
    return true
  }

  frame(dt) {
    this.clock += dt
    while (this.pending[0]?.at <= this.clock) this.perform(this.pending.shift())
    this.shake = Math.max(0, this.shake - dt)
    for (const actor of this.actors.values()) {
      const {clip} = actor
      if (!clip) continue
      clip.time += dt
      if (clip.flash && clip.time >= IN) {
        clip.flash = false
        this.shake = 0.16
        this.sparks.push({player: actor.id, time: 0, life: 0.36, seed: Math.random() * 6})
      }
      if (clip.time > IN + HOLD + OUT && !STAYS.has(clip.pose)) actor.clip = null
    }
    const age = list => list.filter(item => (item.time += dt) < item.life)
    this.sparks = age(this.sparks)
    this.damage = age(this.damage)
    if (this.combo && (this.combo.time += dt) > 1.6) this.combo = null
    if (this.intro && (this.intro.time += dt) > INTRO) this.intro = null
    const [letters] = this.letters
    if (letters && (letters.time += dt * (this.letters.length > 1 ? 1.7 : 1)) > letters.life) this.letters.shift()
  }

  perform(cue) {
    const act = (pose, flash = false) => {
      const actor = this.actors.get(cue.player)
      if (actor && (actor.clip?.pose !== 'ko' || pose === 'ko')) actor.clip = {pose, time: 0, flash}
    }
    switch (cue.type) {
      case 'intro': this.intro = {time: 0}; break
      case 'sound': this.sound(cue.name); break
      case 'move': act(cue.pose, cue.flash); break
      case 'win': act('win'); break
      case 'ko':
        act('ko')
        this.shake = 0.4
        break
      case 'hurt':
        this.damage.push({player: cue.player, text: `+${cue.points}`, time: 0, life: 2.6})
        act('hit')
        break
      case 'combo': this.combo = {player: cue.player, count: cue.count, time: 0}; break
      case 'announce':
        // Fast tables would pile up old news: big letters win, small ones wait in a short line.
        this.letters = cue.small ? this.letters.slice(-1) : this.letters.filter(l => !l.small)
        this.letters.push({...cue, time: 0, life: cue.small ? 0.95 : 1.05})
    }
  }

  /** Current offset of the whole table while it shakes. */
  get jolt() {
    if (!this.shake || this.still) return [0, 0]
    return [Math.sin(this.clock * 90) * this.shake * 20, Math.cos(this.clock * 73) * this.shake * 14]
  }

  // ─── Drawing ────────────────────────────────────────────────────────────────

  drawCharacters(ctx, places) {
    this.players.forEach((player, i) => {
      const actor = this.actors.get(player.id)
      const {figure: box, bar} = places.stands[i]
      const active = player.id === this.active
      const middle = box.x + box.w / 2
      if (active) spotlight(ctx, middle, bar)

      const {clip} = actor
      const pose = clip?.pose
      const breath = this.still ? 0 : (Math.sin(this.clock * (active ? 7 : 3) + i * 1.3) + 1) / 2
      let amount = 0
      if (clip) {
        const leaving = clip.time - IN - HOLD
        amount = clip.time < IN ? clip.time / IN : STAYS.has(pose) || leaving < 0 ? 1 : Math.max(0, 1 - leaving / OUT)
      }
      const hop = pose === 'rise' ? amount * box.h * 0.2 : pose === 'win' && !this.still ? Math.abs(Math.sin(clip.time * 7)) * box.h * 0.07 : 0
      ctx.globalAlpha = player.connected ? 1 : 0.4
      const flip = this.flipped(i, places)
      const lunge = pose === 'punch' ? amount * box.h * 0.08 * (flip ? -1 : 1) : 0
      drawPose(ctx, actor.look, amount > 0.4 ? pose : breath > 0.5 ? 'breathe' : 'idle', middle + lunge, box.y + box.h * 0.977 - hop, box.h, flip)
      ctx.globalAlpha = 1
      if (active && !clip) {
        const bob = this.still ? 0 : Math.abs(Math.sin(this.clock * 5)) * 4
        ctx.fillStyle = C.yellow
        ctx.beginPath()
        ctx.moveTo(middle - 10, box.y - 13 - bob)
        ctx.lineTo(middle + 10, box.y - 13 - bob)
        ctx.lineTo(middle, box.y - 2 - bob)
        ctx.fill()
      }
    })
  }

  /** Everyone looks towards the middle of the stage. */
  flipped(i, places) {
    const {x, y, w} = places.stands[i].bar
    const row = places.stands.filter(s => s.bar.y === y)
    const middle = (row[0].bar.x + row.at(-1).bar.x + w) / 2
    return x + w / 2 > middle + 1
  }

  drawEffects(ctx, places, view) {
    const stand = id => places.stands[this.players.findIndex(p => p.id === id)]
    for (const {player, time, life, seed} of this.sparks) {
      const i = this.players.findIndex(p => p.id === player)
      const {figure: f} = places.stands[i]
      burst(ctx, f.x + f.w * (this.flipped(i, places) ? 0.12 : 0.88), f.y + f.h * 0.4, f.h * 0.24 * (0.5 + time / life), seed, 1 - time / life)
    }
    for (const {player, text, time, life} of this.damage) {
      const {figure: f} = stand(player)
      ctx.globalAlpha = Math.min(1, (life - time) * 2)
      lettering(ctx, text, f.x + f.w / 2, f.y + f.h * 0.5 - Math.min(1, time * 3) * 14, Math.max(24, Math.min(46, f.h * 0.4)), TONES.fire)
      ctx.globalAlpha = 1
    }
    if (this.combo) {
      const {figure: f} = stand(this.combo.player)
      const pop = 1 + Math.max(0, 0.15 - this.combo.time) * 5
      lettering(ctx, `COMBO ×${this.combo.count}`, f.x + f.w / 2, f.y + f.h * 0.88, 24 * pop, TONES.gold)
    }
    const [letters] = this.letters
    if (letters && !this.intro) {
      const {text, tone, small, time, life} = letters
      const size = Math.min(small ? 50 : 112, (view.w - 60) / (text.length * 0.66))
      const pop = this.still ? 1 : 1 + Math.max(0, 0.12 - time) * 9
      const y = small ? places.status.y - 38 : (places.area.y + places.status.y) / 2 + size * 0.2
      ctx.globalAlpha = Math.max(0, Math.min(1, (life - time) * 7))
      lettering(ctx, text, view.w / 2, y, size * pop, TONES[tone])
      ctx.globalAlpha = 1
    }
  }

  /** Full-screen presentation: one slanted panel per player. */
  drawIntro(ctx, {w, h, portrait}) {
    if (!this.intro) return
    const {time} = this.intro
    const ease = k => 1 - (1 - Math.max(0, Math.min(1, k))) ** 3
    const out = this.still ? 0 : ease((time - INTRO + 0.25) / 0.25)
    ctx.fillStyle = `rgba(8, 2, 26, ${1 - out})`
    ctx.fillRect(0, 0, w, h)

    const n = this.players.length
    const columns = portrait ? (n > 3 ? 2 : 1) : n
    const rows = Math.ceil(n / columns)
    this.players.forEach((player, i) => {
      const inn = this.still ? 1 : ease((time - i * 0.09) / 0.32)
      const row = Math.floor(i / columns), column = i % columns
      const inRow = Math.min(columns, n - row * columns)
      const cw = w / inRow, ch = h / rows, x = column * cw, y = row * ch
      const lean = Math.min(46, cw * 0.14)
      const away = (1 - inn + out) * (portrait ? w : h) * ((i + row) % 2 ? 1 : -1)
      ctx.save()
      ctx.translate(portrait ? away : 0, portrait ? 0 : away)
      ctx.beginPath()
      const first = column === 0, last = column === inRow - 1
      ctx.moveTo(first ? x : x + lean + 4, y + 4)
      ctx.lineTo(last ? x + cw : x + cw + lean - 4, y + 4)
      ctx.lineTo(last ? x + cw : x + cw - lean - 4, y + ch - 4)
      ctx.lineTo(first ? x : x - lean + 4, y + ch - 4)
      ctx.closePath()
      ctx.clip()
      const [base, stripe] = colorsOf(i)
      ctx.fillStyle = base
      ctx.fillRect(x - lean, y, cw + lean * 2, ch)
      ctx.fillStyle = stripe
      const drift = this.still ? 0 : (time * 130) % 30
      for (let sy = y - 30; sy < y + ch + 30; sy += 30) ctx.fillRect(x - lean, sy + (i % 2 ? drift : -drift), cw + lean * 2, 9)

      const {look} = this.actors.get(player.id)
      const size = Math.min(rows > 1 ? 52 : 46, (cw * 0.8) / (Math.max(player.name.length, 5) * 0.62))
      const bust = fighterBust(look)
      const height = Math.min(ch * 0.94 - size * 2.1, h * 0.62, cw * 1.08)
      const width = (height * bust.width) / bust.height
      const middle = x + cw / 2
      const top = y + (ch - height - size * 1.7) / 2
      const slide = this.still ? 0 : (1 - ease(time / 1.4)) * cw * 0.25
      const flip = i % columns >= inRow / 2 && inRow > 1
      sprite(ctx, bust, middle - width / 2 + (flip ? slide : -slide), top, width, height, flip)
      const shade = ctx.createLinearGradient(0, top + height * 0.62, 0, top + height)
      shade.addColorStop(0, 'rgba(8, 2, 26, 0)')
      shade.addColorStop(1, 'rgba(8, 2, 26, .82)')
      ctx.fillStyle = shade
      ctx.fillRect(x - lean, top + height * 0.62, cw + lean * 2, y + ch - top - height * 0.62)
      lettering(ctx, player.name.toUpperCase(), middle, top + height + size * 0.75, size, TONES.gold)
      lettering(ctx, FIGHTERS[look].name, middle, top + height + size * 1.5, Math.min(size * 0.6, 20), TONES.ice)
      ctx.restore()
    })
  }
}

export function sprite(ctx, image, x, y, w, h, flip = false) {
  ctx.save()
  ctx.imageSmoothingEnabled = false
  if (flip) {
    ctx.translate(x * 2 + w, 0)
    ctx.scale(-1, 1)
  }
  ctx.drawImage(image, x, y, w, h)
  ctx.restore()
}

/** A cone of light over whoever has the turn. */
function spotlight(ctx, x, bar) {
  const light = ctx.createLinearGradient(0, 0, 0, bar.y)
  light.addColorStop(0, 'rgba(255, 246, 168, .55)')
  light.addColorStop(1, 'rgba(255, 228, 94, .12)')
  ctx.fillStyle = light
  ctx.beginPath()
  ctx.moveTo(x - 16, 0)
  ctx.lineTo(x + 16, 0)
  ctx.lineTo(x + bar.w * 0.44, bar.y)
  ctx.lineTo(x - bar.w * 0.44, bar.y)
  ctx.fill()
}

function burst(ctx, x, y, radius, turn, alpha) {
  ctx.save()
  ctx.globalAlpha *= Math.max(0, alpha)
  for (const [scale, color] of [[1, '#ff2e5f'], [0.76, '#ffb52e'], [0.5, '#ffffff']]) {
    ctx.fillStyle = color
    ctx.beginPath()
    for (let i = 0; i < 18; i++) {
      const r = radius * scale * (i % 2 ? 0.5 : 0.85 + 0.15 * Math.sin(i * 5 + turn))
      const a = turn + (i / 18) * Math.PI * 2
      ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r)
    }
    ctx.fill()
  }
  ctx.restore()
}

/** Slanted arcade letters with a gradient and a double outline. */
function lettering(ctx, text, x, y, size, colors, align = 'center') {
  ctx.save()
  ctx.translate(x, y)
  ctx.transform(1, 0, -0.14, 1, 0, 0)
  ctx.font = `${size}px "${FONT_NAME}", monospace`
  ctx.textAlign = align
  ctx.lineJoin = 'miter'
  ctx.miterLimit = 3
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = size * 0.3
  ctx.strokeText(text, 0, 0)
  ctx.strokeStyle = C.ink
  ctx.lineWidth = size * 0.2
  ctx.strokeText(text, 0, 0)
  ctx.fillStyle = C.ink
  ctx.fillText(text, size * 0.04, size * 0.06)
  const fade = ctx.createLinearGradient(0, -size * 0.7, 0, 0)
  colors.forEach((color, i) => fade.addColorStop(i / (colors.length - 1), color))
  ctx.fillStyle = fade
  ctx.fillText(text, 0, 0)
  ctx.restore()
}
