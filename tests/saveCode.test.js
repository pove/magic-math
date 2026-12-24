import { describe, expect, it } from 'vitest'
import { decodeSaveCode, generateSaveCode } from '../src/utils/saveCode'
import { SKINS } from '../src/data/skins'
import { getUnlockedPets } from '../src/data/pets'
import { getUnlockedMonsters } from '../src/data/monsters'

const NO_SKINS = { hair: null, top: null, bottom: null, shoes: null, hat: null, glasses: null, wings: null, accessory: null }

const profile = (changes = {}) => ({
  gender: 'girl',
  ageMode: 'older',
  currentFloor: 3,
  currentRoom: 2,
  completedGame: false,
  newGamePlus: false,
  currentMode: 'normal',
  unlockedModes: ['normal'],
  equippedSkins: NO_SKINS,
  character3dId: null,
  activeCompanion: null,
  ...changes,
})

const roundTrip = async (p) => decodeSaveCode(await generateSaveCode(p))

describe('código de progreso', () => {
  it('conserva el progreso, el personaje 3D, el compañero y el modo avanzado', async () => {
    const saved = profile({
      currentFloor: 12,
      currentRoom: 6,
      newGamePlus: true,
      unlockedModes: ['normal', 'pro'],
      equippedSkins: { ...NO_SKINS, hat: 'hat_crown' },
      character3dId: 'man-hoodie',
      activeCompanion: { type: 'monster', id: 'alpaking' },
      topModeProgress: { currentFloor: 7, currentRoom: 3, lives: 2 },
    })
    expect(await roundTrip(saved)).toMatchObject({
      ...saved,
      topModeProgress: { currentFloor: 7, currentRoom: 3 },
    })
  })

  it('no inventa personaje ni compañero si no los hay', async () => {
    expect(await roundTrip(profile())).toMatchObject({ character3dId: null, activeCompanion: null, topModeProgress: null })
  })

  it('mantiene todos los complementos al empezar el modo Pro', async () => {
    const decoded = await roundTrip(
      profile({ currentFloor: 1, currentRoom: 1, newGamePlus: true, currentMode: 'pro', unlockedModes: ['normal', 'pro'] })
    )
    expect(decoded.unlockedSkins).toHaveLength(SKINS.length)
  })

  it('en la primera partida solo da los complementos ya ganados', async () => {
    const decoded = await roundTrip(profile({ currentFloor: 1, currentRoom: 1 }))
    expect(decoded.unlockedSkins).toEqual([])
  })

  it('acepta códigos de la versión anterior', async () => {
    const decoded = await decodeSaveCode('702K-0000-0000-0000-WAXY-13R')
    expect(decoded).toMatchObject({ gender: 'girl', ageMode: 'older', currentFloor: 1, currentRoom: 1, currentMode: 'pro' })
    expect(decoded).not.toHaveProperty('character3dId')
  })

  it('entiende O como 0, e I o L como 1, también en minúsculas', async () => {
    const code = '702K-0000-0000-0000-WAXY-13R'
    const expected = await decodeSaveCode(code)
    expect(await decodeSaveCode(code.replace(/0/g, 'O').replace(/1/g, 'I'))).toEqual(expected)
    expect(await decodeSaveCode(code.replace(/0/g, 'o').replace(/1/g, 'l'))).toEqual(expected)
  })

  it('rechaza un código alterado', async () => {
    const code = await generateSaveCode(profile())
    const altered = (code[0] === '7' ? '8' : '7') + code.slice(1)
    await expect(decodeSaveCode(altered)).rejects.toThrow('INVALID_CODE')
  })
})

describe('Guardería', () => {
  it('conserva los compañeros al empezar una partida más difícil', () => {
    const pro = profile({ currentFloor: 1, newGamePlus: true })
    expect(getUnlockedPets(pro)).toHaveLength(12)
    expect(getUnlockedMonsters(pro)).toHaveLength(12)
  })

  it('en la primera partida solo muestra los ganados', () => {
    expect(getUnlockedPets(profile({ currentFloor: 3 }))).toHaveLength(2)
  })
})
