import { apiFetch } from './api'
import type {
  AnswerSubmitResponse,
  InterviewQuestion,
  FollowUpQuestionData,
  ConfiguredSession,
  InterviewConfig,
  StartedSessionData,
} from '../types'
import type { User } from '../types/auth'

const base = (import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '') || '') + '/api/v1/interviews'

export async function interview<T>(path: string, body?: object, signal?: AbortSignal): Promise<T> {
  const response = await apiFetch(base + path, {
    signal,
    ...(body ? { method: 'POST', body: JSON.stringify(body) } : {}),
  })
  if (!response.ok) {
    const errors: Record<number, string> = {
      401: 'Sign in to continue.',
      403: 'This interview belongs to another account.',
      404: 'Interview or question not found. Check the session ID.',
      409: 'The interview has changed. Resume it to load the latest step.',
      422: 'Check your input and try again.',
      429: 'The interviewer is busy. Try again shortly.',
    }
    throw new Error(errors[response.status] || 'The interview service is unavailable. Try again shortly.')
  }
  return (await response.json()) as T
}

export function problem(err: unknown) {
  return err instanceof Error && !(err instanceof TypeError)
    ? err.message
    : 'Could not reach the interview service. Check your connection and try again.'
}

export const roles = [
  'Backend Engineer (Distributed Systems)',
  'Full-Stack Web Architect',
  'Systems Infrastructure & Reliability',
  'Data & Analytics Pipeline Engineer',
]
export const levels = ['Junior', 'Mid', 'Senior', 'Staff'] as const
export const languages = ['Python', 'Java', 'SQL'] as const
// The previous shared key can contain a signed-in user's preferences.
export const guestPreferencesKey = 'mockinterview_guest_preferences_v1'

export function defaults(user: User | null) {
  let prefs = user?.preferences
  try {
    if (!user) prefs = JSON.parse(localStorage.getItem(guestPreferencesKey) || '{}')
  } catch {
    /* Storage is optional. */
  }
  const level =
    prefs?.difficulty || (user?.experience_level === 'Mid-Level' ? 'Mid' : user?.experience_level)
  const count = Number(prefs?.question_count)
  const config: InterviewConfig = {
    role: prefs?.preferred_role || user?.target_role || roles[0],
    difficulty: levels.find((l) => l === level) ?? 'Senior',
    primaryLanguage: languages.find((l) => l === prefs?.preferred_language) ?? 'Python',
    questionCount: Number.isInteger(count) && count >= 3 && count <= 10 ? count : 5,
    mode: prefs?.default_mode === 'text' ? 'text' : 'voice',
  }
  return { config, autoplay: prefs?.auto_play_voice !== false }
}

export function configure({ role, difficulty, primaryLanguage, questionCount }: InterviewConfig) {
  return interview<ConfiguredSession>('/config', {
    role: role.trim(),
    difficulty,
    primaryLanguage,
    questionCount,
  })
}

export async function startSession(saved: ConfiguredSession, mode: InterviewConfig['mode']) {
  const id = saved.session_id || saved.sessionId
  if (!id) throw new Error('The session was not registered. Try again.')
  const result = await interview<StartedSessionData>('/' + encodeURIComponent(id) + '/start', {})
  return { ...result, session_id: id, user_id: saved.user_id, config: saved.config, mode }
}

export async function loadSession(id: string, signal: AbortSignal): Promise<StartedSessionData> {
  const path = '/' + encodeURIComponent(id)
  const saved = await interview<ConfiguredSession>(path, undefined, signal)
  const details = {
    user_id: saved.user_id,
    session_id: id,
    config: saved.config,
    started_at: saved.created_at ?? saved.createdAt ?? '',
    message: saved.message,
  }
  if (saved.status === 'completed' || saved.status === 'configured')
    return { ...details, status: saved.status }
  const [question, answers] = await Promise.all([
    interview<InterviewQuestion>(path + '/question', undefined, signal),
    interview<AnswerSubmitResponse[]>(path + '/answers', undefined, signal),
  ])
  const n = question.question_number ?? question.questionNumber
  const savedAnswer = answers.find((a) => (a.question_number ?? a.questionNumber) === n)
  const followUps = savedAnswer
    ? await interview<FollowUpQuestionData[]>(path + '/questions/' + n + '/follow-ups', undefined, signal)
    : []
  return {
    ...details,
    status: 'in_progress',
    current_question: question,
    savedAnswer,
    followUps,
    mode: 'text',
  }
}
