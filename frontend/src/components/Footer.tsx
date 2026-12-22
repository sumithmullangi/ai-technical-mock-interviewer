const year = new Date().getFullYear()
import { Brand } from './UI'
import type { NavTab } from './Navbar'

export function Footer({
  onOpenSetup,
  onReplayIntro,
  onSelectTab,
}: {
  onOpenSetup: () => void
  onReplayIntro: () => void
  onSelectTab: (tab: NavTab) => void
}) {
  return (
    <footer>
      <div className="frame stack">
        <div className="split">
          <Brand onClick={() => onSelectTab('landing')} />
          <div className="row">
            <button onClick={onOpenSetup}>Practice</button>
            <button onClick={() => onSelectTab('challenges')}>Challenges</button>
            <button onClick={() => onSelectTab('sample-report')}>Report guide</button>
            <button onClick={() => onSelectTab('architecture')}>How it’s built</button>
            <button onClick={() => onSelectTab('settings')}>Settings</button>
          </div>
        </div>
        <div className="split muted">
          <span>© {year} MockInterview.ai</span>
          <div className="row">
            <button onClick={onReplayIntro}>Replay intro</button>
            <a href="https://github.com/sumithmullangi/ai-technical-mock-interviewer">GitHub</a>
            <a href={(import.meta.env.VITE_API_BASE_URL || '') + '/api/health'}>API health</a>
            <a href={(import.meta.env.VITE_API_BASE_URL || '') + '/docs'}>API docs</a>
          </div>
        </div>
      </div>
    </footer>
  )
}
