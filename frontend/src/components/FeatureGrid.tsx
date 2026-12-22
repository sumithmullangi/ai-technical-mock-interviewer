import { ArrowRight } from 'lucide-react'
import { dimensions } from '../utils/rubric'
import { Button, Meter } from './UI'
import type { NavTab } from './Navbar'

const steps = [
  [
    'Choose your role',
    'Set the level, language and number of questions. Start with three for a short session.',
  ],
  [
    'Think out loud',
    'Talk through the trade-offs or type your answer. A follow-up may ask you to explore a specific gap.',
  ],
  [
    'Review each decision',
    'Read the feedback alongside your original answers. Take one missed concept into your next session.',
  ],
]
export function Workflow() {
  return (
    <section className="stack feature-block" id="how">
      <span className="eyebrow">How it works</span>
      <h2>From first question to feedback</h2>
      <div className="step-grid">
        {steps.map(([title, body], i) => (
          <div key={title} className="tight">
            <span className="eyebrow">0{i + 1}</span>
            <h3>{title}</h3>
            <p>{body}</p>
          </div>
        ))}
      </div>
    </section>
  )
}
export function Rubric() {
  return (
    <section className="cols feature-block" id="scoring">
      <div className="stack">
        <span className="eyebrow">Evaluation</span>
        <h2>What makes a strong answer?</h2>
        <p>
          Each evaluated answer receives four scores out of ten. Your overall result combines their averages
          using these weights. Unevaluated answers are excluded.
        </p>
      </div>
      <div className="stack">
        {dimensions.map((d) => (
          <div key={d.key} className="tight">
            <div className="split">
              <strong>{d.label}</strong>
              <span className="gold">{d.weight}%</span>
            </div>
            <Meter label={d.label + ' weight'} value={d.weight} />
            <p className="muted">{d.hint}</p>
          </div>
        ))}
      </div>
    </section>
  )
}

export function FeatureGrid({
  activeSection,
  onSelectSection,
  onBackToConsole,
}: {
  activeSection: NavTab
  onSelectSection: (t: NavTab) => void
  onBackToConsole: () => void
}) {
  return (
    <div className="page stack">
      <h1>Interview guide</h1>
      <div className="row">
        {(
          [
            ['workflow', 'How it works'],
            ['rubric', 'Scoring'],
            ['sample-report', 'Report guide'],
            ['architecture', 'Technology'],
          ] as const
        ).map(([t, l]) => (
          <Button
            variant={t === activeSection ? 'primary' : 'secondary'}
            key={t}
            onClick={() => onSelectSection(t)}
          >
            {l}
          </Button>
        ))}
      </div>
      {['workflow', 'all'].includes(activeSection) && <Workflow />}
      {['rubric', 'sample-report', 'all'].includes(activeSection) && <Rubric />}
      {['sample-report', 'all'].includes(activeSection) && (
        <section className="panel stack">
          <h2>Reading your report</h2>
          <p>
            Open a completed interview from the dashboard to see your rating, score breakdown and study
            recommendations.
          </p>
          <details open>
            <summary>Example review · Caching</summary>
            <div className="tight">
              <p>How would you keep a cache consistent when a product price changes?</p>
              <strong>Example answer</strong>
              <p>
                I’d update the database, then remove the cache entry so the next read fetches the new price.
              </p>
              <strong>What to explore next</strong>
              <p>
                Consider an older read that repopulates the cache after invalidation. Explain how versioning
                could prevent a stale write.
              </p>
            </div>
          </details>
          <button className="link" onClick={() => onSelectSection('dashboard')}>
            Open my dashboard <ArrowRight />
          </button>
        </section>
      )}
      {['architecture', 'all'].includes(activeSection) && (
        <section className="panel stack">
          <h2>Inside a session</h2>
          <p>
            The React workspace sends written answers and speech transcripts to the interview API. Code is
            reviewed as text and is never executed.
          </p>
          <p>
            FastAPI saves the session and its answers in PostgreSQL. Gemini and OpenRouter can generate
            prompts and evaluate responses. When a provider is unavailable, the service can use prepared
            questions. An answer can be saved without receiving a score.
          </p>
          <p>
            Voice uses browser speech recognition and synthesis. Your browser may use a network speech
            service. You can switch to typing at any time.
          </p>
        </section>
      )}
      <div>
        <Button variant="primary" onClick={onBackToConsole}>
          Set up an interview <ArrowRight />
        </Button>
      </div>
    </div>
  )
}
