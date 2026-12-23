import { useEffect, useState } from 'react'
import {
  ArrowRight,
  CalendarDays,
  CheckCheck,
  ChevronRight,
  CirclePlay,
  CodeXml,
  History,
  ListChecks,
  Plus,
  RefreshCw,
  Settings,
  Target,
  Trophy,
  UserRound,
} from 'lucide-react'
import { useAuth } from '../context/useAuth'
import { summarize, practiceActivity } from '../utils/analytics'
import { useHistory } from '../utils/useHistory'
import type { UserInterviewHistoryItem as Entry } from '../types/auth'
import { Button, Loading, Notice } from './UI'
import { Signal } from './Signal'
import { HistoryList } from './UserHistoryModal'
import { ScoreTrend } from './ScoreTrend'
import { ReportInsights } from './ReportInsights'
import type { NavTab } from './Navbar'
import '../dashboard.css'

interface Actions {
  onNewInterview: () => void
  onResumeSession: (id: string) => void
  onNavigateTab: (t: NavTab) => void
  onOpenAuth: (mode: 'login' | 'signup') => void
  onHistory: () => void
}

function Overview({ items, stats }: { items: Entry[]; stats: ReturnType<typeof summarize> }) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
    const timer = window.setTimeout(() => setNow(new Date()), Math.max(1, next.getTime() - Date.now()))
    return () => window.clearTimeout(timer)
  }, [now])
  const { complete, scored, average } = stats
  const activity = practiceActivity(items, now)
  const peak = activity ? Math.max(1, ...activity.days.map((d) => d.count)) : 1
  const best = scored.length ? scored.reduce((top, s) => Math.max(top, s.score), 0) : null
  const metrics = [
    {
      Icon: CheckCheck,
      name: 'Completed',
      value: complete.length,
      hint: items.length + ' total ' + (items.length === 1 ? 'session' : 'sessions'),
    },
    {
      Icon: Target,
      name: 'Average score',
      value: average,
      hint: scored.length
        ? scored.length + ' scored ' + (scored.length === 1 ? 'interview' : 'interviews')
        : 'No scores yet',
      unit: '/100',
    },
    {
      Icon: Trophy,
      name: 'Personal best',
      value: best,
      hint: best === null ? 'No scores yet' : 'Highest final score',
      unit: '/100',
    },
    {
      Icon: ListChecks,
      name: 'Questions attempted',
      value: activity?.attempted,
      hint: activity ? 'Primary answers only' : 'Count unavailable',
    },
  ]
  return (
    <dl className="insight-surface overview-strip" aria-label="Performance overview">
      {metrics.map(({ Icon, name, value, unit, hint }) => (
        <div key={name}>
          <dt>
            <Icon />
            {name}
          </dt>
          <dd>
            {value ?? '—'}
            {value != null && unit && <small>{unit}</small>}
          </dd>
          <dd>{hint}</dd>
        </div>
      ))}
      <div className="activity-metric">
        <dt>
          <CalendarDays />
          Active days
        </dt>
        <dd>
          {activity ? (
            <>
              {activity.active}
              <small>/7</small>
              <span
                className="activity-bars"
                role="img"
                aria-label={
                  'Primary answers by day. ' +
                  activity.days.map(({ date, count }) => date.toLocaleDateString() + ' ' + count).join(', ')
                }
              >
                {activity.days.map(({ date, count }) => (
                  <span
                    key={date.getTime()}
                    title={
                      date.toLocaleDateString() +
                      ' · ' +
                      count +
                      ' primary ' +
                      (count === 1 ? 'answer' : 'answers')
                    }
                    style={{ height: count ? Math.max(12, (100 * count) / peak) + '%' : '2px' }}
                    data-empty={!count}
                  />
                ))}
              </span>
            </>
          ) : (
            '—'
          )}
        </dd>
        <dd>{activity ? 'Last 7 days' : 'Activity unavailable'}</dd>
      </div>
    </dl>
  )
}

function Performance({
  scored,
  actions,
}: {
  scored: ReturnType<typeof summarize>['scored']
  actions: Actions
}) {
  const [choice, select] = useState<string>()
  const selected = scored.find((item) => item.session_id === choice) ?? scored[0]
  return (
    <div className="performance-grid">
      <ScoreTrend items={scored} selected={selected} select={select} />
      <ReportInsights
        key={selected.session_id}
        id={selected.session_id}
        openReport={() => actions.onResumeSession(selected.session_id)}
        practice={() => actions.onNavigateTab('challenges')}
      />
    </div>
  )
}

function DashboardLoading() {
  return (
    <div className="dashboard-loading" aria-busy="true">
      <Loading label="Loading performance overview" />
      <Loading label="Loading scores" />
      <Loading label="Loading skills" />
    </div>
  )
}

