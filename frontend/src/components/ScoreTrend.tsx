import { useId } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { interviewDate } from '../utils/analytics'
import type { UserInterviewHistoryItem as Entry } from '../types/auth'
import { Button } from './UI'

type Scored = Entry & { score: number }
const dateLabel = (item: Entry) =>
  interviewDate(item)?.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
export function ScoreTrend({
  items,
  selected,
  select,
}: {
  items: Scored[]
  selected: Scored
  select: (id: string) => void
}) {
  const fill = useId()
  const data = items.slice(0, 10).reverse()
  const position = data.indexOf(selected)
  const points = data.map((entry, i) => ({
    entry,
    x: data.length === 1 ? 50 : (100 * i) / (data.length - 1),
    y: 100 - entry.score,
  }))
  const path = points.map(({ x, y }, i) => (i ? 'L' : 'M') + x + ' ' + y).join(' ')
  const previous = position > 0 ? data[position - 1] : null
  const delta = previous ? selected.score - previous.score : null
  return (
    <section className="insight-surface score-trend" aria-labelledby="trend-heading">
      <div className="split">
        <h2 id="trend-heading">Score trend</h2>
        {data.length > 1 && (
          <div className="trend-controls">
            <Button
              variant="quiet"
              aria-label="Previous scored interview"
              disabled={!previous}
              onClick={() => previous && select(previous.session_id)}
            >
              <ChevronLeft />
            </Button>
            <span>
              {position + 1} / {data.length}
            </span>
            <Button
              variant="quiet"
              aria-label="Next scored interview"
              disabled={position === data.length - 1}
              onClick={() => select(data[position + 1].session_id)}
            >
              <ChevronRight />
            </Button>
          </div>
        )}
      </div>
      {data.length > 1 && <p className="muted">Last {data.length} scored interviews · by creation date</p>}
      <div className="trend-readout" aria-live="polite">
        <strong key={selected.session_id}>
          {selected.score}
          <small>/100</small>
        </strong>
        {delta !== null && (
          <span className={delta > 0 ? 'good' : delta < 0 ? 'lower' : ''}>
            {delta > 0 ? '+' : ''}
            {delta === 0 ? 'No change' : delta + ' ' + (Math.abs(delta) === 1 ? 'point' : 'points')} vs
            previous
          </span>
        )}
      </div>
      {points.length === 1 ? (
        <div className="first-score">
          <p>First scored interview</p>
          <span>Complete another scored interview to compare results.</span>
        </div>
      ) : (
        <div className="trend-area">
          <div
            className="plot"
            role="group"
            aria-label="Select a scored interview, ordered by creation date"
          >
            {[0, 25, 50, 75, 100].map((v) => (
              <div className="grid-rule" key={v} style={{ bottom: v + '%' }} aria-hidden>
                <span>{v}</span>
              </div>
            ))}
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
              <defs>
                <linearGradient id={fill} x1="0" x2="0" y1="0" y2="1">
                  <stop stopColor="currentColor" stopOpacity=".24" />
                  <stop offset="1" stopColor="currentColor" stopOpacity=".01" />
                </linearGradient>
              </defs>
              <path d={path + ' L100 100 H0 Z'} fill={'url(#' + fill + ')'} />
              <path
                d={path}
                fill="none"
                stroke="currentColor"
                vectorEffect="non-scaling-stroke"
                strokeLinejoin="round"
                strokeWidth="2.4"
              />
            </svg>
            {points.map(({ entry, x, y }, i) => {
              const when = dateLabel(entry)
              const label = (when ?? 'Interview ' + (i + 1)) + ' · ' + entry.score + '/100'
              return (
                <button
                  key={entry.session_id}
                  aria-pressed={entry === selected}
                  aria-label={'Interview ' + (i + 1) + ', ' + entry.config.role + ', ' + label}
                  onClick={() => select(entry.session_id)}
                  style={{ left: x + '%', top: y + '%' }}
                  className={
                    'score-point ' + (i < 2 ? 'near-start' : i >= points.length - 2 ? 'near-end' : '')
                  }
                >
                  <span className="point-tip" aria-hidden>
                    {label}
                  </span>
                </button>
              )
            })}
          </div>
          <div className="trend-axis">
            {[0, points.length - 1].map((i) => (
              <span key={i}>{dateLabel(data[i]) ?? 'Interview ' + (i + 1)}</span>
            ))}
          </div>
        </div>
      )}
      <div className="selection-summary">
        <strong key={selected.session_id}>{selected.config.role}</strong>
        <span>
          {interviewDate(selected)?.toLocaleDateString(undefined, {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
          }) ?? 'Date unavailable'}{' '}
          · {selected.config.difficulty}
        </span>
      </div>
    </section>
  )
}
