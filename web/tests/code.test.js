import test from 'node:test'
import assert from 'node:assert/strict'
import {CODE_LENGTH, codeFromLink, linkFor, newCode, parseCode} from '../src/net/code.js'

test('new codes are valid and rarely repeat', () => {
  const codes = Array.from({length: 500}, () => newCode())
  for (const code of codes) {
    assert.equal(code.length, CODE_LENGTH)
    assert.equal(parseCode(code), code)
  }
  assert.ok(new Set(codes).size > 495)
})

test('codes accept lower case, spaces and dashes', () => {
  assert.equal(parseCode(' k7-q 2m '), 'K7Q2M')
})

test('wrong length or look-alike characters are rejected', () => {
  for (const bad of ['', 'K7Q2', 'K7Q2MM', 'K7Q20', 'K7Q2I', 'K7Q2ñ']) assert.equal(parseCode(bad), '')
})

test('invitation links carry the code', () => {
  const link = linkFor('K7Q2M', 'https://example.test/loba/?x=1#OLD')
  assert.equal(link, 'https://example.test/loba/?x=1#K7Q2M')
  assert.equal(codeFromLink(link), 'K7Q2M')
  assert.equal(codeFromLink('https://example.test/'), '')
})

test('a pasted invitation counts as its code', () => {
  for (const pasted of ['https://example.test/loba/#K7Q2M', ' https://example.test/#k7q2m\n', 'Vení a jugar: https://example.test/loba/?x=1#K7Q2M'])
    assert.equal(parseCode(pasted), 'K7Q2M', pasted)
  for (const bad of ['https://example.test/loba/', 'https://example.test/loba/#', 'https://example.test/#K7Q']) assert.equal(parseCode(bad), '', bad)
})
