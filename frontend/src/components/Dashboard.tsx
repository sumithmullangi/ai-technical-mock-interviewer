import { useEffect, useState } from 'react'
import { ArrowRight, Plus, RefreshCw } from 'lucide-react'
import { useAuth } from '../context/useAuth'
import { summarize } from '../utils/analytics'
import { useHistory } from '../utils/useHistory'
import { interview } from '../utils/interviews'
import { dimensions } from '../utils/rubric'
import type { InterviewReportData } from '../types'
import type { UserInterviewHistoryItem as Entry } from '../types/auth'
import { Button, Empty, Loading, Meter, Notice } from './UI'
import { HistoryList } from './UserHistoryModal'
import type { NavTab } from './Navbar'

function Trend({ items }: { items: (Entry & { score: number })[] }) {
  const data = items.slice(0, 10).reverse()
  if (!data.length)
    return (
      <Empty title="No scores yet">
        <p>Your first evaluated interview will appear here.</p>
      </Empty>
    )
  return (
    <div className="trend">
      {[100, 75, 50, 25, 0].map((n) => (
        <div key={n} className="rule" style={{ bottom: n + '%' }}>
          <span>{n}</span>
        </div>
      ))}
      <div className="columns">
        {data.map((item) => (
          <div key={item.session_id} className="column" style={{ height: item.score + '%' }}>
            <span>{item.score}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function LatestSkills({ id }: { id: string }) {
  const [report, setReport] = useState<InterviewReportData>()
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    interview<InterviewReportData>('/' + encodeURIComponent(id) + '/report', undefined, controller.signal)
      .then((r) => {
        if (!controller.signal.aborted) setReport(r)
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true)
      })
    return () => controller.abort()
  }, [id])
  if (failed)
    return <Notice>Couldn’t load the latest report. Open the report from your history to retry.</Notice>
  if (!report) return <Loading />
  const s = report.scores
  const values = [
    s.correctness_average ?? s.correctnessAverage,
    s.technical_depth_average ?? s.technicalDepthAverage,
    s.edge_cases_average ?? s.edgeCasesAverage,
    s.communication_average ?? s.communicationAverage,
  ]
  const recommendation = (report.study_recommendations ?? report.studyRecommendations)?.[0]
  return (
    <div className="stack">
      {dimensions.map(({ label }, i) => {
        const value = values[i]
        return (
          <div key={label} className="tight">
            <div className="split">
              <span>{label}</span>
              <span>{value == null ? 'Unscored' : value + '/10'}</span>
            </div>
            {value != null && <Meter label={label} value={value} max={10} />}
          </div>
        )
      })}
      {recommendation && (
        <p>
          <strong>Practice next</strong>
          <br />
          {recommendation}
        </p>
      )}
    </div>
  )
}

export function Dashboard({
  onNewInterview,
  onResumeSession,
  onNavigateTab,
  onOpenAuth,
  onHistory,
}: {
  onNewInterview: () => void
  onResumeSession: (id: string) => void
  onNavigateTab: (t: NavTab) => void
  onOpenAuth: (mode: 'login' | 'signup') => void
  onHistory: () => void
}) {
  const { user } = useAuth()
  const { items, loading, error, retry } = useHistory()
  const { complete, scored, average } = summarize(items)
  const unfinished = items.find((i) => i.status === 'in_progress')
  const [now] = useState(Date.now)
  const week = items.filter(
    (i) => now - new Date(i.created_at ?? i.createdAt ?? '').getTime() < 7 * 86400000,
  ).length
  return (
    <div className="page stack">
      <div className="split">
        <div className="tight">
          <span className="eyebrow">Dashboard</span>
          <h1>{user ? 'Welcome back, ' + user.full_name.split(' ')[0] : 'Your practice space'}</h1>
        </div>
        <Button variant="primary" onClick={onNewInterview}>
          <Plus />
          New interview
        </Button>
      </div>
      {loading ? (
        <Loading />
      ) : !user ? (
        <div className="panel">
          <Empty title="Keep your interviews together">
            <p>Sign in to resume previous sessions and track your scores.</p>
            <div className="row">
              <Button onClick={() => onOpenAuth('login')}>Sign in</Button>
              <Button variant="primary" onClick={() => onOpenAuth('signup')}>
                Create account
              </Button>
            </div>
          </Empty>
        </div>
      ) : error ? (
        <Notice>
          {error}{' '}
          <button className="link" onClick={retry}>
            Retry
          </button>
        </Notice>
      ) : (
        <>
          <div className="panel stats">
            {[
              ['Interviews', items.length],
              ['Completed', complete.length],
              ['Average score', average == null ? '—' : average + '/100'],
              ['Last 7 days', week],
            ].map(([name, value]) => (
              <div key={name}>
                <p>{name}</p>
                <strong>{value}</strong>
              </div>
            ))}
          </div>
          <div className="cols">
            <div className="panel stack">
              <h2>Score history</h2>
              <p className="muted">Recent scored sessions · oldest to newest</p>
              <Trend items={scored} />
            </div>
            <div className="panel stack">
              <h2>Skills</h2>
              {scored.length ? (
                <>
                  <p className="muted">Latest scored session · {scored[0].config.role}</p>
                  <LatestSkills key={scored[0].session_id} id={scored[0].session_id} />
                </>
              ) : (
                <Empty title="Waiting for an evaluation">
                  <p>Your first report will show how you performed in each scoring dimension.</p>
                </Empty>
              )}
            </div>
          </div>
          <div className="panel split next">
            <div className="tight">
              <span className="eyebrow">Recommended next</span>
              <h3>
                {unfinished
                  ? 'Continue ' + unfinished.config.role
                  : user.target_role
                    ? 'Practice for ' + user.target_role
                    : 'Work through a technical challenge'}
              </h3>
            </div>
            <Button
              onClick={() =>
                unfinished
                  ? onResumeSession(unfinished.session_id)
                  : user.target_role
                    ? onNewInterview()
                    : onNavigateTab('challenges')
              }
            >
              {unfinished ? 'Resume' : user.target_role ? 'Set up interview' : 'Find a challenge'}
              <ArrowRight />
            </Button>
          </div>
          <div className="panel stack">
            <div className="split">
              <h2>Recent interviews</h2>
              <div className="row">
                <button className="link" onClick={onHistory}>
                  View all
                </button>
                <Button variant="quiet" className="icon" aria-label="Refresh history" onClick={retry}>
                  <RefreshCw />
                </Button>
              </div>
            </div>
            {items.length ? (
              <HistoryList items={items.slice(0, 5)} open={onResumeSession} />
            ) : (
              <Empty title="No sessions yet">
                <p>Start your first interview to see it here.</p>
              </Empty>
            )}
          </div>
        </>
      )}
    </div>
  )
}
