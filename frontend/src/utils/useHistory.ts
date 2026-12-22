import { useEffect, useState } from 'react'
import { useAuth } from '../context/useAuth'
import type { UserInterviewHistoryItem } from '../types/auth'
import { interview, problem } from './interviews'

export function useHistory() {
  const { user, isLoading } = useAuth()
  const [version, reload] = useState(0)
  const [result, setResult] = useState<{
    owner: string
    version: number
    items: UserInterviewHistoryItem[]
    error?: string
  }>()
  const owner = user?.id
  useEffect(() => {
    if (!owner) return
    const controller = new AbortController()
    const { signal } = controller
    interview<UserInterviewHistoryItem[]>('/history', undefined, signal)
      .then((items) => {
        if (!signal.aborted) setResult({ owner, version, items })
      })
      .catch((e) => {
        if (!signal.aborted) setResult({ owner, version, items: [], error: problem(e) })
      })
    return () => controller.abort()
  }, [owner, version])
  const current = owner && result?.owner === owner && result.version === version ? result : undefined
  return {
    items: current?.items ?? [],
    loading: isLoading || (!!owner && !current),
    error: current?.error,
    retry: () => reload((v) => v + 1),
  }
}
