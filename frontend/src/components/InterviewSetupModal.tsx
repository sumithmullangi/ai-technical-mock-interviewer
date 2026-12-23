import { useState } from 'react'
import { ArrowRight, Check } from 'lucide-react'
import type { ConfiguredSession, InterviewConfig, StartedSessionData } from '../types'
import { configure, problem, startSession } from '../utils/interviews'
import { Button, Modal, Notice } from './UI'

export function InterviewSetupModal({
  config,
  registered,
  onClose,
  onSaved,
  onStart,
}: {
  config: InterviewConfig
  registered?: ConfiguredSession
  onClose: () => void
  onSaved: (data: ConfiguredSession) => void
  onStart: (data: StartedSessionData) => void
}) {
  const [stage, setStage] = useState('')
  const [error, setError] = useState('')
  async function launch(saveOnly = false) {
    if (stage) return
    setError('')
    try {
      setStage('Saving setup…')
      const saved = registered ?? (await configure(config))
      onSaved(saved)
      if (!saveOnly) {
        setStage('Preparing your first question…')
        onStart(await startSession(saved, config.mode))
      }
    } catch (e) {
      setError(problem(e))
    } finally {
      setStage('')
    }
  }
  return (
    <Modal title="Ready to begin?" onClose={onClose} busy={!!stage}>
      <div className="tight">
        <span className="eyebrow">Interview setup</span>
        <h3>{config.role}</h3>
        <p>
          {config.difficulty} · {config.primaryLanguage} · {config.questionCount} questions ·{' '}
          {config.mode === 'voice' ? 'Voice' : 'Text'}
        </p>
        {(config.adaptive || config.personalize) && (
          <p className="muted">
            {[config.adaptive && 'Adaptive depth', config.personalize && 'Past results enabled']
              .filter(Boolean)
              .join(' · ')}
          </p>
        )}
      </div>
      <p>
        {config.mode === 'voice'
          ? 'Allow microphone access to speak. Your browser may process speech online. You can pause or type at any time.'
          : 'Type your reasoning or paste a code sample. Your code is reviewed as text.'}
      </p>
      {registered && (
        <Notice ok>
          Setup saved. Resume with ID <strong>{registered.session_id ?? registered.sessionId}</strong>.
        </Notice>
      )}
      {error && <Notice>{error}</Notice>}
      <Button variant="primary" busy={!!stage} onClick={() => launch()}>
        {stage || 'Begin interview'}
        {!stage && <ArrowRight />}
      </Button>
      {!registered && (
        <Button disabled={!!stage} onClick={() => launch(true)}>
          <Check />
          Save setup for later
        </Button>
      )}
    </Modal>
  )
}
