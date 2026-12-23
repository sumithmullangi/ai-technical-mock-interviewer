import { useEffect, useRef, useState } from 'react'
import type {
  AnswerEvaluationData,
  AnswerSubmitResponse,
  FollowUpQuestionData,
  InterviewQuestion,
  SessionAdvanceResponse,
  StartedSessionData,
} from '../types'
import { coaching, interview, problem } from './interviews'
import { needsFollowUp } from './analytics'

// Only the follow-up request generates a new prompt. Advancing can load a saved question.
const followUpPending = 'Preparing a follow-up…'

export interface Turn {
  question: number
  followUp?: number
  prompt: string
  answer: string
  feedback?: string
}

export function useInterview(session: StartedSessionData) {
  const path = '/' + encodeURIComponent(session.session_id)
  const total = session.config!.questionCount
  const options = coaching(session.config!)
  const [question, setQuestion] = useState<InterviewQuestion>(
    (session.current_question ?? session.currentQuestion)!,
  )
  const n = question.question_number ?? question.questionNumber!
  const [follow, setFollow] = useState(
    session.followUps?.find((f) => !(f.candidate_answer ?? f.candidateAnswer)),
  )
  const primary = question.question_text ?? question.questionText!
  const prompt = follow?.question_text ?? follow?.questionText ?? primary
  const [turns, setTurns] = useState<Turn[]>(() => {
    const initial: Turn[] = []
    if (session.savedAnswer?.answer_text)
      initial.push({ question: n, prompt: primary, answer: session.savedAnswer.answer_text })
    for (const f of session.followUps ?? []) {
      const answer = f.candidate_answer ?? f.candidateAnswer
      if (answer)
        initial.push({
          question: n,
          followUp: f.follow_up_number ?? f.followUpNumber,
          prompt: f.question_text ?? f.questionText!,
          answer,
        })
    }
    return initial
  })
  const [saved, setSaved] = useState(!!session.savedAnswer && !follow)
  const [completion, setCompletion] = useState<SessionAdvanceResponse>()
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [draft, setDraft] = useState('')
  const lock = useRef(false)
  const controller = useRef<AbortController | null>(null)
  useEffect(() => () => controller.current?.abort(), [])
  async function run(label: string, action: (signal: AbortSignal) => Promise<void>) {
    if (lock.current) return
    lock.current = true
    setBusy(label)
    setError('')
    controller.current = new AbortController()
    try {
      await action(controller.current.signal)
    } catch (e) {
      setError(problem(e))
    } finally {
      setBusy('')
      lock.current = false
    }
  }
  async function advance(signal: AbortSignal, early = false) {
    setBusy(early || n === total ? 'Finalizing interview…' : 'Preparing next question…')
    const result = await interview<SessionAdvanceResponse>(
      path + (early ? '/complete' : '/advance'),
      early ? {} : options,
      signal,
    )
    if (result.status === 'completed' || result.is_completed || result.isCompleted) {
      setCompletion(result)
      return
    }
    const next = result.current_question ?? result.currentQuestion
    if (!next || early) throw new Error('Could not confirm the next step. Reload the saved session.')
    setSaved(false)
    setQuestion(next)
    setFollow(undefined)
    setDraft('')
    setNotice('')
    window.scrollTo(0, 0)
  }
  async function askFollowUp(signal: AbortSignal) {
    setBusy(followUpPending)
    try {
      const extra = await interview<FollowUpQuestionData>(
        path + '/questions/' + n + '/follow-up',
        { primary_question_number: n },
        signal,
      )
      setFollow(extra)
      setSaved(false)
    } catch {
      if (!signal.aborted)
        setNotice(
          'Your answer is saved. A follow-up could not be confirmed. If continuing fails, reload the saved session.',
        )
    }
  }
  function submit(input: string, autoContinue = false) {
    const answer = input.trim()
    if (!answer || saved) return
    return run('Saving answer…', async (signal) => {
      setNotice('')
      if (follow) {
        const response = await interview<{ follow_up_recommended?: boolean }>(
          path + '/follow-ups/' + encodeURIComponent(follow.id) + '/answer',
          { answer_text: answer, adaptive: options.adaptive },
          signal,
        )
        setTurns((prev) => [
          ...prev,
          { question: n, followUp: follow.follow_up_number ?? follow.followUpNumber, prompt, answer },
        ])
        setSaved(true)
        setDraft('')
        if (response.follow_up_recommended && options.adaptive && n < total) {
          await askFollowUp(signal)
          return
        }
      } else {
        const response = await interview<AnswerSubmitResponse>(
          path + '/answers',
          { question_number: n, answer_text: answer },
          signal,
        )
        setSaved(true)
        setDraft('')
        setBusy('Evaluating your answer…')
        let evaluation: AnswerEvaluationData | undefined
        try {
          evaluation = await interview<AnswerEvaluationData>(
            path + '/evaluate',
            {
              answer_id: response.answer_id ?? response.answerId,
              question_number: n,
              question_text: primary,
              expected_concepts: question.expected_concepts ?? question.expectedConcepts ?? [],
            },
            signal,
          )
        } catch {
          if (signal.aborted) return
          setNotice(
            'Your answer is saved. Evaluation is unavailable for this turn. You can continue without a score.',
          )
        }
        setTurns((prev) => [...prev, { question: n, prompt, answer, feedback: evaluation?.feedback }])
        if (!evaluation) return
        if (needsFollowUp(evaluation, n, total)) {
          await askFollowUp(signal)
          return
        }
      }
      if (autoContinue) await advance(signal)
    })
  }
  return {
    question,
    n,
    total,
    prompt,
    primary,
    follow,
    turns,
    saved,
    complete: !!completion,
    completedAt: completion?.advanced_at ?? completion?.advancedAt,
    busy,
    generating: busy === followUpPending,
    error,
    notice,
    draft,
    setDraft,
    submit,
    next: () => run('Continuing…', (signal) => advance(signal)),
    end: () => run('Finishing…', (signal) => advance(signal, true)),
  }
}
