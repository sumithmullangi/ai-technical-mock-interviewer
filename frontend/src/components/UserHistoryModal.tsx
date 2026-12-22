import { ArrowUpRight, RefreshCw } from 'lucide-react'
import { Button, Empty, Loading, Modal, Notice } from './UI'
import { useHistory } from '../utils/useHistory'
import type { UserInterviewHistoryItem as Entry } from '../types/auth'

export function HistoryList({ items, open }: { items: Entry[]; open: (id: string) => void }) {
  return (
    <div>
      {items.map((item) => {
        const date = item.created_at ?? item.createdAt
        const label =
          item.status === 'completed' ? 'View report' : item.status === 'configured' ? 'Start' : 'Resume'
        return (
          <button key={item.session_id} className="history-item" onClick={() => open(item.session_id)}>
            <div>
              <strong>{item.config.role}</strong>
              <p className="muted">
                {date && new Date(date).toLocaleDateString()} · {item.config.difficulty} ·{' '}
                {item.config.primary_language ?? item.config.primaryLanguage} ·{' '}
                {item.status.replace('_', ' ')}
              </p>
            </div>
            <span className="row">
              {item.score != null && <strong>{item.score}/100</strong>}
              <span className="link">
                {label} <ArrowUpRight />
              </span>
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
