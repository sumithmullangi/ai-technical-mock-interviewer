import { useRef, useState } from 'react'
import {
  ArrowUp,
  ArrowUpRight,
  ChevronDown,
  ChevronsDownUp,
  ChevronsUpDown,
  MessagesSquare,
} from 'lucide-react'
import type { ReviewQuestion } from '../utils/assessment'
import { dimensions } from '../utils/rubric'
import { Button, Empty } from './UI'

function goToSection(id: string) {
  const target = document.getElementById(id)
  if (!target) return
  if (target instanceof HTMLDetailsElement) target.open = true
  const focus = target.querySelector<HTMLElement>(':scope > summary') ?? target
  focus.focus({ preventScroll: true })
  target.scrollIntoView({
    block: 'start',
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
  })
}

export function ReportNavigation() {
  return (
    <nav className="ar-nav ar-tools" aria-label="Report sections">
      <button aria-label="Back to overview" onClick={() => goToSection('overview')}>
        <ArrowUp aria-hidden />
      </button>
      <button onClick={() => goToSection('scoring')}>Scores</button>
      <button onClick={() => goToSection('findings')}>Findings</button>
      <button onClick={() => goToSection('questions')}>Questions</button>
      <button onClick={() => goToSection('plan')}>7-day plan</button>
    </nav>
  )
}

export function QuestionLink({ number }: { number: number }) {
  return (
    <button
      className="ar-reference"
      aria-label={'Review question ' + number}
      onClick={() => goToSection('review-' + number)}
    >
      Q{number}
      <ArrowUpRight aria-hidden />
    </button>
  )
}

export function Notes({ title, items }: { title?: string; items: string[] }) {
  if (!items.length) return null
  return (
    <div className="ar-notes">
      {title && <h4>{title}</h4>}
      <ul>
        {items.map((item, i) => (
          <li key={i}>{item}</li>
        ))}
      </ul>
    </div>
  )
}

function Evaluation({ q }: { q: ReviewQuestion }) {
  if (!q.evaluated)
    return (
      <p className="muted">
        {q.answered
          ? 'No evaluation was recorded for this answer. It has no score.'
          : 'No answer was submitted for this question.'}
      </p>
    )
  return (
    <div className="ar-eval">
      <h3>Interviewer evaluation</h3>
      <dl className="ar-subscores">
        {dimensions.map((d, i) => (
          <div key={d.key}>
            <dt>{d.label}</dt>
            <dd>
              {q.values[i] === null ? (
                <span className="muted">Unscored</span>
              ) : (
                <>
                  {q.values[i]}
                  <small> / 10</small>
                </>
              )}
            </dd>
          </div>
        ))}
      </dl>
      {q.excerpt && (
        <div className="tight">
          <span className="eyebrow">From your answer</span>
          <blockquote className="ar-prose">“{q.excerpt}”</blockquote>
        </div>
      )}
      {q.feedback && <p className="ar-prose">{q.feedback}</p>}
      <Notes title="Strengths" items={q.strengths} />
      <Notes title="Areas to improve" items={q.weaknesses} />
      <Notes title="Missed concepts" items={q.missing} />
      <Notes title="Interviewer suggestions" items={q.suggestions} />
    </div>
  )
}

function Review({ q, first, onToggle }: { q: ReviewQuestion; first: boolean; onToggle: () => void }) {
  return (
    <details onToggle={onToggle} open={first} id={'review-' + q.number} className="ar-question">
      <summary>
        <span className="ar-num">Q{String(q.number).padStart(2, '0')}</span>
        <span className="ar-topic">
          {q.topic || 'Question ' + q.number}
          <span className="ar-subtitle">
            {q.difficulty}
            {q.followUps.length > 0 && (
              <>
                {q.difficulty && ' · '}
                {q.followUps.length} follow-up{q.followUps.length === 1 ? '' : 's'}
              </>
            )}
          </span>
        </span>
        <span className="ar-result">
          {q.score !== null ? (
            <>
              {q.score}
              <small> / 10</small>
            </>
          ) : (
            <small>{!q.answered ? 'Unanswered' : q.evaluated ? 'No score' : 'Unscored'}</small>
          )}
        </span>
        <ChevronDown aria-hidden />
      </summary>
      <div className="ar-body">
        <div className="ar-transcript">
          <div>
            <h4>Original question</h4>
            <p className="ar-prose">{q.text || 'The original question was not saved with this report.'}</p>
          </div>
          {q.code && (
            <details className="ar-starter">
              <summary>Starter code</summary>
              <pre>
                <code>{q.code}</code>
              </pre>
            </details>
          )}
          {(q.answer || q.answered) && (
            <div>
              <h4>Your answer</h4>
              <pre className="ar-answer">{q.answer || 'The response text is unavailable.'}</pre>
            </div>
          )}
        </div>
        <Evaluation q={q} />
        {!!q.followUps.length && (
          <div className="ar-followups">
            <h3>
              <MessagesSquare aria-hidden />
              Follow-up conversation
            </h3>
            {q.followUps.map((f) => (
              <section key={f.id ?? f.number}>
                <h4>Follow-up {f.number}</h4>
                <p className="ar-prose">{f.prompt || 'Question text unavailable.'}</p>
                {f.reason && (
                  <p className="ar-reason">
                    <strong>Why this was asked</strong> {f.reason}
                  </p>
                )}
                <h4>Your response</h4>
                <pre className="ar-answer">{f.answer || 'No answer recorded.'}</pre>
                {f.feedback && (
                  <>
                    <h4>Follow-up feedback</h4>
                    <p className="ar-prose">{f.feedback}</p>
                  </>
                )}
              </section>
            ))}
            {q.followUps.some((f) => !f.feedback) && (
              <p className="muted">Separate feedback is shown only when recorded for a follow-up.</p>
            )}
          </div>
        )}
      </div>
    </details>
  )
}

export function ReportQuestions({ questions }: { questions: ReviewQuestion[] }) {
  const list = useRef<HTMLDivElement>(null)
  const [expanded, setExpanded] = useState(questions.length === 1)
  function toggleAll() {
    list.current?.querySelectorAll<HTMLDetailsElement>('.ar-question').forEach((d) => {
      d.open = !expanded
    })
    setExpanded(!expanded)
  }
  return (
    <section className="ar-section" id="questions" tabIndex={-1}>
      <div className="split ar-heading">
        <h2>Question review</h2>
        {questions.length > 1 && (
          <Button variant="quiet" className="ar-tools" onClick={toggleAll}>
            {expanded ? <ChevronsDownUp /> : <ChevronsUpDown />}
            {expanded ? 'Collapse all' : 'Expand all'}
          </Button>
        )}
      </div>
      {questions.length ? (
        <div className="ar-panel" ref={list}>
          {questions.map((q, i) => (
            <Review
              key={q.number}
              q={q}
              first={i === 0}
              onToggle={() => setExpanded(!list.current?.querySelector('.ar-question:not([open])'))}
            />
          ))}
        </div>
      ) : (
        <Empty title="No question details available">
          <p>This report contains no saved question transcripts.</p>
        </Empty>
      )}
    </section>
  )
}
