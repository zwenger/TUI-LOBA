// Small helpers to build page elements. Text always goes in as text, never as
// markup, because names and messages come from other players.

export const $ = id => document.getElementById(id)

export function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props)
  node.append(...children.filter(c => c !== null && c !== undefined))
  return node
}

/** Copies a cached canvas so it can live in the page. */
export function picture(source, className = '') {
  const copy = el('canvas', {width: source.width, height: source.height, className, ariaHidden: 'true'})
  copy.getContext('2d').drawImage(source, 0, 0)
  return copy
}

export function remember(key, value) {
  try {
    if (value === undefined) return localStorage.getItem(`loba.${key}`) ?? ''
    localStorage.setItem(`loba.${key}`, value)
  } catch {} // storage may be blocked; the game works without it
  return value ?? ''
}
