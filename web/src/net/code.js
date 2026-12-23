// Room codes: short, easy to dictate, without look-alike characters (0/O, 1/I/L).

const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'
export const CODE_LENGTH = 5

export function newCode(random = crypto.getRandomValues.bind(crypto)) {
  let code = ''
  while (code.length < CODE_LENGTH) {
    const [byte] = random(new Uint8Array(1))
    // Discard the tail of the byte range so every letter is equally likely.
    if (byte < 256 - (256 % ALPHABET.length)) code += ALPHABET[byte % ALPHABET.length]
  }
  return code
}

/** Normalizes what a player typed. Returns '' when it cannot be a room code. */
export function parseCode(text) {
  const code = String(text).toUpperCase().replace(/[\s-]/g, '')
  return code.length === CODE_LENGTH && [...code].every(c => ALPHABET.includes(c)) ? code : ''
}

export const linkFor = (code, href) => `${href.split('#')[0]}#${code}`
export const codeFromLink = href => parseCode(href.split('#')[1] ?? '')
