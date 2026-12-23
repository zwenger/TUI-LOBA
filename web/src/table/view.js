// The table: draws the game state on a canvas, animates the changes and turns
// taps, drags and keys into plays. It never decides rules; the server does.

import {cardBack, cardImage} from '../art/cards.js'
import {COLORS as C} from '../art/pixels.js'
import {FONT_NAME} from '../art/font.js'
import {fighterFace} from '../art/fighters.js'
import {healthOf} from './announcer.js'
import {Hand, cardKey, meldTypeOf} from './hand.js'
import {contains, layout, viewport, watchLayout} from './layout.js'
import {Stage, colorsOf, sprite} from './stage.js'

const FONT = `"${FONT_NAME}", ui-monospace, Menlo, Consolas, monospace`
const DRAG_THRESHOLD = 9
const LIFT = 22
const FEW = 3 // cards left from which a rival is about to go out

const center = box => ({x: box.x + box.w / 2, y: box.y + (box.h ?? 0) / 2})

export class TableView {
  /** play: {draw(from), meld(cards, type), layOff(card, meld), discard(card), changed(), sound(name)} */
  constructor(canvas, play) {
    this.canvas = canvas
    this.play = play
    this.hand = new Hand()
    this.still = matchMedia('(prefers-reduced-motion: reduce)').matches
    this.margins = {top: 0, bottom: 0}
    this.stage = new Stage(name => play.sound(name))
    this.reset()
    canvas.addEventListener('pointerdown', e => this.pointerDown(e))
    canvas.addEventListener('pointermove', e => this.pointerMove(e))
    canvas.addEventListener('pointerup', e => this.pointerUp(e))
    canvas.addEventListener('pointercancel', () => this.dropDrag())
    canvas.addEventListener('pointerleave', () => (this.hover = null))
  }

  reset() {
    this.state = null
    this.hand.clear()
    this.sprites = new Map()
    this.ghosts = []
    this.pile = [] // the discards we have seen, for the card under the top one
    this.selected = new Set()
    this.cursor = -1
    this.drag = null
    this.hover = null // the card under the mouse: {uid, x}
    this.serial = 0
    this.health = new Map() // what each bar shows, on its way to the real value
    this.mats = new Map() // owner position → where their mat is drawn, when watching
    this.stage.reset()
  }

  resize(cssWidth, cssHeight, margins) {
    this.css = {w: cssWidth, h: cssHeight}
    this.margins = margins
    if (this.state) this.arrange()
  }

  // ─── State ──────────────────────────────────────────────────────────────────

  get me() {
    return this.state?.players.find(p => p.is_self)
  }
  /** Someone without a seat sees the table from outside. */
  get watching() {
    return Boolean(this.state) && !this.me
  }
  get myTurn() {
    return Boolean(this.me?.is_active) && ['draw', 'meld'].includes(this.state.phase)
  }
  get canDraw() {
    return this.myTurn && this.state.phase === 'draw'
  }
  get canPlay() {
    return this.myTurn && this.state.phase === 'meld'
  }
  get chosen() {
    return this.hand.entries.filter(e => this.selected.has(e.uid))
  }

