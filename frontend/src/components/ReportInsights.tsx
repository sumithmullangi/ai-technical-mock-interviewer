import { useEffect, useState } from 'react'
import { ArrowRight, ArrowUpRight, Crosshair, TrendingUp } from 'lucide-react'
import { reportInsights } from '../utils/analytics'
import { interview, problem } from '../utils/interviews'
import { dimensions } from '../utils/rubric'
import type { InterviewReportData } from '../types'
import { Button, Loading, Meter, Notice } from './UI'

export function ReportInsights({
  id,
  openReport,
  practice,
}: {
  id: string
  openReport: () => void
  practice: () => void
}) {
  const [version, retry] = useState(0)
  const [error, setError] = useState('')
  const [report, setReport] = useState<InterviewReportData>()
  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    interview<InterviewReportData>('/' + encodeURIComponent(id) + '/report', undefined, signal)
      .then((r) => {
        if (!signal.aborted) setReport(r)
      })
      .catch((e) => {
        if (!signal.aborted) setError(problem(e))
      })
    return () => controller.abort()
  }, [id, version])
  if (error)
    return (
      <section className="insight-surface skill-error">
        <h2>Skill breakdown</h2>
        <Notice>{error}</Notice>
        <div className="row">
          <Button
            onClick={() => {
              setError('')
              retry((v) => v + 1)
            }}
          >
            Retry report
          </Button>
          <Button variant="quiet" onClick={openReport}>
            View report <ArrowUpRight />
          </Button>
        </div>
      </section>
    )
  if (!report)
    return (
      <div className="insight-surface skill-loading">
        <Loading label="Loading selected report" />
      </div>
    )
  const { values, high, low, concepts, suggestion } = reportInsights(report)
  const tied = high === null && values.every((v) => v !== null)
  const labels = (score: number) =>
    dimensions
      .filter((_, i) => values[i] === score)
      .map((d) => d.label)
      .join(' · ')
  const focus = low !== null ? dimensions.find((_, i) => values[i] === low) : undefined
  const tip =
    suggestion ??
    (concepts.length
      ? 'Revisit the missed concepts below, then explain them in your own words.'
      : focus?.hint)
  return (
    <>
      <section className="insight-surface skill-breakdown">
        <div className="split">
          <h2>Skill breakdown</h2>
          <button className="link" onClick={openReport}>
            View report <ArrowUpRight />
          </button>
        </div>
        <p className="muted">Selected interview · scores out of 10</p>
        <div className="skill-rows">
          {dimensions.map(({ label, weight }, i) => {
            const score = values[i]
            return (
              <div className="skill-line" key={label}>
                <div className="split">
                  <span>
                    {label} <small>{weight}% weight</small>
                  </span>
                  <strong>{score ?? 'Unscored'}</strong>
                </div>
                {score !== null && <Meter label={label} value={score} max={10} />}
              </div>
            )
          })}
        </div>
        {tied && <p className="muted">All four dimensions received the same score.</p>}
      </section>
      <section className="insight-surface practice-focus">
        <div className="focus-copy">
          <div className="row">
            <Crosshair />
            <h2>What to practice next</h2>
          </div>
          <p>{tip ?? 'This report has no specific practice suggestions yet.'}</p>
          {!!concepts.length && (
            <div className="focus-topics">
              <span>Missed concepts</span>
              {concepts.slice(0, 4).map((c) => (
                <span key={c}>{c}</span>
              ))}
              {concepts.length > 4 && (
                <button className="link" onClick={openReport}>
                  +{concepts.length - 4} in report
                </button>
              )}
            </div>
          )}
        </div>
        {high !== null && low !== null && (
          <dl className="focus-pair">
            <div>
              <dt>
                <TrendingUp />
                Strongest
              </dt>
              <dd>{labels(high)}</dd>
            </div>
            <div>
              <dt>
                <Crosshair />
                Lowest score
              </dt>
              <dd>{labels(low)}</dd>
            </div>
          </dl>
        )}
        <Button onClick={practice}>
          Explore challenges
          <ArrowRight />
        </Button>
      </section>
    </>
  )
}
