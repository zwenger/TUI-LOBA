import test from 'node:test'
import assert from 'node:assert/strict'
import {Jukebox} from '../src/audio/jukebox.js'

/** A jukebox over fake storage, with a synth that writes down what it is told. */
function jukebox(saved) {
  const store = new Map(saved === undefined ? [] : [['loba.audio', saved]])
  Object.defineProperty(globalThis, 'localStorage', {configurable: true, value: {getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v)}})
  const calls = []
  const box = new Jukebox()
  box.synth = {volume: (kind, level) => calls.push([kind, level]), effect: name => calls.push(['effect', name])}
  return {box, calls, saved: () => JSON.parse(store.get('loba.audio'))}
}

test('the music starts quiet, behind the effects', () => {
  assert.deepEqual(jukebox().box.levels, {music: 0.15, effects: 0.7})
})

test('moving a volume changes the sound at once and is remembered', () => {
  const {box, calls, saved} = jukebox()
  box.volume('music', 0.25)
  assert.deepEqual(calls, [['music', 0.25]])
  assert.deepEqual(saved(), {music: 0.25, effects: 0.7})
  assert.deepEqual(jukebox(JSON.stringify(saved())).box.levels, {music: 0.25, effects: 0.7})
})

test('effects play unless their volume is zero', () => {
  const {box, calls} = jukebox()
  box.effect('meld')
  box.volume('effects', 0)
  box.effect('discard')
  assert.deepEqual(calls, [['effect', 'meld'], ['effects', 0]])
})

test('the switches saved by earlier versions become volumes', () => {
  assert.deepEqual(jukebox('{"music":false,"effects":true}').box.levels, {music: 0, effects: 0.7})
  assert.deepEqual(jukebox('{"music":true,"effects":false}').box.levels, {music: 0.15, effects: 0})
})

test('damaged settings fall back to the usual levels', () => {
  for (const bad of ['nonsense', 'null', '7', '{"music":"loud","effects":null}']) assert.deepEqual(jukebox(bad).box.levels, {music: 0.15, effects: 0.7}, bad)
  assert.deepEqual(jukebox('{"music":9,"effects":-1}').box.levels, {music: 1, effects: 0})
})
