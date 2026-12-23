import { useEffect, useState } from 'react'
import { Clock, Copy, LogOut, Settings, ChevronDown, CodeXml, Check } from 'lucide-react'
import { useAuth } from '../context/useAuth'
import { defaults } from '../utils/interviews'
import { useInterview } from '../utils/useInterview'
import { checkSpeechCapabilities } from '../utils/webSpeechVoice'
import type { StartedSessionData } from '../types'
import type { NavTab, ThemeMode } from './Navbar'
import { Brand, Button, Modal, Notice, ThemeButton } from './UI'
import { InterviewProgress, InterviewPrompt } from './InterviewUI'
import { VoiceInterviewPanel } from './VoiceInterviewPanel'
import { Conversation, InterviewResponse } from './InterviewResponse'
import '../room.css'
import { PerformanceReport } from './PerformanceReport'

interface Props {
  session: StartedSessionData
  onEndSession: () => void
  onResumeSession: (id: string) => void
  onNavigateTab: (tab: NavTab) => void
  theme: ThemeMode
  onToggleTheme: () => void
  onReload: () => void
  blocked: boolean
}

function Timer() {
  const [start] = useState(Date.now)
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    const timer = window.setInterval(() => setSeconds(Math.floor((Date.now() - start) / 1000)), 1000)
    return () => window.clearInterval(timer)
  }, [start])
  return (
    <span className="row elapsed" title="Time in this workspace">
      <Clock />
      {String(Math.floor(seconds / 60)).padStart(2, '0')}:{String(seconds % 60).padStart(2, '0')}
    </span>
  )
}

function Connection() {
  const [online, setOnline] = useState(navigator.onLine)
  useEffect(() => {
    const sync = () => setOnline(navigator.onLine)
    window.addEventListener('online', sync)
    window.addEventListener('offline', sync)
    return () => {
      window.removeEventListener('online', sync)
      window.removeEventListener('offline', sync)
    }
  }, [])
  return (
    <span className={'connection ' + (online ? 'online' : 'offline')} role="status">
      <span className="dot" />
      {online ? 'Online' : 'Offline'}
    </span>
  )
}

export function ActiveInterviewView(props: Props) {
  if (props.session.status === 'completed') return <PerformanceReport {...props} />
  if (!props.session.config || !(props.session.current_question ?? props.session.currentQuestion)) {
    return (
      <div className="page stack">
        <Notice>Unable to open the current question.</Notice>
        <Button onClick={props.onReload}>Reload session</Button>
      </div>
    )
  }
  return <Workspace {...props} />
}

