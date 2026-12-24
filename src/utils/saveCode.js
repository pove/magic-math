// Codifica/decodifica el progreso de un perfil en un código corto para
// transferirlo a otro dispositivo (por QR o tecleado a mano).
//
// No hay backend, así que la "firma" HMAC no es seguridad real: cualquiera
// que mire el bundle de JS puede encontrar SIGNING_SECRET. Su único objetivo
// es que un código escrito a mano, adivinado o con un carácter cambiado
// (p.ej. para intentar saltar de planta) sea rechazado en vez de aceptado.
import { SKINS } from '../data/skins'
import { CHARACTERS_3D } from '../data/characters3d'
import { PETS, hasFinishedOnce } from '../data/pets'
import { MONSTERS } from '../data/monsters'
import { DEFAULT_LIVES } from '../engine/gameConfig'

// v2 añade personaje 3D, compañero y progreso del modo más avanzado. Los
// códigos v1 se siguen aceptando. Los ítems se guardan por su posición en
// SKINS, CHARACTERS_3D, PETS y MONSTERS: añadir siempre al final de esas listas.
const VERSION = 2
const COMPANION_LISTS = { pet: PETS, monster: MONSTERS }
const COMPANION_TYPES = ['pet', 'monster']
const MODES = ['normal', 'pro', 'super-pro', 'super-chachi']
const EQUIP_SLOTS = ['hair', 'top', 'bottom', 'shoes', 'hat', 'glasses', 'wings', 'accessory']
const SIGNATURE_BYTES = 4
const CROCKFORD_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
const SIGNING_SECRET = 'magic-school-castle-save-code-v1'

class BitWriter {
  constructor() {
    this.bits = []
  }

  write(value, width) {
    for (let i = width - 1; i >= 0; i--) this.bits.push((value >> i) & 1)
  }

  toBytes() {
    const padded = [...this.bits]
    while (padded.length % 8 !== 0) padded.push(0)
    const bytes = new Uint8Array(padded.length / 8)
    for (let i = 0; i < bytes.length; i++) {
      let byte = 0
      for (let b = 0; b < 8; b++) byte = (byte << 1) | padded[i * 8 + b]
      bytes[i] = byte
    }
    return bytes
  }
}

class BitReader {
  constructor(bytes) {
    this.bits = []
    for (const byte of bytes) {
      for (let b = 7; b >= 0; b--) this.bits.push((byte >> b) & 1)
    }
    this.pos = 0
  }

  read(width) {
    let value = 0
    for (let i = 0; i < width; i++) value = (value << 1) | (this.bits[this.pos++] || 0)
    return value
  }
}

function base32Encode(bytes) {
  let bitBuffer = 0
  let bitCount = 0
  let output = ''
  for (const byte of bytes) {
    bitBuffer = (bitBuffer << 8) | byte
    bitCount += 8
    while (bitCount >= 5) {
      output += CROCKFORD_ALPHABET[(bitBuffer >>> (bitCount - 5)) & 31]
      bitCount -= 5
    }
  }
  if (bitCount > 0) output += CROCKFORD_ALPHABET[(bitBuffer << (5 - bitCount)) & 31]
  return output
}

function base32Decode(str) {
  let bitBuffer = 0
  let bitCount = 0
  const bytes = []
  for (const char of str) {
    const value = CROCKFORD_ALPHABET.indexOf(char)
    if (value === -1) continue
    bitBuffer = (bitBuffer << 5) | value
    bitCount += 5
    if (bitCount >= 8) {
      bytes.push((bitBuffer >>> (bitCount - 8)) & 0xff)
      bitCount -= 8
    }
  }
  return new Uint8Array(bytes)
}

async function signBytes(bytes) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(SIGNING_SECRET),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  )
  const signature = await crypto.subtle.sign('HMAC', key, bytes)
  return new Uint8Array(signature).slice(0, SIGNATURE_BYTES)
}

function formatCode(raw) {
  return raw.match(/.{1,4}/g).join('-')
}

