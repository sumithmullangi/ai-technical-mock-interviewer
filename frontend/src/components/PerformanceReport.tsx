import { useEffect, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  History,
  Printer,
  RefreshCw,
  Share2,
  UserRound,
} from 'lucide-react'
import type { StartedSessionData, InterviewReportData } from '../types'
import { useAuth } from '../context/useAuth'
import { interview, problem } from '../utils/interviews'
import { assessment, type Assessment } from '../utils/assessment'
import { Breakdown, Findings, Roadmap } from './AssessmentDetails'
import { ReportQuestions, ReportNavigation } from './ReportQuestions'
import { UserHistoryModal } from './UserHistoryModal'
import type { NavTab, ThemeMode } from './Navbar'
import { Button, Loading, Mark, Notice, ThemeButton } from './UI'

function Gauge({ score, rating }: { score: number | null; rating?: string }) {
  return (
    <div className="ar-gauge">
      {score !== null && (
        <svg viewBox="0 0 224 196" aria-hidden>
          <g fill="none" strokeWidth="8" strokeLinecap="round">
            <path stroke="var(--line)" d="M23.63 149.51 A96 96 0 1 1 200.37 149.51" />
            {score > 0 && (
              <path
                className="ar-arc"
                stroke="var(--accent)"
                d="M23.63 149.51 A96 96 0 1 1 200.37 149.51"
                pathLength="100"
                strokeDasharray={score * 10 + ' 100'}
              />
            )}
          </g>
          {Array.from({ length: 51 }, (_, i) => (
            <line
              key={i}
              transform={'rotate(' + (i * 4.52 - 113) + ' 112 112)'}
              x1="112"
              x2="112"
              y1="26"
              y2={i % 5 ? 30 : 35}
              stroke={i < score * 5 ? 'var(--accent)' : 'var(--stroke)'}
              strokeWidth={i % 5 ? 1 : 1.6}
            />
          ))}
        </svg>
      )}
      <div className="ar-score">
        <span>Overall score</span>
        <strong>
          {score === null ? '—' : score}
          {score !== null && <small> / 10</small>}
        </strong>
        {(rating || score === null) && <div>{rating || 'Unscored'}</div>}
      </div>
    </div>
  )
}

function reportDate(stamp?: string) {
  if (!stamp || !Number.isFinite(Date.parse(stamp))) return
  return new Date(stamp).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
}

interface ResultsProps {
  session: StartedSessionData
  completedAt?: string
  candidate?: string
  report: InterviewReportData
}

function Coverage({ data }: { data: Assessment }) {
  const { answered, total, evaluated } = data
  const missing = answered != null && evaluated != null ? Math.max(0, answered - evaluated) : 0
  return (
    <div className="ar-coverage">
      {answered != null && (
        <span>
          <strong>
            {answered}
            {total != null && ' of ' + total}
          </strong>{' '}
          answered
        </span>
      )}
      {evaluated != null && (
        <span>
          <strong>{evaluated}</strong> evaluated
        </span>
      )}
      {missing > 0 && evaluated !== 0 && (
        <span>
          <strong>{missing}</strong> without evaluation
        </span>
      )}
    </div>
  )
}

