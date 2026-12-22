import { useEffect, useRef, useState } from 'react'
import { Keyboard, Mic, MicOff, Square, Volume2 } from 'lucide-react'
import { checkSpeechCapabilities, WebSpeechVoiceSession, type VoiceStatus } from '../utils/webSpeechVoice'
import { Button, Notice } from './UI'
import { Signal } from './Signal'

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
  setVoice: (enabled: boolean) => void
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
  setVoice,
  submit,
}: VoiceProps) {
  const caps = checkSpeechCapabilities()
  const [state, setState] = useState<VoiceStatus>('idle')
  const [error, setError] = useState('')
  const [muted, setMuted] = useState(false)
  const [reading, setReading] = useState(false)
  const engine = useRef<WebSpeechVoiceSession | null>(null)
  const read = useRef<SpeechSynthesisUtterance | null>(null)
  const current = useRef({ draft, submit, setVoice, autoSubmit })
  useEffect(() => {
    current.current = { draft, submit, setVoice, autoSubmit }
  })
  const enabled = voice && !muted && !paused
  const talking = enabled && state === 'speaking'
  const playing = talking || (reading && !enabled)
  useEffect(() => {
    if (!enabled) return
    const prefix = current.current.draft.trim()
    const append = (text: string) => [prefix, text].filter(Boolean).join(' ')
    const session = new WebSpeechVoiceSession(id, number, prompt, topic, {
      onStatusChange: (s) => {
        if (engine.current === session) setState(s)
      },
      onTranscriptUpdate: () => {
        const text = session.getCandidateAccumulatedSpeech()
        if (engine.current === session && text) setDraft(append(text))
      },
      onError: (message) => {
        if (engine.current !== session) return
        setError(message + ' You can continue typing.')
        current.current.setVoice(false)
      },
      onThoughtComplete: () => {
        if (engine.current !== session || !current.current.autoSubmit) return
        const text = append(session.getCandidateAccumulatedSpeech())
        if (text.trim().length >= 20) current.current.submit(text)
      },
    })
    engine.current = session
    // Deferring avoids requesting a microphone for a discarded Strict Mode mount.
    const start = window.setTimeout(() => void session.start(!autoplay || !!prefix), 0)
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
    [paused, voice],
  )
  useEffect(() => {
    if (!playing || paused) return
    function skip(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      if (engine.current) engine.current.cancelSpeech()
      else if (read.current) {
        read.current = null
        window.speechSynthesis.cancel()
        setReading(false)
      }
    }
    window.addEventListener('keydown', skip)
    return () => window.removeEventListener('keydown', skip)
  }, [playing, paused])
  function listen() {
    setError('')
    if (enabled) {
      if (state === 'speaking') engine.current?.cancelSpeech()
      else engine.current?.speakText(prompt)
      return
    }
    if (read.current) {
      read.current = null
      window.speechSynthesis.cancel()
      setReading(false)
      return
    }
    const utterance = new SpeechSynthesisUtterance(prompt)
    read.current = utterance
    utterance.onend = utterance.onerror = () => {
      if (read.current === utterance) {
        setReading(false)
        read.current = null
      }
    }
    setReading(true)
    window.speechSynthesis.speak(utterance)
  }
  return (
    <div className="tight">
      {voice && (
        <div className="voice-stage">
          <Signal active={enabled && ['speaking', 'listening', 'ready'].includes(state)} />
          <span role="status">
            {!enabled
              ? 'Microphone paused'
              : talking
                ? 'Interviewer speaking'
                : state === 'listening' || state === 'ready'
                  ? 'Listening to you'
                  : 'Connecting microphone…'}
          </span>
        </div>
      )}
      <div className="row">
        {caps.hasSpeechSynthesis && (
          <Button disabled={paused} onClick={listen}>
            {playing ? <Square /> : <Volume2 />}
            {playing ? 'Stop reading' : 'Read aloud'}
          </Button>
        )}
        {voice && (
          <Button
            disabled={paused}
            onClick={() => {
              setMuted(!muted)
              setReading(false)
            }}
          >
            {muted ? <Mic /> : <MicOff />}
            {muted ? 'Resume mic' : 'Pause mic'}
          </Button>
        )}
        {caps.hasSpeechRecognition && caps.hasSpeechSynthesis && (
          <Button
            disabled={paused}
            variant="quiet"
            onClick={() => {
              setMuted(false)
              setReading(false)
              setError('')
              setVoice(!voice)
            }}
          >
            {voice ? <Keyboard /> : <Mic />}
            {voice ? 'Switch to text' : 'Use voice'}
          </Button>
        )}
      </div>
      {error && <Notice>{error}</Notice>}
    </div>
  )
}
