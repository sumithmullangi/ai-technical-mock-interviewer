import { useState } from 'react'
import { ArrowUpRight, CheckCircle2, ChevronRight, Focus, Target } from 'lucide-react'
import { dimensions } from '../utils/rubric'
import { challengeMatch, type Assessment } from '../utils/assessment'
import { DETAILED_CHALLENGES } from '../utils/challenges'
import { Notes, QuestionLink } from './ReportQuestions'
import { Meter } from './UI'

const rubric = [
  {
    name: 'Technical correctness',
    drill:
      'Trace a concrete input through your solution. Check the output against each requirement and explain why it holds.',
  },
  {
    name: 'Architectural depth',
    drill:
      'Compare your design with one alternative. Quantify the cost in time, memory or network calls and name the trade-off.',
  },
  {
    name: 'Edge-case awareness',
    drill:
      'Choose a boundary input and a failure scenario. For each, give the expected behavior and a test that would catch a regression.',
  },
  {
    name: 'Communication clarity',
    drill:
      'Explain the problem in one sentence, state your assumptions and walk through one example before giving the implementation.',
  },
]
function Evidence({ data, index }: { data: Assessment; index: number }) {
  const scored = data.questions.filter((q) => q.values[index] !== null)
  const example = scored
    .filter((q) => q.answer?.trim())
    .sort((a, b) => a.values[index]! - b.values[index]!)[0]
  const excerpt = example?.excerpt ?? example?.answer?.trim()
  return (
    <article className="ar-evidence">
      <span className="eyebrow">
        {dimensions[index].label} · {dimensions[index].weight}%
      </span>
      <h3>{rubric[index].name}</h3>
      <p>{dimensions[index].hint}</p>
      {scored.length > 0 ? (
        <div className="ar-evidence-links">
          <h4>Question scores</h4>
          <div className="row">
            {scored.map((q) => (
              <span key={q.number}>
                <QuestionLink number={q.number} /> {q.values[index]}/10
              </span>
            ))}
          </div>
        </div>
      ) : (
        <p className="muted">No individual scores recorded for this dimension.</p>
      )}
      {excerpt && (
        <blockquote>
          <span>From your Q{example.number} answer</span>
          {excerpt.slice(0, 195)}
          {excerpt.length > 195 ? '…' : ''}
        </blockquote>
      )}
      <div className="ar-drill">
        <h4>Practice prompt{example && ' for Q' + example.number}</h4>
        {rubric[index].drill}
      </div>
    </article>
  )
}

