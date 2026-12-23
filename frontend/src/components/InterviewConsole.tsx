import { useState } from 'react'
import {
  ArrowRight,
  Keyboard,
  Mic,
  RotateCcw,
  ListOrdered,
  CodeXml,
  ChartNoAxesColumnIncreasing,
  Layers3,
} from 'lucide-react'
import { useAuth } from '../context/useAuth'
import type { ConfiguredSession, InterviewConfig, StartedSessionData } from '../types'
import { defaults, languages, levels, roles } from '../utils/interviews'
import { checkSpeechCapabilities } from '../utils/webSpeechVoice'
import { Button, Modal, Notice } from './UI'
import { InterviewSetupModal } from './InterviewSetupModal'
import { Signal } from './Signal'

const topics = [
  'Data Structures',
  'System Design',
  'Algorithms',
  'Databases',
  'Operating Systems',
  'API Design',
  'Concurrency',
  'Microservices',
]

export function InterviewConsole({
  onStart,
  onResume,
  registered,
  onSaved,
}: {
  onStart: (data: StartedSessionData) => void
  onResume: (id: string) => void
  registered?: ConfiguredSession
  onSaved: (data?: ConfiguredSession) => void
}) {
  const { user } = useAuth()
  const caps = checkSpeechCapabilities()
  const supported = caps.hasSpeechRecognition && caps.hasSpeechSynthesis
  const [config, setConfig] = useState<InterviewConfig>(() => {
    const preset = defaults(user).config
    return {
      ...(registered?.config ?? preset),
      mode: supported ? (registered?.config.mode ?? preset.mode) : 'text',
    }
  })
  const [focus, setFocus] = useState<string[]>([])
  const [modal, setModal] = useState<'resume' | 'launch'>()
  const [resume, setResume] = useState('')
  const [error, setError] = useState('')
  function update(patch: Partial<InterviewConfig>) {
    onSaved(undefined)
    setError('')
    setConfig({ ...config, ...patch })
  }
  const role = [config.role.trim(), ...focus].join(' · ')
  return (
    <div className="page stack setup-page">
      <div className="split">
        <div className="tight">
          <span className="eyebrow">Practice studio</span>
          <h1>Set up your interview</h1>
        </div>
        <Button onClick={() => setModal('resume')}>
          <RotateCcw />
          Resume by ID
        </Button>
      </div>
      <form
        className="setup-grid"
        onSubmit={(e) => {
          e.preventDefault()
          if (config.role.trim().length < 2 || role.length > 100)
            return setError(
              'Enter at least two characters for the role. The role and topics can total up to 100 characters.',
            )
          setModal('launch')
        }}
      >
        <section className="panel stack setup-fields">
          <div className="setup-group">
            <div className="group-title">
              <span>01</span>
              <h2>Position</h2>
            </div>
            <label className="field">
              Target role
              <input
                list="role-options"
                required
                minLength={2}
                maxLength={100}
                value={config.role}
                onChange={(e) => update({ role: e.target.value })}
              />
            </label>
            <datalist id="role-options">
              {roles.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </datalist>
            <div className="tight">
              <span className="muted">Choose a preset or type your own role.</span>
              <div className="row">
                {roles.map((r, i) => (
                  <button
                    key={r}
                    type="button"
                    className="pill choice"
                    aria-pressed={r === config.role}
                    onClick={() => update({ role: r })}
                  >
                    {['Backend', 'Full stack', 'Infrastructure', 'Data'][i]}
                  </button>
                ))}
              </div>
            </div>
            <fieldset className="tight">
              <legend>Seniority & difficulty</legend>
              <div className="segments">
                {levels.map((l) => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => update({ difficulty: l })}
                    aria-pressed={config.difficulty === l}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </fieldset>
          </div>
          <div className="setup-group">
            <div className="group-title">
              <span>02</span>
              <h2>Question set</h2>
            </div>
            <div className="cols">
              <label className="field">
                Programming language
                <select
                  value={config.primaryLanguage}
                  onChange={(e) => update({ primaryLanguage: languages[e.target.selectedIndex] })}
                >
                  {languages.map((l) => (
                    <option key={l}>{l}</option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Questions · {config.questionCount}</span>
                <input
                  type="range"
                  min="3"
                  max="10"
                  value={config.questionCount}
                  onChange={(e) => update({ questionCount: Number(e.target.value) })}
                />
              </label>
            </div>
            <details>
              <summary>
                <Layers3 />
                Focus topics {focus.length ? '(' + focus.length + ')' : '· optional'}
              </summary>
              <div className="tight">
                <p className="muted">
                  Selected topics become part of the target role used to generate questions.
                </p>
                <div className="row">
                  {topics.map((t) => (
                    <button
                      type="button"
                      key={t}
                      className="pill choice"
                      aria-pressed={focus.includes(t)}
                      onClick={() => {
                        update({})
                        setFocus(focus.includes(t) ? focus.filter((f) => f !== t) : [...focus, t])
                      }}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
            </details>
          </div>
          <fieldset className="tight setup-group">
            <legend>
              <span className="group-title">
                <span>03</span>Interview mode
              </span>
            </legend>
            <div className="segments">
              <button
                type="button"
                onClick={() => update({ mode: 'text' })}
                aria-pressed={config.mode === 'text'}
              >
                <Keyboard />
                Text
              </button>
              <button
                type="button"
                disabled={!supported}
                onClick={() => update({ mode: 'voice' })}
                aria-pressed={config.mode === 'voice'}
              >
                <Mic />
                Voice
              </button>
            </div>
            {supported && (
              <p className="muted">
                {config.mode === 'voice'
                  ? 'Speak naturally and review the live transcript. You can switch to text at any time.'
                  : 'Type your reasoning or include code. Responses are evaluated as text.'}
              </p>
            )}
            {!supported && (
              <p className="muted">
                Speech recognition is unavailable in this browser. Text mode is ready.
              </p>
            )}
          </fieldset>
          <fieldset className="tight setup-group">
            <legend>
              <span className="group-title">
                <span>04</span>Interview coaching
              </span>
            </legend>
            <label className="coaching-choice">
              <input
                type="checkbox"
                checked={!!config.adaptive}
                onChange={(e) => update({ adaptive: e.target.checked })}
              />
              <span>
                <strong>Adapt question depth</strong>
                <span className="muted">
                  Use scored answers to clarify gaps or explore tougher trade-offs at the same level.
                  A second follow-up can add one AI request per question.
                </span>
              </span>
            </label>
            {user && (
              <label className="coaching-choice">
                <input
                  type="checkbox"
                  checked={!!config.personalize}
                  onChange={(e) => update({ personalize: e.target.checked })}
                />
                <span>
                  <strong>Use past results</strong>
                  <span className="muted">
                    Prioritize recurring topics from your last eight completed interviews for this
                    role and language. Only topic categories go to the interviewer.
                  </span>
                </span>
              </label>
            )}
            <p className="muted">These optional settings apply to this interview in this browser tab.</p>
          </fieldset>
        </section>
        <aside className="panel stack session-overview">
          <div className="split">
            <span className="eyebrow">Session overview</span>
            <span className="overview-mode">
              {config.mode === 'voice' ? (
                <>
                  <Mic />
                  Voice
                </>
              ) : (
                <>
                  <Keyboard />
                  Text
                </>
              )}
            </span>
          </div>
          <Signal />
          <h2>{config.role.trim() || 'Choose a role'}</h2>
          {focus.length > 0 && <p className="muted">{focus.join(' · ')}</p>}
          <dl>
            <div>
              <dt>
                <ChartNoAxesColumnIncreasing />
                Level
              </dt>
              <dd>{config.difficulty}</dd>
            </div>
            <div>
              <dt>
                <CodeXml />
                Language
              </dt>
              <dd>{config.primaryLanguage}</dd>
            </div>
            <div>
              <dt>
                <ListOrdered />
                Questions
              </dt>
              <dd>{config.questionCount}</dd>
            </div>
          </dl>
          {registered && <Notice ok>Saved setup · {registered.session_id ?? registered.sessionId}</Notice>}
          {error && <Notice>{error}</Notice>}
          <Button type="submit" className="large" variant="primary">
            Review setup <ArrowRight />
          </Button>
        </aside>
      </form>
      {modal === 'launch' && (
        <InterviewSetupModal
          config={{ ...config, role }}
          registered={registered}
          onSaved={(data) => onSaved({ ...data, config: { ...data.config, mode: config.mode } })}
          onClose={() => setModal(undefined)}
          onStart={onStart}
        />
      )}
      {modal === 'resume' && (
        <Modal title="Resume interview" onClose={() => setModal(undefined)}>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault()
              if (resume.trim()) onResume(resume.trim())
            }}
          >
            <label className="field">
              Session ID
              <input
                required
                value={resume}
                onChange={(e) => setResume(e.target.value)}
                placeholder="mock-…"
              />
            </label>
            <Button variant="primary" type="submit" disabled={!resume.trim()}>
              Open session
            </Button>
          </form>
        </Modal>
      )}
    </div>
  )
}
