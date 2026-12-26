import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ungroundedNumbers } from './grounding.ts'

const data = [
  { sourceId: 1, price: 228.47, changePercent: -3.24 },
  { sourceId: 2, marketCapBillions: 3500.12 },
  { sourceId: 3, headline: 'Company to spend $2 billion on plants' }
]

test('accepts values copied or rounded from the data', () => {
  const answer =
    'It trades at $228.47, down 3.2% [1]. Market cap is $3.5 trillion [2]. ' +
    'It plans to spend $2B [3].'

  assert.deepEqual(ungroundedNumbers(answer, data), [])
})

test('flags invented values', () => {
  const answer = 'It trades at $231.00, down 7% [1]. Market cap is $2.9T [2].'

  assert.deepEqual(ungroundedNumbers(answer, data), ['$231.00', '7%', '$2.9T'])
})

test('ignores citations, dates, years, counts and the 52-week label', () => {
  const answer =
    'On December 23, 2026 (2026-12-23) there were 3 headlines [3]. ' +
    'Its 52-week range and Q3 results for 2026 are not available.'

  assert.deepEqual(ungroundedNumbers(answer, data), [])
})

test('reads the look-alike spaces and hyphens that models write', () => {
  const answer = 'Its 52\u2011week high is not available. Cap: $3.5\u202Ftrillion.'

  assert.deepEqual(ungroundedNumbers(answer, data), [])
})

test('a dollar change quoted as a percentage is flagged', () => {
  const quote = [{ price: 393.52, changeUSD: -0.5, changePercent: -0.13 }]

  assert.deepEqual(ungroundedNumbers('Down 0.5% today.', quote), ['0.5%'])
  assert.deepEqual(ungroundedNumbers('Down $0.50 (0.13%).', quote), [])
})
