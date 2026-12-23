// The cast: six original characters on one jointed skeleton. A pose is a set of
// angles, so moving between two poses is just blending numbers. Every frame is
// painted once and kept.

import {HEADS, black, gold} from './heads.js'
import {Sculpt, material} from './sculpt.js'

export const FRAME_W = 176
export const FRAME_H = 172
const FLOOR = 168
const STEPS = 4 // in-between frames from one pose to the next

// Angles in degrees: 0 hangs straight down, 90 points forward, 180 straight up.
// Limbs are [upper, lower]; "near" ones are closer to the viewer. `up` lifts the
// feet off the floor.
const POSES = {
  idle: {x: 80, up: 0, lean: 3, near: [-32, 34], far: [34, 128], legNear: [-13, -17], legFar: [24, 2]},
  breathe: {x: 80, up: 0, lean: 6, near: [-36, 40], far: [30, 122], legNear: [-18, -24], legFar: [31, -4]},
  punch: {x: 86, up: 0, lean: 22, near: [84, 92], far: [40, 134], legNear: [-36, -44], legFar: [48, 4]},
  kick: {x: 74, up: 0, lean: -24, near: [-52, 24], far: [30, 118], legNear: [4, -6], legFar: [102, 98]},
  rise: {x: 82, up: 16, lean: 2, near: [168, 176], far: [40, 120], legNear: [-10, -46], legFar: [64, -34]},
  power: {x: 80, up: 0, lean: 16, near: [78, 100], far: [66, 112], legNear: [-40, -48], legFar: [50, -4]},
  hit: {x: 72, up: 0, lean: -20, near: [-46, -6], far: [44, 74], legNear: [-6, -30], legFar: [34, 16]},
  win: {x: 82, up: 0, lean: -3, near: [-152, -172], far: [140, 168], legNear: [-13, -8], legFar: [15, 6]},
  ko: {x: 88, up: 0, lean: -84, near: [-108, -92], far: [-80, -112], legNear: [70, 84], legFar: [84, 94]}
}
const PORTRAIT = {x: 80, up: 0, lean: 2, near: [-24, 66], far: [38, 140], legNear: [-10, -10], legFar: [16, 4]}

const SKULL = [85, 36] // where that pose puts the head

const SHAPES = {
  man: {neck: 5.4, arm: 6, fore: 4.8, thigh: 9, near: -14.4, far: 12, head: 1.12,
    torso: [[-4, -10], [8, -10], [22, -14.4], [34, -17], [40, -13], [45, -5], [45, 4], [40, 11], [34, 14.4], [22, 13], [8, 9.6], [-4, 10]]},
  woman: {neck: 3.8, arm: 4.1, fore: 3.4, thigh: 8.8, near: -11.4, far: 9.2, head: 1.1,
    torso: [[-6, -10.6], [2, -10.4], [13, -7], [24, -10], [35, -12.6], [40, -9.6], [44, -4], [44, 3], [40, 8], [34, 11], [27, 13], [20, 9.6], [12, 6.6], [2, 9.4], [-6, 10.6]]},
  big: {neck: 6.6, arm: 8, fore: 6.4, thigh: 11.4, near: -19, far: 16, head: 1.16,
    torso: [[-6, -14], [8, -17], [22, -19], [34, -21], [41, -16], [46, -6], [46, 5], [41, 14], [34, 18], [22, 21], [8, 20], [-6, 14]]}
}

const cloth = (color, extra) => material(color, extra)
const shoe = material('#f3efff', {deep: '#3a2a78'})
const denim = cloth('#e4e6f7', {deep: '#33287a'})
const leather = material('#33283f', {deep: '#0e0520', light: '#dfe3ff', gloss: 0.55})