export function Dashboard(actions: Actions) {
  const { user } = useAuth()
  const { items, loading, error, retry } = useHistory()
  const { onNewInterview, onNavigateTab, onResumeSession, onHistory, onOpenAuth } = actions
  const stats = summarize(items)
  const { scored, complete } = stats
  const unfinished = items.find((i) => i.status === 'in_progress')
  const setup = items.find((i) => i.status === 'configured')
  const firstName = user?.full_name.trim().split(/\s+/)[0]
  const context =
    loading || error
      ? 'Review your practice and choose your next interview.'
      : unfinished
        ? 'Your ' + unfinished.config.role + ' interview is ready to resume.'
        : scored.length
          ? 'Choose a score to explore the feedback behind it.'
          : user?.target_role
            ? 'Practice for your next ' + user.target_role + ' interview.'
            : 'Start with one interview to find your next practice goal.'
  return (
    <div className="page performance-home">
      <div className="performance-heading split">
        <div>
          <h1>
            {user ? 'Welcome back' + (firstName ? ', ' + firstName : '') : 'Your practice space'}
            <span>.</span>
          </h1>
          <p>{user ? context : 'Keep your interviews, reports and practice goals together.'}</p>
        </div>
        <div className="row">
          {unfinished && (
            <Button onClick={() => onResumeSession(unfinished.session_id)}>
              <CirclePlay />
              Resume interview
            </Button>
          )}
          <Button variant="primary" onClick={onNewInterview}>
            <Plus />
            New interview
          </Button>
        </div>
      </div>
      {loading ? (
        <DashboardLoading />
      ) : !user ? (
        <section className="insight-surface score-empty">
          <div className="tight">
            <h2>Track your performance</h2>
            <p>Sign in to resume saved interviews and see how your scores change over time.</p>
            <div className="row">
              <Button variant="primary" onClick={() => onOpenAuth('login')}>
                Sign in
              </Button>
              <Button onClick={() => onOpenAuth('signup')}>Create account</Button>
            </div>
          </div>
          <Signal />
        </section>
      ) : error ? (
        <Notice>
          {error}{' '}
          <button className="link" onClick={retry}>
            Retry
          </button>
        </Notice>
      ) : (
        <>
          <Overview items={items} stats={stats} />
          {scored.length ? (
            <Performance scored={scored} actions={actions} />
          ) : (
            <section className="insight-surface score-empty">
              <div className="tight">
                <span className="eyebrow">Performance</span>
                <h2>{complete.length ? 'No recorded scores yet' : 'Your first score starts here'}</h2>
                <p>
                  {complete.length
                    ? 'Completed sessions without scores are excluded from your average. Open a report to check the available feedback.'
                    : 'Complete an interview with evaluated answers to see your score, skill breakdown and practice suggestions.'}
                </p>
                <div>
                  <Button
                    onClick={() =>
                      complete.length
                        ? onResumeSession(complete[0].session_id)
                        : unfinished
                          ? onResumeSession(unfinished.session_id)
                          : setup
                            ? onResumeSession(setup.session_id)
                            : onNewInterview
                    }
                  >
                    {complete.length
                      ? 'View latest report'
                      : unfinished
                        ? 'Continue interview'
                        : setup
                          ? 'Review saved setup'
                          : 'Set up an interview'}
                    <ArrowRight />
                  </Button>
                </div>
              </div>
              <Signal />
            </section>
          )}
          <section className="insight-surface recent-section">
            <div className="split">
              <h2>Recent interviews</h2>
              <div className="row">
                <button className="link" onClick={onHistory}>
                  View all
                </button>
                <Button
                  variant="quiet"
                  className="icon"
                  aria-label="Refresh history"
                  title="Refresh history"
                  onClick={retry}
                >
                  <RefreshCw />
                </Button>
              </div>
            </div>
            {items.length ? (
              <HistoryList items={items.slice(0, 5)} open={onResumeSession} />
            ) : (
              <p>No interviews yet. Saved setups and completed reports will appear here.</p>
            )}
          </section>
        </>
      )}
      {user && (
        <nav className="practice-links" aria-label="Dashboard shortcuts">
          <button onClick={() => onNavigateTab('challenges')}>
            <CodeXml />
            Challenges
            <ChevronRight />
          </button>
          <button onClick={onHistory}>
            <History />
            Interview history
            <ChevronRight />
          </button>
          <button onClick={() => onNavigateTab('profile')}>
            <UserRound />
            Profile
            <ChevronRight />
          </button>
          <button onClick={() => onNavigateTab('settings')}>
            <Settings />
            Settings
            <ChevronRight />
          </button>
        </nav>
      )}
    </div>
  )
}
