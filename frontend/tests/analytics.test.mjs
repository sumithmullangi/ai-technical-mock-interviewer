import assert from 'node:assert/strict'
import test from 'node:test'
import {
  summarize,
  needsFollowUp,
  practiceActivity,
  reportInsights,
  interviewDate,
} from '../src/utils/analytics.ts'
import { assessment, challengeMatch } from '../src/utils/assessment.ts'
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

test('Activity uses local dates and actual primary answers, including unfinished sessions', () => {
  const now = new Date(2026, 1, 2, 12)
  const stamp = (day, hour = 0) => new Date(2026, 1, day, hour).toISOString()
  const result = practiceActivity(
    [
      { status: 'configured', config: { questionCount: 10 } },
      { status: 'in_progress', primary_answer_times: [stamp(1, 23), stamp(2)] },
      { status: 'completed', primary_answer_times: [stamp(-5), stamp(-4), stamp(2, 9)] },
    ],
    now,
  )
  assert.equal(result.attempted, 5)
  assert.equal(result.active, 3)
  assert.deepEqual(
    result.days.map((d) => d.count),
    [1, 0, 0, 0, 0, 1, 2],
  )
  assert.equal(practiceActivity([], now).attempted, 0)
  assert.equal(practiceActivity([{ status: 'completed' }], now), null)
  assert.equal(practiceActivity([{ status: 'in_progress', primary_answer_times: [stamp(3)] }], now), null)
  assert.equal(interviewDate({ createdAt: 'unknown' }), null)
})

test('Dashboard distinguishes missing scores, invalid ranges and real zeroes', () => {
  const sessions = [0, null, NaN, -1, 100, 101].map((score) => ({ status: 'completed', score }))
  const { average, scored } = summarize(sessions)
  assert.equal(average, 50)
  assert.equal(scored.length, 2)
  const data = reportInsights({
    scores: {
      correctness_average: 0,
      technicalDepthAverage: 9,
      edge_cases_average: 6,
      communicationAverage: 9,
    },
    perQuestionResults: [
      { missingConcepts: ['Concurrency', 'Concurrency'], suggestions: ['Review locking.'] },
    ],
  })
  assert.deepEqual(data.values, [0, 9, 6, 9])
  assert.equal(data.high, 9)
  assert.equal(data.low, 0)
  assert.deepEqual(data.concepts, ['Concurrency'])
  assert.equal(data.suggestion, 'Review locking.')
})

test('Incomplete, absent or equal dimensions never imply a weakest skill', () => {
  for (const report of [
    { scores: { correctnessAverage: 6, communicationAverage: 7 } },
    {
      scores: {
        correctnessAverage: 7,
        technicalDepthAverage: 7,
        edgeCasesAverage: 7,
        communicationAverage: 7,
      },
    },
    { scores: {}, evaluated_questions: 0, study_recommendations: ['Unsupported'] },
  ]) {
    const result = reportInsights(report)
    assert.equal(result.high, null)
    assert.equal(result.low, null)
    assert.equal(result.suggestion, undefined)
  }
})

test('A reported zero and the backend rating are preserved, with no weighted total inferred', () => {
  const source = {
    evaluated_questions: 1,
    scores: {
      correctness_average: 10,
      technical_depth_average: 6,
      edge_cases_average: 0,
      communication_average: 4,
    },
    performance_rating: 'Developing',
  }
  const data = assessment({ ...source, overall_score: 0 })
  assert.equal(data.score, 0)
  assert.equal(data.rating, source.performance_rating)
  assert.deepEqual(data.values, [10, 6, 0, 4])
  assert.equal(assessment(source).score, null)
  assert.equal(assessment({ ...source, overall_score: 25 }).score, null)
  assert.equal(assessment({ ...source, scores: { overallScore: 6.1 } }).score, 6.1)
})