  update(state, changes, cues) {
    this.stage.seat(state.players, state.phase === 'draw' || state.phase === 'meld')
    this.stage.play(cues)
    const kinds = new Set(changes.map(c => c.kind))
    if (kinds.has('deal')) this.clearRound()
    this.state = state

    // Remember where cards were, so the ones that leave the hand fly from there.
    const before = this.hand.entries.map(e => ({...e, sprite: this.sprites.get(`h${e.uid}`)}))
    const added = this.hand.sync(state.hand ?? [])
    const kept = new Set(this.hand.entries.map(e => e.uid))
    const left = before.filter(e => !kept.has(e.uid))
    for (const uid of this.selected) if (!kept.has(uid)) this.selected.delete(uid)
    this.cursor = Math.min(this.cursor, this.hand.entries.length - 1)
    if (this.drag && !kept.has(this.drag.uid)) this.drag = null

    this.updatePile(state.discard_top, changes)
    this.places = this.measure()
    const {stock, discard} = this.places
    const drew = changes.find(c => c.kind === 'draw')
    const discarded = changes.find(c => c.kind === 'discard')
    const isMe = id => id === this.me?.id
    const dealAt = cues.some(c => c.type === 'intro') ? 2.75 : 0.2 // after the introduction

    added.forEach((entry, i) => {
      const origin = drew?.from === 'discard' ? discard : stock
      this.sprites.set(`h${entry.uid}`, this.sprite(origin, kinds.has('deal') ? dealAt + i * 0.07 : 0))
    })

    /** Where a card played by `player` comes from. */
    const source = (player, card) => {
      if (isMe(player)) {
        const i = left.findIndex(e => cardKey(e.card) === cardKey(card))
        if (i >= 0) return left.splice(i, 1)[0].sprite ?? this.places.stock
      }
      return this.seatOf(player)
    }
    for (const change of changes) {
      if (change.kind !== 'meld' && change.kind !== 'layoff') continue
      const known = new Map()
      for (const [id, s] of this.sprites) if (id.startsWith(`m${change.meld}:`)) known.set(id, s)
      state.melds[change.meld].cards.forEach((card, i, cards) => {
        const id = meldId(change.meld, cards, i)
        if (!known.has(id)) this.sprites.set(id, this.sprite(source(change.player, card), i * 0.04))
      })
    }
    if (discarded && this.pile.length) {
      const top = this.pile.at(-1)
      this.sprites.set(top.id, this.sprite(source(discarded.player, top.card)))
    }

    if (drew && !isMe(drew.player)) this.fly(drew.from === 'discard' ? discard : stock, this.seatOf(drew.player))
    if (kinds.has('deal')) {
      state.players.filter(p => !p.is_self).forEach((p, i) => {
        for (let n = 0; n < 3; n++) this.fly(stock, this.seatOf(p.id), dealAt + n * 0.14 + i * 0.05)
      })
    }
    this.arrange()
    this.play.changed()
  }

  clearRound() {
    this.hand.clear()
    this.sprites.clear()
    this.ghosts = []
    this.pile = []
    this.selected.clear()
  }

  updatePile(top, changes) {
    if (changes.some(c => c.kind === 'draw' && c.from === 'discard')) this.pile.pop()
    if (changes.some(c => c.kind === 'discard') && top) this.pile.push({id: `d${++this.serial}`, card: top})
    if (!top) this.pile = []
    else if (!this.pile.length || cardKey(this.pile.at(-1).card) !== cardKey(top)) this.pile = [{id: `d${++this.serial}`, card: top}]
    this.pile = this.pile.slice(-3)
  }

  // ─── Geometry and animation ─────────────────────────────────────────────────

  measure() {
    this.view = viewport(this.css.w, this.css.h)
    const {scale} = this.view
    const view = {...this.view, top: this.margins.top / scale, bottom: this.margins.bottom / scale}
    const players = this.state.players.length, melds = this.state.melds ?? []
    if (this.watching) {
      const seat = id => this.stage.players.findIndex(p => p.id === id)
      return watchLayout(view, {players, melds: melds.map(m => ({size: m.cards.length, owner: seat(m.owner_id)}))})
    }
    return layout(view, {players, hand: this.hand.entries.length, melds: melds.map(m => m.cards.length)})
  }

  /** Where a player's cards fly to and from. */
  seatOf(id) {
    const bar = this.places.stands[this.stage.players.findIndex(p => p.id === id)]?.bar
    return bar ? {x: bar.x + bar.w / 2 - 20, y: bar.y + 14, w: 36} : this.places.stock
  }

