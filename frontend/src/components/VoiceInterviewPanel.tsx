import { memo, useId, useEffect, useRef, useState } from 'react'
import {
  AudioLines,
  MessageSquareMore,
  CircleStop,
  CircleAlert,
  Mic,
  MicOff,
  Pause,
  Square,
  Volume2,
  LoaderCircle,
  Check,
} from 'lucide-react'
import { checkSpeechCapabilities, WebSpeechVoiceSession, type VoiceStatus } from '../utils/webSpeechVoice'
import { Button, Mark, Notice } from './UI'

// Keep the ribbon geometry fixed while the candidate types. Only speech events
// and active requests change its visual state. This is not a volume meter.
const ribbon = Array.from({ length: 33 }, (_, index) => {
  const t = index / 32
  return `M 0 100 C 66 100 86 ${65 + t * 70} 142 ${116 - t * 31}
    S ${220 + t * 14} ${-52 + t * 297} 284 ${94 + t * 14}
    S ${364 + t * 25} ${242 - t * 296} 432 ${109 - t * 26}
    S 526 100 600 100`
})

const InterviewWave = memo(function InterviewWave() {
  const id = useId()
  return (
    <svg viewBox="0 0 600 200" preserveAspectRatio="none" fill="none" className="room-wave">
      <defs>
        <linearGradient id={id}>
          {['#b05b1300', '#dc812d', '#ffb544', '#fff1b5', '#ffba50', '#ed8921', '#b05b1300'].map(
            (color, i) => (
              <stop key={i} offset={i / 6} stopColor={color} />
            ),
          )}
        </linearGradient>
        <g id={id + '-ribbon'} stroke={'url(#' + id + ')'}>
          {ribbon.map((d, i) => (
            <path
              key={i}
              d={d}
              opacity={i % 8 ? 0.53 : 0.94}
              strokeWidth={i % 8 ? 0.85 : 1.45}
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </g>
      </defs>
      <path d="M0 100 H600" stroke={'url(#' + id + ')'} opacity=".35" />
      <g className="trace-back">
        <g transform="translate(600 200) rotate(180)">
          <use href={'#' + id + '-ribbon'} />
        </g>
      </g>
      <g className="trace-front">
        <use href={'#' + id + '-ribbon'} />
      </g>
    </svg>
  )
})

interface VoiceProps {
  id: string
  number: number
  topic: string
  prompt: string
  voice: boolean
  autoplay: boolean
  autoSubmit: boolean
  paused: boolean
  draft: string
  setDraft: (text: string) => void
  busy: string
  generating: boolean
  requestFailed: boolean
  saved: boolean
  failure: string
  onFailure: (message: string) => void
  submit: (text: string) => void
}

export function VoiceInterviewPanel({
  id,
  number,
  topic,
  prompt,
  voice,
  autoplay,
  autoSubmit,
  paused,
  draft,
  setDraft,
  busy,
  generating,
  requestFailed,
  saved,
  failure,
  onFailure,
  submit,
}: VoiceProps) {
  const caps = checkSpeechCapabilities()
  const [state, setState] = useState<VoiceStatus>('idle')
  const [readError, setReadError] = useState('')
  const [speaking, setSpeaking] = useState(false)
  const [interrupted, setInterrupted] = useState(false)
  const [muted, setMuted] = useState(false)
  const [reading, setReading] = useState(false)
  const engine = useRef<WebSpeechVoiceSession | null>(null)
  const read = useRef<SpeechSynthesisUtterance | null>(null)
  const current = useRef({ draft, submit, onFailure, autoSubmit })
  useEffect(() => {
    current.current = { draft, submit, onFailure, autoSubmit }
  })
  const locked = paused || saved || !!busy
  const enabled = voice && !muted && !locked
  const talking = enabled && state === 'speaking'
  const playing = talking || (reading && !enabled)
  useEffect(() => {
    if (!enabled) return
    const prefix = current.current.draft
    const separator = prefix && !/\s$/.test(prefix) ? ' ' : ''
    const append = (text: string) => (text ? prefix + separator + text : prefix)
    const session = new WebSpeechVoiceSession(id, number, prompt, topic, {
      onStatusChange: (s) => {
        if (engine.current !== session) return
        setState(s)
        if (s !== 'listening') {
          setSpeaking(false)
          setInterrupted(false)
        }
      },
      onTranscriptUpdate: (items) => {
        if (engine.current !== session) return
        const item = items.at(-1)
        if (item?.speaker !== 'candidate') return
        setSpeaking(!item.isFinal)
        setInterrupted(false)
        const text = session.getCandidateAccumulatedSpeech()
        if (text) setDraft(append(text))
      },
      onError: (message) => {
        if (engine.current !== session) return
        current.current.onFailure(message)
      },
      onThoughtComplete: () => {
        if (engine.current !== session || !current.current.autoSubmit) return
        const text = append(session.getCandidateAccumulatedSpeech())
        if (text.trim().length >= 20) current.current.submit(text)
      },
    })
    engine.current = session
    // Deferring avoids requesting a microphone for a discarded Strict Mode mount.
    const start = window.setTimeout(() => void session.start(!autoplay || !!prefix.trim()), 0)
    return () => {
      window.clearTimeout(start)
      engine.current = null
      session.cleanup()
    }
  }, [enabled, id, number, prompt, topic, autoplay, setDraft])
  useEffect(
    () => () => {
      if (read.current) {
        read.current = null
        window.speechSynthesis.cancel()
        setReading(false)
      }
    },
    [locked, voice],
  )
  function interrupt() {
    setInterrupted(true)
    if (engine.current) engine.current.cancelSpeech()
    else if (read.current) {
      read.current = null
      window.speechSynthesis.cancel()
      setReading(false)
    }
  }

  useEffect(() => {
    if (!playing || locked) return
    function skip(event: KeyboardEvent) {
      if (event.key === 'Escape') interrupt()
    }
    window.addEventListener('keydown', skip)
    return () => window.removeEventListener('keydown', skip)
  }, [playing, locked])

  function listen() {
    if (playing) return interrupt()
    setReadError('')
    setInterrupted(false)
    if (enabled) return engine.current?.speakText(prompt)
    const utterance = new SpeechSynthesisUtterance(prompt)
    read.current = utterance
    const finish = (failed: boolean) => {
      if (read.current !== utterance) return
      setReading(false)
      read.current = null
      if (failed) setReadError('Audio playback failed. You can still read the question below.')
    }
    utterance.onend = () => finish(false)
    utterance.onerror = () => finish(true)
    setReading(true)
    try {
      window.speechSynthesis.speak(utterance)
    } catch {
      finish(true)
    }
  }

  function presentation() {
    if (generating) return { mode: 'generating', label: busy, Icon: MessageSquareMore }
    if (busy) return { mode: 'processing', label: busy, Icon: LoaderCircle }
    if (paused) return { mode: 'paused', label: 'Paused', Icon: Pause }
    if (requestFailed && !playing && !enabled)
      return { mode: 'failed', label: 'Request failed', Icon: CircleAlert }
    if (saved) return { mode: 'saved', label: 'Ready to continue', Icon: Check }
    if (playing) return { mode: 'speaking', label: 'Interviewer speaking', Icon: Volume2 }
    if (failure)
      return {
        mode: 'failed',
        label: /microphone|audio input|device/i.test(failure)
          ? 'Microphone unavailable'
          : 'Recognition error',
        Icon: CircleAlert,
      }
    if (readError) return { mode: 'failed', label: 'Playback unavailable', Icon: CircleAlert }
    if (!voice)
      return interrupted && !draft
        ? { mode: 'interrupted', label: 'Reading stopped', Icon: CircleStop }
        : { mode: 'idle', label: 'Waiting for your answer' }
    if (muted) return { mode: 'paused', label: 'Microphone paused', Icon: MicOff }
    if (state === 'idle' || state === 'requesting_microphone')
      return { mode: 'connecting', label: 'Connecting microphone…', Icon: LoaderCircle }
    if (state === 'thinking') return { mode: 'processing', label: 'Thinking…', Icon: LoaderCircle }
    if (speaking) return { mode: 'candidate', label: 'You’re speaking', Icon: AudioLines }
    if (interrupted) return { mode: 'interrupted', label: 'Interrupted · Listening to you', Icon: Mic }
    return { mode: 'listening', label: 'Listening to you', Icon: Mic }
  }
  const { mode, label, Icon } = presentation()
  return (
    <div className="interviewer-stage" data-state={mode}>
      <div className="stage-heading">
        <div className="interviewer-name">
          <div className="interviewer-badge">
            <Mark />
          </div>
          <div>
            <strong>AI interviewer</strong>
            <span role="status" aria-atomic="true" className="stage-status">
              <span className="stage-indicator" key={mode} aria-hidden>
                {Icon ? <Icon /> : <span className="dot" />}
              </span>
              {label}
            </span>
          </div>
        </div>
        {!saved && (
          <div className="audio-actions">
            {voice && (
              <Button
                className="toggle-mic"
                data-muted={muted}
                title={muted ? 'Resume mic' : 'Pause mic'}
                aria-label={muted ? 'Resume mic' : 'Pause mic'}
                disabled={locked}
                onClick={() => {
                  if (read.current) interrupt()
                  setMuted(!muted)
                }}
              >
                {muted ? <Mic /> : <Pause />}
                <span>{muted ? 'Resume mic' : 'Pause mic'}</span>
              </Button>
            )}
            {caps.hasSpeechSynthesis && (
              <Button
                className="play-question"
                aria-keyshortcuts={playing ? 'Escape' : undefined}
                disabled={locked || mode === 'connecting'}
                onClick={listen}
                aria-label={playing ? 'Stop reading' : 'Read aloud'}
                title={playing ? 'Stop reading (Esc)' : 'Read aloud'}
              >
                {playing ? <Square /> : <Volume2 />}
                <span>
                  {playing ? (
                    <>
                      Stop <kbd>Esc</kbd>
                    </>
                  ) : (
                    'Read aloud'
                  )}
                </span>
              </Button>
            )}
          </div>
        )}
      </div>
      <div className="voice-display" aria-hidden="true" title="Conversation state · no volume measurement">
        <InterviewWave />
      </div>
      {failure && !saved && <Notice>{failure} You can continue typing.</Notice>}
      {readError && !saved && <Notice>{readError}</Notice>}
    </div>
  )
}
