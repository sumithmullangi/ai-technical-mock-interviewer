import { useState, type FormEvent } from 'react'
import { useAuth } from '../context/useAuth'
import { useHistory } from '../utils/useHistory'
import { summarize } from '../utils/analytics'
import { roles } from '../utils/interviews'
import { Button, Loading, Notice } from './UI'
import type { NavTab } from './Navbar'

export function ProfileView({
  onNavigateTab,
  onOpenAuth,
  onHistory,
}: {
  onNavigateTab: (t: NavTab) => void
  onOpenAuth: (mode: 'login' | 'signup') => void
  onHistory: () => void
}) {
  const { user, updateProfile, isLoading } = useAuth()
  const { items, error, loading, retry } = useHistory()
  const { complete, average } = summarize(items)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<{ ok: boolean; text: string }>()
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const values = new FormData(e.currentTarget)
    setBusy(true)
    const result = await updateProfile({
      full_name: String(values.get('name')).trim(),
      target_role: String(values.get('role')).trim(),
      experience_level: String(values.get('level')),
    })
    setStatus({
      ok: result.success,
      text: result.success ? 'Profile saved.' : result.error || 'Could not save your profile.',
    })
    setBusy(false)
  }
  return (
    <div className="page stack">
      <h1>Profile</h1>
      {isLoading ? (
        <Loading />
      ) : !user ? (
        <div className="panel split">
          <p>Sign in to edit your profile.</p>
          <Button onClick={() => onOpenAuth('login')}>Sign in</Button>
        </div>
      ) : (
        <div className="cols">
          <div className="stack">
            <section className="panel tight">
              <span className="eyebrow">Account</span>
              <h2>{user.full_name}</h2>
              <p>{user.email}</p>
              <p className="muted">
                Joined {new Date(user.created_at).toLocaleDateString()} ·{' '}
                {user.is_verified ? 'Verified' : 'Email unverified'}
              </p>
              <button className="link" onClick={() => onNavigateTab('settings')}>
                Account settings
              </button>
            </section>
            <section className="panel stack">
              <h2>Your interviews</h2>
              {loading ? (
                <Loading />
              ) : error ? (
                <Notice>
                  {error}{' '}
                  <button className="link" onClick={retry}>
                    Retry
                  </button>
                </Notice>
              ) : (
                <p>
                  {complete.length} completed of {items.length} sessions ·{' '}
                  {average == null ? 'No scores yet' : average + '/100 average'}
                </p>
              )}
              <Button onClick={onHistory}>Interview history</Button>
            </section>
          </div>
          <form className="panel stack" onSubmit={save}>
            <h2>Edit profile</h2>
            <label className="field">
              Full name
              <input
                name="name"
                autoComplete="name"
                defaultValue={user.full_name}
                required
                minLength={2}
                maxLength={100}
              />
            </label>
            <label className="field">
              Target role
              <input name="role" list="roles" defaultValue={user.target_role || ''} maxLength={100} />
            </label>
            <datalist id="roles">
              {roles.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </datalist>
            <label className="field">
              Seniority
              <select name="level" defaultValue={user.experience_level || 'Mid-Level'}>
                {['Junior', 'Mid-Level', 'Senior', 'Staff'].map((l) => (
                  <option key={l}>{l}</option>
                ))}
              </select>
            </label>
            {status && <Notice ok={status.ok}>{status.text}</Notice>}
            <Button busy={busy} type="submit" variant="primary">
              Save profile
            </Button>
          </form>
        </div>
      )}
    </div>
  )
}