  /** Where the backdrop should put the crowd: right behind the first row. */
  get ringside() {
    if (!this.state) return null
    const {y} = this.places.stands[0].bar
    return ((y - 26) * this.view.scale) / this.css.h
  }

  sprite({x, y, w}, delay = 0) {
    return {x, y, w, delay: this.still ? 0 : delay}
  }

  fly(from, to, delay = 0) {
    if (!this.still) this.ghosts.push({...this.sprite(from, delay), to})
  }

  /** Gives every card its destination. New cards without an origin just appear. */
  arrange() {
    this.places = this.measure()
    const live = new Map()
    const aim = (id, card, x, y, w) => {
      const s = this.sprites.get(id) ?? this.sprite({x, y, w})
      live.set(id, Object.assign(s, {card, tx: x, ty: y, tw: w}))
    }
    this.pile.forEach(({id, card}) => aim(id, card, this.places.discard.x, this.places.discard.y, this.places.discard.w))
    ;(this.state.melds ?? []).forEach((meld, m) => {
      const p = this.places.melds[m]
      meld.cards.forEach((card, i, cards) => aim(meldId(m, cards, i), card, p.x + i * p.step, p.y, p.card))
    })
    this.hand.entries.forEach((entry, i) => {
      const p = this.places.hand[i]
      aim(`h${entry.uid}`, entry.card, p.x, p.y - (this.selected.has(entry.uid) ? LIFT : 0), p.w)
    })
    this.sprites = live
  }

  frame(ctx, dt, time) {
    if (!this.state) return
    const pull = this.still ? 1 : 1 - Math.exp(-dt * 13)
    const step = (s, x, y, w) => {
      if (s.delay > 0) return void (s.delay -= dt)
      s.x += (x - s.x) * pull
      s.y += (y - s.y) * pull
      s.w += (w - s.w) * pull
    }
    for (const [id, s] of this.sprites) {
      const held = this.drag?.moved && id === `h${this.drag.uid}`, before = s.x
      if (held) Object.assign(s, {x: this.drag.x - s.w / 2, y: this.drag.y - s.w * 0.7})
      else step(s, s.tx, s.ty, s.tw)
      if (this.still || id[0] !== 'h') continue
      // A card in the hand comes forward under the mouse and swings when it is dragged.
      const over = this.hover && id === `h${this.hover.uid}`
      const swing = held ? (s.x - before) * 0.03 : over ? ((this.hover.x - s.x) / s.w - 0.5) * 0.12 : 0
      s.lift = (s.lift ?? 0) + ((held || over ? 1 : 0) - (s.lift ?? 0)) * pull
      s.tilt = (s.tilt ?? 0) + (Math.max(-0.3, Math.min(0.3, swing)) - (s.tilt ?? 0)) * pull
    }
    this.mats = new Map((this.places.mats ?? []).map(({owner, x, y, w, h}) => {
      const mat = this.mats.get(owner) ?? {x, y, w, h}
      step(mat, x, y, w)
      mat.h += (h - mat.h) * pull
      return [owner, mat]
    }))
    for (const g of this.ghosts) step(g, g.to.x, g.to.y, g.to.w)
    this.ghosts = this.ghosts.filter(g => g.delay > 0 || Math.hypot(g.x - g.to.x, g.y - g.to.y) > 6)

    this.stage.frame(dt)
    const [jx, jy] = this.stage.jolt
    ctx.save()
    ctx.scale(this.view.scale, this.view.scale)
    ctx.translate(jx, jy)
    this.drawBars(ctx, dt, time)
    this.stage.drawCharacters(ctx, this.places)
    this.drawPiles(ctx, time)
    this.drawMelds(ctx, time)
    this.drawStatus(ctx, time)
    this.drawHand(ctx, time)
    for (const g of this.ghosts) if (g.delay <= 0) card(ctx, cardBack(), g.x, g.y, g.w)
    ctx.translate(-jx, -jy)
    this.stage.drawEffects(ctx, this.places, this.view)
    this.stage.drawIntro(ctx, this.view)
    ctx.restore()
  }

