import { useState, useRef, useEffect, useId } from 'react'
import { Menu, X, ArrowUpRight, RefreshCw } from 'lucide-react'
import { motionAllowed } from '../utils/motion'
import { useAuth } from '../context/useAuth'
import type { HealthStatus } from '../types'
import { Brand, Button, ThemeButton } from './UI'

export type NavTab =
  | 'landing'
  | 'dashboard'
  | 'console'
  | 'challenges'
  | 'workflow'
  | 'rubric'
  | 'sample-report'
  | 'architecture'
  | 'all'
  | 'settings'
  | 'profile'
export type ThemeMode = 'light' | 'dark'
interface NavbarProps {
  health: HealthStatus
  activeTab: NavTab
  onSelectTab: (tab: NavTab) => void
  onOpenSetup: () => void
  onRefreshHealth: () => void
  theme: ThemeMode
  onToggleTheme: () => void
  onOpenAuth: (mode: 'login' | 'signup') => void
  onOpenHistory: () => void
}

export function Navbar({
  health,
  activeTab,
  onSelectTab,
  onOpenSetup,
  onRefreshHealth,
  theme,
  onToggleTheme,
  onOpenAuth,
  onOpenHistory,
}: NavbarProps) {
  const { user, logout } = useAuth()
  const [phase, setPhase] = useState<'open' | 'closing' | 'closed'>('closed')
  const open = phase === 'open'
  const menu = useRef<HTMLDivElement>(null)
  const menuId = useId()
  const nav = useRef<HTMLElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  function setOpen(next: boolean) {
    if (!next && menu.current?.contains(document.activeElement)) trigger.current?.focus({preventScroll:true})
    const animate = !next && motionAllowed()
    setPhase(previous => next ? 'open' : animate && previous === 'open' ? 'closing' : 'closed')
  }
  useEffect(() => {
    if (phase !== 'closing') return
    let cancelled = false
    const animations = menu.current?.getAnimations?.() ?? []
    void Promise.allSettled(animations.map((animation) => animation.finished)).then(() => {
      if (!cancelled) setPhase('closed')
    })
    return () => { cancelled = true }
  }, [phase])
  useEffect(() => {
    if (!open) return
    function outside(e: Event) {
      if (!nav.current?.contains(e.target as Node)) setOpen(false)
    }
    function close(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpen(false)
        trigger.current?.focus()
      }
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
      document.removeEventListener('keydown', close)
    }
  }, [open])
  function go(tab: NavTab) {
    setOpen(false)
    onSelectTab(tab)
  }
  const landing = activeTab === 'landing'
  const links: [NavTab, string][] = landing
    ? [
      ['workflow', 'How it works'],
      ['challenges', 'Challenges'],
      ['rubric', 'Scoring'],
    ]
    : [
      ['dashboard', 'Dashboard'],
      ['console', 'Practice'],
      ['challenges', 'Challenges'],
      ['rubric', 'Scoring'],
    ]
  return (
    <header className="top">
      <nav className="frame split" aria-label="Main" ref={nav}>
        <Brand onClick={() => go('landing')} />
        <div className="navlinks row">
          {links.map(([tab, label]) => (
            <button key={tab} aria-current={activeTab === tab ? 'page' : undefined} onClick={() => go(tab)}>
              {label}
            </button>
          ))}
        </div>
        <div className="row top-actions">
          <ThemeButton theme={theme} onClick={onToggleTheme} />
          {!user && (
            <Button
              className="signin"
              variant="quiet"
              onClick={() => {
                setOpen(false)
                onOpenAuth('login')
              }}
            >
              Sign in
            </Button>
          )}
          {activeTab === 'dashboard' && user ? (
            <Button onClick={onOpenHistory}>History</Button>
          ) : landing && user ? (
            <Button variant="primary" onClick={() => go('dashboard')}>
              Dashboard
            </Button>
          ) : (
            <Button
              variant="primary"
              onClick={() => {
                setOpen(false)
                onOpenSetup()
              }}
            >
              {landing ? 'Get started' : 'New interview'}
              <ArrowUpRight />
            </Button>
          )}
          <button
            className={user ? 'avatar' : 'mobile-toggle'}
            ref={trigger}
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            aria-controls={open ? menuId : undefined}
            onClick={() => setOpen(!open)}
          >
            {open ? <X /> : user ? user.full_name.slice(0, 1).toUpperCase() : <Menu />}
          </button>
        </div>
        {phase !== 'closed' && (
          <div ref={menu} id={menuId} className="nav-pop panel" inert={!open} data-open={open}>
            {user && <strong>{user.full_name}</strong>}
            <button aria-current={landing ? 'page' : undefined} onClick={() => go('landing')}>Home</button>
            <button onClick={() => { setOpen(false); onOpenSetup() }}>New interview</button>
            {links.map(([tab, label]) => (
              <button key={tab} aria-current={activeTab === tab ? 'page' : undefined} onClick={() => go(tab)}>
                {label}
              </button>
            ))}
            {landing && (
              <>
                <button onClick={() => go('dashboard')}>Dashboard</button>
              </>
            )}
            {user ? (
              <>
                <button
                  onClick={() => {
                    setOpen(false)
                    onOpenHistory()
                  }}
                >
                  Interview history
                </button>
                <button aria-current={activeTab === 'profile' ? 'page' : undefined} onClick={() => go('profile')}>Profile</button>
                <button
                  onClick={() => {
                    void logout()
                    go('landing')
                  }}
                >
                  Sign out
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => {
                    setOpen(false)
                    onOpenAuth('login')
                  }}
                >
                  Sign in
                </button>
                <button
                  onClick={() => {
                    setOpen(false)
                    onOpenAuth('signup')
                  }}
                >
                  Create account
                </button>
              </>
            )}
            <button aria-current={activeTab === 'settings' ? 'page' : undefined} onClick={() => go('settings')}>Settings</button>
            <button onClick={onRefreshHealth} className="row">
              <RefreshCw />{' '}
              {health.status === 'ok'
                ? 'Service connected'
                : health.status === 'loading'
                  ? 'Checking service'
                  : 'Retry connection'}
            </button>
          </div>
        )}
      </nav>
    </header>
  )
}
