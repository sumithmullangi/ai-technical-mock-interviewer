import { ArrowUpRight, RefreshCw } from 'lucide-react'
import { Button, Empty, Loading, Modal, Notice } from './UI'
import { interviewDate } from '../utils/analytics'
import { useHistory } from '../utils/useHistory'
import type { UserInterviewHistoryItem as Entry } from '../types/auth'

export function HistoryList({ items, open }: { items: Entry[]; open: (id: string) => void }) {
  return (
    <div className="history-list">
      {items.map((item) => {
        const date = interviewDate(item)
        const complete = item.status === 'completed'
        const setup = item.status === 'configured'
        const label = complete ? 'View report' : setup ? 'Start' : 'Resume'
        const score =
          complete && typeof item.score === 'number' && item.score >= 0 && item.score <= 100
            ? item.score
            : null
        return (
          <button key={item.session_id} className="history-item" onClick={() => open(item.session_id)}>
            <span className="history-role">
              <strong>{item.config.role}</strong>
              <span>
                {[item.config.difficulty, item.config.primary_language ?? item.config.primaryLanguage]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </span>
            <span className="history-date" title="Session created">
              {date?.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) ??
                'Date unavailable'}
            </span>
            <span className={'history-status ' + item.status}>
              <span className="dot" />
              {complete ? 'Completed' : setup ? 'Configured' : 'In progress'}
            </span>
            <span className="history-score">
              {score !== null ? (
                <>
                  {score}
                  <small>/100</small>
                </>
              ) : complete ? (
                'Unscored'
              ) : (
                '—'
              )}
            </span>
            <span className="history-action">
              {label} <ArrowUpRight />
            </span>
          </button>
        )
      })}
    </div>
  )
}

export function UserHistoryModal({
  onClose,
  onResumeSession,
}: {
  onClose: () => void
  onResumeSession: (id: string) => void
}) {
  const { items, error, loading, retry } = useHistory()
  return (
    <Modal title="Interview history" wide onClose={onClose}>
      <div className="split">
        <span className="muted">Most recent first</span>
        <Button onClick={retry} disabled={loading}>
          <RefreshCw />
          Refresh
        </Button>
      </div>
      {loading ? (
        <Loading />
      ) : error ? (
        <Notice>{error}</Notice>
      ) : items.length ? (
        <HistoryList
          items={items}
          open={(id) => {
            onClose()
            onResumeSession(id)
          }}
        />
      ) : (
        <Empty title="No interviews yet">
          <p>Start an interview to build your history.</p>
        </Empty>
      )}
    </Modal>
  )
}
