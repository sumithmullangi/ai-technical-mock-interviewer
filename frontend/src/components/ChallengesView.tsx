import { useState } from 'react'
import { Check, Copy, ArrowRight } from 'lucide-react'
import { Button, Empty, Meter, Modal, Notice } from './UI'
import { DETAILED_CHALLENGES as library, type ChallengeItem } from '../utils/challenges'
import { configure, problem, startSession } from '../utils/interviews'
import type { ConfiguredSession, StartedSessionData } from '../types'
import { useAuth } from '../context/useAuth'

const topics = [...new Set(library.map((item) => item.domainLabel))]
const levels = [...new Set(library.map((item) => item.difficulty))]
const languages = [...new Set(library.map((item) => item.language))]

export function ChallengesView({
  onStartSession,
  onConfigSaved,
  onSwitchToStudio,
}: {
  onStartSession: (session: StartedSessionData) => void
  onConfigSaved: (session: ConfiguredSession) => void
  onSwitchToStudio: () => void
}) {
  const { user } = useAuth()
  const key = 'mockinterview_reviewed_' + (user?.id ?? 'guest')
  const [reviewed, setReviewed] = useState<string[]>(() => {
    try {
      const ids: unknown = JSON.parse(localStorage.getItem(key) || '[]')
      return library.filter((c) => Array.isArray(ids) && ids.includes(c.id)).map((c) => c.id)
    } catch {
      return []
    }
  })
  const [query, setQuery] = useState('')
  const [topic, setTopic] = useState('')
  const [level, setLevel] = useState('')
  const [language, setLanguage] = useState('')
  const [item, select] = useState<ChallengeItem | undefined>(() => {
    const id = new URLSearchParams(location.search).get('challenge')
    return library.find((challenge) => challenge.id === id)
  })
  function closeChallenge() {
    select(undefined)
    const url = new URL(location.href)
    if (url.searchParams.has('challenge')) {
      url.searchParams.delete('challenge')
      window.history.replaceState(window.history.state, '', url)
    }
  }
  const [copy, setCopy] = useState('Copy')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [pending, setPending] = useState<ConfiguredSession>()
  const [localOnly, setLocalOnly] = useState(false)
  const filtered = library.filter(
    (c) =>
      (!topic || topic === c.domainLabel) &&
      (!level || level === c.difficulty) &&
      (!language || language === c.language) &&
      [c.summary, c.title, c.domain, ...c.keyTopics]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  )
  function toggle(id: string) {
    const next = reviewed.includes(id) ? reviewed.filter((x) => x !== id) : [...reviewed, id]
    setReviewed(next)
    try {
      localStorage.setItem(key, JSON.stringify(next))
    } catch {
      setLocalOnly(true)
    }
  }
  async function launch(c: ChallengeItem) {
    setBusy(true)
    setError('')
    try {
      const saved =
        pending ||
        (await configure({
          role: c.domain,
          difficulty: c.difficulty,
          primaryLanguage: c.language,
          questionCount: 5,
        }))
      setPending(saved)
      onConfigSaved(saved)
      onStartSession(await startSession(saved, 'text'))
    } catch (e) {
      setError(problem(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="page stack">
      <div className="split">
        <div className="tight">
          <span className="eyebrow">Practice library</span>
          <h1>Technical challenges</h1>
        </div>
        <Button onClick={onSwitchToStudio}>
          Custom interview <ArrowRight />
        </Button>
      </div>
      <div className="panel stack">
        <div className="tight">
          <p>
            {reviewed.length} of {library.length} marked as reviewed ·{' '}
            {localOnly ? 'This visit only' : 'On this device'}
          </p>
          <Meter value={reviewed.length} max={library.length} label="Challenges reviewed" />
        </div>
        <div className="filters">
          <input
            type="search"
            aria-label="Search challenges"
            placeholder="Search title or topic"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select aria-label="Topic" value={topic} onChange={(e) => setTopic(e.target.value)}>
            <option value="">All topics</option>
            {topics.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          <select aria-label="Difficulty" value={level} onChange={(e) => setLevel(e.target.value)}>
            <option value="">All levels</option>
            {levels.map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
          <select aria-label="Language" value={language} onChange={(e) => setLanguage(e.target.value)}>
            <option value="">All languages</option>
            {languages.map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
        </div>
      </div>
      <div className="split">
        <span role="status">{filtered.length} challenges</span>
        <button
          className="link"
          onClick={() => {
            setQuery('')
            setTopic('')
            setLevel('')
            setLanguage('')
          }}
        >
          Clear filters
        </button>
      </div>
      {!filtered.length && <Empty title="No challenges match these filters" />}
      <div className="cols">
        {filtered.map((c) => (
          <button
            key={c.id}
            className="panel stack challenge"
            onClick={() => {
              select(c)
              setError('')
              setPending(undefined)
              setCopy('Copy')
            }}
          >
            <div className="split">
              <span className="eyebrow">{c.domainLabel}</span>
              {reviewed.includes(c.id) && (
                <span className="pill good">
                  <Check />
                  Reviewed
                </span>
              )}
            </div>
            <div className="tight">
              <h2>{c.title}</h2>
              <p>{c.summary}</p>
            </div>
            <div className="split">
              <span className="muted">
                {c.difficulty} · {c.language}
              </span>
              <span className="link">
                Open challenge <ArrowRight />
              </span>
            </div>
          </button>
        ))}
      </div>
      {item && (
        <Modal title={item.title} wide busy={busy} onClose={closeChallenge}>
          <div className="row">
            {item.keyTopics.map((t) => (
              <span key={t} className="pill">
                {t}
              </span>
            ))}
          </div>
          <p className="whitespace-pre-wrap">{item.problemStatement}</p>
          <details>
            <summary>Concepts to cover</summary>
            {item.expectedConcepts.map((t) => (
              <p key={t}>{t}</p>
            ))}
          </details>
          <div className="split">
            <h3>Starter code · {item.language}</h3>
            <Button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(item.starterCode)
                  setCopy('Copied')
                } catch {
                  setCopy('Select code to copy')
                }
              }}
            >
              <Copy />
              {copy}
            </Button>
          </div>
          <pre>{item.starterCode}</pre>
          <p>
            A related interview generates five new questions for {item.domain} at {item.difficulty} level in{' '}
            {item.language}.
          </p>
          {error && <Notice>{error}</Notice>}
          <div className="split">
            <Button onClick={() => toggle(item.id)}>
              {reviewed.includes(item.id) ? 'Undo review' : 'Mark as reviewed'}
            </Button>
            <Button variant="primary" busy={busy} onClick={() => launch(item)}>
              {busy ? 'Starting…' : 'Start related interview'}
            </Button>
          </div>
        </Modal>
      )}
    </div>
  )
}
