import { useEffect, useRef, useState } from 'react'
import { motionAllowed } from '../utils/motion'
import { ArrowRight, ArrowUpRight, AudioLines, ChartNoAxesCombined, SlidersHorizontal } from 'lucide-react'
import { Button } from './UI'
import { InterviewDemo } from './InterviewDemo'
import { VoiceLandscape } from './VoiceLandscape'
import { dimensions } from '../utils/rubric'
import '../landing.css'

const workflow = [
  {
    Icon: SlidersHorizontal,
    title: 'Choose the role',
    body: 'Pick a role, seniority and language. Start with three questions or build a longer session around a topic.',
  },
  {
    Icon: AudioLines,
    title: 'Talk it through',
    body: 'Speak or type your solution. The interviewer can follow up on an assumption or ask how you’d handle a failure.',
  },
  {
    Icon: ChartNoAxesCombined,
    title: 'Review your answers',
    body: 'Revisit the conversation alongside your feedback. See which concepts you missed and what to study next.',
  },
]

const examples = {
  correctness: 'Can a client exceed the limit by sending a burst of requests?',
  technical_depth: 'Why use a token bucket instead of a fixed window counter?',
  edge_cases: 'What happens when two servers try to spend the last token at once?',
  communication: 'Could another engineer trace one request through your design?',
}

function ScoringGuide() {
  const [active, setActive] = useState(0)
  const selected = dimensions[active]
  return (
    <section id="scoring" className="landing-rubric" aria-labelledby="rubric-heading">
      <div className="rubric-copy">
        <span className="eyebrow">Evaluation</span>
        <h2 id="rubric-heading">What makes a strong answer?</h2>
        <p>
          Each evaluated answer gets four scores out of ten. Your report combines the averages using these
          weights. Unscored answers are excluded.
        </p>
        <div className="weight-list" role="group" aria-label="Explore scoring dimensions">
          {dimensions.map(({ label, weight, key }, i) => (
            <button key={key} aria-pressed={active === i} onClick={() => setActive(i)}>
              <span>{label}</span>
              <strong>{weight}%</strong>
              <ArrowRight aria-hidden />
            </button>
          ))}
        </div>
      </div>
      <div className="rubric-focus" aria-live="polite">
        <div className="weight-chart" aria-hidden="true">
          <svg viewBox="0 0 200 200" fill="none">
            {dimensions.map(({ key, weight }, i) => {
              const start = dimensions.slice(0, i).reduce((sum, d) => sum + d.weight, 0)
              return (
                <circle
                  key={key}
                  cx="100"
                  cy="100"
                  r="88"
                  pathLength="100"
                  strokeWidth="10"
                  className={active === i ? 'selected' : ''}
                  strokeDasharray={`${weight - 1} ${101 - weight}`}
                  strokeDashoffset={-start}
                />
              )
            })}
          </svg>
          <strong>{selected.weight}%</strong>
        </div>
        <div key={selected.key} className="rubric-example">
          <h3>{selected.label}</h3>
          <p>{selected.hint}</p>
          <span className="eyebrow">In the rate limiter example</span>
          <p>{examples[selected.key]}</p>
        </div>
      </div>
    </section>
  )
}

export function LandingPage({
  onStartPracticing,
  onExploreChallenges,
}: {
  onStartPracticing: () => void
  onExploreChallenges?: () => void
  onHowItWorks?: () => void
  onEnterStudio?: () => void
}) {
  const sections = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!motionAllowed() || !sections.current || !('IntersectionObserver' in window)) return
    // Content stays readable when scripting, motion or observation is unavailable.
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          observer.unobserve(entry.target)
          entry.target.classList.add('section-in')
        }
      },
      { rootMargin: '0px 0px -24px' },
    )
    for (const section of sections.current.children) observer.observe(section)
    return () => observer.disconnect()
  }, [])
  return (
    <div className="home">
      <section className="interview-hero" aria-labelledby="landing-title">
        <VoiceLandscape />
        <div className="hero-intro">
          <h1 id="landing-title">
            <span>Your next technical</span>{' '}
            <span>
              interview, <em>rehearsed.</em>
            </span>
          </h1>
          <p>
            Practice by voice or text with an AI interviewer. Get follow-up questions and detailed feedback.
          </p>
        </div>
        <InterviewDemo onStart={onStartPracticing} />
      </section>
      <div className="landing-wrap" ref={sections}>
        <section id="how" className="landing-process" aria-labelledby="process-heading">
          <span className="eyebrow">How it works</span>
          <h2 id="process-heading">From first question to feedback.</h2>
          <div className="process-steps">
            {workflow.map(({ Icon, title, body }, i) => (
              <article key={title}>
                <div className="split">
                  <Icon aria-hidden />
                  <span>0{i + 1}</span>
                </div>
                <h3>{title}</h3>
                <p>{body}</p>
              </article>
            ))}
          </div>
        </section>
        <ScoringGuide />
        <section className="landing-close">
          <h2>Ready for your first question?</h2>
          <div className="hero-actions">
            <Button className="large" variant="primary" onClick={onStartPracticing}>
              Start practicing <ArrowRight />
            </Button>
            {onExploreChallenges && (
              <Button className="large" variant="quiet" onClick={onExploreChallenges}>
                Browse challenges <ArrowUpRight />
              </Button>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}
