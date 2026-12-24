import { getMaxCompletedFloor } from './pets'
import { assetPath } from '../utils/assetPath'

// Quaternius "Ultimate Monsters" mixes three very different native scales
// (Big/Blob/Flying) and several models don't sit at y=0 in their idle pose —
// GltfCharacter's bounding-box normalization grounds and rescales every
// model to a per-category target height, so monsters in the same category
// always render the same size, while Big ones still read as bigger than
// Blob ones (the pack's own intentional variety), not randomly so.
const HEIGHT = { big: 1.1, blob: 0.7, flying: 0.85 }

export const MONSTERS = [
  { id: 'dino', name: 'Dino', unlockedAtFloor: 1, file: assetPath('models/monsters/monster_dino.glb'), height: HEIGHT.big, animation: 'Idle', emoji: '🦖' },
  { id: 'bunny', name: 'Conejo Grande', unlockedAtFloor: 2, file: assetPath('models/monsters/monster_bunny.glb'), height: HEIGHT.big, animation: 'Idle', emoji: '🐇' },
  { id: 'yeti', name: 'Yeti', unlockedAtFloor: 3, file: assetPath('models/monsters/monster_yeti.glb'), height: HEIGHT.big, animation: 'Idle', emoji: '🧊' },
  { id: 'cat', name: 'Gato Blob', unlockedAtFloor: 4, file: assetPath('models/monsters/monster_cat.glb'), height: HEIGHT.blob, animation: 'Idle', emoji: '😺' },
  { id: 'dog', name: 'Perro Blob', unlockedAtFloor: 5, file: assetPath('models/monsters/monster_dog.glb'), height: HEIGHT.blob, animation: 'Idle', emoji: '🐕' },
  { id: 'chicken', name: 'Pollo Blob', unlockedAtFloor: 6, file: assetPath('models/monsters/monster_chicken.glb'), height: HEIGHT.blob, animation: 'Idle', emoji: '🐔' },
  { id: 'greenblob', name: 'Blob Verde', unlockedAtFloor: 7, file: assetPath('models/monsters/monster_greenblob.glb'), height: HEIGHT.blob, animation: 'Idle', emoji: '🟢' },
  { id: 'pinkblob', name: 'Blob Rosa', unlockedAtFloor: 8, file: assetPath('models/monsters/monster_pinkblob.glb'), height: HEIGHT.blob, animation: 'Idle', emoji: '🩷' },
  { id: 'wizard', name: 'Blob Mago', unlockedAtFloor: 9, file: assetPath('models/monsters/monster_wizard.glb'), height: HEIGHT.blob, animation: 'Idle', emoji: '🔮' },
  { id: 'dragon', name: 'Dragón', unlockedAtFloor: 10, file: assetPath('models/monsters/monster_dragon.glb'), height: HEIGHT.flying, animation: 'Flying_Idle', emoji: '🐉' },
  { id: 'ghost', name: 'Fantasma', unlockedAtFloor: 11, file: assetPath('models/monsters/monster_ghost.glb'), height: HEIGHT.flying, animation: 'Flying_Idle', emoji: '👻' },
  { id: 'alpaking', name: 'Alpaca Voladora', unlockedAtFloor: 12, file: assetPath('models/monsters/monster_alpaking.glb'), height: HEIGHT.flying, animation: 'Flying_Idle', emoji: '🦙' },
]

export const getMonsterById = (id) => MONSTERS.find((m) => m.id === id)
export const getMonsterForFloor = (floor) => MONSTERS.find((m) => m.unlockedAtFloor === floor)

export const getUnlockedMonsters = (profile) => {
  const maxFloor = getMaxCompletedFloor(profile)
  return MONSTERS.filter((m) => m.unlockedAtFloor <= maxFloor)
}
