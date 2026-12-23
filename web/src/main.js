// Entry point: moves the player between screens and connects the room, the
// table, the sound and the page.

import {cardImage} from './art/cards.js'
import {FIGHTERS, FIGHTER_IDS, fighterBust, fighterFace, fighterFor} from './art/fighters.js'
import {loadFont} from './art/font.js'
import {loadImages} from './art/images.js'
import {Scene, logo} from './art/scene.js'
import {Jukebox} from './audio/jukebox.js'
import {codeFromLink, linkFor, newCode, parseCode} from './net/code.js'
import {loadEngine} from './net/engine.js'
import {hostRoom, joinRoom} from './net/session.js'
import {Announcer, isOut, lengthOf} from './table/announcer.js'
import {changesBetween} from './table/changes.js'
import {TableView} from './table/view.js'
import {$, el, picture, remember} from './ui/dom.js'

const SCREENS = ['home', 'waiting', 'lobby', 'seats', 'hud']
const MAX_PLAYERS = 6 // the engine's limit
const DANGER = 70 // total points from which the fast song plays

const stage = $('stage')
const scene = new Scene()
const sound = new Jukebox()
const table = new TableView(stage, {
  draw: from => command({type: from === 'stock' ? 'draw_stock' : 'draw_discard'}),
  meld: (entries, type) => command({type: 'meld', card_indexes: entries.map(e => e.index), meld_type: type}),
  layOff: (entry, meld) => command({type: 'lay_off', card_indexes: [entry.index], meld_index: meld}),
  discard: entry => command({type: 'discard', card_index: entry.index}),
  changed: refreshActions,
  sound: name => sound.effect(name)
})

let session = null
let room = null // {code, isHost, watching}; known before the session exists, whose first events come early
let visit = 0 // grows with every room, so late events from an old one are ignored
let state = null
let announcer = new Announcer()
let mySeat = null
let lastError = ''
let resultTimer = 0
let awake = null // the lock that keeps the screen on while watching

// ─── Screens ──────────────────────────────────────────────────────────────────

function show(name) {
  for (const id of SCREENS) $(id).hidden = id !== name
  document.body.classList.toggle('playing', name === 'hud')
  document.body.classList.toggle('watching', Boolean(room?.watching) && name !== 'home')
  keepAwake()
  if (name !== 'hud') $('side').hidden = true
  // The sound button sits in the top bar during a fight, in a corner otherwise.
  if (name === 'hud') $('talk').after($('sound'))
  else document.body.append($('sound'))
  sound.song(name === 'hud' ? songForGame() : name === 'home' ? 'title' : 'lobby')
  resize()
}

function songForGame() {
  return state?.players.some(p => p.total_score >= DANGER) ? 'danger' : 'fight'
}

/** Nobody touches the computer that shows the table, so its screen must not sleep. */
async function keepAwake() {
  const wanted = document.body.classList.contains('watching') && !document.hidden
  try {
    if (wanted && (!awake || awake.released)) awake = await navigator.wakeLock?.request('screen')
    else if (!wanted) await awake?.release()
  } catch {} // not allowed (low battery, for instance): the game goes on
}
document.addEventListener('visibilitychange', keepAwake)

function toast(message, kind = '') {
  const node = $('toast')
  node.textContent = message
  node.className = `toast ${kind}`
  clearTimeout(toast.timer)
  toast.timer = setTimeout(() => (node.textContent = ''), 3400)
}

const announce = message => ($('live').textContent = message)

// ─── Rooms ────────────────────────────────────────────────────────────────────

async function transport() {
  const local = new URLSearchParams(location.search).get('net') === 'local'
  return (await (local ? import('./net/transport-local.js') : import('./net/transport-trystero.js'))).connect
}

/** Who is entering: a player with a name and a character, or a spectator. */
function visitor() {
  if (wantsToWatch()) return {spectate: true}
  const name = $('name').value.trim()
  if (!name) {
    $('notice').textContent = 'Poné tu nombre para entrar a la mesa.'
    $('name').focus()
    return null
  }
  remember('name', name)
  return {name, avatar: chosenFighter()}
}

