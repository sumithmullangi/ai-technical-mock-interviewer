import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { AuthProvider } from './context/AuthContext'
import { useAuth } from './context/useAuth'
import { motionAllowed, revealPage } from './utils/motion'
import { apiFetch } from './utils/api'
import { loadSession, problem } from './utils/interviews'
import type { ConfiguredSession, HealthStatus, StartedSessionData } from './types'
import { Navbar, type NavTab, type ThemeMode } from './components/Navbar'
import { LandingPage } from './components/LandingPage'
import { FeatureGrid } from './components/FeatureGrid'
import { Footer } from './components/Footer'
import { AuthModal, type AuthMode } from './components/AuthModal'
import { UserHistoryModal } from './components/UserHistoryModal'
import { InterviewConsole } from './components/InterviewConsole'
import { AnimatedTitleIntro } from './components/AnimatedTitleIntro'
import { Button, Loading, Notice } from './components/UI'

const Dashboard = lazy(() => import('./components/Dashboard').then((m) => ({ default: m.Dashboard })))
const ChallengesView = lazy(() =>
  import('./components/ChallengesView').then((m) => ({ default: m.ChallengesView })),
)
const ProfileView = lazy(() => import('./components/ProfileView').then((m) => ({ default: m.ProfileView })))
const SettingsView = lazy(() =>
  import('./components/SettingsView').then((m) => ({ default: m.SettingsView })),
)
const ActiveInterviewView = lazy(() =>
  import('./components/ActiveInterviewView').then((m) => ({ default: m.ActiveInterviewView })),
)

const paths: Record<NavTab, string> = {
  landing: '/',
  console: '/practice',
  dashboard: '/dashboard',
  challenges: '/challenges',
  workflow: '/workflow',
  rubric: '/rubric',
  'sample-report': '/sample-report',
  architecture: '/architecture',
  all: '/all',
  settings: '/settings',
  profile: '/profile',
}
const aliases: Record<string, NavTab> = {
  '/studio': 'console',
  '/setup': 'console',
  '/my-interviews': 'dashboard',
  '/account': 'profile',
  '/preferences': 'settings',
}
const authRoutes: AuthMode[] = ['login', 'signup', 'forgot-password', 'reset-password']
function readRoute() {
  const { pathname, hash, search } = window.location
  const params = new URLSearchParams(search)
  const auth = authRoutes.find((mode) => pathname === '/' + mode)
  const historyOpen = pathname === '/history'
  const tab =
    (Object.keys(paths) as NavTab[]).find((t) => hash === '#' + t) ??
    (Object.keys(paths) as NavTab[]).find((t) => paths[t] === pathname) ??
    aliases[pathname] ??
    (auth || historyOpen ? (window.history.state?.from as NavTab) : undefined) ??
    'landing'
  return {
    tab,
    auth,
    historyOpen,
    token: params.get('token') || '',
    id: params.get('sessionId') || params.get('session_id'),
  }
}

