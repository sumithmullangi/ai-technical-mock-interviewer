import { useState, type FormEvent } from 'react'
import { useAuth } from '../context/useAuth'
import { useHistory } from '../utils/useHistory'
import { summarize, interviewDate } from '../utils/analytics'
import { roles } from '../utils/interviews'
import { Button, Loading, Notice } from './UI'
import type { NavTab } from './Navbar'
export function ProfileView({ onNavigateTab, onOpenAuth, onHistory }: { onNavigateTab: (t: NavTab) => void; onOpenAuth: (mode: 'login' | 'signup') => void; onHistory: () => void }) {
  const { user, updateProfile, isLoading } = useAuth()
  const { items, error, loading, retry } = useHistory()
  const { complete, scored, average } = summarize(items)
  const best = scored.length ? Math.max(...scored.map((item) => item.score)) : null
  const recent = items.map(interviewDate).filter((date): date is Date => date !== null).sort((a, b) => b.getTime() - a.getTime())[0]
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<{ ok: boolean; text: string }>()
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const values = new FormData(e.currentTarget)
    const name = String(values.get('name') || '').trim()
    if (name.length < 2) { setStatus({ ok: false, text: 'Enter a name of at least two characters.' }); return }
    setBusy(true)
    try {
      const result = await updateProfile({ full_name: name, target_role: String(values.get('role') || '').trim(), experience_level: String(values.get('level') || '') })
      setStatus({ ok: result.success, text: result.success ? 'Profile saved.' : result.error || 'Could not save your profile.' })
    } catch { setStatus({ ok: false, text: 'Could not save your profile. Please try again.' }) } finally { setBusy(false) }
  }
  return (
    <div className="page stack profile-page">
      <header className="account-heading"><span className="eyebrow">Your account</span><h1>Profile</h1><p>Keep your candidate details and interview progress in one place.</p></header>
      {isLoading && <Loading />}
      {!isLoading && !user && <section className="panel stack"><p>Sign in to view and edit your profile.</p><Button onClick={() => onOpenAuth('login')}>Sign in</Button></section>}
      {!isLoading && user && (
        <div className="profile-content">
          <section className="panel profile-hero">
            <div className="profile-avatar" aria-hidden="true">{user.full_name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</div>
            <div className="profile-identity"><span className="eyebrow">Candidate profile</span><h2>{user.full_name}</h2><p>{user.email}</p><p className="muted">Joined {new Date(user.created_at).toLocaleDateString()} · {user.is_verified ? 'Verified' : 'Email unverified'}</p></div>
            <button type="button" className="link" onClick={() => onNavigateTab('settings')}>Account settings</button>
          </section>
          <div className="profile-grid">
            <section className="panel stack profile-activity">
              <div><span className="eyebrow">Your progress</span><h2>Interview activity</h2><p className="muted">A view of your practice so far.</p></div>
              {loading ? <Loading /> : error ? <Notice>{error} <button type="button" className="link" onClick={retry}>Retry</button></Notice> : (
                <div className="profile-stats">
                  <div><span>Completed</span><strong>{complete.length}</strong></div>
                  <div><span>Average score</span><strong>{average === null ? '—' : `${average}/100`}</strong></div>
                  <div><span>Best score</span><strong>{best === null ? '—' : `${best}/100`}</strong></div>
                  <div><span>Most recent</span><strong>{recent ? recent.toLocaleDateString() : '—'}</strong></div>
                </div>
              )}
              <Button onClick={onHistory}>View interview history</Button>
              <div className="profile-details"><h3>Professional details</h3><p><span>Target role</span><strong>{user.target_role || 'Not set'}</strong></p><p><span>Seniority</span><strong>{user.experience_level || 'Not set'}</strong></p><p><span>Preferred language</span><strong>{user.preferences?.preferred_language || 'Not set'}</strong></p></div>
            </section><form className="panel stack profile-form" onSubmit={save}>
              <div><span className="eyebrow">Candidate details</span><h2>Edit profile</h2><p className="muted">Update the details used on your profile.</p></div>
              <label className="field">Full name<input name="name" autoComplete="name" defaultValue={user.full_name} required minLength={2} maxLength={100} /></label>
              <label className="field">Target role<input name="role" list="profile-roles" defaultValue={user.target_role || ''} maxLength={100} /></label>
              <datalist id="profile-roles">{roles.map((role) => <option key={role}>{role}</option>)}</datalist>
              <label className="field">Seniority<select name="level" defaultValue={user.experience_level || ''}><option value="">Not set</option>{['Junior', 'Mid-Level', 'Senior', 'Staff'].map((level) => <option key={level}>{level}</option>)}</select></label>
              {status && <Notice ok={status.ok}>{status.text}</Notice>}
              <Button busy={busy} type="submit" variant="primary">Save profile</Button>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}