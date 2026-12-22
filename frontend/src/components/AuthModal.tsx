import { useState, type FormEvent } from 'react'
import { useAuth } from '../context/useAuth'
import { Button, Modal, Notice, Password } from './UI'

const titles = {
  login: 'Welcome back',
  signup: 'Create your account',
  'forgot-password': 'Forgot your password?',
  'reset-password': 'Set a new password',
}
const actions = {
  login: 'Sign in',
  signup: 'Create account',
  'forgot-password': 'Request reset',
  'reset-password': 'Reset password',
}
export type AuthMode = keyof typeof titles

export function AuthModal({
  mode,
  resetToken,
  expired,
  onClose,
  onSuccess,
  onChange,
}: {
  mode: AuthMode
  expired?: boolean
  resetToken: string
  onClose: () => void
  onSuccess: () => void
  onChange: (mode: AuthMode) => void
}) {
  const { login, signup } = useAuth()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const create = mode === 'signup'
  const reset = mode === 'reset-password'
  const forgot = mode === 'forgot-password'
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    const form = new FormData(e.currentTarget)
    const get = (field: string) => String(form.get(field) ?? '')
    const password = get('password')
    const confirm = get('confirm')
    const email = get('email').trim()
    if (create && get('name').trim().length < 2)
      return setError('Enter at least two characters for your name.')
    if (create || reset) {
      if (!/[a-z]/i.test(password) || !/\d/.test(password))
        return setError('Include a letter and a number in your password.')
      if (password !== confirm) return setError('The two passwords don’t match.')
    }
    setBusy(true)
    setError('')
    try {
      if (forgot || reset) {
        const base = import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '') || ''
        const result = await fetch(base + '/api/v1/auth/' + mode, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(
            forgot
              ? { email }
              : {
                  token: resetToken || get('token').trim(),
                  new_password: password,
                  confirm_new_password: confirm,
                },
          ),
        })
        if (!result.ok) {
          setError(
            reset && result.status < 500
              ? 'Check your reset token or request a new one.'
              : 'Could not process your request. Try again shortly.',
          )
        } else setDone(true)
      } else {
        const result = create
          ? await signup(get('name').trim(), email, password, confirm)
          : await login(email, password)
        if (result.success) onSuccess()
        else setError(result.error || 'Couldn’t sign in. Please try again.')
      }
    } catch {
      setError('Could not reach the account service. Please try again.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal title={titles[mode]} onClose={onClose} busy={busy}>
      {expired && <Notice>Your session expired. Sign in again to continue.</Notice>}
      {done ? (
        <>
          <Notice ok>
            {reset
              ? 'Password updated. You can now sign in.'
              : 'Request received. If your account is eligible, use your reset link or token to continue.'}
          </Notice>
          {forgot && <Button onClick={() => onChange('reset-password')}>Enter reset token</Button>}
        </>
      ) : (
        <form className="stack" onSubmit={submit}>
          {create && (
            <label className="field">
              Full name
              <input name="name" required autoComplete="name" minLength={2} maxLength={100} />
            </label>
          )}
          {!reset && (
            <label className="field">
              Email address
              <input
                autoComplete="email"
                required
                name="email"
                type="email"
                placeholder="you@example.com"
              />
            </label>
          )}
          {reset && !resetToken && (
            <label className="field">
              Reset token
              <input required minLength={10} name="token" autoComplete="one-time-code" />
            </label>
          )}
          {!forgot && (
            <Password
              name="password"
              label={reset ? 'New password' : 'Password'}
              autoComplete={create || reset ? 'new-password' : 'current-password'}
              minLength={create || reset ? 8 : 1}
              maxLength={128}
            />
          )}
          {(create || reset) && (
            <div className="tight">
              <p className="muted">Use 8–128 characters with at least one letter and one number.</p>
              <Password
                name="confirm"
                label="Confirm password"
                autoComplete="new-password"
                minLength={8}
                maxLength={128}
              />
            </div>
          )}
          {mode === 'login' && (
            <button
              type="button"
              disabled={busy}
              className="link"
              onClick={() => onChange('forgot-password')}
            >
              Forgot password?
            </button>
          )}
          {error && <Notice>{error}</Notice>}
          <Button variant="primary" type="submit" busy={busy}>
            {busy ? 'Please wait…' : actions[mode]}
          </Button>
        </form>
      )}
      <div className="row muted">
        {mode === 'login' ? 'New to MockInterview.ai?' : 'Already have an account?'}
        <button
          className="link"
          disabled={busy}
          onClick={() => onChange(mode === 'login' ? 'signup' : 'login')}
        >
          {mode === 'login' ? 'Create account' : 'Sign in'}
        </button>
      </div>
    </Modal>
  )
}
