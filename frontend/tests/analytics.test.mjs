import assert from 'node:assert/strict'
import test from 'node:test'
import { summarize, needsFollowUp } from '../src/utils/analytics.ts'
import { dimensions } from '../src/utils/rubric.ts'

test('Missing and configured sessions do not affect the average, zero does', () => {
  const history = [
    { status: 'configured', score: 75 },
    { status: 'completed', score: null },
    { status: 'completed', score: 0 },
    { status: 'completed', score: 86 },
  ]
  const stats = summarize(history)
  assert.equal(stats.complete.length, 3)
  assert.equal(stats.scored.length, 2)
  assert.equal(stats.average, 43)
  assert.equal(summarize(history.slice(0, 2)).average, null)
})
test('Only eligible primary turns can trigger adaptive questions', () => {
  const response = { scores: { edge_cases: 6, technical_depth: 9 } }
  assert.equal(needsFollowUp(response, 2, 3), true)
  assert.equal(needsFollowUp(response, 3, 3), false)
  assert.equal(needsFollowUp({ scores: { edgeCases: 7, technicalDepth: 7 } }, 1, 3), false)
  assert.equal(needsFollowUp({ scores: {}, missing_concepts: ['latency'] }, 1, 3), true)
})
test('Rubric weights match backend scoring order', () => {
  assert.deepEqual(
    dimensions.map((d) => d.weight),
    [40, 25, 20, 15],
  )
})
