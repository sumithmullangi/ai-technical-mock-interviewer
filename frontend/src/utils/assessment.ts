import type { InterviewReportData, QuestionReportItemData } from '../types'
import type { ChallengeItem } from './challenges'
import { reportInsights } from './analytics.ts'

function valid(value?: number | null) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 10 ? value : null
}
function lines(items?: string[]) {
  return [...new Set((items ?? []).map((s) => s.trim()).filter(Boolean))]
}

function reviewQuestion(q: QuestionReportItemData, hasEvaluations: boolean) {
  const number = q.question_number ?? q.questionNumber!
  const text = q.question_text ?? q.questionText
  const answer = q.answer_text ?? q.answerText
  const answered = q.is_answered ?? q.isAnswered ?? !!answer?.trim()
  const score = valid(q.overall_score ?? q.overallScore)
  const values = [
    q.correctness_score ?? q.correctnessScore,
    q.technical_depth_score ?? q.technicalDepthScore,
    q.edge_cases_score ?? q.edgeCasesScore,
    q.communication_score ?? q.communicationScore,
  ].map(valid)
  const missing = lines(q.missing_concepts ?? q.missingConcepts)
  const evidence =
    score !== null ||
    values.some((v) => v !== null) ||
    !!(q.feedback || missing.length || q.strengths?.length || q.weaknesses?.length || q.suggestions?.length)
  const evaluated = hasEvaluations && answered && (q.is_evaluated ?? q.isEvaluated ?? evidence)
  // Older reports without a stored question set contain generated placeholder labels.
  const placeholder =
    text === 'Question #' + number + ' prompt' && q.topic === 'Technical Challenge #' + number
  const followUps = (q.follow_ups ?? q.followUps ?? [])
    .map((f) => ({
      id: f.id,
      number: f.follow_up_number ?? f.followUpNumber!,
      prompt: f.question_text ?? f.questionText,
      answer: f.candidate_answer ?? f.candidateAnswer,
      reason: f.probing_reason ?? f.probingReason,
      feedback: f.feedback,
    }))
    .sort((a, b) => a.number - b.number)
  return {
    number,
    topic: placeholder ? undefined : q.topic || q.title,
    difficulty: q.difficulty,
    text: placeholder ? undefined : text,
    code: q.starter_code ?? q.starterCode,
    answered,
    answer,
    evaluated,
    score: evaluated ? score : null,
    values: values.map((v) => (evaluated ? v : null)),
    excerpt: evaluated && q.evidence && answer?.includes(q.evidence) ? q.evidence : null,
    feedback: evaluated ? q.feedback : null,
    strengths: evaluated ? lines(q.strengths) : [],
    weaknesses: evaluated ? lines(q.weaknesses) : [],
    missing: evaluated ? missing : [],
    suggestions: evaluated ? lines(q.suggestions) : [],
    followUps,
  }
}
export type ReviewQuestion = ReturnType<typeof reviewQuestion>

function missedConcepts(questions: ReviewQuestion[]) {
  const index = new Map<string, { topic: string; numbers: number[] }>()
  for (const question of questions) {
    for (const topic of question.missing) {
      const key = topic.trim().toLowerCase().replace(/\s+/g, ' ')
      const group = index.get(key) ?? { topic, numbers: [] }
      if (!group.numbers.includes(question.number)) group.numbers.push(question.number)
      index.set(key, group)
    }
  }
  return [...index.values()].sort((a, b) => b.numbers.length - a.numbers.length)
}

export function assessment(r: InterviewReportData) {
  const evaluated = r.evaluated_questions ?? r.evaluatedQuestions
  const questions = (r.per_question_results ?? r.perQuestionResults ?? [])
    .map((q) => reviewQuestion(q, evaluated !== 0))
    .sort((a, b) => a.number - b.number)
  const count = evaluated ?? (questions.length ? questions.filter((q) => q.evaluated).length : undefined)
  const available = count !== 0
  const { values, high, low } = reportInsights(r)
  return {
    questions,
    gaps: missedConcepts(questions),
    score: available
      ? valid(r.overall_score ?? r.overallScore ?? r.scores?.overall_score ?? r.scores?.overallScore)
      : null,
    rating: r.performance_rating ?? r.performanceRating,
    total: r.total_questions ?? r.totalQuestions,
    answered:
      r.answered_questions ??
      r.answeredQuestions ??
      (questions.length ? questions.filter((q) => q.answered).length : undefined),
    evaluated: count,
    narrative: r.summary_narrative ?? r.summaryNarrative,
    strengths: available ? lines(r.strengths) : [],
    areas: available ? lines(r.improvement_areas ?? r.improvementAreas ?? r.weaknesses) : [],
    study: lines(r.study_recommendations ?? r.studyRecommendations),
    values: values.map((v) => (available ? v : null)),
    high: available ? high : null,
    low: available ? low : null,
  }
}
export type Assessment = ReturnType<typeof assessment>

// Match whole library topic phrases only. A similar role alone is insufficient.
export function challengeMatch(assessment: Assessment, library: ChallengeItem[]) {
  const normalize = (s: string) =>
    ' ' +
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim() +
    ' '
  const sources = [
    ...assessment.gaps.map((g) => g.topic),
    ...assessment.areas,
    ...assessment.questions.flatMap((q) => q.suggestions),
    ...assessment.study,
    ...assessment.questions.flatMap((q) => (q.topic ? [q.topic] : [])),
  ]
  for (const source of sources) {
    const words = normalize(source)
    for (const challenge of library) {
      const topic = challenge.keyTopics.find((t) => words.includes(normalize(t)))
      if (topic) return { challenge, topic }
    }
  }
}