export const FIGHTERS = {
  loba: {
    name: 'LA LOBA', from: 'LUNA LLENA', quote: 'LA MANADA SIEMPRE CORTA PRIMERO.', shape: 'woman',
    skin: material('#8b74dc', {deep: '#1e0f55', light: '#f0e4ff'}), sleeve: material('#e3186c', {deep: '#33084a', light: '#ffd0b8', gloss: 0.35}), rolled: true,
    pants: material('#3b2a5c', {deep: '#0e0520', light: '#b8b0ff', gloss: 0.4}), shoes: material('#ffd23a', {deep: '#6a1f1a'}),
    torso(s, T, {sleeve}) {
      s.slab(black, [T(-5, -10), T(10, -7), T(38, -8), T(40, 7), T(26, 12), T(10, 6), T(-5, 10)], {bevel: 6})
      s.slab(this.skin, [T(34, -2), T(45, -4), T(45, 4), T(35, 7)], {bevel: 4, edge: false})
      s.slab(sleeve, [T(6, -8.6), T(20, -10.4), T(35, -14), T(43, -8), T(44, -3), T(30, 0), T(14, -1.6), T(5, -2)], {bevel: 5})
      s.slab(sleeve, [T(7, 5.6), T(16, 6.4), T(27, 11), T(38, 6), T(42, 5), T(41, 9.6), T(33, 13), T(26, 14.6), T(14, 9), T(7, 8)], {bevel: 3})
      s.line('#ffc2dc', [T(8, -2.4), T(29, -0.8), T(42, -3.6)], 0.4)
      for (const a of [11, 16, 21, 26]) s.ball(gold, T(a, -3.6), 0.8, 0.8, {edge: false, cast: 0})
      belt(s, T, gold, 10)
    }
  },
  tito: {
    name: 'TITO SINTE', from: 'GARAJE DE QUILMES', quote: 'TE FALTÓ RITMO, PIBE.', shape: 'man',
    skin: material('#eda578', {deep: '#4a1040'}), sleeve: material('#2f6df0', {deep: '#150a55', light: '#d6f4ff', gloss: 0.4}),
    pants: denim, shoes: material('#ff3d86', {deep: '#4a0a50'}),
    torso(s, T, {sleeve}) {
      s.slab(shoe, [T(-4, -9), T(20, -8), T(42, -4), T(42, 6), T(20, 11), T(-4, 9)], {bevel: 7})
      s.crease([T(33, -5), T(29, 2), T(33, 9)], 1.8, 0.2)
      for (const [a, color] of [[19, '#ff2e88'], [15.6, '#ffb52e'], [12.2, '#19c8e6']]) s.line(color, [T(a, -8), T(a - 1, 2), T(a, 11)], 1.1, {only: shoe})
      s.slab(sleeve, [T(-2, -11), T(20, -14.6), T(35, -17), T(45, -7), T(44, -4), T(28, -4.6), T(-2, -5)], {bevel: 5})
      s.slab(sleeve, [T(-2, 6), T(24, 8.4), T(43, 5), T(40, 11.6), T(33, 15), T(20, 13.4), T(-2, 10.6)], {bevel: 3})
      s.line('#bfe9ff', [T(0, -5.6), T(28, -5.4), T(42, -4.8)], 0.45)
      s.tube(sleeve, [[...T(44, -6), 2.4], [...T(40, -3), 1.8]])
      belt(s, T, black, 10)
    },
    over(s, T) { // a keytar slung across the hip
      const [x, y] = T(4, 4)
      s.at([x, y], -24, 1, () => {
        const red = material('#ff2e72', {deep: '#4a0a5a', gloss: 0.5})
        s.tube(black, [[16, -1.6, 1.8], [44, -4, 1.5]])
        s.slab(black, [[41, -7], [50, -7.4], [51, -1.6], [42, -1.4]], {sharp: true, bevel: 2})
        s.slab(red, [[-19, -7], [17, -6], [20, 0], [15, 6], [-15, 8], [-22, 3]], {bevel: 3, sharp: true})
        s.slab('#fdf6ff', [[-14, 0.4], [14, 0.4], [13, 5], [-13, 6]], {sharp: true})
        for (let i = 0; i < 9; i++) s.line('#1a0a30', [[-11.6 + i * 3, 0.6], [-11.6 + i * 3, i % 3 === 2 ? 5 : 3]], i % 3 === 2 ? 0.25 : 0.7)
        for (const [i, c] of ['#ffe14a', '#23d4ff', '#9be82a'].entries()) s.ball(c, [-12 + i * 4, -3.4], 1, 1, {edge: false, cast: 0})
      })
    }
  },
  roxy: {
    name: 'ROXY VOLT', from: 'TELE COLOR', quote: 'APAGÁ LAS LUCES CUANDO SALGAS.', shape: 'woman',
    skin: material('#ffb48c', {deep: '#5a1048'}), pants: material('#d62fc0', {deep: '#33085e', light: '#ffd6f4', gloss: 0.35}),
    shoes: shoe, warmers: material('#ffd23a', {deep: '#7a2418'}), glove: material('#ffd23a', {deep: '#7a2418'}),
    torso(s, T) {
      const teal = material('#0fbfae', {deep: '#0d2468', light: '#e6fff0', gloss: 0.35})
      s.slab(teal, [T(-7, -9), T(2, -10.4), T(13, -7), T(24, -10), T(33, -11.6), T(34, -4), T(31, 2), T(33, 8), T(27, 13), T(20, 9.6), T(12, 6.6), T(2, 9.4), T(-7, 9)], {bevel: 6})
      s.tube(teal, [[...T(33, -8), 1.4], [...T(42, -8), 1.2]], {cast: 0.1})
      s.tube(teal, [[...T(32, 7), 1.3], [...T(41, 6), 1.1]], {cast: 0.1})
      s.crease([T(24, -7), T(21.6, 0), T(24, 8)], 1.8, 0.22)
      s.slab('#fff04a', [T(31, 3), T(21, -3), T(22, 1), T(12, -2), T(24, 4), T(22, 0.6)], {sharp: true, edge: false, only: teal})
      belt(s, T, gold, 9)
    }
  },
  rey: {
    name: 'DON REY', from: 'BOLICHE EL TRONO', quote: 'LA CASA INVITA. A PERDER.', shape: 'big',
    skin: material('#a8613f', {deep: '#33102e'}), sleeve: material('#f4ecff', {deep: '#3f2f86'}), full: true,
    pants: material('#f4ecff', {deep: '#3f2f86'}), flare: 3, shoes: material('#2c1a40', {gloss: 0.7, light: '#ffffff'}), ring: true,
    torso(s, T, {sleeve, skin}) {
      const silk = material('#8a2be2', {deep: '#200a55', light: '#ffc9ff', gloss: 0.45})
      s.slab(silk, [T(-4, -10), T(20, -12), T(44, -6), T(44, 6), T(20, 18), T(-4, 13)], {bevel: 9})
      s.slab(skin, [T(45, -5), T(45, 5), T(24, 5)], {bevel: 3, edge: true})
      s.tube(gold, [[...T(44, -5), 1], [...T(31, 3), 1.2], [...T(44, 6), 1]], {cast: 0.2})
      s.ball(gold, T(29, 3.4), 2.8)
      s.slab(sleeve, [T(-8, -15), T(8, -18), T(22, -20), T(35, -21), T(45, -8), T(30, -4), T(10, -3), T(-8, -7)], {bevel: 7})
      s.slab(sleeve, [T(-8, 11), T(10, 14), T(32, 8), T(45, 6), T(41, 14), T(33, 18.6), T(20, 21.6), T(4, 20.6), T(-8, 15)], {bevel: 5})
      s.slab(sleeve, [T(45, -8), T(30, -9), T(26, -3), T(12, -3)], {bevel: 2.4, sharp: true}) // lapel
      s.crease([T(12, -4), T(8, -12), T(2, -15)], 1.4, 0.16)
      s.ball(material('#ff2e62'), T(33, -11), 2.2)
      s.ball(gold, T(8, -4.6), 1, 1)
      belt(s, T, gold, 12)
    }
  },
  punki: {
    name: 'LA PÚA', from: 'SÓTANO 77', quote: 'BAJÁ TRES Y LLORÁ.', shape: 'woman',
    skin: material('#f7c9ae', {deep: '#4f1a58'}), pants: material('#b81738', {deep: '#26062e', light: '#ffc0a0'}), tartan: true,
    shoes: leather, boots: true, cuff: true,
    torso(s, T) {
      const shirt = material('#e8e2f4', {deep: '#33246a'})
      s.slab(shirt, [T(6, -7), T(36, -8), T(41, -5), T(41, 6), T(27, 12.6), T(12, 6.6), T(6, 7)], {bevel: 6})
      s.crease([T(25, -6), T(22, 1), T(25, 9)], 1.6, 0.2)
      s.slab('#e3186c', [T(30, 0), T(29, 8), T(21, 5), T(18, 7), T(19, 0)], {sharp: true, edge: false, only: shirt})
      s.slab(leather, [T(4, -8), T(14, -7.6), T(24, -10.4), T(36, -14.6), T(44, -7), T(40, -3), T(24, -2.4), T(4, -2)], {bevel: 4})
      s.slab(leather, [T(4, 5), T(14, 6), T(24, 9.6), T(39, 5), T(42, 6), T(37, 12), T(27, 14.6), T(12, 8.4), T(4, 9)], {bevel: 3})
      for (const [a, b] of [[40, -10], [36, -12.4], [31, -11], [38, 9], [33, 11.6]]) s.ball('#eef2ff', T(a, b), 0.95, 0.95, {edge: false, cast: 0})
      s.tube(material('#c9d0ee', {gloss: 0.6}), [[...T(2, -9), 0.7], [...T(-6, -8), 0.7], [...T(-4, 0), 0.7]])
      belt(s, T, leather, 9.6)
    },
    over() {}
  },
  turbo: {
    name: 'TURBO', from: 'PLAZA ONCE', quote: 'REBOBINÁ Y PROBÁ DE NUEVO.', shape: 'man',
    skin: material('#7c4529', {deep: '#220a2c', light: '#ffc58a'}), sleeve: material('#ff7f1f', {deep: '#520c40', gloss: 0.3}), full: true, stripe: true,
    pants: material('#ff7f1f', {deep: '#520c40', gloss: 0.3}), shoes: shoe,
    torso(s, T, {sleeve}) {
      s.slab(sleeve, SHAPES.man.torso.map(p => T(...p)), {bevel: 8})
      s.slab('#23c4ea', [T(33, -20), T(33, 18), T(27, 18), T(27, -20)], {sharp: true, edge: false, only: sleeve, cast: 0})
      s.slab('#fdf6ff', [T(27, -20), T(27, 18), T(25, 18), T(25, -20)], {sharp: true, edge: false, only: sleeve, cast: 0})
      s.line('#fff0c0', [T(-3, 2), T(20, 3), T(40, 2)], 0.6)
      s.slab(shoe, [T(45, -4), T(45, 5), T(36, 2)], {sharp: true, bevel: 2})
      s.tube(sleeve, [[...T(45, -6), 2.2], [...T(38, 1), 1.5]])
      s.tube(sleeve, [[...T(45, 6), 2], [...T(38, 3), 1.4]])
      s.crease([T(20, -9), T(16, -2), T(18, 6)], 1.6, 0.18)
      s.crease([T(8, 7), T(5, 0), T(7, -7)], 1.6, 0.2)
      s.tube(gold, [[...T(42, -5), 0.8], [...T(30, 1.6), 0.9], [...T(42, 5), 0.8]])
      s.slab(sleeve, [T(2, -11), T(2, 11), T(-5, 11), T(-5, -11)], {bevel: 2.4})
    }
  }
}
export const FIGHTER_IDS = Object.keys(FIGHTERS)

