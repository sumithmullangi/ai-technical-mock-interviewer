import { useState, type FormEvent } from 'react'
import { useAuth } from '../context/useAuth'
import { defaults, guestPreferencesKey, languages, levels, roles } from '../utils/interviews'
import type { UserPreferences } from '../types/auth'
import { Button, Notice, Password } from './UI'
import type { ThemeMode } from './Navbar'

type Result = { ok: boolean; text: string }

export function SettingsView({
  theme,
  onToggleTheme,
  onLogin,
}: {
  theme: ThemeMode
  onToggleTheme: () => void
  onLogin: () => void
}) {
  const { user, updateProfile, changePassword } = useAuth()
  const { config, autoplay } = defaults(user)
  const [saving, setSaving] = useState(false)
  const [changing, setChanging] = useState(false)
  const [saved, setSaved] = useState<Result>()
  const [changed, setChanged] = useState<Result>()
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const prefs: UserPreferences = { theme }
    const data = new FormData(e.currentTarget)
    prefs.default_mode = data.get('mode') === 'voice' ? 'voice' : 'text'
    prefs.preferred_role = String(data.get('role')).trim()
    prefs.question_count = Number(data.get('count'))
    prefs.auto_play_voice = data.has('autoplay')
    prefs.preferred_language = languages.find((l) => l === data.get('language'))
    prefs.difficulty = levels.find((l) => l === data.get('level'))
    if ((prefs.preferred_role || '').length < 2)
      return setSaved({ ok: false, text: 'Enter a role of at least two characters.' })
    setSaving(true)
    if (user) {
      const result = await updateProfile({ preferences: prefs })
      setSaved({
        ok: result.success,
        text: result.success ? 'Preferences saved.' : result.error || 'Could not save preferences.',
      })
    } else {
      try {
        localStorage.setItem(guestPreferencesKey, JSON.stringify(prefs))
        setSaved({ ok: true, text: 'Saved in this browser.' })
      } catch {
        setSaved({ ok: false, text: 'Browser storage is unavailable.' })
      }
    }
    setSaving(false)
  }
  async function password(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const data = new FormData(form)
    const next = String(data.get('new'))
    if (next !== data.get('confirm'))
      return setChanged({ ok: false, text: 'The new passwords don’t match.' })
    if (!/[a-z]/i.test(next) || !/\d/.test(next))
      return setChanged({ ok: false, text: 'Include a letter and a number.' })
    setChanging(true)
    const result = await changePassword({
      current_password: String(data.get('current')),
      new_password: next,
      confirm_password: next,
    })
    if (result.success) form.reset()
    setChanged({
      ok: result.success,
      text: result.success ? 'Password changed.' : result.error || 'Could not change your password.',
    })
    setChanging(false)
  }
  return (
    <div className="page stack settings-page">
      <header className="account-heading"><p className="eyebrow">YOUR WORKSPACE</p><h1>Settings</h1><p className="muted">Manage your account, appearance and interview defaults.</p></header>
      <div className="cols settings-grid">
        <form onSubmit={save} className="panel stack">
          <h2>Interview defaults</h2>
          <label className="field">
            Target role
            <input
              name="role"
              list="defaults"
              defaultValue={config.role}
              required
              minLength={2}
              maxLength={100}
            />
          </label>
          <datalist id="defaults">
            {roles.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </datalist>
          <div className="cols">
            <label className="field">
              Language
              <select name="language" defaultValue={config.primaryLanguage}>
                {languages.map((l) => (
                  <option key={l}>{l}</option>
                ))}
              </select>
            </label>
            <label className="field">
              Seniority
              <select name="level" defaultValue={config.difficulty}>
                {levels.map((l) => (
                  <option key={l}>{l}</option>
                ))}
              </select>
            </label>
            <label className="field">
              Questions
              <input
                name="count"
                type="number"
                min="3"
                max="10"
                defaultValue={config.questionCount}
                required
              />
            </label>
            <label className="field">
              Mode
              <select name="mode" defaultValue={config.mode}>
                <option value="text">Text</option>
                <option value="voice">Voice</option>
              </select>
            </label>
          </div>
          <label className="row">
            <input type="checkbox" name="autoplay" defaultChecked={autoplay} />
            Read prompts aloud in voice mode
          </label>
          {saved && <Notice ok={saved.ok}>{saved.text}</Notice>}
          <Button type="submit" busy={saving} variant="primary">
            Save preferences
          </Button>
        </form>
        <div className="stack">
          {user && <section className="panel stack settings-account"><div><span className="eyebrow">Account</span><h2>Account details</h2></div><div className="profile-details"><p><span>Name</span><strong>{user.full_name}</strong></p><p><span>Email</span><strong>{user.email}</strong></p></div><p className="muted">Update your name and professional details from Profile.</p></section>}
          <section className="panel stack">
            <h2>Appearance</h2>
            <div className="row">
              {(['dark', 'light'] as const).map((t) => (
                <Button
                  key={t}
                  aria-pressed={theme === t}
                  variant={theme === t ? 'primary' : 'secondary'}
                  onClick={() => {
                    if (t !== theme) onToggleTheme()
                  }}
                >
                  {t === 'dark' ? 'Obsidian' : 'Ivory'}
                </Button>
              ))}
            </div>
          </section>
          <form className="panel stack" onSubmit={password}>
            <h2>Account security</h2>
            {user ? (
              <>
                <Password label="Current password" name="current" autoComplete="current-password" />
                <Password
                  label="New password"
                  name="new"
                  minLength={8}
                  maxLength={128}
                  autoComplete="new-password"
                />
                <p className="muted">Use 8–128 characters, including a letter and a number.</p>
                <Password
                  label="Confirm new password"
                  name="confirm"
                  minLength={8}
                  maxLength={128}
                  autoComplete="new-password"
                />
                {changed && <Notice ok={changed.ok}>{changed.text}</Notice>}
                <Button busy={changing} type="submit">
                  Change password
                </Button>
              </>
            ) : (
              <Button onClick={onLogin}>Sign in to manage your password</Button>
            )}
          </form>
        </div>
      </div>
    </div>
  )
}
