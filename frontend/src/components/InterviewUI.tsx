import { memo, type ReactNode } from 'react'
import { ChartNoAxesColumnIncreasing, CornerDownRight, Layers3 } from 'lucide-react'
import { Mark, Meter } from './UI'

interface ProgressProps {
  current: number
  total: number
  followUp?: boolean
  unit?: 'Question' | 'Turn'
  answered?: number
  children: ReactNode
}

export function InterviewProgress({
  current,
  total,
  followUp,
  answered,
  unit = 'Question',
  children,
}: ProgressProps) {
  if (answered !== undefined) {
    return (
      <div className="question-route">
        <strong aria-live="polite">
          Question {current} of {total}
        </strong>
        <div
          role="progressbar"
          aria-label="Primary answers saved"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={answered}
          className="question-track"
        >
          {Array.from({ length: total }, (_, i) => (
            <span key={i} className={i + 1 === current ? 'current' : i < answered ? 'done' : ''} />
          ))}
        </div>
        <span className="progress-count">
          {answered} answered <b>·</b> {total - answered} remaining
        </span>
        {children}
      </div>
    )
  }
  return (
    <>
      <div className="split">
        <span className="eyebrow">
          {unit} {current} of {total}
          {followUp && ' · Follow-up'}
        </span>
        {children}
      </div>
      <Meter label={'Current ' + unit.toLowerCase()} value={current} max={total} />
    </>
  )
}

interface PromptProps {
  topic: string
  difficulty: string
  prompt: string
  context?: ReactNode
  stage?: ReactNode
  followNumber?: number
  children?: ReactNode
  heading?: 'h1' | 'h2'
  speaker?: string
}

// Recognize explicit labels only. Unknown lines remain plain, selectable text.
const sectionLabel =
  /^[ \t]*(?:#{1,4}\s+)?(?:\*\*)?(constraints?|examples?(?: \d+)?|inputs?|outputs?|requirements?)(?:\*\*)?(?:\s*:(?:\*\*)?\s*(.*)|\s*)$/i
const ProblemText = memo(function ProblemText({ text }: { text: string }) {
  const sections: { title?: string; example?: boolean; lines: string[] }[] = [{ lines: [] }]
  let section = sections[0]
  let fenced = false
  for (const line of text.split(/\r?\n/)) {
    const heading = !fenced && line.match(sectionLabel)
    if (heading) {
      section = {
        title: heading[1],
        example: /^example|^input|^output/i.test(heading[1]),
        lines: heading[2] ? [heading[2]] : [],
      }
      sections.push(section)
    } else {
      section.lines.push(line)
      if (/^\s*\x60{3}/.test(line)) fenced = !fenced
    }
  }
  return (
    <div className="problem-description">
      {sections.map(({ title, example, lines }, index) => {
        const body = lines.join('\n').replace(/^\n+|\n+$/g, '')
        if (!title && !body) return null
        return (
          <div className={example ? 'problem-example' : 'problem-block'} key={index}>
            {title && <h2>{title}</h2>}
            {body && <p>{body}</p>}
          </div>
        )
      })}
    </div>
  )
})

export function InterviewPrompt({
  topic,
  difficulty,
  prompt,
  context,
  stage,
  followNumber,
  children,
  heading: Heading = 'h1',
  speaker = 'AI interviewer',
}: PromptProps) {
  if (stage) {
    // Preserve the complete problem, including code, examples and line breaks.
    const firstLine = prompt.split(/\r?\n/, 1)[0]
    const hasLead = firstLine.length <= 145 && /\?\s*$/.test(firstLine) && firstLine !== prompt
    const detailed = prompt.length > 170 || prompt.includes('\n')
    const description = hasLead ? prompt.slice(firstLine.length).replace(/^[\r\n]+/, '') : prompt
    return (
      <section className="interviewer-side">
        {stage}
        <div className="problem-body" tabIndex={0} role="region" aria-label="Question details">
          <div className="problem-meta">
            {followNumber !== undefined && (
              <strong>
                <CornerDownRight />
                Follow-up {followNumber}
              </strong>
            )}
            {(!detailed || hasLead) && (
              <span>
                <Layers3 />
                {topic}
              </span>
            )}
            <span>
              <ChartNoAxesColumnIncreasing />
              {difficulty}
            </span>
          </div>
          {context}
          <h1 aria-live="polite">{hasLead ? firstLine : detailed ? topic : prompt}</h1>
          {detailed && <ProblemText text={description} />}
          {children}
        </div>
      </section>
    )
  }
  return (
    <section className="panel stack prompt">
      <div className="split">
        <div className="row">
          <Mark />
          <strong>{speaker}</strong>
        </div>
        <span className="pill">
          {topic} · {difficulty}
        </span>
      </div>
      {context}
      <Heading>{prompt}</Heading>
      {children}
    </section>
  )
}
