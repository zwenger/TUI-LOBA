// Original music, written as text. A bar has 16 steps.
//
// Melodic lines are lists of note:length ("a4:2" is an A for two steps) and "-"
// for silence. Drums are one character per step: x plays, X accents, . rests. In
// the bass, x is the root and o the octave above, as if slapped.
// Harmony lists one chord per bar; the bass and arpeggio follow it.

const CHORDS = {
  Am: [45, 0, 3, 7], F: [41, 0, 4, 7], C: [48, 0, 4, 7], G: [43, 0, 4, 7], Em: [40, 0, 3, 7],
  Dm: [38, 0, 3, 7], Bb: [46, 0, 4, 7], Gm: [43, 0, 3, 7], A: [45, 0, 4, 7], D: [38, 0, 4, 7],
  E: [40, 0, 4, 7], B: [47, 0, 4, 7]
}

export const SONGS = {
  title: {
    bpm: 112,
    chords: 'Am Am F G  Am C F E  Am Am F G  Dm F E E',
    bass: 'x.xxx.xxo.xxx.xo',
    arp: '0.1.2.1.3.2.1.2.',
    kick: 'X...x...X...x...',
    snare: '....X.......X...',
    hat: '..x...x...x...xx',
    lead: `-:16 -:16 -:16 -:8 e4:2 g4:2 b4:4
      a4:6 e5:6 d5:4   c5:6 g4:6 e4:4   f4:4 a4:4 c5:6 d5:2   b4:10 g#4:2 b4:4
      a4:3 c5:3 e5:6 d5:2 c5:2   e5:12 -:4   f5:3 e5:3 c5:6 a4:4   b4:3 d5:3 g5:10
      f5:4 e5:4 d5:4 a4:4   c5:4 a4:4 f4:8   e4:4 g#4:4 b4:4 e5:4   d5:4 b4:4 g#4:8`
  },
  lobby: {
    bpm: 104,
    chords: 'Dm Dm Bb Bb  Gm Gm A A  Dm F Bb Gm  Dm Bb A A',
    bass: 'x..x..o.x..x.xo.',
    arp: '0.1.2.3.2.1.2.1.',
    kick: 'X.....x.X.....x.',
    snare: '....X.......X...',
    hat: '..x...x...x...x.',
    lead: `-:16 -:16 -:16 -:16   -:16 -:16 -:16 -:8 e4:4 g4:4
      f4:12 e4:4   a4:12 -:4   d5:6 c5:2 a#4:8   g4:12 -:4
      a4:4 f4:4 d4:8   f4:4 d4:4 a#3:8   c#4:4 e4:4 a4:8   -:16`
  },
  // The match itself: a riff, a climbing answer, a bridge and a run-up.
  fight: {
    bpm: 130,
    chords: 'Em Em C D  Em Em G D  C D Em Em  Am C D D   Am Am Em Em  C C D D  Am Am Em Em  C D B B',
    bass: 'x.ox.xo.x.ox.xoo',
    arp: '0.21.02.1.20.12.',
    kick: 'X..x..X.X..x..x.',
    snare: '....X.......X..x',
    hat: 'x.x.x.x.x.x.x.x.',
    lead: `e5:2 -:2 e5:2 d5:2 e5:2 g5:2 -:2 b4:2   e5:2 -:2 e5:2 d5:2 b4:4 d5:4
      c5:2 -:2 c5:2 e5:2 g5:4 e5:4   f#5:2 -:2 d5:2 f#5:2 a5:6 g5:2
      e5:2 -:2 e5:2 d5:2 e5:2 g5:2 a5:2 b5:2   b5:4 a5:2 g5:2 e5:8
      g5:4 d5:4 b4:4 d5:4   f#5:6 e5:2 d5:8
      c5:4 e5:4 g5:4 b5:4   a5:6 f#5:2 d5:8   b5:4 a5:4 g5:4 f#5:4   e5:12 -:4
      a4:4 c5:4 e5:4 a5:4   g5:8 e5:8   f#5:4 d5:4 a5:4 f#5:4   d5:2 e5:2 f#5:2 g5:2 a5:8
      -:16 -:8 c5:2 b4:2 a4:4   b4:12 -:4   -:16
      -:16 -:8 g4:2 a4:2 c5:4   d5:12 -:4   -:16
      a5:3 g5:3 e5:10   c5:4 e5:4 a4:8   b5:3 a5:3 g5:10   e5:4 g5:4 b4:8
      c5:2 e5:2 g5:2 c6:2 b5:4 g5:4   d5:2 f#5:2 a5:2 d6:2 c6:4 a5:4   b5:8 f#5:8   d#5:4 f#5:4 b5:8`
  },
  // Someone is close to the limit: faster, and it never lets go.
  danger: {
    bpm: 150,
    chords: 'Am Am F G  Am Am Dm E  F G Am C  Dm F E E',
    bass: 'xxoxxxoxxxoxxoxo',
    arp: '0123210301232103',
    kick: 'X...X...X...X.x.',
    snare: '....X..x....X.xx',
    hat: 'x.xxx.xxx.xxx.xx',
    lead: `a5:2 a5:2 -:2 e5:2 g5:2 a5:2 -:4   a5:2 a5:2 -:2 c6:2 b5:4 g5:4   f5:4 a5:4 c6:4 a5:4   b5:6 a5:2 g5:8
      a5:2 a5:2 -:2 e5:2 g5:2 a5:2 -:4   e5:2 g5:2 a5:2 c6:2 b5:8   d6:4 c6:2 a5:2 f5:8   e5:4 g#5:4 b5:8
      c6:4 a5:4 f5:4 a5:4   b5:4 g5:4 d5:4 g5:4   c6:4 b5:2 a5:2 e5:8   g5:4 e5:4 c5:8
      f5:2 a5:2 d6:4 c6:4 a5:4   c6:4 a5:4 f5:8   e5:2 g#5:2 b5:2 e6:2 d6:4 b5:4   g#5:4 b5:4 e6:8`
  }
}