  // ─── Drawing ────────────────────────────────────────────────────────────────

  drawBars(ctx, dt, time) {
    const over = this.state.phase === 'round_end' || this.state.phase === 'game_over'
    const {barScale: zoom = 1} = this.places
    this.stage.players.forEach((player, i) => {
      const place = this.places.stands[i].bar
      ctx.save()
      ctx.translate(place.x, place.y)
      ctx.scale(zoom, zoom)
      const box = {x: 0, y: 0, w: place.w / zoom, h: place.h / zoom}
      const active = player.is_active && !over
      const color = active ? C.yellow : this.watching && player.connected ? colorsOf(i)[1] : player.is_self ? C.cyan : player.connected ? '#8f5bff' : '#5a4a78'
      panel(ctx, box, color, active && !this.still ? 0.7 + Math.sin(time * 6) * 0.3 : 0.95)
      ctx.globalAlpha = player.connected ? 1 : 0.55

      const face = this.watching ? 0 : box.h - 8 // from outside, the mats carry the faces
      const faceX = box.x + 4
      ctx.fillStyle = active ? '#7a1550' : '#2b1466'
      ctx.fillRect(faceX, box.y + 4, face, face)
      const look = this.stage.actors.get(player.id)?.look
      if (look && face) sprite(ctx, fighterFace(look), faceX, box.y + 4, face, face)

      const left = player.card_count
      const few = left <= FEW && !over
      const badge = {w: (box.h - 10) / 1.417, h: box.h - 10}
      const x = box.x + face + 11
      const w = box.x + box.w - 14 - badge.w - x
      text(ctx, player.is_self ? `${player.name.toUpperCase()} (VOS)` : player.name.toUpperCase(), x, box.y + 17, 14, active ? C.yellow : C.white, 'left', w)

      // Health: the lost part lingers for a moment, then drains.
      const health = healthOf(player.total_score)
      const shown = this.health.get(player.id) ?? health
      const next = Math.abs(shown - health) < 0.003 || this.still ? health : shown + (health - shown) * Math.min(1, dt * 1.6)
      this.health.set(player.id, next)
      const fill = (share, paint) => {
        ctx.fillStyle = paint
        const width = (w - 4) * share
        ctx.fillRect(x + 2, box.y + 24, width, 9)
      }
      ctx.fillStyle = C.white
      ctx.fillRect(x, box.y + 22, w, 13)
      fill(1, '#5c0f2e')
      fill(Math.max(next, health), '#ffffff')
      const danger = health < 0.3 && (this.still || Math.floor(time * 6) % 2)
      fill(Math.min(next, health), danger ? C.pink : health < 0.3 ? C.orange : C.yellow)

      // The points, giving way for a moment to whatever needs attention.
      const note = !player.connected ? 'SIN SEÑAL' : few && left === 1 ? '¡ÚLTIMA!' : ''
      const noted = note && !this.still && time % 3 > 2
      text(ctx, noted ? note : `${player.total_score} PTS`, x, box.y + box.h - 8, 13, noted ? C.orange : C.rose, 'left', w)

      // Cards left: what everyone watches, so it is the largest thing on the bar.
      const bx = box.x + box.w - badge.w - 6, by = box.y + 5
      card(ctx, cardBack(), bx, by, badge.w, 0)
      const alarm = few && (this.still || Math.floor(time * 4) % 2)
      ctx.fillStyle = alarm ? 'rgba(255, 30, 100, .88)' : 'rgba(12, 4, 30, .66)'
      ctx.fillRect(bx, by, badge.w, badge.h)
      outlined(ctx, `${left}`, bx + badge.w / 2, by + badge.h / 2, badge.h * 0.68, few ? C.yellow : C.white, badge.w - 2)
      ctx.restore()
    })
  }

