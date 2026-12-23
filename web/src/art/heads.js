// Faces, in units where a head is 24 tall, centered on (0, 0), turned three
// quarters to the right.

import {material} from './sculpt.js'

const INK = '#12041f'
const WHITE = '#fdf6ff'
export const gold = material('#f2b21c', {deep: '#5a1c10', gloss: 0.5})
export const black = material('#2c2440', {gloss: 0.5, light: '#cfd4ff'})
const lens = material('#ff2e88', {deep: '#3a0a5a', light: '#7df3ff', gloss: 0.7})
const mirror = material('#29b8e8', {deep: '#1b1466', light: '#ffffff', gloss: 0.8})

const JAW = {
  man: [[-8, -7], [-3, -12], [4, -12], [8.4, -8], [9.2, -4], [8.4, -1.4], [9.2, 1.6], [8.6, 5.6], [7, 10], [4, 12.4], [0, 12], [-5, 8], [-7.4, 3]],
  woman: [[-7.6, -7], [-3, -12], [4, -12], [8, -8], [8.6, -4], [7.9, -1.4], [8.6, 1.4], [7.4, 5.6], [5.4, 9.6], [3.4, 11.2], [0.6, 10.4], [-4.4, 6.4], [-6.8, 2]]
}

/** Skull, ear, nose, eyes and mouth. */
export function face(s, skin, {sex = 'man', iris = '#4a2a18', brow = '#2a1420', lips, shades, smile = 1, tough = 0} = {}) {
  s.ball(skin, [-7.4, 0.8], 2.3, 3.5, {turn: -10})
  s.crease([[-7.8, -1], [-6.8, 0.8], [-7.6, 2.4]], 0.9, 0.35)
  s.slab(skin, JAW[sex], {bevel: 6, lift: 0.11})
  s.crease([[-5.4, 3.4], [-1.6, 5.6], [0.4, 9]], 1.8, sex === 'man' ? 0.16 : 0.08) // cheek
  s.crease([[2.4, 10.4], [5.4, 10.2]], 1, 0.12)
  if (!shades) {
    s.crease([[-2.6, -2.2], [1.8, -2.4]], 1.6, 0.24)
    s.crease([[5.4, -2.4], [8, -2.2]], 1.4, 0.24)
    for (const [x, wide] of [[-0.4, 2.3], [6.6, 1.6]]) {
      s.ball(WHITE, [x, -0.7], wide, 1.35, {edge: false, cast: 0})
      s.ball(iris, [x + 0.7, -0.7], Math.min(1.15, wide * 0.6), 1.3, {edge: false, cast: 0})
      s.ball(INK, [x + 0.8, -0.7], 0.6, 0.8, {edge: false, cast: 0})
      if (s.scale > 1.6) s.ball(WHITE, [x + 0.3, -1.3], 0.38, 0.38, {edge: false, cast: 0})
      s.line(INK, [[x - wide, -0.9], [x - wide * 0.3, -2.2], [x + wide * 0.6, -2.2], [x + wide, -1.2]], sex === 'man' ? 0.42 : 0.55)
      if (sex === 'woman') s.line(INK, [[x - wide, -1.1], [x - wide - 1, -2]], 0.4)
    }
    const drop = tough * 1.3
    s.line(brow, [[-3.4, -3.9], [-0.6, -4.7 + drop * 0.4], [2.1, -3.7 + drop]], sex === 'man' ? 0.85 : 0.55)
    s.line(brow, [[5, -3.7 + drop], [7, -4.6 + drop * 0.4], [8.7, -3.9]], sex === 'man' ? 0.75 : 0.5)
  }
  // Nose: a lit bridge, a round tip and the shadow under it.
  s.crease([[3, -2], [2.6, 2.6]], 1, 0.2)
  s.crease([[4.4, -2.4], [5, 2.4]], 0.9, -0.24)
  s.ball(skin, [4.6, 2.6], 1.7, 1.35, {edge: false, cast: 0.25, lift: 0.06})
  s.crease([[2.8, 3.9], [5.8, 4]], 0.8, 0.45)
  if (lips) {
    s.slab(lips, [[1.6, 6.8], [3.6, 5.9], [4.6, 6.3], [5.6, 5.9], [7, 6.8], [4.6, 8.4]], {bevel: 1.4, edge: false, cast: 0.1})
    s.line('#4a0826', [[1.7, 6.9], [4.6, 7.1], [6.9, 6.8]], 0.3)
  } else {
    s.line('#4a1420', [[1.4, 7 - smile * 0.4], [4, 7.5], [7, 6.8 - smile * 0.6]], 0.45)
    s.crease([[2.6, 8.7], [5.6, 8.6]], 0.8, 0.22)
  }
  if (shades) glasses(s, shades)
}