const NOTES = {c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11}

export function pitch(name) {
  const [, letter, sharp, octave] = /^([a-g])(#?)(\d)$/.exec(name) ?? []
  if (!letter) throw new Error(`unknown note "${name}"`)
  return NOTES[letter] + (sharp ? 1 : 0) + (Number(octave) + 1) * 12
}

/** Turns a song's text into {bpm, steps, events: [[{voice, note, length, accent}]]}. */
export function compile({bpm, chords, bass, arp, kick, snare, hat, lead}) {
  const harmony = chords.trim().split(/\s+/).map(name => CHORDS[name])
  const steps = harmony.length * 16
  const events = Array.from({length: steps}, () => [])

  harmony.forEach(([root, ...tones], bar) => {
    events[bar * 16].push({voice: 'pad', notes: tones.map(t => root + 12 + t), length: 16})
    for (let i = 0; i < 16; i++) {
      const step = events[bar * 16 + i]
      if (bass[i] !== '.') step.push({voice: 'bass', note: (root > 43 ? root - 12 : root) + (bass[i] === 'o' ? 12 : 0), length: bass[i] === 'o' ? 0.9 : 1.6, accent: i % 4 === 0})
      if (arp[i] !== '.') step.push({voice: 'arp', note: root + 24 + [...tones, 12][arp[i]], length: 1.5})
      for (const [voice, line] of [['kick', kick], ['snare', snare], ['hat', hat]])
        if (line[i] !== '.') step.push({voice, length: 1, accent: line[i] === 'X'})
      // A tom fill closes every eight bars.
      if (bar % 8 === 7 && i >= 12) step.push({voice: 'tom', note: 50 - (i - 12) * 4, length: 1})
    }
  })

  let at = 0
  for (const token of lead.trim().split(/\s+/)) {
    const [name, length] = token.split(':')
    if (name !== '-') events[at].push({voice: 'lead', note: pitch(name), length: Number(length)})
    at += Number(length)
  }
  if (at !== steps) throw new Error(`lead lasts ${at} steps, the song ${steps}`)
  return {bpm, steps, events}
}