/** Falls back to a fixed character for players who did not choose (terminal players). */
export const fighterFor = (avatar, seat) => (Object.hasOwn(FIGHTERS, avatar ?? '') ? avatar : FIGHTER_IDS[seat % FIGHTER_IDS.length])

const cache = new Map()
const keep = (key, make) => {
  if (!cache.has(key)) cache.set(key, make())
  return cache.get(key)
}

/** The frame `progress` (0 to 1) of the way from pose `from` to pose `to`, facing right. */
export function fighterFrame(id, from, to, progress) {
  const step = Math.round(Math.max(0, Math.min(1, progress)) * STEPS)
  const key = step === 0 ? `${id}:${from}` : step === STEPS ? `${id}:${to}` : `${id}:${from}>${to}:${step}`
  return keep(key, () => {
    const s = new Sculpt(FRAME_W, FRAME_H)
    paint(s, id, blend(POSES[from], POSES[to], step / STEPS))
    return s.finish({dither: 0})
  })
}

/** A close-up with the head centered on (x, y), `scale` pixels per unit. */
export function closeUp(id, w, h, scale, x, y, finish) {
  const s = new Sculpt(w, h, scale, x - SKULL[0] * scale, y - SKULL[1] * scale)
  paint(s, id, PORTRAIT)
  return s.finish(finish)
}

