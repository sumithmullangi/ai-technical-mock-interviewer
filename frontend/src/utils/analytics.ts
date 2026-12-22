import type { UserInterviewHistoryItem as Entry } from '../types/auth'
import type { AnswerEvaluationData } from '../types'

export function summarize(history: Entry[]) {
  const complete = history.filter((item) => item.status === 'completed')
  const scored = complete.filter(
    (item): item is Entry & { score: number } =>
      typeof item.score === 'number' && Number.isFinite(item.score),
  )
  const average = scored.length
    ? Math.round(scored.reduce((sum, item) => sum + item.score, 0) / scored.length)
    : null
  return { complete, scored, average }
}

export function needsFollowUp(evaluation: AnswerEvaluationData, current: number, total: number) {
  const { scores } = evaluation
  return (
    current < total &&
    (!!(evaluation.missing_concepts ?? evaluation.missingConcepts)?.length ||
      (scores.technical_depth ?? scores.technicalDepth ?? Infinity) < 7 ||
      (scores.edge_cases ?? scores.edgeCases ?? Infinity) < 7)
  )
}
