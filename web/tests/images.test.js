import {test} from 'node:test'
import assert from 'node:assert/strict'
import {loadImages, picture} from '../src/art/images.js'

/** Replaces the browser's Image; `outcome(file, attempt)` says how each download ends. */
function fakeImages(outcome) {
  const attempts = new Map()
  globalThis.Image = class {
    decode() {
      const file = this.src.split('?')[0].split('/').at(-1)
      attempts.set(file, (attempts.get(file) ?? 0) + 1)
      return outcome(file, attempts.get(file))
    }
  }
  return attempts
}

test('images: one that fails or hangs is asked for again', async () => {
  const attempts = fakeImages((file, attempt) => {
    if (file === 'tito.png' && attempt < 3) return Promise.reject(new Error('network'))
    if (file === 'suits.png' && attempt === 1) return new Promise(() => {})
    return Promise.resolve()
  })
  await loadImages({patience: 20, pause: 1})
  assert.equal(attempts.get('tito.png'), 3)
  assert.equal(attempts.get('suits.png'), 2)
  assert.equal(attempts.get('avenue.webp'), 1)
  assert.ok(picture('tito') && picture('suits') && picture('avenue'))
})

test('images: one that never arrives is reported', async () => {
  const attempts = fakeImages(file => (file === 'rey.png' ? Promise.reject(new Error('gone')) : Promise.resolve()))
  await assert.rejects(loadImages({patience: 20, pause: 1}), /rey\.png/)
  assert.equal(attempts.get('rey.png'), 3)
})