/** A portrait from the chest up, for the introduction and the character choice. */
export const fighterBust = id => keep(`${id}:bust`, () => closeUp(id, 150, 170, 2.1, 72, 68))

/** A square close-up of the face, for lists and health bars. */
export const fighterFace = id => keep(`${id}:face`, () => closeUp(id, 48, 48, 1.24, 22, 27, {dither: 0}))

function blend(a, b, k) {
  const mix = (x, y) => x + (y - x) * k
  return Object.fromEntries(Object.entries(a).map(([part, v]) => [part, Array.isArray(v) ? v.map((x, i) => mix(x, b[part][i])) : mix(v, b[part])]))
}

const reach = ([x, y], degrees, length) => [x + Math.sin((degrees * Math.PI) / 180) * length, y + Math.cos((degrees * Math.PI) / 180) * length]
const between = ([x0, y0], [x1, y1], k) => [x0 + (x1 - x0) * k, y0 + (y1 - y0) * k]
const THIGH = 35, SHIN = 34, UPPER = 21, FORE = 20

function paint(s, id, pose) {
  const look = FIGHTERS[id], shape = SHAPES[look.shape], head = HEADS[id]
  const down = (a, l) => Math.cos((a * Math.PI) / 180) * l
  const drop = Math.max(...[pose.legNear, pose.legFar].map(([u, l]) => down(u, THIGH) + down(l, SHIN) + 6), 12)
  const hip = [pose.x, FLOOR - pose.up - drop]
  // T maps "up the spine, towards the front" to the canvas.
  const turn = (pose.lean * Math.PI) / 180
  const T = (a, b) => [hip[0] + Math.sin(turn) * a + Math.cos(turn) * b, hip[1] - Math.cos(turn) * a + Math.sin(turn) * b]
  const neck = T(45, 0), skull = T(58, 3)
  const tilt = pose.lean * 0.5

  arm(s, look, shape, T(37, shape.far), pose.far, true, pose.lean > -50)
  s.at(skull, tilt, shape.head, () => head.back(s, look))
  leg(s, look, shape, T(-1, 5), pose.legFar, true)
  leg(s, look, shape, T(-1, -4), pose.legNear, false)
  s.tube(look.skin, [[...T(38, 0), shape.neck + 1.4], [...T(50, 2), shape.neck]], {lift: -0.12})
  s.slab(look.skin, shape.torso.map(p => T(...p)), {bevel: 7})
  look.torso(s, T, look)
  s.crease([neck, T(41, 4)], 3, 0.16)
  s.at(skull, tilt, shape.head, () => head.front(s, look))
  look.over?.(s, T)
  arm(s, look, shape, T(37, shape.near), pose.near, false)
}

