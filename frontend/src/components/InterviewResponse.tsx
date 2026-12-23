import { useState } from 'react'
import { ArrowRight, Check, CodeXml, Keyboard, Mic, PenLine, SendHorizontal } from 'lucide-react'
import type { Turn, useInterview } from '../utils/useInterview'
import { Button } from './UI'

type Round = ReturnType<typeof useInterview>

function SavedResponse({ round }: { round: Round }) {
  const { n, total, busy, turns, next, follow } = round
  const recent = turns.at(-1)
  const last = n === total
  return (
    <div className="saved-response">
      <div className="saved-head" role="status">
        <Check /> Answer saved
      </div>
      {busy ? (
        <div role="status" className="waiting-response">
          {busy}
          <div className="skeleton" />
          <div className="skeleton" />
          <div className="skeleton" />
        </div>
      ) : (
        <>
          {recent?.question === n && (
            <div
              className="response-review"
              role="region"
              aria-label="Saved answer and feedback"
              tabIndex={0}
            >
              <span className="eyebrow">{recent.followUp ? 'Your follow-up answer' : 'Your answer'}</span>
              <p>{recent.answer}</p>
              {recent.feedback && !follow && (
                <>
                  <span className="eyebrow">Interviewer feedback</span>
                  <p>{recent.feedback}</p>
                </>
              )}
            </div>
          )}
          <div className="response-tools split">
            <span className="muted">{last ? 'Last question' : 'Up next · Question ' + (n + 1)}</span>
            <Button variant="primary" onClick={next}>
              {last ? 'Finish & view report' : 'Continue'}
              <ArrowRight />
            </Button>
          </div>
        </>
      )}
    </div>
  )
}

interface EditorProps {
  round: Round
  voice: boolean
  canSpeak: boolean
  auto: boolean
  setVoice: (value: boolean) => void
  language: string
}

export function InterviewResponse({ round, voice, canSpeak, auto, setVoice, language }: EditorProps) {
  const { draft, setDraft, follow, saved, busy, submit } = round
  const [mono, setMono] = useState(false)
  const label = follow ? 'Your follow-up answer' : 'Your answer'
  const shortcut = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl'
  const count = draft.length
  const lines = mono ? draft.split('\n').length : 0
  const words = mono ? 0 : (draft.match(/\S+/g)?.length ?? 0)
  return (
    <section className="response-side" aria-label="Response workspace">
      {saved ? (
        <SavedResponse round={round} />
      ) : (
        <>
          <div className="editor-bar">
            <label htmlFor="answer">
              <PenLine />
              {label}
            </label>
            {canSpeak && (
              <div role="group" aria-label="Answer mode" className="input-modes">
                <button
                  disabled={!!busy}
                  aria-pressed={!voice}
                  aria-label={voice ? 'Switch to text' : 'Text'}
                  onClick={() => setVoice(false)}
                >
                  <Keyboard />
                  Text
                </button>
                <button
                  disabled={!!busy}
                  aria-pressed={voice}
                  aria-label={voice ? 'Voice' : 'Use voice'}
                  onClick={() => setVoice(true)}
                >
                  <Mic />
                  Voice
                </button>
              </div>
            )}
          </div>
          <div className="writing-area">
            <textarea
              id="answer"
              className={mono ? 'monospaced' : ''}
              aria-describedby="input-help answer-shortcut"
              aria-keyshortcuts="Control+Enter Meta+Enter"
              autoCapitalize={mono ? 'off' : 'sentences'}
              autoCorrect={mono ? 'off' : 'on'}
              value={draft}
              readOnly={!!busy}
              spellCheck={!mono}
              rows={8}
              placeholder={
                voice
                  ? 'Speak to answer, or type to switch to text.'
                  : mono
                    ? 'Write or paste your ' + language + ' code here…'
                    : 'Explain your approach, trade-offs and edge cases…'
              }
              onChange={(e) => {
                if (voice) setVoice(false)
                setDraft(e.target.value)
              }}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !e.nativeEvent.isComposing) {
                  e.preventDefault()
                  if (!e.repeat && !busy) void submit(draft, voice)
                }
              }}
            />
            <div className="editor-meta">
              <button
                type="button"
                aria-pressed={mono}
                disabled={!!busy}
                title="Toggle monospace font for code"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setMono(!mono)}
              >
                <CodeXml />
                Monospace
              </button>
              <span className="editor-count">
                {mono ? (
                  <span>
                    {lines} {lines === 1 ? 'line' : 'lines'}
                  </span>
                ) : (
                  <span>
                    {words} {words === 1 ? 'word' : 'words'}
                  </span>
                )}
                <span>
                  {count.toLocaleString()} {count === 1 ? 'character' : 'characters'}
                </span>
              </span>
            </div>
          </div>
          <div className="response-footer">
            <span id="input-help">
              {voice
                ? auto
                  ? 'Longer answers auto-send after a 2.2s pause.'
                  : 'Auto-send is off. Review your transcript before submitting.'
                : !canSpeak
                  ? 'Voice input unavailable in this browser. Code is read as text.'
                  : 'Drafts last until you leave. Code is read as text.'}
            </span>
            <div className="response-tools split">
              <span className="key-hint" id="answer-shortcut">
                <kbd>{shortcut}</kbd> + <kbd>Enter</kbd> <span>to submit</span>
              </span>
              <Button
                variant="primary"
                busy={!!busy}
                disabled={!draft.trim()}
                aria-keyshortcuts="Control+Enter Meta+Enter"
                onClick={() => submit(draft, voice)}
              >
                {busy || (voice ? 'Done speaking' : follow ? 'Submit follow-up' : 'Submit answer')}
                {!busy && <SendHorizontal />}
              </Button>
            </div>
          </div>
        </>
      )}
    </section>
  )
}

export function Conversation({ turns }: { turns: Turn[] }) {
  if (!turns.length) return null
  return (
    <details className="conversation">
      <summary>
        Conversation{' '}
        <span>
          {turns.length} saved {turns.length === 1 ? 'turn' : 'turns'} in this view
        </span>
      </summary>
      <ol>
        {turns.map((turn, i) => (
          <li key={i}>
            <span className="eyebrow">
              Question {turn.question}
              {turn.followUp ? ' · Follow-up ' + turn.followUp : ''}
            </span>
            <h3>{turn.prompt}</h3>
            <p>{turn.answer}</p>
            {turn.feedback && (
              <p>
                <strong>Feedback</strong> {turn.feedback}
              </p>
            )}
          </li>
        ))}
      </ol>
    </details>
  )
}
