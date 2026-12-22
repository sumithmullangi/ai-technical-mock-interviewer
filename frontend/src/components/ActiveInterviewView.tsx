import { useEffect, useState } from 'react'
import { ArrowRight, Clock, Copy, Settings, Send } from 'lucide-react'
import { useAuth } from '../context/useAuth'
import { defaults } from '../utils/interviews'
import { useInterview } from '../utils/useInterview'
import { checkSpeechCapabilities } from '../utils/webSpeechVoice'
import type { StartedSessionData } from '../types'
import type { NavTab, ThemeMode } from './Navbar'
import { Brand, Button, Modal, Notice, ThemeButton } from './UI'
import { InterviewProgress, InterviewPrompt } from './InterviewUI'
import { VoiceInterviewPanel } from './VoiceInterviewPanel'
import { PerformanceReport } from './PerformanceReport'

interface Props {
  session: StartedSessionData
  onEndSession: () => void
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
    <span className={'pill ' + (online ? 'good' : '')} role="status">
      <span className="dot" />
      {online ? 'Network online' : 'Offline'}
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
  const [voice, setVoice] = useState(
    session.mode === 'voice' && caps.hasSpeechRecognition && caps.hasSpeechSynthesis,
  )
  const [auto, setAuto] = useState(true)
  const [autoplay, setAutoplay] = useState(() => defaults(user).autoplay)
  const [modal, setModal] = useState<'exit' | 'settings'>()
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
  if (finished) return <PerformanceReport {...props} />
  const confirmExit = () => setModal('exit')
  const config = session.config!
  const recent = turns.at(-1)
  return (
    <div className="workspace">
      <header>
        <div className="frame split">
          <Brand onClick={confirmExit} />
          <div className="row">
            <Timer />
            <ThemeButton theme={theme} onClick={onToggleTheme} />
            <Button className="icon" aria-label="Interview settings" onClick={() => setModal('settings')}>
              <Settings />
            </Button>
            <Button disabled={!!busy} onClick={confirmExit}>
              End interview
            </Button>
          </div>
        </div>
      </header>
      <div className="page stack studio">
        <div className="tight">
          <InterviewProgress current={n} total={total} followUp={!!follow}>
            <Connection />
          </InterviewProgress>
          <div className="split muted">
            <span>{config.role}</span>
            <span>
              {config.primaryLanguage} · {config.difficulty}
            </span>
          </div>
        </div>
        {error && (
          <Notice>
            {error}{' '}
            <button className="link" onClick={onReload}>
              Reload saved session
            </button>
          </Notice>
        )}
        {notice && <Notice>{notice}</Notice>}
        <InterviewPrompt
          key={turnId}
          topic={question.topic}
          difficulty={question.difficulty}
          prompt={prompt}
          context={
            follow && (
              <details>
                <summary>Original question</summary>
                <p>{round.primary}</p>
              </details>
            )
          }
        >
          {code && (
            <details open={!follow}>
              <summary>Starter code</summary>
              <div className="tight">
                <pre>{code}</pre>
                <div>
                  <Button
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(code)
                        setCopied(turnId)
                      } catch {
                        setCopied('failed')
                      }
                    }}
                  >
                    <Copy />
                    {copied === turnId
                      ? 'Copied'
                      : copied === 'failed'
                        ? 'Select code to copy'
                        : 'Copy code'}
                  </Button>
                </div>
              </div>
            </details>
          )}
          {!saved && (
            <VoiceInterviewPanel
              id={session.session_id}
              prompt={prompt}
              number={n}
              topic={follow ? 'Follow-up' : question.topic}
              voice={voice}
              setVoice={setVoice}
              paused={!!busy || !!modal || blocked}
              autoplay={autoplay}
              autoSubmit={auto}
              draft={draft}
              setDraft={setDraft}
              submit={(text) => void round.submit(text, true)}
            />
          )}
        </InterviewPrompt>
        <section className="panel stack answer">
          {saved ? (
            <>
              <div className="split">
                <h2>Answer saved</h2>
                <span className="muted" role="status">
                  {busy}
                </span>
              </div>
              {recent?.feedback && <p>{recent.feedback}</p>}
              <div className="split">
                <span className="muted">
                  {n === total ? 'Last question' : 'Up next · Question ' + (n + 1)}
                </span>
                <Button variant="primary" busy={!!busy} onClick={round.next}>
                  {n === total ? 'Finish & view report' : 'Continue'}
                  <ArrowRight />
                </Button>
              </div>
            </>
          ) : (
            <>
              <div className="split">
                <label htmlFor="answer">{follow ? 'Your follow-up answer' : 'Your answer'}</label>
                <span role="status" className="muted">
                  {busy ||
                    (voice && auto
                      ? '20+ characters · auto-send after a 2.2s pause'
                      : 'Review before submitting')}
                </span>
              </div>
              <textarea
                id="answer"
                value={draft}
                rows={6}
                readOnly={!!busy}
                placeholder={
                  voice
                    ? 'Your transcript will appear here. Type to switch to text.'
                    : 'Describe your approach, trade-offs and edge cases…'
                }
                onChange={(e) => {
                  if (voice) setVoice(false)
                  setDraft(e.target.value)
                }}
                onKeyDown={(e) => {
                  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !e.nativeEvent.isComposing) {
                    e.preventDefault()
                    void round.submit(draft, voice)
                  }
                }}
              />
              <div className="split">
                <span className="muted">Code is read as text. Ctrl / ⌘ + Enter to submit.</span>
                <Button
                  variant="primary"
                  busy={!!busy}
                  disabled={!draft.trim()}
                  onClick={() => round.submit(draft, voice)}
                >
                  {busy || (voice ? 'Done speaking' : follow ? 'Submit follow-up' : 'Submit answer')}
                  <Send />
                </Button>
              </div>
            </>
          )}
        </section>
        {turns.length > 0 && (
          <details className="panel">
            <summary>
              Conversation · {turns.length} saved {turns.length === 1 ? 'turn' : 'turns'} in this view
            </summary>
            <div className="stack">
              {turns.map((t, i) => (
                <article className="tight" key={i}>
                  <strong>{t.prompt}</strong>
                  <p className="whitespace-pre-wrap">{t.answer}</p>
                  {t.feedback && <p className="gold">{t.feedback}</p>}
                </article>
              ))}
            </div>
          </details>
        )}
      </div>
      {modal === 'exit' && (
        <Modal title="Leave the interview?" onClose={() => setModal(undefined)}>
          <p>
            Pause to return later using your session ID. Only submitted answers are saved. Ending now closes
            the session and prepares your report.
          </p>
          <strong>{session.session_id}</strong>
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
          <Button onClick={onToggleTheme}>Switch to {theme === 'dark' ? 'light' : 'dark'} mode</Button>
          <p className="muted">
            To edit your defaults, leave this session and resume later with ID {session.session_id}. Unsent
            text will be lost.
          </p>
          <Button disabled={!!busy} onClick={() => onNavigateTab('settings')}>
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
