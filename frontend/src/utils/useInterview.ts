import { useEffect, useRef, useState } from 'react'
import type {
  AnswerEvaluationData,
  AnswerSubmitResponse,
  FollowUpQuestionData,
  InterviewQuestion,
  SessionAdvanceResponse,
  StartedSessionData,
} from '../types'
import { interview, problem } from './interviews'
import { needsFollowUp } from './analytics'

interface Turn {
  prompt: string
  answer: string
  feedback?: string
}

export function useInterview(session: StartedSessionData) {
  const path = '/' + encodeURIComponent(session.session_id)
  const total = session.config!.questionCount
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
      initial.push({ prompt: primary, answer: session.savedAnswer.answer_text })
    for (const f of session.followUps ?? []) {
      const answer = f.candidate_answer ?? f.candidateAnswer
      if (answer) initial.push({ prompt: f.question_text ?? f.questionText!, answer })
    }
    return initial
  })
  const [saved, setSaved] = useState(!!session.savedAnswer && !follow)
  const [complete, setComplete] = useState(false)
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
      {},
      signal,
    )
    if (result.status === 'completed' || result.is_completed || result.isCompleted) {
      setComplete(true)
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
  function submit(input: string, autoContinue = false) {
    const answer = input.trim()
    if (!answer || saved) return
    return run('Saving answer…', async (signal) => {
      setNotice('')
      if (follow) {
        await interview(
          path + '/follow-ups/' + encodeURIComponent(follow.id) + '/answer',
          { answer_text: answer },
          signal,
        )
        setTurns((prev) => [...prev, { prompt, answer }])
        setSaved(true)
        setDraft('')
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
        setTurns((prev) => [...prev, { prompt, answer, feedback: evaluation?.feedback }])
        if (!evaluation) return
        if (needsFollowUp(evaluation, n, total)) {
          setBusy('Preparing a follow-up…')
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
    complete,
    busy,
    error,
    notice,
    draft,
    setDraft,
    submit,
    next: () => run('Continuing…', (signal) => advance(signal)),
    end: () => run('Finishing…', (signal) => advance(signal, true)),
  }
}
