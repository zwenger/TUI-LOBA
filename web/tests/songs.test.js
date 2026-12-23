import test from 'node:test'
import assert from 'node:assert/strict'
import {SONGS, compile, pitch} from '../src/audio/songs.js'

test('note names map to MIDI pitches', () => {
  assert.equal(pitch('a4'), 69)
  assert.equal(pitch('c#5'), 73)
  assert.throws(() => pitch('h4'))
})

for (const [name, song] of Object.entries(SONGS))
  test(`"${name}" compiles, with every part complete and in range`, () => {
    for (const part of ['bass', 'arp', 'kick', 'snare', 'hat']) assert.equal(song[part].length, 16, part)
    const {steps, events} = compile(song)
    assert.ok(steps >= 256 && steps % 64 === 0)
    const voices = new Set()
    for (const event of events.flat()) {
      voices.add(event.voice)
      for (const note of event.notes ?? (event.note ? [event.note] : [])) assert.ok(note >= 26 && note <= 96, `${event.voice} ${note}`)
    }
    assert.deepEqual([...voices].sort(), ['arp', 'bass', 'hat', 'kick', 'lead', 'pad', 'snare', 'tom'])
  })

test('a lead that does not fill the song is rejected', () => {
  assert.throws(() => compile({...SONGS.title, lead: 'a4:4'}), /lead lasts 4/)
})
