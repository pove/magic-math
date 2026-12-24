import { getNormalRoomCount } from './floorConfig.js'

function rnd(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min
}

// Interpola entre startVal (habitación 1) y finalVal (última habitación normal).
// El jefe (room > totalRooms) siempre recibe finalVal.
function rampValue(room, totalRooms, startVal, finalVal) {
  if (totalRooms <= 1) return finalVal
  const p = Math.min(1, Math.max(0, (room - 1) / (totalRooms - 1)))
  return Math.round(startVal + (finalVal - startVal) * p)
}

// Va revelando elementos de una lista poco a poco a lo largo de las habitaciones,
// para no mezclar todo el contenido de golpe en la primera habitación.
function revealSubset(list, room, totalRooms) {
  if (list.length <= 1) return list
  const count = Math.min(list.length, Math.max(1, Math.ceil((room / totalRooms) * list.length)))
  return list.slice(0, count)
}

function shuffle(arr) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function generateWrongOptions(correct, count, min, max) {
  const wrongs = new Set()
  let attempts = 0
  while (wrongs.size < count && attempts < 200) {
    attempts++
    const delta = rnd(-5, 5)
    const candidate = correct + delta
    if (candidate !== correct && candidate >= min && candidate <= max) {
      wrongs.add(candidate)
    }
  }
  // Fill remaining with random if needed
  while (wrongs.size < count) {
    const candidate = rnd(min, Math.min(max, correct + 10))
    if (candidate !== correct) wrongs.add(candidate)
  }
  return [...wrongs].slice(0, count)
}

function generateWrongOptionsStr(correct, pool) {
  const filtered = pool.filter((v) => v !== correct)
  return shuffle(filtered).slice(0, 5)
}

// ── YOUNG MODE ────────────────────────────────────────────────────────────────

