// The cast: who they are and their portraits. The poses are drawn by images.js.

import {picture} from './images.js'

export const FIGHTERS = {
  loba: {name: 'LA LOBA', from: 'LUNA LLENA', quote: 'LA MANADA SIEMPRE CORTA PRIMERO.'},
  tito: {name: 'TITO SINTE', from: 'GARAJE DE QUILMES', quote: 'TE FALTÓ RITMO, PIBE.'},
  roxy: {name: 'ROXY VOLT', from: 'TELE COLOR', quote: 'APAGÁ LAS LUCES CUANDO SALGAS.'},
  rey: {name: 'DON REY', from: 'BOLICHE EL TRONO', quote: 'LA CASA INVITA. A PERDER.'},
  punki: {name: 'LA PÚA', from: 'SÓTANO 77', quote: 'BAJÁ TRES Y LLORÁ.'},
  turbo: {name: 'TURBO', from: 'PLAZA ONCE', quote: 'REBOBINÁ Y PROBÁ DE NUEVO.'}
}
export const FIGHTER_IDS = Object.keys(FIGHTERS)

/** Falls back to a fixed character for players who did not choose (terminal players). */
export const fighterFor = (avatar, seat) => (Object.hasOwn(FIGHTERS, avatar ?? '') ? avatar : FIGHTER_IDS[seat % FIGHTER_IDS.length])

/** The large portrait, for the character choice and the introduction. */
export const fighterBust = id => picture(`${id}-face`)

/** The small one, for lists, health bars and court cards. */
export const fighterFace = id => picture(`${id}-mini`)
