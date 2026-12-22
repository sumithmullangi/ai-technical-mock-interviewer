import {
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
  type InputHTMLAttributes,
} from 'react'
import { AlertCircle, CheckCircle2, Eye, EyeOff, LoaderCircle, Moon, Sun, X } from 'lucide-react'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'quiet' | 'danger'
  busy?: boolean
}

export function Button({
  variant = 'secondary',
  type = 'button',
  className = '',
  busy,
  disabled,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      type={type}
      className={`btn ${variant} ${className}`}
      aria-busy={busy}
      disabled={busy || disabled}
    >
      {busy && <LoaderCircle className="spin" aria-hidden />}
      {children}
    </button>
  )
}

export function Mark() {
  return (
    <svg
      className="mark"
      aria-hidden
      viewBox="0 0 34 34"
      fill="none"
      stroke="currentColor"
      strokeWidth="4"
      strokeLinecap="round"
    >
      <path d="M3 14v6m7-12v18m7-22v26m7-20v14m7-10v6" />
    </svg>
  )
}

export function Brand({ onClick }: { onClick: () => void }) {
  return (
    <button className="brand" onClick={onClick} aria-label="MockInterview.ai home">
      <Mark />
      MockInterview<span>.ai</span>
    </button>
  )
}

export function ThemeButton({ theme, onClick }: { theme?: string; onClick?: () => void }) {
  const label = theme === 'dark' ? 'Use light theme' : 'Use dark theme'
  return (
    <Button className="icon" variant="quiet" onClick={onClick} aria-label={label} title={label}>
      {theme === 'dark' ? <Sun /> : <Moon />}
    </Button>
  )
}

export function Notice({ children, ok = false }: { children: ReactNode; ok?: boolean }) {
  return (
    <div className={ok ? 'notice ok' : 'notice'} role={ok ? 'status' : 'alert'}>
      {ok ? <CheckCircle2 /> : <AlertCircle />}
      <div>{children}</div>
    </div>
  )
}

export function Modal({
  title,
  onClose,
  children,
  wide = false,
  busy = false,
}: {
  title: string
  onClose: () => void
  children: ReactNode
  wide?: boolean
  busy?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      className={wide ? 'sheet wide' : 'sheet'}
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) onClose()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose()
      }}
    >
      <div className="sheet-inner stack">
        <div className="split">
          <h2 id={id}>{title}</h2>
          <Button variant="quiet" className="icon" aria-label="Close" disabled={busy} onClick={onClose}>
            <X />
          </Button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

export function Password({ label, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  const [visible, setVisible] = useState(false)
  const id = useId()
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="password">
        <input id={id} {...props} type={visible ? 'text' : 'password'} required />
        <Button
          className="icon"
          variant="quiet"
          aria-label={(visible ? 'Hide ' : 'Show ') + label.toLowerCase()}
          onClick={() => setVisible(!visible)}
        >
          {visible ? <EyeOff /> : <Eye />}
        </Button>
      </div>
    </div>
  )
}

export function Loading({ label = 'Loading' }: { label?: string }) {
  return (
    <div role="status" className="skeleton">
      <span className="sr-only">{label}</span>
    </div>
  )
}

export function Meter({ value, max = 100, label }: { value: number; max?: number; label: string }) {
  return (
    <div
      className="meter"
      role="meter"
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={max}
    >
      <span style={{ width: Math.min(100, Math.max(0, (value / max) * 100)) + '%' }} />
    </div>
  )
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty stack">
      <h3>{title}</h3>
      {children}
    </div>
  )
}