function belt(s, T, buckle, half) {
  s.tube(black, [[...T(0, -half), 2], [...T(-1.4, 0), 2.1], [...T(0, half), 2]])
  s.slab(buckle, [T(2, 1), T(2, 6.4), T(-4, 6.4), T(-4, 1)], {sharp: true, bevel: 1.5})
}

function leg(s, look, shape, top, [upper, lower], far) {
  const knee = reach(top, upper, THIGH), ankle = reach(knee, lower, SHIN)
  const r = shape.thigh, wide = look.flare ?? 0, lift = far ? -0.14 : 0
  const out = (from, angle, k, length, side) => reach(reach(from, angle, length * k), angle + 90, side)
  // Shoes first, so the trousers fall over them.
  const flat = Math.abs(lower) < 60
  s.at(ankle, flat ? 0 : 90 - lower - 90, 1, () => {
    s.slab(look.shoes, [[-5.6, -5], [3.6, -5.4], [7.4, -1.6], [14, 0.6], [15.6, 4], [14.6, 5.4], [-6, 5.4], [-7, 1]], {bevel: 3.4, lift})
    s.slab(look.shoes === shoe ? '#8fa0e8' : '#fdf6ff', [[-6.8, 3.6], [15.6, 3.6], [15, 5.8], [-6.4, 5.8]], {sharp: true, edge: false, cast: 0})
    for (const x of [3, 5.4, 7.8]) s.line(look.shoes === shoe ? '#ff2e88' : '#fdf6ff', [[x, -3.4 + (x - 3) * 0.5], [x + 1.8, -2.8 + (x - 3) * 0.5]], 0.4)
  })
  s.tube(look.pants, [
    [...top, r], [...out(top, upper, 0.45, THIGH, 1), r * 0.96], [...knee, r * 0.68],
    [...out(knee, lower, 0.35, SHIN, -1.6), r * 0.7 + wide * 0.4], [...out(knee, lower, 0.86, SHIN, 0), r * 0.5 + wide * 1.6]
  ], {lift})
  // Folds at the hip, the knee and the ankle.
  s.crease([out(top, upper, 0.1, THIGH, r * 0.8), out(top, upper, 0.3, THIGH, -r * 0.4)], 1.5, 0.16)
  s.crease([out(knee, upper, -0.16, THIGH, -r * 0.6), out(knee, lower, -0.02, SHIN, r * 0.4)], 1.4, 0.24)
  s.crease([out(knee, lower, 0.12, SHIN, -r * 0.6), out(knee, lower, 0.04, SHIN, r * 0.5)], 1.2, 0.18)
  s.crease([out(knee, lower, 0.2, SHIN, 1.6), out(knee, lower, 0.7, SHIN, 1)], 1.3, -0.12)
  s.crease([out(top, upper, 0.55, THIGH, r * 0.7), out(top, upper, 0.86, THIGH, -r * 0.3)], 1.1, 0.16)
  s.crease([out(knee, lower, 0.55, SHIN, -r * 0.7), out(knee, lower, 0.78, SHIN, r * 0.4)], 1.1, 0.18)
  s.crease([out(knee, lower, 0.62, SHIN, -r * 0.6), out(knee, lower, 0.86, SHIN, r * 0.4)], 0.9, -0.14)
  if (look.stripe) for (const [side, color] of [[-1, '#fdf6ff'], [2, '#23c4ea']]) s.line(color, [out(top, upper, 0.1, THIGH, side), out(knee, upper, 0, THIGH, side * 0.8), out(knee, lower, 0.85, SHIN, side * 0.8)], 0.8, {only: look.pants})
  if (look.tartan) {
    for (const k of [0.2, 0.45, 0.7, 0.95]) s.line('#ffb52e', [out(top, upper, k, THIGH, -r), out(top, upper, k + 0.04, THIGH, r)], 0.35, {only: look.pants})
    for (const k of [0.25, 0.5]) s.line('#ffb52e', [out(knee, lower, k, SHIN, -r), out(knee, lower, k + 0.04, SHIN, r)], 0.35, {only: look.pants})
    for (const side of [-3.6, 2.4]) s.line('#2a0a2e', [out(top, upper, 0, THIGH, side), out(knee, upper, 0, THIGH, side), out(knee, lower, 0.8, SHIN, side * 0.7)], 0.45, {only: look.pants})
  }
  if (look.boots) {
    s.tube(look.shoes, [[...out(knee, lower, 0.6, SHIN, 0), 5.8], [...out(knee, lower, 0.96, SHIN, 0), 4.8]], {lift})
    for (const k of [0.62, 0.74, 0.86]) s.line('#eef2ff', [out(knee, lower, k, SHIN, 1), out(knee, lower, k, SHIN, 4)], 0.4)
  }
  if (look.warmers)
    for (const k of [0.52, 0.66, 0.8, 0.92]) s.tube(look.warmers, [[...out(knee, lower, k, SHIN, -2.4), 3.4], [...out(knee, lower, k + 0.02, SHIN, 2.4), 3.2]], {lift})
}

