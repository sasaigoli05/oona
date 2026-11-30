import { NavLink, Outlet } from 'react-router-dom'
import { useEffect, useState } from 'react'
import FieldApp from '@/modules/FieldApp'
import { useSession } from '@/lib/session'
import { queue } from '@/lib/offline'
import { DEMO_MODE } from '@/lib/api'
import { resetDemo } from '@/demo/localApi'

/** Navigation is grouped by what a research organisation actually does. */
const GROUPS: { label: string; items: { to: string; label: string; module?: string }[] }[] = [
  {
    label: 'Overview',
    items: [
      { to: '/', label: 'Dashboard' },
      { to: '/indicators', label: 'Indicators', module: 'analysis' },
      { to: '/analysis', label: 'Analysis & summaries', module: 'analysis' },
    ],
  },
  {
    label: 'Research',
    items: [
      { to: '/studies', label: 'Studies', module: 'studies' },
      { to: '/participants', label: 'Participants', module: 'participants' },
      { to: '/instruments', label: 'Questionnaires', module: 'instruments' },
      { to: '/collect', label: 'Data entry', module: 'collect' },
    ],
  },
  {
    label: 'Qualitative',
    items: [
      { to: '/interviews', label: 'Interviews & groups', module: 'interviews' },
      { to: '/photovoice', label: 'Photovoice', module: 'photovoice' },
    ],
  },
  {
    label: 'Laboratory',
    items: [
      { to: '/lab', label: 'Specimens & results', module: 'lab' },
      { to: '/inventory', label: 'Inventory', module: 'inventory' },
    ],
  },
  {
    label: 'Organisation',
    items: [{ to: '/organisation', label: 'Projects & funding', module: 'grants' }],
  },
]

export default function AppShell() {
  const { user, org, logout, moduleEnabled } = useSession()
  const [online, setOnline] = useState(navigator.onLine)
  const [queued, setQueued] = useState(queue.count())
  const [flushing, setFlushing] = useState(false)
  const [fieldOpen, setFieldOpen] = useState(false)

  useEffect(() => {
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    const q = (e: Event) => setQueued((e as CustomEvent).detail ?? queue.count())
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    window.addEventListener('oona:queue', q as EventListener)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
      window.removeEventListener('oona:queue', q as EventListener)
    }
  }, [])

  async function sync() {
    setFlushing(true)
    try { await queue.flush() } finally { setQueued(queue.count()); setFlushing(false) }
  }

  return (
    <div className={`app-shell${fieldOpen ? ' with-field' : ''}`}>
      <nav className="side">
        <div>
          <span className="wordmark" style={{ marginBottom: 14 }}>
            <img src={`${import.meta.env.BASE_URL}mark.png`} width={26} height={26} alt="" />
            <span className="stack">
              <span className="wordmark-text">oona</span>
              <span className="wordmark-sub">by AIMCorp</span>
            </span>
          </span>
          <div className="study-switch" style={{ marginTop: 12 }}>
            <span className="stack">
              <span className="sw-label">Organisation</span>
              <span className="sw-name">{org?.short_name || org?.name || '—'}</span>
            </span>
          </div>
        </div>

        <div style={{ flex: 1 }}>
          {GROUPS.map((g) => {
            const items = g.items.filter((i) => !i.module || moduleEnabled(i.module))
            if (!items.length) return null
            return (
              <div className="nav-group" key={g.label}>
                <div className="nav-group-label">{g.label}</div>
                {items.map((i) => (
                  <NavLink key={i.to} to={i.to} end={i.to === '/'}
                    className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
                    {i.label}
                  </NavLink>
                ))}
              </div>
            )
          })}
        </div>

        <div style={{ padding: '0 6px' }}>
          <button className={`field-launch${fieldOpen ? ' on' : ''}`}
            onClick={() => setFieldOpen(!fieldOpen)}
            aria-pressed={fieldOpen}>
            <span className="field-launch-ph" aria-hidden="true" />
            <span className="stack" style={{ textAlign: 'left' }}>
              <span className="field-launch-t">Field app</span>
              <span className="field-launch-s">{fieldOpen ? 'Close the phone' : 'Collect on a phone'}</span>
            </span>
          </button>
          <div className="sync-chip" style={{ marginBottom: 8 }}>
            <span className="pulse" style={{ background: online ? 'var(--good)' : 'var(--warn)' }} />
            <span className="stack" style={{ textAlign: 'left' }}>
              <span style={{ fontWeight: 500, color: 'var(--ink)' }}>
                {online ? 'Online' : 'Working offline'}
              </span>
              <span style={{ fontSize: 10.5, color: 'var(--ink-3)' }}>
                {queued ? `${queued} waiting to sync` : 'Nothing queued'}
              </span>
            </span>
          </div>
          {queued > 0 && (
            <button className="btn btn-sm btn-primary" style={{ width: '100%', justifyContent: 'center' }}
              onClick={sync} disabled={!online || flushing}>
              {flushing ? 'Syncing…' : `Sync ${queued} record${queued > 1 ? 's' : ''}`}
            </button>
          )}
        </div>
      </nav>

      <main style={{ minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <header className="toolbar">
          <div className="crumbs"><b>{org?.name}</b></div>
          <div className="topbar-actions">
            <span className="wip">Work in progress</span>
            <div className="stack" style={{ textAlign: 'right' }}>
              <span style={{ fontSize: 12.5, fontWeight: 500 }}>{user?.full_name}</span>
              <span style={{ fontSize: 10.5, color: 'var(--ink-3)' }}>{user?.job_title}</span>
            </div>
            <button className="btn btn-sm btn-ghost" onClick={logout}>Sign out</button>
          </div>
        </header>
        {DEMO_MODE && (
          <div className="banner-offline banner-demo">
            <span>
              <b>Demo.</b> No server — all data lives in this browser and is yours alone.
              Everything is editable and changes persist; the organisation, studies and
              participants are synthetic.
            </span>
            <button className="btn btn-sm mla" onClick={resetDemo}>Reset demo data</button>
          </div>
        )}
        {!online && (
          <div className="banner-offline">
            No connection. Data entry still works — everything is saved on this device and sent when you are back online.
          </div>
        )}
        <div className="page" style={{ maxWidth: 1480 }}><Outlet /></div>
      </main>
      {fieldOpen && <FieldApp onClose={() => setFieldOpen(false)} />}
    </div>
  )
}
