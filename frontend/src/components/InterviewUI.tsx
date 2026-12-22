import type { ReactNode } from 'react'
import { Mark, Meter } from './UI'

interface ProgressProps {
  current: number
  total: number
  followUp?: boolean
  unit?: 'Question' | 'Turn'
  children: ReactNode
}

export function InterviewProgress({
  current,
  total,
  followUp,
  unit = 'Question',
  children,
}: ProgressProps) {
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
  children?: ReactNode
  heading?: 'h1' | 'h2'
  speaker?: string
}

export function InterviewPrompt({
  topic,
  difficulty,
  prompt,
  context,
  children,
  heading: Heading = 'h1',
  speaker = 'AI interviewer',
}: PromptProps) {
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
