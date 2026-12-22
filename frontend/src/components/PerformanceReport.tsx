import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, Printer, RefreshCw, Share2 } from 'lucide-react'
import type { StartedSessionData, InterviewReportData, QuestionReportItemData } from '../types'
import { interview, problem } from '../utils/interviews'
import { dimensions } from '../utils/rubric'
import type { NavTab, ThemeMode } from './Navbar'
import { Button, Empty, Loading, Meter, Notice, ThemeButton } from './UI'

function Score({ value }: { value?: number | null }) {
  return (
    <div className="score-ring">
      {value != null && (
        <svg viewBox="0 0 120 120" aria-hidden>
          <circle cx="60" cy="60" r="53" pathLength="100" />
          <circle cx="60" cy="60" r="53" pathLength="100" strokeDasharray={value * 10 + ' 100'} />
        </svg>
      )}
      <div>
        {value == null ? '—' : value}
        <small> / 10</small>
      </div>
    </div>
  )
}

function Notes({ title, lines }: { title: string; lines?: string[] }) {
  return lines?.length ? (
    <section className="tight">
      <h3>{title}</h3>
      <ul>
        {lines.map((text, i) => (
          <li key={i}>{text}</li>
        ))}
      </ul>
    </section>
  ) : null
}

function Review({ item: q, first }: { item: QuestionReportItemData; first: boolean }) {
  const score = q.overall_score ?? q.overallScore
  const values = [
    q.correctness_score ?? q.correctnessScore,
    q.technical_depth_score ?? q.technicalDepthScore,
    q.edge_cases_score ?? q.edgeCasesScore,
    q.communication_score ?? q.communicationScore,
  ]
  const code = q.starter_code ?? q.starterCode
  const answer = q.answer_text ?? q.answerText
  return (
    <details className="panel" open={first}>
      <summary>
        <span className="gold">Q{q.question_number ?? q.questionNumber}</span> ·{' '}
        {q.topic || q.title || 'Technical question'} ·{' '}
        {score != null ? score + '/10' : answer ? 'Unscored' : 'Unanswered'}
      </summary>
      <div className="stack">
        <h3>{q.question_text ?? q.questionText}</h3>
        {code && (
          <details>
            <summary>Starter code</summary>
            <pre>{code}</pre>
          </details>
        )}
        {answer && (
          <div className="tight">
            <span className="eyebrow">Your answer</span>
            <p className="whitespace-pre-wrap">{answer}</p>
          </div>
        )}
        <div className="row">
          {values.map(
            (v, i) =>
              v != null && (
                <span className="pill" key={i}>
                  {dimensions[i].label} · {v}/10
                </span>
              ),
          )}
        </div>
        {q.feedback && <p>{q.feedback}</p>}
        <Notes title="Strengths" lines={q.strengths} />
        <Notes title="Areas to improve" lines={q.weaknesses} />
        <Notes title="Missed concepts" lines={q.missing_concepts ?? q.missingConcepts} />
        <Notes title="Try next" lines={q.suggestions} />
        {(q.follow_ups ?? q.followUps)?.map((f) => (
          <div className="tight" key={f.id}>
            <span className="eyebrow">Follow-up {f.follow_up_number ?? f.followUpNumber}</span>
            <strong>{f.question_text ?? f.questionText}</strong>
            <p>{f.candidate_answer ?? f.candidateAnswer ?? 'No answer recorded.'}</p>
          </div>
        ))}
      </div>
    </details>
  )
}
function Results({ report: r }: { report: InterviewReportData }) {
  const score = r.overall_score ?? r.overallScore
  const date = r.created_at ?? r.createdAt
  const s = r.scores
  const values = [
    s.correctness_average ?? s.correctnessAverage,
    s.technical_depth_average ?? s.technicalDepthAverage,
    s.edge_cases_average ?? s.edgeCasesAverage,
    s.communication_average ?? s.communicationAverage,
  ]
  const questions = r.per_question_results ?? r.perQuestionResults ?? []
  const gaps = [...new Set(questions.flatMap((q) => q.missing_concepts ?? q.missingConcepts ?? []))]
  const areas = r.improvement_areas ?? r.improvementAreas ?? r.weaknesses
  const next = r.study_recommendations ?? r.studyRecommendations
  return (
    <>
      <div className="tight">
        <span className="eyebrow">
          Interview report {date && ' · ' + new Date(date).toLocaleDateString()}
        </span>
        <h1>{r.role}</h1>
        <p>
          {r.difficulty} · {r.primary_language ?? r.primaryLanguage} ·{' '}
          {r.answered_questions ?? r.answeredQuestions} of {r.total_questions ?? r.totalQuestions} answered
          · {r.evaluated_questions ?? r.evaluatedQuestions} evaluated
        </p>
      </div>
      <div className="cols">
        <div className="panel stack next">
          <div className="row">
            <Score value={score} />
            <div className="tight">
              <span className="eyebrow">Overall score</span>
              <h2>{r.performance_rating ?? r.performanceRating}</h2>
            </div>
          </div>
          {score == null && <p>No evaluated answers were available to score.</p>}
          <p>{r.summary_narrative ?? r.summaryNarrative}</p>
        </div>
        <div className="panel stack">
          <h2>Scoring breakdown</h2>
          {dimensions.map(({ key, label, weight }, i) => {
            const v = values[i]
            return (
              <div className="tight" key={key}>
                <div className="split">
                  <span>
                    {label} <small>· {weight}%</small>
                  </span>
                  <strong>{v == null ? 'Unscored' : v + '/10'}</strong>
                </div>
                {v != null && <Meter label={label} max={10} value={v} />}
              </div>
            )
          })}
        </div>
      </div>
      {!!(r.strengths?.length || areas?.length || gaps.length || next?.length) && (
        <section className="panel cols">
          <Notes title="Strengths" lines={r.strengths} />
          <Notes title="Areas to improve" lines={areas} />
          <Notes title="Missed concepts" lines={gaps} />
          <Notes title="Study next" lines={next} />
        </section>
      )}
      <h2>Question review</h2>
      {questions.length ? (
        questions.map((q, i) => <Review key={q.question_number ?? q.questionNumber} item={q} first={!i} />)
      ) : (
        <Empty title="No questions recorded" />
      )}
    </>
  )
}