export function Breakdown({ data }: { data: Assessment }) {
  const [selected, setSelected] = useState(() => (data.low !== null ? data.values.indexOf(data.low) : 0))
  return (
    <section className="ar-section" id="scoring" tabIndex={-1}>
      <div className="split ar-heading">
        <h2>Scoring breakdown</h2>
        <span className="muted ar-tools">
          {data.questions.some((q) => q.values.some((v) => v !== null))
            ? 'Select a dimension to review the evidence'
            : 'Select a dimension to explore the rubric'}
        </span>
      </div>
      <div className="ar-panel ar-breakdown">
        <div className="ar-criteria" role="group" aria-label="Evaluation dimensions">
          {dimensions.map((d, i) => {
            const value = data.values[i]
            return (
              <button
                key={d.key}
                aria-pressed={selected === i}
                aria-controls="ar-insight"
                onClick={() => setSelected(i)}
              >
                <span className="ar-label">
                  {rubric[i].name} <small>{d.weight}% weight</small>
                </span>
                <span className="ar-result">
                  {value === null ? (
                    <small>Unscored</small>
                  ) : (
                    <>
                      {value}
                      <small> / 10</small>
                    </>
                  )}
                </span>
                {value !== null && <Meter label={rubric[i].name} value={value} max={10} />}
                <ChevronRight aria-hidden />
              </button>
            )
          })}
        </div>
        <div id="ar-insight" aria-live="polite">
          {dimensions.map((d, i) => (
            <div key={d.key} className={selected === i ? 'ar-current' : 'ar-inactive'}>
              <Evidence data={data} index={i} />
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function Ranking({ data, high }: { data: Assessment; high: boolean }) {
  const score = high ? data.high : data.low
  if (score === null) return null
  return (
    <p className="ar-ranking">
      {high ? 'Highest' : 'Lowest'} average · {score}/10
      <strong>
        {rubric
          .filter((_, i) => data.values[i] === score)
          .map((d) => d.name)
          .join(' · ')}
      </strong>
    </p>
  )
}

export function Findings({ data }: { data: Assessment }) {
  const strengths = data.strengths.length
    ? data.strengths
    : [...new Set(data.questions.flatMap((q) => q.strengths))]
  const areas = data.areas.length ? data.areas : [...new Set(data.questions.flatMap((q) => q.weaknesses))]
  return (
    <section className="ar-section" id="findings" tabIndex={-1}>
      <div className="split ar-heading">
        <h2>Strengths &amp; gaps</h2>
        <span className="muted">From the saved evaluation</span>
      </div>
      {data.evaluated === 0 ? (
        <p className="ar-panel ar-empty">
          No evaluated answers are available to identify strengths or gaps.
        </p>
      ) : (
        <div className="ar-panel ar-findings">
          <article>
            <h3>
              <CheckCircle2 aria-hidden />
              Strengths
            </h3>
            <Ranking data={data} high />
            {strengths.length ? (
              <Notes items={strengths} />
            ) : (
              <p className="muted">No written strengths recorded.</p>
            )}
          </article>
          <article>
            <h3>
              <Focus aria-hidden />
              Areas to improve
            </h3>
            <Ranking data={data} high={false} />
            <Notes items={areas} />
            {data.gaps.length > 0 ? (
              <div className="ar-gaps">
                <h4>Missed concepts</h4>
                {data.gaps.map((g) => (
                  <div key={g.topic}>
                    <span>
                      {g.topic}
                      {g.numbers.length > 1 && (
                        <small className="muted"> · Across {g.numbers.length} questions</small>
                      )}
                    </span>
                    <span>
                      {g.numbers.map((n) => (
                        <QuestionLink key={n} number={n} />
                      ))}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              !areas.length && <p className="muted">No written gaps recorded.</p>
            )}
          </article>
        </div>
      )}
    </section>
  )
}

export function Roadmap({ data, level }: { data: Assessment; level?: string }) {
  const match = challengeMatch(data, DETAILED_CHALLENGES)
  const priorities = data.gaps.slice(0, 2)
  const lowest = data.low === null ? -1 : data.values.indexOf(data.low)
  const rehearsal =
    data.questions.find((q) => q.number === priorities[0]?.numbers[0]) ??
    data.questions.find((q) => q.suggestions.length) ??
    data.questions.filter((q) => q.score !== null).sort((a, b) => a.score! - b.score!)[0] ??
    data.questions.find((q) => q.text)
  const focus =
    priorities.map((g) => g.topic).join(' · ') ||
    data.areas[0] ||
    rehearsal?.weaknesses[0] ||
    rehearsal?.suggestions[0] ||
    (lowest >= 0 ? rubric[lowest].name : undefined)
  return (
    <section className="ar-section" id="plan" tabIndex={-1}>
      <div className="split ar-heading">
        <h2>Next seven days</h2>
        <span className="muted">Suggested practice schedule</span>
      </div>
      <div className="ar-panel ar-plan">
        {data.study.length > 0 && (
          <div className="ar-study">
            <h3>
              <Target aria-hidden />
              {data.evaluated === 0 ? 'General study suggestions' : 'Study suggestions from the report'}
            </h3>
            <Notes items={data.study} />
          </div>
        )}
        <p className="ar-disclosure">
          {data.evaluated === 0
            ? 'No scored assessment is available. This is a self-review schedule.'
            : 'This practice plan pairs your results with exercises. The schedule and level are suggestions for self-study.'}
        </p>
        <ol>
          <li>
            <small>Days 1–2</small>
            <h3>{focus ? 'Review the priorities' : 'Revisit the problem'}</h3>
            {focus && <strong>{focus}</strong>}
            <p>
              {priorities.length
                ? 'Explain each concept in your own words. Add a concrete example to the original answer.'
                : lowest >= 0
                  ? rubric[lowest].drill
                  : 'List the requirements and check how your solution meets each one.'}
            </p>
            {priorities.length > 0 && (
              <div className="row">
                {[...new Set(priorities.flatMap((g) => g.numbers))].map((n) => (
                  <QuestionLink key={n} number={n} />
                ))}
              </div>
            )}
          </li>
          <li>
            <small>Days 3–5</small>
            <h3>
              {match
                ? 'Try a related challenge'
                : rehearsal?.text
                  ? 'Rework question ' + rehearsal.number
                  : 'Choose a challenge'}
            </h3>
            {match ? (
              <>
                <a
                  className="ar-challenge"
                  href={'/challenges?challenge=' + encodeURIComponent(match.challenge.id)}
                >
                  {match.challenge.title} <ArrowUpRight aria-hidden />
                </a>
                <p>Library match · {match.topic}</p>
                <p>
                  {match.challenge.difficulty} · {match.challenge.language}
                </p>
              </>
            ) : (
              <>
                {rehearsal?.text ? (
                  <>
                    <p>
                      {rehearsal.answered
                        ? 'Write a fresh solution without looking at your first attempt. Compare both solutions and test a failure case.'
                        : 'Solve this unanswered question. Write down the trade-offs and test a failure case.'}
                    </p>
                    <QuestionLink number={rehearsal.number} />
                  </>
                ) : (
                  <p>
                    Choose a challenge at your current level and test the solution against a failure case.
                  </p>
                )}
                <a className="ar-challenge" href="/challenges">
                  Browse challenges <ArrowUpRight aria-hidden />
                </a>
              </>
            )}
          </li>
          <li>
            <small>Days 6–7</small>
            <h3>{level ? 'Repeat at ' + level + ' level' : 'Run another interview'}</h3>
            <p>
              Keep the role and language the same.{' '}
              {lowest >= 0
                ? 'Compare your next ' + rubric[lowest].name.toLowerCase() + ' score with this result.'
                : data.evaluated === 0
                  ? 'Complete an evaluated round to establish a baseline.'
                  : 'Compare the feedback on both attempts.'}
            </p>
          </li>
        </ol>
      </div>
    </section>
  )
}