function arm(s, look, shape, shoulder, [upper, lower], far, cards) {
  const elbow = reach(shoulder, upper, UPPER), wrist = reach(elbow, lower, FORE)
  const a = shape.arm, f = shape.fore, lift = far ? -0.12 : 0
  const {skin, sleeve} = look
  const hand = reach(wrist, lower, 3.4)
  if (far && cards) fan(s, hand, lower)

  if (look.full) {
    s.tube(skin, [[...between(elbow, wrist, 0.7), f * 0.7], [...wrist, f * 0.62]], {lift})
    s.tube(sleeve, [[...elbow, f * 1.12], [...between(elbow, wrist, 0.5), f * 1.1], [...between(elbow, wrist, 0.86), f * 0.95]], {lift})
  } else {
    s.tube(skin, [[...elbow, f * 0.92], [...between(elbow, wrist, 0.34), f * 1.12], [...wrist, f * 0.64]], {lift})
    s.crease([between(elbow, wrist, 0.2), between(elbow, wrist, 0.8)], f * 0.4, -0.08)
  }
  if (sleeve) {
    s.tube(sleeve, [[...shoulder, a * 1.16], [...between(shoulder, elbow, 0.5), a * 1.02], [...elbow, a * 0.9]], {lift})
    s.crease([reach(between(shoulder, elbow, 0.62), upper + 90, a), reach(between(shoulder, elbow, 0.8), upper - 90, a * 0.5)], 1.2, 0.2)
    s.crease([reach(elbow, upper + 90, a * 0.8), reach(elbow, upper - 90, a * 0.7)], 1.2, 0.18)
    s.crease([reach(between(shoulder, elbow, 0.3), upper - 90, a), reach(between(shoulder, elbow, 0.5), upper + 90, a * 0.4)], 1, 0.2)
    s.crease([reach(between(shoulder, elbow, 0.36), upper - 90, a * 0.8), reach(between(shoulder, elbow, 0.6), upper + 90, a * 0.4)], 0.9, -0.16)
    if (!look.full) s.tube(sleeve, [[...between(shoulder, elbow, 0.92), a], [...between(elbow, wrist, 0.16), a * 0.98]], {lift: lift + 0.05})
    if (look.stripe) for (const [side, color] of [[-1.4, '#fdf6ff'], [1.4, '#23c4ea']]) s.line(color, [reach(shoulder, upper + 90, side), reach(elbow, upper + 90, side), reach(between(elbow, wrist, 0.8), lower + 90, side)], 0.7, {only: sleeve})
  } else {
    s.tube(skin, [[...shoulder, a * 1.14], [...between(shoulder, elbow, 0.5), a * 1.04], [...elbow, a * 0.8]], {lift})
    // Deltoid, biceps and the groove between them.
    s.crease([reach(between(shoulder, elbow, 0.2), upper + 90, a), reach(between(shoulder, elbow, 0.46), upper, 0), reach(between(shoulder, elbow, 0.3), upper - 90, a)], 1.2, 0.26)
    s.crease([reach(between(shoulder, elbow, 0.5), upper + 90, a * 0.5), reach(between(shoulder, elbow, 0.86), upper + 90, a * 0.3)], a * 0.45, -0.14)
    s.crease([reach(between(shoulder, elbow, 0.45), upper - 90, a * 0.35), reach(between(shoulder, elbow, 0.95), upper - 90, a * 0.2)], 0.9, 0.2)
  }
  if (look.cuff) {
    s.tube(leather, [[...between(elbow, wrist, 0.66), f * 0.98], [...between(elbow, wrist, 0.92), f * 0.86]], {lift})
    for (const side of [-2, 0.6, 3]) s.ball('#eef2ff', reach(between(elbow, wrist, 0.8), lower + 90, side), 0.8, 0.8, {edge: false, cast: 0})
  }
  if (look.full && !look.stripe) s.tube(material('#8a2be2', {deep: '#200a55'}), [[...between(elbow, wrist, 0.9), f * 0.86], [...between(elbow, wrist, 0.98), f * 0.84]], {lift})
  fist(s, look.glove ?? skin, hand, lower, shape, lift)
  if (look.ring) s.ball(gold, reach(hand, lower, 3), 1.2, 1, {cast: 0})
}