function youngNormal(floor, room) {
  const totalRooms = getNormalRoomCount(floor)
  const isBoss = room > totalRooms

  if (floor <= 2) {
    const a = rnd(0, isBoss ? 10 : 8)
    const b = rnd(0, 10 - a)
    const correct = a + b
    const wrongs = generateWrongOptions(correct, 3, 0, 20)
    return {
      questionText: `${a} + ${b} = ?`,
      options: shuffle([correct, ...wrongs]),
      correctAnswer: correct,
      interfaceType: '4_options',
      visualAid: { type: 'fruits', a, b },
      timeLimit: null,
    }
  }

  if (floor === 3) {
    const b = rnd(0, isBoss ? 8 : 6)
    const a = rnd(b, 10)
    const correct = a - b
    const wrongs = generateWrongOptions(correct, 3, 0, 20)
    return {
      questionText: `${a} - ${b} = ?`,
      options: shuffle([correct, ...wrongs]),
      correctAnswer: correct,
      interfaceType: '4_options',
      visualAid: { type: 'fruits', count: a },
      timeLimit: null,
    }
  }

  if (floor === 4) {
    // Repaso con rango numérico ampliado: empieza cerca de lo ya conocido (12)
    // y sube hasta 20 a medida que se avanza de habitación.
    const sumMax = rampValue(room, totalRooms, 12, 20)
    const a = rnd(0, Math.max(0, sumMax - 5))
    const b = rnd(0, sumMax - a)
    const correct = a + b
    const wrongs = generateWrongOptions(correct, 3, 0, 30)
    return {
      questionText: `${a} + ${b} = ?`,
      options: shuffle([correct, ...wrongs]),
      correctAnswer: correct,
      interfaceType: '4_options',
      visualAid: { type: 'blocks', count: Math.min(a + b, 20) },
      timeLimit: null,
    }
  }

  if (floor === 5) {
    const rangeMax = rampValue(room, totalRooms, 12, 20)
    const b = rnd(0, Math.max(0, rangeMax - 5))
    const a = rnd(b, rangeMax)
    const correct = a - b
    const wrongs = generateWrongOptions(correct, 3, 0, 30)
    return {
      questionText: `${a} - ${b} = ?`,
      options: shuffle([correct, ...wrongs]),
      correctAnswer: correct,
      interfaceType: '4_options',
      visualAid: { type: 'blocks', count: Math.min(a, 20) },
      timeLimit: null,
    }
  }

  if (floor === 6) {
    const rangeMax = rampValue(room, totalRooms, 12, 20)
    const ops = ['+', '-']
    const op = ops[rnd(0, 1)]
    let a, b, correct
    if (op === '+') {
      a = rnd(0, Math.max(0, rangeMax - 5)); b = rnd(0, rangeMax - a); correct = a + b
    } else {
      b = rnd(0, Math.max(0, rangeMax - 5)); a = rnd(b, rangeMax); correct = a - b
    }
    const wrongs = generateWrongOptions(correct, 3, 0, 30)
    return {
      questionText: `${a} ${op} ${b} = ?`,
      options: shuffle([correct, ...wrongs]),
      correctAnswer: correct,
      interfaceType: '4_options',
      visualAid: null,
      timeLimit: null,
    }
  }

  if (floor === 7) {
    const a = rnd(0, 20)
    const b = rnd(0, 20)
    let correct
    if (a > b) correct = 'Mayor que'
    else if (a < b) correct = 'Menor que'
    else correct = 'Igual a'
    const opts = shuffle(['Mayor que', 'Menor que', 'Igual a', rnd(0, 1) === 0 ? 'Mayor que' : 'Menor que'].filter((v, i, arr) => arr.indexOf(v) === i).slice(0, 4))
    const pool = ['Mayor que', 'Menor que', 'Igual a']
    const finalOpts = shuffle([...new Set([correct, ...pool])]).slice(0, 4)
    return {
      questionText: `${a} __ ${b}`,
      options: finalOpts.includes(correct) ? finalOpts : [correct, ...finalOpts.slice(0, 3)],
      correctAnswer: correct,
      interfaceType: '4_options',
      visualAid: null,
      timeLimit: null,
    }
  }

  // Cada vez que se sube de "escalón" (nuevo tipo de interfaz + rango numérico)
  // se rampa el rango dentro de la propia planta en vez de saltar de golpe.
  const finalMax = floor <= 9 ? 30 : 50
  const TIER_RAMP_START = { 8: 20, 10: 30 }
  const max = rampValue(room, totalRooms, TIER_RAMP_START[floor] ?? finalMax, finalMax)
  const interfaceType = floor <= 9 ? '6_options' : 'keyboard'
  const opChoice = rnd(0, 2)
  let a, b, correct, questionText
  if (opChoice === 0) {
    a = rnd(0, max - 5); b = rnd(0, max - a); correct = a + b; questionText = `${a} + ${b} = ?`
  } else if (opChoice === 1) {
    b = rnd(0, max - 5); a = rnd(b, max); correct = a - b; questionText = `${a} - ${b} = ?`
  } else {
    a = rnd(0, max); b = rnd(0, max)
    if (a > b) correct = 'Mayor que'
    else if (a < b) correct = 'Menor que'
    else correct = 'Igual a'
    questionText = `${a} __ ${b}`
    const pool2 = ['Mayor que', 'Menor que', 'Igual a']
    const opts2 = shuffle([...new Set([correct, ...pool2])])
    if (interfaceType === 'keyboard') {
      return { questionText, options: opts2.slice(0, 3), correctAnswer: correct, interfaceType: '4_options', visualAid: null, timeLimit: null }
    }
    return { questionText, options: opts2.slice(0, 3), correctAnswer: correct, interfaceType: '4_options', visualAid: null, timeLimit: null }
  }
  const wrongs = generateWrongOptions(correct, interfaceType === '6_options' ? 5 : 0, 0, max + 20)
  if (interfaceType === 'keyboard') {
    return { questionText, options: [], correctAnswer: correct, interfaceType: 'keyboard', visualAid: null, timeLimit: null }
  }
  return {
    questionText,
    options: shuffle([correct, ...wrongs]).slice(0, 6),
    correctAnswer: correct,
    interfaceType: '6_options',
    visualAid: null,
    timeLimit: null,
  }
}

