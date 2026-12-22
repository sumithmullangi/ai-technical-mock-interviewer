import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Play, RotateCcw, Square, Volume2, Headphones } from 'lucide-react'
import { Button } from './UI'
import { InterviewProgress, InterviewPrompt } from './InterviewUI'
import { Signal } from './Signal'

const turns = [
  [
    'AI interviewer',
    'How would you design a rate limiter for an API that handles thousands of requests per second?',
  ],
  [
    'Candidate',
    'I’d use a token bucket per client. Each request spends a token, and a fixed refill rate lets us absorb short bursts.',
  ],
  ['AI follow-up', 'What if two API servers try to spend the last token at the same time?'],
  [
    'Candidate',
    'I’d use an atomic operation in a shared store to check and decrement the balance together.',
  ],
]

export function InterviewDemo({ onStart }: { onStart: () => void }) {
  const [turn, setTurn] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [silent, setSilent] = useState(false)
  const demo = useRef<HTMLElement>(null)
  const speech = useRef<SpeechSynthesisUtterance | null>(null)
  function stop() {
    if (speech.current) {
      speech.current = null
      window.speechSynthesis.cancel()
    }
    setPlaying(false)
  }
  useEffect(
    () => () => {
      if (speech.current) {
        speech.current = null
        window.speechSynthesis.cancel()
      }
    },
    [],
  )
  function play(i: number, sequence = false) {
    stop()
    setTurn(i)
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
      setSilent(true)
      return
    }
    const line = new SpeechSynthesisUtterance(turns[i][1])
    line.lang = 'en-US'
    line.rate = i % 2 ? 1.04 : 0.96
    speech.current = line
    line.onend = () => {
      if (speech.current !== line) return
      speech.current = null
      if (sequence && i + 1 < turns.length) play(i + 1, true)
      else setPlaying(false)
    }
    line.onerror = () => {
      if (speech.current === line) {
        setPlaying(false)
        setSilent(true)
        speech.current = null
      }
    }
    setPlaying(true)
    setSilent(false)
    try {
      window.speechSynthesis.speak(line)
    } catch {
      speech.current = null
      setSilent(true)
      setPlaying(false)
    }
  }
  function select(i: number) {
    stop()
    setTurn(i)
  }
  function playDemo() {
    if (playing) return stop()
    demo.current?.scrollIntoView({
      block: 'nearest',
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    })
    play(0, true)
  }

  const [speaker, text] = turns[turn]
  const last = turn === turns.length - 1
  return (
    <>
      <div className="hero-actions">
        <Button variant="primary" className="large" onClick={onStart}>
          Start practicing <ArrowRight />
        </Button>
        <Button className="large play-demo" aria-controls="interview-demo" onClick={playDemo}>
          {playing ? <Square /> : <Play />}
          {playing ? 'Stop demo' : 'Play demo'}
        </Button>
      </div>
      <p className="access-note">No account required</p>
      <section className="demo-window" id="interview-demo" aria-label="Example voice interview" ref={demo}>
        <div className="demo-shell">
          <div className="demo-toolbar">
            <InterviewProgress unit="Turn" current={turn + 1} total={turns.length}>
              <div className="demo-identity">
                <Headphones aria-hidden /> Interview preview <span>Backend Engineer</span>
              </div>
            </InterviewProgress>
          </div>
          <div className="demo-workspace">
            <div className="demo-question" aria-live="polite" aria-atomic="true">
              <InterviewPrompt
                key={turn}
                heading="h2"
                topic="System design"
                difficulty="Senior"
                speaker={speaker}
                prompt={text}
              />
            </div>
            <div className="demo-voice">
              <Signal active={playing} />
            </div>
          </div>
          <div className="demo-controls">
            <Button variant="quiet" onClick={() => (playing ? stop() : play(turn))}>
              {playing ? <Square /> : <Volume2 />}
              {playing ? 'Stop' : 'Listen'}
            </Button>
            <div className="demo-steps" role="group" aria-label="Select a turn">
              {turns.map(([label], i) => (
                <button
                  key={i}
                  aria-label={label + ', turn ' + (i + 1)}
                  aria-current={turn === i}
                  onClick={() => select(i)}
                />
              ))}
            </div>
            <Button onClick={() => select((turn + 1) % turns.length)}>
              {last ? (
                <>
                  Replay <RotateCcw />
                </>
              ) : (
                <>
                  Next <ArrowRight />
                </>
              )}
            </Button>
          </div>
          {silent && (
            <p role="status" className="muted">
              Audio unavailable. Use Next to read the demo.
            </p>
          )}
        </div>
      </section>
    </>
  )
}