/** Starts a visit to a room: open(on, connect) returns its session. */
async function enter(destination, title, text, open) {
  await leave()
  room = destination
  const mine = ++visit
  $('notice').textContent = ''
  $('waiting-title').textContent = title
  $('waiting-text').textContent = text
  show('waiting')
  const guard = handler => (...args) => mine === visit && handler(...args)
  const on = {
    event: guard(receive),
    closed: guard(() => goHome(lastError || 'Se cerró la conexión con la sala.')),
    found: guard(() => ($('lost').hidden = true)),
    lost: guard(() => ($('lost').hidden = false)),
    missing: guard(reason => goHome({
      'not-found': 'No encontramos esa sala. Revisá el código y que quien la creó siga conectado.',
      'two-hosts': 'Dos jugadores dicen ser quien creó esta sala, así que no entramos. Pidan una sala nueva con otro código.',
      blocked: 'Encontramos la sala, pero alguna de las dos redes bloquea la conexión directa. Probá con otra red, por ejemplo la del celular.',
      relays: 'No pudimos contactar a los servidores públicos que conectan a los jugadores. Probá de nuevo en un rato.'
    }[reason]))
  }
  try {
    const opened = await open(on, await transport())
    if (mine === visit) session = opened
    else opened.leave()
  } catch (error) {
    console.error(error)
    if (mine === visit) goHome('No se pudo cargar el juego. Revisá tu conexión y probá de nuevo.')
  }
}

function createRoom() {
  const me = visitor()
  if (!me) return
  const code = newCode()
  enter({code, isHost: true, watching: me.spectate}, 'Armando la mesa', 'Cargando el juego…', async (on, connect) =>
    hostRoom({...me, code, connect, createRoom: await loadEngine(), on}))
}

function enterRoom() {
  const me = visitor()
  if (!me) return
  const code = parseCode($('code').value)
  if (!code) {
    $('notice').textContent = 'El código tiene 5 letras o números.'
    $('code').focus()
    return
  }
  history.replaceState(null, '', linkFor(code, location.href)) // so a reload can come back
  enter({code, isHost: false, watching: me.spectate}, 'Buscando la sala', `Código ${code}`, (on, connect) => joinRoom({...me, code, connect, on}))
}

async function leave() {
  visit++
  clearTimeout(resultTimer)
  const old = session
  session = null
  state = null
  mySeat = null
  lastError = ''
  announcer = new Announcer()
  table.reset()
  $('lost').hidden = true
  $('chat').replaceChildren()
  $('log').replaceChildren()
  for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close()
  document.title = 'LOBA · Cartas arcade'
  await old?.leave()
}

function goHome(message = '') {
  leave().catch(console.error) // the way out never waits for the network
  show('home')
  $('notice').textContent = message
}

function command(data) {
  session?.send(data)
}

// ─── Events from the server ───────────────────────────────────────────────────

function receive(type, payload) {
  switch (type) {
    case 'lobby': return showLobby(payload)
    case 'seats': return showSeats(payload.seats)
    case 'state': return showState(payload)
    case 'message':
      $('chat').append(el('li', {textContent: payload.text}))
      $('chat').scrollTop = $('chat').scrollHeight
      sound.effect('message')
      if ($('side').hidden) {
        toast(payload.text, 'talk')
        $('talk').classList.add('news')
      }
      return
    case 'error':
      lastError = capitalize(payload.message)
      sound.effect('error')
      toast(lastError)
  }
}

const capitalize = text => text.charAt(0).toUpperCase() + text.slice(1)

function showLobby({players, avatars = []}) {
  const before = $('corner').querySelectorAll('li:not(.empty)').length
  if (!$('lobby').hidden && players.length > before) sound.effect('join')
  if ($('lobby').hidden) show('lobby')
  const {code, isHost} = room
  $('room-code').textContent = code
  $('corner').replaceChildren(
    ...players.map((name, i) => {
      const id = fighterFor(avatars[i], i)
      return el('li', {}, picture(fighterFace(id)), el('span', {}, name, el('small', {textContent: FIGHTERS[id].name})))
    }),
    ...Array.from({length: MAX_PLAYERS - players.length}, () => el('li', {className: 'empty', textContent: 'Lugar libre'}))
  )
  $('start').hidden = !isHost
  $('start').disabled = players.length < 2
  $('lobby-text').textContent = !isHost
    ? `${room.watching ? 'Estás mirando. ' : ''}La partida empieza cuando lo decida quien creó la sala.`
    : players.length < 2 ? 'Pasale el código a tus amigos: entran hasta 6.' : 'No cierres esta pestaña: la partida corre acá.'
}