  drawPiles(ctx, time) {
    const {stock, discard} = this.places
    const pulse = this.still ? 1 : 0.6 + Math.sin(time * 5) * 0.4
    for (const [box, label] of [[stock, `MAZO ${this.state.stock_count}`], [discard, 'POZO']]) {
      slot(ctx, box)
      text(ctx, label, center(box).x, box.y - 10, 13, C.yellow, 'center', box.w + 14, true)
    }
    const layers = Math.min(4, Math.ceil(this.state.stock_count / 24))
    for (let i = layers - 1; i >= 0; i--) card(ctx, cardBack(), stock.x + i * 2, stock.y - i * 2, stock.w)
    for (const {id} of this.pile) {
      const s = this.sprites.get(id)
      if (s && s.delay <= 0) card(ctx, cardImage(s.card), s.x, s.y, s.w)
    }
    if (this.canDraw) {
      glow(ctx, stock, C.cyan, pulse)
      if (this.state.discard_top) glow(ctx, discard, C.pink, pulse)
    } else if (this.canPlay && (this.selected.size === 1 || this.drag?.moved)) glow(ctx, discard, C.pink, pulse)
  }

  drawMelds(ctx, time) {
    if (this.watching) return this.drawMats(ctx)
    const {area} = this.places
    const melds = this.state.melds ?? []
    ctx.fillStyle = 'rgba(14, 4, 38, .76)'
    ctx.fillRect(area.x - 8, area.y - 2, area.w + 16, area.h + 4)
    if (!melds.length) text(ctx, 'MESA LIMPIA', area.x + area.w / 2, area.y + area.h / 2 + 6, 20, '#c3aefc', 'center', area.w)
    const target = this.canPlay && this.me.has_melded && (this.selected.size === 1 || this.drag?.moved)
    melds.forEach((meld, m) => {
      const p = this.places.melds[m]
      const mine = meld.owner_id === this.me?.id
      text(ctx, `${m + 1} ${meld.owner_name.toUpperCase()}`, p.x, p.y - 6, Math.max(11, Math.min(14, p.card * 0.18)), mine ? C.yellow : C.rose, 'left', p.w)
      meld.cards.forEach((_, i, cards) => {
        const s = this.sprites.get(meldId(m, cards, i))
        if (s && s.delay <= 0) card(ctx, cardImage(s.card), s.x, s.y, s.w, 1, this.places.show)
      })
      if (target) glow(ctx, p, C.cyan, this.still ? 1 : 0.55 + Math.sin(time * 5) * 0.35)
    })
  }

  /** From outside: each player's melds on a mat with their color, face and name. */
  drawMats(ctx) {
    const {area, show} = this.places
    if (!this.mats.size) text(ctx, 'MESA LIMPIA', area.x + area.w / 2, area.y + area.h / 2, 30, '#c3aefc', 'center', area.w, true)
    for (const [i, mat] of this.mats) {
      const player = this.stage.players[i], [base, light] = colorsOf(i)
      ctx.fillStyle = 'rgba(14, 4, 38, .86)'
      ctx.fillRect(mat.x, mat.y, mat.w, mat.h)
      ctx.fillStyle = base
      ctx.fillRect(mat.x, mat.y, mat.w, 25)
      ctx.strokeStyle = player.id === this.stage.active ? C.yellow : light
      ctx.lineWidth = 3
      ctx.strokeRect(mat.x, mat.y, mat.w, mat.h)
      sprite(ctx, fighterFace(this.stage.actors.get(player.id).look), mat.x + 3, mat.y + 1, 23, 23)
      text(ctx, player.name.toUpperCase(), mat.x + 33, mat.y + 19, 18, C.white, 'left', mat.w - 42)
    }
    this.state.melds?.forEach((meld, m) => meld.cards.forEach((_, i, cards) => {
      const s = this.sprites.get(meldId(m, cards, i))
      if (s && s.delay <= 0) card(ctx, cardImage(s.card), s.x, s.y, s.w, 1, show)
    }))
  }