function AppContent() {
  const { user, isLoading } = useAuth()
  const [route, setRoute] = useState(readRoute)
  const { tab, auth, historyOpen, id } = route
  const [theme, setTheme] = useState<ThemeMode>(() =>
    document.documentElement.classList.contains('light') ? 'light' : 'dark',
  )
  const [setup, setSetup] = useState<ConfiguredSession>()
  const [session, setSession] = useState<StartedSessionData>()
  const [resumeError, setResumeError] = useState('')
  const [expired, setExpired] = useState<AuthMode>()
  const [intro, setIntro] = useState(false)
  const [health, setHealth] = useState<HealthStatus>({ status: 'loading' })
  const account = user?.id
  const previousAccount = useRef(account)
  useLayoutEffect(() => {
    const root = document.documentElement
    const animate = root.classList.contains('light') !== (theme === 'light') && motionAllowed()
    if (animate) root.dataset.themeShift = ''
    root.classList.toggle('light', theme === 'light')
    root.classList.toggle('dark', theme === 'dark')
    root.style.colorScheme = theme
    try {
      localStorage.setItem('theme', theme)
    } catch {
      /* theme remains active */
    }
    if (!animate) return
    const clear = () => {
      delete root.dataset.themeShift
    }
    const timer = window.setTimeout(clear, 250)
    return () => {
      window.clearTimeout(timer)
      clear()
    }
  }, [theme])
  const toggle = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))
  const healthCheck = useCallback(async () => {
    try {
      const res = await apiFetch(
        (import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '') || '') + '/api/health',
      )
      setHealth({ status: res.ok && (await res.json()).status === 'ok' ? 'ok' : 'error' })
    } catch {
      setHealth({ status: 'error' })
    }
  }, [])
  function routeTo(path: string, replace = false, animate = false) {
    window.history[replace ? 'replaceState' : 'pushState']({ from: tab }, '', path)
    const nextRoute = readRoute()
    if (animate) revealPage(() => setRoute(nextRoute))
    else setRoute(nextRoute)
    setResumeError('')
  }
  function go(next: NavTab) {
    setSession(undefined)
    const replace = !!id || !!auth || historyOpen
    routeTo(paths[next], replace, !replace && !expired && tab !== next)
    window.scrollTo(0, 0)
  }
  function openAuth(mode: AuthMode) {
    if (expired) {
      setExpired(mode)
      return
    }
    routeTo('/' + mode, !!auth || historyOpen)
  }
  function closeOverlay() {
    if (expired) setExpired(undefined)
    if (auth || historyOpen) routeTo(paths[tab], true)
  }
  function resume(sid: string, data?: StartedSessionData) {
    setSetup(undefined)
    setSession(data)
    routeTo('/practice?sessionId=' + encodeURIComponent(sid), !!id || historyOpen)
    window.scrollTo(0, 0)
  }
  function start(data: StartedSessionData) {
    resume(data.session_id || data.sessionId!, data)
  }
  function history() {
    routeTo('/history')
  }
  const practice = () => go('console')

  useEffect(() => {
    function sync() {
      setRoute(readRoute())
      setSession(undefined)
      setResumeError('')
    }
    function expire() {
      setExpired('login')
    }
    window.addEventListener('popstate', sync)
    window.addEventListener('auth:expired', expire)
    window.addEventListener('online', healthCheck)
    const check = window.setTimeout(healthCheck, 0)
    return () => {
      window.clearTimeout(check)
      window.removeEventListener('popstate', sync)
      window.removeEventListener('auth:expired', expire)
      window.removeEventListener('online', healthCheck)
    }
  }, [healthCheck])

  useEffect(() => {
    if (isLoading || previousAccount.current === account) return
    previousAccount.current = account
    setSetup(undefined)
  }, [isLoading, account])

  useEffect(() => {
    if (!id || session || isLoading) return
    const controller = new AbortController()
    const { signal } = controller
    loadSession(id, signal)
      .then((data) => {
        if (signal.aborted) return
        if (data.status === 'configured' && data.config) {
          setSetup({ ...data, config: data.config })
          window.history.replaceState(null, '', paths.console)
          setRoute(readRoute())
        } else setSession(data)
      })
      .catch((e) => {
        if (!signal.aborted) setResumeError(problem(e))
      })
    return () => controller.abort()
  }, [id, session, isLoading, account, route])

  const showAuth = auth || expired || (historyOpen && !user && !isLoading ? 'login' : undefined)
  const common = { theme, onToggleTheme: toggle }
  const home = !id && tab === 'landing'
  return (
    <div className="min-h-screen flex flex-col">
      <button className="skip" onClick={() => document.getElementById('main')?.focus()}>
        Skip to content
      </button>
      {intro && <AnimatedTitleIntro onComplete={() => setIntro(false)} />}
      {!id && (
        <Navbar
          {...common}
          activeTab={tab}
          health={health}
          onRefreshHealth={healthCheck}
          onSelectTab={go}
          onOpenSetup={practice}
          onOpenAuth={openAuth}
          onOpenHistory={history}
        />
      )}
      <main id="main" tabIndex={-1} className="flex-1">
        <Suspense
          fallback={
            <div className="page">
              <Loading />
            </div>
          }
        >
          {session ? (
            <ActiveInterviewView
              key={session.session_id}
              session={session}
              {...common}
              onNavigateTab={go}
              onEndSession={() => go('dashboard')}
              onResumeSession={resume}
              onReload={() => resume(session.session_id)}
              blocked={!!showAuth}
            />
          ) : id ? (
            <div className="page stack">
              {resumeError ? (
                <>
                  <Notice>{resumeError}</Notice>
                  <div className="row">
                    <Button onClick={() => resume(id)}>Retry</Button>
                    <Button onClick={practice}>Back to practice</Button>
                  </div>
                </>
              ) : (
                <Loading label="Opening interview" />
              )}
            </div>
          ) : home ? (
            <LandingPage onStartPracticing={practice} onExploreChallenges={() => go('challenges')} />
          ) : isLoading ? (
            <div className="page">
              <Loading />
            </div>
          ) : tab === 'console' ? (
            <InterviewConsole
              key={account}
              onStart={start}
              onResume={resume}
              registered={setup}
              onSaved={setSetup}
            />
          ) : tab === 'dashboard' ? (
            <Dashboard
              onNewInterview={practice}
              onResumeSession={resume}
              onNavigateTab={go}
              onOpenAuth={openAuth}
              onHistory={history}
            />
          ) : tab === 'challenges' ? (
            <ChallengesView
              key={account}
              onStartSession={start}
              onConfigSaved={setSetup}
              onSwitchToStudio={practice}
            />
          ) : tab === 'profile' ? (
            <ProfileView key={account} onHistory={history} onOpenAuth={openAuth} onNavigateTab={go} />
          ) : tab === 'settings' ? (
            <SettingsView key={account} {...common} onLogin={() => openAuth('login')} />
          ) : (
            <FeatureGrid activeSection={tab} onSelectSection={go} onBackToConsole={practice} />
          )}
        </Suspense>
      </main>
      {!id && <Footer onOpenSetup={practice} onReplayIntro={() => setIntro(true)} onSelectTab={go} />}
      {showAuth && (
        <AuthModal
          key={showAuth}
          mode={showAuth}
          resetToken={route.token}
          onChange={openAuth}
          expired={!!expired}
          onClose={closeOverlay}
          onSuccess={() => {
            if (expired && id && !session) resume(id)
            closeOverlay()
          }}
        />
      )}
      {historyOpen && user && !showAuth && (
        <UserHistoryModal onClose={closeOverlay} onResumeSession={resume} />
      )}
    </div>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  )
}