/** After a dropped connection the player goes straight back to their own seat. */
function showSeats(seats) {
  if (seats.some(s => s.id === mySeat)) return command({type: 'claim_seat', seat_id: mySeat})
  $('seat-list').replaceChildren(...seats.map(seat => el('button', {
    type: 'button',
    onclick: () => command({type: 'claim_seat', seat_id: seat.id})
  }, el('span', {textContent: `${seat.name} · ${seat.card_count} cartas · ${seat.score} puntos`}))))
  show('seats')
}

function showState(next) {
  const before = state
  const changes = changesBetween(before, next)
  const cues = announcer.read(before, next, changes)
  state = next
  mySeat = next.players.find(p => p.is_self)?.id ?? null
  if ($('hud').hidden) show('hud')
  if (changes.some(c => c.kind === 'deal')) {
    clearTimeout(resultTimer)
    if ($('result').open) $('result').close()
  }
  table.update(next, changes, cues)
  sound.song(songForGame())

  $('where').textContent = `Ronda ${next.round} · ${room.code}`
  const events = next.event_log_tail ?? next.events ?? []
  $('log').replaceChildren(...events.map(text => el('li', {textContent: text})))
  $('log').scrollTop = $('log').scrollHeight
  announce([events.at(-1), table.myTurn || table.watching ? table.statusText() : ''].filter(Boolean).join(' '))
  document.title = table.myTurn ? '● ¡TU TURNO! · LOBA' : 'LOBA · Cartas arcade'
  if ($('scores').open) drawScores()

  const over = next.phase === 'round_end' || next.phase === 'game_over'
  if (over && before?.phase !== next.phase) resultTimer = setTimeout(showResult, (lengthOf(cues) + 0.5) * 1000)
}

// ─── Results and scores ───────────────────────────────────────────────────────

const lookOf = id => {
  const i = state.players.findIndex(p => p.id === id)
  return fighterFor(state.players[i]?.avatar, Math.max(0, i))
}

function showResult() {
  const final = state.phase === 'game_over'
  const list = [...(state.round_reveal ?? [])].sort((a, b) => a.total_score - b.total_score)
  const winnerId = final ? state.winner_id : list.find(r => r.is_winner)?.player_id
  const winner = state.players.find(p => p.id === winnerId)
  $('result-title').textContent = final ? `¡${winner?.name ?? ''} gana la partida!` : `${winner?.name ?? ''} gana la ronda`
  $('result-quote').textContent = winner ? `«${FIGHTERS[lookOf(winnerId)].quote}»` : ''
  $('result-list').replaceChildren(...list.map(r => {
    const hand = (r.cards ?? []).map(card => picture(cardImage(card)))
    const row = el('li', {className: [r.player_id === winnerId && 'winner', isOut(r.total_score) && 'out'].filter(Boolean).join(' ')},
      picture(fighterFace(lookOf(r.player_id)), 'face'),
      el('span', {textContent: r.player_name}),
      el('b', {textContent: `${r.round_score > 0 ? '+' : ''}${r.round_score}`.replace('-', '−')}),
      el('div', {className: 'hand'}, ...(hand.length ? hand : [el('small', {textContent: r.went_out_in_one_play ? 'Cerró de mano' : 'Sin cartas'})]),
        el('small', {textContent: `Total ${r.total_score}`, style: 'margin-left:auto;white-space:nowrap'})))
    return row
  }))
  // Whoever watches does not decide when to go on: the dialog closes with the new round.
  $('next').textContent = final ? 'Volver al inicio' : room.watching ? 'Ver la mesa' : 'Siguiente ronda'
  $('result-wait').hidden = final || !room.watching
  if (!$('result').open) $('result').showModal()
}