  drawHand(ctx, time) {
    const picked = this.state.picked_up_discard && cardKey(this.state.picked_up_discard)
    const paint = (entry, i) => {
      const s = this.sprites.get(`h${entry.uid}`)
      if (!s || s.delay > 0) return
      const {w, lift = 0, tilt = 0} = s, h = (w * 68) / 48
      // The hand opens like a fan and breathes; the held card leaves it.
      const side = (s.x + w / 2) / (this.view.w / 2) - 1, open = 1 - lift, sway = this.still ? 0 : open
      const y = s.y + side * side * 9 * open - lift * 9 + Math.sin(time * 1.7 + i * 0.8) * 1.5 * sway
      ctx.save()
      ctx.translate(s.x + w / 2, y + h / 2)
      ctx.rotate(side * 0.055 * open + tilt + Math.sin(time * 1.2 + i * 0.9) * 0.008 * sway)
      ctx.scale(1 + lift * 0.07, 1 + lift * 0.07)
      const box = {x: -w / 2, y: -h / 2, w, h}
      card(ctx, cardImage(entry.card), box.x, box.y, w, 1 + lift * 2)
      if (!entry.card.rank && !this.still) glint(ctx, box, (time * 0.45 + i * 0.17) % 1.6)
      if (this.selected.has(entry.uid)) glow(ctx, box, C.cyan, 1)
      else if (picked === cardKey(entry.card)) glow(ctx, box, C.yellow, this.still ? 1 : 0.6 + Math.sin(time * 6) * 0.4)
      if (i === this.cursor) {
        ctx.fillStyle = C.yellow
        ctx.fillRect(box.x + box.w * 0.2, box.y + box.h + 5, box.w * 0.6, 4)
      }
      ctx.restore()
    }
    const held = this.drag?.moved ? this.drag.uid : null
    this.hand.entries.forEach((e, i) => e.uid !== held && paint(e, i))
    this.hand.entries.forEach((e, i) => e.uid === held && paint(e, i))
  }

  /** One line that always says whose turn it is and what can be done. */
  statusText() {
    const {phase, players, picked_up_discard: picked} = this.state
    if (phase === 'round_end' || phase === 'game_over') return ''
    if (this.canDraw) return 'TU TURNO: TOMÁ DEL MAZO O DEL POZO'
    if (this.canPlay && picked) return `TU TURNO: TENÉS QUE BAJAR ${picked.label.trim()}`
    if (this.canPlay) return 'TU TURNO: BAJÁ, AGREGÁ O DESCARTÁ'
    return `JUEGA ${players.find(p => p.is_active)?.name.toUpperCase() ?? ''}`
  }

  drawStatus(ctx) {
    const {x, y, size = this.view.portrait ? 21 : 18} = this.places.status
    const message = this.statusText()
    if (message) text(ctx, message, x, y, size, this.myTurn ? C.yellow : C.rose, 'center', this.view.w - 30, true)
  }

  // ─── Plays ──────────────────────────────────────────────────────────────────

  toggle(uid) {
    if (!this.selected.delete(uid)) this.selected.add(uid)
    this.arrange()
    this.play.changed()
  }

  clearSelection() {
    this.selected.clear()
    this.arrange()
    this.play.changed()
  }

  sort() {
    this.hand.sort(this.hand.sorting === 'suit' ? 'rank' : 'suit')
    this.arrange()
  }

  meldChosen() {
    const cards = this.chosen
    if (this.canPlay && cards.length >= 3) this.play.meld(cards, meldTypeOf(cards.map(e => e.card)))
  }

  discardChosen() {
    if (this.canPlay && this.selected.size === 1) this.play.discard(this.chosen[0])
  }

  layOffChosen(meld) {
    if (this.canPlay && this.selected.size === 1 && this.state.melds?.[meld]) this.play.layOff(this.chosen[0], meld)
  }