function Workspace(props: Props) {
  const { session, onEndSession, onNavigateTab, theme, onToggleTheme, onReload, blocked } = props
  const { user } = useAuth()
  const caps = checkSpeechCapabilities()
  const canSpeak = caps.hasSpeechRecognition && caps.hasSpeechSynthesis
  const [voice, setVoice] = useState(session.mode === 'voice' && canSpeak)
  const [audioError, setAudioError] = useState<{ turn: string; message: string }>()
  const [auto, setAuto] = useState(true)
  const [autoplay, setAutoplay] = useState(() => defaults(user).autoplay)
  const [modal, setModal] = useState<'exit' | 'settings' | 'reload' | 'preferences'>()
  const [copied, setCopied] = useState('')
  const round = useInterview(session)
  const { question, n, total, prompt, follow, saved, turns, draft, setDraft, busy, notice, error } = round
  const code = question.starter_code ?? question.starterCode
  const finished = round.complete
  const turnId = n + '-' + (follow?.id ?? 'primary')
  useEffect(() => {
    if (!draft || finished) return
    const guard = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', guard)
    return () => window.removeEventListener('beforeunload', guard)
  }, [draft, finished])
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [turnId, finished])
  if (finished) return <PerformanceReport {...props} completedAt={round.completedAt} />
  const confirmExit = () => {
    if (!busy) setModal('exit')
  }
  const config = session.config!
  const last = turns.at(-1)
  const followNumber =
    follow?.follow_up_number ??
    follow?.followUpNumber ??
    (saved && last?.question === n ? last.followUp : undefined)
  const answered = n - 1 + Number(saved || !!follow)
  function switchMode(enabled: boolean) {
    if (enabled === voice) return
    setAudioError(undefined)
    setVoice(enabled)
  }
  return (
    <div className="workspace">
      <header className="room-header">
        <div className="room-frame">
          <Brand onClick={confirmExit} />
          <div className="role-context">
            <strong title={config.role}>{config.role}</strong>
            <span>
              {config.difficulty} · {config.primaryLanguage}
              {config.adaptive && ' · Adaptive'}
            </span>
          </div>
          <div className="session-status">
            <Connection />
            <Timer />
          </div>
          <div className="session-controls">
            <ThemeButton theme={theme} onClick={onToggleTheme} />
            <Button
              className="icon"
              variant="quiet"
              aria-label="Interview settings"
              title="Interview settings"
              onClick={() => setModal('settings')}
            >
              <Settings />
            </Button>
            <Button className="end-session" disabled={!!busy} onClick={confirmExit}>
              <LogOut />
              End interview
            </Button>
          </div>
        </div>
      </header>
      <div className="room-frame room-body">
        <InterviewProgress current={n} total={total} answered={answered}>
          {followNumber !== undefined && (
            <span className="follow-progress">
              Follow-up {followNumber}
              {saved ? ' saved' : ''}
            </span>
          )}
        </InterviewProgress>
        {error && (
          <Notice>
            {error}{' '}
            <button className="link" onClick={() => (draft ? setModal('reload') : onReload())}>
              Reload saved session
            </button>
          </Notice>
        )}
        {notice && <Notice>{notice}</Notice>}
        <div className="interview-desk">
          <InterviewPrompt
            key={turnId}
            topic={question.topic}
            difficulty={question.difficulty}
            prompt={saved && followNumber && last ? last.prompt : prompt}
            followNumber={followNumber}
            stage={
              <VoiceInterviewPanel
                key={voice ? 'voice' : 'text'}
                id={session.session_id}
                prompt={prompt}
                number={n}
                topic={follow ? 'Follow-up' : question.topic}
                voice={voice}
                failure={audioError?.turn === turnId ? audioError.message : ''}
                onFailure={(message) => {
                  setAudioError({ turn: turnId, message })
                  setVoice(false)
                }}
                paused={!!modal || blocked}
                busy={busy}
                generating={round.generating}
                requestFailed={!!error}
                saved={saved}
                autoplay={autoplay}
                autoSubmit={auto}
                draft={draft}
                setDraft={setDraft}
                submit={(text) => void round.submit(text, true)}
              />
            }
            context={
              followNumber !== undefined && (
                <details className="turn-context">
                  <summary>Original question</summary>
                  <p>{round.primary}</p>
                  {turns
                    .filter((t) => t.question === n && (!t.followUp || t.followUp < followNumber))
                    .map((t) => (
                      <div key={t.followUp ?? 'first'}>
                        {t.followUp && <p>{t.prompt}</p>}
                        <strong>Your answer</strong>
                        <p>{t.answer}</p>
                      </div>
                    ))}
                </details>
              )
            }
          >
            {code && (
              <details className="starter" open={followNumber === undefined}>
                <summary>
                  <CodeXml />
                  Starter code
                  <ChevronDown />
                </summary>
                <div className="snippet">
                  <div className="snippet-bar">
                    <span>{config.primaryLanguage}</span>
                    <Button
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(code)
                          setCopied(turnId)
                        } catch {
                          setCopied('failed-' + turnId)
                        }
                      }}
                    >
                      {copied === turnId ? <Check /> : <Copy />}
                      {copied === turnId
                        ? 'Copied'
                        : copied === 'failed-' + turnId
                          ? 'Select code to copy'
                          : 'Copy code'}
                    </Button>
                  </div>
                  <pre>
                    <code>{code}</code>
                  </pre>
                </div>
              </details>
            )}
          </InterviewPrompt>
          <InterviewResponse
            round={round}
            voice={voice}
            canSpeak={canSpeak}
            setVoice={switchMode}
            auto={auto}
            language={config.primaryLanguage}
          />
        </div>
        <Conversation turns={turns} />
      </div>
      {(modal === 'reload' || modal === 'preferences') && (
        <Modal title="Discard your unsent answer?" onClose={() => setModal(undefined)}>
          <p>Only submitted answers are saved. Your current draft will be lost.</p>
          <Button
            variant="danger"
            onClick={() => (modal === 'reload' ? onReload() : onNavigateTab('settings'))}
          >
            {modal === 'reload' ? 'Discard and reload' : 'Leave for settings'}
          </Button>
          <Button onClick={() => setModal(undefined)}>Keep practicing</Button>
        </Modal>
      )}
      {modal === 'exit' && (
        <Modal title="Leave the interview?" onClose={() => setModal(undefined)}>
          <p>
            Pause to return later using your session ID. Only submitted answers are saved. Ending now closes
            the session and prepares your report.
          </p>
          <strong className="session-id">{session.session_id}</strong>
          <Button
            onClick={() => {
              setModal(undefined)
              void round.end()
            }}
            variant="danger"
          >
            End and view report
          </Button>
          <Button onClick={onEndSession}>Pause and leave</Button>
          <Button variant="quiet" onClick={() => setModal(undefined)}>
            Keep practicing
          </Button>
        </Modal>
      )}
      {modal === 'settings' && (
        <Modal title="Interview settings" onClose={() => setModal(undefined)}>
          <label className="row">
            <input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} />
            Submit spoken answers after a 2.2s pause
          </label>
          <label className="row">
            <input type="checkbox" checked={autoplay} onChange={(e) => setAutoplay(e.target.checked)} />
            Read voice prompts aloud
          </label>
          <p className="muted">
            Auto-send needs at least 20 characters in total and a speech segment of 18 or more characters
            with at least three words.
          </p>
          <Button onClick={onToggleTheme}>Switch to {theme === 'dark' ? 'light' : 'dark'} mode</Button>
          <p className="muted">
            To edit your defaults, leave this session and resume later with ID {session.session_id}. Unsent
            text will be lost.
          </p>
          <Button
            disabled={!!busy}
            onClick={() => (draft ? setModal('preferences') : onNavigateTab('settings'))}
          >
            Leave for settings
          </Button>
          <Button variant="primary" onClick={() => setModal(undefined)}>
            Done
          </Button>
        </Modal>
      )}
    </div>
  )
}