function drawScores() {
  const players = state?.players ?? []
  const row = (tag, cells) => el('tr', {}, ...cells.map(c => el(tag, {textContent: c})))
  $('score-table').replaceChildren(el('table', {},
    el('thead', {}, row('th', ['Ronda', ...players.map(p => p.name)])),
    el('tbody', {}, ...(state?.score_history ?? []).map(r => row('td', [r.round, ...players.map(p => r.scores[p.id] ?? '')]))),
    el('tfoot', {}, row('td', ['Total', ...players.map(p => p.total_score)]))))
}

// ─── Controls ─────────────────────────────────────────────────────────────────

function refreshActions() {
  const n = table.selected.size
  $('meld').disabled = !(table.canPlay && n >= 3)
  $('discard').disabled = !(table.canPlay && n === 1)
  $('meld').classList.toggle('ready', !$('meld').disabled)
}

const click = (id, action) => $(id).addEventListener('click', action)
click('create', createRoom)
$('enter').addEventListener('submit', event => {
  event.preventDefault()
  enterRoom()
})
click('start', () => command({type: 'start'}))
click('sort', () => table.sort())
click('meld', () => table.meldChosen())
click('discard', () => table.discardChosen())
click('next', () => {
  $('result').close()
  if (state?.phase === 'game_over') goHome()
  else if (!room.watching) command({type: 'next_round'})
})
$('result').addEventListener('cancel', event => event.preventDefault())
async function copy(text, done) {
  try {
    await navigator.clipboard.writeText(text)
    toast(done, 'talk')
  } catch {
    toast(text, 'talk') // no permission: at least it can be read
  }
}
for (const id of ['room-code', 'copy-code']) click(id, () => copy(room.code, `Código ${room.code} copiado. ¡Pasalo!`))
click('copy-link', () => copy(linkFor(room.code, location.href), 'Link copiado: abre esta sala directo.'))
// A pasted invitation turns into its code, so the player sees what was understood.
$('code').addEventListener('input', () => {
  if ($('code').value.includes('#')) $('code').value = parseCode($('code').value) || $('code').value
})
click('talk', () => {
  const open = $('side').hidden
  $('side').hidden = !open
  $('talk').setAttribute('aria-expanded', String(open))
  $('talk').classList.remove('news')
  if (open) $('words').focus()
})
$('say').addEventListener('submit', event => {
  event.preventDefault()
  const text = $('words').value.trim()
  if (text) command({type: 'chat', text})
  $('words').value = ''
})
click('quit', () => {
  $('leave-text').textContent = room.isHost ? 'Creaste esta sala: si salís, la partida termina para todos.' : 'Podés volver con el mismo código mientras la partida siga.'
  $('leave').returnValue = ''
  $('leave').showModal()
})
$('leave').addEventListener('close', () => $('leave').returnValue === 'yes' && goHome())
for (const node of document.querySelectorAll('[data-leave]')) node.addEventListener('click', () => goHome())
for (const node of document.querySelectorAll('[data-open]'))
  node.addEventListener('click', () => {
    if (node.dataset.open === 'scores') drawScores()
    $(node.dataset.open).showModal()
  })
for (const kind of ['music', 'effects']) {
  const slider = $(kind), show = () => ($(`${kind}-level`).textContent = slider.value)
  slider.value = Math.round(sound.levels[kind] * 100)
  show()
  slider.addEventListener('input', () => {
    sound.volume(kind, slider.value / 100)
    show()
  })
}
$('effects').addEventListener('change', () => sound.effect('turn')) // to hear the new level
function openMixer(open) {
  $('mixer').hidden = !open
  $('volume').setAttribute('aria-expanded', String(open))
}
click('volume', () => openMixer($('mixer').hidden))
addEventListener('pointerdown', event => event.target.closest('#sound') || openMixer(false))