  moveCursor(by) {
    const n = this.hand.entries.length
    if (n) this.cursor = this.cursor < 0 ? (by > 0 ? 0 : n - 1) : (this.cursor + by + n) % n
  }

  toggleCursor() {
    const entry = this.hand.entries[this.cursor]
    if (entry) this.toggle(entry.uid)
  }

  // ─── Pointer ────────────────────────────────────────────────────────────────

  at(event) {
    const rect = this.canvas.getBoundingClientRect()
    return {x: (event.clientX - rect.left) / this.view.scale, y: (event.clientY - rect.top) / this.view.scale}
  }

  hit({x, y}) {
    const {hand, stock, discard, melds} = this.places
    for (let i = this.hand.entries.length - 1; i >= 0; i--) {
      const entry = this.hand.entries[i]
      const lift = this.selected.has(entry.uid) ? LIFT : 0
      if (contains({...hand[i], y: hand[i].y - lift, h: hand[i].h + lift}, x, y)) return {kind: 'hand', entry, i}
    }
    if (contains(stock, x, y, 10)) return {kind: 'stock'}
    if (contains(discard, x, y, 10)) return {kind: 'discard'}
    const meld = melds.findIndex(m => contains(m, x, y, 6))
    return meld >= 0 ? {kind: 'meld', meld} : {kind: 'none'}
  }

  pointerDown(event) {
    if (!this.state || event.button || this.stage.skip() || this.watching) return
    const point = this.at(event)
    const target = this.hit(point)
    this.cursor = -1
    if (target.kind === 'hand') {
      this.canvas.setPointerCapture(event.pointerId)
      this.drag = {uid: target.entry.uid, start: point, ...point, moved: false}
    } else if (target.kind === 'stock' && this.canDraw) this.play.draw('stock')
    else if (target.kind === 'discard' && this.canDraw) this.play.draw('discard')
    else if (target.kind === 'discard') this.discardChosen()
    else if (target.kind === 'meld') this.layOffChosen(target.meld)
  }

  pointerMove(event) {
    if (!this.state || this.watching) return
    const point = this.at(event)
    if (!this.drag) {
      if (event.pointerType !== 'mouse') return
      const target = this.hit(point)
      this.canvas.style.cursor = target.kind === 'none' ? '' : 'pointer'
      this.hover = target.kind === 'hand' ? {uid: target.entry.uid, x: point.x} : null
      return
    }
    Object.assign(this.drag, point)
    if (Math.hypot(point.x - this.drag.start.x, point.y - this.drag.start.y) > DRAG_THRESHOLD) this.drag.moved = true
    if (this.drag.moved) this.reorder(point)
  }

  /** While dragging over the hand, the other cards make room. */
  reorder({x, y}) {
    const {hand} = this.places
    if (y < hand[0].y - 30) return
    let best = 0, distance = Infinity
    hand.forEach((box, i) => {
      const c = center(box)
      const d = Math.hypot(c.x - x, (c.y - y) * 1.5)
      if (d < distance) [best, distance] = [i, d]
    })
    this.hand.move(this.drag.uid, best)
    this.arrange()
  }

  pointerUp(event) {
    const drag = this.drag
    if (!drag) return
    this.drag = null
    if (!drag.moved) return this.toggle(drag.uid)
    const entry = this.hand.entries.find(e => e.uid === drag.uid)
    const {discard, melds} = this.places
    const {x, y} = this.at(event)
    if (entry && this.canPlay) {
      const meld = melds.findIndex(m => contains(m, x, y, 24))
      if (contains(discard, x, y, 30)) this.play.discard(entry)
      else if (meld >= 0) this.play.layOff(entry, meld)
    }
  }

  dropDrag() {
    this.drag = null
  }
}

/** Repeated cards in one meld (two decks) need distinct, stable names. */
function meldId(meld, cards, i) {
  const key = cardKey(cards[i])
  const copy = cards.slice(0, i).filter(c => cardKey(c) === key).length
  return `m${meld}:${key}:${copy}`
}