function youngPro(floor, room) {
  const base = youngNormal(floor, room)
  // Extend to 3-term operations on addition/subtraction questions
  if (typeof base.correctAnswer === 'number' && base.questionText.includes('=')) {
    const parts = base.questionText.replace(' = ?', '').split(' ')
    if (parts.length >= 3) {
      // Solo se resta si el resultado no queda negativo.
      const canSubtract = base.correctAnswer >= 1
      const newOp = canSubtract && rnd(0, 1) === 1 ? '-' : '+'
      const c = newOp === '-' ? rnd(1, Math.min(5, base.correctAnswer)) : rnd(1, 5)
      const newCorrect = newOp === '+' ? base.correctAnswer + c : base.correctAnswer - c
      const newText = `${base.questionText.replace(' = ?', '')} ${newOp} ${c} = ?`
      const interfaceType = floor <= 8 ? '6_options' : 'keyboard'
      const wrongs = generateWrongOptions(newCorrect, interfaceType === '6_options' ? 5 : 0, 0, 120)
      return {
        questionText: newText,
        options: interfaceType === 'keyboard' ? [] : shuffle([newCorrect, ...wrongs]).slice(0, 6),
        correctAnswer: newCorrect,
        interfaceType,
        visualAid: null,
        timeLimit: null,
      }
    }
  }
  // Las comparaciones se responden con palabras ("Mayor que"...), así que
  // conservan siempre sus botones: con el teclado numérico serían imposibles.
  return { ...base, visualAid: null }
}

// ── OLDER MODE ────────────────────────────────────────────────────────────────

// Planta 1-3: una tabla a la vez. Planta 4: repaso 2-4. Planta 5-6: tablas 5 y 6.
// Planta 7: introduce el 7 con repaso 5-6. Planta 8-9: tablas 7-8 y 8-9.
// Planta 10: gran repaso 2-9. Planta 11: tablas difíciles 10-12. Planta 12: repaso total.
// Las plantas 4, 10 y 12 mezclan varias tablas de golpe, así que tienen habitaciones
// extra (ver floorConfig.js) para revelar las tablas y subir el multiplicador poco a poco
// en vez de exigir la mezcla completa desde la primera pregunta.
const TABLE_BY_FLOOR = {
  1:  [2],
  2:  [3],
  3:  [4],
  4:  [2, 3, 4],
  5:  [5, 6],
  6:  [6, 7],
  7:  [5, 6, 7],
  8:  [7, 8],
  9:  [8, 9],
  10: [2, 3, 4, 5, 6, 7, 8, 9],
  11: [8, 9, 10, 11, 12],
  12: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
}

// El multiplicador máximo crece con la planta: plantas fáciles solo llegan a ×5,
// luego ×10, y solo el repaso final llega a ×12.
const MULTIPLIER_MAX_BY_FLOOR = {
  1: 5, 2: 6, 3: 7,
  4: 10, 5: 10, 6: 10, 7: 10, 8: 10, 9: 10, 10: 10, 11: 10,
  12: 12,
}

function olderNormal(floor, room) {
  const totalRooms = getNormalRoomCount(floor)
  const allTables = TABLE_BY_FLOOR[floor] || [2]
  // Cuando una planta mezcla varias tablas de repaso, no se presentan todas de
  // golpe: se van revelando a medida que se avanza de habitación.
  const tables = revealSubset(allTables, room, totalRooms)
  const table = tables[rnd(0, tables.length - 1)]
  // El multiplicador también sube en rampa (empezando por un repaso suave de la
  // tabla) en vez de exigir el rango completo desde la primera pregunta.
  const multiplierMax = rampValue(room, totalRooms, 5, MULTIPLIER_MAX_BY_FLOOR[floor] || 10)
  const multiplier = rnd(1, multiplierMax)
  const useDiv = floor === 12 && rnd(0, 1) === 1
  const interfaceType = floor <= 4 ? '4_options' : floor <= 9 ? '6_options' : 'keyboard'

  if (useDiv) {
    const dividend = table * multiplier
    const correct = table
    const questionText = `${dividend} ÷ ${multiplier} = ?`
    const wrongs = generateWrongOptions(correct, interfaceType === '4_options' ? 3 : 5, 1, 12)
    return {
      questionText,
      options: interfaceType === 'keyboard' ? [] : shuffle([correct, ...wrongs]).slice(0, interfaceType === '4_options' ? 4 : 6),
      correctAnswer: correct,
      interfaceType,
      visualAid: null,
      timeLimit: null,
    }
  }

  const correct = table * multiplier
  const questionText = `${table} × ${multiplier} = ?`
  const wrongs = generateWrongOptions(correct, interfaceType === '4_options' ? 3 : 5, 1, 144)
  return {
    questionText,
    options: interfaceType === 'keyboard' ? [] : shuffle([correct, ...wrongs]).slice(0, interfaceType === '4_options' ? 4 : 6),
    correctAnswer: correct,
    interfaceType,
    visualAid: null,
    timeLimit: null,
  }
}