function fist(s, skin, at, angle, shape, lift) {
  const size = shape === SHAPES.woman ? 0.84 : shape === SHAPES.big ? 1.18 : 1
  s.at(at, 90 - angle, size, () => {
    s.slab(skin, [[-4.6, -4.2], [1, -5.4], [5, -4.4], [6, 0], [5, 4.2], [0, 5.2], [-4.6, 3.6]], {bevel: 4, lift})
    for (const y of [-2.2, 0.4, 2.8]) s.crease([[1.6, y], [5.6, y]], 0.55, 0.34)
    s.tube(skin, [[-2.4, -2.4, 1.9], [1.6, -0.6, 1.8], [2.6, 1.6, 1.3]], {cast: 0.14, lift})
  })
}

/** The cards every player holds. */
function fan(s, [x, y], angle) {
  s.at([x, y], 90 - angle + 90, 1, () => {
    for (const [i, color] of ['#e3186c', '#4a2ad0', '#f07a12', '#0b9484'].entries())
      s.at([0, 2], -34 + i * 22, 1, () => {
        s.slab('#fdf6ff', [[-5, -21], [5, -21], [5, -4], [-5, -4]], {sharp: true, cast: 0})
        s.line('#7a5fb8', [[-5, -21], [-5, -4]], 0.35)
        s.ball(color, [-2.6, -18.4], 1.2, 1.4, {edge: false, cast: 0})
        s.slab(color, [[1, -16], [3.4, -12.6], [1, -9], [-1.4, -12.6]], {sharp: true, edge: false, cast: 0})
      })
  })
}