function Results({ session, completedAt, candidate, report: r }: ResultsProps) {
  const data = assessment(r)
  const completed = reportDate(completedAt)
  const date = completed ?? reportDate(r.created_at ?? r.createdAt)
  const level = r.difficulty || session.config?.difficulty
  const language = r.primary_language || r.primaryLanguage || session.config?.primaryLanguage
  return (
    <>
      <header className="ar-panel ar-header" id="overview" tabIndex={-1}>
        <div className="ar-summary">
          <div className="eyebrow">
            <Mark /> Interview report
          </div>
          <h1>{r.role || session.config?.role || 'Technical interview'}</h1>
          <div className="ar-meta">
            {candidate && (
              <span>
                <UserRound aria-hidden />
                {candidate}
              </span>
            )}
            {level && <span>{level}</span>}
            {language && <span>{language}</span>}
            {date && (
              <span>
                <CalendarDays aria-hidden />
                {completed ? 'Completed' : 'Report issued'} {date}
              </span>
            )}
          </div>
          <Coverage data={data} />
        </div>
        <Gauge score={data.score} rating={data.rating} />
        {(data.narrative || data.score === null) && (
          <div className="ar-narrative">
            <h2>Executive summary</h2>
            {data.score === null && (
              <p>
                {data.evaluated === 0
                  ? 'No evaluated answers were available to score.'
                  : 'The report does not include an overall score.'}
              </p>
            )}
            {data.narrative && <p className="ar-prose">{data.narrative}</p>}
          </div>
        )}
      </header>
      <ReportNavigation />
      <Breakdown data={data} />
      <Findings data={data} />
      <ReportQuestions questions={data.questions} />
      <Roadmap data={data} level={level} />
    </>
  )
}
export function PerformanceReport({
  session,
  completedAt,
  onReload,
  onResumeSession,
  onEndSession,
  onNavigateTab,
  theme,
  onToggleTheme,
}: {
  session: StartedSessionData
  completedAt?: string
  onReload: () => void
  onResumeSession: (id: string) => void
  onEndSession: () => void
  onNavigateTab: (t: NavTab) => void
  theme: ThemeMode
  onToggleTheme: () => void
}) {
  const [data, setData] = useState<InterviewReportData>()
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const { user } = useAuth()
  const [history, setHistory] = useState(false)
  const candidate =
    user && user.id === session.user_id
      ? user.full_name.trim()
      : session.user_id === null
        ? 'Guest candidate'
        : undefined
  const [request, setRequest] = useState({ regenerate: false })
  function fetchReport(regenerate: boolean) {
    setError('')
    setMessage('')
    setLoading(true)
    setRequest({ regenerate })
  }
  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    const url =
      '/' + encodeURIComponent(session.session_id) + '/report' + (request.regenerate ? '?refresh=true' : '')
    const timer = window.setTimeout(() => {
      interview<InterviewReportData>(url, undefined, signal)
        .then((report) => {
          if (!signal.aborted) setData(report)
        })
        .catch((e) => {
          if (!signal.aborted) setError(problem(e))
        })
        .finally(() => {
          if (!signal.aborted) setLoading(false)
        })
    }, 0)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [session.session_id, request])
  useEffect(() => {
    const folded = new Set<HTMLDetailsElement>()
    function expand() {
      document.querySelectorAll<HTMLDetailsElement>('.report details:not([open])').forEach((d) => {
        folded.add(d)
        d.open = true
      })
    }
    function restore() {
      folded.forEach((d) => {
        d.open = false
      })
      folded.clear()
    }
    window.addEventListener('beforeprint', expand)
    window.addEventListener('afterprint', restore)
    return () => {
      window.removeEventListener('beforeprint', expand)
      window.removeEventListener('afterprint', restore)
    }
  }, [])
  async function share() {
    try {
      if (navigator.share) await navigator.share({ title: 'Interview report', url: location.href })
      else {
        await navigator.clipboard.writeText(location.href)
        setMessage('Report link copied. Account access rules still apply.')
      }
    } catch (e) {
      if (!(e instanceof Error && e.name === 'AbortError'))
        setMessage('Could not share the link. Copy it from the address bar.')
    }
  }
  return (
    <div className="page report">
      <div className="split ar-toolbar ar-tools">
        <div className="row">
          <Button variant="quiet" onClick={onEndSession}>
            <ArrowLeft />
            Dashboard
          </Button>
          {user && (
            <Button variant="quiet" onClick={() => setHistory(true)}>
              <History />
              History
            </Button>
          )}
        </div>
        <div className="row">
          <ThemeButton theme={theme} onClick={onToggleTheme} />
          <Button
            title={error ? 'Read the saved report again' : 'Regenerate the report from saved evaluations'}
            busy={loading}
            onClick={() => fetchReport(!error && !!data)}
          >
            {!loading && <RefreshCw />}
            {error ? 'Retry' : 'Refresh'}
          </Button>
          <Button disabled={!data} onClick={() => window.print()}>
            <Printer />
            Print
          </Button>
          <Button disabled={!data} onClick={share}>
            <Share2 />
            Share
          </Button>
        </div>
      </div>
      {message && (
        <p className="ar-tools" role="status">
          {message}
        </p>
      )}
      {error && (
        <div className="ar-tools tight">
          <Notice>
            {error}
            {data && ' The previously loaded report is still shown.'}
          </Notice>
          {!data && (
            <div className="row">
              <Button onClick={onReload}>Reload session</Button>
            </div>
          )}
        </div>
      )}
      {data ? (
        <Results session={session} completedAt={completedAt} candidate={candidate} report={data} />
      ) : (
        loading && (
          <div className="ar-panel ar-loading">
            <h1>Preparing your report</h1>
            <Loading label="Loading interview report" />
            <Loading label="Loading question analysis" />
          </div>
        )
      )}
      <div className="split ar-footer ar-tools">
        <button className="link" onClick={() => onNavigateTab('landing')}>
          Home
        </button>
        <Button variant="primary" onClick={() => onNavigateTab('console')}>
          New interview <ArrowRight />
        </Button>
      </div>
      {history && user && (
        <UserHistoryModal onClose={() => setHistory(false)} onResumeSession={onResumeSession} />
      )}
    </div>
  )
}