const CORNER = 0.085 // of the width of a card

/** `height` over the table, for the shadow; `show` is how much of the card is seen, from the top. */
function card(ctx, image, x, y, w, height = 1, show = 1) {
  const h = ((w * 68) / 48) * show
  if (height) {
    ctx.fillStyle = height > 1.5 ? 'rgba(6, 0, 24, .34)' : 'rgba(6, 0, 24, .45)'
    rounded(ctx, x + 3 * height, y + 5 * height, w, h - 2, w * CORNER)
    ctx.fill()
  }
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(image, 0, 0, image.width, image.height * show, x, y, w, h)
  if (show < 1) {
    ctx.fillStyle = '#12062b'
    ctx.fillRect(x, y + h - 1.5, w, 1.5)
  }
}

function rounded(ctx, x, y, w, h, radius) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, radius)
}

/** Two bands of light crossing a card; `at` goes from 0 to 1 and then rests. */
function glint(ctx, {x, y, w, h}, at) {
  if (at > 1) return
  ctx.save()
  rounded(ctx, x, y, w, h, w * CORNER)
  ctx.clip()
  ctx.globalCompositeOperation = 'overlay'
  ctx.fillStyle = 'rgba(255, 255, 255, .5)'
  const left = x - w * 0.8 + at * w * 2.4
  for (const [offset, width] of [[0, w * 0.26], [w * 0.36, w * 0.09]]) {
    ctx.beginPath()
    ctx.moveTo(left + offset + h * 0.3, y)
    ctx.lineTo(left + offset + h * 0.3 + width, y)
    ctx.lineTo(left + offset + width, y + h)
    ctx.lineTo(left + offset, y + h)
    ctx.fill()
  }
  ctx.restore()
}

/** Large text centered on a point, with a dark outline. */
function outlined(ctx, content, x, y, size, color, maxWidth) {
  ctx.font = `${size}px ${FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineJoin = 'round'
  ctx.lineWidth = size * 0.2
  ctx.strokeStyle = '#12062b'
  ctx.strokeText(content, x, y, maxWidth)
  ctx.fillStyle = color
  ctx.fillText(content, x, y, maxWidth)
  ctx.textBaseline = 'alphabetic'
}

function glow(ctx, {x, y, w, h}, color, strength) {
  ctx.save()
  ctx.globalAlpha = Math.max(0, Math.min(1, strength))
  ctx.strokeStyle = color
  ctx.lineWidth = 3
  ctx.shadowColor = color
  ctx.shadowBlur = 14
  rounded(ctx, x - 3, y - 3, w + 6, h + 6, 9)
  ctx.stroke()
  ctx.restore()
}

function slot(ctx, {x, y, w, h}) {
  ctx.fillStyle = 'rgba(18, 6, 43, .6)'
  ctx.fillRect(x, y, w, h)
  ctx.strokeStyle = '#5b35b5'
  ctx.lineWidth = 2
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2)
}

function panel(ctx, {x, y, w, h}, color, alpha) {
  ctx.fillStyle = 'rgba(18, 6, 43, .82)'
  ctx.fillRect(x, y, w, h)
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.strokeStyle = color
  ctx.lineWidth = 2
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2)
  ctx.restore()
}

function text(ctx, content, x, y, size, color, align = 'left', maxWidth = undefined, backed = false) {
  ctx.font = `${size}px ${FONT}`
  ctx.textAlign = align
  if (backed) {
    const w = Math.min(maxWidth ?? Infinity, ctx.measureText(content).width) + 24
    ctx.fillStyle = 'rgba(18, 6, 43, .85)'
    ctx.fillRect(x - w / 2, y - size, w, size * 1.5)
  }
  ctx.fillStyle = color
  ctx.fillText(content, x, y, maxWidth)
}
