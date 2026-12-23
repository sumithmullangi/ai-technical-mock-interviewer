import type { UserInterviewHistoryItem as Entry } from '../types/auth'
import type { InterviewReportData, AnswerEvaluationData } from '../types'

export function summarize(history: Entry[]) {
  const complete = history.filter((item) => item.status === 'completed')
  const scored = complete.filter(
    (item): item is Entry & { score: number } =>
      typeof item.score === 'number' && Number.isFinite(item.score) && item.score >= 0 && item.score <= 100,
  )
  const average = scored.length
    ? Math.round(scored.reduce((sum, item) => sum + item.score, 0) / scored.length)
    : null
  return { complete, scored, average }
}

export function needsFollowUp(evaluation: AnswerEvaluationData, current: number, total: number) {
  if (evaluation.follow_up_recommended !== undefined)
    return current < total && evaluation.follow_up_recommended
  const { scores } = evaluation
  return (
    current < total &&
    (!!(evaluation.missing_concepts ?? evaluation.missingConcepts)?.length ||
      (scores.technical_depth ?? scores.technicalDepth ?? Infinity) < 7 ||
      (scores.edge_cases ?? scores.edgeCases ?? Infinity) < 7)
  )
}

export function interviewDate(item: Entry) {
  const time = Date.parse(item.created_at ?? item.createdAt ?? '')
  return Number.isFinite(time) ? new Date(time) : null
}

// Use local calendar days so midnight and daylight-saving changes don't skew the week.
export function practiceActivity(items: Entry[], now: Date) {
  const days = Array.from({ length: 7 }, (_, i) => ({
    date: new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6 + i),
    count: 0,
  }))
  const byDate = new Map(days.map((day) => [day.date.toDateString(), day]))
  let attempted = 0
  for (const item of items) {
    if (item.status === 'configured') continue
    if (!Array.isArray(item.primary_answer_times)) return null
    for (const stamp of item.primary_answer_times) {
      const time = Date.parse(stamp)
      if (!Number.isFinite(time) || time > now.getTime()) return null
      attempted++
      const slot = byDate.get(new Date(time).toDateString())
      if (slot) slot.count++
    }
  }
  return { attempted, days, active: days.filter((d) => d.count > 0).length }
}

export function reportInsights(report: InterviewReportData) {
  const scores = report.scores
  const evaluated = report.evaluated_questions ?? report.evaluatedQuestions
  const values = [
    scores?.correctness_average ?? scores?.correctnessAverage,
    scores?.technical_depth_average ?? scores?.technicalDepthAverage,
    scores?.edge_cases_average ?? scores?.edgeCasesAverage,
    scores?.communication_average ?? scores?.communicationAverage,
  ].map((score) =>
    evaluated !== 0 && typeof score === 'number' && Number.isFinite(score) && score >= 0 && score <= 10
      ? score
      : null,
  )
  const known = values.filter((v) => v !== null)
  const comparable = known.length === values.length && Math.max(...known) !== Math.min(...known)
  const questions = report.per_question_results ?? report.perQuestionResults ?? []
  const gaps = questions.flatMap((q) => q.missing_concepts ?? q.missingConcepts ?? [])
  const concepts = [...new Set(gaps.map((t) => t.trim()).filter(Boolean))]
  const suggestions = [
    ...(report.study_recommendations ?? report.studyRecommendations ?? []),
    ...questions.flatMap((q) => q.suggestions ?? []),
    ...(report.improvement_areas ?? report.improvementAreas ?? []),
  ]
    .map((t) => t.trim())
    .filter(Boolean)
  return {
    values,
    high: comparable ? Math.max(...known) : null,
    low: comparable ? Math.min(...known) : null,
    concepts: evaluated === 0 ? [] : concepts,
    suggestion: evaluated === 0 ? undefined : suggestions[0],
  }
}