export function PerformanceReport({
  session,
  onEndSession,
  onNavigateTab,
  theme,
  onToggleTheme,
}: {
  session: StartedSessionData
  onEndSession: () => void
  onNavigateTab: (t: NavTab) => void
  theme: ThemeMode
  onToggleTheme: () => void
}) {
  const [data, setData] = useState<InterviewReportData>()
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [revision, refresh] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    const url = '/' + encodeURIComponent(session.session_id) + '/report' + (revision ? '?refresh=true' : '')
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
  }, [session.session_id, revision])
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
    <div className="page stack report">
      <div className="split tools">
        <Button onClick={onEndSession}>
          <ArrowLeft />
          Dashboard
        </Button>
        <div className="row">
          <ThemeButton theme={theme} onClick={onToggleTheme} />
          <Button
            onClick={() => {
              setError('')
              setLoading(true)
              refresh((v) => v + 1)
            }}
            busy={loading}
          >
            <RefreshCw />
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
      {message && <p role="status">{message}</p>}
      {error && <Notice>{error}</Notice>}
      {data ? (
        <Results report={data} />
      ) : (
        loading && (
          <>
            <h1>Preparing your report</h1>
            <Loading />
          </>
        )
      )}
      <div className="split tools">
        <button className="link" onClick={() => onNavigateTab('landing')}>
          Home
        </button>
        <Button variant="primary" onClick={() => onNavigateTab('console')}>
          New interview <ArrowRight />
        </Button>
      </div>
    </div>
  )
}
