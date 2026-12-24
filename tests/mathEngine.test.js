import { describe, expect, it } from 'vitest'
import { generateQuestion } from '../src/engine/mathEngine'
import { getBossRoom } from '../src/engine/floorConfig'

const MODES = {
  young: ['normal', 'pro'],
  older: ['normal', 'pro', 'super-pro', 'super-chachi'],
}
const SAMPLES = 300

const NUMBER = /^\d+$/

function evaluate(expression) {
  // "2 × 3 + 4 × 5" → products first, then sums left to right
  const terms = expression.split(/ ([+-]) /)
  const product = (term) =>
    term.split(/ ([×÷]) /).reduce((acc, token, i, all) => {
      if (i === 0) return Number(token)
      if (i % 2 === 1) return acc
      return all[i - 1] === '×' ? acc * Number(token) : acc / Number(token)
    }, 0)
  return terms.reduce((acc, token, i) => {
    if (i === 0) return product(token)
    if (i % 2 === 1) return acc
    return terms[i - 1] === '+' ? acc + product(token) : acc - product(token)
  }, 0)
}

function compare(text) {
  const [a, b] = text.split(' __ ').map(Number)
  return a > b ? 'Mayor que' : a < b ? 'Menor que' : 'Igual a'
}

for (const [ageMode, modes] of Object.entries(MODES)) {
  for (const mode of modes) {
    describe(`preguntas ${ageMode} / ${mode}`, () => {
      for (let floor = 1; floor <= 12; floor++) {
        it(`planta ${floor}: todas se pueden responder y son correctas`, () => {
          for (let room = 1; room <= getBossRoom(floor); room++) {
            for (let i = 0; i < SAMPLES; i++) {
              const q = generateQuestion(ageMode, floor, room, mode)
              const answer = String(q.correctAnswer)

              if (q.interfaceType === 'keyboard') {
                expect(answer, q.questionText).toMatch(NUMBER)
              } else {
                const options = q.options.map(String)
                expect(options, q.questionText).toContain(answer)
                expect(new Set(options).size, q.questionText).toBe(options.length)
              }

              const expected = q.questionText.includes('__')
                ? compare(q.questionText)
                : String(evaluate(q.questionText.replace(' = ?', '')))
              expect(answer, q.questionText).toBe(expected)
            }
          }
        })
      }
    })
  }
}