test('Offline reports keep narrative, study suggestions and transcripts without attributing scores or gaps', () => {
  const data = assessment({
    evaluatedQuestions: 0,
    summaryNarrative: 'Offline mode',
    scores: { technicalDepthAverage: 8 },
    overallScore: 9,
    strengths: ['Unexpected'],
    improvementAreas: ['Unexpected'],
    studyRecommendations: ['Study suggestion'],
    perQuestionResults: [
      {
        questionNumber: 1,
        answerText: 'Saved',
        overallScore: 8,
        missingConcepts: ['Unverified'],
        feedback: 'Stale',
      },
    ],
  })
  assert.equal(data.score, null)
  assert.deepEqual(data.values, [null, null, null, null])
  assert.equal(data.questions[0].answer, 'Saved')
  assert.equal(data.questions[0].feedback, null)
  assert.equal(data.questions[0].score, null)
  assert.deepEqual(data.gaps, [])
  assert.deepEqual(data.strengths, [])
  assert.deepEqual(data.areas, [])
  assert.deepEqual(data.study, ['Study suggestion'])
  assert.equal(data.narrative, 'Offline mode')
})

test('An early finish separates unanswered, unscored and evaluated questions, including follow-up order', () => {
  const data = assessment({
    evaluated_questions: 1,
    total_questions: 3,
    per_question_results: [
      {
        question_number: 3,
        is_answered: false,
        overall_score: 9,
        topic: 'Technical Challenge #3',
        question_text: 'Question #3 prompt',
      },
      {
        question_number: 1,
        is_answered: true,
        is_evaluated: true,
        overall_score: 0,
        edge_cases_score: 0,
        correctness_score: 13,
        follow_ups: [
          { follow_up_number: 2, probing_reason: 'Explore alternatives' },
          { follow_up_number: 1, candidate_answer: 'Saved' },
        ],
      },
      {
        question_number: 2,
        is_evaluated: false,
        answer_text: 'Draft submitted',
        overall_score: 7,
        feedback: 'Ignored',
        missing_concepts: ['Ignored'],
      },
    ],
  })
  const [zero, unscored, skipped] = data.questions
  assert.equal(data.answered, 2)
  assert.deepEqual(zero.values, [null, null, 0, null])
  assert.equal(zero.score, 0)
  assert.equal(zero.followUps[0].answer, 'Saved')
  assert.equal(zero.followUps[1].feedback, undefined)
  assert.equal(unscored.score, null)
  assert.deepEqual(unscored.missing, [])
  assert.equal(skipped.answered, false)
  assert.equal(skipped.text, undefined)
  assert.equal(skipped.score, null)
})

test('Practice priorities count distinct evaluated questions only and library matches require a topic', () => {
  const data = assessment({
    perQuestionResults: [
      { questionNumber: 1, answerText: 'A', missingConcepts: ['Scheduling', 'Clock skew', 'clock skew'] },
      { questionNumber: 2, answerText: 'B', missingConcepts: [' Clock skew '] },
      { questionNumber: 3, answerText: 'C', isEvaluated: false, missingConcepts: ['Scheduling'] },
    ],
  })
  assert.deepEqual(data.gaps, [
    { topic: 'Clock skew', numbers: [1, 2] },
    { topic: 'Scheduling', numbers: [1] },
  ])
  const library = [{ keyTopics: ['Clock Skew'] }]
  assert.equal(challengeMatch(data, library).challenge, library[0])
  assert.equal(challengeMatch(data, [{ keyTopics: ['Clock Skewing'] }]), undefined)
  assert.equal(challengeMatch(assessment({}), library), undefined)
})

test('Use backend probing decisions while preserving legacy and last-question behavior', () => {
  assert.equal(needsFollowUp({ follow_up_recommended: true }, 1, 3), true)
  assert.equal(needsFollowUp({ follow_up_recommended: true }, 3, 3), false)
  assert.equal(needsFollowUp({ follow_up_recommended: false, missing_concepts: ['locks'] }, 1, 3), false)
})

test('Show only exact excerpts from evaluated answers and rank recurring gaps once per question', () => {
  const answer = {
    answer_text: 'Use a unique request key.',
    is_evaluated: true,
    evidence: 'unique request key',
    missing_concepts: ['Retries', 'Safe writes', 'safe writes'],
  }
  const data = assessment({
    evaluated_questions: 2,
    per_question_results: [
      { ...answer, question_number: 1 },
      { ...answer, question_number: 2, evidence: 'fabricated', missing_concepts: ['safe  writes'] },
      { ...answer, question_number: 3, is_evaluated: false },
    ],
  })
  assert.deepEqual(data.questions.map((q) => q.excerpt), ['unique request key', null, null])
  assert.deepEqual(data.gaps[0].numbers, [1, 2])
  assert.equal(data.gaps.length, 2)
})
