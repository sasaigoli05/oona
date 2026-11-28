import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useSession } from '@/lib/session'
import { DEMO_MODE } from '@/lib/api'
import { ErrorNote, Field } from '@/components/ui'

export default function Login() {
  const { user, login } = useSession()
  const [email, setEmail] = useState('demo@oona.health')
  const [password, setPassword] = useState('oona-demo')
  const [error, setError] = useState<unknown>(null)
  const [busy, setBusy] = useState(false)

  if (user) return <Navigate to="/" replace />

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true); setError(null)
    try { await login(email, password) } catch (err) { setError(err) } finally { setBusy(false) }
  }

  return (
    <div className="login-wrap">
      <div className="login-card">
        <span className="wordmark" style={{ marginBottom: 22 }}>
          <img src={`${import.meta.env.BASE_URL}mark.png`} width={34} height={34} alt="" />
          <span className="stack">
            <span className="wordmark-text" style={{ fontSize: 23 }}>oona</span>
            <span className="wordmark-sub">by AIMCorp</span>
          </span>
        </span>
        <h1 style={{ fontFamily: 'var(--display)', fontSize: 25, color: 'var(--deep)', letterSpacing: '-.02em' }}>
          Sign in
        </h1>
        <p style={{ fontSize: 13, color: 'var(--ink-3)', margin: '6px 0 20px' }}>
          The research platform for your studies, laboratory and organisation.
        </p>

        <ErrorNote error={error} />
        <form onSubmit={submit}>
          <Field label="Email">
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
          </Field>
          <Field label="Password">
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </Field>
          <button className="btn btn-primary" type="submit" disabled={busy}
            style={{ width: '100%', justifyContent: 'center', marginTop: 4 }}>
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <div style={{ marginTop: 20, paddingTop: 16, borderTop: '1px solid var(--line-faint)', fontSize: 12, color: 'var(--ink-3)' }}>
          <b style={{ color: 'var(--ink-2)' }}>Demo logins</b>
          <div style={{ marginTop: 7, lineHeight: 1.7 }}>
            <div><span className="mono">demo@oona.health</span> / <span className="mono">oona-demo</span> — populated research institute</div>
            {!DEMO_MODE && (
              <div><span className="mono">admin@oona.health</span> / <span className="mono">oona-admin</span> — empty organisation</div>
            )}
          </div>
          {DEMO_MODE && (
            <p style={{ marginTop: 10, lineHeight: 1.6 }}>
              This hosted demo runs entirely in your browser — there is no server and no
              data leaves this page. Everything is editable.
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