export async function generateSaveCode(profile) {
  const writer = new BitWriter()
  writer.write(VERSION, 3)
  writer.write(profile.gender === 'girl' ? 1 : 0, 1)
  writer.write(profile.ageMode === 'older' ? 1 : 0, 1)
  writer.write(profile.currentFloor - 1, 4)
  writer.write(profile.currentRoom - 1, 3)
  writer.write(profile.completedGame ? 1 : 0, 1)
  writer.write(profile.newGamePlus ? 1 : 0, 1)
  writer.write(Math.max(0, MODES.indexOf(profile.currentMode)), 2)

  let modesMask = 0
  MODES.forEach((mode, i) => {
    if (profile.unlockedModes?.includes(mode)) modesMask |= 1 << i
  })
  writer.write(modesMask, 4)

  for (const slot of EQUIP_SLOTS) {
    const skinId = profile.equippedSkins?.[slot]
    const index = skinId ? SKINS.findIndex((s) => s.id === skinId) : -1
    writer.write(index + 1, 7) // 0 = nada equipado, N+1 = índice en SKINS
  }

  writer.write(CHARACTERS_3D.findIndex((c) => c.id === profile.character3dId) + 1, 5)

  const companion = profile.activeCompanion
  const companionIndex = COMPANION_LISTS[companion?.type]?.findIndex((c) => c.id === companion.id) ?? -1
  writer.write(companionIndex >= 0 ? COMPANION_TYPES.indexOf(companion.type) : 0, 1)
  writer.write(companionIndex + 1, 5)

  const top = profile.topModeProgress
  writer.write(top ? 1 : 0, 1)
  writer.write(top ? top.currentFloor - 1 : 0, 4)
  writer.write(top ? top.currentRoom - 1 : 0, 3)

  const payload = writer.toBytes()
  const signature = await signBytes(payload)
  const full = new Uint8Array(payload.length + signature.length)
  full.set(payload, 0)
  full.set(signature, payload.length)

  return formatCode(base32Encode(full))
}

export async function decodeSaveCode(rawCode) {
  // El alfabeto no usa O, I ni L porque se confunden con 0 y 1: si alguien los
  // teclea, es que quería escribir esos números.
  const clean = String(rawCode).toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1').replace(/[^0-9A-Z]/g, '')
  const bytes = base32Decode(clean)
  if (bytes.length <= SIGNATURE_BYTES) throw new Error('INVALID_CODE')

  const payload = bytes.slice(0, bytes.length - SIGNATURE_BYTES)
  const signature = bytes.slice(bytes.length - SIGNATURE_BYTES)
  const expectedSignature = await signBytes(payload)
  const isValid = signature.length === expectedSignature.length &&
    signature.every((b, i) => b === expectedSignature[i])
  if (!isValid) throw new Error('INVALID_CODE')

  const reader = new BitReader(payload)
  const version = reader.read(3)
  if (version < 1 || version > VERSION) throw new Error('UNSUPPORTED_VERSION')

  const gender = reader.read(1) ? 'girl' : 'boy'
  const ageMode = reader.read(1) ? 'older' : 'young'
  const currentFloor = reader.read(4) + 1
  const currentRoom = reader.read(3) + 1
  const completedGame = !!reader.read(1)
  const newGamePlus = !!reader.read(1)
  const currentMode = MODES[reader.read(2)] || 'normal'
  const modesMask = reader.read(4)
  const unlockedModes = MODES.filter((_, i) => modesMask & (1 << i))
  if (!unlockedModes.includes('normal')) unlockedModes.unshift('normal')

  const equippedSkins = {}
  for (const slot of EQUIP_SLOTS) {
    const index = reader.read(7)
    equippedSkins[slot] = index === 0 ? null : (SKINS[index - 1]?.id ?? null)
  }

  const extras = { topModeProgress: null }
  if (version >= 2) {
    extras.character3dId = CHARACTERS_3D[reader.read(5) - 1]?.id ?? null
    const type = COMPANION_TYPES[reader.read(1)]
    const companion = COMPANION_LISTS[type][reader.read(5) - 1]
    extras.activeCompanion = companion ? { type, id: companion.id } : null
    const hasTop = reader.read(1)
    const topFloor = reader.read(4) + 1
    const topRoom = reader.read(3) + 1
    if (hasTop) extras.topModeProgress = { currentFloor: topFloor, currentRoom: topRoom, lives: DEFAULT_LIVES }
  }

  // El desbloqueo de ítems es determinista según planta/habitación alcanzada,
  // así que no hace falta codificarlo aparte (y así el código es más corto).
  // Quien ya se ha pasado el juego una vez los tiene todos.
  const finishedOnce = hasFinishedOnce({ completedGame, newGamePlus })
  const unlockedSkins = SKINS.filter((s) =>
    finishedOnce ||
    s.unlockedAtFloor < currentFloor ||
    (s.unlockedAtFloor === currentFloor && s.unlockedAtRoom < currentRoom)
  ).map((s) => s.id)
  Object.values(equippedSkins).forEach((id) => {
    if (id && !unlockedSkins.includes(id)) unlockedSkins.push(id)
  })

  return {
    gender,
    ageMode,
    currentFloor,
    currentRoom,
    lives: DEFAULT_LIVES,
    score: 0,
    completedGame,
    newGamePlus,
    currentMode,
    unlockedModes,
    unlockedSkins,
    equippedSkins,
    ...extras,
  }
}