addEventListener('keydown', event => {
  sound.unlock()
  if (event.key === 'Escape' && !$('mixer').hidden) {
    openMixer(false)
    return $('volume').focus()
  }
  const busy = event.target.closest?.('input') || document.querySelector('dialog[open]') || $('hud').hidden
  if (busy || event.ctrlKey || event.metaKey || event.altKey) return
  const onButton = event.target.closest?.('button')
  const keys = {
    r: () => table.canDraw && command({type: 'draw_stock'}),
    p: () => table.canDraw && command({type: 'draw_discard'}),
    b: () => table.meldChosen(),
    d: () => table.discardChosen(),
    o: () => table.sort(),
    ArrowLeft: () => table.moveCursor(-1),
    ArrowRight: () => table.moveCursor(1),
    ' ': () => !onButton && table.toggleCursor(),
    Escape: () => table.clearSelection()
  }
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key
  if (/^[1-9]$/.test(key)) table.layOffChosen(Number(key) - 1)
  else if (keys[key]) keys[key]()
  else return
  if (key.startsWith('Arrow')) announce(table.hand.entries[table.cursor]?.card.label.trim() ?? '')
  if (!onButton) event.preventDefault()
})
addEventListener('pointerdown', () => sound.unlock())
addEventListener('click', event => event.target.closest('button') && sound.effect('button'))
addEventListener('beforeunload', event => {
  if (session && room.isHost && state && state.phase !== 'game_over') event.preventDefault()
})
addEventListener('hashchange', () => {
  const code = codeFromLink(location.href)
  if (code && !session) $('code').value = code
})

// ─── Home screen ──────────────────────────────────────────────────────────────

const wantsToWatch = () => document.querySelector('#role input:checked').value === 'watch'

function showRole() {
  const watch = wantsToWatch()
  for (const id of ['fighters', 'name-field']) $(id).hidden = watch
  $('watch-text').hidden = !watch
  $('name').disabled = watch // or the empty name would stop the form
  $('notice').textContent = ''
}

const chosenFighter = () => document.querySelector('#roster input:checked')?.value ?? FIGHTER_IDS[0]

function describeFighter() {
  const {name, from} = FIGHTERS[chosenFighter()]
  $('fighter-name').replaceChildren(name, ' ', el('small', {textContent: from}))
}

function buildHome() {
  const saved = remember('fighter')
  const favorite = FIGHTER_IDS.includes(saved) ? saved : FIGHTER_IDS[Math.floor(Math.random() * FIGHTER_IDS.length)]
  $('roster').replaceChildren(...FIGHTER_IDS.map(id => el('label', {},
    el('input', {type: 'radio', name: 'fighter', value: id, checked: id === favorite, ariaLabel: FIGHTERS[id].name}),
    picture(fighterBust(id)))))
  $('roster').addEventListener('change', () => {
    remember('fighter', chosenFighter())
    sound.effect('select')
    describeFighter()
  })
  describeFighter()
  $('role').addEventListener('change', () => {
    sound.effect('select')
    showRole()
  })
  showRole()
  $('name').value = remember('name')
  $('code').value = codeFromLink(location.href)
  const art = logo()
  Object.assign($('logo'), {width: art.width, height: art.height})
  $('logo').getContext('2d').drawImage(art, 0, 0)
}

// ─── Drawing loop ─────────────────────────────────────────────────────────────

const pen = stage.getContext('2d', {alpha: false})
let ratio = 1

function resize() {
  ratio = Math.min(2, devicePixelRatio || 1)
  stage.width = Math.round(innerWidth * ratio)
  stage.height = Math.round(innerHeight * ratio)
  const height = selector => document.querySelector(selector).offsetHeight
  table.resize(innerWidth, innerHeight, {top: height('.top'), bottom: height('.actions')})
}

let last = 0
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000)
  last = now
  pen.setTransform(ratio, 0, 0, ratio, 0, 0)
  $('hud').classList.toggle('presenting', Boolean(table.stage.intro))
  scene.draw(pen, innerWidth, innerHeight, now / 1000, table.ringside)
  table.frame(pen, dt, now / 1000)
  requestAnimationFrame(frame)
}

addEventListener('resize', resize)
try {
  await Promise.all([loadFont(), loadImages()])
} catch (error) {
  toast('No se pudieron cargar los dibujos. Recargá la página.', 'error')
  throw error
}
buildHome()
show('home')
requestAnimationFrame(frame)