// Cuántas preguntas distintas puede generar olderNormal para esta planta/habitación
// sin repetirse (tabla(s) reveladas × multiplicador máximo alcanzado en esa habitación).
// Los demás modos (young, pro, super-pro) tienen suficiente variedad y no se acotan.
export function getMaxUniqueQuestions(ageMode, floor, room, currentMode) {
  if (ageMode !== 'older' || currentMode !== 'normal') return Infinity
  const totalRooms = getNormalRoomCount(floor)
  const allTables = TABLE_BY_FLOOR[floor] || [2]
  const tables = revealSubset(allTables, room, totalRooms)
  const multiplierMax = rampValue(room, totalRooms, 5, MULTIPLIER_MAX_BY_FLOOR[floor] || 10)
  return tables.length * multiplierMax
}

function olderPro(floor) {
  const tables = TABLE_BY_FLOOR[floor] || [2]
  const t1 = tables[rnd(0, tables.length - 1)]
  const m1 = rnd(1, MULTIPLIER_MAX_BY_FLOOR[floor] || 10)
  const product = t1 * m1
  // Solo se resta si el resultado no queda negativo (c ≤ producto).
  const op2 = rnd(0, 1) === 0 ? '+' : '-'
  const c = op2 === '-' ? rnd(1, Math.min(10, product)) : rnd(1, 10)
  const correct = op2 === '+' ? product + c : product - c
  return {
    questionText: `${t1} × ${m1} ${op2} ${c} = ?`,
    options: [],
    correctAnswer: correct,
    interfaceType: 'keyboard',
    visualAid: null,
    timeLimit: null,
  }
}

function olderSuperPro(floor) {
  const tables = TABLE_BY_FLOOR[floor] || [2]
  const multiplierMax = MULTIPLIER_MAX_BY_FLOOR[floor] || 10
  let t1 = tables[rnd(0, tables.length - 1)]
  let m1 = rnd(1, multiplierMax)
  let t2 = tables[rnd(0, tables.length - 1)]
  let m2 = rnd(1, Math.min(6, multiplierMax))
  const op = rnd(0, 1) === 0 ? '+' : '-'
  // En la resta, el producto mayor va primero para que el resultado nunca sea negativo.
  if (op === '-' && t1 * m1 < t2 * m2) {
    [t1, m1, t2, m2] = [t2, m2, t1, m1]
  }
  const p1 = t1 * m1
  const p2 = t2 * m2
  const correct = op === '+' ? p1 + p2 : p1 - p2
  return {
    questionText: `${t1} × ${m1} ${op} ${t2} × ${m2} = ?`,
    options: [],
    correctAnswer: correct,
    interfaceType: 'keyboard',
    visualAid: null,
    timeLimit: null,
  }
}

// ── MAIN EXPORT ───────────────────────────────────────────────────────────────

export function generateQuestion(ageMode, floor, room, currentMode) {
  let q

  if (ageMode === 'young') {
    if (currentMode === 'normal') {
      q = youngNormal(floor, room)
    } else {
      // pro / super-chachi
      q = youngPro(floor, room)
    }
  } else {
    // older
    if (currentMode === 'normal') {
      q = olderNormal(floor, room)
    } else if (currentMode === 'pro') {
      q = olderPro(floor)
    } else {
      // super-pro / super-chachi
      q = olderSuperPro(floor)
    }
  }

  if (currentMode === 'super-chachi') {
    q = { ...q, timeLimit: 30 }
  }

  return q
}
