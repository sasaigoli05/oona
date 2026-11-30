import { type ReactNode, useEffect, useState } from 'react'

export function Card({ title, sub, action, foot, children, className = 'card' }: {
  title?: string; sub?: string; action?: ReactNode; foot?: ReactNode
  children: ReactNode; className?: string
}) {
  return (
    <section className={className}>
      {(title || action) && (
        <div className="card-head">
          <div>
            {title && <div className="ch-t">{title}</div>}
            {sub && <div className="ch-s">{sub}</div>}
          </div>
          {action && <div className="ch-a">{action}</div>}
        </div>
      )}
      <div className="card-pad" style={{ paddingTop: title ? 14 : 18 }}>{children}</div>
      {foot && <div className="card-foot">{foot}</div>}
    </section>
  )
}

export function Kpi({ label, value, small, detail, tone }: {
  label: string; value: ReactNode; small?: string; detail?: string
  tone?: 'good' | 'warn' | 'bad'
}) {
  const color = tone === 'warn' ? 'var(--warn)' : tone === 'bad' ? 'var(--serious)'
    : tone === 'good' ? 'var(--good)' : undefined
  return (
    <div className="kpi-c">
      <div className="kpi-l">{label}</div>
      <div className="kpi-v" style={color ? { color } : undefined}>
        {value}{small && <small> {small}</small>}
      </div>
      {detail && <div className="kpi-d trend-flat">{detail}</div>}
    </div>
  )
}

export function Pip({ tone, children }: { tone: 'good' | 'warn' | 'bad' | 'idle' | 'intel'; children: ReactNode }) {
  return <span className={`pip pip-${tone}`}>{children}</span>
}

export function Chip({ tone = '', children }: { tone?: string; children: ReactNode }) {
  return <span className={`chip ${tone}`}>{children}</span>
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <div className="hint">{hint}</div>}
    </label>
  )
}

export function Modal({ title, sub, onClose, children, foot }: {
  title: string; sub?: string; onClose: () => void; children: ReactNode; foot?: ReactNode
}) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [onClose])
  return (
    <div className="modal-bg" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <div>
            <div className="ch-t" style={{ fontSize: 15 }}>{title}</div>
            {sub && <div className="ch-s">{sub}</div>}
          </div>
          <button className="btn btn-sm btn-ghost mla" onClick={onClose}>Close</button>
        </div>
        <div className="modal-body">{children}</div>
        {foot && <div className="modal-foot">{foot}</div>}
      </div>
    </div>
  )
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      <h3>{title}</h3>
      {children && <p style={{ maxWidth: '52ch', margin: '0 auto 14px' }}>{children}</p>}
      {action}
    </div>
  )
}

export function ErrorNote({ error }: { error: unknown }) {
  if (!error) return null
  const msg = error instanceof Error ? error.message : String(error)
  return (
    <div className="ev ev-qual" style={{ marginBottom: 14, borderLeftColor: 'var(--serious)' }}>
      <div className="ev-label" style={{ color: 'var(--serious)' }}>Something went wrong</div>
      {msg}
    </div>
  )
}

export function Loading({ what = 'data' }: { what?: string }) {
  return <div className="empty"><p>Loading {what}…</p></div>
}

/** Minimal data loader: keeps modules free of repeated fetch boilerplate. */
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<unknown>(null)
  const [loading, setLoading] = useState(true)
  const [nonce, setNonce] = useState(0)

  useEffect(() => {
    let live = true
    setLoading(true); setError(null)
    fn().then(
      (d) => { if (live) { setData(d); setLoading(false) } },
      (e) => { if (live) { setError(e); setLoading(false) } },
    )
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, nonce])

  return { data, error, loading, reload: () => setNonce((n) => n + 1) }
}

/**
 * Bumps whenever something writes data — a questionnaire sent from the field
 * app, a queue flushed. Screens put it in their dependency list so an open
 * dashboard reflects a submission made beside it, rather than going stale
 * until the page is reloaded.
 */
export function useDataVersion() {
  const [v, setV] = useState(0)
  useEffect(() => {
    const bump = () => setV((n) => n + 1)
    window.addEventListener('oona:data', bump)
    return () => window.removeEventListener('oona:data', bump)
  }, [])
  return v
}

export function Bar({ pct, color = 'var(--primary)' }: { pct: number; color?: string }) {
  return (
    <div className="bar">
      <span style={{ width: `${Math.max(0, Math.min(100, pct))}%`, background: color }} />
    </div>
  )
}

export const fmtMoney = (n: number, currency = 'USD') =>
  new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 0 }).format(n)

export const fmtDate = (s?: string | null) =>
  s ? new Date(s).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—'