function glasses(s, what) {
  s.line(INK, [[-7.6, -2], [-3, -2.4]], 0.6)
  s.slab(what, [[-3.8, -3.4], [2.8, -3.4], [2.5, 0.4], [0.6, 2], [-2.4, 1.6]], {bevel: 2, sharp: true})
  s.slab(what, [[4.6, -3.4], [9.8, -3.4], [9.4, 0.4], [7.6, 1.8], [5.4, 1]], {bevel: 2, sharp: true})
  s.line(INK, [[-4, -3.6], [9.8, -3.6]], 0.55)
  for (const x of [-1.8, 6.2]) s.line(WHITE, [[x, -2.2], [x - 1, -0.6]], 0.4)
}

/** Hair as tapered locks: each is [start, bend, end, thickness]. */
function locks(s, what, list) {
  for (const [a, b, c, r] of list) s.tube(what, [[...a, r], [...b, r * 0.85], [...c, r * 0.18]], {cast: 0.2, strands: r > 2 ? 7 : 0})
}

// ─── The six heads ────────────────────────────────────────────────────────────

export const HEADS = {
  loba: {
    back(s) {
      const mane = material('#d9d2f5', {deep: '#2d1c6e'})
      locks(s, mane, [
        [[-4, -9], [-13, -5], [-19, 3], 4], [[-5, -5], [-14, 2], [-20, 13], 4.4], [[-4, 0], [-12, 9], [-17, 21], 4.6],
        [[-3, 4], [-8, 14], [-10, 25], 4.4], [[0, 6], [-2, 15], [-3, 23], 3.8]
      ])
    },
    front(s, {skin}) {
      const mane = material('#d9d2f5', {deep: '#2d1c6e'})
      const muzzle = material('#efe9ff', {deep: '#3a2a80'})
      const inner = material('#ff5f9e', {deep: '#5a0f4a'})
      s.slab(skin, [[1.6, -9], [8.6, -24], [11.4, -6]], {bevel: 3, sharp: true}) // far ear
      s.slab(skin, [[-10, -4], [-8.4, -27], [3.6, -9]], {bevel: 3.6, sharp: true})
      s.slab(inner, [[-7, -8], [-7.2, -21], [0.4, -9.4]], {bevel: 2.4, sharp: true})
      s.ball(skin, [-0.4, -1.6], 9.4, 9.6)
      locks(s, muzzle, [[[-5, 1], [-6, 7], [-9, 11], 2.6], [[-3, 4], [-3, 9], [-5, 14], 2.8], [[0, 6], [0.6, 10], [-0.6, 15], 2.6]])
      s.slab(muzzle, [[1, 3], [9, 2.4], [17, 3.6], [17.6, 6], [12, 8.8], [5, 10.4], [0, 8]], {bevel: 3.6})
      s.slab(skin, [[2, -4], [8, -2.6], [16.4, 1], [18.4, 3], [17, 4.8], [9, 4.4], [2, 5]], {bevel: 3.2, cast: 0.1})
      s.slab(black, [[15, 0.8], [18.6, 1], [19.6, 3], [17.6, 4.8], [15.6, 3.4]], {bevel: 1.6})
      s.line(INK, [[17, 5.4], [12.6, 7.2], [6.4, 7]], 0.5)
      s.slab(WHITE, [[12.8, 6.8], [14.4, 6.4], [13.8, 9]], {sharp: true, edge: false, cast: 0})
      s.slab(mirror, [[-6.4, -5.8], [10.6, -5], [11.4, -1.6], [6.4, 0.6], [3.6, -1.4], [-0.4, 1], [-5.4, -0.6]], {bevel: 2.4, sharp: true})
      s.line(INK, [[-9, -4.8], [-6.4, -6], [10.8, -5.2]], 0.6)
      s.line(WHITE, [[-3, -4], [-4.4, -1.6]], 0.5)
      s.line('#ff7ab8', [[-4.8, -0.8], [-0.6, 0.6], [3.4, -1.8], [6.4, 0.2]], 0.35)
      locks(s, mane, [[[-5, -8], [-11, -7], [-16, 0], 3], [[1, -10], [-2, -13.6], [-6, -11], 2.4], [[0, -10], [4.6, -13], [9, -8], 2.4], [[-6, -4], [-10, 2], [-11, 9], 2.8]])
    }
  },
  tito: {
    hair: material('#7a3d1c', {deep: '#1f0a2e', light: '#ffce7a'}),
    back(s) {
      locks(s, this.hair, [
        [[-3, -6], [-11, 0], [-14, 11], 4.4], [[-4, -2], [-10, 8], [-15, 19], 4.4], [[-3, 2], [-7, 12], [-10, 22], 4.2], [[-2, 4], [-3, 13], [-4, 20], 3.6]
      ])
    },
    front(s, {skin}) {
      face(s, skin, {iris: '#2a6a9a', brow: '#3a1a10', tough: 0.5, smile: 1.6})
      s.crease([[1.4, 10.6], [6, 10.4]], 1.6, 0.16)
      locks(s, this.hair, [[[-5, -8], [-9.4, -3], [-9, 4], 3], [[-5, -9], [-11, -7], [-13, 0], 2.8]])
      s.slab(this.hair, [[-9, -4], [-9, -12], [-2, -17], [6, -16.4], [10.6, -11], [9.4, -7.4], [2, -8.4], [-4, -7.4]], {bevel: 4})
      locks(s, this.hair, [
        [[-7, -9], [-12, -8], [-15, -1], 3], [[-7, -12], [-13, -14], [-17, -8], 2.8], [[-5, -14], [-9, -19], [-14, -17], 2.6], [[-3, -14], [-2, -21], [3, -23], 2.8],
        [[0, -14], [5, -20], [11, -19], 2.8], [[2, -13], [9, -16], [14, -12], 2.8], [[1, -11], [7, -12], [11, -6.6], 2.4], [[-3, -11], [2, -11.6], [5, -6.4], 2]
      ])
      const band = material('#19c8e6', {deep: '#1a2a80', light: '#ffffff'})
      s.tube(band, [[-8.6, -5.4, 1.5], [0, -7.6, 1.5], [9.2, -6.8, 1.3]], {cast: 0.2})
      s.line(WHITE, [[-8, -5.6], [0, -7.7], [9, -6.9]], 0.35)
      locks(s, band, [[[-8.4, -5], [-14, -3], [-17, 2], 1.3], [[-8.4, -4.6], [-12, 0], [-13, 6], 1.2]])
    }
  },
  roxy: {
    hair: material('#ff4f9e', {deep: '#4a0a5e', light: '#ffd9c0'}),
    curls(s, list) {
      for (const [x, y, r] of list) {
        s.ball(this.hair, [x, y], r)
        s.crease([[x - r * 0.6, y + r * 0.2], [x, y + r * 0.62], [x + r * 0.7, y + r * 0.1]], 0.9, 0.3)
        s.crease([[x - r * 0.3, y - r * 0.4], [x + r * 0.5, y - r * 0.3]], 0.8, -0.2)
      }
    },
    back(s) {
      this.curls(s, [[-8, 14, 5.4], [-13, 10, 5.4], [-4, 11, 5], [-15, 3, 5.8], [10, 5, 4.2], [11, -1, 4.6], [-14, -5, 6], [-9, -12, 6.4], [9, -9, 5.6], [-1, -16, 6.4], [6, -15, 5.8]])
    },
    front(s, {skin}) {
      face(s, skin, {sex: 'woman', iris: '#1ba86a', brow: '#a81a62', lips: material('#e0144f', {gloss: 0.4}), tough: 0.2})
      s.crease([[-3.6, 3.6], [-0.4, 4.6]], 2, -0.06)
      for (const x of [-0.4, 6.6]) s.line('#26c9f0', [[x - 1.8, -2.9], [x + 1.6, -3.1]], 0.55)
      this.curls(s, [[-9, 5, 3.8], [-9.6, -1, 4.2], [-8, -7, 4.6], [8.6, -9, 3.4], [-3, -10.6, 4.8], [3.4, -11.4, 4.4]])
      s.slab(material('#ffe14a', {deep: '#8a3a10'}), [[-8.6, 5.6], [-5, 5.6], [-6.8, 12.4]], {sharp: true, bevel: 1.5})
      s.tube(material('#19c8e6', {deep: '#1a2a80'}), [[-9, -9.6, 1.5], [-1, -13.6, 1.7], [8, -11.6, 1.3]])
    }
  },
  rey: {
    hair: material('#33203f', {light: '#c9a6e8'}),
    back(s) { s.ball(this.hair, [-3, -1], 9, 10) },
    front(s, {skin}) {
      face(s, skin, {shades: lens, smile: 0.5})
      // Beard, moustache and the gold crown.
      s.slab(this.hair, [[-7.4, 1.6], [-4.6, 5], [-0.4, 6.6], [4, 9.2], [7.6, 6.6], [9, 5], [8.4, 10.4], [5, 14.6], [0, 14], [-5.4, 10]], {bevel: 3})
      s.slab('#5a1626', [[1.8, 7.6], [4.4, 7.9], [7, 7.2], [5, 9]], {edge: false, cast: 0})
      s.line(WHITE, [[2.4, 7.8], [6.4, 7.6]], 0.35)
      s.tube(this.hair, [[4.4, 5.2, 1.5], [1.6, 5.8, 1.6], [-1.4, 8, 0.6]], {cast: 0.1})
      s.tube(this.hair, [[4.6, 5.2, 1.4], [7, 5.4, 1.4], [9, 7, 0.5]], {cast: 0.1})
      s.slab(this.hair, [[-8.6, -7], [8.8, -8], [8.2, -5.6], [0, -6.4], [-5.4, -4.4], [-6.4, 2.6], [-8.6, 1]], {bevel: 2})
      s.slab(gold, [[-9.6, -7], [-12, -19], [-6, -13.6], [-1.4, -21.6], [3.4, -14], [9.8, -19.4], [9.6, -8], [0, -6]], {bevel: 3, sharp: true})
      s.tube(gold, [[-9.8, -6.8, 1.6], [0, -5.6, 1.7], [9.8, -7.6, 1.5]])
      for (const [x, y, color] of [[-5.6, -10, '#ff2e62'], [0.6, -10.4, '#23d4ff'], [6.4, -11, '#ff2e62']]) s.ball(material(color, {gloss: 0.8}), [x, y], 1.5, 1.9)
      for (const [x, y] of [[-12, -19.6], [-1.4, -22], [9.8, -20]]) s.ball(gold, [x, y], 1.6)
    }
  },
  punki: {
    hair: material('#9be82a', {deep: '#0f3a4a', light: '#fbffb8'}),
    back() {},
    front(s, {skin}) {
      const shaved = material('#4a4460', {light: '#a8a0c8'})
      // The mohawk goes behind the skull.
      locks(s, this.hair, [
        [[-7, -3], [-15, -4], [-22, 2], 3], [[-7, -6], [-16, -10], [-23, -9], 3.4], [[-5, -8], [-13, -17], [-19, -21], 3.6],
        [[-2, -9], [-6, -20], [-8, -28], 3.8], [[2, -10], [3, -20], [5, -28], 3.6], [[5, -9], [11, -16], [16, -21], 3]
      ])
      face(s, skin, {sex: 'woman', iris: '#8a4ad8', brow: '#2a1420', lips: material('#5e1048', {gloss: 0.3}), tough: 1.2})
      s.slab(shaved, [[-8.4, 1], [-8.8, -7], [-3, -12.4], [4, -12.4], [1, -8.6], [-3, -6.4], [-5.2, -1.6], [-6, 2.4]], {bevel: 3, edge: false})
      s.crease([[-2, -3.4], [2.4, -1.6]], 1.4, 0.24)
      locks(s, this.hair, [[[-4, -10], [-3, -17], [-1, -21], 2.8], [[1, -11], [5, -16], [10, -15], 2.8], [[2, -11], [7, -12], [9.4, -7], 2.2]])
      for (const y of [-1.4, 0.6, 2.6]) s.ball(gold, [-8.6 + Math.abs(y) * 0.2, y], 0.7, 0.7, {edge: false, cast: 0})
      s.ball('#dfe6ff', [6, 3.6], 0.5, 0.5, {edge: false, cast: 0})
      s.line(INK, [[1.4, 1.2], [0.6, 3.4]], 0.4) // running eyeliner
    }
  },
  turbo: {
    back(s) { s.ball(black, [-3, -1], 8.8, 9.4) },
    front(s, {skin}) {
      const cap = material('#f0247a', {deep: '#3a0a5a'})
      const pads = material('#22c4ea', {deep: '#1a1a70', gloss: 0.4})
      face(s, skin, {iris: '#3a1a10', brow: '#1a0a18', smile: 2.4})
      s.slab(WHITE, [[2, 7], [4.4, 7.4], [7, 6.6], [6, 8.2], [3.4, 8.4]], {edge: false, cast: 0})
      s.slab(black, [[-8, -5], [-2, -8], [-4, -3], [-5.4, 2], [-7.4, 1]], {bevel: 2, edge: false})
      s.tube(cap, [[-7, -6.4, 2.2], [-13, -3.6, 1.8], [-17.6, 0.6, 1]]) // worn backwards
      s.slab(cap, [[-9.6, -5], [-9.4, -12], [-3, -17], [4, -16.6], [9.4, -11], [9.6, -6.6], [1, -7.6]], {bevel: 6})
      s.crease([[-3, -16.6], [-4, -8]], 0.8, 0.2)
      s.crease([[4, -16.4], [6, -8]], 0.8, 0.2)
      s.tube(material('#ffe14a', {deep: '#8a3a10'}), [[-9.4, -5, 1.2], [0, -7.4, 1.2], [9.6, -6.6, 1.1]])
      s.ball(cap, [0.6, -17], 1.2, 0.9)
      s.tube(black, [[-7.4, -2, 1.1], [-8, -12, 1.1], [-1, -18.6, 1.2], [5, -17, 1]], {cast: 0.1})
      s.ball(black, [-7.4, 1], 3.4, 5)
      s.ball(pads, [-7, 1], 2.4, 3.8)
      s.ball(black, [-6.8, 1], 1, 1.7, {edge: false, cast: 0})
    }
  }
}
